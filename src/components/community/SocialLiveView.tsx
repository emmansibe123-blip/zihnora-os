import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Eye,
  GraduationCap,
  Heart,
  Info,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Pin,
  PinOff,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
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
  Wifi,
  X,
} from 'lucide-react';
import { ConnectionState } from 'livekit-client';
import type {
  CommunityPostCategory,
  CommunityProfile,
  Language,
  SocialAudioAttachment,
  SocialLiveMessage,
  SocialLiveMode,
  SocialLiveRoomType,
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
  deleteLiveRtcSignal,
  deleteSocialLive,
  endSocialLive,
  isLiveSessionActive,
  joinLiveStage,
  leaveLiveStage,
  leaveLiveViewer,
  sendLiveMessage,
  sendLiveRtcSignal,
  sendLiveViewerHeartbeat,
  subscribeLiveMessages,
  subscribeLiveRtcSignals,
  subscribeLiveStageParticipants,
  subscribeLiveViewers,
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
import {
  buildLiveInviteUrl,
  fetchLiveEngineStatus,
  fetchLiveRoomToken,
  LiveKitRoomAdapter,
  postLiveJoinRequest,
  postLiveModerateAction,
  postLiveRoomConfigure,
  type LiveKitRemoteTileState,
  type LiveQualityLevel,
  type LiveRoomServerConfig,
  type LiveTokenResponse,
  type LiveWaitingRequestItem,
} from '../../utils/liveKitEngine';
import { LivePreJoinModal, type PreJoinConfirmationPayload } from './LivePreJoinModal';
import { HostManagementSidebar } from './HostManagementSidebar';

interface SocialLiveViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  myProfile: CommunityProfile;
  lives: SocialLiveSession[];
  initialLiveId?: string | null;
  initialInviteCode?: string;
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

function buildAudioConstraints(deviceId?: string): MediaTrackConstraints {
  return {
    ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  };
}

function buildVideoConstraints(
  facing: 'user' | 'environment',
  deviceId?: string
): MediaTrackConstraints {
  return {
    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: facing } }),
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
  quality?: LiveQualityLevel;
  audioMuted: boolean;
  unmuteTick: number;
  mirrorLocal: boolean;
  isPinned?: boolean;
  canKick: boolean;
  canMuteGuest?: boolean;
  canControlCamera?: boolean;
  canSpotlight?: boolean;
  compact?: boolean;
  isBn: boolean;
  onAudioBlocked: () => void;
  onAudioPlaying?: () => void;
  onKick: (uid: string) => void;
  onToggleGuestMute?: (uid: string, mute: boolean) => void;
  onToggleGuestCam?: (uid: string, disableCam: boolean) => void;
  onSelectSpotlight?: (uid: string) => void;
}

