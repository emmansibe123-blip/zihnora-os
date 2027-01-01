import type { User } from 'firebase/auth';
import type { SocialLiveSignal } from '../types';

export const LIVE_RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:stun4.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ],
  iceCandidatePoolSize: 10,
  bundlePolicy: 'max-bundle',
  rtcpMuxPolicy: 'require',
};

let activeRtcConfig: RTCConfiguration = LIVE_RTC_CONFIG;
let iceConfigFetchedAt = 0;

export async function refreshLiveRtcConfig(): Promise<RTCConfiguration> {
  if (Date.now() - iceConfigFetchedAt < 5 * 60_000) {
    return activeRtcConfig;
  }
  try {
    const resp = await fetch('/api/live/ice-servers');
    if (resp.ok) {
      const data = (await resp.json()) as { iceServers?: RTCIceServer[] };
      if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
        activeRtcConfig = {
          iceServers: data.iceServers,
          iceCandidatePoolSize: 10,
          bundlePolicy: 'max-bundle',
          rtcpMuxPolicy: 'require',
        };
        iceConfigFetchedAt = Date.now();
      }
    }
  } catch {
    // Keep default STUN configuration
  }
  return activeRtcConfig;
}

export interface LiveRtcSignalPayload {
  toUid: string;
  sessionEpoch: number;
  kind:
    | 'offer'
    | 'answer'
    | 'candidate'
    | 'kick'
    | 'mute_control'
    | 'cam_control'
    | 'end_guest_session'
    | 'join_request'
    | 'join_decision';
  payload: string;
}

export async function postLiveSignalRelay(
  liveId: string,
  fromUid: string,
  data: LiveRtcSignalPayload
): Promise<boolean> {
  try {
    const resp = await fetch('/api/live/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        liveId,
        fromUid,
        toUid: data.toUid,
        sessionEpoch: data.sessionEpoch,
        kind: data.kind,
        payload: data.payload,
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function postLivePresenceRelay(payload: {
  liveId: string;
  uid: string;
  displayName: string;
  avatarUrl: string;
  onStage: boolean;
  mode: 'camera' | 'audio' | 'screen';
  micEnabled: boolean;
  camEnabled: boolean;
  sessionEpoch: number;
  joinedAt: number;
}): Promise<boolean> {
  try {
    const resp = await fetch('/api/live/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function postLiveLeaveRelay(
  liveId: string,
  uid: string,
  stageOnly = false
): Promise<void> {
  try {
    await fetch('/api/live/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liveId, uid, stageOnly }),
    });
  } catch {
    // ignore transient leave error
  }
}

export async function postLiveEndRelay(liveId: string, endedPostId?: string): Promise<void> {
  try {
    await fetch('/api/live/end', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liveId, endedPostId }),
    });
  } catch {
    // ignore transient end error
  }
}

export function postLiveLeaveBeacon(liveId: string, uid: string, stageOnly = false): void {
  const payload = JSON.stringify({ liveId, uid, stageOnly });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      const sent = navigator.sendBeacon('/api/live/leave', blob);
      if (sent) return;
    }
  } catch {
    // Fallback to keepalive fetch
  }
  try {
    void fetch('/api/live/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
  } catch {
    // ignore unload errors
  }
}

export function downloadRecordedFile(file: File): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  try {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name || 'zihnora-live-replay.webm';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    // ignore download errors
  }
}

export type LivePeerConnState = 'new' | 'connecting' | 'connected' | 'disconnected' | 'failed';

interface OutPeerEntry {
  peerUid: string;
  targetBootEpoch: number;
  localEpoch: number;
  pc: RTCPeerConnection;
  pendingCandidates: RTCIceCandidateInit[];
  disconnectTimer: number | null;
  createdAt: number;
}

interface InPeerEntry {
  broadcasterUid: string;
  sessionEpoch: number;
  pc: RTCPeerConnection;
  pendingCandidates: RTCIceCandidateInit[];
  tracks: Map<string, MediaStreamTrack>;
  lastTrackSig: string;
  disconnectTimer: number | null;
}

const HELLO_RETRY_MS = 8_000;
const CONNECTING_GRACE_MS = 12_000;

/**
 * Zero-glare Multi-Broadcaster WebRTC Mesh Controller over Express SSE/REST signaling.
 * Uses directional ICE tags (`from_broadcaster` / `from_viewer`) so Host & Guest speaking
 * simultaneously NEVER collide ICE candidates.
 */
export class LiveRtcMeshManager {
  private liveId: string;
  private fbUser: User;
  private viewerBootEpoch: number;
  private onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
  private onPeerStatesChange?: (states: Record<string, LivePeerConnState>) => void;
  private onKicked?: () => void;
  private onMuteControl?: (muted: boolean, scope: 'all' | 'one') => void;
  private onRelayNeeded?: (peerUid: string) => void;

  private localStream: MediaStream | null = null;
  private localEpoch = 0;

  private outPeers = new Map<string, OutPeerEntry>();
  private inPeers = new Map<string, InPeerEntry>();
  private remoteStreams = new Map<string, MediaStream>();
  private peerStates = new Map<string, LivePeerConnState>();
  private processedSignalIds = new Set<string>();
  private sentHelloEpochs = new Map<string, { key: string; sentAt: number }>();
  private inPeerCreatedAt = new Map<string, number>();
  private signalWs: WebSocket | null = null;
  private signalWsReconnectTimer: number | null = null;
  private signalWsPingTimer: number | null = null;
  private onRoomState?: (snap: Record<string, unknown>) => void;
  private onControlSignal?: (sig: {
    id?: string;
    fromUid?: string;
    toUid?: string;
    kind: string;
    payload?: string;
  }) => void;
  private firestoreSignalBridge?: (data: {
    toUid: string;
    sessionEpoch: number;
    kind: 'offer' | 'answer' | 'candidate';
    payload: string;
  }) => Promise<void> | void;
  private expressKnownPeers = new Set<string>();
  private firestoreBridgePeers = new Set<string>();
  private peerFirstSyncAt = new Map<string, number>();
  private firestoreCandSentCounts = new Map<string, number>();
  private disposed = false;

  constructor(opts: {
    liveId: string;
    fbUser: User;
    viewerBootEpoch: number;
    onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
    onPeerStatesChange?: (states: Record<string, LivePeerConnState>) => void;
    onKicked?: () => void;
    onMuteControl?: (muted: boolean, scope: 'all' | 'one') => void;
    onRelayNeeded?: (peerUid: string) => void;
    onRoomState?: (snap: Record<string, unknown>) => void;
    onControlSignal?: (sig: {
      id?: string;
      fromUid?: string;
      toUid?: string;
      kind: string;
      payload?: string;
    }) => void;
    firestoreSignalBridge?: (data: {
      toUid: string;
      sessionEpoch: number;
      kind: 'offer' | 'answer' | 'candidate';
      payload: string;
    }) => Promise<void> | void;
  }) {
    this.liveId = opts.liveId;
    this.fbUser = opts.fbUser;
    this.viewerBootEpoch = opts.viewerBootEpoch;
    this.onRemoteStreamsChange = opts.onRemoteStreamsChange;
    this.onPeerStatesChange = opts.onPeerStatesChange;
    this.onKicked = opts.onKicked;
    this.onMuteControl = opts.onMuteControl;
    this.onRelayNeeded = opts.onRelayNeeded;
    this.onRoomState = opts.onRoomState;
    this.onControlSignal = opts.onControlSignal;
    this.firestoreSignalBridge = opts.firestoreSignalBridge;
    void refreshLiveRtcConfig();
    this.connectSignalSocket();
  }

