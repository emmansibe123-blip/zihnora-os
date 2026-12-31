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
  kind: 'offer' | 'answer' | 'candidate' | 'kick' | 'mute_control';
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
  }) {
    this.liveId = opts.liveId;
    this.fbUser = opts.fbUser;
    this.viewerBootEpoch = opts.viewerBootEpoch;
    this.onRemoteStreamsChange = opts.onRemoteStreamsChange;
    this.onPeerStatesChange = opts.onPeerStatesChange;
    this.onKicked = opts.onKicked;
    this.onMuteControl = opts.onMuteControl;
    this.onRelayNeeded = opts.onRelayNeeded;
    void refreshLiveRtcConfig();
  }

  public requestMediaRelay(targetUid: string) {
    if (this.disposed || !targetUid || targetUid === this.fbUser.uid) return;
    void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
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
          !existingOut ||
          existingOut.pc.connectionState === 'failed' ||
          existingOut.pc.connectionState === 'closed'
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
        void postLiveSignalRelay(this.liveId, myUid, {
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
    this.viewerBootEpoch = Date.now();
    this.sentHelloEpochs.clear();
    for (const bUid of [...this.inPeers.keys()]) {
      this.closeInPeer(bUid);
    }
    this.closeAllOutPeers();
    for (const p of activeStageBroadcasters) {
      if (p.uid !== this.fbUser.uid) {
        this.setPeerState(p.uid, 'connecting');
        void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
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
      | (Omit<SocialLiveSignal, 'kind'> & { kind: 'offer' | 'answer' | 'candidate' | 'kick' | 'mute_control' })
  ) {
    if (this.disposed) return;
    if (this.processedSignalIds.has(sig.id)) return;
    this.processedSignalIds.add(sig.id);
    if (this.processedSignalIds.size > 2500) {
      this.processedSignalIds.clear();
      this.processedSignalIds.add(sig.id);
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
          const isStillConnecting =
            !isFailedOrClosed && Date.now() - existing.createdAt < CONNECTING_GRACE_MS;

          if (isConnected) {
            existing.targetBootEpoch = sig.sessionEpoch;
            return;
          }
          // Keep an active connecting RTCPeerConnection alive long enough for ICE/DTLS to finish!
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
      void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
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
        entry.disconnectTimer = window.setTimeout(() => {
          if (
            this.outPeers.get(peerUid) === entry &&
            (pc.connectionState === 'disconnected' || pc.iceConnectionState === 'disconnected')
          ) {
            this.closeOutPeer(peerUid, entry);
            if (this.localStream) {
              void this.startOutboundOffer(peerUid, targetBootEpoch);
            }
          }
        }, 4500);
      }
    };

    pc.onconnectionstatechange = handleOutState;
    pc.oniceconnectionstatechange = handleOutState;

    try {
      const offer = await pc.createOffer();
      if (this.disposed || this.outPeers.get(peerUid) !== entry) return;
      await pc.setLocalDescription(offer);
      await postLiveSignalRelay(this.liveId, this.fbUser.uid, {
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
      void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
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
            void postLiveSignalRelay(this.liveId, this.fbUser.uid, {
              toUid: broadcasterUid,
              sessionEpoch: this.viewerBootEpoch,
              kind: 'candidate',
              payload: JSON.stringify({ hello: true, stageEpoch: sessionEpoch, force: true }),
            });
          }
        }, 4500);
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
      await postLiveSignalRelay(this.liveId, this.fbUser.uid, {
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
    this.closeAllOutPeers();
    for (const bUid of [...this.inPeers.keys()]) {
      this.closeInPeer(bUid);
    }
    this.peerStates.clear();
    this.processedSignalIds.clear();
    this.sentHelloEpochs.clear();
  }
}

/**
 * Mixes host video (or synthesized canvas visual in audio-only mode) + local mic +
 * any remote co-broadcaster audio tracks into a single downloadable/uploadable WebM/MP4 File.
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
  private stopped = false;
  private active = false;
  private lastError: string | null = null;

  public isRecording(): boolean {
    return this.active && !this.stopped && this.recorder !== null && this.recorder.state !== 'inactive';
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  private buildRecorder(stream: MediaStream, preferredMime: string): MediaRecorder {
    const attempts: Array<MediaRecorderOptions | undefined> = [];
    if (preferredMime) {
      attempts.push({
        mimeType: preferredMime,
        videoBitsPerSecond: 450_000,
        audioBitsPerSecond: 64_000,
      });
      attempts.push({ mimeType: preferredMime });
    }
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

  public start(opts: {
    hostStream: MediaStream | null;
    title: string;
    hostName: string;
    topic: string;
    mode: 'camera' | 'audio' | 'screen';
  }): boolean {
    if (typeof MediaRecorder === 'undefined') {
      this.lastError = 'MediaRecorder is not supported in this browser.';
      return false;
    }
    this.cleanupResources();
    this.chunks = [];
    this.stopped = false;
    this.active = false;
    this.lastError = null;

    const mixed = new MediaStream();
    this.mixedStream = mixed;

    const liveVideoTrack =
      opts.mode !== 'audio'
        ? opts.hostStream?.getVideoTracks().find((t) => t.readyState === 'live')
        : undefined;

    if (liveVideoTrack) {
      try {
        // Clone so preview camera flips/stops cannot kill the recording track prematurely
        const cloned = liveVideoTrack.clone();
        this.clonedTracks.push(cloned);
        mixed.addTrack(cloned);
      } catch {
        mixed.addTrack(liveVideoTrack);
      }
    } else if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      let frame = 0;
      const drawFrame = () => {
        if (!ctx) return;
        frame += 1;
        const grad = ctx.createLinearGradient(0, 0, 640, 360);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.55, '#1e1b4b');
        grad.addColorStop(1, '#3b0764');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 640, 360);

        const pulse = 52 + Math.sin(frame * 0.25) * 8;
        ctx.beginPath();
        ctx.arc(320, 145, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.fillRect(278, 36, 84, 24);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ZIHNORA LIVE', 320, 52);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(opts.title.slice(0, 42), 320, 240);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '14px sans-serif';
        ctx.fillText(`${opts.hostName} • ${opts.topic}`, 320, 272);
      };
      drawFrame();
      this.canvasTimer = window.setInterval(drawFrame, 250);
      if (typeof canvas.captureStream === 'function') {
        const cs = canvas.captureStream(8);
        this.canvasStream = cs;
        const ct = cs.getVideoTracks()[0];
        if (ct) mixed.addTrack(ct);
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

    const candidates = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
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
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };
      rec.onerror = (ev) => {
        console.warn('Live MediaRecorder runtime error:', ev);
      };
      try {
        rec.start(500);
      } catch {
        rec.start();
      }
      this.active = true;
      return true;
    };

    try {
      return tryAttachAndStart(mixed, chosen);
    } catch (err) {
      // Fallback: if audio destination caused MediaRecorder failure, retry video-only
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
        // Allow any trailing dataavailable event queued right after onstop to flush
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