const StageVideoTile: React.FC<StageVideoTileProps> = ({
  participant,
  isHostTile,
  isMe,
  stream,
  relayVideoUrl = null,
  connState,
  quality,
  audioMuted,
  unmuteTick,
  mirrorLocal,
  isPinned = false,
  canKick,
  canMuteGuest = false,
  canControlCamera = false,
  canSpotlight = false,
  compact = false,
  isBn,
  onAudioBlocked,
  onAudioPlaying,
  onKick,
  onToggleGuestMute,
  onToggleGuestCam,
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
          ? 'w-[96px] h-[116px] sm:w-full sm:h-[118px] shrink-0 rounded-xl'
          : 'w-full aspect-video min-h-[190px] sm:min-h-[230px]'
      } ${onSelectSpotlight ? 'cursor-pointer' : ''} ${
        isSpeaking
          ? 'border-emerald-400 shadow-[0_0_0_2px_rgba(52,211,153,0.65)]'
          : isPinned
            ? 'border-indigo-400 shadow-[0_0_0_2px_rgba(129,140,248,0.5)]'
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
          data-live-video-uid={participant.uid}
          data-live-name={participant.displayName}
          data-live-is-host={isHostTile ? 'true' : 'false'}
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
          data-live-relay-uid={participant.uid}
          data-live-name={participant.displayName}
          data-live-is-host={isHostTile ? 'true' : 'false'}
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

      {/* Top-right Quality + Host Moderation Quick Controls */}
      {!compact && (quality || canSpotlight || canControlCamera || canMuteGuest || canKick) && (
        <div
          className="absolute top-2 right-2 z-20 flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          {quality && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold inline-flex items-center gap-1 bg-black/65 ${
                quality === 'excellent'
                  ? 'text-emerald-300'
                  : quality === 'good'
                    ? 'text-sky-300'
                    : quality === 'poor'
                      ? 'text-rose-300'
                      : 'text-amber-300'
              }`}
              title={`Connection: ${quality}`}
            >
              <Wifi className="w-2.5 h-2.5" />
            </span>
          )}
          {canSpotlight && onSelectSpotlight && (
            <button
              type="button"
              onClick={() => onSelectSpotlight(participant.uid)}
              className={`p-1.5 rounded-lg text-white cursor-pointer ${
                isPinned ? 'bg-indigo-600' : 'bg-black/65 hover:bg-indigo-600'
              }`}
              title={isPinned ? (isBn ? 'পিন সরান' : 'Unpin') : isBn ? 'পিন করুন' : 'Spotlight'}
            >
              {isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
            </button>
          )}
          {canControlCamera && onToggleGuestCam && (
            <button
              type="button"
              onClick={() => onToggleGuestCam(participant.uid, participant.camEnabled)}
              className={`p-1.5 rounded-lg text-white cursor-pointer ${
                participant.camEnabled ? 'bg-black/65 hover:bg-amber-600' : 'bg-amber-600 hover:bg-emerald-600'
              }`}
              title={
                participant.camEnabled
                  ? isBn
                    ? 'ক্যামেরা বন্ধ করুন'
                    : 'Disable guest camera'
                  : isBn
                    ? 'ক্যামেরার অনুমতি দিন'
                    : 'Allow guest camera'
              }
            >
              {participant.camEnabled ? <Video className="w-3 h-3" /> : <VideoOff className="w-3 h-3" />}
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
              title={isBn ? 'স্টেজ থেকে সরান' : 'Remove from room'}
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
  initialInviteCode = '',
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
  const [liveRoomType, setLiveRoomType] = useState<SocialLiveRoomType>('group');
  const [liveVisibility, setLiveVisibility] = useState<'public' | 'private'>('public');
  const [liveApprovalRequired, setLiveApprovalRequired] = useState(false);
  const [liveInviteCode, setLiveInviteCode] = useState('');
  const [liveCoachInfo, setLiveCoachInfo] = useState('');
  const [liveMaxParticipants, setLiveMaxParticipants] = useState(16);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  // Lobby join-by-id & Pre-Join & Waiting Room state
  const [joinLookupInput, setJoinLookupInput] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [pendingJoinSession, setPendingJoinSession] = useState<SocialLiveSession | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState('');
  const [roomInviteCodes, setRoomInviteCodes] = useState<Record<string, string>>({});
  const [waitingRoomState, setWaitingRoomState] = useState<{
    session: SocialLiveSession;
    payload: PreJoinConfirmationPayload;
    status: 'waiting' | 'rejected';
    error?: string;
  } | null>(null);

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
  const [rightPanelTab, setRightPanelTab] = useState<'chat' | 'manage'>('chat');
  const [copiedInviteTop, setCopiedInviteTop] = useState(false);

  // LiveKit SFU + Server Moderation State
  const liveKitAdapterRef = useRef<LiveKitRoomAdapter | null>(null);
  const [liveKitTiles, setLiveKitTiles] = useState<Map<string, LiveKitRemoteTileState>>(new Map());
  const [activeMediaEngine, setActiveMediaEngine] = useState<'livekit' | 'webrtc_relay'>('webrtc_relay');
  const [liveKitServerConfigured, setLiveKitServerConfigured] = useState(false);
  const [liveKitConnState, setLiveKitConnState] = useState<ConnectionState>(ConnectionState.Disconnected);
  const [localQuality, setLocalQuality] = useState<LiveQualityLevel>('good');
  const [roomServerConfig, setRoomServerConfig] = useState<LiveRoomServerConfig | null>(null);
  const [waitingRequests, setWaitingRequests] = useState<LiveWaitingRequestItem[]>([]);
  const [forcedMutedUids, setForcedMutedUids] = useState<string[]>([]);
  const [forcedCamOffUids, setForcedCamOffUids] = useState<string[]>([]);
  const [hostCamBlockedMe, setHostCamBlockedMe] = useState(false);
  const [speakerRequestStatus, setSpeakerRequestStatus] = useState<'idle' | 'pending' | 'declined'>('idle');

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
  const hostCamBlockedMeRef = useRef(false);
  const activeMediaEngineRef = useRef<'livekit' | 'webrtc_relay'>('webrtc_relay');
  const authorizedLiveIdRef = useRef<string | null>(null);
  const activeInviteCodeRef = useRef<string>('');
  const preferredDevicesRef = useRef<{ audioDeviceId?: string; videoDeviceId?: string }>({});
  const speakerRequestStatusRef = useRef<'idle' | 'pending' | 'declined'>('idle');
  const activeLiveRef = useRef<SocialLiveSession | null>(null);

  useEffect(() => {
    guestsMutedByHostRef.current = guestsMutedByHost;
    hostMutedMeRef.current = hostMutedMe;
    hostCamBlockedMeRef.current = hostCamBlockedMe;
    activeMediaEngineRef.current = activeMediaEngine;
    speakerRequestStatusRef.current = speakerRequestStatus;
  }, [guestsMutedByHost, hostMutedMe, hostCamBlockedMe, activeMediaEngine, speakerRequestStatus]);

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
  const [recordingBytes, setRecordingBytes] = useState(0);

  // Poll live recorded byte size so host can confirm ultra-saver compression in real time
  useEffect(() => {
    if (recordingState !== 'recording') {
      setRecordingBytes(0);
      return;
    }
    const tick = () => {
      const b = recorderRef.current?.getRecordedBytes() || 0;
      setRecordingBytes(b);
    };
    tick();
    const timer = window.setInterval(tick, 2000);
    return () => window.clearInterval(timer);
  }, [recordingState]);

  const activeLive = useMemo(
    () => lives.find((l) => l.id === activeLiveId) || null,
    [lives, activeLiveId]
  );

  useEffect(() => {
    activeLiveRef.current = activeLive;
  }, [activeLive]);

  const liveNowSessions = useMemo(() => lives.filter((l) => isLiveSessionActive(l)), [lives]);
  const pastSessions = useMemo(() => lives.filter((l) => !isLiveSessionActive(l)).slice(0, 12), [lives]);

  useEffect(() => {
    void fetchLiveEngineStatus().then((st) => {
      setLiveKitServerConfigured(Boolean(st.liveKitConfigured));
    });
  }, []);

  const lastFirestoreStageWriteRef = useRef<number>(0);

  const pushPresenceNow = useCallback(
    async (
      liveId: string,
      overrides?: Partial<{
        onStage: boolean;
        mode: SocialLiveMode;
        micEnabled: boolean;
        camEnabled: boolean;
        sessionEpoch: number;
        joinedAt: number;
      }>,
      syncFirestoreStage = false
    ) => {
      if (!fbUser) return false;
      const prof = profileRef.current;
      const nextOnStage = overrides?.onStage ?? onStageRef.current;
      const nextMode = overrides?.mode ?? stageModeRef.current;
      const nextMic = overrides?.micEnabled ?? micEnabledRef.current;
      const nextCam = overrides?.camEnabled ?? camEnabledRef.current;
      const nextEpoch = overrides?.sessionEpoch ?? (stageEpochRef.current || 1);
      const nextJoinedAt = overrides?.joinedAt ?? (stageJoinedAtRef.current || Date.now());

      if (nextOnStage && (syncFirestoreStage || Date.now() - lastFirestoreStageWriteRef.current > 4 * 60_000)) {
        lastFirestoreStageWriteRef.current = Date.now();
        void joinLiveStage(fbUser, prof, liveId, {
          mode: nextMode,
          micEnabled: nextMic,
          camEnabled: nextCam,
          sessionEpoch: nextEpoch,
          joinedAt: nextJoinedAt,
        }).catch(() => {});
      }

      return postLivePresenceRelay({
        liveId,
        uid: fbUser.uid,
        displayName: prof.username || fbUser.displayName || 'Scholar',
        avatarUrl: prof.avatarUrl || '',
        onStage: nextOnStage,
        mode: nextMode,
        micEnabled: nextMic,
        camEnabled: nextCam,
        sessionEpoch: nextEpoch,
        joinedAt: nextJoinedAt,
      });
    },
    [fbUser]
  );

  const disconnectLiveKit = useCallback(() => {
    if (liveKitAdapterRef.current) {
      liveKitAdapterRef.current.disconnect();
      liveKitAdapterRef.current = null;
    }
    setLiveKitTiles(new Map());
    setLiveKitConnState(ConnectionState.Disconnected);
    activeMediaEngineRef.current = 'webrtc_relay';
    setActiveMediaEngine('webrtc_relay');
  }, []);

  const connectLiveKitSession = useCallback(
    async (opts: {
      url: string;
      token: string;
      localStream: MediaStream | null;
      canPublish: boolean;
    }) => {
      disconnectLiveKit();
      const adapter = new LiveKitRoomAdapter({
        onParticipantsChange: (tiles) => {
          setLiveKitTiles(new Map(tiles));
        },
        onStateChange: (st) => {
          setLiveKitConnState(st);
        },
        onLocalQualityChange: (q) => {
          setLocalQuality(q);
        },
      });
      liveKitAdapterRef.current = adapter;
      activeMediaEngineRef.current = 'livekit';
      setActiveMediaEngine('livekit');
      setRelayActive(false);
      relayRef.current?.setEnabled(false);
      rtcManagerRef.current?.setLocalBroadcast(null, 0);
      await adapter.connect(opts);
    },
    [disconnectLiveKit]
  );

  const requestSessionJoinEntry = useCallback(
    (session: SocialLiveSession, inviteCodeHint = '') => {
      setJustPostedToFeed(false);
      if (session.status !== 'live') {
        authorizedLiveIdRef.current = session.id;
        setActiveLiveId(session.id);
        return;
      }
      const isHost = Boolean(fbUser && session.hostUid === fbUser.uid);
      if (isHost && authorizedLiveIdRef.current === session.id) {
        setActiveLiveId(session.id);
        return;
      }
      if (inviteCodeHint.trim()) {
        setRoomInviteCodes((prev) => ({ ...prev, [session.id]: inviteCodeHint.trim() }));
      }
      setPendingJoinSession(session);
      setPendingInviteCode(inviteCodeHint || roomInviteCodes[session.id] || '');
    },
    [fbUser, roomInviteCodes]
  );

  // Open deep-linked live room from Feed Live Strip, URL invite (?live=...&code=...), or Notification
  useEffect(() => {
    if (!initialLiveId) return;
    const match = lives.find((l) => l.id === initialLiveId);
    if (match) {
      requestSessionJoinEntry(match, initialInviteCode);
      onConsumeInitialLiveId?.();
    } else if (lives.length > 0) {
      // Room might be private/unlisted or still loading; allow lobby notification if unavailable
      onConsumeInitialLiveId?.();
    }
  }, [initialLiveId, initialInviteCode, lives, onConsumeInitialLiveId, requestSessionJoinEntry]);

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
      setHostCamBlockedMe(false);
      if (rtcManagerRef.current) {
        rtcManagerRef.current.setLocalBroadcast(null, 0);
      }
      if (liveKitAdapterRef.current) {
        if (leaveRoomCompletely) {
          disconnectLiveKit();
        } else {
          void liveKitAdapterRef.current.syncLocalStreamTracks(null);
        }
      }
      if (leaveRoomCompletely) {
        authorizedLiveIdRef.current = null;
      }
      if (liveIdToLeave && fbUser) {
        lastFirestoreStageWriteRef.current = 0;
        await Promise.all([
          postLiveLeaveRelay(liveIdToLeave, fbUser.uid, !leaveRoomCompletely),
          leaveLiveStage(liveIdToLeave, fbUser.uid),
          leaveRoomCompletely ? leaveLiveViewer(liveIdToLeave, fbUser.uid) : Promise.resolve(),
        ]);
      }
    },
    [disconnectLiveKit, fbUser]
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
      liveKitAdapterRef.current?.disconnect();
    };
  }, []);

  // Keep LiveKit local published tracks synced whenever local stream changes
  useEffect(() => {
    if (activeMediaEngine === 'livekit' && liveKitAdapterRef.current && onStage) {
      void liveKitAdapterRef.current.syncLocalStreamTracks(localStreamState);
    }
  }, [activeMediaEngine, localStreamState, onStage]);

  // Room Firestore chat subscription + Express SSE/REST signaling & WebRTC manager setup
  useEffect(() => {
    if (!activeLive) {
      // Do NOT stop brand-new host tracks while waiting for Firestore snapshot right after Go Live
      if (!activeLiveId) {
        void stopLocalMedia(undefined, true);
        setRecordingState('idle');
        setRecordingError(null);
        setGuestsMutedByHost(false);
        setHostMutedMe(false);
        setHostCamBlockedMe(false);
        setSpotlightUid(null);
        setWaitingRequests([]);
        setForcedMutedUids([]);
        setForcedCamOffUids([]);
        setRoomServerConfig(null);
        setSpeakerRequestStatus('idle');
        setRightPanelTab('chat');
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
    let unsubFsViewers: (() => void) | null = null;
    let unsubFsStage: (() => void) | null = null;
    let unsubFsSignals: (() => void) | null = null;
    let expressViewers: SocialLiveViewer[] = [];
    let firestoreViewers: SocialLiveViewer[] = [];
    let expressStage: SocialLiveStageParticipant[] = [];
    let firestoreStage: SocialLiveStageParticipant[] = [];
    let disposed = false;

    const syncMergedPresence = () => {
      if (disposed) return;
      const viewerMap = new Map<string, SocialLiveViewer>();
      for (const v of firestoreViewers) viewerMap.set(v.uid, v);
      for (const v of expressViewers) {
        const prev = viewerMap.get(v.uid);
        if (!prev || v.lastHeartbeatAt >= prev.lastHeartbeatAt) {
          viewerMap.set(v.uid, v);
        }
      }
      setViewers(Array.from(viewerMap.values()));

      const stageMap = new Map<string, SocialLiveStageParticipant>();
      for (const p of firestoreStage) stageMap.set(p.uid, p);
      for (const p of expressStage) {
        const prev = stageMap.get(p.uid);
        if (!prev || p.lastHeartbeatAt >= prev.lastHeartbeatAt || p.sessionEpoch >= prev.sessionEpoch) {
          stageMap.set(p.uid, p);
        }
      }
      const mergedStage = Array.from(stageMap.values()).sort((a, b) => a.joinedAt - b.joinedAt);
      setStageParticipants(mergedStage);

      if (rtcManagerRef.current) {
        const expUids = new Set<string>();
        expressViewers.forEach((v) => expUids.add(v.uid));
        expressStage.forEach((p) => expUids.add(p.uid));
        rtcManagerRef.current.markExpressPeers([...expUids]);
      }
    };

    const handlePageHide = () => {
      if (fbUser) {
        postLiveLeaveBeacon(roomId, fbUser.uid, false);
        void leaveLiveStage(roomId, fbUser.uid);
        void leaveLiveViewer(roomId, fbUser.uid);
      }
    };

    if (fbUser && activeLive.status === 'live') {
      void sendLiveViewerHeartbeat(fbUser, profileRef.current, roomId);

      const applyRoomState = (data: {
        viewers?: SocialLiveViewer[];
        participants?: SocialLiveStageParticipant[];
        guestsMutedByHost?: boolean;
        waitingRequests?: LiveWaitingRequestItem[];
        forcedMutedUids?: string[];
        forcedCamOffUids?: string[];
        spotlightUid?: string | null;
        roomConfig?: LiveRoomServerConfig;
        liveKitConfigured?: boolean;
      }) => {
        if (disposed) return;
        if (Array.isArray(data.viewers)) expressViewers = data.viewers;
        if (Array.isArray(data.participants)) expressStage = data.participants;
        syncMergedPresence();
        if (Array.isArray(data.waitingRequests)) setWaitingRequests(data.waitingRequests);
        if (Array.isArray(data.forcedMutedUids)) setForcedMutedUids(data.forcedMutedUids);
        if (Array.isArray(data.forcedCamOffUids)) setForcedCamOffUids(data.forcedCamOffUids);
        if (data.spotlightUid !== undefined) setSpotlightUid(data.spotlightUid);
        if (data.roomConfig) setRoomServerConfig(data.roomConfig);
        if (typeof data.liveKitConfigured === 'boolean') {
          setLiveKitServerConfigured(data.liveKitConfigured);
        }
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
      };

      const handleControlSignal = (sig: {
        kind: string;
        payload?: string;
        fromUid?: string;
      }) => {
        if (disposed) return;
        if (sig.kind === 'join_request') {
          try {
            const p = JSON.parse(sig.payload || '{}') as { displayName?: string; kind?: string };
            onStatusToast(
              p.kind === 'speaker_request'
                ? isBn
                  ? `${p.displayName || 'একজন দর্শক'} ক্যামেরায় যুক্ত হতে অনুরোধ করেছেন।`
                  : `${p.displayName || 'A viewer'} requested to join on stage.`
                : isBn
                  ? `${p.displayName || 'একজন ইউজার'} রুমে প্রবেশের অনুরোধ করেছেন।`
                  : `${p.displayName || 'A user'} wants to enter the room.`
            );
          } catch {
            // ignore parse issue
          }
          return;
        }

        if (sig.kind === 'cam_control') {
          const iAmHost = fbUser.uid === activeLive.hostUid;
          if (iAmHost || isAdmin) return;
          try {
            const p = JSON.parse(sig.payload || '{}') as { camAllowed?: boolean };
            if (p.camAllowed === false) {
              setHostCamBlockedMe(true);
              if (streamRef.current) {
                streamRef.current.getVideoTracks().forEach((t) => {
                  t.enabled = false;
                });
              }
              camEnabledRef.current = false;
              setCamEnabled(false);
              if (onStageRef.current) void pushPresenceNow(roomId, { camEnabled: false });
              onStatusToast(
                isBn ? 'হোস্ট আপনার ক্যামেরা বন্ধ করেছেন।' : 'Host disabled your camera.'
              );
            } else {
              setHostCamBlockedMe(false);
              onStatusToast(
                isBn ? 'হোস্ট আপনার ক্যামেরা চালুর অনুমতি দিয়েছেন।' : 'Host allowed your camera.'
              );
            }
          } catch {
            // ignore parse issue
          }
          return;
        }

        if (sig.kind === 'end_guest_session') {
          const iAmHost = fbUser.uid === activeLive.hostUid;
          if (iAmHost) return;
          setSpeakerRequestStatus('idle');
          void stopLocalMedia(roomId, false);
          if (activeMediaEngineRef.current === 'livekit') {
            void fetchLiveRoomToken(fbUser, {
              liveId: roomId,
              displayName: profileRef.current.username || 'Scholar',
              inviteCode: activeInviteCodeRef.current,
              role: 'viewer',
            }).then(({ status, data }) => {
              if (status === 200 && data.engine === 'livekit' && data.url && data.token) {
                void connectLiveKitSession({
                  url: data.url,
                  token: data.token,
                  localStream: null,
                  canPublish: false,
                });
              }
            });
          }
          onStatusToast(
            isBn
              ? 'হোস্ট আপনার স্পিকার সেশন শেষ করে সোলো লাইভে ফিরেছেন।'
              : 'Host ended your guest speaking session.'
          );
          return;
        }

        if (sig.kind === 'join_decision') {
          try {
            const p = JSON.parse(sig.payload || '{}') as { approved?: boolean };
            if (p.approved) {
              setSpeakerRequestStatus('idle');
              const currentRoom = activeLiveRef.current;
              if (currentRoom && !onStageRef.current && fbUser.uid !== currentRoom.hostUid) {
                onStatusToast(
                  isBn
                    ? 'হোস্ট অনুমোদন দিয়েছেন! ক্যামেরা ও মাইক যুক্ত হচ্ছে...'
                    : 'Host approved! Connecting your camera and mic...'
                );
                void fetchLiveRoomToken(fbUser, {
                  liveId: roomId,
                  displayName: profileRef.current.username || 'Scholar',
                  inviteCode: activeInviteCodeRef.current,
                  role: 'publisher',
                }).then(({ status, data }) => {
                  if (status === 200 && data.ok) {
                    void startStageBroadcast(currentRoom, 'camera', false, {
                      micEnabled: true,
                      camEnabled: true,
                      audioDeviceId: preferredDevicesRef.current.audioDeviceId,
                      videoDeviceId: preferredDevicesRef.current.videoDeviceId,
                      tokenResp: data,
                    });
                  }
                });
              }
            } else {
              setSpeakerRequestStatus('declined');
              onStatusToast(
                isBn ? 'হোস্ট স্পিকার অনুরোধটি গ্রহণ করেননি।' : 'Host declined your join request.'
              );
            }
          } catch {
            // ignore parse issue
          }
        }
      };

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
        onRoomState: (snap) => {
          applyRoomState(snap as Parameters<typeof applyRoomState>[0]);
        },
        onControlSignal: handleControlSignal,
        firestoreSignalBridge: (data) => sendLiveRtcSignal(fbUser, roomId, data),
        onRelayNeeded: () => {
          if (!disposed && activeMediaEngineRef.current !== 'livekit') {
            relay.unlockAudio();
            setRelayActive(true);
            relay.setEnabled(true);
          }
        },
        onKicked: () => {
          void stopLocalMedia(roomId, true);
          setActiveLiveId(null);
          onStatusToast(
            isBn
              ? 'হোস্ট/অ্যাডমিন আপনাকে রুম থেকে সরিয়ে দিয়েছেন।'
              : 'Removed from live room by host/admin.'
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
      if (
        activeMediaEngineRef.current !== 'livekit' &&
        streamRef.current &&
        stageEpochRef.current > 0
      ) {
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
          const data = JSON.parse((ev as MessageEvent).data) as Parameters<typeof applyRoomState>[0];
          applyRoomState(data);
        } catch {
          // ignore malformed SSE frame
        }
      });

      es.addEventListener('signal', (ev) => {
        if (disposed) return;
        try {
          const sig = JSON.parse((ev as MessageEvent).data) as {
            kind: string;
            payload?: string;
            fromUid?: string;
          };

          if (activeMediaEngineRef.current !== 'livekit') {
            // Route through LiveRtcMeshManager so WebSocket & SSE signals deduplicate cleanly
            void mgr.handleIncomingSignal(sig as Parameters<typeof mgr.handleIncomingSignal>[0]);
          } else {
            handleControlSignal(sig);
          }
        } catch {
          // ignore malformed signal frame
        }
      });

      es.addEventListener('live_ended', () => {
        if (disposed) return;
        if (recordedLiveIdRef.current !== roomId) {
          void stopLocalMedia(roomId, true);
          onStatusToast(isBn ? 'লাইভ সেশনটি শেষ হয়েছে।' : 'Live session has ended.');
        }
      });

      // Keep stage presence fresh on Express even across transient proxy hiccups (zero Firestore writes)
      presenceKeepAlive = window.setInterval(() => {
        if (disposed || !onStageRef.current) return;
        void pushPresenceNow(roomId);
      }, 20_000);

      // Periodically nudge syncPeers so dropped/early hello signals auto-retry every ~8s
      retrySyncTimer = window.setInterval(() => {
        if (disposed || !rtcManagerRef.current || activeMediaEngineRef.current === 'livekit') return;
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

      unsubFsViewers = subscribeLiveViewers(roomId, (fsViewers) => {
        firestoreViewers = fsViewers;
        syncMergedPresence();
      });

      unsubFsStage = subscribeLiveStageParticipants(roomId, (fsStage) => {
        firestoreStage = fsStage;
        syncMergedPresence();
      });

      unsubFsSignals = subscribeLiveRtcSignals(roomId, fbUser.uid, (sigs) => {
        if (disposed || activeMediaEngineRef.current === 'livekit') return;
        sigs.forEach((sig) => {
          void mgr.handleIncomingSignal(sig);
          void deleteLiveRtcSignal(roomId, sig.id);
        });
      });

      window.addEventListener('pagehide', handlePageHide);
      window.addEventListener('beforeunload', handlePageHide);
    }

    return () => {
      disposed = true;
      unsubMsgs();
      unsubFsViewers?.();
      unsubFsStage?.();
      unsubFsSignals?.();
      if (fbUser) {
        void leaveLiveViewer(roomId, fbUser.uid);
        void leaveLiveStage(roomId, fbUser.uid);
      }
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

  const activeViewers = useMemo(
    () => viewers.filter((v) => nowTick - v.lastHeartbeatAt < 8 * 60_000),
    [viewers, nowTick]
  );

  const activeStageParticipants = useMemo(
    () => stageParticipants.filter((p) => nowTick - p.lastHeartbeatAt < 8 * 60_000),
    [stageParticipants, nowTick]
  );

  // Sync ALL active stage speakers' VIDEO + AUDIO (+ Cloud Relay) into host's composite MediaRecorder
  useEffect(() => {
    const rec = recorderRef.current;
    if (!rec || !activeLive || !fbUser) return;
    const entries: Array<{
      id: string;
      name: string;
      stream: MediaStream | null;
      camOff: boolean;
      isHost: boolean;
      hasRelayVideo?: boolean;
    }> = [];
    const seen = new Set<string>();

    for (const p of activeStageParticipants) {
      seen.add(p.uid);
      const isMe = p.uid === fbUser.uid;
      const lkTile = !isMe && activeMediaEngine === 'livekit' ? liveKitTiles.get(p.uid) : undefined;
      const stream = isMe
        ? localStreamState
        : activeMediaEngine === 'livekit'
          ? lkTile?.stream || null
          : remoteStreams[p.uid] || null;
      const hasRelayVideo = Boolean(!isMe && relayVideoUrls[p.uid] && p.camEnabled && p.mode !== 'audio');
      entries.push({
        id: p.uid,
        name: p.displayName || (p.uid === activeLive.hostUid ? activeLive.hostName : 'Guest'),
        stream,
        camOff: isMe
          ? !camEnabled || stageMode === 'audio'
          : !hasRelayVideo && (!p.camEnabled || p.mode === 'audio'),
        isHost: p.uid === activeLive.hostUid,
        hasRelayVideo,
      });
    }

    // Ensure host stays present in the grid even while stage list is refreshing
    if (!seen.has(activeLive.hostUid) && activeLive.hostUid === fbUser.uid) {
      entries.push({
        id: fbUser.uid,
        name: activeLive.hostName,
        stream: localStreamState,
        camOff: !camEnabled || stageMode === 'audio',
        isHost: true,
      });
    }

    // Attach any extra remote streams or Cloud Relay video guests not yet listed in stageParticipants
    Object.entries(remoteStreams).forEach(([uid, st]) => {
      if (!seen.has(uid)) {
        seen.add(uid);
        entries.push({
          id: uid,
          name: 'Guest',
          stream: st,
          camOff: !relayVideoUrls[uid] && st.getVideoTracks().every((t) => t.readyState !== 'live'),
          isHost: uid === activeLive.hostUid,
          hasRelayVideo: Boolean(relayVideoUrls[uid]),
        });
      }
    });
    liveKitTiles.forEach((tile, uid) => {
      if (!seen.has(uid) && tile.stream) {
        seen.add(uid);
        entries.push({
          id: uid,
          name: tile.displayName || 'Guest',
          stream: tile.stream,
          camOff: tile.stream.getVideoTracks().every((t) => t.readyState !== 'live'),
          isHost: uid === activeLive.hostUid,
        });
      }
    });
    Object.entries(relayVideoUrls).forEach(([uid, url]) => {
      if (!seen.has(uid) && url) {
        seen.add(uid);
        entries.push({
          id: uid,
          name: activeStageParticipants.find((p) => p.uid === uid)?.displayName || 'Guest',
          stream: null,
          camOff: false,
          isHost: uid === activeLive.hostUid,
          hasRelayVideo: true,
        });
      }
    });

    rec.syncVideoParticipants(entries);
  }, [
    activeLive,
    activeMediaEngine,
    activeStageParticipants,
    camEnabled,
    fbUser,
    liveKitTiles,
    localStreamState,
    relayVideoUrls,
    remoteStreams,
    stageMode,
  ]);

  // Sync WebRTC connections whenever active viewers, active stage speakers, or local broadcast changes (WebRTC fallback mode)
  useEffect(() => {
    if (activeMediaEngine === 'livekit') return;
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
  }, [
    activeMediaEngine,
    activeLive?.id,
    activeLive?.status,
    onStage,
    localStreamState,
    stageEpoch,
    activeViewers,
    activeStageParticipants,
  ]);

  // Auto-enable Cloud WebSocket Media Relay if any remote speaker stays unconnected > 5s across symmetric NAT
  useEffect(() => {
    if (activeMediaEngine === 'livekit') return;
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
      relayRef.current?.unlockAudio();
      setRelayActive(true);
      relayRef.current?.setEnabled(true);
      failedNow.forEach((p) => rtcManagerRef.current?.requestMediaRelay(p.uid));
      return;
    }

    const timer = window.setTimeout(() => {
      relayRef.current?.unlockAudio();
      setRelayActive(true);
      relayRef.current?.setEnabled(true);
      stalledPeers.forEach((p) => rtcManagerRef.current?.requestMediaRelay(p.uid));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [
    activeMediaEngine,
    activeLive?.id,
    activeLive?.status,
    fbUser?.uid,
    activeStageParticipants,
    peerStates,
    remoteStreams,
  ]);

  // Keep Cloud Relay outgoing media & receiver mute in sync (only when WebRTC fallback relay is active)
  useEffect(() => {
    if (activeMediaEngine === 'livekit') return;
    relayRef.current?.updateOutgoingMedia(onStage ? localStreamState : null, {
      sendAudio: Boolean(onStage && localStreamState && micEnabled),
      sendVideo: Boolean(onStage && localStreamState && camEnabled && stageMode !== 'audio'),
    });
  }, [activeMediaEngine, onStage, localStreamState, micEnabled, camEnabled, stageMode, relayActive]);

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
    facing: 'user' | 'environment',
    devicePrefs?: { audioDeviceId?: string; videoDeviceId?: string }
  ): Promise<{ stream: MediaStream; actualMode: SocialLiveMode; notice: string | null }> => {
    const audioConstraint = buildAudioConstraints(devicePrefs?.audioDeviceId);
    if (requestedMode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24, max: 30 } },
        audio: true,
      });
      if (display.getAudioTracks().length === 0) {
        try {
          const mic = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraint,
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
        audio: audioConstraint,
        video: false,
      });
      return { stream: audioStream, actualMode: 'audio', notice: null };
    }

    // Camera + Audio with echo cancellation and graceful fallbacks
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: buildVideoConstraints(facing, devicePrefs?.videoDeviceId),
        audio: audioConstraint,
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
    startRecordingIfHost: boolean,
    opts?: {
      micEnabled?: boolean;
      camEnabled?: boolean;
      audioDeviceId?: string;
      videoDeviceId?: string;
      tokenResp?: LiveTokenResponse | null;
    }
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
      const { stream, actualMode, notice } = await acquireUserStream(mode, facingMode, {
        audioDeviceId: opts?.audioDeviceId,
        videoDeviceId: opts?.videoDeviceId,
      });
      if (notice) setMediaNotice(notice);

      // Stop old tracks if any
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const epoch = Date.now();
      const isGuestJoiningMuted =
        fbUser.uid !== targetLive.hostUid && !isAdmin && guestsMutedByHostRef.current;
      const desiredCam = opts?.camEnabled ?? true;
      const desiredMic = isGuestJoiningMuted ? false : (opts?.micEnabled ?? true);

      stream.getVideoTracks().forEach((t) => {
        t.enabled = desiredCam;
      });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = desiredMic;
      });

      const hasCam = stream.getVideoTracks().some((t) => t.enabled && t.readyState !== 'ended');
      const hasMic = stream.getAudioTracks().some((t) => t.enabled && t.readyState !== 'ended');
      if (isGuestJoiningMuted) {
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

      await pushPresenceNow(
        targetLive.id,
        {
          onStage: true,
          mode: actualMode,
          micEnabled: hasMic,
          camEnabled: hasCam,
          sessionEpoch: epoch,
          joinedAt: epoch,
        },
        true
      );

      // Ensure secure room token + LiveKit SFU when server configures LIVEKIT_* credentials
      let resolvedToken = opts?.tokenResp || null;
      if (!resolvedToken) {
        const tokRes = await fetchLiveRoomToken(fbUser, {
          liveId: targetLive.id,
          displayName: profileRef.current.username || 'Scholar',
          inviteCode: activeInviteCodeRef.current,
          role: 'publisher',
        });
        if (tokRes.status === 200 && tokRes.data.ok) {
          resolvedToken = tokRes.data;
        }
      }

      if (resolvedToken?.engine === 'livekit' && resolvedToken.url && resolvedToken.token) {
        await connectLiveKitSession({
          url: resolvedToken.url,
          token: resolvedToken.token,
          localStream: stream,
          canPublish: true,
        });
      } else if (rtcManagerRef.current) {
        activeMediaEngineRef.current = 'webrtc_relay';
        setActiveMediaEngine('webrtc_relay');
        rtcManagerRef.current.setLocalBroadcast(stream, epoch);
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
            hostUid: fbUser.uid,
            title: targetLive.title,
            hostName: targetLive.hostName,
            topic: targetLive.topic,
            mode: actualMode,
            quality: 'ultra',
          });
          if (ok) {
            recorderRef.current = rec;
            recordedLiveIdRef.current = targetLive.id;
            setRecordingState('recording');
            setRecordingError(null);
            // Attach any already-connected guest video & audio tracks immediately
            const initialEntries: Array<{
              id: string;
              name: string;
              stream: MediaStream | null;
              camOff: boolean;
              isHost: boolean;
            }> = [
              {
                id: fbUser.uid,
                name: targetLive.hostName,
                stream,
                camOff: actualMode === 'audio',
                isHost: true,
              },
            ];
            Object.entries(remoteStreams).forEach(([uid, rs]) => {
              if (uid === fbUser.uid) return;
              initialEntries.push({
                id: uid,
                name: activeStageParticipants.find((p) => p.uid === uid)?.displayName || 'Guest',
                stream: rs,
                camOff: rs.getVideoTracks().every((t) => t.readyState !== 'live'),
                isHost: false,
              });
            });
            rec.syncVideoParticipants(initialEntries);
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

  const generateInviteCode = () =>
    Math.random().toString(36).substring(2, 8).toUpperCase();

  const enterApprovedRoom = useCallback(
    async (session: SocialLiveSession, payload: PreJoinConfirmationPayload) => {
      if (!fbUser) {
        onRequestSignIn();
        return;
      }
      handleUnlockAudio();
      activeInviteCodeRef.current = payload.inviteCode;
      preferredDevicesRef.current = {
        audioDeviceId: payload.audioDeviceId,
        videoDeviceId: payload.videoDeviceId,
      };

      const tokRes = await fetchLiveRoomToken(fbUser, {
        liveId: session.id,
        displayName: myProfile.username || fbUser.displayName || 'Scholar',
        inviteCode: payload.inviteCode,
        role: payload.joinAsViewerOnly ? 'viewer' : 'publisher',
      });

      if (tokRes.status !== 200 || !tokRes.data.ok) {
        const errCode = tokRes.data.error || 'ACCESS_DENIED';
        onStatusToast(
          errCode === 'PRIVATE_ROOM_INVITE_REQUIRED'
            ? isBn
              ? 'সঠিক প্রাইভেট ইনভাইট কোড প্রয়োজন।'
              : 'Valid private room invite code required.'
            : errCode === 'HOST_APPROVAL_REQUIRED'
              ? isBn
                ? 'এই রুমে প্রবেশের জন্য হোস্টের অনুমোদন প্রয়োজন।'
                : 'Host approval is required to enter this room.'
              : errCode === 'ROOM_CAPACITY_REACHED'
                ? isBn
                  ? 'রুমের ধারণক্ষমতা পূর্ণ হয়েছে।'
                  : 'Room capacity has been reached.'
                : isBn
                  ? 'রুমে প্রবেশ করা যায়নি।'
                  : `Could not enter room (${errCode}).`
        );
        return;
      }

      const data = tokRes.data;
      if (data.roomConfig) setRoomServerConfig(data.roomConfig);
      if (Array.isArray(data.waitingRequests)) setWaitingRequests(data.waitingRequests);
      if (Array.isArray(data.forcedMutedUids)) setForcedMutedUids(data.forcedMutedUids);
      if (Array.isArray(data.forcedCamOffUids)) setForcedCamOffUids(data.forcedCamOffUids);
      if (data.spotlightUid !== undefined) setSpotlightUid(data.spotlightUid);
      if (typeof data.liveKitConfigured === 'boolean') {
        setLiveKitServerConfigured(data.liveKitConfigured);
      }

      authorizedLiveIdRef.current = session.id;
      setSpeakerRequestStatus('idle');
      setJustPostedToFeed(false);
      setActiveLiveId(session.id);

      const isHost = fbUser.uid === session.hostUid;

      if (payload.joinAsViewerOnly && !isHost) {
        if (data.engine === 'livekit' && data.url && data.token) {
          await connectLiveKitSession({
            url: data.url,
            token: data.token,
            localStream: null,
            canPublish: false,
          });
        } else {
          activeMediaEngineRef.current = 'webrtc_relay';
          setActiveMediaEngine('webrtc_relay');
        }
        return;
      }

      const chosenMode: SocialLiveMode =
        session.mode === 'screen'
          ? 'screen'
          : !payload.camEnabled && session.mode === 'audio'
            ? 'audio'
            : 'camera';

      await startStageBroadcast(session, chosenMode, isHost, {
        micEnabled: payload.micEnabled,
        camEnabled: payload.camEnabled && chosenMode !== 'audio',
        audioDeviceId: payload.audioDeviceId,
        videoDeviceId: payload.videoDeviceId,
        tokenResp: data,
      });
    },
    [
      connectLiveKitSession,
      fbUser,
      handleUnlockAudio,
      isBn,
      myProfile.username,
      onRequestSignIn,
      onStatusToast,
    ]
  );

  // Waiting Room live SSE watcher so host approval admits user instantly
  useEffect(() => {
    if (!waitingRoomState || waitingRoomState.status !== 'waiting' || !fbUser) return;
    const targetSession = waitingRoomState.session;
    const targetPayload = waitingRoomState.payload;
    let disposed = false;

    const params = new URLSearchParams({
      liveId: targetSession.id,
      uid: fbUser.uid,
      name: myProfile.username || fbUser.displayName || 'Scholar',
      avatar: myProfile.avatarUrl || '',
    });
    const es = new EventSource(`/api/live/events?${params.toString()}`);

    es.addEventListener('room_state', (ev) => {
      if (disposed) return;
      try {
        const data = JSON.parse((ev as MessageEvent).data) as { approvedUids?: string[] };
        if (Array.isArray(data.approvedUids) && data.approvedUids.includes(fbUser.uid)) {
          setWaitingRoomState(null);
          void enterApprovedRoom(targetSession, targetPayload);
        }
      } catch {
        // ignore parse failure
      }
    });

    es.addEventListener('signal', (ev) => {
      if (disposed) return;
      try {
        const sig = JSON.parse((ev as MessageEvent).data) as { kind?: string; payload?: string };
        if (sig.kind === 'join_decision') {
          const p = JSON.parse(sig.payload || '{}') as { approved?: boolean };
          if (p.approved) {
            setWaitingRoomState(null);
            void enterApprovedRoom(targetSession, targetPayload);
          } else {
            setWaitingRoomState((prev) =>
              prev ? { ...prev, status: 'rejected' } : null
            );
          }
        }
      } catch {
        // ignore parse failure
      }
    });

    es.addEventListener('live_ended', () => {
      if (disposed) return;
      setWaitingRoomState(null);
      onStatusToast(isBn ? 'লাইভ সেশনটি শেষ হয়েছে।' : 'Live session has ended.');
    });

    return () => {
      disposed = true;
      es.close();
    };
  }, [waitingRoomState, fbUser, myProfile.username, myProfile.avatarUrl, enterApprovedRoom, isBn, onStatusToast]);

  const handlePreJoinConfirm = async (payload: PreJoinConfirmationPayload) => {
    const targetSession = pendingJoinSession;
    if (!targetSession) return;
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setPendingJoinSession(null);

    if (payload.inviteCode) {
      setRoomInviteCodes((prev) => ({ ...prev, [targetSession.id]: payload.inviteCode }));
    }

    const joinRes = await postLiveJoinRequest(fbUser, {
      liveId: targetSession.id,
      displayName: myProfile.username || fbUser.displayName || 'Scholar',
      avatarUrl: myProfile.avatarUrl || '',
      inviteCode: payload.inviteCode,
      kind: 'join',
    });

    if (joinRes.status === 403) {
      const errCode = joinRes.data.error || 'FORBIDDEN';
      onStatusToast(
        errCode === 'INVALID_INVITE_CODE'
          ? isBn
            ? 'ইনভাইট কোডটি সঠিক নয়!'
            : 'Invalid invite code for this private room!'
          : errCode === 'REQUEST_DECLINED'
            ? isBn
              ? 'হোস্ট আপনার জয়েন রিকোয়েস্ট বাতিল করেছেন।'
              : 'Your join request was declined by the host.'
            : isBn
              ? 'রুমে প্রবেশের অনুমতি নেই।'
              : 'Permission denied for this room.'
      );
      return;
    }

    if (joinRes.status === 429) {
      onStatusToast(
        isBn
          ? 'রুমটি পূর্ণ হয়ে গেছে। পরে আবার চেষ্টা করুন।'
          : 'This room has reached maximum participant capacity.'
      );
      return;
    }

    if (joinRes.data.status === 'waiting') {
      setWaitingRoomState({
        session: targetSession,
        payload,
        status: 'waiting',
      });
      return;
    }

    await enterApprovedRoom(targetSession, payload);
  };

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
    const effectiveVisibility: 'public' | 'private' =
      liveRoomType === 'coaching' ? liveVisibility : liveVisibility;
    const effectiveCode =
      effectiveVisibility === 'private'
        ? (liveInviteCode.trim() || generateInviteCode()).slice(0, 64)
        : '';
    const effectiveMax =
      liveRoomType === 'coaching'
        ? 2
        : Math.min(30, Math.max(2, Math.round(liveMaxParticipants || 16)));

    handleUnlockAudio();
    setStarting(true);
    setStartError(null);
    try {
      const liveId = await createSocialLive(fbUser, myProfile, {
        title: cleanTitle,
        description: liveDesc.trim(),
        topic: liveTopic,
        mode: liveMode,
        roomType: liveRoomType,
        visibility: effectiveVisibility,
        approvalRequired: liveApprovalRequired,
        hasPasscode: Boolean(effectiveCode),
        coachInfo: liveCoachInfo.trim(),
        maxParticipants: effectiveMax,
      });

      if (effectiveCode) {
        setRoomInviteCodes((prev) => ({ ...prev, [liveId]: effectiveCode }));
      }
      activeInviteCodeRef.current = effectiveCode;

      await postLiveRoomConfigure(fbUser, {
        liveId,
        roomType: liveRoomType,
        visibility: effectiveVisibility,
        approvalRequired: liveApprovalRequired,
        inviteCode: effectiveCode,
        coachInfo: liveCoachInfo.trim(),
        maxParticipants: effectiveMax,
      });

      const tokRes = await fetchLiveRoomToken(fbUser, {
        liveId,
        displayName: myProfile.username || fbUser.displayName || 'Scholar',
        inviteCode: effectiveCode,
        role: 'publisher',
      });

      if (tokRes.status === 200 && tokRes.data.roomConfig) {
        setRoomServerConfig(tokRes.data.roomConfig);
      }

      authorizedLiveIdRef.current = liveId;
      setGoLiveOpen(false);
      setLiveTitle('');
      setLiveDesc('');
      setLiveInviteCode('');
      setLiveCoachInfo('');
      setJustPostedToFeed(false);
      setRecordingState('idle');
      setRecordingError(null);
      endingHandledRef.current = null;
      setRightPanelTab(liveRoomType === 'group' ? 'manage' : 'chat');
      setActiveLiveId(liveId);

      onStatusToast(
        isBn
          ? 'আপনার লাইভ রুম চালু হয়েছে! ইনভাইট লিংক শেয়ার করে অন্যদের আমন্ত্রণ জানান।'
          : 'Your Live Room is active! Share your invite link to bring participants in.'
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
        roomType: liveRoomType,
        visibility: effectiveVisibility,
        approvalRequired: liveApprovalRequired,
        hasPasscode: Boolean(effectiveCode),
        coachInfo: liveCoachInfo.trim(),
        maxParticipants: effectiveMax,
        status: 'live',
        reactionsCount: 0,
        peakViewers: 1,
        moderationStatus: 'active',
        startedAt: Date.now(),
        endedAt: 0,
        updatedAt: Date.now(),
      };
      void startStageBroadcast(syntheticSession, liveMode, true, {
        tokenResp: tokRes.status === 200 ? tokRes.data : null,
      });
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

  const handleHostModerate = async (
    action:
      | 'approve'
      | 'reject'
      | 'mute_one'
      | 'unmute_one'
      | 'mute_all'
      | 'unmute_all'
      | 'cam_off'
      | 'cam_allow'
      | 'kick'
      | 'end_guest_turn'
      | 'spotlight'
      | 'end_room',
    targetUid?: string
  ) => {
    if (!activeLive || !fbUser) return;
    if (action === 'end_room') {
      await handleEndLive(activeLive);
      return;
    }

    const res = await postLiveModerateAction(fbUser, {
      liveId: activeLive.id,
      action,
      targetUid,
    });

    if (res.status === 200 && res.data.ok) {
      if (Array.isArray(res.data.waitingRequests)) setWaitingRequests(res.data.waitingRequests);
      if (Array.isArray(res.data.forcedMutedUids)) setForcedMutedUids(res.data.forcedMutedUids);
      if (Array.isArray(res.data.forcedCamOffUids)) setForcedCamOffUids(res.data.forcedCamOffUids);
      if (res.data.spotlightUid !== undefined) setSpotlightUid(res.data.spotlightUid);
      if (action === 'mute_all') setGuestsMutedByHost(true);
      if (action === 'unmute_all') setGuestsMutedByHost(false);
    }

    // Mirror control over P2P mesh fallback manager if needed
    if (action === 'mute_all') {
      rtcManagerRef.current?.sendMuteControl(true, undefined, activeLive.hostUid);
      onStatusToast(isBn ? 'সকল অতিথিকে মিউট করা হয়েছে।' : 'All guests muted.');
    } else if (action === 'unmute_all') {
      rtcManagerRef.current?.sendMuteControl(false, undefined, activeLive.hostUid);
      onStatusToast(isBn ? 'সকল অতিথিকে আনমিউটের অনুমতি দেওয়া হয়েছে।' : 'Guests allowed to unmute.');
    } else if (action === 'mute_one' && targetUid) {
      rtcManagerRef.current?.sendMuteControl(true, targetUid, activeLive.hostUid);
      onStatusToast(isBn ? 'অতিথিকে মিউট করা হয়েছে।' : 'Participant muted.');
    } else if (action === 'unmute_one' && targetUid) {
      rtcManagerRef.current?.sendMuteControl(false, targetUid, activeLive.hostUid);
      onStatusToast(isBn ? 'আনমিউটের অনুমতি দেওয়া হয়েছে।' : 'Participant allowed to unmute.');
    } else if (action === 'cam_off' && targetUid) {
      onStatusToast(isBn ? 'অতিথির ক্যামেরা বন্ধ করা হয়েছে।' : 'Participant camera disabled.');
    } else if (action === 'cam_allow' && targetUid) {
      onStatusToast(isBn ? 'ক্যামেরা চালুর অনুমতি দেওয়া হয়েছে।' : 'Participant camera allowed.');
    } else if (action === 'approve') {
      onStatusToast(isBn ? 'অংশগ্রহণকারী অনুমোদিত হয়েছে।' : 'Join request approved.');
    } else if (action === 'reject') {
      onStatusToast(isBn ? 'অনুরোধ বাতিল করা হয়েছে।' : 'Join request declined.');
    } else if (action === 'kick' && targetUid) {
      rtcManagerRef.current?.sendKick(targetUid);
      void postLiveLeaveRelay(activeLive.id, targetUid, true);
      onStatusToast(isBn ? 'রুম থেকে সরানো হয়েছে।' : 'Participant removed.');
    } else if (action === 'end_guest_turn') {
      onStatusToast(isBn ? 'গেস্ট স্পিকার সেশন শেষ করে সোলো মোডে ফেরানো হয়েছে।' : 'Returned room to solo broadcast.');
    }
  };

  const handleRequestToJoinSpeaker = async () => {
    if (!activeLive) return;
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setSpeakerRequestStatus('pending');
    const res = await postLiveJoinRequest(fbUser, {
      liveId: activeLive.id,
      displayName: myProfile.username || fbUser.displayName || 'Scholar',
      avatarUrl: myProfile.avatarUrl || '',
      inviteCode: activeInviteCodeRef.current,
      kind: 'speaker_request',
    });

    if (res.status === 200 && res.data.status === 'approved') {
      setSpeakerRequestStatus('idle');
      await startStageBroadcast(activeLive, 'camera', false, {
        audioDeviceId: preferredDevicesRef.current.audioDeviceId,
        videoDeviceId: preferredDevicesRef.current.videoDeviceId,
      });
    } else if (res.status === 403) {
      setSpeakerRequestStatus('declined');
      onStatusToast(isBn ? 'এই অনুরোধটি অনুমোদিত হয়নি।' : 'Request could not be sent.');
    } else {
      onStatusToast(
        isBn
          ? 'হোস্টের কাছে ক্যামেরায় যুক্ত হওয়ার অনুরোধ পাঠানো হয়েছে!'
          : 'Join request sent to the Host!'
      );
    }
  };

  const handleJoinByCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinLookupInput.trim();
    if (!raw) return;

    let parsedId = raw;
    let parsedCode = joinCodeInput.trim();
    if (raw.includes('http://') || raw.includes('https://') || raw.includes('live=')) {
      try {
        const u = new URL(raw.startsWith('http') ? raw : `https://zihnora.app/${raw.replace(/^\?/, '?')}`);
        const lParam = u.searchParams.get('live');
        const cParam = u.searchParams.get('code');
        if (lParam) parsedId = lParam.trim();
        if (cParam && !parsedCode) parsedCode = cParam.trim();
      } catch {
        // Fallback: use trimmed string as room ID
      }
    }

    const match = lives.find((l) => l.id === parsedId);
    if (match) {
      requestSessionJoinEntry(match, parsedCode);
      setJoinLookupInput('');
      setJoinCodeInput('');
      return;
    }

    // Allow joining private/unlisted room by ID + code even before Firestore listing catches up
    if (/^[a-zA-Z0-9_-]{4,128}$/.test(parsedId)) {
      const syntheticPrivate: SocialLiveSession = {
        id: parsedId,
        hostUid: '',
        hostName: 'Host',
        hostAvatar: '',
        title: parsedId,
        description: '',
        topic: 'Live Room',
        mode: 'camera',
        roomType: 'group',
        visibility: parsedCode ? 'private' : 'public',
        hasPasscode: Boolean(parsedCode),
        status: 'live',
        reactionsCount: 0,
        peakViewers: 1,
        moderationStatus: 'active',
        startedAt: Date.now(),
        endedAt: 0,
        updatedAt: Date.now(),
      };
      requestSessionJoinEntry(syntheticPrivate, parsedCode);
      setJoinLookupInput('');
      setJoinCodeInput('');
    } else {
      onStatusToast(isBn ? 'সঠিক রুম আইডি বা ইনভাইট লিংক দিন।' : 'Enter a valid Room ID or Invite Link.');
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
    void pushPresenceNow(activeLive.id, { micEnabled: next }, true);
  };

  const handleMuteAllGuests = () => {
    void handleHostModerate(guestsMutedByHost ? 'unmute_all' : 'mute_all');
  };

  const handleToggleGuestMute = (targetUid: string, currentlyMicOn: boolean) => {
    void handleHostModerate(currentlyMicOn ? 'mute_one' : 'unmute_one', targetUid);
  };

  const handleToggleGuestCam = (targetUid: string, currentlyCamOn: boolean) => {
    void handleHostModerate(currentlyCamOn ? 'cam_off' : 'cam_allow', targetUid);
  };

  const toggleCam = () => {
    if (!streamRef.current || !activeLive) return;
    const isHostOrAdmin = fbUser?.uid === activeLive.hostUid || isAdmin;
    const next = !camEnabled;
    if (next && hostCamBlockedMeRef.current && !isHostOrAdmin) {
      onStatusToast(
        isBn ? 'হোস্ট আপাতত আপনার ক্যামেরা বন্ধ রেখেছেন।' : 'Host currently disabled your camera.'
      );
      return;
    }
    streamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    camEnabledRef.current = next;
    setCamEnabled(next);
    void pushPresenceNow(activeLive.id, { camEnabled: next }, true);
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

      if (activeMediaEngineRef.current === 'livekit' && liveKitAdapterRef.current) {
        await liveKitAdapterRef.current.syncLocalStreamTracks(combined);
      } else if (rtcManagerRef.current) {
        await rtcManagerRef.current.replaceLocalTrack('video', newVideoTrack);
      }
      void pushPresenceNow(activeLive.id, { camEnabled: camEnabledRef.current });
    } catch (err) {
      onStatusToast(describeMediaError(err, isBn));
    } finally {
      setFlippingCam(false);
    }
  };

  const handleKickParticipant = (targetUid: string) => {
    if (!activeLive) return;
    const rType = roomServerConfig?.roomType || activeLive.roomType || 'group';
    void handleHostModerate(rType === 'solo_qa' ? 'end_guest_turn' : 'kick', targetUid);
  };

  const handleReconnect = () => {
    handleUnlockAudio();
    if (activeMediaEngineRef.current === 'livekit' && activeLive && fbUser) {
      void fetchLiveRoomToken(fbUser, {
        liveId: activeLive.id,
        displayName: myProfile.username || fbUser.displayName || 'Scholar',
        inviteCode: activeInviteCodeRef.current,
        role: onStage ? 'publisher' : 'viewer',
      }).then(({ status, data }) => {
        if (status === 200 && data.engine === 'livekit' && data.url && data.token) {
          void connectLiveKitSession({
            url: data.url,
            token: data.token,
            localStream: onStage ? localStreamState : null,
            canPublish: onStage,
          });
        }
      });
      onStatusToast(isBn ? 'লাইভকিট সংযোগ রিলোড হচ্ছে...' : 'Reconnecting SFU live stream...');
      return;
    }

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
    const effectiveRoomType: SocialLiveRoomType =
      roomServerConfig?.roomType || activeLive.roomType || 'group';
    const effectiveVisibility = roomServerConfig?.visibility || activeLive.visibility || 'public';
    const activeRoomCode = roomInviteCodes[activeLive.id] || activeInviteCodeRef.current || '';

    // Merge SSE presence participants + local user + any remote LiveKit participants so every user ALWAYS renders a tile!
    const stageMap = new Map<string, SocialLiveStageParticipant>();
    for (const p of activeStageParticipants) {
      stageMap.set(p.uid, p);
    }
    if (onStage && fbUser && !stageMap.has(fbUser.uid)) {
      stageMap.set(fbUser.uid, {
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
    if (activeMediaEngine === 'livekit') {
      liveKitTiles.forEach((tile, uid) => {
        if (!stageMap.has(uid) && tile.uid !== fbUser?.uid) {
          stageMap.set(uid, {
            uid,
            displayName: tile.displayName,
            avatarUrl: '',
            mode: tile.isScreenShare ? 'screen' : 'camera',
            micEnabled: tile.micEnabled,
            camEnabled: tile.camEnabled,
            sessionEpoch: 1,
            joinedAt: Date.now(),
            lastHeartbeatAt: Date.now(),
          });
        }
      });
    }

    const stageList = Array.from(stageMap.values()).sort((a, b) => {
      if (a.uid === activeLive.hostUid) return -1;
      if (b.uid === activeLive.hostUid) return 1;
      return a.joinedAt - b.joinedAt;
    });

    const guestParticipants = stageList.filter((p) => p.uid !== activeLive.hostUid);
    const hostParticipant = stageList.find((p) => p.uid === activeLive.hostUid) || null;
    const pinnedParticipant = spotlightUid
      ? stageList.find((p) => p.uid === spotlightUid) || null
      : null;

    const gridColsClass =
      stageList.length <= 1
        ? 'grid-cols-1'
        : stageList.length <= 4
          ? 'grid-cols-1 sm:grid-cols-2'
          : stageList.length <= 9
            ? 'grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4';

    const renderParticipantTile = (
      participant: SocialLiveStageParticipant,
      compact = false,
      keyPrefix = 'grid'
    ) => {
      const isMe = Boolean(fbUser && participant.uid === fbUser.uid);
      const lkTile = !isMe && activeMediaEngine === 'livekit' ? liveKitTiles.get(participant.uid) : undefined;
      const stream = isMe
        ? localStreamState
        : activeMediaEngine === 'livekit'
          ? lkTile?.stream || null
          : remoteStreams[participant.uid] || null;
      const isHostTile = participant.uid === activeLive.hostUid;
      const canKick = Boolean(canManage && !isMe && !isHostTile);
      const canMuteGuest = Boolean(canManage && !isMe && !isHostTile);
      const canControlCam = Boolean(canManage && !isMe && !isHostTile);
      const tileQuality: LiveQualityLevel | undefined = isMe
        ? activeMediaEngine === 'livekit'
          ? localQuality
          : undefined
        : lkTile?.quality;
      const connState: LivePeerConnState | undefined =
        !isMe && activeMediaEngine === 'livekit'
          ? lkTile?.stream
            ? 'connected'
            : 'connecting'
          : peerStates[participant.uid];

      return (
        <StageVideoTile
          key={`${keyPrefix}-${participant.uid}-${participant.sessionEpoch}`}
          participant={participant}
          isHostTile={isHostTile}
          isMe={isMe}
          stream={stream}
          relayVideoUrl={isMe || activeMediaEngine === 'livekit' ? null : relayVideoUrls[participant.uid] || null}
          connState={connState}
          quality={tileQuality}
          audioMuted={viewerAudioMuted}
          unmuteTick={unmuteTick}
          mirrorLocal={isMe && stageMode === 'camera' && facingMode === 'user'}
          isPinned={spotlightUid === participant.uid}
          canKick={canKick}
          canMuteGuest={canMuteGuest}
          canControlCamera={canControlCam}
          canSpotlight={canManage}
          compact={compact}
          isBn={isBn}
          onAudioBlocked={() => setAudioAutoplayBlocked(true)}
          onAudioPlaying={() => setAudioAutoplayBlocked(false)}
          onKick={handleKickParticipant}
          onToggleGuestMute={handleToggleGuestMute}
          onToggleGuestCam={handleToggleGuestCam}
          onSelectSpotlight={(uid) => {
            if (canManage) {
              void handleHostModerate('spotlight', spotlightUid === uid ? '' : uid);
            } else {
              setSpotlightUid((prev) => (prev === uid ? null : uid));
            }
          }}
        />
      );
    };

    const activeSpotlightSolo =
      pinnedParticipant || hostParticipant || stageList[0] || null;
    const soloSideParticipants = activeSpotlightSolo
      ? stageList.filter((p) => p.uid !== activeSpotlightSolo.uid)
      : [];

    const roomModeBadgeLabel =
      effectiveRoomType === 'coaching'
        ? isBn
          ? '১-অন-১ কোচিং'
          : '1-on-1 Coaching'
        : effectiveRoomType === 'solo_qa'
          ? isBn
            ? 'সোলো লাইভ + প্রশ্নোত্তর'
            : 'Solo + Q&A'
          : isBn
            ? 'মাল্টি-ইউজার গ্রুপ রুম'
            : 'Group Live Room';

    return (
      <div
        className="space-y-3 pt-1 overflow-x-hidden"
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
            className="fm-btn-secondary h-9 px-3.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            ← {isBn ? 'সব লাইভ রুম' : 'All Rooms'}
          </button>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {isLiveNow && (
              <button
                type="button"
                onClick={async () => {
                  const link = buildLiveInviteUrl(activeLive.id, activeRoomCode);
                  try {
                    await navigator.clipboard.writeText(link);
                    setCopiedInviteTop(true);
                    setTimeout(() => setCopiedInviteTop(false), 2000);
                    onStatusToast(isBn ? 'ইনভাইট লিংক কপি হয়েছে!' : 'Room invite link copied!');
                  } catch {
                    onStatusToast(link);
                  }
                }}
                className="fm-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedInviteTop ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{isBn ? 'ইনভাইট লিংক' : 'Copy Invite'}</span>
              </button>
            )}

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
                <span>
                  {effectiveRoomType === 'coaching'
                    ? isBn
                      ? 'কল শেষ করুন'
                      : 'End Call & Save'
                    : isBn
                      ? 'লাইভ শেষ ও ফিডে পোস্ট'
                      : 'End Live & Post to Feed'}
                </span>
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

        {/* One-to-One Coaching Session Banner */}
        {effectiveRoomType === 'coaching' && (
          <div
            className="p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
                  <span>{activeLive.hostName}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
                    {isBn ? 'কোচ' : 'COACH'}
                  </span>
                </div>
                <p className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                  {roomServerConfig?.coachInfo || activeLive.coachInfo || activeLive.topic}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-semibold">
                {stageList.length}/2 {isBn ? 'যুক্ত' : 'connected'}
              </span>
            </div>
          </div>
        )}

        {/* Host Join Request Alert Notification Bar */}
        {canManage && isLiveNow && waitingRequests.length > 0 && (
          <div className="p-3 rounded-2xl border border-amber-500/45 bg-amber-500/15 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-200 inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              {isBn
                ? `${waitingRequests.length} জন যুক্ত হওয়ার অপেক্ষায় আছেন (${waitingRequests[0]?.displayName})`
                : `${waitingRequests.length} participant waiting to join (${waitingRequests[0]?.displayName})`}
            </span>
            <div className="flex items-center gap-2">
              {waitingRequests.length === 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleHostModerate('approve', waitingRequests[0].uid)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    {isBn ? 'অনুমোদন' : 'Allow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleHostModerate('reject', waitingRequests[0].uid)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Decline'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setRightPanelTab('manage')}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer"
              >
                {isBn ? 'প্যানেল খুলুন' : 'Manage'}
              </button>
            </div>
          </div>
        )}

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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
          {/* Broadcast Stage — 3 Clean Non-Overlapping Bands */}
          <div className="lg:col-span-8 space-y-2.5 min-w-0">
            <div className="rounded-2xl overflow-hidden bg-[#0a0e17] border border-white/10 shadow-xl flex flex-col">
              {/* BAND 1: Dedicated Status Header (Outside Video — Zero Overlap) */}
              <div className="px-3 py-2.5 bg-[#0f1522] border-b border-white/10 flex items-center justify-between gap-2 flex-wrap text-white">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10.5px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 shrink-0 ${
                      isLiveNow ? 'bg-red-600' : 'bg-slate-700'
                    }`}
                  >
                    <Radio className={`w-3 h-3 ${isLiveNow ? 'animate-pulse' : ''}`} />
                    {isLiveNow ? 'LIVE' : isBn ? 'শেষ' : 'ENDED'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/8 border border-white/10 text-[10.5px] font-semibold inline-flex items-center gap-1 tabular-nums">
                    <Eye className="w-3 h-3 text-slate-300" />
                    {activeViewers.length}
                  </span>
                  {stageList.length > 0 && (
                    <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[10.5px] font-semibold inline-flex items-center gap-1 tabular-nums">
                      <Users className="w-3 h-3" />
                      {stageList.length}
                    </span>
                  )}
                  {isLiveNow && isHost && recordingState === 'recording' && (
                    <span
                      className="px-2 py-0.5 rounded-md bg-red-950/90 border border-red-400/40 text-[10px] font-bold text-red-200 inline-flex items-center gap-1 tabular-nums"
                      title={
                        isBn
                          ? 'আল্ট্রা সেভার মোডে (~০.৮ MB/মিনিট) সব বক্তার ভিডিও ও অডিও রেকর্ড হচ্ছে'
                          : 'Recording all speakers in ultra-saver mode (~0.8 MB/min, 480x270 @ 8fps, VP9/mono Opus)'
                      }
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                      REC{stageList.length > 1 ? ` · ${stageList.length}` : ''}
                      {recordingBytes > 0 ? ` · ${formatBytesCompact(recordingBytes)}` : ' · Ultra'}
                    </span>
                  )}
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-medium text-slate-300">
                    {roomModeBadgeLabel}
                  </span>
                  {effectiveVisibility === 'private' && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/35 text-amber-200 text-[10px] font-bold inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {isBn ? 'প্রাইভেট' : 'Private'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`hidden sm:inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold items-center gap-1 ${
                      activeMediaEngine === 'livekit'
                        ? liveKitConnState === ConnectionState.Connected
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                          : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                        : 'bg-sky-500/15 border-sky-400/30 text-sky-200'
                    }`}
                  >
                    <Wifi className="w-3 h-3" />
                    <span>
                      {activeMediaEngine === 'livekit'
                        ? 'SFU'
                        : relayActive
                          ? 'Relay'
                          : 'WebRTC'}
                    </span>
                  </span>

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
                      className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {viewerAudioMuted ? (
                        <VolumeX className="w-3 h-3 text-red-400" />
                      ) : (
                        <Volume2 className="w-3 h-3 text-emerald-400" />
                      )}
                      <span>{viewerAudioMuted ? (isBn ? 'মিউট' : 'Muted') : isBn ? 'সাউন্ড' : 'Sound'}</span>
                    </button>
                  )}

                  <span className="px-2 py-0.5 rounded-md bg-white/8 border border-white/10 text-[10.5px] font-semibold inline-flex items-center gap-1 tabular-nums">
                    <Heart className="w-3 h-3 text-pink-400" />
                    {activeLive.reactionsCount}
                  </span>
                </div>
              </div>

              {/* BAND 2: Pure Video Stage Grid (Zero Overlaid Buttons Blocking Faces) */}
              <div className="relative bg-[#080b12] p-2.5 sm:p-3 min-h-[260px] sm:min-h-[370px] flex flex-col justify-center gap-2.5">
                {!isLiveNow && activeLive.recordingUrl ? (
                  <div className="w-full rounded-2xl overflow-hidden bg-black">
                    <SocialMediaVideo
                      src={activeLive.recordingUrl}
                      thumbSrc={activeLive.recordingThumbUrl}
                      className="w-full max-h-[380px] object-contain mx-auto"
                      controls
                    />
                  </div>
                ) : isLiveNow && stageList.length > 0 ? (
                  effectiveRoomType === 'group' ? (
                    pinnedParticipant ? (
                      <div className="space-y-2 w-full">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-bold text-indigo-300 inline-flex items-center gap-1">
                            <Pin className="w-3 h-3" />
                            <span>
                              {isBn ? 'পিন করা হয়েছে:' : 'Spotlight:'} {pinnedParticipant.displayName}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (canManage) {
                                void handleHostModerate('spotlight', '');
                              } else {
                                setSpotlightUid(null);
                              }
                            }}
                            className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                          >
                            {isBn ? 'সমান গ্রিড দেখুন' : 'Reset Grid'}
                          </button>
                        </div>
                        <div className="w-full">{renderParticipantTile(pinnedParticipant, false, 'pin')}</div>
                        {stageList.filter((p) => p.uid !== pinnedParticipant.uid).length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {stageList
                              .filter((p) => p.uid !== pinnedParticipant.uid)
                              .map((p) => renderParticipantTile(p, false, 'rest'))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={`grid ${gridColsClass} gap-2.5 w-full`}>
                        {stageList.map((participant) => renderParticipantTile(participant, false, 'grid'))}
                      </div>
                    )
                  ) : effectiveRoomType === 'coaching' ? (
                    <div
                      className={`grid ${
                        stageList.length >= 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
                      } gap-3 w-full`}
                    >
                      {stageList.map((participant) => renderParticipantTile(participant, false, 'coach'))}
                    </div>
                  ) : (
                    // Mode C: Solo Live Stream + Live Q&A (Host Spotlight + Optional Approved Guest Rail)
                    activeSpotlightSolo && (
                      <div className="flex flex-col sm:flex-row gap-2 w-full items-stretch">
                        <div className="flex-1 min-w-0 flex">
                          {renderParticipantTile(activeSpotlightSolo, false, 'solo')}
                        </div>
                        {soloSideParticipants.length > 0 && (
                          <div className="flex flex-row sm:flex-col gap-2 overflow-x-auto sm:overflow-x-hidden sm:overflow-y-auto sm:w-[140px] md:w-[155px] sm:max-h-[380px] shrink-0 pb-1 sm:pb-0 sm:pr-0.5">
                            {soloSideParticipants.map((p) => renderParticipantTile(p, true, 'qaguest'))}
                          </div>
                        )}
                      </div>
                    )
                  )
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
                            ? 'হোস্ট বা অংশগ্রহণকারীর ক্যামেরা/মাইক চালু হওয়ার অপেক্ষা করা হচ্ছে।'
                            : 'Waiting for Host stream to connect...'}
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
                {/* Floating Reaction Bursts inside stage corner */}
                {floatingBursts.length > 0 && (
                  <div className="absolute right-3 bottom-3 z-20 flex flex-col items-center gap-1 pointer-events-none">
                    {floatingBursts.map((b) => (
                      <span key={b.id} className="text-2xl animate-bounce drop-shadow-lg">
                        {b.emoji}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* BAND 3: Dedicated Control Dock (Outside Video — Clean Spacing, Zero Overlap) */}
              <div className="px-3.5 py-3 bg-[#0f1522] border-t border-white/10 text-white space-y-2.5">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <div className="text-sm sm:text-base font-extrabold leading-snug truncate">
                      {activeLive.title}
                    </div>
                    {activeLive.description && (
                      <p className="text-xs text-slate-300 line-clamp-2 mt-0.5">
                        {activeLive.description}
                      </p>
                    )}
                  </div>
                  {isLiveNow && (
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[10px] text-slate-400 hidden sm:inline">
                        {activeLive.hostName}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2.5 flex-wrap pt-0.5">
                  {isLiveNow && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {onStage ? (
                        <>
                          <button
                            type="button"
                            onClick={toggleMic}
                            className={`p-2.5 rounded-full cursor-pointer ${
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
                              className={`p-2.5 rounded-full cursor-pointer ${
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
                              className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer disabled:opacity-50"
                              title={isBn ? 'ক্যামেরা বদল করুন' : 'Flip camera'}
                            >
                              <SwitchCamera className="w-4 h-4" />
                            </button>
                          )}
                          {!isHost && (
                            <button
                              type="button"
                              onClick={() => {
                                if (effectiveRoomType === 'solo_qa') {
                                  void stopLocalMedia(activeLive.id, false);
                                } else {
                                  void stopLocalMedia(activeLive.id, true);
                                  setActiveLiveId(null);
                                }
                              }}
                              className="px-3 py-1.5 rounded-full bg-red-600/90 hover:bg-red-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <PhoneOff className="w-3.5 h-3.5" />
                              <span>
                                {effectiveRoomType === 'coaching'
                                  ? isBn
                                    ? 'কল শেষ করুন'
                                    : 'End Call'
                                  : effectiveRoomType === 'solo_qa'
                                    ? isBn
                                      ? 'সোলোতে ফিরে যান'
                                      : 'Leave Stage'
                                    : isBn
                                      ? 'রুম ছাড়ুন'
                                      : 'Leave Room'}
                              </span>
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
                      ) : effectiveRoomType === 'solo_qa' && !isHost ? (
                        <button
                          type="button"
                          disabled={speakerRequestStatus === 'pending' || joiningStage}
                          onClick={() => void handleRequestToJoinSpeaker()}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-65 ${
                            speakerRequestStatus === 'pending'
                              ? 'bg-amber-600 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>
                            {speakerRequestStatus === 'pending'
                              ? isBn
                                ? 'হোস্ট অনুমোদনের অপেক্ষায়...'
                                : 'Waiting for Host Approval...'
                              : isBn
                                ? 'যুক্ত হতে অনুরোধ করুন (Request to Join)'
                                : 'Request to Join'}
                          </span>
                        </button>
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
          </div>

          {/* Right Panel: Live Chat + Participants & Host Controls Sidebar */}
          <div
            className="lg:col-span-4 fm-card flex flex-col h-[500px] overflow-hidden"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
          >
            <div className="px-2.5 py-2 border-b grid grid-cols-2 gap-1.5" style={{ borderColor: 'var(--fm-line)' }}>
              <button
                type="button"
                onClick={() => setRightPanelTab('chat')}
                className={`h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  rightPanelTab === 'chat'
                    ? 'bg-indigo-600 text-white'
                    : 'hover:bg-white/5 opacity-80'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{isBn ? 'লাইভ চ্যাট' : 'Live Chat'}</span>
              </button>
              <button
                type="button"
                onClick={() => setRightPanelTab('manage')}
                className={`relative h-9 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  rightPanelTab === 'manage'
                    ? 'bg-indigo-600 text-white'
                    : 'hover:bg-white/5 opacity-80'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {canManage
                    ? isBn
                      ? 'পরিচালনা'
                      : 'Host & People'
                    : isBn
                      ? 'অংশগ্রহণকারী'
                      : 'People'}{' '}
                  ({stageList.length})
                </span>
                {waitingRequests.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-black text-[10px] font-extrabold">
                    {waitingRequests.length}
                  </span>
                )}
              </button>
            </div>

            {rightPanelTab === 'manage' ? (
              <HostManagementSidebar
                language={language}
                liveId={activeLive.id}
                hostUid={activeLive.hostUid}
                myUid={fbUser?.uid || null}
                roomType={effectiveRoomType}
                visibility={effectiveVisibility}
                inviteCode={activeRoomCode}
                canManage={canManage}
                isLiveNow={isLiveNow}
                stageParticipants={stageList}
                viewers={activeViewers}
                waitingRequests={waitingRequests}
                forcedMutedUids={forcedMutedUids}
                forcedCamOffUids={forcedCamOffUids}
                guestsMutedByHost={guestsMutedByHost}
                spotlightUid={spotlightUid}
                endingBusy={Boolean(endingStatus)}
                onModerate={(act, uid) => void handleHostModerate(act, uid)}
                onStatusToast={onStatusToast}
              />
            ) : (
              <>
                <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  {messages.length === 0 ? (
                    <p className="text-xs text-center py-8" style={{ color: 'var(--fm-muted)' }}>
                      {effectiveRoomType === 'solo_qa'
                        ? isBn
                          ? 'এখানে প্রশ্ন লিখুন বা "Request to Join" দিয়ে সরাসরি কথা বলুন!'
                          : 'Ask a Q&A question here or tap Request to Join!'
                        : isBn
                          ? 'লাইভ চ্যাটে প্রথম বার্তা লিখুন!'
                          : 'Say salaam or ask a question in live chat!'}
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
                          ? effectiveRoomType === 'solo_qa'
                            ? isBn
                              ? 'প্রশ্ন বা মতামত লিখুন...'
                              : 'Ask a question or comment...'
                            : isBn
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
              </>
            )}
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
            {liveKitServerConfigured
              ? isBn
                ? 'LiveKit SFU রিয়েল-টাইম ইঞ্জিন সচল — ১-অন-১ কোচিং, মাল্টি-ইউজার গ্রুপ রুম ও সোলো + প্রশ্নোত্তর লাইভ করুন।'
                : 'LiveKit SFU ready — start 1-on-1 Coaching, Multi-User Group Rooms, or Solo Live + Q&A.'
              : isBn
                ? 'রিয়েল-টাইম ভিডিও রুম — ১-অন-১ কোচিং, মাল্টি-ইউজার গ্রুপ রুম ও সোলো + প্রশ্নোত্তর লাইভ করুন।'
                : 'Start 1-on-1 Coaching, Multi-User Group Rooms (10+ video tiles), or Solo Live + Q&A.'}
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
          <span>{isBn ? 'নতুন লাইভ রুম খুলুন' : 'Create Live Room'}</span>
        </button>
      </div>

      {/* Join by Room ID / Invitation Link Bar */}
      <form
        onSubmit={handleJoinByCodeSubmit}
        className="fm-card p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex items-center gap-2 text-xs font-bold shrink-0" style={{ color: 'var(--fm-text)' }}>
          <Link2 className="w-4 h-4 text-sky-400" />
          <span>{isBn ? 'রুম আইডি দিয়ে জয়েন:' : 'Join Room:'}</span>
        </div>
        <input
          type="text"
          value={joinLookupInput}
          onChange={(e) => setJoinLookupInput(e.target.value)}
          placeholder={isBn ? 'রুম আইডি বা ইনভাইট লিংক পেস্ট করুন...' : 'Paste Room ID or Invite Link...'}
          className="fm-input flex-1 px-3 py-2 text-xs rounded-xl"
        />
        <input
          type="text"
          value={joinCodeInput}
          onChange={(e) => setJoinCodeInput(e.target.value)}
          placeholder={isBn ? 'কোড (প্রাইভেট হলে)' : 'Passcode (if private)'}
          className="fm-input sm:w-40 px-3 py-2 text-xs rounded-xl"
        />
        <button
          type="submit"
          className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer shrink-0"
        >
          {isBn ? 'প্রবেশ করুন' : 'Join Live Room'}
        </button>
      </form>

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
              {isBn ? 'আপনি চাইলে এখনই একটি নতুন লাইভ সেশন শুরু করতে পারেন।' : 'Create the first Coaching, Group, or Solo + Q&A live room!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveNowSessions.map((live) => {
              const rType = live.roomType || 'group';
              const canEndLive = isAdmin || Boolean(fbUser?.uid && live.hostUid === fbUser.uid);
              return (
                <div
                  key={live.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => requestSessionJoinEntry(live)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      requestSessionJoinEntry(live);
                    }
                  }}
                  className="fm-card p-4 text-left space-y-3 cursor-pointer hover:border-red-500/60 transition-colors"
                  style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                        <Radio className="w-3 h-3 animate-pulse" />
                        LIVE
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 text-[10px] font-bold">
                        {rType === 'coaching'
                          ? isBn
                            ? '১-অন-১ কোচিং'
                            : '1-on-1 Coaching'
                          : rType === 'solo_qa'
                            ? isBn
                              ? 'সোলো + প্রশ্নোত্তর'
                              : 'Solo + Q&A'
                            : isBn
                              ? 'গ্রুপ রুম'
                              : 'Group Room'}
                      </span>
                      {live.visibility === 'private' && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          {isBn ? 'প্রাইভেট' : 'Private'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold" style={{ color: 'var(--fm-muted)' }}>
                        {live.topic}
                      </span>
                      {canEndLive && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void endSocialLive(live.id)
                              .then(() => onStatusToast(isBn ? 'লাইভ সেশন শেষ করা হয়েছে।' : 'Live session ended.'))
                              .catch(() => onStatusToast(isBn ? 'লাইভ শেষ করা যায়নি।' : 'Could not end live session.'));
                          }}
                          className="px-2 py-0.5 rounded-md bg-red-500/15 hover:bg-red-500/30 text-red-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          title={isBn ? 'লাইভ শেষ করুন' : 'End live session'}
                        >
                          <Square className="w-2.5 h-2.5 fill-current" />
                          {isBn ? 'শেষ করুন' : 'End'}
                        </button>
                      )}
                    </div>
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
                      <span>{isBn ? 'দেখুন ও যোগ দিন →' : 'Join Room →'}</span>
                      <span className="inline-flex items-center gap-1" style={{ color: 'var(--fm-muted)' }}>
                        <Heart className="w-3.5 h-3.5 text-pink-400" />
                        {live.reactionsCount}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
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
                  onClick={() => requestSessionJoinEntry(live)}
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

      {/* Pre-Join Camera & Microphone Check Modal */}
      {pendingJoinSession && (
        <LivePreJoinModal
          language={language}
          session={pendingJoinSession}
          initialInviteCode={pendingInviteCode}
          isHost={Boolean(fbUser && pendingJoinSession.hostUid === fbUser.uid)}
          displayName={myProfile.username || fbUser?.displayName || 'Scholar'}
          avatarUrl={myProfile.avatarUrl || ''}
          onCancel={() => {
            setPendingJoinSession(null);
            setPendingInviteCode('');
          }}
          onConfirmJoin={(payload) => void handlePreJoinConfirm(payload)}
        />
      )}

      {/* Waiting Room Overlay Modal */}
      {waitingRoomState &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[215] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div
              className="fm-card w-full max-w-md p-6 text-center space-y-4"
              style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
            >
              {waitingRoomState.status === 'waiting' ? (
                <>
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                    <Loader2 className="w-7 h-7 animate-spin" />
                  </div>
                  <h3 className="text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'ওয়েটিং রুম — হোস্ট অনুমোদনের অপেক্ষা' : 'Waiting Room — Pending Host Approval'}
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? `হোস্ট (${waitingRoomState.session.hostName}) আপনার অনুরোধ অনুমোদন করলেই স্বয়ংক্রিয়ভাবে রুমে প্রবেশ করবেন।`
                      : `Please wait while ${waitingRoomState.session.hostName} admits you to "${waitingRoomState.session.title}".`}
                  </p>
                </>
              ) : (
                <>
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/20 text-rose-300 flex items-center justify-center">
                    <X className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'অনুরোধ গৃহীত হয়নি' : 'Request Declined'}
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'হোস্ট আপাতত এই সেশনে আপনার প্রবেশ অনুমোদন করেননি।'
                      : 'The host declined entry to this live room.'}
                  </p>
                </>
              )}
              <button
                type="button"
                onClick={() => setWaitingRoomState(null)}
                className="fm-btn-secondary w-full py-2.5 text-xs font-bold cursor-pointer"
              >
                {isBn ? 'ফিরে যান' : 'Leave Waiting Room'}
              </button>
            </div>
          </div>,
          document.body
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
              className="fm-card w-full max-w-lg p-5 space-y-3.5 max-h-[92vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
                  <Radio className="w-4 h-4 text-red-500" />
                  <span>{isBn ? 'লাইভ রুম তৈরি করুন' : 'Create Live Room'}</span>
                </h3>
                <button type="button" onClick={() => setGoLiveOpen(false)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Three Live Room Modes */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                  {isBn ? 'লাইভ রুম মোড নির্বাচন করুন' : 'Select Live Mode'}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'group', icon: Users, en: 'Group Room', bn: 'গ্রুপ রুম' },
                      { id: 'coaching', icon: GraduationCap, en: '1-on-1 Coaching', bn: '১-অন-১ কোচিং' },
                      { id: 'solo_qa', icon: Radio, en: 'Solo + Q&A', bn: 'সোলো + প্রশ্ন' },
                    ] as const
                  ).map((rt) => {
                    const Icon = rt.icon;
                    const active = liveRoomType === rt.id;
                    return (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => {
                          setLiveRoomType(rt.id);
                          if (rt.id === 'coaching') {
                            setLiveVisibility('private');
                            setLiveMaxParticipants(2);
                            if (!liveInviteCode) setLiveInviteCode(generateInviteCode());
                          } else if (rt.id === 'group') {
                            setLiveMaxParticipants(16);
                          }
                        }}
                        className="py-2.5 px-2 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 cursor-pointer text-center"
                        style={{
                          background: active ? 'rgba(99,102,241,0.2)' : 'var(--fm-surface-2)',
                          borderColor: active ? '#818cf8' : 'var(--fm-line)',
                          color: active ? '#c7d2fe' : 'var(--fm-muted)',
                        }}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{isBn ? rt.bn : rt.en}</span>
                      </button>
                    );
                  })}
                </div>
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
                      className="py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      style={{
                        background: active ? 'rgba(239,68,68,0.16)' : 'var(--fm-surface-2)',
                        borderColor: active ? '#ef4444' : 'var(--fm-line)',
                        color: active ? '#f87171' : 'var(--fm-muted)',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5" />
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
                placeholder={isBn ? 'লাইভের শিরোনাম (যেমন: রাতের ম্যাথ প্র্যাকটিস)...' : 'Live title (e.g., Math Study Sprint)...'}
                className="fm-input w-full px-3 py-2 text-sm"
              />

              {liveRoomType === 'coaching' && (
                <input
                  type="text"
                  value={liveCoachInfo}
                  onChange={(e) => setLiveCoachInfo(e.target.value)}
                  maxLength={200}
                  placeholder={isBn ? 'কোচিংয়ের বিষয় / তথ্য (যেমন: Physics Doubt Session)...' : 'Coach info & session topic (e.g., IELTS 1-on-1 Review)...'}
                  className="fm-input w-full px-3 py-2 text-xs"
                />
              )}

              <textarea
                value={liveDesc}
                onChange={(e) => setLiveDesc(e.target.value)}
                rows={2}
                maxLength={400}
                placeholder={isBn ? 'সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)...' : 'Short description (optional)...'}
                className="fm-input w-full px-3 py-2 text-sm resize-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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

                <select
                  value={liveVisibility}
                  onChange={(e) => {
                    const v = e.target.value === 'private' ? 'private' : 'public';
                    setLiveVisibility(v);
                    if (v === 'private' && !liveInviteCode) {
                      setLiveInviteCode(generateInviteCode());
                    }
                  }}
                  className="fm-input w-full px-3 py-2 text-xs font-semibold"
                >
                  <option value="public">{isBn ? 'পাবলিক (সবার জন্য উন্মুক্ত)' : 'Public Room'}</option>
                  <option value="private">{isBn ? 'প্রাইভেট (ইনভাইট কোডসহ)' : 'Private Room (Invite Code)'}</option>
                </select>
              </div>

              {liveVisibility === 'private' && (
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-amber-300">
                    {isBn ? 'প্রাইভেট রুম ইনভাইট কোড' : 'Private Room Passcode'}
                  </span>
                  <input
                    type="text"
                    value={liveInviteCode}
                    onChange={(e) => setLiveInviteCode(e.target.value)}
                    maxLength={48}
                    placeholder="e.g. ZIHNORA1"
                    className="fm-input w-full px-3 py-2 text-xs font-mono"
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveApprovalRequired}
                    onChange={(e) => setLiveApprovalRequired(e.target.checked)}
                    className="rounded accent-indigo-500"
                  />
                  <span>{isBn ? 'ওয়েটিং রুম (হোস্টের অনুমোদন ছাড়া প্রবেশ নয়)' : 'Require Host Approval (Waiting Room)'}</span>
                </label>

                {liveRoomType === 'group' && (
                  <label className="inline-flex items-center gap-1.5">
                    <span className="opacity-75">{isBn ? 'সর্বোচ্চ:' : 'Max:'}</span>
                    <input
                      type="number"
                      min={2}
                      max={30}
                      value={liveMaxParticipants}
                      onChange={(e) => setLiveMaxParticipants(Number(e.target.value) || 10)}
                      className="fm-input w-16 px-2 py-1 text-xs text-center"
                    />
                  </label>
                )}
              </div>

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
                {starting ? (isBn ? 'চালু হচ্ছে...' : 'Starting...') : isBn ? 'এখনই লাইভ রুম চালু করুন' : 'Start Live Room'}
              </button>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};
