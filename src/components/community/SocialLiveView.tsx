import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Camera,
  Eye,
  Heart,
  Info,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Radio,
  RefreshCw,
  Send,
  Square,
  SwitchCamera,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CommunityPostCategory,
  CommunityProfile,
  Language,
  SocialAudioAttachment,
  SocialLiveMessage,
  SocialLiveMode,
  SocialLiveSession,
  SocialLiveStageParticipant,
  SocialLiveViewer,
  SocialMediaAttachment,
  SocialPollOption,
  SocialPostAudience,
  SocialPostType,
} from '../../types';
import {
  formatBytesCompact,
  MAX_VIDEO_BYTES,
  SocialMediaImage,
  SocialMediaVideo,
  uploadSocialMedia,
  type UploadProgressDetail,
} from '../../socialMedia';
import {
  bumpLiveReactionCount,
  createSocialLive,
  deleteSocialLive,
  endSocialLive,
  sendLiveMessage,
  subscribeLiveMessages,
  updateSocialLiveRecording,
} from '../../communityFirebase';
import {
  downloadRecordedFile,
  LiveRtcMeshManager,
  LiveSessionRecorder,
  postLiveEndRelay,
  postLiveLeaveBeacon,
  postLiveLeaveRelay,
  postLivePresenceRelay,
  type LivePeerConnState,
} from '../../utils/liveRtc';
import { RoomMediaRelayClient } from '../../utils/mediaRelayFallback';
import { enqueuePendingLiveUpload } from '../../utils/liveUploadQueue';

interface SocialLiveViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  myProfile: CommunityProfile;
  lives: SocialLiveSession[];
  initialLiveId?: string | null;
  onConsumeInitialLiveId?: () => void;
  onCreatePost: (payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: string;
    postType: SocialPostType;
    audience: SocialPostAudience;
    feeling?: string;
    title: string;
    content: string;
    mediaItems?: SocialMediaAttachment[];
    audioTrack?: SocialAudioAttachment | null;
    linkUrl?: string;
    linkTitle?: string;
    pollOptions?: SocialPollOption[];
    hashtags?: string[];
    mentions?: string[];
    sharedPostId?: string;
    achievementSummary?: string;
  }) => Promise<string | void>;
  onOpenFeedTab?: () => void;
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
}

const LIVE_REACTIONS = ['❤️', '👏', '🔥', '🤲', '✨'];
const LIVE_TOPICS = ['Study Session', 'Quran & Reminder', 'Q&A Live', 'Coding', 'Exam Prep', 'General'];

const AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

function buildVideoConstraints(facing: 'user' | 'environment'): MediaTrackConstraints {
  return {
    facingMode: { ideal: facing },
    width: { ideal: 640, max: 1280 },
    height: { ideal: 360, max: 720 },
    frameRate: { ideal: 24, max: 30 },
  };
}

let sharedMeterAudioCtx: AudioContext | null = null;
function getSharedMeterAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedMeterAudioCtx || sharedMeterAudioCtx.state === 'closed') {
    try {
      sharedMeterAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedMeterAudioCtx.state === 'suspended') {
    void sharedMeterAudioCtx.resume().catch(() => {});
  }
  return sharedMeterAudioCtx;
}

function unlockAllRemoteAudioElements() {
  getSharedMeterAudioCtx();
  if (typeof document === 'undefined') return;
  const nodes = document.querySelectorAll<HTMLAudioElement>('audio[data-live-remote-audio="true"]');
  nodes.forEach((el) => {
    el.muted = false;
    el.volume = 1;
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  });
}

function useSpeakingIndicator(stream: MediaStream | null, active: boolean): boolean {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (!active || !stream) {
      setSpeaking(false);
      return;
    }
    const audioTracks = stream.getAudioTracks().filter((t) => t.readyState !== 'ended' && t.enabled);
    if (audioTracks.length === 0) {
      setSpeaking(false);
      return;
    }
    const ctx = getSharedMeterAudioCtx();
    if (!ctx) return;

    let src: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    try {
      src = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
    } catch {
      return;
    }

    const buf = new Uint8Array(analyser.frequencyBinCount);
    const id = window.setInterval(() => {
      if (!analyser) return;
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i += 1) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / buf.length);
      setSpeaking(rms > 0.028);
    }, 150);

    return () => {
      window.clearInterval(id);
      setSpeaking(false);
      try {
        src?.disconnect();
        analyser?.disconnect();
      } catch {
        // ignore disconnect errors
      }
    };
  }, [stream, active]);

  return speaking;
}

function describeMediaError(err: unknown, isBn: boolean): string {
  const name = err instanceof Error ? err.name : '';
  if (typeof window !== 'undefined' && !window.isSecureContext) {
    return isBn
      ? 'ক্যামেরা/মাইক ব্যবহারের জন্য নিরাপদ HTTPS সংযোগ প্রয়োজন।'
      : 'Camera and mic require a secure HTTPS connection.';
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return isBn
      ? 'ক্যামেরা/মাইক অনুমতি বন্ধ আছে। ব্রাউজারের অ্যাড্রেস বার থেকে অনুমতি চালু করে আবার চেষ্টা করুন।'
      : 'Camera/mic permission is blocked. Enable it in browser site settings and retry.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return isBn
      ? 'কোনো ক্যামেরা বা মাইক্রোফোন পাওয়া যায়নি। হেডফোন/মাইক যুক্ত করে চেষ্টা করুন।'
      : 'No camera or microphone found on this device.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return isBn
      ? 'ক্যামেরা/মাইক অন্য কোনো অ্যাপ বা ট্যাবে ব্যবহৃত হচ্ছে। সেটি বন্ধ করে আবার চেষ্টা করুন।'
      : 'Camera/mic is busy in another app or tab. Close it and retry.';
  }
  return isBn
    ? 'ক্যামেরা/মাইক চালু করা যায়নি — রুম দেখা, চ্যাট ও রিঅ্যাকশন সচল রয়েছে।'
    : 'Could not start camera/mic — watching, live chat, and reactions remain active.';
}

interface StageVideoTileProps {
  participant: SocialLiveStageParticipant;
  isHostTile: boolean;
  isMe: boolean;
  stream: MediaStream | null;
  relayVideoUrl?: string | null;
  connState?: LivePeerConnState;
  audioMuted: boolean;
  unmuteTick: number;
  mirrorLocal: boolean;
  canKick: boolean;
  canMuteGuest?: boolean;
  compact?: boolean;
  isBn: boolean;
  onAudioBlocked: () => void;
  onAudioPlaying?: () => void;
  onKick: (uid: string) => void;
  onToggleGuestMute?: (uid: string, mute: boolean) => void;
  onSelectSpotlight?: (uid: string) => void;
}

