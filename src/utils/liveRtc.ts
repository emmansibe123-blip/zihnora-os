import type { User } from 'firebase/auth';
import {
  deleteLiveRtcSignal,
  sendLiveRtcSignal,
} from '../communityFirebase';
import type { SocialLiveSignal } from '../types';

export const LIVE_RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
  iceCandidatePoolSize: 6,
};

interface OutPeerEntry {
  peerUid: string;
  targetBootEpoch: number;
  localEpoch: number;
  pc: RTCPeerConnection;
  pendingCandidates: RTCIceCandidateInit[];
}

interface InPeerEntry {
  broadcasterUid: string;
  sessionEpoch: number;
  pc: RTCPeerConnection;
  pendingCandidates: RTCIceCandidateInit[];
}

/**
 * Zero-glare Multi-Broadcaster WebRTC Mesh Controller over Firestore signaling.
 *
 * Design:
 * - Every active Broadcaster (Host or on-stage Co-Broadcaster) creates a dedicated
 *   send-only peer connection TO each connected Viewer/Peer (`outPeers`).
 * - Viewers & Co-Broadcasters receive offers (`inPeers`), set remote SDP, flush ICE
 *   candidates, reply with SDP answer, and expose incoming `MediaStream` per broadcaster.
 * - If a Viewer enters or reloads after a Broadcaster already opened the room, the Viewer
 *   sends a lightweight `{ hello: true }` signal carrying its `viewerBootEpoch` so the
 *   Broadcaster cleanly resets stale state and initiates a fresh `offer`.
 */
export class LiveRtcMeshManager {
  private liveId: string;
  private fbUser: User;
  private viewerBootEpoch: number;
  private onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;

  private localStream: MediaStream | null = null;
  private localEpoch = 0;

  private outPeers = new Map<string, OutPeerEntry>();
  private inPeers = new Map<string, InPeerEntry>();
  private remoteStreams = new Map<string, MediaStream>();
  private processedSignalIds = new Set<string>();
  private sentHelloEpochs = new Map<string, string>();
  private disposed = false;

  constructor(opts: {
    liveId: string;
    fbUser: User;
    viewerBootEpoch: number;
    onRemoteStreamsChange: (streams: Record<string, MediaStream>) => void;
  }) {
    this.liveId = opts.liveId;
    this.fbUser = opts.fbUser;
    this.viewerBootEpoch = opts.viewerBootEpoch;
    this.onRemoteStreamsChange = opts.onRemoteStreamsChange;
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
   * Synchronize outbound offers to all active viewers/participants in the room,
   * and send hello triggers to active stage broadcasters we are not yet receiving.
   */
  public syncPeers(opts: {
    activePeerUids: string[];
    activeStageBroadcasters: Array<{ uid: string; sessionEpoch: number }>;
  }) {
    if (this.disposed) return;
    const myUid = this.fbUser.uid;
    const activeSet = new Set(opts.activePeerUids.filter((u) => u && u !== myUid));

    // Close outbound peers no longer active in room
    for (const [peerUid, entry] of this.outPeers.entries()) {
      if (!activeSet.has(peerUid) || !this.localStream) {
        this.closeOutPeer(peerUid, entry);
      }
    }

    // Create outbound offer if we have local stream and don't have an active PC for this peer yet
    if (this.localStream && this.localEpoch > 0) {
      for (const peerUid of activeSet) {
        if (!this.outPeers.has(peerUid)) {
          void this.startOutboundOffer(peerUid, 1);
        }
      }
    }

    // Clean up inbound streams for broadcasters who left the stage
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

    // Ensure we request streams from active broadcasters we aren't connected to yet
    for (const [bUid, bEpoch] of stageMap.entries()) {
      const existingIn = this.inPeers.get(bUid);
      const alreadyReceiving =
        existingIn &&
        existingIn.sessionEpoch === bEpoch &&
        this.remoteStreams.has(bUid) &&
        existingIn.pc.connectionState !== 'failed' &&
        existingIn.pc.connectionState !== 'closed';
      if (alreadyReceiving) continue;

      const key = `${bEpoch}:${this.viewerBootEpoch}`;
      if (this.sentHelloEpochs.get(bUid) !== key) {
        this.sentHelloEpochs.set(bUid, key);
        void sendLiveRtcSignal(this.fbUser, this.liveId, {
          toUid: bUid,
          sessionEpoch: this.viewerBootEpoch,
          kind: 'candidate',
          payload: JSON.stringify({ hello: true, stageEpoch: bEpoch }),
        });
      }
    }
  }

  /**
   * Force renegotiation/hello for all broadcasters (e.g. when user clicks Reconnect).
   */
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
    this.syncPeers({ activePeerUids, activeStageBroadcasters });
  }

