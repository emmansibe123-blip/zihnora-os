import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Mic,
  MicOff,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import type { CommunityProfile, Language, SocialLiveStageParticipant, SocialLiveViewer } from '../../types';
import {
  LiveRtcMeshManager,
  postLiveLeaveBeacon,
  postLiveLeaveRelay,
  postLivePresenceRelay,
} from '../../utils/liveRtc';
import { SocialMediaImage } from '../../socialMedia';

export interface ActiveDirectCallSession {
  roomId: string;
  peerUid: string;
  peerName: string;
  peerAvatar: string;
  mode: 'audio' | 'video';
  direction: 'outgoing' | 'incoming';
  accepted: boolean;
}

interface SocialCallModalProps {
  language: Language;
  fbUser: User;
  myProfile: CommunityProfile;
  call: ActiveDirectCallSession;
  onHangup: () => void;
  onStatusToast: (msg: string) => void;
}

const CALL_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

function buildCallVideoConstraints(facing: 'user' | 'environment'): MediaTrackConstraints {
  return {
    facingMode: { ideal: facing },
    width: { ideal: 640, max: 1280 },
    height: { ideal: 480, max: 720 },
    frameRate: { ideal: 24, max: 30 },
  };
}

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SocialCallModal: React.FC<SocialCallModalProps> = ({
  language,
  fbUser,
  myProfile,
  call,
  onHangup,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(call.mode === 'video');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [callSeconds, setCallSeconds] = useState(0);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const rtcRef = useRef<LiveRtcMeshManager | null>(null);
  const micRef = useRef(true);
  const camRef = useRef(call.mode === 'video');
  const stageEpochRef = useRef(Date.now());
  const viewersRef = useRef<SocialLiveViewer[]>([]);
  const participantsRef = useRef<SocialLiveStageParticipant[]>([]);

  const remoteStream = remoteStreams[call.peerUid] || Object.values(remoteStreams)[0] || null;
  const connected = Boolean(remoteStream);

  // Attach local preview
  useEffect(() => {
    const el = localVideoRef.current;
    if (!el) return;
    el.srcObject = localStream;
    if (localStream) {
      el.play().catch(() => {});
    }
  }, [localStream]);

  // Attach remote video (always muted; audio plays from dedicated <audio>)
  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    el.srcObject = remoteStream;
    if (remoteStream) {
      el.play().catch(() => {});
    }
  }, [remoteStream]);

  // Attach dedicated remote audio element
  useEffect(() => {
    const el = remoteAudioRef.current;
    if (!el) return;
    el.srcObject = remoteStream;
    if (remoteStream) {
      el.play()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    }
  }, [remoteStream]);

  // Duration timer once remote connects
  useEffect(() => {
    if (!connected) return;
    const t = window.setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [connected]);

  const pushPresence = useCallback(async () => {
    await postLivePresenceRelay({
      liveId: call.roomId,
      uid: fbUser.uid,
      displayName: myProfile.username || fbUser.displayName || 'Scholar',
      avatarUrl: myProfile.avatarUrl || '',
      onStage: true,
      mode: call.mode === 'video' ? 'camera' : 'audio',
      micEnabled: micRef.current,
      camEnabled: camRef.current,
      sessionEpoch: stageEpochRef.current,
      joinedAt: stageEpochRef.current,
    });
  }, [call.roomId, call.mode, fbUser.uid, fbUser.displayName, myProfile.username, myProfile.avatarUrl]);

  // Start WebRTC + media capture + Express SSE signaling
  useEffect(() => {
    let disposed = false;
    let es: EventSource | null = null;
    let keepAlive: number | null = null;
    let retryTimer: number | null = null;

    const boot = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: CALL_AUDIO_CONSTRAINTS,
          video: call.mode === 'video' ? buildCallVideoConstraints('user') : false,
        });
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStreamRef.current = stream;
        setLocalStream(stream);
      } catch {
        // Fallback to audio-only if camera failed
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: CALL_AUDIO_CONSTRAINTS,
            video: false,
          });
          if (disposed) {
            audioOnly.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = audioOnly;
          setLocalStream(audioOnly);
          camRef.current = false;
          setCamEnabled(false);
        } catch {
          onStatusToast(
            isBn
              ? 'মাইক্রোফোন অনুমতি পাওয়া যায়নি। ব্রাউজার পারমিশন চেক করুন।'
              : 'Microphone permission denied. Please allow access.'
          );
          onHangup();
          return;
        }
      }

      const mgr = new LiveRtcMeshManager({
        liveId: call.roomId,
        fbUser,
        viewerBootEpoch: stageEpochRef.current,
        onRemoteStreamsChange: (map) => {
          if (!disposed) setRemoteStreams(map);
        },
      });
      rtcRef.current = mgr;
      if (localStreamRef.current) {
        mgr.setLocalBroadcast(localStreamRef.current, stageEpochRef.current);
      }

      const params = new URLSearchParams({
        liveId: call.roomId,
        uid: fbUser.uid,
        name: myProfile.username || fbUser.displayName || 'Scholar',
        avatar: myProfile.avatarUrl || '',
      });
      es = new EventSource(`/api/live/events?${params.toString()}`);

      es.onopen = () => {
        if (!disposed) void pushPresence();
      };

      es.addEventListener('room_state', (ev) => {
        if (disposed) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            viewers?: SocialLiveViewer[];
            participants?: SocialLiveStageParticipant[];
          };
          const vList = Array.isArray(data.viewers) ? data.viewers : [];
          const sList = Array.isArray(data.participants) ? data.participants : [];
          viewersRef.current = vList;
          participantsRef.current = sList;
          const peerUids = new Set<string>();
          vList.forEach((v) => peerUids.add(v.uid));
          sList.forEach((p) => peerUids.add(p.uid));
          mgr.syncPeers({
            activePeerUids: [...peerUids],
            activeStageBroadcasters: sList.map((p) => ({
              uid: p.uid,
              sessionEpoch: p.sessionEpoch,
            })),
          });
        } catch {
          // ignore malformed SSE frame
        }
      });

      es.addEventListener('signal', (ev) => {
        if (disposed) return;
        try {
          const sig = JSON.parse((ev as MessageEvent).data);
          void mgr.handleIncomingSignal(sig);
        } catch {
          // ignore malformed signal frame
        }
      });

      keepAlive = window.setInterval(() => {
        if (!disposed) void pushPresence();
      }, 20_000);

      retryTimer = window.setInterval(() => {
        if (disposed || !rtcRef.current) return;
        const peerUids = new Set<string>();
        viewersRef.current.forEach((v) => peerUids.add(v.uid));
        participantsRef.current.forEach((p) => peerUids.add(p.uid));
        rtcRef.current.syncPeers({
          activePeerUids: [...peerUids],
          activeStageBroadcasters: participantsRef.current.map((p) => ({
            uid: p.uid,
            sessionEpoch: p.sessionEpoch,
          })),
        });
      }, 3500);
    };

    const handlePageHide = () => {
      postLiveLeaveBeacon(call.roomId, fbUser.uid, false);
    };
    window.addEventListener('pagehide', handlePageHide);
    void boot();

    return () => {
      disposed = true;
      window.removeEventListener('pagehide', handlePageHide);
      if (keepAlive !== null) window.clearInterval(keepAlive);
      if (retryTimer !== null) window.clearInterval(retryTimer);
      es?.close();
      rtcRef.current?.dispose();
      rtcRef.current = null;
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      void postLiveLeaveRelay(call.roomId, fbUser.uid, false);
    };
  }, [call.roomId, call.mode, fbUser.uid]);

  const handleToggleMic = () => {
    const next = !micEnabled;
    micRef.current = next;
    setMicEnabled(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    void pushPresence();
  };

  const handleToggleCam = () => {
    if (!localStreamRef.current?.getVideoTracks().length) return;
    const next = !camEnabled;
    camRef.current = next;
    setCamEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    void pushPresence();
  };

  const handleFlipCam = async () => {
    if (!localStreamRef.current || call.mode !== 'video') return;
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    try {
      const nextCam = await navigator.mediaDevices.getUserMedia({
        video: buildCallVideoConstraints(nextFacing),
        audio: false,
      });
      const newTrack = nextCam.getVideoTracks()[0];
      if (!newTrack) return;
      newTrack.enabled = camRef.current;
      const oldTracks = localStreamRef.current.getVideoTracks();
      const audioTracks = localStreamRef.current.getAudioTracks();
      const nextStream = new MediaStream([...audioTracks, newTrack]);
      oldTracks.forEach((t) => t.stop());
      localStreamRef.current = nextStream;
      setLocalStream(nextStream);
      setFacingMode(nextFacing);
      await rtcRef.current?.replaceLocalTrack('video', newTrack);
    } catch {
      onStatusToast(isBn ? 'ক্যামেরা পরিবর্তন করা যায়নি।' : 'Could not switch camera.');
    }
  };

  const handleUnlockAudio = () => {
    const el = remoteAudioRef.current;
    if (el) {
      el.play()
        .then(() => setAudioBlocked(false))
        .catch(() => {});
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[220] bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 text-white"
      role="dialog"
      aria-label="Direct Call"
    >
      {/* Hidden dedicated remote audio element so audio never gets muted by video */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Top Info */}
      <div className="w-full max-w-2xl flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-base sm:text-lg font-bold truncate">{call.peerName}</div>
          <div className="text-xs text-slate-300">
            {connected
              ? formatCallDuration(callSeconds)
              : call.accepted
                ? isBn ? 'সংযুক্ত হচ্ছে...' : 'Connecting...'
                : isBn ? 'রিং হচ্ছে...' : 'Ringing...'}
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10">
          {call.mode === 'video' ? (isBn ? 'ভিডিও কল' : 'Video Call') : isBn ? 'অডিও কল' : 'Audio Call'}
        </span>
      </div>

      {/* Main Stage */}
      <div className="relative flex-1 w-full max-w-2xl my-4 rounded-3xl overflow-hidden bg-slate-900 border border-white/10 flex items-center justify-center">
        {call.mode === 'video' && connected && remoteStream?.getVideoTracks().length ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-4 p-6 text-center">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 border-emerald-400/60 bg-slate-800 flex items-center justify-center text-3xl font-extrabold shadow-xl">
              {call.peerAvatar ? (
                <SocialMediaImage src={call.peerAvatar} alt={call.peerName} className="w-full h-full object-cover" />
              ) : (
                call.peerName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="space-y-1">
              <div className="text-lg font-bold">{call.peerName}</div>
              <div className="text-xs text-slate-300">
                {connected
                  ? isBn ? 'কথা বলুন — কল সংযুক্ত আছে' : 'Connected — speak freely'
                  : isBn ? 'কল রিসিভ হওয়ার অপেক্ষায়...' : 'Waiting for answer...'}
              </div>
            </div>
          </div>
        )}

        {/* Picture-in-picture self preview for video call */}
        {call.mode === 'video' && localStream && (
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="absolute bottom-3 right-3 w-24 h-32 sm:w-32 sm:h-44 rounded-2xl object-cover border border-white/25 bg-black shadow-2xl"
          />
        )}

        {audioBlocked && (
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isBn ? 'সাউন্ড চালু করতে ট্যাপ করুন' : 'Tap to enable audio'}</span>
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 sm:gap-4 pb-2">
        <button
          type="button"
          onClick={handleToggleMic}
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center cursor-pointer transition-all ${
            micEnabled ? 'bg-white/15 hover:bg-white/25' : 'bg-red-500 hover:bg-red-600'
          }`}
          aria-label="Toggle microphone"
        >
          {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        {call.mode === 'video' && (
          <>
            <button
              type="button"
              onClick={handleToggleCam}
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center cursor-pointer transition-all ${
                camEnabled ? 'bg-white/15 hover:bg-white/25' : 'bg-red-500 hover:bg-red-600'
              }`}
              aria-label="Toggle camera"
            >
              {camEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => void handleFlipCam()}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition-all"
              aria-label="Flip camera"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onHangup}
          className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center cursor-pointer shadow-xl"
          aria-label="End call"
        >
          <PhoneOff className="w-6 h-6" />
        </button>
      </div>
    </div>,
    document.body
  );
};