  private connectSignalSocket() {
    if (this.disposed || typeof window === 'undefined') return;
    if (
      this.signalWs &&
      (this.signalWs.readyState === WebSocket.OPEN ||
        this.signalWs.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/rtc-signal?room=${encodeURIComponent(
        this.liveId
      )}&uid=${encodeURIComponent(this.fbUser.uid)}`;
      const ws = new WebSocket(url);
      this.signalWs = ws;

      ws.onopen = () => {
        if (this.disposed || this.signalWs !== ws) return;
        if (this.signalWsPingTimer !== null) window.clearInterval(this.signalWsPingTimer);
        this.signalWsPingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({ type: 'ping' }));
            } catch {
              // ignore ping send error
            }
          }
        }, 20_000);
      };

      ws.onmessage = (ev) => {
        if (this.disposed || typeof ev.data !== 'string') return;
        try {
          const msg = JSON.parse(ev.data) as { type?: string; data?: Record<string, unknown> };
          if (msg.type === 'signal' && msg.data) {
            void this.handleIncomingSignal(
              msg.data as unknown as Parameters<LiveRtcMeshManager['handleIncomingSignal']>[0]
            );
          } else if (msg.type === 'room_state' && msg.data) {
            this.onRoomState?.(msg.data);
          }
        } catch {
          // ignore malformed WS signaling message
        }
      };

      ws.onclose = () => {
        if (this.signalWs === ws) this.signalWs = null;
        if (this.signalWsPingTimer !== null) {
          window.clearInterval(this.signalWsPingTimer);
          this.signalWsPingTimer = null;
        }
        if (!this.disposed && this.signalWsReconnectTimer === null) {
          this.signalWsReconnectTimer = window.setTimeout(() => {
            this.signalWsReconnectTimer = null;
            this.connectSignalSocket();
          }, 2000);
        }
      };

      ws.onerror = () => {
        // onclose triggers reconnect; HTTP SSE/POST acts as backup
      };
    } catch {
      // Fallback gracefully to SSE + HTTP POST signaling
    }
  }

  public markExpressPeers(uids: string[]) {
    if (this.disposed) return;
    this.expressKnownPeers = new Set(uids.filter((u) => u && u !== this.fbUser.uid));
  }

  private shouldMirrorSignalToFirestore(data: LiveRtcSignalPayload): boolean {
    if (!this.firestoreSignalBridge || !data.toUid || data.toUid === this.fbUser.uid) return false;
    if (data.kind !== 'offer' && data.kind !== 'answer' && data.kind !== 'candidate') return false;
    // Mirror always if peer was NOT seen on this Express server, OR if Express P2P stalled > 2.5s
    const peerMissingOnExpress = !this.expressKnownPeers.has(data.toUid);
    const peerEnabledBridge = this.firestoreBridgePeers.has(data.toUid);
    if (!peerMissingOnExpress && !peerEnabledBridge) return false;
    if (data.kind === 'candidate') {
      const key = `${data.toUid}:${data.sessionEpoch}`;
      const count = this.firestoreCandSentCounts.get(key) || 0;
      if (count >= 16) return false;
      this.firestoreCandSentCounts.set(key, count + 1);
    }
    return true;
  }

  private dispatchSignal(data: LiveRtcSignalPayload): void {
    if (this.disposed) return;
    const sigId = `sig_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const ws = this.signalWs;
    let sentViaWs = false;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(
          JSON.stringify({
            type: 'signal',
            id: sigId,
            toUid: data.toUid,
            sessionEpoch: data.sessionEpoch,
            kind: data.kind,
            payload: data.payload,
          })
        );
        sentViaWs = true;
      } catch {
        // Fall through to HTTP POST relay
      }
    }
    if (!sentViaWs) {
      void postLiveSignalRelay(this.liveId, this.fbUser.uid, data);
    }
    if (this.shouldMirrorSignalToFirestore(data)) {
      void Promise.resolve(
        this.firestoreSignalBridge?.({
          toUid: data.toUid,
          sessionEpoch: data.sessionEpoch,
          kind: data.kind as 'offer' | 'answer' | 'candidate',
          payload: data.payload,
        })
      ).catch(() => {});
    }
  }

  public requestMediaRelay(targetUid: string) {
    if (this.disposed || !targetUid || targetUid === this.fbUser.uid) return;
    this.dispatchSignal({
      toUid: targetUid,
      sessionEpoch: this.viewerBootEpoch,
      kind: 'candidate',
      payload: JSON.stringify({ relayNeeded: true }),
    });
  }

