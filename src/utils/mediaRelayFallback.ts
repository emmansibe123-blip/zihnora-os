const AUDIO_PKT = 1;
const VIDEO_PKT = 2;
const TARGET_SAMPLE_RATE = 16_000;

function encodeRelayPacket(
  pktType: number,
  senderUid: string,
  extraHeader: number[],
  body: Uint8Array
): Uint8Array<ArrayBuffer> {
  const uidBytes = new TextEncoder().encode(senderUid.slice(0, 120));
  const buf = new ArrayBuffer(2 + uidBytes.length + extraHeader.length + body.length);
  const out = new Uint8Array(buf);
  out[0] = pktType;
  out[1] = uidBytes.length;
  out.set(uidBytes, 2);
  let offset = 2 + uidBytes.length;
  for (let i = 0; i < extraHeader.length; i++) {
    out[offset++] = extraHeader[i] & 0xff;
  }
  out.set(body, offset);
  return out;
}

function downsampleToInt16(input: Float32Array, inputRate: number, outputRate: number): Int16Array {
  if (inputRate <= outputRate) {
    const res = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      res[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return res;
  }
  const ratio = inputRate / outputRate;
  const newLen = Math.max(1, Math.floor(input.length / ratio));
  const result = new Int16Array(newLen);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < newLen) {
    const nextOffsetBuffer = Math.min(input.length, Math.round((offsetResult + 1) * ratio));
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer; i++) {
      accum += input[i];
      count++;
    }
    const sample = count > 0 ? accum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    result[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

export class RoomMediaRelayClient {
  private roomId: string;
  private myUid: string;
  private onRemoteVideoFrame: (uid: string, objectUrl: string | null) => void;
  private onRemoteAudioActivity?: (uid: string) => void;
  private onAudioBlocked?: () => void;

  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private active = false;
  private disposed = false;

  // Sender state
  private sendStream: MediaStream | null = null;
  private sendAudioEnabled = false;
  private sendVideoEnabled = false;
  private sendAudioCtx: AudioContext | null = null;
  private sendProcessor: ScriptProcessorNode | null = null;
  private sendVideoEl: HTMLVideoElement | null = null;
  private sendCanvas: HTMLCanvasElement | null = null;
  private sendVideoTimer: number | null = null;
  private encodingFrame = false;

  // Receiver state
  private recvAudioCtx: AudioContext | null = null;
  private recvGainMap = new Map<string, GainNode>();
  private recvNextTimeMap = new Map<string, number>();
  private recvVideoUrlMap = new Map<string, string>();
  private muted = false;

  constructor(opts: {
    roomId: string;
    myUid: string;
    onRemoteVideoFrame: (uid: string, objectUrl: string | null) => void;
    onRemoteAudioActivity?: (uid: string) => void;
    onAudioBlocked?: () => void;
  }) {
    this.roomId = opts.roomId;
    this.myUid = opts.myUid;
    this.onRemoteVideoFrame = opts.onRemoteVideoFrame;
    this.onRemoteAudioActivity = opts.onRemoteAudioActivity;
    this.onAudioBlocked = opts.onAudioBlocked;
  }

  public setEnabled(enabled: boolean) {
    if (this.disposed) return;
    if (enabled === this.active) return;
    this.active = enabled;
    if (enabled) {
      this.connectSocket();
      this.restartSenderPipelines();
    } else {
      this.stopSenderPipelines();
      this.closeSocket();
      this.clearRemoteMedia();
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    for (const gain of this.recvGainMap.values()) {
      gain.gain.value = muted ? 0 : 1;
    }
  }

  public unlockAudio() {
    if (typeof AudioContext !== 'undefined' && !this.recvAudioCtx) {
      try {
        this.recvAudioCtx = new AudioContext();
      } catch {
        // ignore if AudioContext construction fails before interaction
      }
    }
    if (this.recvAudioCtx && this.recvAudioCtx.state === 'suspended') {
      void this.recvAudioCtx.resume().catch(() => {});
    }
    if (this.sendAudioCtx && this.sendAudioCtx.state === 'suspended') {
      void this.sendAudioCtx.resume().catch(() => {});
    }
  }

  public updateOutgoingMedia(
    stream: MediaStream | null,
    opts: { sendAudio: boolean; sendVideo: boolean }
  ) {
    const streamChanged = this.sendStream !== stream;
    const flagsChanged =
      this.sendAudioEnabled !== opts.sendAudio || this.sendVideoEnabled !== opts.sendVideo;
    this.sendStream = stream;
    this.sendAudioEnabled = opts.sendAudio;
    this.sendVideoEnabled = opts.sendVideo;

    if (!this.active) return;
    if (streamChanged || flagsChanged) {
      this.restartSenderPipelines();
    }
  }

  public clearPeer(uid: string) {
    const oldUrl = this.recvVideoUrlMap.get(uid);
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      this.recvVideoUrlMap.delete(uid);
      this.onRemoteVideoFrame(uid, null);
    }
    this.recvNextTimeMap.delete(uid);
    this.recvGainMap.delete(uid);
  }

  public dispose() {
    this.disposed = true;
    this.active = false;
    this.stopSenderPipelines();
    this.closeSocket();
    this.clearRemoteMedia();
    if (this.recvAudioCtx) {
      void this.recvAudioCtx.close().catch(() => {});
      this.recvAudioCtx = null;
    }
  }

  private clearRemoteMedia() {
    for (const [uid, url] of this.recvVideoUrlMap) {
      URL.revokeObjectURL(url);
      this.onRemoteVideoFrame(uid, null);
    }
    this.recvVideoUrlMap.clear();
    this.recvNextTimeMap.clear();
    this.recvGainMap.clear();
  }

  private connectSocket() {
    if (this.disposed || !this.active || typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws/media-relay?room=${encodeURIComponent(
      this.roomId
    )}&uid=${encodeURIComponent(this.myUid)}`;

    try {
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onmessage = (ev) => {
        if (this.disposed || !this.active || !(ev.data instanceof ArrayBuffer)) return;
        this.handleBinaryPacket(new Uint8Array(ev.data));
      };

      ws.onclose = () => {
        if (this.ws === ws) this.ws = null;
        if (this.pingTimer !== null) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (!this.disposed && this.active && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.connectSocket();
          }, 2000);
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      if (!this.disposed && this.active && this.reconnectTimer === null) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connectSocket();
        }, 2500);
      }
    }
  }

  private closeSocket() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }
  }

  private stopSenderPipelines() {
    if (this.sendVideoTimer !== null) {
      window.clearInterval(this.sendVideoTimer);
      this.sendVideoTimer = null;
    }
    if (this.sendVideoEl) {
      this.sendVideoEl.srcObject = null;
      this.sendVideoEl = null;
    }
    this.sendCanvas = null;
    this.encodingFrame = false;

    if (this.sendProcessor) {
      try {
        this.sendProcessor.disconnect();
        this.sendProcessor.onaudioprocess = null;
      } catch {
        // ignore
      }
      this.sendProcessor = null;
    }
    if (this.sendAudioCtx) {
      void this.sendAudioCtx.close().catch(() => {});
      this.sendAudioCtx = null;
    }
  }

  private restartSenderPipelines() {
    this.stopSenderPipelines();
    if (!this.active || this.disposed || !this.sendStream) return;

    const audioTracks = this.sendStream.getAudioTracks().filter((t) => t.readyState !== 'ended');
    if (this.sendAudioEnabled && audioTracks.length > 0 && typeof AudioContext !== 'undefined') {
      try {
        const ctx = new AudioContext();
        this.sendAudioCtx = ctx;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const audioOnlyStream = new MediaStream([audioTracks[0]]);
        const src = ctx.createMediaStreamSource(audioOnlyStream);
        const proc = ctx.createScriptProcessor(2048, 1, 1);
        const silentGain = ctx.createGain();
        silentGain.gain.value = 0;

        proc.onaudioprocess = (ev) => {
          if (
            !this.active ||
            !this.sendAudioEnabled ||
            !this.ws ||
            this.ws.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          const track = audioTracks[0];
          if (!track || !track.enabled || track.readyState === 'ended') return;
          if (this.ws.bufferedAmount > 96_000) return;

          const input = ev.inputBuffer.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < input.length; i += 8) {
            const v = Math.abs(input[i]);
            if (v > peak) peak = v;
          }
          if (peak < 0.0007) return; // Gentle silence gate preserves softer voices

          const pcm16 = downsampleToInt16(input, ctx.sampleRate, TARGET_SAMPLE_RATE);
          const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
          const pkt = encodeRelayPacket(
            AUDIO_PKT,
            this.myUid,
            [(TARGET_SAMPLE_RATE >> 8) & 0xff, TARGET_SAMPLE_RATE & 0xff],
            bytes
          );
          try {
            this.ws.send(pkt);
          } catch {
            // ignore transient ws send error
          }
        };

        src.connect(proc);
        proc.connect(silentGain);
        silentGain.connect(ctx.destination);
        this.sendProcessor = proc;
      } catch {
        // ignore audio capture setup failure
      }
    }

    const videoTracks = this.sendStream.getVideoTracks().filter((t) => t.readyState !== 'ended');
    if (this.sendVideoEnabled && videoTracks.length > 0 && typeof document !== 'undefined') {
      const vid = document.createElement('video');
      vid.muted = true;
      vid.playsInline = true;
      vid.srcObject = new MediaStream([videoTracks[0]]);
      void vid.play().catch(() => {});
      this.sendVideoEl = vid;

      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 240;
      this.sendCanvas = canvas;
      const ctx2d = canvas.getContext('2d');

      this.sendVideoTimer = window.setInterval(() => {
        if (
          !this.active ||
          !this.sendVideoEnabled ||
          this.encodingFrame ||
          !this.ws ||
          this.ws.readyState !== WebSocket.OPEN ||
          this.ws.bufferedAmount > 140_000 ||
          !ctx2d ||
          !this.sendVideoEl ||
          this.sendVideoEl.readyState < 2
        ) {
          return;
        }
        const track = videoTracks[0];
        if (!track || !track.enabled || track.readyState === 'ended') return;

        const vw = this.sendVideoEl.videoWidth || 320;
        const vh = this.sendVideoEl.videoHeight || 240;
        const outW = 320;
        const outH = Math.max(180, Math.min(360, Math.round((vh / Math.max(1, vw)) * outW)));
        if (canvas.width !== outW || canvas.height !== outH) {
          canvas.width = outW;
          canvas.height = outH;
        }
        ctx2d.drawImage(this.sendVideoEl, 0, 0, outW, outH);

        this.encodingFrame = true;
        canvas.toBlob(
          async (blob) => {
            try {
              if (!blob || !this.active || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
                return;
              }
              const arr = new Uint8Array(await blob.arrayBuffer());
              if (arr.length > 0 && arr.length < 320_000) {
                const pkt = encodeRelayPacket(VIDEO_PKT, this.myUid, [], arr);
                this.ws.send(pkt);
              }
            } catch {
              // ignore transient video frame error
            } finally {
              this.encodingFrame = false;
            }
          },
          'image/jpeg',
          0.55
        );
      }, 160);
    }
  }

  private handleBinaryPacket(buf: Uint8Array) {
    if (buf.length < 4) return;
    const pktType = buf[0];
    const uidLen = buf[1];
    if (uidLen === 0 || 2 + uidLen >= buf.length) return;
    const senderUid = new TextDecoder().decode(buf.subarray(2, 2 + uidLen));
    if (!senderUid || senderUid === this.myUid) return;

    const payloadStart = 2 + uidLen;

    if (pktType === AUDIO_PKT) {
      if (buf.length - payloadStart < 4) return;
      const sampleRate = ((buf[payloadStart] << 8) | buf[payloadStart + 1]) || TARGET_SAMPLE_RATE;
      const pcmStart = payloadStart + 2;
      const byteLen = buf.length - pcmStart;
      const sampleCount = Math.floor(byteLen / 2);
      if (sampleCount <= 0) return;

      const pcmCopy = buf.slice(pcmStart, pcmStart + sampleCount * 2);
      const int16 = new Int16Array(pcmCopy.buffer);
      this.playRemotePcm(senderUid, int16, sampleRate);
      this.onRemoteAudioActivity?.(senderUid);
      return;
    }

    if (pktType === VIDEO_PKT) {
      const jpegBytes = buf.slice(payloadStart);
      if (jpegBytes.length < 100) return;
      const blob = new Blob([jpegBytes], { type: 'image/jpeg' });
      const nextUrl = URL.createObjectURL(blob);
      const prevUrl = this.recvVideoUrlMap.get(senderUid);
      this.recvVideoUrlMap.set(senderUid, nextUrl);
      this.onRemoteVideoFrame(senderUid, nextUrl);
      if (prevUrl) {
        window.setTimeout(() => URL.revokeObjectURL(prevUrl), 250);
      }
    }
  }

  private playRemotePcm(senderUid: string, int16: Int16Array, sampleRate: number) {
    if (typeof AudioContext === 'undefined') return;
    if (!this.recvAudioCtx) {
      try {
        this.recvAudioCtx = new AudioContext();
      } catch {
        return;
      }
    }
    const ctx = this.recvAudioCtx;
    if (ctx.state === 'suspended') {
      this.onAudioBlocked?.();
      void ctx.resume().catch(() => {});
      return;
    }

    let gain = this.recvGainMap.get(senderUid);
    if (!gain) {
      gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : 1;
      gain.connect(ctx.destination);
      this.recvGainMap.set(senderUid, gain);
    }

    const audioBuf = ctx.createBuffer(1, int16.length, sampleRate);
    const ch = audioBuf.getChannelData(0);
    for (let i = 0; i < int16.length; i++) {
      ch[i] = int16[i] / 32768;
    }

    const now = ctx.currentTime;
    let nextTime = this.recvNextTimeMap.get(senderUid) ?? now + 0.04;
    if (nextTime < now - 0.05 || nextTime > now + 0.35) {
      nextTime = now + 0.04;
    }

    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(gain);
    src.start(nextTime);
    this.recvNextTimeMap.set(senderUid, nextTime + audioBuf.duration);
  }
}
