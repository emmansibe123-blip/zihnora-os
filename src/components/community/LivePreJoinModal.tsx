import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Lock,
  Mic,
  MicOff,
  Radio,
  ShieldCheck,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { Language, SocialLiveSession } from '../../types';

export interface PreJoinConfirmationPayload {
  micEnabled: boolean;
  camEnabled: boolean;
  audioDeviceId: string;
  videoDeviceId: string;
  inviteCode: string;
  joinAsViewerOnly?: boolean;
  requestToSpeakNote?: string;
}

interface LivePreJoinModalProps {
  language: Language;
  session: SocialLiveSession;
  initialInviteCode?: string;
  isHost: boolean;
  displayName: string;
  avatarUrl: string;
  onCancel: () => void;
  onConfirmJoin: (opts: PreJoinConfirmationPayload) => void;
}

export const LivePreJoinModal: React.FC<LivePreJoinModalProps> = ({
  language,
  session,
  initialInviteCode = '',
  isHost,
  displayName,
  avatarUrl,
  onCancel,
  onConfirmJoin,
}) => {
  const isBn = language === 'bn';
  const roomType = session.roomType || 'group';
  const isSoloQA = roomType === 'solo_qa';
  const isCoaching = roomType === 'coaching';

  const [micEnabled, setMicEnabled] = useState(!isSoloQA || isHost);
  const [camEnabled, setCamEnabled] = useState(session.mode !== 'audio' && (!isSoloQA || isHost));
  const [inviteCode, setInviteCode] = useState(initialInviteCode);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDeviceId, setAudioDeviceId] = useState('');
  const [videoDeviceId, setVideoDeviceId] = useState('');
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [testingMedia, setTestingMedia] = useState(!isSoloQA || isHost);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const cleanupPreview = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      previewStreamRef.current = null;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (!testingMedia) {
      cleanupPreview();
      setMicLevel(0);
      return;
    }
    let cancelled = false;
    const startPreview = async () => {
      cleanupPreview();
      setPermissionError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setPermissionError(
          isBn
            ? 'এই ব্রাউজারে ক্যামেরা/মাইক্রোফোন অ্যাক্সেস সাপোর্টেড নয়।'
            : 'Camera/microphone access is not supported in this browser.'
        );
        return;
      }

      try {
        const audioConstraint: MediaTrackConstraints | boolean = micEnabled
          ? {
              ...(audioDeviceId ? { deviceId: { exact: audioDeviceId } } : {}),
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            }
          : false;
        const videoConstraint: MediaTrackConstraints | boolean = camEnabled
          ? {
              ...(videoDeviceId ? { deviceId: { exact: videoDeviceId } } : { facingMode: 'user' }),
              width: { ideal: 640, max: 1280 },
              height: { ideal: 360, max: 720 },
            }
          : false;

        let stream: MediaStream | null = null;
        if (audioConstraint || videoConstraint) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: audioConstraint,
              video: videoConstraint,
            });
          } catch {
            if (audioConstraint) {
              stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraint, video: false });
              setCamEnabled(false);
            }
          }
        }

        if (cancelled) {
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }

        previewStreamRef.current = stream;
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
          previewVideoRef.current.play().catch(() => {});
        }

        const list = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        if (!cancelled) setDevices(list);

        if (stream && stream.getAudioTracks().length > 0 && micEnabled) {
          const Ctx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (Ctx) {
            const ctx = new Ctx();
            audioCtxRef.current = ctx;
            const src = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            src.connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);
            const pump = () => {
              if (cancelled) return;
              analyser.getByteFrequencyData(data);
              let sum = 0;
              for (let i = 0; i < data.length; i += 1) sum += data[i];
              const avg = sum / Math.max(1, data.length);
              setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
              rafRef.current = requestAnimationFrame(pump);
            };
            rafRef.current = requestAnimationFrame(pump);
          }
        } else {
          setMicLevel(0);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        setPermissionError(
          msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('notallowed')
            ? isBn
              ? 'ক্যামেরা বা মাইক্রোফোন পারমিশন ব্লক করা আছে। ব্রাউজার সেটিংস থেকে Allow দিন।'
              : 'Camera/microphone permission was denied. Please allow access in browser settings.'
            : isBn
              ? 'ক্যামেরা বা মাইক পাওয়া যায়নি — আপনি তবুও অডিও/ভিউয়ার হিসেবে যুক্ত হতে পারবেন।'
              : 'Could not open camera/mic — you can still join as viewer or retry permissions.'
        );
      }
    };

    void startPreview();
    return () => {
      cancelled = true;
      cleanupPreview();
    };
  }, [testingMedia, micEnabled, camEnabled, audioDeviceId, videoDeviceId, isBn]);

  const audioInputs = devices.filter((d) => d.kind === 'audioinput');
  const videoInputs = devices.filter((d) => d.kind === 'videoinput');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    cleanupPreview();
    onConfirmJoin({
      micEnabled,
      camEnabled,
      audioDeviceId,
      videoDeviceId,
      inviteCode: inviteCode.trim(),
      joinAsViewerOnly: isSoloQA && !isHost,
    });
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl rounded-2xl border overflow-hidden shadow-2xl max-h-[92vh] flex flex-col"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--fm-line)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
              {isCoaching ? (
                <GraduationCap className="w-4 h-4" />
              ) : isSoloQA ? (
                <Radio className="w-4 h-4" />
              ) : (
                <Users className="w-4 h-4" />
              )}
              <span>
                {isCoaching
                  ? isBn
                    ? '১-অন-১ লাইভ কোচিং প্রি-চেক'
                    : '1-on-1 Live Coaching Pre-Check'
                  : isSoloQA
                    ? isBn
                      ? 'সোলো লাইভ ও প্রশ্নোত্তর'
                      : 'Solo Live Stream + Q&A'
                    : isBn
                      ? 'গ্রুপ লাইভ প্রি-জয়েন চেক'
                      : 'Group Live Room Pre-Join Check'}
              </span>
            </div>
            <h3 className="text-lg font-bold truncate mt-0.5">{session.title}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              cleanupPreview();
              onCancel();
            }}
            className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 hover:opacity-80"
            style={{ borderColor: 'var(--fm-line)' }}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Coach / Host Info Banner */}
          <div
            className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--fm-line)', background: 'rgba(15,23,42,0.45)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              {session.hostAvatar ? (
                <img
                  src={session.hostAvatar}
                  alt={session.hostName}
                  className="w-11 h-11 rounded-full object-cover border border-white/20"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center">
                  {(session.hostName || 'H').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{session.hostName}</p>
                <p className="text-xs opacity-75 truncate">
                  {session.coachInfo || session.topic}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              {session.visibility === 'private' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <Lock className="w-3.5 h-3.5" />
                  {isBn ? 'প্রাইভেট রুম' : 'Private Room'}
                </span>
              )}
              {session.approvalRequired && !isHost && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {isBn ? 'হোস্ট অনুমোদন প্রয়োজন' : 'Host Approval'}
                </span>
              )}
            </div>
          </div>

          {/* Pre-Join Video & Mic Test */}
          {(!isSoloQA || isHost) ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-white/10">
                {camEnabled ? (
                  <video
                    ref={previewVideoRef}
                    muted
                    playsInline
                    autoPlay
                    className="w-full h-full object-cover scale-x-[-1]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="w-16 h-16 rounded-full object-cover" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-indigo-500/20 flex items-center justify-center text-2xl font-bold">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="text-xs opacity-75">
                      {isBn ? 'ক্যামেরা বন্ধ রাখা হয়েছে' : 'Camera is off'}
                    </span>
                  </div>
                )}

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTestingMedia(true);
                      setMicEnabled((v) => !v);
                    }}
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition ${
                      micEnabled
                        ? 'bg-emerald-600 text-white border-emerald-400/50'
                        : 'bg-rose-600 text-white border-rose-400/50'
                    }`}
                    title={micEnabled ? 'Mute Mic' : 'Unmute Mic'}
                  >
                    {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTestingMedia(true);
                      setCamEnabled((v) => !v);
                    }}
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition ${
                      camEnabled
                        ? 'bg-indigo-600 text-white border-indigo-400/50'
                        : 'bg-slate-800 text-slate-200 border-white/20'
                    }`}
                    title={camEnabled ? 'Turn Camera Off' : 'Turn Camera On'}
                  >
                    {camEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {/* Mic Input Level Meter */}
                <div
                  className="p-3 rounded-xl border space-y-2"
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{isBn ? 'মাইক্রোফোন ইনপুট টেস্ট' : 'Microphone Level Test'}</span>
                    <span className={micEnabled ? 'text-emerald-400' : 'text-rose-400'}>
                      {micEnabled ? (micLevel > 10 ? (isBn ? 'শব্দ পাওয়া যাচ্ছে' : 'Audio detected') : isBn ? 'কথা বলে পরীক্ষা করুন' : 'Speak to test') : isBn ? 'মিউট' : 'Muted'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-75"
                      style={{ width: `${micEnabled ? micLevel : 0}%` }}
                    />
                  </div>
                </div>

                {audioInputs.length > 0 && (
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold opacity-80">
                      {isBn ? 'মাইক্রোফোন সিলেক্ট করুন' : 'Microphone Device'}
                    </span>
                    <select
                      value={audioDeviceId}
                      onChange={(e) => setAudioDeviceId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border text-xs bg-slate-900/70"
                      style={{ borderColor: 'var(--fm-line)' }}
                    >
                      <option value="">{isBn ? 'ডিফল্ট মাইক্রোফোন' : 'Default Microphone'}</option>
                      {audioInputs.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Microphone ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {videoInputs.length > 0 && (
                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold opacity-80">
                      {isBn ? 'ক্যামেরা সিলেক্ট করুন' : 'Camera Device'}
                    </span>
                    <select
                      value={videoDeviceId}
                      onChange={(e) => setVideoDeviceId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl border text-xs bg-slate-900/70"
                      style={{ borderColor: 'var(--fm-line)' }}
                    >
                      <option value="">{isBn ? 'ডিফল্ট ক্যামেরা' : 'Default Camera'}</option>
                      {videoInputs.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Camera ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="flex items-center gap-2 text-xs text-emerald-300/90">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isBn
                      ? 'Echo Cancellation, Noise Suppression ও Auto Gain সক্রিয় থাকবে।'
                      : 'Echo cancellation, noise suppression & auto gain are enabled.'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="rounded-xl border p-4 text-sm space-y-2"
              style={{ borderColor: 'var(--fm-line)', background: 'rgba(15,23,42,0.5)' }}
            >
              <p className="font-semibold">
                {isBn
                  ? 'আপনি সোলো লাইভে দর্শক হিসেবে যুক্ত হচ্ছেন।'
                  : 'You are joining this Solo Live Stream as a viewer.'}
              </p>
              <p className="text-xs opacity-80">
                {isBn
                  ? 'হোস্টের ভিডিও ও অডিও শুনতে পারবেন, লাইভ প্রশ্ন পাঠাতে পারবেন এবং প্রয়োজনে "Request to Join" চাপলে হোস্টের অনুমোদনে আপনার ক্যামেরা-মাইক যুক্ত হবে।'
                  : 'Watch and hear the host live, send Q&A messages, and click "Request to Join" anytime inside the room if you want to join on camera.'}
              </p>
            </div>
          )}

          {session.visibility === 'private' && !isHost && (
            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold flex items-center gap-1.5 text-amber-300">
                <Lock className="w-3.5 h-3.5" />
                {isBn ? 'প্রাইভেট রুম ইনভাইট কোড (প্রয়োজনীয়)' : 'Private Room Invite Code (Required)'}
              </span>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required={Boolean(session.hasPasscode)}
                placeholder={isBn ? 'হোস্টের দেওয়া কোড লিখুন...' : 'Enter host invite code...'}
                className="w-full h-11 px-3.5 rounded-xl border text-sm bg-slate-900/70"
                style={{ borderColor: 'var(--fm-line)' }}
              />
            </label>
          )}

          {permissionError && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{permissionError}</span>
            </div>
          )}
        </div>

        <div
          className="px-5 py-4 border-t flex items-center justify-end gap-3"
          style={{ borderColor: 'var(--fm-line)' }}
        >
          <button
            type="button"
            onClick={() => {
              cleanupPreview();
              onCancel();
            }}
            className="h-11 px-4 rounded-xl border text-sm font-semibold hover:opacity-80"
            style={{ borderColor: 'var(--fm-line)' }}
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="h-11 px-5 rounded-xl bg-gradient-to-r from-rose-600 to-indigo-600 text-white text-sm font-bold shadow-lg hover:brightness-110 transition"
          >
            {session.approvalRequired && !isHost
              ? isBn
                ? 'অনুমতির জন্য রিকোয়েস্ট পাঠান'
                : 'Request to Enter Room'
              : isSoloQA && !isHost
                ? isBn
                  ? 'দর্শক হিসেবে দেখুন'
                  : 'Watch Broadcast'
                : isBn
                  ? 'লাইভ রুমে প্রবেশ করুন'
                  : 'Join Live Room'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