  public sendKick(targetUid: string) {
    if (this.disposed || !targetUid || targetUid === this.fbUser.uid) return;
    void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
      toUid: targetUid,
      sessionEpoch: Date.now(),
      kind: 'kick',
      payload: JSON.stringify({ kick: true }),
    });
  }

  public sendMuteControl(muted: boolean, targetUid?: string, hostUid?: string) {
    if (this.disposed) return;
    void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
      toUid: targetUid || '',
      sessionEpoch: Date.now(),
      kind: 'mute_control',
      payload: JSON.stringify({ muted, hostUid: hostUid || this.fbUser.uid }),
    });
  }

  public setLocalBroadcast(stream: MediaStream | null, localEpoch: number) {
    if (this.disposed) return;
    const streamChanged = this.localStream !== stream || this.localEpoch !== localEpoch;
    this.localStream = stream;
    this.localEpoch = localEpoch;
    if (!stream || localEpoch <= 0) {
      this.closeAllOutPeers();
      return;
    }
    if (streamChanged) {
      this.closeAllOutPeers();
    }
  }

  /**
   * Synchronize live audio/video track switches (e.g. camera flip) on existing outbound PCs
   * without dropping the call or interrupting voice!
   */
  public async replaceLocalTrack(
    kind: 'audio' | 'video',
    newTrack: MediaStreamTrack | null
  ): Promise<boolean> {
    if (this.disposed) return false;
    let updatedAny = false;
    for (const entry of this.outPeers.values()) {
      const transceiver = entry.pc.getTransceivers().find(
        (tr) => tr.sender.track?.kind === kind || tr.receiver.track?.kind === kind
      );
      const sender =
        transceiver?.sender || entry.pc.getSenders().find((s) => s.track?.kind === kind);
      if (sender) {
        try {
          await sender.replaceTrack(newTrack);
          updatedAny = true;
        } catch {
          // ignore transient replaceTrack error
        }
      }
    }
    return updatedAny;
  }

  public syncPeers(opts: {
    activePeerUids: string[];
    activeStageBroadcasters: Array<{ uid: string; sessionEpoch: number }>;
  }) {
    if (this.disposed) return;
    const myUid = this.fbUser.uid;
    const activeSet = new Set(opts.activePeerUids.filter((u) => u && u !== myUid));

    for (const [peerUid, entry] of this.outPeers.entries()) {
      if (!activeSet.has(peerUid) || !this.localStream) {
        this.closeOutPeer(peerUid, entry);
      }
    }

    if (this.localStream && this.localEpoch > 0) {
      for (const peerUid of activeSet) {
        const existingOut = this.outPeers.get(peerUid);
        if (
          (!existingOut ||
            existingOut.pc.connectionState === 'failed' ||
            existingOut.pc.connectionState === 'closed') &&
          (this.fbUser.uid < peerUid || !this.inPeers.has(peerUid))
        ) {
          if (existingOut) this.closeOutPeer(peerUid, existingOut);
          void this.startOutboundOffer(peerUid, 1);
        }
      }
    }

    const stageMap = new Map<string, number>();
    for (const p of opts.activeStageBroadcasters) {
      if (p.uid && p.uid !== myUid) {
        stageMap.set(p.uid, p.sessionEpoch);
      }
    }
    for (const [bUid, entry] of this.inPeers.entries()) {
      const activeEpoch = stageMap.get(bUid);
      if (!activeEpoch || activeEpoch !== entry.sessionEpoch) {
        this.closeInPeer(bUid);
      }
    }

    const now = Date.now();
    for (const [bUid, bEpoch] of stageMap.entries()) {
      const existingIn = this.inPeers.get(bUid);
      const stream = this.remoteStreams.get(bUid);
      const hasLiveTrack = Boolean(stream && stream.getTracks().some((t) => t.readyState !== 'ended'));
      const inCreatedAt = this.inPeerCreatedAt.get(bUid) || 0;
      const inActivelyConnecting =
        existingIn &&
        existingIn.sessionEpoch === bEpoch &&
        Date.now() - inCreatedAt < CONNECTING_GRACE_MS &&
        existingIn.pc.connectionState !== 'failed' &&
        existingIn.pc.connectionState !== 'closed' &&
        existingIn.pc.iceConnectionState !== 'failed' &&
        existingIn.pc.iceConnectionState !== 'closed';
      const pcHealthy =
        existingIn &&
        existingIn.sessionEpoch === bEpoch &&
        existingIn.pc.connectionState !== 'failed' &&
        existingIn.pc.connectionState !== 'closed' &&
        existingIn.pc.iceConnectionState !== 'failed' &&
        existingIn.pc.iceConnectionState !== 'closed';

      if (!this.peerFirstSyncAt.has(bUid)) {
        this.peerFirstSyncAt.set(bUid, now);
      }
      // If peer hasn't connected over Express within 2.5s, enable Firestore signal bridge for future retries
      if (now - (this.peerFirstSyncAt.get(bUid) || now) >= 2500) {
        this.firestoreBridgePeers.add(bUid);
      }

      if ((pcHealthy && hasLiveTrack) || inActivelyConnecting) continue;

      const key = `${bEpoch}:${this.viewerBootEpoch}`;
      const prevHello = this.sentHelloEpochs.get(bUid);
      const shouldRetry =
        !prevHello || prevHello.key !== key || now - prevHello.sentAt >= HELLO_RETRY_MS;

      if (shouldRetry) {
        this.sentHelloEpochs.set(bUid, { key, sentAt: now });
        if (!existingIn) {
          this.setPeerState(bUid, 'connecting');
        }
        this.dispatchSignal({
          toUid: bUid,
          sessionEpoch: this.viewerBootEpoch,
          kind: 'candidate',
          payload: JSON.stringify({ hello: true, stageEpoch: bEpoch }),
        });
      }
    }
  }

  public forceReconnect(
    activePeerUids: string[],
    activeStageBroadcasters: Array<{ uid: string; sessionEpoch: number }>
  ) {
    if (this.disposed) return;
    this.connectSignalSocket();
    this.viewerBootEpoch = Date.now();
    this.sentHelloEpochs.clear();
    for (const bUid of [...this.inPeers.keys()]) {
      this.closeInPeer(bUid);
    }
    this.closeAllOutPeers();
    for (const p of activeStageBroadcasters) {
      if (p.uid !== this.fbUser.uid) {
        this.setPeerState(p.uid, 'connecting');
        this.dispatchSignal({
          toUid: p.uid,
          sessionEpoch: this.viewerBootEpoch,
          kind: 'candidate',
          payload: JSON.stringify({ hello: true, stageEpoch: p.sessionEpoch, force: true }),
        });
      }
    }
    this.syncPeers({ activePeerUids, activeStageBroadcasters });
  }

  public async handleIncomingSignal(
    sig:
      | SocialLiveSignal
      | (Omit<SocialLiveSignal, 'kind'> & {
          kind:
            | 'offer'
            | 'answer'
            | 'candidate'
            | 'kick'
            | 'mute_control'
            | 'cam_control'
            | 'end_guest_session'
            | 'join_request'
            | 'join_decision';
        })
  ) {
    if (this.disposed) return;
    const dedupKey = sig.id || `${sig.kind}:${sig.fromUid}:${sig.sessionEpoch}:${sig.payload}`;
    if (this.processedSignalIds.has(dedupKey)) return;
    this.processedSignalIds.add(dedupKey);
    if (this.processedSignalIds.size > 2500) {
      this.processedSignalIds.clear();
      this.processedSignalIds.add(dedupKey);
    }

    if (
      sig.kind === 'cam_control' ||
      sig.kind === 'end_guest_session' ||
      sig.kind === 'join_request' ||
      sig.kind === 'join_decision'
    ) {
      this.onControlSignal?.(sig);
      return;
    }

    if (sig.kind === 'kick') {
      this.onKicked?.();
      return;
    }

    if (sig.kind === 'mute_control') {
      let muted = true;
      try {
        const parsedMute = JSON.parse(sig.payload) as { muted?: boolean };
        muted = parsedMute.muted !== false;
      } catch {
        muted = true;
      }
      const scope: 'all' | 'one' = sig.toUid === '*' || !sig.toUid ? 'all' : 'one';
      this.onMuteControl?.(muted, scope);
      return;
    }

    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(sig.payload) as Record<string, unknown>;
    } catch {
      return;
    }
    if (!parsed) return;

    if (sig.kind === 'candidate' && parsed.relayNeeded === true) {
      this.onRelayNeeded?.(sig.fromUid);
      return;
    }

    // If signal arrived from Firestore or while connecting, allow replies to mirror back over Firestore too
    if (sig.fromUid && sig.fromUid !== this.fbUser.uid && !this.expressKnownPeers.has(sig.fromUid)) {
      this.firestoreBridgePeers.add(sig.fromUid);
    }

    // 1. Viewer Hello / Reconnect trigger received by Broadcaster
    if (sig.kind === 'candidate' && parsed.hello === true) {
      if (this.localStream && this.localEpoch > 0) {
        const existing = this.outPeers.get(sig.fromUid);
        const isForce = parsed.force === true;
        if (existing && !isForce) {
          const isConnected =
            existing.pc.connectionState === 'connected' ||
            existing.pc.iceConnectionState === 'connected' ||
            existing.pc.iceConnectionState === 'completed';
          const isFailedOrClosed =
            existing.pc.connectionState === 'failed' ||
            existing.pc.connectionState === 'closed' ||
            existing.pc.iceConnectionState === 'failed' ||
            existing.pc.iceConnectionState === 'closed';
          const stuckWaitingAnswer =
            existing.pc.signalingState === 'have-local-offer' &&
            Date.now() - existing.createdAt > 2500;
          const isStillConnecting =
            !isFailedOrClosed &&
            !stuckWaitingAnswer &&
            Date.now() - existing.createdAt < CONNECTING_GRACE_MS;

          if (isConnected) {
            existing.targetBootEpoch = sig.sessionEpoch;
            return;
          }
          // Keep an active connecting RTCPeerConnection alive briefly while ICE/DTLS finishes
          if (isStillConnecting) {
            existing.targetBootEpoch = sig.sessionEpoch;
            return;
          }
        }
        if (existing) this.closeOutPeer(sig.fromUid, existing);
        await this.startOutboundOffer(sig.fromUid, sig.sessionEpoch);
      }
      return;
    }

    // 2. Offer received by Viewer / Co-Broadcaster
    if (sig.kind === 'offer' && typeof parsed.sdp === 'string') {
      await this.handleOffer(sig.fromUid, sig.sessionEpoch, {
        type: 'offer',
        sdp: parsed.sdp,
      });
      return;
    }

    // 3. Answer received by Broadcaster
    if (sig.kind === 'answer' && typeof parsed.sdp === 'string') {
      const outEntry = this.outPeers.get(sig.fromUid);
      if (!outEntry || outEntry.localEpoch !== sig.sessionEpoch) return;
      try {
        if (outEntry.pc.signalingState === 'have-local-offer') {
          await outEntry.pc.setRemoteDescription(
            new RTCSessionDescription({ type: 'answer', sdp: parsed.sdp })
          );
          for (const cand of outEntry.pendingCandidates) {
            await outEntry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          outEntry.pendingCandidates = [];
        }
      } catch (err) {
        console.warn('WebRTC setRemoteDescription(answer) warning:', err);
      }
      return;
    }

    // 4. ICE Candidate (directional routing prevents Host<->Guest collisions!)
    if (sig.kind === 'candidate' && parsed.candidate) {
      const cand = parsed.candidate as RTCIceCandidateInit;
      const dir = parsed.dir;
      const inEntry = this.inPeers.get(sig.fromUid);
      const outEntry = this.outPeers.get(sig.fromUid);

      const addToEntry = async (target: InPeerEntry | OutPeerEntry) => {
        if (target.pc.remoteDescription) {
          await target.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        } else {
          target.pendingCandidates.push(cand);
        }
      };

      if (dir === 'from_broadcaster') {
        if (inEntry && inEntry.sessionEpoch === sig.sessionEpoch) {
          await addToEntry(inEntry);
        }
        return;
      }
      if (dir === 'from_viewer') {
        if (outEntry && outEntry.localEpoch === sig.sessionEpoch) {
          await addToEntry(outEntry);
        }
        return;
      }

      // Fallback for legacy untagged candidates
      if (inEntry && inEntry.sessionEpoch === sig.sessionEpoch) {
        await addToEntry(inEntry);
      } else if (outEntry && outEntry.localEpoch === sig.sessionEpoch) {
        await addToEntry(outEntry);
      }
    }
  }

  private async startOutboundOffer(peerUid: string, targetBootEpoch: number) {
    if (this.disposed || !this.localStream || this.localEpoch <= 0) return;
    const localEpoch = this.localEpoch;
    const pc = new RTCPeerConnection(activeRtcConfig);
    const entry: OutPeerEntry = {
      peerUid,
      targetBootEpoch,
      localEpoch,
      pc,
      pendingCandidates: [],
      disconnectTimer: null,
      createdAt: Date.now(),
    };
    this.outPeers.set(peerUid, entry);

    // Add live audio tracks first, then video tracks so voice negotiates smoothly
    const liveTracks = this.localStream
      .getTracks()
      .filter((t) => t.readyState !== 'ended')
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'audio' ? -1 : 1));
    for (const track of liveTracks) {
      pc.addTrack(track, this.localStream);
    }

    pc.onicecandidate = (ev) => {
      if (this.disposed || !ev.candidate || this.outPeers.get(peerUid) !== entry) return;
      this.dispatchSignal({
        toUid: peerUid,
        sessionEpoch: localEpoch,
        kind: 'candidate',
        payload: JSON.stringify({
          dir: 'from_broadcaster',
          candidate: ev.candidate.toJSON(),
        }),
      });
    };

    const handleOutState = () => {
      if (entry.disconnectTimer !== null) {
        window.clearTimeout(entry.disconnectTimer);
        entry.disconnectTimer = null;
      }
      const state = pc.connectionState;
      const iceState = pc.iceConnectionState;
      if (state === 'failed' || iceState === 'failed') {
        this.onRelayNeeded?.(peerUid);
        if (this.outPeers.get(peerUid) === entry) {
          this.closeOutPeer(peerUid, entry);
        }
      } else if (state === 'disconnected' || iceState === 'disconnected') {
        // Attempt graceful ICE restart first during temporary network blip before recreating PC
        entry.disconnectTimer = window.setTimeout(async () => {
          if (
            this.outPeers.get(peerUid) !== entry ||
            (pc.connectionState !== 'disconnected' && pc.iceConnectionState !== 'disconnected')
          ) {
            return;
          }
          try {
            if (typeof pc.restartIce === 'function') {
              pc.restartIce();
            }
            const restartOffer = await pc.createOffer({ iceRestart: true });
            if (this.outPeers.get(peerUid) === entry && pc.signalingState !== 'closed') {
              await pc.setLocalDescription(restartOffer);
              this.dispatchSignal({
                toUid: peerUid,
                sessionEpoch: localEpoch,
                kind: 'offer',
                payload: JSON.stringify({ type: 'offer', sdp: restartOffer.sdp }),
              });
            }
          } catch {
            // Fall through to hard reconnect timer
          }
          window.setTimeout(() => {
            if (
              this.outPeers.get(peerUid) === entry &&
              (pc.connectionState === 'disconnected' ||
                pc.iceConnectionState === 'disconnected' ||
                pc.connectionState === 'failed')
            ) {
              this.closeOutPeer(peerUid, entry);
              if (this.localStream) {
                void this.startOutboundOffer(peerUid, targetBootEpoch);
              }
            }
          }, 4000);
        }, 1800);
      }
    };

    pc.onconnectionstatechange = handleOutState;
    pc.oniceconnectionstatechange = handleOutState;

    try {
      const offer = await pc.createOffer();
      if (this.disposed || this.outPeers.get(peerUid) !== entry) return;
      await pc.setLocalDescription(offer);
      this.dispatchSignal({
        toUid: peerUid,
        sessionEpoch: localEpoch,
        kind: 'offer',
        payload: JSON.stringify({ type: 'offer', sdp: offer.sdp }),
      });
    } catch (err) {
      console.warn('WebRTC outbound offer warning:', err);
      this.closeOutPeer(peerUid, entry);
    }
  }

  private async handleOffer(
    broadcasterUid: string,
    sessionEpoch: number,
    sdp: RTCSessionDescriptionInit
  ) {
    if (this.disposed) return;
    const existing = this.inPeers.get(broadcasterUid);
    if (existing) {
      this.closeInPeer(broadcasterUid);
    }

    const pc = new RTCPeerConnection(activeRtcConfig);
    this.inPeerCreatedAt.set(broadcasterUid, Date.now());
    const entry: InPeerEntry = {
      broadcasterUid,
      sessionEpoch,
      pc,
      pendingCandidates: [],
      tracks: new Map(),
      lastTrackSig: '',
      disconnectTimer: null,
    };
    this.inPeers.set(broadcasterUid, entry);
    this.setPeerState(broadcasterUid, 'connecting');

    const publishStreamIfChanged = (force = false) => {
      if (this.disposed || this.inPeers.get(broadcasterUid) !== entry) return;
      const aliveTracks = [...entry.tracks.values()].filter((t) => t.readyState !== 'ended');
      const sig = aliveTracks
        .map((t) => `${t.id}:${t.kind}:${t.readyState}:${t.muted ? 'm' : 'u'}`)
        .sort()
        .join('|');
      if (!force && sig === entry.lastTrackSig) return;
      entry.lastTrackSig = sig;
      const freshStream = new MediaStream(aliveTracks);
      this.remoteStreams.set(broadcasterUid, freshStream);
      this.emitRemoteStreams();
    };

    pc.ontrack = (ev) => {
      if (this.disposed || this.inPeers.get(broadcasterUid) !== entry) return;
      const addTracked = (t: MediaStreamTrack) => {
        if (!entry.tracks.has(t.id)) {
          entry.tracks.set(t.id, t);
          t.onunmute = () => publishStreamIfChanged(false);
          t.onended = () => publishStreamIfChanged(true);
        }
      };
      addTracked(ev.track);
      if (ev.streams[0]) {
        for (const t of ev.streams[0].getTracks()) {
          addTracked(t);
        }
      }
      publishStreamIfChanged(false);
    };

    pc.onicecandidate = (ev) => {
      if (this.disposed || !ev.candidate || this.inPeers.get(broadcasterUid) !== entry) return;
      this.dispatchSignal({
        toUid: broadcasterUid,
        sessionEpoch,
        kind: 'candidate',
        payload: JSON.stringify({
          dir: 'from_viewer',
          candidate: ev.candidate.toJSON(),
        }),
      });
    };

    const handleInState = () => {
      if (entry.disconnectTimer !== null) {
        window.clearTimeout(entry.disconnectTimer);
        entry.disconnectTimer = null;
      }
      const state = pc.connectionState;
      const iceState = pc.iceConnectionState;

      if (state === 'connected' || iceState === 'connected' || iceState === 'completed') {
        this.setPeerState(broadcasterUid, 'connected');
      } else if (state === 'failed' || iceState === 'failed' || state === 'closed') {
        this.setPeerState(broadcasterUid, 'failed');
        this.onRelayNeeded?.(broadcasterUid);
        if (this.inPeers.get(broadcasterUid) === entry) {
          this.sentHelloEpochs.delete(broadcasterUid);
        }
      } else if (state === 'disconnected' || iceState === 'disconnected') {
        this.setPeerState(broadcasterUid, 'disconnected');
        entry.disconnectTimer = window.setTimeout(() => {
          if (
            this.inPeers.get(broadcasterUid) === entry &&
            (pc.connectionState === 'disconnected' || pc.iceConnectionState === 'disconnected')
          ) {
            this.sentHelloEpochs.delete(broadcasterUid);
            this.dispatchSignal({
              toUid: broadcasterUid,
              sessionEpoch: this.viewerBootEpoch,
              kind: 'candidate',
              payload: JSON.stringify({ hello: true, stageEpoch: sessionEpoch, force: true }),
            });
          }
        }, 5000);
      } else {
        this.setPeerState(broadcasterUid, 'connecting');
      }
    };

    pc.onconnectionstatechange = handleInState;
    pc.oniceconnectionstatechange = handleInState;

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      for (const cand of entry.pendingCandidates) {
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }
      entry.pendingCandidates = [];

      const answer = await pc.createAnswer();
      if (this.disposed || this.inPeers.get(broadcasterUid) !== entry) return;
      await pc.setLocalDescription(answer);
      this.dispatchSignal({
        toUid: broadcasterUid,
        sessionEpoch,
        kind: 'answer',
        payload: JSON.stringify({ type: 'answer', sdp: answer.sdp }),
      });
    } catch (err) {
      console.warn('WebRTC handleOffer warning:', err);
      this.closeInPeer(broadcasterUid);
    }
  }

  private setPeerState(uid: string, state: LivePeerConnState) {
    if (this.disposed) return;
    if (this.peerStates.get(uid) === state) return;
    this.peerStates.set(uid, state);
    if (this.onPeerStatesChange) {
      const obj: Record<string, LivePeerConnState> = {};
      for (const [k, v] of this.peerStates.entries()) {
        obj[k] = v;
      }
      this.onPeerStatesChange(obj);
    }
  }

  private closeOutPeer(peerUid: string, entry: OutPeerEntry) {
    if (entry.disconnectTimer !== null) {
      window.clearTimeout(entry.disconnectTimer);
      entry.disconnectTimer = null;
    }
    if (this.outPeers.get(peerUid) === entry) {
      this.outPeers.delete(peerUid);
    }
    try {
      entry.pc.onicecandidate = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
    } catch {
      // ignore
    }
  }

  private closeAllOutPeers() {
    for (const [peerUid, entry] of this.outPeers.entries()) {
      this.closeOutPeer(peerUid, entry);
    }
  }

  private closeInPeer(broadcasterUid: string) {
    const entry = this.inPeers.get(broadcasterUid);
    this.inPeerCreatedAt.delete(broadcasterUid);
    if (entry) {
      if (entry.disconnectTimer !== null) {
        window.clearTimeout(entry.disconnectTimer);
        entry.disconnectTimer = null;
      }
      this.inPeers.delete(broadcasterUid);
      try {
        entry.pc.ontrack = null;
        entry.pc.onicecandidate = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.oniceconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // ignore
      }
    }
    if (this.peerStates.has(broadcasterUid)) {
      this.peerStates.delete(broadcasterUid);
      if (this.onPeerStatesChange) {
        const obj: Record<string, LivePeerConnState> = {};
        for (const [k, v] of this.peerStates.entries()) {
          obj[k] = v;
        }
        this.onPeerStatesChange(obj);
      }
    }
    if (this.remoteStreams.has(broadcasterUid)) {
      this.remoteStreams.delete(broadcasterUid);
      this.emitRemoteStreams();
    }
  }

  private emitRemoteStreams() {
    if (this.disposed) return;
    const obj: Record<string, MediaStream> = {};
    for (const [uid, stream] of this.remoteStreams.entries()) {
      obj[uid] = stream;
    }
    this.onRemoteStreamsChange(obj);
  }

  public dispose() {
    this.disposed = true;
    if (this.signalWsReconnectTimer !== null) {
      window.clearTimeout(this.signalWsReconnectTimer);
      this.signalWsReconnectTimer = null;
    }
    if (this.signalWsPingTimer !== null) {
      window.clearInterval(this.signalWsPingTimer);
      this.signalWsPingTimer = null;
    }
    if (this.signalWs) {
      try {
        this.signalWs.onclose = null;
        this.signalWs.close();
      } catch {
        // ignore ws close errors
      }
      this.signalWs = null;
    }
    this.closeAllOutPeers();
    for (const bUid of [...this.inPeers.keys()]) {
      this.closeInPeer(bUid);
    }
    this.peerStates.clear();
    this.processedSignalIds.clear();
    this.sentHelloEpochs.clear();
    this.expressKnownPeers.clear();
    this.firestoreBridgePeers.clear();
    this.peerFirstSyncAt.clear();
    this.firestoreCandSentCounts.clear();
  }
}