  public async handleIncomingSignals(signals: SocialLiveSignal[]) {
    if (this.disposed) return;
    for (const sig of signals) {
      if (this.processedSignalIds.has(sig.id)) continue;
      this.processedSignalIds.add(sig.id);
      // Clean up consumed signal doc asynchronously
      void deleteLiveRtcSignal(this.liveId, sig.id);

      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(sig.payload) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (!parsed) continue;

      // 1. Viewer Hello / Reconnect trigger received by Broadcaster
      if (sig.kind === 'candidate' && parsed.hello === true) {
        if (this.localStream && this.localEpoch > 0) {
          const existing = this.outPeers.get(sig.fromUid);
          if (
            !existing ||
            existing.targetBootEpoch !== sig.sessionEpoch ||
            existing.pc.connectionState === 'failed' ||
            existing.pc.connectionState === 'closed'
          ) {
            if (existing) this.closeOutPeer(sig.fromUid, existing);
            await this.startOutboundOffer(sig.fromUid, sig.sessionEpoch);
          }
        }
        continue;
      }

      // 2. Offer received by Viewer / Co-Broadcaster
      if (sig.kind === 'offer' && typeof parsed.sdp === 'string') {
        await this.handleOffer(sig.fromUid, sig.sessionEpoch, {
          type: 'offer',
          sdp: parsed.sdp,
        });
        continue;
      }

      // 3. Answer received by Broadcaster
      if (sig.kind === 'answer' && typeof parsed.sdp === 'string') {
        const outEntry = this.outPeers.get(sig.fromUid);
        if (!outEntry || outEntry.localEpoch !== sig.sessionEpoch) continue;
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
        continue;
      }

      // 4. ICE Candidate (could belong to either inbound PC or outbound PC)
      if (sig.kind === 'candidate' && parsed.candidate) {
        const cand = parsed.candidate as RTCIceCandidateInit;
        const inEntry = this.inPeers.get(sig.fromUid);
        const outEntry = this.outPeers.get(sig.fromUid);

        if (inEntry && inEntry.sessionEpoch === sig.sessionEpoch) {
          if (inEntry.pc.remoteDescription) {
            await inEntry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            inEntry.pendingCandidates.push(cand);
          }
        } else if (outEntry && outEntry.localEpoch === sig.sessionEpoch) {
          if (outEntry.pc.remoteDescription) {
            await outEntry.pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            outEntry.pendingCandidates.push(cand);
          }
        }
      }
    }
  }

