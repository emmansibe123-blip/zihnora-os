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
  joinLiveStage,
  leaveLiveStage,
  sendLiveMessage,
  sendLiveViewerHeartbeat,
  subscribeLiveMessages,
  subscribeLiveRtcSignals,
  subscribeLiveStageParticipants,
  subscribeLiveViewers,
  updateSocialLiveRecording,
} from '../../communityFirebase';
import { LiveRtcMeshManager, LiveSessionRecorder } from '../../utils/liveRtc';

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

interface StageVideoTileProps {
  participant: SocialLiveStageParticipant;
  isHostTile: boolean;
  isMe: boolean;
  stream: MediaStream | null;
  audioMuted: boolean;
  canKick: boolean;
  isBn: boolean;
  onAudioBlocked: () => void;
  onKick: (uid: string) => void;
}

const StageVideoTile: React.FC<StageVideoTileProps> = ({
  participant,
  isHostTile,
  isMe,
  stream,
  audioMuted,
  canKick,
  isBn,
  onAudioBlocked,
  onKick,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasVideoTrack = Boolean(
    stream && stream.getVideoTracks().some((t) => t.readyState !== 'ended') && participant.camEnabled && participant.mode !== 'audio'
  );

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!stream) {
      el.srcObject = null;
      return;
    }
    el.srcObject = stream;
    el.muted = isMe || audioMuted;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!isMe && !audioMuted) {
          el.muted = true;
          onAudioBlocked();
          void el.play().catch(() => {});
        }
      });
    }
  }, [stream, isMe, audioMuted]);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-white/10 min-h-[210px] sm:min-h-[240px] flex items-center justify-center">
      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isMe || audioMuted}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity ${
            hasVideoTrack ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}

      {!hasVideoTrack && (
        <div
          className="relative z-10 flex flex-col items-center justify-center p-4 text-center text-white gap-2"
          style={{
            background:
              'radial-gradient(circle at 50% 35%, rgba(239,68,68,0.22) 0%, rgba(15,23,42,0.96) 76%)',
            width: '100%',
            height: '100%',
          }}
        >
          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-red-400/70 bg-slate-800 flex items-center justify-center text-xl font-display font-extrabold shadow-lg">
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
          <div className="text-xs font-bold">{participant.displayName}</div>
          <div className="text-[11px] text-white/70">
            {stream
              ? participant.mode === 'audio'
                ? isBn
                  ? 'অডিও লাইভে যুক্ত'
                  : 'Speaking live (Audio)'
                : isBn
                  ? 'ক্যামেরা বন্ধ'
                  : 'Camera off'
              : isBn
                ? 'ভিডিও সংযোগ হচ্ছে...'
                : 'Connecting stream...'}
          </div>
        </div>
      )}

      {/* Tile footer */}
      <div className="absolute inset-x-0 bottom-0 z-20 p-2.5 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex items-center justify-between gap-2 text-white">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
              isHostTile ? 'bg-red-600' : 'bg-indigo-600'
            }`}
          >
            {isHostTile ? (isBn ? 'হোস্ট' : 'HOST') : isBn ? 'অতিথি' : 'GUEST'}
          </span>
          <span className="text-xs font-semibold truncate">
            {participant.displayName}
            {isMe ? (isBn ? ' (আপনি)' : ' (You)') : ''}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={`p-1 rounded-full ${
              participant.micEnabled ? 'bg-white/20' : 'bg-red-600/80'
            }`}
            title={participant.micEnabled ? 'Mic on' : 'Mic muted'}
          >
            {participant.micEnabled ? <Mic className="w-3 h-3" /> : <MicOff className="w-3 h-3" />}
          </span>
          {canKick && (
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
  const [joiningStage, setJoiningStage] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [viewerAudioMuted, setViewerAudioMuted] = useState(false);
  const [audioAutoplayBlocked, setAudioAutoplayBlocked] = useState(false);

  // Recording & auto-post-to-feed state
  const rtcManagerRef = useRef<LiveRtcMeshManager | null>(null);
  const recorderRef = useRef<LiveSessionRecorder | null>(null);
  const recordedLiveIdRef = useRef<string | null>(null);
  const endingHandledRef = useRef<string | null>(null);
  const [endingStatus, setEndingStatus] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressDetail | null>(null);
  const [justPostedToFeed, setJustPostedToFeed] = useState(false);

  const activeLive = useMemo(
    () => lives.find((l) => l.id === activeLiveId) || null,
    [lives, activeLiveId]
  );

  const liveNowSessions = useMemo(() => lives.filter((l) => l.status === 'live'), [lives]);
  const pastSessions = useMemo(() => lives.filter((l) => l.status === 'ended').slice(0, 12), [lives]);

  // Open deep-linked live room from Feed Live Strip or Notification
  useEffect(() => {
    if (initialLiveId) {
      setActiveLiveId(initialLiveId);
      setJustPostedToFeed(false);
      onConsumeInitialLiveId?.();
    }
  }, [initialLiveId, onConsumeInitialLiveId]);

  const stopLocalMedia = useCallback(
    async (liveIdToLeave?: string) => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      setLocalStreamState(null);
      setOnStage(false);
      setStageEpoch(0);
      setStageJoinedAt(0);
      if (rtcManagerRef.current) {
        rtcManagerRef.current.setLocalBroadcast(null, 0);
      }
      if (liveIdToLeave && fbUser) {
        await leaveLiveStage(liveIdToLeave, fbUser.uid);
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

  // Room Firestore subscriptions + WebRTC manager setup
  useEffect(() => {
    if (!activeLive) {
      void stopLocalMedia();
      setMessages([]);
      setViewers([]);
      setStageParticipants([]);
      setRemoteStreams({});
      rtcManagerRef.current?.dispose();
      rtcManagerRef.current = null;
      return;
    }

    const roomId = activeLive.id;
    const unsubMsgs = subscribeLiveMessages(roomId, setMessages);
    const unsubViewers = subscribeLiveViewers(roomId, setViewers);
    const unsubStage = subscribeLiveStageParticipants(roomId, setStageParticipants);

    let unsubSignals: (() => void) | null = null;
    if (fbUser && activeLive.status === 'live') {
      const bootEpoch = Date.now();
      const mgr = new LiveRtcMeshManager({
        liveId: roomId,
        fbUser,
        viewerBootEpoch: bootEpoch,
        onRemoteStreamsChange: setRemoteStreams,
      });
      rtcManagerRef.current = mgr;
      if (streamRef.current && stageEpoch > 0) {
        mgr.setLocalBroadcast(streamRef.current, stageEpoch);
      }
      unsubSignals = subscribeLiveRtcSignals(roomId, fbUser.uid, (sigs) => {
        void mgr.handleIncomingSignals(sigs);
      });
    }

    return () => {
      unsubMsgs();
      unsubViewers();
      unsubStage();
      unsubSignals?.();
      rtcManagerRef.current?.dispose();
      rtcManagerRef.current = null;
    };
  }, [activeLive?.id, activeLive?.status, fbUser?.uid]);

  // Attach any remote speaker audio tracks into host's composite MediaRecorder
  useEffect(() => {
    const rec = recorderRef.current;
    if (!rec) return;
    Object.values(remoteStreams).forEach((st) => {
      rec.attachAudioStream(st);
    });
  }, [remoteStreams]);

  // Viewer heartbeat while inside a live room
  useEffect(() => {
    if (!activeLive || activeLive.status !== 'live' || !fbUser) return;
    void sendLiveViewerHeartbeat(fbUser, myProfile, activeLive.id);
    const timer = window.setInterval(() => {
      void sendLiveViewerHeartbeat(fbUser, myProfile, activeLive.id);
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [activeLive?.id, activeLive?.status, fbUser?.uid, myProfile.username, myProfile.avatarUrl]);

  // Stage participant heartbeat while on stage
  useEffect(() => {
    if (!activeLive || activeLive.status !== 'live' || !fbUser || !onStage || stageEpoch <= 0) {
      return;
    }
    const pushStageDoc = () =>
      joinLiveStage(fbUser, myProfile, activeLive.id, {
        mode: stageMode,
        micEnabled,
        camEnabled,
        sessionEpoch: stageEpoch,
        joinedAt: stageJoinedAt || stageEpoch,
      }).catch(() => {});

    void pushStageDoc();
    const timer = window.setInterval(() => {
      void pushStageDoc();
    }, 12_000);
    return () => window.clearInterval(timer);
  }, [
    activeLive?.id,
    activeLive?.status,
    fbUser?.uid,
    onStage,
    stageMode,
    micEnabled,
    camEnabled,
    stageEpoch,
    stageJoinedAt,
    myProfile.username,
    myProfile.avatarUrl,
  ]);

  const activeViewers = useMemo(
    () => viewers.filter((v) => nowTick - v.lastHeartbeatAt < 45_000),
    [viewers, nowTick]
  );

  const activeStageParticipants = useMemo(
    () => stageParticipants.filter((p) => nowTick - p.lastHeartbeatAt < 45_000),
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

  // Detect if Host/Admin kicked this guest off stage
  useEffect(() => {
    if (!onStage || !fbUser || !activeLive || activeLive.hostUid === fbUser.uid) return;
    if (Date.now() - stageJoinedAt < 4000) return;
    const stillHere = stageParticipants.some((p) => p.uid === fbUser.uid);
    if (!stillHere) {
      void stopLocalMedia();
      onStatusToast(
        isBn ? 'হোস্ট/অ্যাডমিন আপনাকে স্টেজ থেকে সরিয়েছেন।' : 'Removed from live stage by host/admin.'
      );
    }
  }, [stageParticipants, onStage, fbUser?.uid, activeLive?.hostUid, stageJoinedAt, stopLocalMedia, isBn, onStatusToast]);

  const startStageBroadcast = async (
    targetLive: SocialLiveSession,
    mode: SocialLiveMode,
    startRecordingIfHost: boolean
  ) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setJoiningStage(true);
    setMediaNotice(null);

    if (!navigator.mediaDevices) {
      setMediaNotice(
        isBn
          ? 'এই ব্রাউজারে ক্যামেরা/মাইক অ্যাক্সেস পাওয়া যাচ্ছে না।'
          : 'Camera/microphone API is unavailable in this browser.'
      );
      setJoiningStage(false);
      return;
    }

    try {
      let stream: MediaStream;
      if (mode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
        const display = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        // Try merging microphone audio if screen capture had no mic track
        if (display.getAudioTracks().length === 0) {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            mic.getAudioTracks().forEach((t) => display.addTrack(t));
          } catch {
            // Optional mic fallback
          }
        }
        stream = display;
      } else if (mode === 'audio') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } else {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch {
          // Graceful fallback to audio-only if webcam is missing/busy
          stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          mode = 'audio';
          setMediaNotice(
            isBn
              ? 'ক্যামেরা না পাওয়ায় শুধু অডিও মাইক চালু হয়েছে।'
              : 'Camera unavailable — switched to audio microphone broadcast.'
          );
        }
      }

      // Stop old tracks if any
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }

      const epoch = Date.now();
      const hasCam = stream.getVideoTracks().some((t) => t.enabled);
      const hasMic = stream.getAudioTracks().some((t) => t.enabled);

      // Handle browser screen-share Stop button cleanly
      stream.getVideoTracks().forEach((vt) => {
        vt.onended = () => {
          if (streamRef.current === stream) {
            void stopLocalMedia(targetLive.id);
          }
        };
      });

      streamRef.current = stream;
      setLocalStreamState(stream);
      setStageMode(mode);
      setCamEnabled(hasCam);
      setMicEnabled(hasMic);
      setStageEpoch(epoch);
      setStageJoinedAt(epoch);
      setOnStage(true);

      await joinLiveStage(fbUser, myProfile, targetLive.id, {
        mode,
        micEnabled: hasMic,
        camEnabled: hasCam,
        sessionEpoch: epoch,
        joinedAt: epoch,
      });

      rtcManagerRef.current?.setLocalBroadcast(stream, epoch);

      if (startRecordingIfHost && targetLive.hostUid === fbUser.uid) {
        recorderRef.current?.abort();
        const rec = new LiveSessionRecorder();
        const ok = rec.start({
          hostStream: stream,
          title: targetLive.title,
          hostName: targetLive.hostName,
          topic: targetLive.topic,
          mode,
        });
        if (ok) {
          recorderRef.current = rec;
          recordedLiveIdRef.current = targetLive.id;
        }
      }
    } catch {
      setMediaNotice(
        isBn
          ? 'ক্যামেরা/মাইক অনুমতি দেওয়া হয়নি — রুম দেখা, চ্যাট ও রিঅ্যাকশন সচল রয়েছে।'
          : 'Camera/mic permission denied — watching, live chat, and reactions remain active.'
      );
    } finally {
      setJoiningStage(false);
    }
  };

  // Finalize recording & publish live replay post into Community Feed
  const finalizeRecordingAndPostToFeed = useCallback(
    async (live: SocialLiveSession, wasTriggeredByCurrentUser: boolean) => {
      if (!fbUser || endingHandledRef.current === live.id) return;
      endingHandledRef.current = live.id;

      const hadRecorderForThisLive = recordedLiveIdRef.current === live.id && recorderRef.current !== null;
      if (!hadRecorderForThisLive && !wasTriggeredByCurrentUser) return;

      setEndingStatus(isBn ? 'লাইভ রেকর্ডিং প্রস্তুত হচ্ছে...' : 'Preparing live recording...');
      setUploadProgress(null);

      let recordedFile: File | null = null;
      if (hadRecorderForThisLive && recorderRef.current) {
        recordedFile = await recorderRef.current.stopAndBuildFile(live.id);
        recorderRef.current = null;
        recordedLiveIdRef.current = null;
      }

      await stopLocalMedia(live.id);

      let uploadedMedia: SocialMediaAttachment | null = null;
      let oversizeNote = '';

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
            oversizeNote = isBn
              ? `\n(ভিডিও সরাসরি ক্লাউডে সেভ করা যায়নি: ${msg})`
              : `\n(Cloud replay upload skipped: ${msg})`;
          }
        } else {
          oversizeNote = isBn
            ? `\n(ভিডিও ${formatBytesCompact(recordedFile.size)} হওয়ায় সম্পূর্ণ ফাইল ব্রাউজারে ডাউনলোড হয়েছে)`
            : `\n(Full ${formatBytesCompact(recordedFile.size)} recording saved locally)`;
        }
      }

      const durationSec = live.startedAt > 0 ? Math.max(1, Math.round((Date.now() - live.startedAt) / 1000)) : 0;
      const mins = Math.floor(durationSec / 60);
      const secs = durationSec % 60;
      const durationLabel =
        durationSec > 0 ? `${mins > 0 ? `${mins}m ` : ''}${secs}s` : '';

      // Only host publishes the main replay post (or Admin if ending without host)
      const isHost = fbUser.uid === live.hostUid;
      if ((isHost || (isAdmin && wasTriggeredByCurrentUser)) && !live.endedPostId) {
        setEndingStatus(isBn ? 'কমিউনিটি ফিডে পোস্ট প্রকাশ হচ্ছে...' : 'Publishing replay to Feed...');
        try {
          const recapLines = [
            isBn
              ? `🔴 লাইভ রিপ্লে: ${live.title}`
              : `🔴 Live Replay: ${live.title}`,
            live.description ? live.description : '',
            isBn
              ? `বিষয়: ${live.topic}${durationLabel ? ` • সময়কাল: ${durationLabel}` : ''} • ${live.reactionsCount} রিঅ্যাকশন`
              : `Topic: ${live.topic}${durationLabel ? ` • Duration: ${durationLabel}` : ''} • ${live.reactionsCount} reactions`,
            oversizeNote,
          ]
            .filter(Boolean)
            .join('\n');

          const postId = await onCreatePost({
            category: 'Academic Discussion',
            subject: live.topic || 'General',
            groupId: 'none',
            postType: uploadedMedia ? 'video' : 'text',
            audience: 'public',
            feeling: isBn ? 'লাইভ সেশন সম্পন্ন' : 'Finished Live Stream',
            title: `${isBn ? '[লাইভ রিপ্লে]' : '[Live Replay]'} ${live.title}`,
            content: recapLines,
            mediaItems: uploadedMedia ? [uploadedMedia] : [],
            hashtags: ['zihnoralive', 'livereplay'],
          });

          await updateSocialLiveRecording(live.id, {
            ...(uploadedMedia?.url ? { recordingUrl: uploadedMedia.url } : {}),
            ...(uploadedMedia?.thumbUrl ? { recordingThumbUrl: uploadedMedia.thumbUrl } : {}),
            ...(typeof postId === 'string' && postId ? { endedPostId: postId } : {}),
          });

          setJustPostedToFeed(true);
          onStatusToast(
            uploadedMedia
              ? isBn
                ? 'লাইভ শেষ হয়েছে ও রেকর্ডিং ভিডিও ফিডে পোস্ট করা হয়েছে!'
                : 'Live ended and video replay posted to Community Feed!'
              : isBn
                ? 'লাইভ শেষ হয়েছে ও সারসংক্ষেপ ফিডে পোস্ট করা হয়েছে!'
                : 'Live ended and session recap posted to Community Feed!'
          );
        } catch (err) {
          onStatusToast(err instanceof Error ? err.message : 'Could not post live replay to Feed.');
        }
      }

      setEndingStatus(null);
      setUploadProgress(null);
    },
    [fbUser, isAdmin, isBn, onCreatePost, onStatusToast, stopLocalMedia]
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
      // Mark ended immediately so viewers & co-hosts see ended state, while recording finishes & posts to Feed
      await endSocialLive(live.id);
      await finalizeRecordingAndPostToFeed(live, true);
    } catch (err) {
      setEndingStatus(null);
      setUploadProgress(null);
      onStatusToast(err instanceof Error ? err.message : 'Could not end live.');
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
    if (!streamRef.current) return;
    const next = !micEnabled;
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const toggleCam = () => {
    if (!streamRef.current) return;
    const next = !camEnabled;
    streamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamEnabled(next);
  };

  const handleReconnect = () => {
    if (!rtcManagerRef.current) return;
    const peerUids = new Set<string>();
    activeViewers.forEach((v) => peerUids.add(v.uid));
    activeStageParticipants.forEach((p) => peerUids.add(p.uid));
    rtcManagerRef.current.forceReconnect(
      [...peerUids],
      activeStageParticipants.map((p) => ({ uid: p.uid, sessionEpoch: p.sessionEpoch }))
    );
    onStatusToast(isBn ? 'লাইভ স্ট্রিম পুনঃসংযোগ করা হচ্ছে...' : 'Reconnecting live stream...');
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

    return (
      <div className="space-y-4">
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
              void stopLocalMedia(activeLive.id);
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
                        setViewerAudioMuted((m) => !m);
                        setAudioAutoplayBlocked(false);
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

              {/* Center Stage: Live Multi-Tile WebRTC Grid OR Ended Replay Video OR Standby Card */}
              <div className="relative z-10 flex-1 px-3 py-2 flex flex-col justify-center">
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
                  <div
                    className={`grid gap-2.5 w-full ${
                      stageList.length === 1
                        ? 'grid-cols-1'
                        : stageList.length <= 4
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                    }`}
                  >
                    {stageList.map((participant) => {
                      const isMe = Boolean(fbUser && participant.uid === fbUser.uid);
                      const stream = isMe ? localStreamState : remoteStreams[participant.uid] || null;
                      const isHostTile = participant.uid === activeLive.hostUid;
                      const canKick = Boolean(canManage && !isMe && !isHostTile);
                      return (
                        <StageVideoTile
                          key={`${participant.uid}-${participant.sessionEpoch}`}
                          participant={participant}
                          isHostTile={isHostTile}
                          isMe={isMe}
                          stream={stream}
                          audioMuted={viewerAudioMuted}
                          canKick={canKick}
                          isBn={isBn}
                          onAudioBlocked={() => setAudioAutoplayBlocked(true)}
                          onKick={(uid) => void leaveLiveStage(activeLive.id, uid)}
                        />
                      );
                    })}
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
                    onClick={() => {
                      setViewerAudioMuted(false);
                      setAudioAutoplayBlocked(false);
                    }}
                    className="mt-2 mx-auto px-4 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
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
                            className="p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
                            title={micEnabled ? 'Mute mic' : 'Unmute mic'}
                          >
                            {micEnabled ? (
                              <Mic className="w-4 h-4" />
                            ) : (
                              <MicOff className="w-4 h-4 text-red-400" />
                            )}
                          </button>
                          {stageMode !== 'audio' && (
                            <button
                              type="button"
                              onClick={toggleCam}
                              className="p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
                              title={camEnabled ? 'Turn off camera' : 'Turn on camera'}
                            >
                              {camEnabled ? (
                                <Video className="w-4 h-4" />
                              ) : (
                                <VideoOff className="w-4 h-4 text-red-400" />
                              )}
                            </button>
                          )}
                          {!isHost && (
                            <button
                              type="button"
                              onClick={() => void stopLocalMedia(activeLive.id)}
                              className="px-3 py-1.5 rounded-full bg-red-600/85 hover:bg-red-600 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <PhoneOff className="w-3.5 h-3.5" />
                              <span>{isBn ? 'স্টেজ ছাড়ুন' : 'Leave Stage'}</span>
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