const StageVideoTile: React.FC<StageVideoTileProps> = ({
  participant,
  isHostTile,
  isMe,
  stream,
  relayVideoUrl = null,
  connState,
  audioMuted,
  unmuteTick,
  mirrorLocal,
  canKick,
  canMuteGuest = false,
  compact = false,
  isBn,
  onAudioBlocked,
  onAudioPlaying,
  onKick,
  onToggleGuestMute,
  onSelectSpotlight,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastVideoSigRef = useRef<string>('');
  const lastAudioSigRef = useRef<string>('');

  const videoTracks = stream ? stream.getVideoTracks().filter((t) => t.readyState !== 'ended') : [];
  const audioTracks = stream ? stream.getAudioTracks().filter((t) => t.readyState !== 'ended') : [];

  const videoSig = videoTracks.map((t) => t.id).sort().join(',');
  const audioSig = audioTracks.map((t) => t.id).sort().join(',');

  const hasVideoTrack = Boolean(
    videoTracks.length > 0 && participant.camEnabled && participant.mode !== 'audio'
  );
  const showRelayVideo = Boolean(
    !isMe && !hasVideoTrack && relayVideoUrl && participant.camEnabled && participant.mode !== 'audio'
  );
  const hasAudioTrack = audioTracks.length > 0;

  const isSpeaking = useSpeakingIndicator(
    stream,
    Boolean(participant.micEnabled && hasAudioTrack && (isMe || !audioMuted))
  );

  // Bind VIDEO track ONLY when track IDs actually change (prevents stutter/black flash!)
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!stream || videoTracks.length === 0) {
      if (lastVideoSigRef.current !== '') {
        el.srcObject = null;
        lastVideoSigRef.current = '';
      }
      return;
    }
    if (lastVideoSigRef.current !== videoSig) {
      el.srcObject = new MediaStream(videoTracks);
      lastVideoSigRef.current = videoSig;
    }
    const playVideo = () => {
      el.muted = true; // Video element is ALWAYS muted; remote voice plays on dedicated <audio>
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    };
    playVideo();
    el.onloadedmetadata = playVideo;
    // Wake remote video immediately once the first WebRTC RTP frame lands
    videoTracks.forEach((t) => {
      t.onunmute = playVideo;
    });
    return () => {
      el.onloadedmetadata = null;
      videoTracks.forEach((t) => {
        if (t.onunmute === playVideo) t.onunmute = null;
      });
    };
  }, [stream, videoSig, hasVideoTrack]);

  // Dedicated REMOTE <audio> element (immune to video toggles, camera off, or display:none throttling!)
  useEffect(() => {
    if (isMe) return;
    const el = audioRef.current;
    if (!el) return;
    if (!stream || audioTracks.length === 0) {
      if (lastAudioSigRef.current !== '') {
        el.srcObject = null;
        lastAudioSigRef.current = '';
      }
      return;
    }
    if (lastAudioSigRef.current !== audioSig) {
      el.srcObject = new MediaStream(audioTracks);
      lastAudioSigRef.current = audioSig;
    }

    const attemptPlay = () => {
      el.volume = 1;
      el.muted = audioMuted;
      if (audioMuted) return;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          onAudioPlaying?.();
        }).catch(() => {
          el.muted = true;
          onAudioBlocked();
        });
      }
    };

    attemptPlay();
    // Retry playback whenever a previously-muted WebRTC audio track unmutes
    audioTracks.forEach((t) => {
      t.onunmute = attemptPlay;
    });
    return () => {
      audioTracks.forEach((t) => {
        if (t.onunmute === attemptPlay) t.onunmute = null;
      });
    };
  }, [stream, audioSig, isMe, audioMuted, unmuteTick]);

  const statusText = useMemo(() => {
    if (isMe) return null;
    if (!stream) {
      if (connState === 'failed') {
        return isBn ? 'সংযোগ ব্যর্থ — পুনঃসংযোগ দিন' : 'Connection failed — tap Reconnect';
      }
      return isBn ? 'অডিও/ভিডিও সংযোগ হচ্ছে...' : 'Connecting stream...';
    }
    if (connState === 'disconnected') {
      return isBn ? 'পুনঃসংযোগ হচ্ছে...' : 'Reconnecting...';
    }
    if (participant.mode === 'audio') {
      return isBn ? 'অডিও লাইভে যুক্ত' : 'Speaking live (Audio)';
    }
    if (!participant.camEnabled || videoTracks.length === 0) {
      return isBn ? 'ক্যামেরা বন্ধ' : 'Camera off';
    }
    return null;
  }, [isMe, stream, connState, participant.mode, participant.camEnabled, videoTracks.length, isBn]);

  return (
    <div
      onClick={() => {
        if (onSelectSpotlight) onSelectSpotlight(participant.uid);
      }}
      className={`relative rounded-2xl overflow-hidden bg-slate-900 border flex items-center justify-center transition-shadow ${
        compact
          ? 'w-[92px] h-[116px] sm:w-full sm:h-[112px] shrink-0 rounded-xl'
          : 'w-full min-h-[260px] sm:min-h-[360px] flex-1'
      } ${onSelectSpotlight ? 'cursor-pointer' : ''} ${
        isSpeaking
          ? 'border-emerald-400 shadow-[0_0_0_2px_rgba(52,211,153,0.55)]'
          : 'border-white/15'
      }`}
    >
      {/* Dedicated remote audio playback (sr-only so mobile browsers never suspend display:none audio!) */}
      {!isMe && hasAudioTrack && (
        <audio
          ref={audioRef}
          autoPlay
          playsInline
          data-live-remote-audio="true"
          className="sr-only"
        />
      )}

      {/* Video layer (always muted; sound comes from <audio> above) */}
      {stream && videoTracks.length > 0 && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 w-full h-full object-cover transition-opacity ${
            mirrorLocal ? '-scale-x-100' : ''
          } ${hasVideoTrack ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        />
      )}

      {/* Automatic cross-network Cloud Relay video fallback when P2P ICE is blocked */}
      {showRelayVideo && relayVideoUrl && (
        <img
          src={relayVideoUrl}
          alt={participant.displayName}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {!hasVideoTrack && !showRelayVideo && (
        <div
          className={`relative z-10 flex flex-col items-center justify-center text-center text-white ${
            compact ? 'p-1.5 gap-1' : 'p-4 gap-2'
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 35%, rgba(239,68,68,0.22) 0%, rgba(15,23,42,0.96) 76%)',
            width: '100%',
            height: '100%',
          }}
        >
          <div
            className={`rounded-full overflow-hidden border-2 bg-slate-800 flex items-center justify-center font-display font-extrabold shadow-lg transition-transform ${
              compact ? 'w-10 h-10 text-sm' : 'w-16 h-16 sm:w-20 sm:h-20 text-xl sm:text-2xl'
            } ${isSpeaking ? 'border-emerald-400 scale-105' : 'border-red-400/70'}`}
          >
            {participant.avatarUrl ? (
              <SocialMediaImage
                src={participant.avatarUrl}
                alt={participant.displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              participant.displayName.charAt(0).toUpperCase()
            )}
          </div>
          {!compact && <div className="text-sm font-bold">{participant.displayName}</div>}
          {!compact && (
            <div className="text-[11px] text-white/75 flex items-center gap-1.5">
              {!isMe && !stream && connState !== 'failed' && (
                <Loader2 className="w-3 h-3 animate-spin text-white/70" />
              )}
              <span>
                {statusText ||
                  (participant.mode === 'audio'
                    ? isBn
                      ? 'অডিও লাইভে যুক্ত'
                      : 'Speaking live (Audio)'
                    : isBn
                      ? 'ক্যামেরা বন্ধ'
                      : 'Camera off')}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Subtle connection warning badge when video is visible but reconnecting */}
      {hasVideoTrack && !isMe && connState === 'disconnected' && !compact && (
        <div className="absolute top-2.5 left-2.5 z-20 px-2 py-0.5 rounded-full bg-amber-600/90 text-white text-[10px] font-bold inline-flex items-center gap-1">
          <Loader2 className="w-2.5 h-2.5 animate-spin" />
          <span>{isBn ? 'পুনঃসংযোগ...' : 'Reconnecting...'}</span>
        </div>
      )}

      {/* Compact guest admin quick actions at top-right */}
      {compact && (canMuteGuest || canKick) && (
        <div
          className="absolute top-1 right-1 z-20 flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {canMuteGuest && onToggleGuestMute && (
            <button
              type="button"
              onClick={() => onToggleGuestMute(participant.uid, participant.micEnabled)}
              className={`p-1 rounded-full text-white cursor-pointer shadow ${
                participant.micEnabled
                  ? 'bg-black/65 hover:bg-red-600'
                  : 'bg-red-600 hover:bg-emerald-600'
              }`}
              title={
                participant.micEnabled
                  ? isBn
                    ? 'অতিথিকে মিউট করুন'
                    : 'Mute guest'
                  : isBn
                    ? 'অতিথির মাইক চালু করুন'
                    : 'Allow guest mic'
              }
            >
              {participant.micEnabled ? (
                <Mic className="w-2.5 h-2.5" />
              ) : (
                <MicOff className="w-2.5 h-2.5" />
              )}
            </button>
          )}
          {canKick && (
            <button
              type="button"
              onClick={() => onKick(participant.uid)}
              className="p-1 rounded-full bg-red-600/85 hover:bg-red-600 text-white cursor-pointer shadow"
              title={isBn ? 'স্টেজ থেকে সরান' : 'Remove from stage'}
            >
              <UserMinus className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
      )}

      {/* Tile footer */}
      <div
        className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-center justify-between gap-1 text-white ${
          compact ? 'p-1.5' : 'p-2.5'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0">
          {!isMe && connState && (
            <span
              className={`inline-block shrink-0 rounded-full ${compact ? 'w-1.5 h-1.5' : 'w-2 h-2'} ${
                connState === 'connected'
                  ? 'bg-emerald-400'
                  : connState === 'failed'
                    ? 'bg-red-500'
                    : 'bg-amber-400 animate-pulse'
              }`}
              title={
                connState === 'connected'
                  ? isBn
                    ? 'সংযুক্ত'
                    : 'Connected'
                  : connState === 'failed'
                    ? isBn
                      ? 'সংযোগ ব্যর্থ'
                      : 'Connection failed'
                    : isBn
                      ? 'সংযোগ হচ্ছে...'
                      : 'Connecting...'
              }
            />
          )}
          <span
            className={`px-1 py-0.5 rounded font-extrabold uppercase shrink-0 ${
              compact ? 'text-[8px] leading-none' : 'text-[9px]'
            } ${isHostTile ? 'bg-red-600' : 'bg-indigo-600'}`}
          >
            {isHostTile ? (isBn ? 'হোস্ট' : 'HOST') : isBn ? 'অতিথি' : 'GUEST'}
          </span>
          <span className={`${compact ? 'text-[10px]' : 'text-xs'} font-semibold truncate`}>
            {participant.displayName}
            {isMe && !compact ? (isBn ? ' (আপনি)' : ' (You)') : ''}
          </span>
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onClick={(e) => {
            if (!compact) e.stopPropagation();
          }}
        >
          <span
            className={`${compact ? 'p-0.5' : 'p-1'} rounded-full ${
              !participant.micEnabled
                ? 'bg-red-600/85'
                : isSpeaking
                  ? 'bg-emerald-500/90'
                  : 'bg-white/20'
            }`}
            title={participant.micEnabled ? (isSpeaking ? 'Speaking' : 'Mic on') : 'Mic muted'}
          >
            {participant.micEnabled ? (
              <Mic className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
            ) : (
              <MicOff className={compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
            )}
          </span>
          {!compact && canMuteGuest && onToggleGuestMute && (
            <button
              type="button"
              onClick={() => onToggleGuestMute(participant.uid, participant.micEnabled)}
              className={`p-1 rounded-full text-white cursor-pointer ${
                participant.micEnabled
                  ? 'bg-black/60 hover:bg-red-600'
                  : 'bg-red-600 hover:bg-emerald-600'
              }`}
              title={
                participant.micEnabled
                  ? isBn
                    ? 'অতিথিকে মিউট করুন'
                    : 'Mute guest'
                  : isBn
                    ? 'অতিথির মাইক চালু করুন'
                    : 'Allow guest mic'
              }
            >
              {participant.micEnabled ? (
                <Mic className="w-3 h-3" />
              ) : (
                <MicOff className="w-3 h-3" />
              )}
            </button>
          )}
          {!compact && canKick && (
            <button
              type="button"
              onClick={() => onKick(participant.uid)}
              className="p-1 rounded-full bg-red-600/85 hover:bg-red-600 text-white cursor-pointer"
              title={isBn ? 'স্টেজ থেকে সরান' : 'Remove from stage'}
            >
              <UserMinus className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const SocialLiveView: React.FC<SocialLiveViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  isAdmin,
  myProfile,
  lives,
  initialLiveId,
  onConsumeInitialLiveId,
  onCreatePost,
  onOpenFeedTab,
  onRequestSignIn,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [goLiveOpen, setGoLiveOpen] = useState(false);
  const [liveTitle, setLiveTitle] = useState('');
  const [liveDesc, setLiveDesc] = useState('');
  const [liveTopic, setLiveTopic] = useState(LIVE_TOPICS[0]);
  const [liveMode, setLiveMode] = useState<SocialLiveMode>('camera');
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const [activeLiveId, setActiveLiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SocialLiveMessage[]>([]);
  const [viewers, setViewers] = useState<SocialLiveViewer[]>([]);
  const [stageParticipants, setStageParticipants] = useState<SocialLiveStageParticipant[]>([]);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [peerStates, setPeerStates] = useState<Record<string, LivePeerConnState>>({});
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [floatingBursts, setFloatingBursts] = useState<{ id: number; emoji: string }[]>([]);
  const [nowTick, setNowTick] = useState(Date.now());

  // Broadcast & WebRTC state
  const streamRef = useRef<MediaStream | null>(null);
  const [localStreamState, setLocalStreamState] = useState<MediaStream | null>(null);
  const [onStage, setOnStage] = useState(false);
  const [stageMode, setStageMode] = useState<SocialLiveMode>('camera');
  const [stageEpoch, setStageEpoch] = useState(0);
  const [stageJoinedAt, setStageJoinedAt] = useState(0);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [flippingCam, setFlippingCam] = useState(false);
  const [joiningStage, setJoiningStage] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [viewerAudioMuted, setViewerAudioMuted] = useState(false);
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);
  const [unmuteTick, setUnmuteTick] = useState(0);
  const [guestsMutedByHost, setGuestsMutedByHost] = useState(false);
  const [hostMutedMe, setHostMutedMe] = useState(false);
  const [spotlightUid, setSpotlightUid] = useState<string | null>(null);

  // Refs to prevent stale closures inside SSE callbacks & manager init
  const onStageRef = useRef(false);
  const stageModeRef = useRef<SocialLiveMode>('camera');
  const stageEpochRef = useRef(0);
  const stageJoinedAtRef = useRef(0);
  const micEnabledRef = useRef(true);
  const camEnabledRef = useRef(true);
  const profileRef = useRef(myProfile);
  const viewersRef = useRef<SocialLiveViewer[]>([]);
  const stageParticipantsRef = useRef<SocialLiveStageParticipant[]>([]);
  const guestsMutedByHostRef = useRef(false);
  const hostMutedMeRef = useRef(false);

  useEffect(() => {
    guestsMutedByHostRef.current = guestsMutedByHost;
    hostMutedMeRef.current = hostMutedMe;
  }, [guestsMutedByHost, hostMutedMe]);

  useEffect(() => {
    onStageRef.current = onStage;
    stageModeRef.current = stageMode;
    stageEpochRef.current = stageEpoch;
    stageJoinedAtRef.current = stageJoinedAt;
    micEnabledRef.current = micEnabled;
    camEnabledRef.current = camEnabled;
  }, [onStage, stageMode, stageEpoch, stageJoinedAt, micEnabled, camEnabled]);

  useEffect(() => {
    profileRef.current = myProfile;
  }, [myProfile]);

  useEffect(() => {
    viewersRef.current = viewers;
  }, [viewers]);

  useEffect(() => {
    stageParticipantsRef.current = stageParticipants;
  }, [stageParticipants]);

  // Recording & auto-post-to-feed + Cloud Relay fallback state
  const rtcManagerRef = useRef<LiveRtcMeshManager | null>(null);
  const relayRef = useRef<RoomMediaRelayClient | null>(null);
  const [relayActive, setRelayActive] = useState(false);
  const [relayVideoUrls, setRelayVideoUrls] = useState<Record<string, string | null>>({});
  const recorderRef = useRef<LiveSessionRecorder | null>(null);
  const recordedLiveIdRef = useRef<string | null>(null);
  const endingHandledRef = useRef<string | null>(null);
  const [endingStatus, setEndingStatus] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressDetail | null>(null);
  const [justPostedToFeed, setJustPostedToFeed] = useState(false);
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'unavailable'>('idle');
  const [recordingError, setRecordingError] = useState<string | null>(null);

  const activeLive = useMemo(
    () => lives.find((l) => l.id === activeLiveId) || null,
    [lives, activeLiveId]
  );

  const liveNowSessions = useMemo(() => lives.filter((l) => l.status === 'live'), [lives]);
  const pastSessions = useMemo(() => lives.filter((l) => l.status === 'ended').slice(0, 12), [lives]);

  const pushPresenceNow = useCallback(
    (
      liveId: string,
      overrides?: Partial<{
        onStage: boolean;
        mode: SocialLiveMode;
        micEnabled: boolean;
        camEnabled: boolean;
        sessionEpoch: number;
        joinedAt: number;
      }>
    ) => {
      if (!fbUser) return Promise.resolve(false);
      const prof = profileRef.current;
      return postLivePresenceRelay({
        liveId,
        uid: fbUser.uid,
        displayName: prof.username || fbUser.displayName || 'Scholar',
        avatarUrl: prof.avatarUrl || '',
        onStage: overrides?.onStage ?? onStageRef.current,
        mode: overrides?.mode ?? stageModeRef.current,
        micEnabled: overrides?.micEnabled ?? micEnabledRef.current,
        camEnabled: overrides?.camEnabled ?? camEnabledRef.current,
        sessionEpoch: overrides?.sessionEpoch ?? (stageEpochRef.current || 1),
        joinedAt: overrides?.joinedAt ?? (stageJoinedAtRef.current || Date.now()),
      });
    },
    [fbUser]
  );

  // Open deep-linked live room from Feed Live Strip or Notification
  useEffect(() => {
    if (initialLiveId) {
      setActiveLiveId(initialLiveId);
      setJustPostedToFeed(false);
      onConsumeInitialLiveId?.();
    }
  }, [initialLiveId, onConsumeInitialLiveId]);

  const stopLocalMedia = useCallback(
    async (liveIdToLeave?: string, leaveRoomCompletely = false) => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      onStageRef.current = false;
      stageEpochRef.current = 0;
      stageJoinedAtRef.current = 0;
      setLocalStreamState(null);
      setOnStage(false);
      setStageEpoch(0);
      setStageJoinedAt(0);
      if (rtcManagerRef.current) {
        rtcManagerRef.current.setLocalBroadcast(null, 0);
      }
      if (liveIdToLeave && fbUser) {
        await postLiveLeaveRelay(liveIdToLeave, fbUser.uid, !leaveRoomCompletely);
      }
    },
    [fbUser]
  );

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 10_000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      recorderRef.current?.abort();
      rtcManagerRef.current?.dispose();
    };
  }, []);

  // Room Firestore chat subscription + Express SSE/REST signaling & WebRTC manager setup
  useEffect(() => {
    if (!activeLive) {
      // Do NOT stop brand-new host tracks while waiting for Firestore snapshot right after Go Live
      if (!activeLiveId) {
        void stopLocalMedia();
        setRecordingState('idle');
        setRecordingError(null);
        setGuestsMutedByHost(false);
        setHostMutedMe(false);
        setSpotlightUid(null);
      }
      setMessages([]);
      setViewers([]);
      setStageParticipants([]);
      setRemoteStreams({});
      setPeerStates({});
      setRelayActive(false);
      setRelayVideoUrls({});
      setAudioAutoplayBlocked(false);
      rtcManagerRef.current?.dispose();
      rtcManagerRef.current = null;
      relayRef.current?.dispose();
      relayRef.current = null;
      return;
    }

    const roomId = activeLive.id;
    const unsubMsgs = subscribeLiveMessages(roomId, setMessages);

    let es: EventSource | null = null;
    let presenceKeepAlive: number | null = null;
    let retrySyncTimer: number | null = null;
    let disposed = false;

    const handlePageHide = () => {
      if (fbUser) {
        postLiveLeaveBeacon(roomId, fbUser.uid, false);
      }
    };

    if (fbUser && activeLive.status === 'live') {
      const relay = new RoomMediaRelayClient({
        roomId,
        myUid: fbUser.uid,
        onRemoteVideoFrame: (uid, url) => {
          if (!disposed) {
            setRelayVideoUrls((prev) => ({ ...prev, [uid]: url }));
          }
        },
        onAudioBlocked: () => {
          if (!disposed) setAudioAutoplayBlocked(true);
        },
      });
      relayRef.current = relay;

      const bootEpoch = Date.now();
      const mgr = new LiveRtcMeshManager({
        liveId: roomId,
        fbUser,
        viewerBootEpoch: bootEpoch,
        onRemoteStreamsChange: setRemoteStreams,
        onPeerStatesChange: setPeerStates,
        onRelayNeeded: () => {
          if (!disposed) {
            setRelayActive(true);
            relay.setEnabled(true);
          }
        },
        onKicked: () => {
          void stopLocalMedia(roomId, false);
          onStatusToast(
            isBn
              ? 'হোস্ট/অ্যাডমিন আপনাকে স্টেজ থেকে সরিয়েছেন।'
              : 'Removed from live stage by host/admin.'
          );
        },
        onMuteControl: (muted, scope) => {
          const iAmHost = fbUser.uid === activeLive.hostUid;
          if (iAmHost || isAdmin) return;
          if (scope === 'all') {
            setGuestsMutedByHost(muted);
          }
          if (muted) {
            setHostMutedMe(true);
            if (streamRef.current) {
              streamRef.current.getAudioTracks().forEach((t) => {
                t.enabled = false;
              });
            }
            micEnabledRef.current = false;
            setMicEnabled(false);
            if (onStageRef.current) {
              void pushPresenceNow(roomId, { micEnabled: false });
            }
            onStatusToast(
              scope === 'all'
                ? isBn
                  ? 'হোস্ট সকল অতিথিকে মিউট করেছেন।'
                  : 'Host muted all guests.'
                : isBn
                  ? 'হোস্ট আপনাকে মিউট করেছেন।'
                  : 'Host muted your microphone.'
            );
          } else {
            setHostMutedMe(false);
            onStatusToast(
              scope === 'all'
                ? isBn
                  ? 'হোস্ট সবাইকে কথা বলার অনুমতি দিয়েছেন — মাইক চালু করতে পারেন।'
                  : 'Host allowed guests to unmute.'
                : isBn
                  ? 'হোস্ট আপনাকে মাইক চালু করার অনুমতি দিয়েছেন।'
                  : 'Host unmuted you — you can enable your mic now.'
            );
          }
        },
      });
      rtcManagerRef.current = mgr;
      if (streamRef.current && stageEpochRef.current > 0) {
        mgr.setLocalBroadcast(streamRef.current, stageEpochRef.current);
      }

      const params = new URLSearchParams({
        liveId: roomId,
        uid: fbUser.uid,
        name: profileRef.current.username || fbUser.displayName || 'Scholar',
        avatar: profileRef.current.avatarUrl || '',
      });
      es = new EventSource(`/api/live/events?${params.toString()}`);

      es.onopen = () => {
        if (disposed) return;
        // Re-sync current stage/mic/cam state immediately after initial connect or network blip
        void pushPresenceNow(roomId);
      };

      es.addEventListener('room_state', (ev) => {
        if (disposed) return;
        try {
          const data = JSON.parse((ev as MessageEvent).data) as {
            viewers?: SocialLiveViewer[];
            participants?: SocialLiveStageParticipant[];
            guestsMutedByHost?: boolean;
          };
          if (Array.isArray(data.viewers)) setViewers(data.viewers);
          if (Array.isArray(data.participants)) setStageParticipants(data.participants);
          if (typeof data.guestsMutedByHost === 'boolean') {
            setGuestsMutedByHost(data.guestsMutedByHost);
            if (fbUser.uid !== activeLive.hostUid && !isAdmin) {
              if (data.guestsMutedByHost) {
                setHostMutedMe(true);
                if (streamRef.current) {
                  streamRef.current.getAudioTracks().forEach((t) => {
                    t.enabled = false;
                  });
                }
                micEnabledRef.current = false;
                setMicEnabled(false);
              } else if (guestsMutedByHostRef.current) {
                setHostMutedMe(false);
              }
            }
          }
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

      es.addEventListener('live_ended', () => {
        if (disposed) return;
        if (recordedLiveIdRef.current !== roomId) {
          void stopLocalMedia(roomId, false);
        }
      });

      // Keep stage presence fresh on Express even across transient proxy hiccups (zero Firestore writes)
      presenceKeepAlive = window.setInterval(() => {
        if (disposed || !onStageRef.current) return;
        void pushPresenceNow(roomId);
      }, 20_000);

      // Periodically nudge syncPeers so dropped/early hello signals auto-retry every ~8s
      retrySyncTimer = window.setInterval(() => {
        if (disposed || !rtcManagerRef.current) return;
        const vList = viewersRef.current;
        const sList = stageParticipantsRef.current;
        const peerUids = new Set<string>();
        vList.forEach((v) => peerUids.add(v.uid));
        sList.forEach((p) => peerUids.add(p.uid));
        rtcManagerRef.current.syncPeers({
          activePeerUids: [...peerUids],
          activeStageBroadcasters: sList.map((p) => ({
            uid: p.uid,
            sessionEpoch: p.sessionEpoch,
          })),
        });
      }, 8000);

      window.addEventListener('pagehide', handlePageHide);
      window.addEventListener('beforeunload', handlePageHide);
    }

    return () => {
      disposed = true;
      unsubMsgs();
      if (presenceKeepAlive !== null) window.clearInterval(presenceKeepAlive);
      if (retrySyncTimer !== null) window.clearInterval(retrySyncTimer);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      es?.close();
      rtcManagerRef.current?.dispose();
      rtcManagerRef.current = null;
      relayRef.current?.dispose();
      relayRef.current = null;
    };
  }, [activeLive?.id, activeLive?.status, activeLiveId, fbUser?.uid]);

  // Attach any remote speaker audio tracks into host's composite MediaRecorder
  useEffect(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    Object.values(remoteStreams).forEach((st) => {
      rec.attachAudioStream(st);
    });
  }, [remoteStreams]);

  const activeViewers = useMemo(
    () => viewers.filter((v) => nowTick - v.lastHeartbeatAt < 90_000),
    [viewers, nowTick]
  );

  const activeStageParticipants = useMemo(
    () => stageParticipants.filter((p) => nowTick - p.lastHeartbeatAt < 90_000),
    [stageParticipants, nowTick]
  );

  // Sync WebRTC connections whenever active viewers, active stage speakers, or local broadcast changes
  useEffect(() => {
    const mgr = rtcManagerRef.current;
    if (!mgr || !activeLive || activeLive.status !== 'live') return;
    mgr.setLocalBroadcast(onStage ? localStreamState : null, onStage ? stageEpoch : 0);

    const peerUids = new Set<string>();
    activeViewers.forEach((v) => peerUids.add(v.uid));
    activeStageParticipants.forEach((p) => peerUids.add(p.uid));

    mgr.syncPeers({
      activePeerUids: [...peerUids],
      activeStageBroadcasters: activeStageParticipants.map((p) => ({
        uid: p.uid,
        sessionEpoch: p.sessionEpoch,
      })),
    });
  }, [activeLive?.id, activeLive?.status, onStage, localStreamState, stageEpoch, activeViewers, activeStageParticipants]);

  // Auto-enable Cloud WebSocket Media Relay if any remote speaker stays unconnected > 8s across symmetric NAT
  useEffect(() => {
    if (!activeLive || activeLive.status !== 'live' || !fbUser) return;
    const remoteSpeakers = activeStageParticipants.filter((p) => p.uid !== fbUser.uid);
    const stalledPeers = remoteSpeakers.filter((p) => {
      const st = peerStates[p.uid];
      const stream = remoteStreams[p.uid];
      const hasTracks = Boolean(stream && stream.getTracks().some((t) => t.readyState !== 'ended'));
      return st !== 'connected' || !hasTracks;
    });

    if (stalledPeers.length === 0) return;

    const failedNow = stalledPeers.filter((p) => peerStates[p.uid] === 'failed');
    if (failedNow.length > 0) {
      setRelayActive(true);
      relayRef.current?.setEnabled(true);
      failedNow.forEach((p) => rtcManagerRef.current?.requestMediaRelay(p.uid));
      return;
    }

    const timer = window.setTimeout(() => {
      setRelayActive(true);
      relayRef.current?.setEnabled(true);
      stalledPeers.forEach((p) => rtcManagerRef.current?.requestMediaRelay(p.uid));
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [activeLive?.id, activeLive?.status, fbUser?.uid, activeStageParticipants, peerStates, remoteStreams]);

  // Keep Cloud Relay outgoing media & receiver mute in sync
  useEffect(() => {
    relayRef.current?.updateOutgoingMedia(onStage ? localStreamState : null, {
      sendAudio: Boolean(onStage && localStreamState && micEnabled),
      sendVideo: Boolean(onStage && localStreamState && camEnabled && stageMode !== 'audio'),
    });
  }, [onStage, localStreamState, micEnabled, camEnabled, stageMode, relayActive]);

  useEffect(() => {
    relayRef.current?.setMuted(viewerAudioMuted);
  }, [viewerAudioMuted]);

  const handleUnlockAudio = useCallback(() => {
    setViewerAudioMuted(false);
    setAudioAutoplayBlocked(false);
    setUnmuteTick((t) => t + 1);
    unlockAllRemoteAudioElements();
    relayRef.current?.unlockAudio();
    recorderRef.current?.resumeAudio();
  }, []);

  const acquireUserStream = async (
    requestedMode: SocialLiveMode,
    facing: 'user' | 'environment'
  ): Promise<{ stream: MediaStream; actualMode: SocialLiveMode; notice: string | null }> => {
    if (requestedMode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } },
        audio: true,
      });
      if (display.getAudioTracks().length === 0) {
        try {
          const mic = await navigator.mediaDevices.getUserMedia({
            audio: AUDIO_CONSTRAINTS,
            video: false,
          });
          mic.getAudioTracks().forEach((t) => display.addTrack(t));
        } catch {
          // Screen share works even if mic is denied
        }
      }
      return { stream: display, actualMode: 'screen', notice: null };
    }

    if (requestedMode === 'audio') {
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: AUDIO_CONSTRAINTS,
        video: false,
      });
      return { stream: audioStream, actualMode: 'audio', notice: null };
    }

    // Camera + Audio with echo cancellation and graceful fallbacks
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: buildVideoConstraints(facing),
        audio: AUDIO_CONSTRAINTS,
      });
      return { stream: camStream, actualMode: 'camera', notice: null };
    } catch (err) {
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'OverconstrainedError') {
        try {
          const fallbackCam = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: AUDIO_CONSTRAINTS,
          });
          return { stream: fallbackCam, actualMode: 'camera', notice: null };
        } catch {
          // Proceed to audio-only fallback below
        }
      }
      // If camera is unavailable/busy, gracefully fall back to audio-only
      if (errName !== 'NotAllowedError' && errName !== 'PermissionDeniedError') {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: AUDIO_CONSTRAINTS,
          video: false,
        });
        return {
          stream: audioOnly,
          actualMode: 'audio',
          notice: isBn
            ? 'ক্যামেরা না পাওয়ায় শুধু অডিও মাইক চালু হয়েছে।'
            : 'Camera unavailable — switched to audio microphone broadcast.',
        };
      }
      throw err;
    }
  };

  const startStageBroadcast = async (
    targetLive: SocialLiveSession,
    mode: SocialLiveMode,
    startRecordingIfHost: boolean
  ) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    // Synchronously unlock audio contexts & remote speakers on user gesture!
    handleUnlockAudio();
    setJoiningStage(true);
    setMediaNotice(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaNotice(
        isBn
          ? 'এই ব্রাউজারে ক্যামেরা/মাইক অ্যাক্সেস পাওয়া যাচ্ছে না।'
          : 'Camera/microphone API is unavailable in this browser.'
      );
      setJoiningStage(false);
      return;
    }

    try {
      const { stream, actualMode, notice } = await acquireUserStream(mode, facingMode);
      if (notice) setMediaNotice(notice);

      // Stop old tracks if any
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const epoch = Date.now();
      const isGuestJoiningMuted =
        fbUser.uid !== targetLive.hostUid && !isAdmin && guestsMutedByHostRef.current;
      const hasCam = stream.getVideoTracks().some((t) => t.enabled && t.readyState !== 'ended');
      const hasMicRaw = stream.getAudioTracks().some((t) => t.enabled && t.readyState !== 'ended');
      const hasMic = isGuestJoiningMuted ? false : hasMicRaw;
      if (isGuestJoiningMuted) {
        stream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
        setHostMutedMe(true);
        onStatusToast(
          isBn
            ? 'হোস্ট আপাতত অতিথিদের মিউট করে রেখেছেন।'
            : 'Host currently has guests muted.'
        );
      }

      // Handle browser screen-share Stop button cleanly
      stream.getVideoTracks().forEach((vt) => {
        vt.onended = () => {
          if (streamRef.current === stream) {
            void stopLocalMedia(targetLive.id, false);
          }
        };
      });

      streamRef.current = stream;
      onStageRef.current = true;
      stageModeRef.current = actualMode;
      stageEpochRef.current = epoch;
      stageJoinedAtRef.current = epoch;
      micEnabledRef.current = hasMic;
      camEnabledRef.current = hasCam;

      setLocalStreamState(stream);
      setStageMode(actualMode);
      setCamEnabled(hasCam);
      setMicEnabled(hasMic);
      setStageEpoch(epoch);
      setStageJoinedAt(epoch);
      setOnStage(true);

      await pushPresenceNow(targetLive.id, {
        onStage: true,
        mode: actualMode,
        micEnabled: hasMic,
        camEnabled: hasCam,
        sessionEpoch: epoch,
        joinedAt: epoch,
      });

      rtcManagerRef.current?.setLocalBroadcast(stream, epoch);
      if (rtcManagerRef.current) {
        const peerUids = new Set<string>();
        viewersRef.current.forEach((v) => peerUids.add(v.uid));
        stageParticipantsRef.current.forEach((p) => peerUids.add(p.uid));
        rtcManagerRef.current.syncPeers({
          activePeerUids: [...peerUids],
          activeStageBroadcasters: stageParticipantsRef.current.map((p) => ({
            uid: p.uid,
            sessionEpoch: p.sessionEpoch,
          })),
        });
      }

      if (startRecordingIfHost && targetLive.hostUid === fbUser.uid) {
        const alreadyRecordingThisLive =
          recordedLiveIdRef.current === targetLive.id &&
          recorderRef.current !== null &&
          recorderRef.current.isRecording();

        if (!alreadyRecordingThisLive) {
          recorderRef.current?.abort();
          const rec = new LiveSessionRecorder();
          const ok = rec.start({
            hostStream: stream,
            title: targetLive.title,
            hostName: targetLive.hostName,
            topic: targetLive.topic,
            mode: actualMode,
          });
          if (ok) {
            recorderRef.current = rec;
            recordedLiveIdRef.current = targetLive.id;
            setRecordingState('recording');
            setRecordingError(null);
            // Attach any already-connected guest audio tracks
            Object.values(remoteStreams).forEach((rs) => rec.attachAudioStream(rs));
          } else {
            recorderRef.current = null;
            recordedLiveIdRef.current = null;
            const errMsg = rec.getLastError() || 'Browser could not start live video recording.';
            setRecordingState('unavailable');
            setRecordingError(errMsg);
            console.warn('Live recording failed to start:', errMsg);
          }
        }
      }
    } catch (err) {
      if (startRecordingIfHost && targetLive.hostUid === fbUser.uid && !recorderRef.current?.isRecording()) {
        setRecordingState('unavailable');
        setRecordingError(describeMediaError(err, isBn));
      }
      setMediaNotice(describeMediaError(err, isBn));
    } finally {
      setJoiningStage(false);
    }
  };

  // Finalize recording & publish live replay post into Community Feed
  const finalizeRecordingAndPostToFeed = useCallback(
    async (live: SocialLiveSession, wasTriggeredByCurrentUser: boolean) => {
      if (!fbUser || endingHandledRef.current === live.id) return;
      endingHandledRef.current = live.id;

      const hadRecorderForThisLive =
        recordedLiveIdRef.current === live.id && recorderRef.current !== null;
      if (!hadRecorderForThisLive && !wasTriggeredByCurrentUser) return;

      setEndingStatus(isBn ? 'লাইভ রেকর্ডিং প্রস্তুত হচ্ছে...' : 'Preparing live recording...');
      setUploadProgress(null);

      let recordedFile: File | null = null;
      let recordFailureReason: string | null = null;
      if (hadRecorderForThisLive && recorderRef.current) {
        const rec = recorderRef.current;
        recordedFile = await rec.stopAndBuildFile(live.id);
        if (!recordedFile) {
          recordFailureReason = rec.getLastError();
        }
        recorderRef.current = null;
        recordedLiveIdRef.current = null;
        setRecordingState('idle');
      } else if (fbUser.uid === live.hostUid) {
        recordFailureReason = recordingError;
      }

      await stopLocalMedia(live.id, false);

      let uploadedMedia: SocialMediaAttachment | null = null;
      let oversizeNote = '';
      let pendingFileToQueue: { file: File; errorMsg: string } | null = null;
      let queuedOk = false;

      if (recordedFile) {
        if (recordedFile.size <= MAX_VIDEO_BYTES) {
          setEndingStatus(
            isBn
              ? `লাইভ ভিডিও (${formatBytesCompact(recordedFile.size)}) ফিডে আপলোড হচ্ছে...`
              : `Uploading live video (${formatBytesCompact(recordedFile.size)}) to Feed...`
          );
          try {
            uploadedMedia = await uploadSocialMedia(fbUser, recordedFile, {
              preset: 'post',
              onProgressDetail: (d) => setUploadProgress(d),
            });
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Upload failed';
            pendingFileToQueue = { file: recordedFile, errorMsg: msg };
            oversizeNote = isBn
              ? `\n(ভিডিওটি অটো রি-আপলোড কিউতে সংরক্ষিত হয়েছে — কোটা/নেটওয়ার্ক ঠিক হলেই নিজে থেকে ফিডে যুক্ত হবে)`
              : `\n(Video saved to auto re-upload queue — will publish automatically once quota/network recovers)`;
          }
        } else {
          downloadRecordedFile(recordedFile);
          oversizeNote = isBn
            ? `\n(ভিডিও ${formatBytesCompact(recordedFile.size)} হওয়ায় সম্পূর্ণ ফাইল ব্রাউজারে ডাউনলোড হয়েছে)`
            : `\n(Full ${formatBytesCompact(recordedFile.size)} recording downloaded locally)`;
        }
      } else if (fbUser.uid === live.hostUid) {
        oversizeNote = isBn
          ? `\n(নোট: এই লাইভের ভিডিও রেকর্ডিং ব্রাউজারে তৈরি করা যায়নি${recordFailureReason ? ` — ${recordFailureReason}` : ' — খুব সংক্ষিপ্ত লাইভ বা ক্যামেরা/মাইক বন্ধ ছিল'})`
          : `\n(Note: No video recording was captured for this session${recordFailureReason ? ` — ${recordFailureReason}` : ''})`;
      }

      const endStamp =
        live.endedAt && live.endedAt > live.startedAt ? live.endedAt : Date.now();
      const durationSec =
        live.startedAt > 0 ? Math.max(1, Math.round((endStamp - live.startedAt) / 1000)) : 0;
      const hrs = Math.floor(durationSec / 3600);
      const mins = Math.floor((durationSec % 3600) / 60);
      const secs = durationSec % 60;
      const durationLabel =
        durationSec > 0
          ? isBn
            ? `${hrs > 0 ? `${hrs} ঘণ্টা ` : ''}${mins > 0 ? `${mins} মি. ` : ''}${hrs === 0 ? `${secs} সে.` : ''}`.trim()
            : `${hrs > 0 ? `${hrs}h ` : ''}${mins > 0 ? `${mins}m ` : ''}${hrs === 0 ? `${secs}s` : ''}`.trim()
          : '';

      const baseRecapContent = [
        live.description ? live.description : '',
        isBn
          ? `বিষয়: ${live.topic}${durationLabel ? ` • সময়কাল: ${durationLabel}` : ''} • ${live.reactionsCount} রিঅ্যাকশন`
          : `Topic: ${live.topic}${durationLabel ? ` • Duration: ${durationLabel}` : ''} • ${live.reactionsCount} reactions`,
      ]
        .filter(Boolean)
        .join('\n');

      const postTitle = `${isBn ? '[লাইভ রিপ্লে]' : '[Live Replay]'} ${live.title}`;
      const postFeeling = isBn ? 'লাইভ সেশন সম্পন্ন' : 'Finished Live Stream';
      const isHost = fbUser.uid === live.hostUid;
      let savedPostId: string | undefined;

      if ((isHost || (isAdmin && wasTriggeredByCurrentUser)) && !live.endedPostId) {
        setEndingStatus(isBn ? 'কমিউনিটি ফিডে পোস্ট প্রকাশ হচ্ছে...' : 'Publishing replay to Feed...');
        try {
          const recapLines = [baseRecapContent, oversizeNote].filter(Boolean).join('\n');

          const postId = await onCreatePost({
            category: 'Academic Discussion',
            subject: live.topic || 'General',
            groupId: 'none',
            postType: uploadedMedia ? 'video' : 'text',
            audience: 'public',
            feeling: postFeeling,
            title: postTitle,
            content: recapLines,
            mediaItems: uploadedMedia ? [uploadedMedia] : [],
            hashtags: ['zihnoralive', 'livereplay'],
          });

          savedPostId = typeof postId === 'string' && postId ? postId : undefined;
        } catch (err) {
          onStatusToast(err instanceof Error ? err.message : 'Could not post live replay to Feed.');
        }
      }

      if (pendingFileToQueue) {
        queuedOk = await enqueuePendingLiveUpload({
          liveId: live.id,
          ownerUid: fbUser.uid,
          file: pendingFileToQueue.file,
          title: postTitle,
          baseContent: baseRecapContent,
          subject: live.topic || 'General',
          feeling: postFeeling,
          existingPostId: savedPostId,
          lastError: pendingFileToQueue.errorMsg,
        });
        if (!queuedOk) {
          // IndexedDB unavailable/full — immediately download locally so video is never lost
          downloadRecordedFile(pendingFileToQueue.file);
        }
      }

      const recordingExtras = {
        ...(uploadedMedia?.url ? { recordingUrl: uploadedMedia.url } : {}),
        ...(uploadedMedia?.thumbUrl ? { recordingThumbUrl: uploadedMedia.thumbUrl } : {}),
        ...(savedPostId ? { endedPostId: savedPostId } : {}),
      };

      // Update Firestore live doc AFTER stopping recorder & creating Feed post (single write when ended by host/admin!)
      if (wasTriggeredByCurrentUser) {
        try {
          await endSocialLive(live.id, recordingExtras);
        } catch (err) {
          console.warn('endSocialLive Firestore update failed:', err);
        }
      } else if (Object.keys(recordingExtras).length > 0) {
        try {
          await updateSocialLiveRecording(live.id, recordingExtras);
        } catch (recErr) {
          console.warn('Could not update live recording metadata:', recErr);
        }
      }

      try {
        await postLiveEndRelay(live.id, savedPostId);
      } catch {
        // ignore relay end error
      }

      if (pendingFileToQueue) {
        onStatusToast(
          queuedOk
            ? isBn
              ? 'ভিডিওটি অটো রি-আপলোড কিউতে সেভ হয়েছে! কোটা/ইন্টারনেট ঠিক হলেই নিজে থেকে ফিডে চলে যাবে।'
              : 'Video saved to auto re-upload queue! It will publish automatically once quota/network recovers.'
            : isBn
              ? 'আপলোড করা যায়নি, তাই ভিডিওটি আপনার ডিভাইসে ডাউনলোড করা হয়েছে।'
              : 'Upload failed — video downloaded to your device.'
        );
      } else if (savedPostId) {
        setJustPostedToFeed(true);
        onStatusToast(
          uploadedMedia
            ? isBn
              ? 'লাইভ শেষ হয়েছে ও রেকর্ডিং ভিডিও ফিডে পোস্ট করা হয়েছে!'
              : 'Live ended and video replay posted to Community Feed!'
            : isBn
              ? 'লাইভ শেষ হয়েছে। ভিডিও না থাকায় সারসংক্ষেপ ফিডে পোস্ট করা হয়েছে।'
              : 'Live ended. Session recap posted to Feed (no video captured).'
        );
      } else if (wasTriggeredByCurrentUser && (isHost || isAdmin) && !live.endedPostId) {
        onStatusToast(
          isBn
            ? 'লাইভ শেষ হয়েছে। তবে ফিডে পোস্ট করতে সাইন-ইন বা ইন্টারনেট/কোটা পরীক্ষা করুন।'
            : 'Live ended, but replay could not be posted to Feed. Check sign-in or quota.'
        );
      }

      setEndingStatus(null);
      setUploadProgress(null);
    },
    [fbUser, isAdmin, isBn, onCreatePost, onStatusToast, recordingError, stopLocalMedia]
  );

  // If Admin ends the live remotely while Host is still streaming, auto-finalize Host's recording -> Feed
  useEffect(() => {
    if (
      activeLive &&
      activeLive.status === 'ended' &&
      recordedLiveIdRef.current === activeLive.id &&
      endingHandledRef.current !== activeLive.id
    ) {
      void finalizeRecordingAndPostToFeed(activeLive, false);
    }
  }, [activeLive?.id, activeLive?.status, finalizeRecordingAndPostToFeed]);

  const handleStartLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const cleanTitle = liveTitle.trim();
    if (cleanTitle.length < 3) {
      setStartError(isBn ? 'লাইভ সেশনের শিরোনাম লিখুন।' : 'Please enter a live session title.');
      return;
    }
    handleUnlockAudio();
    setStarting(true);
    setStartError(null);
    try {
      const liveId = await createSocialLive(fbUser, myProfile, {
        title: cleanTitle,
        description: liveDesc.trim(),
        topic: liveTopic,
        mode: liveMode,
      });
      setGoLiveOpen(false);
      setLiveTitle('');
      setLiveDesc('');
      setJustPostedToFeed(false);
      setRecordingState('idle');
      setRecordingError(null);
      endingHandledRef.current = null;
      setActiveLiveId(liveId);
      onStatusToast(
        isBn
          ? 'আপনার লাইভ রুম চালু হয়েছে! সবাই এখন দেখতে ও যোগ দিতে পারবে।'
          : 'Your Live Room is live! Everyone can watch and join.'
      );
      const syntheticSession: SocialLiveSession = {
        id: liveId,
        hostUid: fbUser.uid,
        hostName: myProfile.username,
        hostAvatar: myProfile.avatarUrl,
        title: cleanTitle,
        description: liveDesc.trim(),
        topic: liveTopic,
        mode: liveMode,
        status: 'live',
        reactionsCount: 0,
        peakViewers: 1,
        moderationStatus: 'active',
        startedAt: Date.now(),
        endedAt: 0,
        updatedAt: Date.now(),
      };
      void startStageBroadcast(syntheticSession, liveMode, true);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Could not start live room.');
    } finally {
      setStarting(false);
    }
  };

  const handleEndLive = async (live: SocialLiveSession) => {
    try {
      // Finalize recording & build/upload file BEFORE ending Firestore status so tracks & SSE never tear down prematurely
      await finalizeRecordingAndPostToFeed(live, true);
    } catch (err) {
      setEndingStatus(null);
      setUploadProgress(null);
      onStatusToast(err instanceof Error ? err.message : 'Could not finalize live replay.');
      try {
        await endSocialLive(live.id);
      } catch {
        // ignore fallback end error
      }
      try {
        await postLiveEndRelay(live.id);
      } catch {
        // ignore fallback relay error
      }
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLive) return;
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const clean = chatText.trim();
    if (!clean || sendingChat) return;
    setSendingChat(true);
    try {
      await sendLiveMessage(fbUser, myProfile, activeLive.id, { text: clean });
      setChatText('');
    } catch (err) {
      onStatusToast(err instanceof Error ? err.message : 'Could not send chat message.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendReaction = async (emoji: string) => {
    if (!activeLive) return;
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const burstId = Date.now() + Math.random();
    setFloatingBursts((prev) => [...prev.slice(-8), { id: burstId, emoji }]);
    window.setTimeout(() => {
      setFloatingBursts((prev) => prev.filter((b) => b.id !== burstId));
    }, 1500);
    await bumpLiveReactionCount(activeLive.id);
    await sendLiveMessage(fbUser, myProfile, activeLive.id, {
      text: `${emoji}`,
      reactionEmoji: emoji,
    });
  };

  const toggleMic = () => {
    if (!streamRef.current || !activeLive) return;
    const isHostOrAdmin = fbUser?.uid === activeLive.hostUid || isAdmin;
    const next = !micEnabled;
    if (next && hostMutedMeRef.current && !isHostOrAdmin) {
      onStatusToast(
        isBn
          ? 'হোস্ট আপাতত আপনার মাইক মিউট করে রেখেছেন।'
          : 'Host currently has your microphone muted.'
      );
      return;
    }
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    micEnabledRef.current = next;
    setMicEnabled(next);
    void pushPresenceNow(activeLive.id, { micEnabled: next });
  };

  const handleMuteAllGuests = () => {
    if (!activeLive) return;
    const nextMuted = !guestsMutedByHost;
    setGuestsMutedByHost(nextMuted);
    rtcManagerRef.current?.sendMuteControl(nextMuted, undefined, activeLive.hostUid);
    onStatusToast(
      nextMuted
        ? isBn
          ? 'সকল অতিথিকে মিউট করা হয়েছে।'
          : 'All guests muted.'
        : isBn
          ? 'অতিথিদের মাইক চালুর অনুমতি দেওয়া হয়েছে।'
          : 'Guests can now unmute their mics.'
    );
  };

  const handleToggleGuestMute = (targetUid: string, currentlyMicOn: boolean) => {
    if (!activeLive) return;
    rtcManagerRef.current?.sendMuteControl(currentlyMicOn, targetUid, activeLive.hostUid);
    onStatusToast(
      currentlyMicOn
        ? isBn
          ? 'অতিথিকে মিউট করা হয়েছে।'
          : 'Guest muted.'
        : isBn
          ? 'অতিথিকে আনমিউটের অনুমতি দেওয়া হয়েছে।'
          : 'Guest allowed to unmute.'
    );
  };

  const toggleCam = () => {
    if (!streamRef.current || !activeLive) return;
    const next = !camEnabled;
    streamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    camEnabledRef.current = next;
    setCamEnabled(next);
    void pushPresenceNow(activeLive.id, { camEnabled: next });
  };

  const handleFlipCamera = async () => {
    if (!streamRef.current || !activeLive || stageMode !== 'camera' || flippingCam) return;
    if (!navigator.mediaDevices?.getUserMedia) return;
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    setFlippingCam(true);
    try {
      const nextCamStream = await navigator.mediaDevices.getUserMedia({
        video: buildVideoConstraints(nextFacing),
        audio: false,
      });
      const newVideoTrack = nextCamStream.getVideoTracks()[0];
      if (!newVideoTrack) return;
      newVideoTrack.enabled = camEnabledRef.current;

      const oldStream = streamRef.current;
      const oldVideoTracks = oldStream.getVideoTracks();
      const audioTracks = oldStream.getAudioTracks();
      const combined = new MediaStream([...audioTracks, newVideoTrack]);

      oldVideoTracks.forEach((t) => t.stop());
      streamRef.current = combined;
      setLocalStreamState(combined);
      setFacingMode(nextFacing);

      if (rtcManagerRef.current) {
        await rtcManagerRef.current.replaceLocalTrack('video', newVideoTrack);
      }
    } catch (err) {
      onStatusToast(describeMediaError(err, isBn));
    } finally {
      setFlippingCam(false);
    }
  };

  const handleKickParticipant = (targetUid: string) => {
    if (!activeLive) return;
    rtcManagerRef.current?.sendKick(targetUid);
    void postLiveLeaveRelay(activeLive.id, targetUid, true);
    onStatusToast(isBn ? 'অতিথিকে স্টেজ থেকে সরানো হয়েছে।' : 'Guest removed from stage.');
  };

  const handleReconnect = () => {
    handleUnlockAudio();
    if (!rtcManagerRef.current) return;
    const peerUids = new Set<string>();
    activeViewers.forEach((v) => peerUids.add(v.uid));
    activeStageParticipants.forEach((p) => peerUids.add(p.uid));
    rtcManagerRef.current.forceReconnect(
      [...peerUids],
      activeStageParticipants.map((p) => ({ uid: p.uid, sessionEpoch: p.sessionEpoch }))
    );
    if (fbUser) {
      setRelayActive(true);
      relayRef.current?.setEnabled(true);
      activeStageParticipants
        .filter((p) => p.uid !== fbUser.uid)
        .forEach((p) => rtcManagerRef.current?.requestMediaRelay(p.uid));
    }
    onStatusToast(isBn ? 'লাইভ অডিও ও ভিডিও পুনঃসংযোগ করা হচ্ছে...' : 'Reconnecting live audio & video...');
  };

  // Active Live Room View
  if (activeLive) {
    const isHost = Boolean(fbUser && activeLive.hostUid === fbUser.uid);
    const canManage = isHost || isAdmin;
    const isLiveNow = activeLive.status === 'live';

    const stageList = [...activeStageParticipants];
    if (onStage && fbUser && !stageList.some((p) => p.uid === fbUser.uid)) {
      stageList.unshift({
        uid: fbUser.uid,
        displayName: myProfile.username,
        avatarUrl: myProfile.avatarUrl,
        mode: stageMode,
        micEnabled,
        camEnabled,
        sessionEpoch: stageEpoch || 1,
        joinedAt: stageJoinedAt || Date.now(),
        lastHeartbeatAt: Date.now(),
      });
    }

    const guestParticipants = stageList.filter((p) => p.uid !== activeLive.hostUid);
    const hostParticipant = stageList.find((p) => p.uid === activeLive.hostUid) || null;
    const activeSpotlight =
      (spotlightUid ? stageList.find((p) => p.uid === spotlightUid) : null) ||
      hostParticipant ||
      stageList[0] ||
      null;
    const sideStripParticipants = activeSpotlight
      ? stageList.filter((p) => p.uid !== activeSpotlight.uid)
      : [];

    return (
      <div
        className="space-y-4"
        onPointerDown={() => {
          if (audioAutoplayBlocked && !viewerAudioMuted) {
            handleUnlockAudio();
          }
        }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              if (recorderRef.current && isHost && isLiveNow) {
                onStatusToast(
                  isBn
                    ? 'লাইভ চলাকালে বের হতে চাইলে আগে "লাইভ শেষ করুন" চাপুন যাতে ভিডিও ফিডে সেভ হয়।'
                    : 'Please press End Live first so your replay posts to the Feed.'
                );
              }
              void stopLocalMedia(activeLive.id, true);
              setActiveLiveId(null);
            }}
            className="fm-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            ← {isBn ? 'সব লাইভ রুমে ফিরে যান' : 'All Live Rooms'}
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {isLiveNow && (
              <button
                type="button"
                onClick={handleReconnect}
                className="fm-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title={isBn ? 'স্ট্রিম রিলোড/পুনঃসংযোগ করুন' : 'Reconnect stream'}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isBn ? 'পুনঃসংযোগ' : 'Reconnect'}</span>
              </button>
            )}

            {isLiveNow && canManage && guestParticipants.length > 0 && !onStage && (
              <button
                type="button"
                onClick={handleMuteAllGuests}
                className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  guestsMutedByHost
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'fm-btn-secondary'
                }`}
              >
                {guestsMutedByHost ? (
                  <Mic className="w-3.5 h-3.5" />
                ) : (
                  <MicOff className="w-3.5 h-3.5" />
                )}
                <span>
                  {guestsMutedByHost
                    ? isBn
                      ? 'সব আনমিউট'
                      : 'Allow Guests'
                    : isBn
                      ? 'সব অতিথি মিউট'
                      : 'Mute All'}
                </span>
              </button>
            )}

            {isLiveNow && canManage && (
              <button
                type="button"
                disabled={Boolean(endingStatus)}
                onClick={() => void handleEndLive(activeLive)}
                className="px-3.5 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>{isBn ? 'লাইভ শেষ ও ফিডে পোস্ট' : 'End Live & Post to Feed'}</span>
              </button>
            )}

            {canManage && !isLiveNow && (
              <button
                type="button"
                onClick={async () => {
                  await deleteSocialLive(activeLive.id);
                  setActiveLiveId(null);
                  onStatusToast(isBn ? 'সেশন মুছে ফেলা হয়েছে।' : 'Session deleted.');
                }}
                className="fm-btn-secondary px-3 py-2 text-xs inline-flex items-center gap-1 cursor-pointer"
                style={{ color: 'var(--fm-red)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'মুছুন' : 'Delete'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Saving / Auto-Post Progress Banner */}
        {endingStatus && (
          <div
            className="p-3.5 rounded-2xl border space-y-2"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-accent)' }}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                <span>{endingStatus}</span>
              </span>
              {uploadProgress && (
                <span className="tabular-nums" style={{ color: 'var(--fm-accent)' }}>
                  {uploadProgress.pct}% ({formatBytesCompact(uploadProgress.loadedBytes)} /{' '}
                  {formatBytesCompact(uploadProgress.totalBytes)})
                </span>
              )}
            </div>
            {uploadProgress && (
              <div className="w-full h-1.5 rounded-full overflow-hidden bg-black/20">
                <div
                  className="h-full bg-red-500 transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(4, uploadProgress.pct))}%` }}
                />
              </div>
            )}
          </div>
        )}

        {isLiveNow && isHost && recordingState === 'unavailable' && (
          <div
            className="p-2.5 px-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2"
            style={{
              background: 'rgba(245, 158, 11, 0.12)',
              borderColor: 'rgba(245, 158, 11, 0.45)',
              color: 'var(--fm-text)',
            }}
          >
            <span>
              {isBn
                ? `ভিডিও রেকর্ডিং শুরু করা যায়নি${recordingError ? `: ${recordingError}` : ''}। ক্যামেরা/মাইক চালু করুন নাহলে লাইভ শেষে শুধু টেক্সট সারসংক্ষেপ পোস্ট হবে।`
                : `Live recording could not start${recordingError ? `: ${recordingError}` : ''}. Enable camera/mic or only a text recap will post to Feed.`}
            </span>
          </div>
        )}

        {(justPostedToFeed || activeLive.endedPostId) && !isLiveNow && onOpenFeedTab && (
          <div
            className="p-3 rounded-2xl border flex items-center justify-between gap-3 flex-wrap"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
          >
            <span className="text-xs font-semibold" style={{ color: 'var(--fm-text)' }}>
              {isBn
                ? 'এই লাইভ সেশনটি কমিউনিটি ফিডে প্রকাশিত হয়েছে।'
                : 'This live session has been published to the Community Feed.'}
            </span>
            <button
              type="button"
              onClick={onOpenFeedTab}
              className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              {isBn ? 'কমিউনিটি ফিডে দেখুন →' : 'View in Feed →'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Broadcast Stage */}
          <div className="lg:col-span-8 space-y-3">
            <div className="relative rounded-3xl overflow-hidden bg-slate-950 border border-white/10 min-h-[360px] sm:min-h-[440px] flex flex-col justify-between">
              {/* Top Bar Overlay */}
              <div className="relative z-30 p-3.5 flex items-center justify-between gap-2 text-white bg-gradient-to-b from-black/75 to-transparent">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 ${
                      isLiveNow ? 'bg-red-600' : 'bg-slate-700'
                    }`}
                  >
                    <Radio className={`w-3.5 h-3.5 ${isLiveNow ? 'animate-pulse' : ''}`} />
                    {isLiveNow ? 'LIVE' : isBn ? 'শেষ' : 'ENDED'}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
                    <Eye className="w-3.5 h-3.5" />
                    {activeViewers.length}
                  </span>
                  {isLiveNow && isHost && recordingState === 'recording' && (
                    <span
                      className="px-2 py-1 rounded-full bg-red-950/85 border border-red-400/50 text-[10px] font-extrabold tracking-wider text-red-200 inline-flex items-center gap-1"
                      title={isBn ? 'ভিডিও রেকর্ড হচ্ছে — লাইভ শেষে ফিডে আপলোড হবে' : 'Recording active — will post to Feed when live ends'}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                      REC
                    </span>
                  )}
                  {stageList.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-indigo-600/80 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {stageList.length} {isBn ? 'জন স্টেজে' : 'on stage'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isLiveNow && stageList.some((p) => p.uid !== fbUser?.uid) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (viewerAudioMuted || audioAutoplayBlocked) {
                          handleUnlockAudio();
                        } else {
                          setViewerAudioMuted(true);
                        }
                      }}
                      className="px-2.5 py-1 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {viewerAudioMuted ? (
                        <VolumeX className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span>{viewerAudioMuted ? (isBn ? 'মিউট' : 'Muted') : isBn ? 'সাউন্ড' : 'Sound'}</span>
                    </button>
                  )}
                  <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
                    <Heart className="w-3.5 h-3.5 text-pink-400" />
                    {activeLive.reactionsCount}
                  </span>
                </div>
              </div>

              {/* Center Stage: Host Spotlight + Compact Scrollable Guest Side Rail/Strip */}
              <div className="relative z-10 flex-1 px-2.5 sm:px-3 py-2 flex flex-col justify-center gap-2">
                {!isLiveNow && activeLive.recordingUrl ? (
                  <div className="w-full rounded-2xl overflow-hidden bg-black">
                    <SocialMediaVideo
                      src={activeLive.recordingUrl}
                      thumbSrc={activeLive.recordingThumbUrl}
                      className="w-full max-h-[380px] object-contain mx-auto"
                      controls
                    />
                  </div>
                ) : isLiveNow && activeSpotlight ? (
                  <div className="flex flex-col sm:flex-row gap-2 w-full items-stretch">
                    {/* Primary Spotlight Video (Host by default) */}
                    <div className="flex-1 min-w-0 flex">
                      {(() => {
                        const isMe = Boolean(fbUser && activeSpotlight.uid === fbUser.uid);
                        const stream = isMe
                          ? localStreamState
                          : remoteStreams[activeSpotlight.uid] || null;
                        const isHostTile = activeSpotlight.uid === activeLive.hostUid;
                        const canKick = Boolean(canManage && !isMe && !isHostTile);
                        const canMuteGuest = Boolean(canManage && !isMe && !isHostTile);
                        return (
                          <StageVideoTile
                            key={`spot-${activeSpotlight.uid}-${activeSpotlight.sessionEpoch}`}
                            participant={activeSpotlight}
                            isHostTile={isHostTile}
                            isMe={isMe}
                            stream={stream}
                            relayVideoUrl={isMe ? null : relayVideoUrls[activeSpotlight.uid] || null}
                            connState={peerStates[activeSpotlight.uid]}
                            audioMuted={viewerAudioMuted}
                            unmuteTick={unmuteTick}
                            mirrorLocal={isMe && stageMode === 'camera' && facingMode === 'user'}
                            canKick={canKick}
                            canMuteGuest={canMuteGuest}
                            isBn={isBn}
                            onAudioBlocked={() => setAudioAutoplayBlocked(true)}
                            onAudioPlaying={() => setAudioAutoplayBlocked(false)}
                            onKick={handleKickParticipant}
                            onToggleGuestMute={handleToggleGuestMute}
                            onSelectSpotlight={
                              activeSpotlight.uid !== activeLive.hostUid && hostParticipant
                                ? () => setSpotlightUid(null)
                                : undefined
                            }
                          />
                        );
                      })()}
                    </div>

                    {/* Small Guest Tiles: horizontal scrollable strip on mobile, vertical scrollable rail on desktop */}
                    {sideStripParticipants.length > 0 && (
                      <div className="flex flex-row sm:flex-col gap-2 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto sm:w-[122px] md:w-[138px] sm:max-h-[380px] shrink-0 pb-1 sm:pb-0 sm:pr-0.5">
                        {sideStripParticipants.map((participant) => {
                          const isMe = Boolean(fbUser && participant.uid === fbUser.uid);
                          const stream = isMe
                            ? localStreamState
                            : remoteStreams[participant.uid] || null;
                          const isHostTile = participant.uid === activeLive.hostUid;
                          const canKick = Boolean(canManage && !isMe && !isHostTile);
                          const canMuteGuest = Boolean(canManage && !isMe && !isHostTile);
                          return (
                            <StageVideoTile
                              key={`side-${participant.uid}-${participant.sessionEpoch}`}
                              participant={participant}
                              isHostTile={isHostTile}
                              isMe={isMe}
                              stream={stream}
                              relayVideoUrl={isMe ? null : relayVideoUrls[participant.uid] || null}
                              connState={peerStates[participant.uid]}
                              audioMuted={viewerAudioMuted}
                              unmuteTick={unmuteTick}
                              mirrorLocal={isMe && stageMode === 'camera' && facingMode === 'user'}
                              canKick={canKick}
                              canMuteGuest={canMuteGuest}
                              compact
                              isBn={isBn}
                              onAudioBlocked={() => setAudioAutoplayBlocked(true)}
                              onAudioPlaying={() => setAudioAutoplayBlocked(false)}
                              onKick={handleKickParticipant}
                              onToggleGuestMute={handleToggleGuestMute}
                              onSelectSpotlight={(uid) =>
                                setSpotlightUid((prev) => (prev === uid ? null : uid))
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    className="rounded-2xl flex flex-col items-center justify-center p-6 text-center text-white gap-3 min-h-[240px]"
                    style={{
                      background:
                        'radial-gradient(circle at 50% 35%, rgba(239,68,68,0.22) 0%, rgba(15,23,42,0.96) 72%)',
                    }}
                  >
                    <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-red-400/70 bg-slate-800 flex items-center justify-center text-2xl font-display font-extrabold">
                      {activeLive.hostAvatar ? (
                        <SocialMediaImage
                          src={activeLive.hostAvatar}
                          alt={activeLive.hostName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        activeLive.hostName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="text-base font-bold">{activeLive.hostName}</div>
                      <div className="text-xs text-white/75 max-w-md">
                        {!isLiveNow
                          ? isBn
                            ? 'এই লাইভ সেশনটি শেষ হয়েছে।'
                            : 'This live session has ended.'
                          : isBn
                            ? 'হোস্ট বা যেকেউ নিচের বাটন থেকে ক্যামেরা/মাইক চালু করে লাইভে যোগ দিতে পারবেন।'
                            : 'Waiting for host camera/mic — or join the live stage below with your camera or mic!'}
                      </div>
                    </div>
                  </div>
                )}

                {audioAutoplayBlocked && isLiveNow && (
                  <button
                    type="button"
                    onClick={handleUnlockAudio}
                    className="mt-1 mx-auto px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer animate-pulse"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{isBn ? 'লাইভের সাউন্ড শুনতে ট্যাপ করুন' : 'Tap to Unmute Live Audio'}</span>
                  </button>
                )}
              </div>

              {/* Floating Reaction Bursts */}
              <div className="absolute right-4 bottom-24 z-30 flex flex-col items-center gap-1 pointer-events-none">
                {floatingBursts.map((b) => (
                  <span key={b.id} className="text-3xl animate-bounce drop-shadow-lg">
                    {b.emoji}
                  </span>
                ))}
              </div>

              {/* Bottom Controls */}
              <div className="relative z-30 p-3.5 bg-gradient-to-t from-black/90 via-black/55 to-transparent text-white space-y-2.5">
                <div>
                  <div className="text-base font-extrabold">{activeLive.title}</div>
                  {activeLive.description && (
                    <p className="text-xs text-white/80 line-clamp-2">{activeLive.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {isLiveNow && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {onStage ? (
                        <>
                          <button
                            type="button"
                            onClick={toggleMic}
                            className={`p-2 rounded-full cursor-pointer ${
                              micEnabled ? 'bg-white/20 hover:bg-white/30' : 'bg-red-600/90 hover:bg-red-600'
                            }`}
                            title={micEnabled ? (isBn ? 'মাইক বন্ধ করুন' : 'Mute mic') : isBn ? 'মাইক চালু করুন' : 'Unmute mic'}
                          >
                            {micEnabled ? (
                              <Mic className="w-4 h-4" />
                            ) : (
                              <MicOff className="w-4 h-4 text-white" />
                            )}
                          </button>
                          {stageMode !== 'audio' && (
                            <button
                              type="button"
                              onClick={toggleCam}
                              className={`p-2 rounded-full cursor-pointer ${
                                camEnabled ? 'bg-white/20 hover:bg-white/30' : 'bg-red-600/90 hover:bg-red-600'
                              }`}
                              title={camEnabled ? (isBn ? 'ক্যামেরা বন্ধ করুন' : 'Turn off camera') : isBn ? 'ক্যামেরা চালু করুন' : 'Turn on camera'}
                            >
                              {camEnabled ? (
                                <Video className="w-4 h-4" />
                              ) : (
                                <VideoOff className="w-4 h-4 text-white" />
                              )}
                            </button>
                          )}
                          {stageMode === 'camera' && camEnabled && (
                            <button
                              type="button"
                              disabled={flippingCam}
                              onClick={() => void handleFlipCamera()}
                              className="p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer disabled:opacity-50"
                              title={isBn ? 'ক্যামেরা বদল করুন' : 'Flip camera'}
                            >
                              <SwitchCamera className="w-4 h-4" />
                            </button>
                          )}
                          {!isHost && (
                            <button
                              type="button"
                              onClick={() => void stopLocalMedia(activeLive.id, false)}
                              className="px-3 py-1.5 rounded-full bg-red-600/85 hover:bg-red-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <PhoneOff className="w-3.5 h-3.5" />
                              <span>{isBn ? 'স্টেজ ছাড়ুন' : 'Leave Stage'}</span>
                            </button>
                          )}
                          {canManage && guestParticipants.length > 0 && (
                            <button
                              type="button"
                              onClick={handleMuteAllGuests}
                              className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                                guestsMutedByHost
                                  ? 'bg-amber-600 hover:bg-amber-500 text-white'
                                  : 'bg-white/20 hover:bg-red-600/90 text-white'
                              }`}
                              title={
                                guestsMutedByHost
                                  ? isBn
                                    ? 'সব অতিথিকে আনমিউটের অনুমতি দিন'
                                    : 'Allow all guests to unmute'
                                  : isBn
                                    ? 'সকল অতিথিকে একসাথে মিউট করুন'
                                    : 'Mute all guests'
                              }
                            >
                              {guestsMutedByHost ? (
                                <Mic className="w-3.5 h-3.5" />
                              ) : (
                                <MicOff className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {guestsMutedByHost
                                  ? isBn
                                    ? 'সব আনমিউট'
                                    : 'Allow Guests'
                                  : isBn
                                    ? 'সব অতিথি মিউট'
                                    : 'Mute All'}
                              </span>
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={joiningStage}
                            onClick={() => void startStageBroadcast(activeLive, 'camera', isHost)}
                            className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {isHost ? <Camera className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                            <span>
                              {joiningStage
                                ? isBn
                                  ? 'যুক্ত হচ্ছে...'
                                  : 'Joining...'
                                : isHost
                                  ? isBn
                                    ? 'ক্যামেরা/মাইক চালু'
                                    : 'Enable Camera/Mic'
                                  : isBn
                                    ? 'ক্যামেরাসহ লাইভে যোগ দিন'
                                    : 'Join Live w/ Camera'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={joiningStage}
                            onClick={() => void startStageBroadcast(activeLive, 'audio', isHost)}
                            className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <Mic className="w-3.5 h-3.5" />
                            <span>{isBn ? 'অডিও নিয়ে যোগ দিন' : 'Join w/ Mic'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={joiningStage}
                            onClick={() => void startStageBroadcast(activeLive, 'screen', isHost)}
                            className="px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                            title={isBn ? 'স্ক্রিন শেয়ার করুন' : 'Share Screen'}
                          >
                            <Monitor className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">{isBn ? 'স্ক্রিন' : 'Screen'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {isLiveNow && (
                    <div className="flex items-center gap-1.5 ml-auto">
                      {LIVE_REACTIONS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => void handleSendReaction(emoji)}
                          className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center text-base cursor-pointer transition-transform hover:scale-115"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {mediaNotice && (
              <div
                className="text-xs px-3 py-2 rounded-xl border flex items-center gap-2"
                style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}
              >
                <Info className="w-4 h-4 shrink-0" />
                <span>{mediaNotice}</span>
              </div>
            )}

            <div
              className="text-[11px] px-3 py-2 rounded-xl border flex items-start gap-2"
              style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
            >
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--fm-cyan)' }} />
              <span>
                {isBn
                  ? 'WebRTC রিয়েল-টাইম ভিডিও ও অডিও সচল — অ্যাডমিন ও যেকোনো ইউজার লাইভ দেখতে পারবেন, স্টেজে যোগ দিতে পারবেন এবং লাইভ শেষ হলে রেকর্ডিং স্বয়ংক্রিয়ভাবে ফিডে চলে যাবে।'
                  : 'Real-time WebRTC live stream is active — Admin and all signed-in users can watch, join on stage with camera/mic, and when the host ends live the recording automatically publishes to the Feed.'}
              </span>
            </div>
          </div>

          {/* Real-time Live Chat Panel */}
          <div
            className="lg:col-span-4 fm-card flex flex-col h-[480px] overflow-hidden"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: 'var(--fm-line)' }}>
              <span className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'লাইভ চ্যাট' : 'Live Chat'}
              </span>
              <span className="text-[11px] inline-flex items-center gap-1" style={{ color: 'var(--fm-muted)' }}>
                <Users className="w-3.5 h-3.5" />
                {activeViewers.length} {isBn ? 'জন' : 'here'}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {messages.length === 0 ? (
                <p className="text-xs text-center py-8" style={{ color: 'var(--fm-muted)' }}>
                  {isBn ? 'লাইভ চ্যাটে প্রথম বার্তা লিখুন!' : 'Say salaam or ask a question in live chat!'}
                </p>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className="flex items-start gap-2 text-xs">
                    <div
                      className="w-6 h-6 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold shrink-0"
                      style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                    >
                      {m.senderAvatar ? (
                        <SocialMediaImage src={m.senderAvatar} alt={m.senderName} className="w-full h-full object-cover" />
                      ) : (
                        m.senderName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="font-bold mr-1.5" style={{ color: 'var(--fm-text)' }}>
                        {m.senderName}
                      </span>
                      <span className="break-words" style={{ color: 'var(--fm-text-2)' }}>
                        {m.reactionEmoji ? `${m.reactionEmoji} reacted` : m.text}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-2.5 border-t flex gap-2"
              style={{ borderColor: 'var(--fm-line)' }}
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                maxLength={350}
                disabled={!isLiveNow}
                placeholder={
                  !isLiveNow
                    ? isBn
                      ? 'সেশন শেষ হয়েছে'
                      : 'Session ended'
                    : isSignedIn
                      ? isBn
                        ? 'মেসেজ লিখুন...'
                        : 'Write a message...'
                      : isBn
                        ? 'চ্যাট করতে সাইন-ইন করুন'
                        : 'Sign in to chat'
                }
                className="fm-input flex-1 px-3 py-2 text-xs rounded-full"
              />
              <button
                type="submit"
                disabled={!isLiveNow || sendingChat || !chatText.trim()}
                className="fm-btn-primary px-3 py-2 rounded-full cursor-pointer disabled:opacity-50"
                aria-label="Send live message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className="fm-card p-4 flex flex-wrap items-center justify-between gap-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div>
          <h2 className="font-display text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
            <Radio className="w-5 h-5 text-red-500" />
            <span>{isBn ? 'লাইভ স্টাডি ও কমিউনিটি রুম' : 'Live Study & Community Rooms'}</span>
          </h2>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'ক্যামেরা, অডিও বা স্ক্রিন শেয়ারে লাইভে যান — সবাই একসাথে লাইভে যুক্ত হতে পারবেন এবং শেষে ভিডিও ফিডে পোস্ট হবে।'
              : 'Broadcast with camera, audio, or screen — everyone can join on stage and replays post automatically to Feed.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!fbUser) {
              onRequestSignIn();
              return;
            }
            setGoLiveOpen(true);
          }}
          className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Radio className="w-4 h-4" />
          <span>{isBn ? 'লাইভে যান' : 'Go Live'}</span>
        </button>
      </div>

      {/* Live Now Grid */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--fm-muted)' }}>
          {isBn ? 'এখন লাইভ চলছে' : 'Live Now'} ({liveNowSessions.length})
        </h3>
        {liveNowSessions.length === 0 ? (
          <div
            className="fm-card p-8 text-center space-y-2"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
          >
            <Radio className="w-8 h-8 mx-auto opacity-45 text-red-400" />
            <p className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'এই মুহূর্তে কোনো লাইভ সেশন চলছে না।' : 'No live rooms active right now.'}
            </p>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'আপনি চাইলে এখনই একটি নতুন লাইভ সেশন শুরু করতে পারেন।' : 'Start the first live study room or Q&A session!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveNowSessions.map((live) => (
              <button
                key={live.id}
                type="button"
                onClick={() => {
                  setJustPostedToFeed(false);
                  setActiveLiveId(live.id);
                }}
                className="fm-card p-4 text-left space-y-3 cursor-pointer hover:border-red-500/60 transition-colors"
                style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                    <Radio className="w-3 h-3 animate-pulse" />
                    LIVE
                  </span>
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
                    {live.topic}
                  </span>
                </div>
                <div>
                  <div className="font-display text-sm font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {live.title}
                  </div>
                  {live.description && (
                    <p className="text-xs line-clamp-2 mt-0.5" style={{ color: 'var(--fm-muted)' }}>
                      {live.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                  <span className="font-semibold truncate" style={{ color: 'var(--fm-text-2)' }}>
                    {live.hostName}
                  </span>
                  <span className="inline-flex items-center gap-2 font-semibold text-red-400">
                    <span>{isBn ? 'দেখুন ও যোগ দিন →' : 'Watch & Join →'}</span>
                    <span className="inline-flex items-center gap-1" style={{ color: 'var(--fm-muted)' }}>
                      <Heart className="w-3.5 h-3.5 text-pink-400" />
                      {live.reactionsCount}
                    </span>
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Recent Ended Sessions */}
      {pastSessions.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'সাম্প্রতিক সেশনসমূহ' : 'Recent Sessions'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pastSessions.map((live) => (
              <div
                key={live.id}
                className="fm-card p-3.5 flex items-center justify-between gap-3"
                style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
              >
                <button
                  type="button"
                  onClick={() => setActiveLiveId(live.id)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-xs font-bold truncate flex items-center gap-1.5" style={{ color: 'var(--fm-text)' }}>
                    <span className="truncate">{live.title}</span>
                    {live.recordingUrl && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[9px] font-bold shrink-0">
                        {isBn ? 'ভিডিও' : 'REPLAY'}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                    {live.hostName} · {live.topic} · {live.reactionsCount} ❤️
                  </div>
                </button>
                {(isAdmin || fbUser?.uid === live.hostUid) && (
                  <button
                    type="button"
                    onClick={() => void deleteSocialLive(live.id)}
                    className="p-1.5 rounded-lg cursor-pointer opacity-70 hover:opacity-100"
                    style={{ color: 'var(--fm-red)' }}
                    title="Delete session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Go Live Modal (Portaled) */}
      {goLiveOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => !starting && setGoLiveOpen(false)}
          >
            <form
              onSubmit={handleStartLive}
              className="fm-card w-full max-w-md p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
                  <Radio className="w-4 h-4 text-red-500" />
                  <span>{isBn ? 'লাইভ সেশন শুরু করুন' : 'Start a Live Room'}</span>
                </h3>
                <button type="button" onClick={() => setGoLiveOpen(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'camera', icon: Camera, en: 'Camera', bn: 'ক্যামেরা' },
                    { id: 'audio', icon: Mic, en: 'Audio', bn: 'অডিও' },
                    { id: 'screen', icon: Monitor, en: 'Screen', bn: 'স্ক্রিন' },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = liveMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLiveMode(m.id)}
                      className="py-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer"
                      style={{
                        background: active ? 'rgba(239,68,68,0.16)' : 'var(--fm-surface-2)',
                        borderColor: active ? '#ef4444' : 'var(--fm-line)',
                        color: active ? '#f87171' : 'var(--fm-muted)',
                      }}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{isBn ? m.bn : m.en}</span>
                    </button>
                  );
                })}
              </div>

              <input
                type="text"
                value={liveTitle}
                onChange={(e) => setLiveTitle(e.target.value)}
                maxLength={120}
                required
                placeholder={isBn ? 'লাইভের শিরোনাম (যেমন: রাতের ম্যাথ প্র্যাকটিস)...' : 'Live title (e.g., Night Study Sprint)...'}
                className="fm-input w-full px-3 py-2 text-sm"
              />

              <textarea
                value={liveDesc}
                onChange={(e) => setLiveDesc(e.target.value)}
                rows={2}
                maxLength={400}
                placeholder={isBn ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)...' : 'Short description (optional)...'}
                className="fm-input w-full px-3 py-2 text-sm resize-none"
              />

              <select
                value={liveTopic}
                onChange={(e) => setLiveTopic(e.target.value)}
                className="fm-input w-full px-3 py-2 text-xs font-semibold"
              >
                {LIVE_TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              {startError && (
                <div className="text-xs font-medium" style={{ color: 'var(--fm-red)' }}>
                  {startError}
                </div>
              )}

              <button
                type="submit"
                disabled={starting}
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {starting ? (isBn ? 'চালু হচ্ছে...' : 'Starting...') : isBn ? 'এখনই লাইভ শুরু করুন' : 'Start Live Now'}
              </button>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
