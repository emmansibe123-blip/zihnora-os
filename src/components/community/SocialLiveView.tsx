import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Camera,
  Eye,
  Heart,
  Info,
  Mic,
  MicOff,
  Monitor,
  Radio,
  Send,
  Square,
  Trash2,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type {
  CommunityProfile,
  Language,
  SocialLiveMessage,
  SocialLiveMode,
  SocialLiveSession,
  SocialLiveViewer,
} from '../../types';
import { SocialMediaImage } from '../../socialMedia';
import {
  bumpLiveReactionCount,
  createSocialLive,
  deleteSocialLive,
  endSocialLive,
  sendLiveMessage,
  sendLiveViewerHeartbeat,
  subscribeLiveMessages,
  subscribeLiveViewers,
} from '../../communityFirebase';

interface SocialLiveViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  myProfile: CommunityProfile;
  lives: SocialLiveSession[];
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
}

const LIVE_REACTIONS = ['❤️', '👏', '🔥', '🤲', '✨'];
const LIVE_TOPICS = ['Study Session', 'Quran & Reminder', 'Q&A Live', 'Coding', 'Exam Prep', 'General'];

export const SocialLiveView: React.FC<SocialLiveViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  isAdmin,
  myProfile,
  lives,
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
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [floatingBursts, setFloatingBursts] = useState<{ id: number; emoji: string }[]>([]);
  const [nowTick, setNowTick] = useState(Date.now());

  // Local host media preview (honest: no TURN/SFU server, so camera/mic stays local to host while chat/reactions/status sync live)
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [mediaActive, setMediaActive] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const activeLive = useMemo(
    () => lives.find((l) => l.id === activeLiveId) || null,
    [lives, activeLiveId]
  );

  const liveNowSessions = useMemo(() => lives.filter((l) => l.status === 'live'), [lives]);
  const pastSessions = useMemo(() => lives.filter((l) => l.status === 'ended').slice(0, 12), [lives]);

  const stopLocalMedia = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoPreviewRef.current) {
      videoPreviewRef.current.srcObject = null;
    }
    setMediaActive(false);
  };

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  // Clean up local camera/mic on unmount or leaving room
  useEffect(() => {
    return () => stopLocalMedia();
  }, []);

  useEffect(() => {
    if (!activeLive) {
      stopLocalMedia();
      setMessages([]);
      setViewers([]);
      return;
    }
    const unsubMsgs = subscribeLiveMessages(activeLive.id, setMessages);
    const unsubViewers = subscribeLiveViewers(activeLive.id, setViewers);
    return () => {
      unsubMsgs();
      unsubViewers();
    };
  }, [activeLive?.id]);

  // Real viewer heartbeat while inside a live room
  useEffect(() => {
    if (!activeLive || activeLive.status !== 'live' || !fbUser) return;
    void sendLiveViewerHeartbeat(fbUser, myProfile, activeLive.id);
    const timer = window.setInterval(() => {
      void sendLiveViewerHeartbeat(fbUser, myProfile, activeLive.id);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [activeLive?.id, activeLive?.status, fbUser?.uid]);

  const activeViewers = useMemo(
    () => viewers.filter((v) => nowTick - v.lastHeartbeatAt < 45_000),
    [viewers, nowTick]
  );

  const attachLocalStream = async (mode: SocialLiveMode) => {
    stopLocalMedia();
    setMediaNotice(null);
    if (!navigator.mediaDevices) {
      setMediaNotice(
        isBn
          ? 'এই ব্রাউজারে ক্যামেরা/মাইক অ্যাক্সেস পাওয়া যাচ্ছে না।'
          : 'Camera/microphone API is unavailable in this browser.'
      );
      return;
    }
    try {
      let stream: MediaStream;
      if (mode === 'screen' && navigator.mediaDevices.getDisplayMedia) {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      } else if (mode === 'audio') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      }
      streamRef.current = stream;
      setMediaActive(true);
      setCamEnabled(stream.getVideoTracks().some((t) => t.enabled));
      setMicEnabled(stream.getAudioTracks().some((t) => t.enabled));
      if (videoPreviewRef.current && mode !== 'audio') {
        videoPreviewRef.current.srcObject = stream;
        void videoPreviewRef.current.play().catch(() => {});
      }
    } catch {
      setMediaNotice(
        isBn
          ? 'ক্যামেরা/মাইক অনুমতি দেওয়া হয়নি — রুম চ্যাট ও রিঅ্যাকশন সচল রয়েছে।'
          : 'Camera/mic permission denied — live chat and reactions are still active.'
      );
    }
  };

  useEffect(() => {
    if (videoPreviewRef.current && streamRef.current && activeLive?.mode !== 'audio') {
      videoPreviewRef.current.srcObject = streamRef.current;
      void videoPreviewRef.current.play().catch(() => {});
    }
  }, [activeLive?.id, mediaActive]);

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
      setActiveLiveId(liveId);
      onStatusToast(isBn ? 'আপনার লাইভ রুম চালু হয়েছে!' : 'Your Live Room is now active!');
      void attachLocalStream(liveMode);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Could not start live room.');
    } finally {
      setStarting(false);
    }
  };

  const handleEndLive = async (live: SocialLiveSession) => {
    try {
      stopLocalMedia();
      await endSocialLive(live.id);
      onStatusToast(isBn ? 'লাইভ সেশন শেষ হয়েছে।' : 'Live session ended.');
    } catch (err) {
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

  // Active Live Room View
  if (activeLive) {
    const isHost = Boolean(fbUser && activeLive.hostUid === fbUser.uid);
    const canManage = isHost || isAdmin;
    const isLiveNow = activeLive.status === 'live';

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              stopLocalMedia();
              setActiveLiveId(null);
            }}
            className="fm-btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            ← {isBn ? 'সব লাইভ রুমে ফিরে যান' : 'All Live Rooms'}
          </button>

          <div className="flex items-center gap-2">
            {isLiveNow && canManage && (
              <button
                type="button"
                onClick={() => void handleEndLive(activeLive)}
                className="px-3.5 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>{isBn ? 'লাইভ শেষ করুন' : 'End Live'}</span>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Broadcast Stage */}
          <div className="lg:col-span-8 space-y-3">
            <div className="relative rounded-3xl overflow-hidden bg-slate-950 border border-white/10 min-h-[340px] sm:min-h-[420px] flex flex-col justify-between">
              {isHost && mediaActive && activeLive.mode !== 'audio' ? (
                <video
                  ref={videoPreviewRef}
                  muted
                  playsInline
                  autoPlay
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white gap-3"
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
                    <div className="text-xs text-white/70 max-w-sm">
                      {!isLiveNow
                        ? isBn
                          ? 'এই লাইভ সেশনটি শেষ হয়েছে।'
                          : 'This live session has ended.'
                        : activeLive.mode === 'audio'
                          ? isBn
                            ? 'অডিও স্টাডি রুম চালু আছে — নিচে লাইভ চ্যাটে যোগ দিন!'
                            : 'Audio study room is live — join the live chat!'
                          : isBn
                            ? 'রিয়েল-টাইম চ্যাট, রিঅ্যাকশন ও ভিউয়ার কাউন্ট সচল আছে।'
                            : 'Live chat, reactions & viewer count are synced in real time.'}
                    </div>
                  </div>
                </div>
              )}

              {/* Floating Reaction Bursts */}
              <div className="absolute right-4 bottom-20 z-20 flex flex-col items-center gap-1 pointer-events-none">
                {floatingBursts.map((b) => (
                  <span key={b.id} className="text-3xl animate-bounce drop-shadow-lg">
                    {b.emoji}
                  </span>
                ))}
              </div>

              {/* Top Overlay */}
              <div className="relative z-10 p-4 flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2">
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
                </div>

                <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 tabular-nums">
                  <Heart className="w-3.5 h-3.5 text-pink-400" />
                  {activeLive.reactionsCount}
                </span>
              </div>

              {/* Bottom Controls */}
              <div className="relative z-10 p-4 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white space-y-2.5">
                <div>
                  <div className="text-base font-extrabold">{activeLive.title}</div>
                  {activeLive.description && (
                    <p className="text-xs text-white/80 line-clamp-2">{activeLive.description}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  {isHost && isLiveNow && (
                    <div className="flex items-center gap-1.5">
                      {!mediaActive ? (
                        <button
                          type="button"
                          onClick={() => void attachLocalStream(activeLive.mode)}
                          className="px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{isBn ? 'ক্যামেরা/মাইক চালু' : 'Enable Camera/Mic'}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={toggleMic}
                            className="p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
                            title={micEnabled ? 'Mute mic' : 'Unmute mic'}
                          >
                            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4 text-red-400" />}
                          </button>
                          {activeLive.mode !== 'audio' && (
                            <button
                              type="button"
                              onClick={toggleCam}
                              className="p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
                              title={camEnabled ? 'Turn off camera' : 'Turn on camera'}
                            >
                              {camEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4 text-red-400" />}
                            </button>
                          )}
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
                  ? 'ক্যামেরা/মাইক প্রিভিউ ব্রাউজারে লোকালভাবে চলে। লাইভ স্ট্যাটাস, উপস্থিত ভিউয়ার সংখ্যা, চ্যাট ও রিঅ্যাকশন সবার সাথে রিয়েল-টাইমে সিঙ্ক হয়।'
                  : 'Camera/mic preview runs locally in the host browser (no external SFU relay). Room status, active viewer count, chat, and reactions sync in real time for everyone.'}
              </span>
            </div>
          </div>

          {/* Real-time Live Chat Panel */}
          <div
            className="lg:col-span-4 fm-card flex flex-col h-[460px] overflow-hidden"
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
              ? 'রিয়েল-টাইম চ্যাট, রিঅ্যাকশন ও ভিউয়ার কাউন্টসহ লাইভ সেশন শুরু করুন বা যোগ দিন।'
              : 'Go live with camera, audio, or screen mode with synced chat & reactions.'}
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
                onClick={() => setActiveLiveId(live.id)}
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
                  <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
                    <Heart className="w-3.5 h-3.5 text-pink-400" />
                    {live.reactionsCount}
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
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                    {live.title}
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