  private async startOutboundOffer(peerUid: string, targetBootEpoch: number) {
    if (this.disposed || !this.localStream || this.localEpoch <= 0) return;
    const localEpoch = this.localEpoch;
    const pc = new RTCPeerConnection(LIVE_RTC_CONFIG);
    const entry: OutPeerEntry = {
      peerUid,
      targetBootEpoch,
      localEpoch,
      pc,
      pendingCandidates: [],
    };
    this.outPeers.set(peerUid, entry);

    for (const track of this.localStream.getTracks()) {
      pc.addTrack(track, this.localStream);
    }

    pc.onicecandidate = (ev) => {
      if (this.disposed || !ev.candidate || this.outPeers.get(peerUid) !== entry) return;
      void sendLiveRtcSignal(this.fbUser, this.liveId, {
        toUid: peerUid,
        sessionEpoch: localEpoch,
        kind: 'candidate',
        payload: JSON.stringify({ candidate: ev.candidate.toJSON() }),
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (this.outPeers.get(peerUid) === entry) {
          this.closeOutPeer(peerUid, entry);
        }
      }
    };

    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: false,
        offerToReceiveVideo: false,
      });
      if (this.disposed || this.outPeers.get(peerUid) !== entry) return;
      await pc.setLocalDescription(offer);
      await sendLiveRtcSignal(this.fbUser, this.liveId, {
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

    const pc = new RTCPeerConnection(LIVE_RTC_CONFIG);
    const entry: InPeerEntry = {
      broadcasterUid,
      sessionEpoch,
      pc,
      pendingCandidates: [],
    };
    this.inPeers.set(broadcasterUid, entry);

    const assembledStream = new MediaStream();

    pc.ontrack = (ev) => {
      if (this.disposed || this.inPeers.get(broadcasterUid) !== entry) return;
      const incomingTrack = ev.track;
      if (!assembledStream.getTracks().some((t) => t.id === incomingTrack.id)) {
        assembledStream.addTrack(incomingTrack);
      }
      if (ev.streams[0]) {
        for (const t of ev.streams[0].getTracks()) {
          if (!assembledStream.getTracks().some((x) => x.id === t.id)) {
            assembledStream.addTrack(t);
          }
        }
      }
      this.remoteStreams.set(broadcasterUid, assembledStream);
      this.emitRemoteStreams();
    };

    pc.onicecandidate = (ev) => {
      if (this.disposed || !ev.candidate || this.inPeers.get(broadcasterUid) !== entry) return;
      void sendLiveRtcSignal(this.fbUser, this.liveId, {
        toUid: broadcasterUid,
        sessionEpoch,
        kind: 'candidate',
        payload: JSON.stringify({ candidate: ev.candidate.toJSON() }),
      });
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        if (this.inPeers.get(broadcasterUid) === entry) {
          this.sentHelloEpochs.delete(broadcasterUid);
        }
      }
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      for (const cand of entry.pendingCandidates) {
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
      }
      entry.pendingCandidates = [];

      const answer = await pc.createAnswer();
      if (this.disposed || this.inPeers.get(broadcasterUid) !== entry) return;
      await pc.setLocalDescription(answer);
      await sendLiveRtcSignal(this.fbUser, this.liveId, {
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

  private closeOutPeer(peerUid: string, entry: OutPeerEntry) {
    if (this.outPeers.get(peerUid) === entry) {
      this.outPeers.delete(peerUid);
    }
    try {
      entry.pc.onicecandidate = null;
      entry.pc.onconnectionstatechange = null;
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
    if (entry) {
      this.inPeers.delete(broadcasterUid);
      try {
        entry.pc.ontrack = null;
        entry.pc.onicecandidate = null;
        entry.pc.onconnectionstatechange = null;
        entry.pc.close();
      } catch {
        // ignore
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
  private canvasTimer: number | null = null;
  private canvasStream: MediaStream | null = null;
  private mixedStream: MediaStream | null = null;
  private stopped = false;

  public start(opts: {
    hostStream: MediaStream | null;
    title: string;
    hostName: string;
    topic: string;
    mode: 'camera' | 'audio' | 'screen';
  }): boolean {
    if (typeof MediaRecorder === 'undefined') return false;
    this.cleanupResources();
    this.chunks = [];
    this.stopped = false;

    const mixed = new MediaStream();
    this.mixedStream = mixed;

    // 1. Video track (either host video/screen track OR clean fallback canvas card for audio mode)
    const videoTracks = opts.hostStream?.getVideoTracks() || [];
    if (videoTracks.length > 0 && opts.mode !== 'audio') {
      mixed.addTrack(videoTracks[0]);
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
      this.canvasTimer = window.setInterval(drawFrame, 300);
      if (typeof canvas.captureStream === 'function') {
        const cs = canvas.captureStream(4);
        this.canvasStream = cs;
        const ct = cs.getVideoTracks()[0];
        if (ct) mixed.addTrack(ct);
      }
    }

    // 2. Mix audio via AudioContext so guest audio can be added dynamically too
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const actx = new AudioCtx();
        this.audioCtx = actx;
        const dest = actx.createMediaStreamDestination();
        this.audioDest = dest;
        if (opts.hostStream) {
          this.attachAudioStream(opts.hostStream);
        }
        dest.stream.getAudioTracks().forEach((t) => mixed.addTrack(t));
      } else if (opts.hostStream) {
        opts.hostStream.getAudioTracks().forEach((t) => mixed.addTrack(t));
      }
    } catch {
      if (opts.hostStream) {
        opts.hostStream.getAudioTracks().forEach((t) => mixed.addTrack(t));
      }
    }

    if (mixed.getTracks().length === 0) {
      this.cleanupResources();
      return false;
    }

    const candidates = [
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm',
      'video/mp4',
    ];
    let chosen = '';
    for (const m of candidates) {
      if (MediaRecorder.isTypeSupported(m)) {
        chosen = m;
        break;
      }
    }
    this.mimeType = chosen || 'video/webm';

    try {
      const rec = new MediaRecorder(mixed, {
        ...(chosen ? { mimeType: chosen } : {}),
        videoBitsPerSecond: 450_000,
        audioBitsPerSecond: 64_000,
      });
      this.recorder = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.chunks.push(ev.data);
        }
      };
      rec.start(1000);
      return true;
    } catch (err) {
      console.warn('Could not start Live MediaRecorder:', err);
      this.cleanupResources();
      return false;
    }
  }

  public attachAudioStream(stream: MediaStream) {
    if (this.stopped || !this.audioCtx || !this.audioDest) return;
    for (const track of stream.getAudioTracks()) {
      if (this.attachedAudioTrackIds.has(track.id)) continue;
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
    const rec = this.recorder;
    if (!rec) {
      this.cleanupResources();
      return null;
    }

    await new Promise<void>((resolve) => {
      if (rec.state === 'inactive') {
        resolve();
        return;
      }
      const fallbackTimer = window.setTimeout(resolve, 1800);
      rec.onstop = () => {
        window.clearTimeout(fallbackTimer);
        resolve();
      };
      try {
        rec.stop();
      } catch {
        window.clearTimeout(fallbackTimer);
        resolve();
      }
    });

    const isMp4 = this.mimeType.includes('mp4');
    const normalizedMime = isMp4 ? 'video/mp4' : 'video/webm';
    const ext = isMp4 ? 'mp4' : 'webm';
    const blob = new Blob(this.chunks, { type: normalizedMime });
    this.chunks = [];
    this.cleanupResources();

    if (blob.size < 2048) return null;
    return new File([blob], `zihnora-live-${liveId}.${ext}`, { type: normalizedMime });
  }

  public abort() {
    this.stopped = true;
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