export interface RecorderParticipantInput {
  id: string;
  name: string;
  stream: MediaStream | null;
  camOff?: boolean;
  isHost?: boolean;
}

interface CompositorTile {
  id: string;
  name: string;
  camOff: boolean;
  isHost: boolean;
  streamId: string;
  trackId: string;
  video: HTMLVideoElement | null;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return;
  const srcRatio = vw / vh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }
  ctx.drawImage(video, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const vw = img.naturalWidth;
  const vh = img.naturalHeight;
  if (!vw || !vh) return;
  const srcRatio = vw / vh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;
  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function isSameOriginSafeImg(img: HTMLImageElement): boolean {
  const src = img.currentSrc || img.src || '';
  if (!src) return false;
  if (src.startsWith('blob:') || src.startsWith('data:') || src.startsWith('/')) return true;
  if (typeof window !== 'undefined' && src.startsWith(window.location.origin)) return true;
  return false;
}

/**
 * Composites ALL active stage speakers' video (host + remote guests in a clean grid)
 * plus mixed host & guest audio into a single compact WebM/MP4 File suitable for
 * longer live sessions within the built-in ~16 MB feed upload limit.
 */
export class LiveSessionRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private mimeType = 'video/webm';
  private audioCtx: AudioContext | null = null;
  private audioDest: MediaStreamAudioDestinationNode | null = null;
  private attachedAudioTrackIds = new Set<string>();
  private clonedTracks: MediaStreamTrack[] = [];
  private canvasTimer: number | null = null;
  private canvasStream: MediaStream | null = null;
  private mixedStream: MediaStream | null = null;
  private participants = new Map<string, CompositorTile>();
  private hostId = 'host';
  private hostName = 'Host';
  private sessionTitle = 'ZIHNORA Live';
  private sessionTopic = '';
  private sessionMode: 'camera' | 'audio' | 'screen' = 'camera';
  private frameCount = 0;
  private quality: 'ultra' | 'saver' | 'standard' = 'ultra';
  private recordedBytes = 0;
  private stopped = false;
  private active = false;
  private lastError: string | null = null;

  public isRecording(): boolean {
    return this.active && !this.stopped && this.recorder !== null && this.recorder.state !== 'inactive';
  }

  public getRecordedBytes(): number {
    return this.recordedBytes;
  }

  public getActiveMimeType(): string {
    return this.mimeType;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  private getBitrateTarget(): { videoBps: number; audioBps: number; width: number; height: number; fps: number } {
    if (this.quality === 'standard') {
      return { videoBps: 280_000, audioBps: 40_000, width: 640, height: 360, fps: 15 };
    }
    if (this.quality === 'saver') {
      return { videoBps: 140_000, audioBps: 24_000, width: 512, height: 288, fps: 10 };
    }
    // ultra (~0.8 MB/min: crisp 480x270 widescreen video + clear mono Opus voice)
    return { videoBps: 90_000, audioBps: 20_000, width: 480, height: 270, fps: 8 };
  }

  private buildRecorder(stream: MediaStream, preferredMime: string): MediaRecorder {
    const { videoBps, audioBps } = this.getBitrateTarget();
    const totalBps = videoBps + audioBps;
    const attempts: Array<MediaRecorderOptions | undefined> = [];
    if (preferredMime) {
      attempts.push({
        mimeType: preferredMime,
        videoBitsPerSecond: videoBps,
        audioBitsPerSecond: audioBps,
        bitsPerSecond: totalBps,
      });
      attempts.push({
        mimeType: preferredMime,
        videoBitsPerSecond: videoBps,
        audioBitsPerSecond: audioBps,
      });
      attempts.push({
        mimeType: preferredMime,
        bitsPerSecond: totalBps,
      });
      attempts.push({ mimeType: preferredMime });
    }
    attempts.push({
      videoBitsPerSecond: videoBps,
      audioBitsPerSecond: audioBps,
    });
    attempts.push(undefined);

    let lastErr: unknown = null;
    for (const opts of attempts) {
      try {
        return opts ? new MediaRecorder(stream, opts) : new MediaRecorder(stream);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('MediaRecorder initialization failed');
  }

  private createHiddenVideo(stream: MediaStream): HTMLVideoElement | null {
    if (typeof document === 'undefined') return null;
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.autoplay = true;
    v.setAttribute('playsinline', 'true');
    // Keep inside viewport (tiny opacity behind content) so Chrome/Android NEVER throttle video decoding!
    v.style.position = 'fixed';
    v.style.left = '0px';
    v.style.bottom = '0px';
    v.style.width = '160px';
    v.style.height = '90px';
    v.style.opacity = '0.002';
    v.style.zIndex = '-1';
    v.style.pointerEvents = 'none';
    v.srcObject = stream;
    try {
      document.body.appendChild(v);
      void v.play().catch(() => {});
    } catch {
      // ignore autoplay quirks
    }
    return v;
  }

  private disposeVideo(video: HTMLVideoElement | null) {
    if (!video) return;
    try {
      video.pause();
      video.srcObject = null;
      video.remove();
    } catch {
      // ignore
    }
  }

  public syncVideoParticipants(
    entries: Array<RecorderParticipantInput & { hasRelayVideo?: boolean }>
  ) {
    if (this.stopped) return;
    const incomingIds = new Set<string>();

    // Always put host first in the recorded grid so layout stays stable
    const ordered = [...entries].sort((a, b) => {
      if (a.isHost && !b.isHost) return -1;
      if (!a.isHost && b.isHost) return 1;
      return a.id.localeCompare(b.id);
    });

    for (const entry of ordered) {
      incomingIds.add(entry.id);
      const liveTrack =
        entry.stream?.getVideoTracks().find((t) => t.readyState === 'live') || null;
      const trackId = liveTrack?.id || '';
      const streamId = entry.stream?.id || '';
      const existing = this.participants.get(entry.id);
      const camOffVal = entry.hasRelayVideo ? false : Boolean(entry.camOff || !liveTrack);

      if (existing) {
        existing.name = entry.name || existing.name;
        existing.camOff = camOffVal;
        existing.isHost = Boolean(entry.isHost);
        if (existing.trackId !== trackId || existing.streamId !== streamId) {
          this.disposeVideo(existing.video);
          existing.video = liveTrack && entry.stream ? this.createHiddenVideo(entry.stream) : null;
          existing.trackId = trackId;
          existing.streamId = streamId;
        } else if (existing.video && existing.video.paused) {
          void existing.video.play().catch(() => {});
        }
      } else {
        this.participants.set(entry.id, {
          id: entry.id,
          name: entry.name || 'Guest',
          camOff: camOffVal,
          isHost: Boolean(entry.isHost),
          streamId,
          trackId,
          video: liveTrack && entry.stream ? this.createHiddenVideo(entry.stream) : null,
        });
      }

      if (entry.stream) {
        this.attachAudioStream(entry.stream);
      }
    }

    // Remove participants who left the stage
    for (const [id, tile] of this.participants.entries()) {
      if (!incomingIds.has(id)) {
        this.disposeVideo(tile.video);
        this.participants.delete(id);
      }
    }
  }

  private computeGridRects(count: number, w: number, h: number): Array<{ x: number; y: number; w: number; h: number }> {
    const pad = count <= 1 ? 0 : 6;
    if (count <= 1) return [{ x: 0, y: 0, w, h }];
    if (count === 2) {
      const tw = (w - pad * 3) / 2;
      const th = h - pad * 2;
      return [
        { x: pad, y: pad, w: tw, h: th },
        { x: pad * 2 + tw, y: pad, w: tw, h: th },
      ];
    }
    if (count === 3) {
      const topW = (w - pad * 3) / 2;
      const rowH = (h - pad * 3) / 2;
      const botW = (w - pad * 2) * 0.56;
      const botX = (w - botW) / 2;
      return [
        { x: pad, y: pad, w: topW, h: rowH },
        { x: pad * 2 + topW, y: pad, w: topW, h: rowH },
        { x: botX, y: pad * 2 + rowH, w: botW, h: rowH },
      ];
    }
    const cols = count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const tw = (w - pad * (cols + 1)) / cols;
    const th = (h - pad * (rows + 1)) / rows;
    const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      rects.push({
        x: pad + c * (tw + pad),
        y: pad + r * (th + pad),
        w: tw,
        h: th,
      });
    }
    return rects;
  }

  private drawCompositeFrame(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.frameCount += 1;
    // Deep studio background
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#090d16');
    bgGrad.addColorStop(1, '#111827');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Build lookup maps of LIVE visible on-screen <video> & Cloud Relay <img> elements
    // so the recorded replay ALWAYS matches what the Host actually sees on stage!
    const domVideos = new Map<string, HTMLVideoElement>();
    const domRelayImgs = new Map<string, HTMLImageElement>();
    const discoveredMeta = new Map<string, { name: string; isHost: boolean }>();

    if (typeof document !== 'undefined') {
      document.querySelectorAll<HTMLVideoElement>('video[data-live-video-uid]').forEach((el) => {
        const uid = el.dataset.liveVideoUid;
        if (!uid) return;
        const prev = domVideos.get(uid);
        // Prefer a video element that already has decoded frames
        if (!prev || (el.readyState >= 2 && el.videoWidth > 0 && !(prev.readyState >= 2 && prev.videoWidth > 0))) {
          domVideos.set(uid, el);
        }
        if (el.dataset.liveName) {
          discoveredMeta.set(uid, {
            name: el.dataset.liveName,
            isHost: el.dataset.liveIsHost === 'true',
          });
        }
      });
      document.querySelectorAll<HTMLImageElement>('img[data-live-relay-uid]').forEach((el) => {
        const uid = el.dataset.liveRelayUid;
        if (!uid) return;
        if (el.complete && el.naturalWidth > 0 && isSameOriginSafeImg(el)) {
          domRelayImgs.set(uid, el);
        }
        if (el.dataset.liveName && !discoveredMeta.has(uid)) {
          discoveredMeta.set(uid, {
            name: el.dataset.liveName,
            isHost: el.dataset.liveIsHost === 'true',
          });
        }
      });
    }

    // Merge tracked participants + any live DOM tile discovered before sync effect ran
    const mergedMap = new Map<string, CompositorTile>();
    for (const [id, tile] of this.participants.entries()) {
      mergedMap.set(id, tile);
    }
    domVideos.forEach((_, uid) => {
      if (!mergedMap.has(uid)) {
        const meta = discoveredMeta.get(uid);
        mergedMap.set(uid, {
          id: uid,
          name: meta?.name || 'Guest',
          camOff: false,
          isHost: Boolean(meta?.isHost || uid === this.hostId),
          streamId: '',
          trackId: '',
          video: null,
        });
      }
    });
    domRelayImgs.forEach((_, uid) => {
      if (!mergedMap.has(uid)) {
        const meta = discoveredMeta.get(uid);
        mergedMap.set(uid, {
          id: uid,
          name: meta?.name || 'Guest',
          camOff: false,
          isHost: Boolean(meta?.isHost || uid === this.hostId),
          streamId: '',
          trackId: '',
          video: null,
        });
      }
    });

    const list = Array.from(mergedMap.values()).sort((a, b) => {
      if (a.isHost && !b.isHost) return -1;
      if (!a.isHost && b.isHost) return 1;
      return a.id.localeCompare(b.id);
    });

    const resolveLiveSource = (p: CompositorTile): { kind: 'video'; el: HTMLVideoElement } | { kind: 'img'; el: HTMLImageElement } | null => {
      const domVid = domVideos.get(p.id);
      if (domVid && domVid.readyState >= 2 && domVid.videoWidth > 0) {
        return { kind: 'video', el: domVid };
      }
      const relayImg = domRelayImgs.get(p.id);
      if (relayImg && relayImg.complete && relayImg.naturalWidth > 0) {
        return { kind: 'img', el: relayImg };
      }
      if (!p.camOff && p.video && p.video.readyState >= 2 && p.video.videoWidth > 0) {
        return { kind: 'video', el: p.video };
      }
      return null;
    };

    const anyLiveVideo = list.some((p) => resolveLiveSource(p) !== null);

    if (list.length === 0 || (!anyLiveVideo && this.sessionMode === 'audio' && list.length === 1)) {
      const pulse = 44 + Math.sin(this.frameCount * 0.25) * 6;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.4, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      drawRoundedRectPath(ctx, w / 2 - 44, 24, 88, 22, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ZIHNORA LIVE', w / 2, 39);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(this.sessionTitle.slice(0, 40), w / 2, h * 0.68);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px sans-serif';
      ctx.fillText(`${this.hostName}${this.sessionTopic ? ` • ${this.sessionTopic}` : ''}`, w / 2, h * 0.77);
      return;
    }

    const visible = list.slice(0, 6);
    const rects = this.computeGridRects(visible.length, w, h);

    visible.forEach((p, idx) => {
      const r = rects[idx];
      ctx.save();
      drawRoundedRectPath(ctx, r.x, r.y, r.w, r.h, visible.length === 1 ? 0 : 10);
      ctx.clip();

      const liveSrc = resolveLiveSource(p);
      let drewMedia = false;
      if (liveSrc) {
        ctx.fillStyle = '#05070c';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        try {
          if (liveSrc.kind === 'video') {
            drawVideoCover(ctx, liveSrc.el, r.x, r.y, r.w, r.h);
          } else {
            drawImageCover(ctx, liveSrc.el, r.x, r.y, r.w, r.h);
          }
          drewMedia = true;
        } catch {
          drewMedia = false;
        }
      }

      if (!drewMedia) {
        const tg = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
        tg.addColorStop(0, '#162033');
        tg.addColorStop(1, '#1e1b3a');
        ctx.fillStyle = tg;
        ctx.fillRect(r.x, r.y, r.w, r.h);

        const avatarR = Math.max(18, Math.min(38, Math.min(r.w, r.h) * 0.22));
        ctx.beginPath();
        ctx.arc(r.x + r.w / 2, r.y + r.h / 2 - 8, avatarR, 0, Math.PI * 2);
        ctx.fillStyle = p.isHost ? 'rgba(99, 102, 241, 0.35)' : 'rgba(101, 214, 196, 0.25)';
        ctx.fill();
        ctx.strokeStyle = p.isHost ? '#818cf8' : '#65d6c4';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = `bold ${Math.round(avatarR * 0.85)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText((p.name || 'U').trim().charAt(0).toUpperCase(), r.x + r.w / 2, r.y + r.h / 2 - 7);
        ctx.textBaseline = 'alphabetic';
      }

      // Subtle bottom-left name pill
      const labelText = p.isHost ? `★ ${p.name}` : p.name;
      const clipped = labelText.length > 20 ? `${labelText.slice(0, 19)}…` : labelText;
      ctx.font = 'bold 11px sans-serif';
      const tw = ctx.measureText(clipped).width + 16;
      const bx = r.x + 8;
      const by = r.y + r.h - 26;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      drawRoundedRectPath(ctx, bx, by, Math.min(tw, r.w - 16), 19, 6);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(clipped, bx + 8, by + 13);

      ctx.restore();

      if (visible.length > 1) {
        ctx.save();
        drawRoundedRectPath(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.strokeStyle = p.isHost ? 'rgba(248, 113, 113, 0.55)' : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    });

    // Minimal top-left LIVE watermark in recorded replay
    ctx.save();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
    drawRoundedRectPath(ctx, 10, 10, 48, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LIVE', 34, 22);
    ctx.restore();
  }

  public start(opts: {
    hostStream: MediaStream | null;
    hostUid?: string;
    title: string;
    hostName: string;
    topic: string;
    mode: 'camera' | 'audio' | 'screen';
    quality?: 'ultra' | 'saver' | 'standard';
  }): boolean {
    if (typeof MediaRecorder === 'undefined') {
      this.lastError = 'MediaRecorder is not supported in this browser.';
      return false;
    }
    this.cleanupResources();
    this.chunks = [];
    this.recordedBytes = 0;
    this.stopped = false;
    this.active = false;
    this.lastError = null;
    this.hostId = opts.hostUid || 'host';
    this.hostName = opts.hostName || 'Host';
    this.sessionTitle = opts.title || 'ZIHNORA Live';
    this.sessionTopic = opts.topic || '';
    this.sessionMode = opts.mode;
    this.quality = opts.quality || 'ultra';
    this.frameCount = 0;

    const target = this.getBitrateTarget();
    const mixed = new MediaStream();
    this.mixedStream = mixed;

    // Seed host tile immediately into the multi-speaker compositor
    this.syncVideoParticipants([
      {
        id: this.hostId,
        name: this.hostName,
        stream: opts.hostStream,
        camOff: opts.mode === 'audio',
        isHost: true,
      },
    ]);

    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = target.width;
      canvas.height = target.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        this.drawCompositeFrame(ctx, canvas.width, canvas.height);
        const fps = target.fps;
        this.canvasTimer = window.setInterval(
          () => this.drawCompositeFrame(ctx, canvas.width, canvas.height),
          Math.round(1000 / fps)
        );
        if (typeof canvas.captureStream === 'function') {
          const cs = canvas.captureStream(fps);
          this.canvasStream = cs;
          const ct = cs.getVideoTracks()[0];
          if (ct) mixed.addTrack(ct);
        }
      }
    }

    // Fallback to raw host video only if canvas.captureStream is unavailable
    if (mixed.getVideoTracks().length === 0 && opts.mode !== 'audio') {
      const liveVideoTrack = opts.hostStream?.getVideoTracks().find((t) => t.readyState === 'live');
      if (liveVideoTrack) {
        try {
          const cloned = liveVideoTrack.clone();
          this.clonedTracks.push(cloned);
          mixed.addTrack(cloned);
        } catch {
          mixed.addTrack(liveVideoTrack);
        }
      }
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const actx = new AudioCtx();
        this.audioCtx = actx;
        if (actx.state === 'suspended') {
          void actx.resume().catch(() => {});
        }
        const dest = actx.createMediaStreamDestination();
        // Mono speech cuts audio payload in half with zero loss in voice clarity
        try {
          dest.channelCount = 1;
          dest.channelCountMode = 'explicit';
        } catch {
          // ignore browsers with read-only channelCount
        }
        this.audioDest = dest;
        if (opts.hostStream) {
          this.attachAudioStream(opts.hostStream);
        }
        dest.stream.getAudioTracks().forEach((t) => mixed.addTrack(t));
      } else if (opts.hostStream) {
        opts.hostStream
          .getAudioTracks()
          .filter((t) => t.readyState === 'live')
          .forEach((t) => mixed.addTrack(t));
      }
    } catch {
      if (opts.hostStream) {
        opts.hostStream
          .getAudioTracks()
          .filter((t) => t.readyState === 'live')
          .forEach((t) => mixed.addTrack(t));
      }
    }

    if (mixed.getTracks().length === 0) {
      this.lastError = 'No live camera or microphone tracks available to record.';
      this.cleanupResources();
      return false;
    }

    // Prefer VP9 first (30-45% smaller than VP8 at identical bitrate/sharpness)
    const candidates = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    let chosen = '';
    for (const m of candidates) {
      try {
        if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)) {
          chosen = m;
          break;
        }
      } catch {
        // Ignore browser quirks
      }
    }
    this.mimeType = chosen || 'video/webm';

    const tryAttachAndStart = (streamToRecord: MediaStream, mimeHint: string): boolean => {
      const rec = this.buildRecorder(streamToRecord, mimeHint);
      this.recorder = rec;
      this.mimeType = rec.mimeType || mimeHint || 'video/webm';
      this.chunks = [];
      this.recordedBytes = 0;
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
          this.recordedBytes += ev.data.size;
        }
      };
      rec.onerror = (ev) => {
        console.warn('Live MediaRecorder runtime error:', ev);
      };
      try {
        // 4s timeslice cuts WebM cluster header overhead for longer compact recordings
        rec.start(4000);
      } catch {
        rec.start();
      }
      this.active = true;
      return true;
    };

    try {
      return tryAttachAndStart(mixed, chosen);
    } catch (err) {
      const videoOnlyTracks = mixed.getVideoTracks().filter((t) => t.readyState === 'live');
      if (videoOnlyTracks.length > 0) {
        try {
          const videoOnlyStream = new MediaStream(videoOnlyTracks);
          return tryAttachAndStart(videoOnlyStream, '');
        } catch (err2) {
          this.lastError = err2 instanceof Error ? err2.message : 'Could not start video recorder.';
          console.warn('Could not start Live MediaRecorder (video-only fallback failed):', err2);
          this.cleanupResources();
          return false;
        }
      }
      this.lastError = err instanceof Error ? err.message : 'Could not start live recorder.';
      console.warn('Could not start Live MediaRecorder:', err);
      this.cleanupResources();
      return false;
    }
  }

  public resumeAudio() {
    if (this.stopped || !this.audioCtx) return;
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
  }

  public attachAudioStream(stream: MediaStream) {
    if (this.stopped || !this.audioCtx || !this.audioDest) return;
    this.resumeAudio();
    for (const track of stream.getAudioTracks()) {
      if (track.readyState === 'ended' || this.attachedAudioTrackIds.has(track.id)) continue;
      this.attachedAudioTrackIds.add(track.id);
      try {
        const single = new MediaStream([track]);
        const src = this.audioCtx.createMediaStreamSource(single);
        src.connect(this.audioDest);
      } catch {
        // Ignore tracks that cannot connect
      }
    }
  }

  public async stopAndBuildFile(liveId: string): Promise<File | null> {
    if (this.stopped) return null;
    this.stopped = true;
    this.active = false;
    const rec = this.recorder;
    if (!rec) {
      this.cleanupResources();
      return null;
    }

    const finalMime = rec.mimeType || this.mimeType || 'video/webm';

    await new Promise<void>((resolve) => {
      if (rec.state === 'inactive') {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimer);
        window.setTimeout(resolve, 90);
      };
      const fallbackTimer = window.setTimeout(done, 2200);
      rec.addEventListener('stop', done, { once: true });
      try {
        if (typeof rec.requestData === 'function' && rec.state === 'recording') {
          rec.requestData();
        }
      } catch {
        // ignore requestData errors
      }
      try {
        rec.stop();
      } catch {
        done();
      }
    });

    const isMp4 = finalMime.toLowerCase().includes('mp4');
    const normalizedMime = isMp4 ? 'video/mp4' : 'video/webm';
    const ext = isMp4 ? 'mp4' : 'webm';
    const blob = new Blob(this.chunks, { type: normalizedMime });
    this.chunks = [];
    this.cleanupResources();

    if (blob.size < 256) {
      this.lastError = 'Recording was too short or empty (no video bytes captured).';
      console.warn('LiveSessionRecorder produced tiny/empty blob:', blob.size);
      return null;
    }
    return new File([blob], `zihnora-live-${liveId}.${ext}`, { type: normalizedMime });
  }

  public abort() {
    this.stopped = true;
    this.active = false;
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // ignore
    }
    this.chunks = [];
    this.cleanupResources();
  }

  private cleanupResources() {
    if (this.canvasTimer !== null) {
      window.clearInterval(this.canvasTimer);
      this.canvasTimer = null;
    }
    if (this.canvasStream) {
      this.canvasStream.getTracks().forEach((t) => t.stop());
      this.canvasStream = null;
    }
    if (this.participants.size > 0) {
      for (const tile of this.participants.values()) {
        this.disposeVideo(tile.video);
      }
      this.participants.clear();
    }
    if (this.clonedTracks.length > 0) {
      this.clonedTracks.forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      this.clonedTracks = [];
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.audioDest = null;
    this.attachedAudioTrackIds.clear();
    this.recorder = null;
    this.mixedStream = null;
  }
}
