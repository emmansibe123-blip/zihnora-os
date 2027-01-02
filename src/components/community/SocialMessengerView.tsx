import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCheck,
  Image as ImageIcon,
  LogIn,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  CommunityProfile,
  Language,
  SocialChatMessage,
  SocialChatThread,
  SocialMediaAttachment,
} from '../../types';
import {
  createGroupChat,
  getOrCreateDirectChat,
  markChatRead,
  sendChatMessage,
  setChatTyping,
  subscribeChatMessages,
} from '../../communityFirebase';
import {
  isSupportedPhotoFile,
  isSupportedVideoFile,
  SocialMediaAudio,
  SocialMediaImage,
  SocialMediaVideo,
  uploadChatVoiceNote,
  uploadSocialMedia,
} from '../../socialMedia';
import { MediaViewerModal } from './MediaViewerModal';

interface SocialMessengerViewProps {
  language: Language;
  fbUser: User | null;
  myProfile: CommunityProfile;
  profiles: CommunityProfile[];
  chats: SocialChatThread[];
  activeChatId: string | null;
  blockedUserIds: string[];
  onSelectChat: (chatId: string | null) => void;
  onOpenUserProfile: (uid: string, fallbackName: string) => void;
  onStartCall?: (target: {
    uid: string;
    name: string;
    avatarUrl: string;
    mode: 'audio' | 'video';
  }) => void;
  onRequestSignIn: () => void;
  onStatusToast: (msg: string) => void;
}

export const SocialMessengerView: React.FC<SocialMessengerViewProps> = ({
  language,
  fbUser,
  myProfile,
  profiles,
  chats,
  activeChatId,
  blockedUserIds,
  onSelectChat,
  onOpenUserProfile,
  onStartCall,
  onRequestSignIn,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const currentUid = fbUser?.uid || '';
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState<SocialChatMessage[]>([]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [groupTitle, setGroupTitle] = useState('');
  const [selectedGroupUids, setSelectedGroupUids] = useState<string[]>([]);
  const [viewerMedia, setViewerMedia] = useState<SocialMediaAttachment[] | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(activeChatId));
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceTimerRef = useRef<number | null>(null);
  const voiceDiscardRef = useRef(false);
  const voiceTargetThreadRef = useRef<SocialChatThread | null>(null);

  const profileMap = useMemo(() => {
    const m = new Map<string, CommunityProfile>();
    profiles.forEach((p) => m.set(p.uid, p));
    m.set(myProfile.uid, myProfile);
    return m;
  }, [profiles, myProfile]);

  const blockedSet = useMemo(() => new Set(blockedUserIds), [blockedUserIds]);

  const visibleChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chats.filter((c) => {
      if (
        c.type === 'direct' &&
        c.participantUids.some((u) => u !== currentUid && blockedSet.has(u))
      ) {
        return false;
      }
      if (!q) return true;
      const otherUid = c.participantUids.find((u) => u !== currentUid);
      const otherName = otherUid ? profileMap.get(otherUid)?.username || '' : '';
      return (
        c.title.toLowerCase().includes(q) ||
        otherName.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [chats, currentUid, blockedSet, searchQuery, profileMap]);

  const activeThread = useMemo(
    () => visibleChats.find((c) => c.id === activeChatId) || visibleChats[0] || null,
    [visibleChats, activeChatId]
  );

  useEffect(() => {
    if (activeChatId) setMobileShowChat(true);
  }, [activeChatId]);

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) window.clearInterval(voiceTimerRef.current);
      if (voiceStreamRef.current) {
        voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
        voiceDiscardRef.current = true;
        try {
          voiceRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  // Subscribe messages of active thread + mark as read
  useEffect(() => {
    if (!activeThread || !fbUser) {
      setMessages([]);
      return;
    }
    const unsub = subscribeChatMessages(activeThread.id, setMessages);
    void markChatRead(activeThread, fbUser.uid);
    return () => unsub();
  }, [activeThread?.id, fbUser?.uid]);

  useEffect(() => {
    if (activeThread && fbUser && messages.length > 0) {
      void markChatRead(activeThread, fbUser.uid);
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, activeThread?.id]);

  const isUserOnline = (p?: CommunityProfile) =>
    Boolean(p?.lastSeenAt && Date.now() - p.lastSeenAt < 180_000);

  const getThreadMeta = (thread: SocialChatThread) => {
    if (thread.type === 'group') {
      return {
        otherUid: '',
        name: thread.title || (isBn ? 'গ্রুপ চ্যাট' : 'Group Chat'),
        avatar: '',
        online: thread.participantUids.some(
          (u) => u !== currentUid && isUserOnline(profileMap.get(u))
        ),
        subtitle: `${thread.participantUids.length} ${isBn ? 'সদস্য' : 'participants'}`,
      };
    }
    const otherUid = thread.participantUids.find((u) => u !== currentUid) || '';
    const other = profileMap.get(otherUid);
    const online = isUserOnline(other);
    return {
      otherUid,
      name: other?.username || thread.title || 'ZIHNORA Scholar',
      avatar: other?.avatarUrl || '',
      online,
      subtitle: online
        ? isBn ? 'সক্রিয় আছেন' : 'Active now'
        : isBn ? 'অফলাইন' : 'Offline',
    };
  };

  if (!fbUser) {
    return (
      <div
        className="fm-card p-8 text-center space-y-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <MessageCircle className="w-8 h-8 mx-auto" style={{ color: 'var(--fm-accent)' }} />
        <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
          {isBn ? 'মেসেঞ্জার ব্যবহার করতে সাইন-ইন করুন' : 'Sign in to open ZIHNORA Messenger'}
        </h3>
        <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--fm-muted)' }}>
          {isBn
            ? 'বন্ধুদের সাথে ১-টু-১ অথবা গ্রুপ চ্যাটে ছবি, ভিডিও ও পড়াশোনার আলোচনা করুন।'
            : 'Send real-time messages, photos, and videos in 1-to-1 or group conversations.'}
        </p>
        <button
          type="button"
          onClick={onRequestSignIn}
          className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>{isBn ? 'Google দিয়ে সাইন-ইন করুন' : 'Sign In with Google'}</span>
        </button>
      </div>
    );
  }

  const handleTypingChange = (val: string) => {
    setDraftText(val);
    if (!activeThread) return;
    void setChatTyping(activeThread, fbUser.uid, val.trim().length > 0);
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      if (activeThread) void setChatTyping(activeThread, fbUser.uid, false);
    }, 3500);
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draftText.trim() || sending) return;
    setSending(true);
    try {
      await sendChatMessage(fbUser, myProfile, activeThread, {
        text: draftText.trim(),
      });
      setDraftText('');
    } catch (err) {
      onStatusToast(err instanceof Error ? err.message : 'Message failed.');
    } finally {
      setSending(false);
    }
  };

  const handleSendMedia = async (file: File | null) => {
    if (!file || !activeThread) return;
    if (!isSupportedPhotoFile(file) && !isSupportedVideoFile(file)) {
      onStatusToast(
        isBn
          ? 'ছবি (JPG/PNG/WEBP) অথবা ভিডিও (MP4/WebM/MOV) ফাইল নির্বাচন করুন।'
          : 'Supported: photo (JPG, PNG, WEBP) or video (MP4, WebM, MOV).'
      );
      return;
    }
    setUploadPct(10);
    try {
      const uploaded = await uploadSocialMedia(fbUser, file, {
        preset: 'chat',
        onProgress: setUploadPct,
      });
      await sendChatMessage(fbUser, myProfile, activeThread, {
        text: draftText.trim(),
        mediaKind: uploaded.kind,
        mediaUrl: uploaded.url,
      });
      setDraftText('');
    } catch (err) {
      onStatusToast(err instanceof Error ? err.message : 'Media upload failed.');
    } finally {
      setUploadPct(null);
    }
  };

  const handleStartDirectChat = async (target: CommunityProfile) => {
    const cid = await getOrCreateDirectChat(fbUser, target.uid, target.username);
    onSelectChat(cid);
    setMobileShowChat(true);
  };

  const handleStartVoiceRecord = async () => {
    if (!activeThread || recordingVoice) return;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onStatusToast(
        isBn
          ? 'এই ব্রাউজারে ভয়েস রেকর্ডিং সমর্থিত নয়।'
          : 'Voice recording is not supported in this browser.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      voiceStreamRef.current = stream;
      const preferredMimes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const mimeType =
        preferredMimes.find(
          (m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)
        ) || '';

      let rec: MediaRecorder;
      try {
        rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      } catch {
        rec = new MediaRecorder(stream);
      }

      voiceChunksRef.current = [];
      voiceDiscardRef.current = false;
      voiceTargetThreadRef.current = activeThread;

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      rec.onerror = () => {
        if (voiceTimerRef.current) {
          window.clearInterval(voiceTimerRef.current);
          voiceTimerRef.current = null;
        }
        voiceStreamRef.current?.getTracks().forEach((t) => t.stop());
        voiceStreamRef.current = null;
        setRecordingVoice(false);
        setRecordSeconds(0);
        onStatusToast(
          isBn ? 'ভয়েস রেকর্ড করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।' : 'Voice recording error. Please try again.'
        );
      };
      rec.onstop = async () => {
        await new Promise((r) => window.setTimeout(r, 90));
        if (voiceTimerRef.current) {
          window.clearInterval(voiceTimerRef.current);
          voiceTimerRef.current = null;
        }
        voiceStreamRef.current?.getTracks().forEach((t) => t.stop());
        voiceStreamRef.current = null;
        setRecordingVoice(false);
        setRecordSeconds(0);
        const targetThread = voiceTargetThreadRef.current || activeThread;
        voiceTargetThreadRef.current = null;
        if (voiceDiscardRef.current || !targetThread) {
          voiceChunksRef.current = [];
          return;
        }
        const rawType = rec.mimeType || mimeType || voiceChunksRef.current[0]?.type || 'audio/webm';
        const blobType = rawType.startsWith('video/') ? rawType.replace(/^video\//, 'audio/') : rawType;
        const blob = new Blob(voiceChunksRef.current, { type: blobType });
        voiceChunksRef.current = [];
        if (blob.size < 120) {
          onStatusToast(
            isBn
              ? 'ভয়েস মেসেজটি খুব ছোট ছিল — অনুগ্রহ করে অন্তত ১ সেকেন্ড কথা বলুন।'
              : 'Voice recording was too short — please record for at least 1 second.'
          );
          return;
        }
        setUploadPct(12);
        try {
          const uploaded = await uploadChatVoiceNote(fbUser, blob, blobType, setUploadPct);
          await sendChatMessage(fbUser, myProfile, targetThread, {
            text: '',
            mediaKind: 'audio',
            mediaUrl: uploaded.url,
          });
        } catch (err) {
          onStatusToast(err instanceof Error ? err.message : 'Voice message failed.');
        } finally {
          setUploadPct(null);
        }
      };

      voiceRecorderRef.current = rec;
      // 250ms timeslice guarantees chunks flush reliably on Android Chromium & Desktop without dropping tail frames
      rec.start(250);
      setRecordingVoice(true);
      setRecordSeconds(0);
      voiceTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      onStatusToast(
        isBn
          ? 'মাইক্রোফোন অনুমতি পাওয়া যায়নি। ব্রাউজার সেটিংস পরীক্ষা করুন।'
          : 'Microphone permission denied.'
      );
    }
  };

  const handleStopVoiceRecord = (discard = false) => {
    voiceDiscardRef.current = discard;
    const rec = voiceRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        // ignore stop error
      }
    }
  };

  const handleCreateGroupChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedGroupUids.length < 1) return;
    const cid = await createGroupChat(
      fbUser,
      groupTitle.trim() || 'Study Group Chat',
      selectedGroupUids
    );
    setNewGroupOpen(false);
    setGroupTitle('');
    setSelectedGroupUids([]);
    onSelectChat(cid);
  };

  const typingNowNames = activeThread
    ? Object.entries(activeThread.typingBy || {})
        .filter(([uid, ts]) => uid !== currentUid && Date.now() - Number(ts) < 6000)
        .map(([uid]) => profileMap.get(uid)?.username.split(' ')[0] || 'Someone')
    : [];

  const activeMeta = activeThread ? getThreadMeta(activeThread) : null;
  const lastOwnMsg = [...messages].reverse().find((m) => m.senderUid === currentUid);
  const seenByOthers =
    activeThread && lastOwnMsg
      ? activeThread.participantUids.some(
          (u) => u !== currentUid && (activeThread.readBy?.[u] || 0) >= lastOwnMsg.createdAt
        )
      : false;

  const quickPeople = profiles.filter((p) => p.uid !== currentUid && !blockedSet.has(p.uid));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:h-[74vh] lg:min-h-[520px] min-w-0">
      {/* Left Sidebar: Conversations (hidden on mobile while inside an active chat) */}
      <div
        className={`${mobileShowChat && activeThread ? 'hidden lg:flex' : 'flex'} lg:col-span-4 fm-card p-3 sm:p-4 flex-col gap-3 overflow-hidden min-h-[260px] max-h-[74dvh] lg:max-h-none`}
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'চ্যাট ও মেসেঞ্জার' : 'Messenger'}
          </h2>
          <button
            type="button"
            onClick={() => setNewGroupOpen(true)}
            className="fm-btn-secondary px-2.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isBn ? 'গ্রুপ চ্যাট' : 'Group'}</span>
          </button>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--fm-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isBn ? 'চ্যাট খুঁজুন...' : 'Search conversations...'}
            className="fm-input w-full pl-8 pr-3 py-1.5 text-xs"
          />
        </div>

        {/* Quick-Start DM Strip */}
        {quickPeople.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {quickPeople.slice(0, 10).map((p) => (
              <button
                key={p.uid}
                type="button"
                onClick={() => void handleStartDirectChat(p)}
                className="flex flex-col items-center gap-1 shrink-0 w-12 cursor-pointer group"
                title={p.username}
              >
                <div className="relative w-9 h-9 rounded-full overflow-hidden border flex items-center justify-center text-xs font-bold" style={{ borderColor: 'var(--fm-line)', background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}>
                  {p.avatarUrl ? (
                    <SocialMediaImage src={p.avatarUrl} alt={p.username} className="w-full h-full object-cover" />
                  ) : (
                    p.username.charAt(0).toUpperCase()
                  )}
                  {isUserOnline(p) && (
                    <span
                      className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2"
                      style={{ background: '#22c55e', borderColor: 'var(--fm-surface)' }}
                    />
                  )}
                </div>
                <span className="text-[10px] truncate w-full text-center" style={{ color: 'var(--fm-muted)' }}>
                  {p.username.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
          {visibleChats.length === 0 ? (
            <p className="text-xs text-center py-6" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'উপরের তালিকা থেকে কাউকে ক্লিক করে চ্যাট শুরু করুন।'
                : 'Select someone above to start a conversation.'}
            </p>
          ) : (
            visibleChats.map((thread) => {
              const meta = getThreadMeta(thread);
              const selected = activeThread?.id === thread.id;
              const unread =
                thread.lastMessageAt > (thread.readBy?.[currentUid] || 0) &&
                thread.lastSenderUid !== currentUid;

              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    onSelectChat(thread.id);
                    setMobileShowChat(true);
                  }}
                  className="w-full p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fm-accent)]/60"
                  style={{
                    background: selected ? 'var(--fm-accent-soft)' : 'transparent',
                    borderColor: selected ? 'var(--fm-accent)' : 'transparent',
                  }}
                >
                  <div
                    className="relative w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0"
                    style={{
                      background: 'var(--fm-surface-2)',
                      borderColor: 'var(--fm-line)',
                      color: 'var(--fm-accent)',
                    }}
                  >
                    {thread.type === 'group' ? (
                      <Users className="w-4 h-4" />
                    ) : meta.avatar ? (
                      <SocialMediaImage src={meta.avatar} alt={meta.name} className="w-full h-full object-cover" />
                    ) : (
                      meta.name.charAt(0).toUpperCase()
                    )}
                    {meta.online && (
                      <span
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2"
                        style={{ background: '#22c55e', borderColor: 'var(--fm-surface)' }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs truncate ${unread ? 'font-extrabold' : 'font-semibold'}`}
                        style={{ color: 'var(--fm-text)' }}
                      >
                        {meta.name}
                      </span>
                      {unread && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: 'var(--fm-accent)' }}
                        />
                      )}
                    </div>
                    <div
                      className={`text-[11px] truncate ${unread ? 'font-bold' : ''}`}
                      style={{ color: unread ? 'var(--fm-text)' : 'var(--fm-muted)' }}
                    >
                      {thread.lastMessageText || meta.subtitle}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Active Conversation (shown fullscreen-width on mobile when selected) */}
      <div
        className={`${mobileShowChat && activeThread ? 'flex' : 'hidden lg:flex'} lg:col-span-8 fm-card flex-col overflow-hidden h-[calc(100dvh-11rem)] min-h-[260px] max-h-[calc(100dvh-8.5rem)] lg:h-auto lg:min-h-0 lg:max-h-none`}
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        {!activeThread || !activeMeta ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
            <MessageCircle className="w-8 h-8" style={{ color: 'var(--fm-muted)' }} />
            <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'একটি চ্যাট নির্বাচন করুন' : 'Select a conversation'}
            </div>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'সহপাঠী বা গ্রুপের সাথে রিয়েল-টাইম কথোপকথন করুন।' : 'Chat in real time with friends or study groups.'}
            </p>
          </div>
        ) : (
          <>
            {/* Chat Header (clickable user profile + Back button on mobile + Audio/Video call buttons) */}
            <div
              className="px-3 sm:px-4 py-2.5 sm:py-3 border-b flex items-center justify-between gap-2 shrink-0"
              style={{ borderColor: 'var(--fm-line)' }}
            >
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  className="lg:hidden p-1.5 rounded-xl border cursor-pointer shrink-0"
                  style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
                  aria-label="Back to chats"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={activeThread.type !== 'direct' || !activeMeta.otherUid}
                  onClick={() => {
                    if (activeThread.type === 'direct' && activeMeta.otherUid) {
                      onOpenUserProfile(activeMeta.otherUid, activeMeta.name);
                    }
                  }}
                  className={`flex items-center gap-2.5 min-w-0 text-left ${
                    activeThread.type === 'direct' && activeMeta.otherUid
                      ? 'cursor-pointer hover:opacity-85 transition-opacity'
                      : 'cursor-default'
                  }`}
                  title={
                    activeThread.type === 'direct'
                      ? isBn ? 'প্রোফাইল দেখুন' : 'View profile'
                      : undefined
                  }
                >
                  <div
                    className="relative w-9 h-9 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0"
                    style={{
                      background: 'var(--fm-accent-soft)',
                      borderColor: 'var(--fm-line)',
                      color: 'var(--fm-accent)',
                    }}
                  >
                    {activeThread.type === 'group' ? (
                      <Users className="w-4 h-4" />
                    ) : activeMeta.avatar ? (
                      <SocialMediaImage src={activeMeta.avatar} alt={activeMeta.name} className="w-full h-full object-cover" />
                    ) : (
                      activeMeta.name.charAt(0).toUpperCase()
                    )}
                    {activeMeta.online && (
                      <span
                        className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2"
                        style={{ background: '#22c55e', borderColor: 'var(--fm-surface)' }}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-bold truncate ${activeThread.type === 'direct' ? 'hover:underline' : ''}`}
                      style={{ color: 'var(--fm-text)' }}
                    >
                      {activeMeta.name}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: activeMeta.online ? '#22c55e' : 'var(--fm-muted)' }}>
                      {typingNowNames.length > 0
                        ? `${typingNowNames.join(', ')} ${isBn ? 'টাইপ করছে...' : 'typing...'}`
                        : activeMeta.subtitle}
                    </div>
                  </div>
                </button>
              </div>

              {activeThread.type === 'direct' && activeMeta.otherUid && onStartCall && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onStartCall({
                        uid: activeMeta.otherUid,
                        name: activeMeta.name,
                        avatarUrl: activeMeta.avatar,
                        mode: 'audio',
                      })
                    }
                    className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer hover:bg-[var(--fm-surface-2)]"
                    style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-green)' }}
                    title={isBn ? 'অডিও কল' : 'Audio call'}
                    aria-label="Audio call"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onStartCall({
                        uid: activeMeta.otherUid,
                        name: activeMeta.name,
                        avatarUrl: activeMeta.avatar,
                        mode: 'video',
                      })
                    }
                    className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer hover:bg-[var(--fm-surface-2)]"
                    style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
                    title={isBn ? 'ভিডিও কল' : 'Video call'}
                    aria-label="Video call"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Message Stream */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8 space-y-2">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center"
                    style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                  >
                    {activeThread.type === 'group' ? (
                      <Users className="w-6 h-6" />
                    ) : (
                      <MessageCircle className="w-6 h-6" />
                    )}
                  </div>
                  <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                    {activeMeta.name}
                  </div>
                  <p className="text-xs max-w-xs" style={{ color: 'var(--fm-muted)' }}>
                    {isBn
                      ? 'এখনও কোনো মেসেজ নেই। নিচ থেকে প্রথম মেসেজ, ছবি বা ভয়েস নোট পাঠিয়ে কথোপকথন শুরু করুন।'
                      : 'No messages yet. Say hello or share a note, photo, or voice message below.'}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                const isMine = msg.senderUid === currentUid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    {!isMine && activeThread.type === 'group' && (
                      <button
                        type="button"
                        onClick={() => onOpenUserProfile(msg.senderUid, msg.senderName)}
                        className="text-[10px] font-semibold mb-0.5 px-1 cursor-pointer hover:underline"
                        style={{ color: 'var(--fm-muted)' }}
                      >
                        {msg.senderName}
                      </button>
                    )}
                    <div
                      className="max-w-[82%] sm:max-w-[78%] rounded-2xl px-3.5 py-2 space-y-1.5"
                      style={{
                        background: isMine ? 'var(--fm-accent)' : 'var(--fm-surface-2)',
                        color: isMine ? '#ffffff' : 'var(--fm-text)',
                      }}
                    >
                      {msg.mediaKind === 'image' && msg.mediaUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewerMedia([
                              { id: msg.id, kind: 'image', url: msg.mediaUrl, name: msg.senderName },
                            ])
                          }
                          className="block rounded-xl overflow-hidden cursor-pointer"
                        >
                          <SocialMediaImage
                            src={msg.mediaUrl}
                            alt="Chat photo"
                            className="max-h-60 rounded-xl object-cover"
                          />
                        </button>
                      )}
                      {msg.mediaKind === 'video' && msg.mediaUrl && (
                        <SocialMediaVideo
                          src={msg.mediaUrl}
                          controls
                          className="max-h-60 rounded-xl bg-black"
                        />
                      )}
                      {msg.mediaKind === 'audio' && msg.mediaUrl && (
                        <SocialMediaAudio src={msg.mediaUrl} />
                      )}
                      {msg.text && (
                        <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isMine && lastOwnMsg?.id === msg.id && seenByOthers && (
                        <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--fm-cyan)' }}>
                          <CheckCheck className="w-3 h-3" /> {isBn ? 'দেখেছে' : 'Seen'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSendText}
              className="p-2.5 sm:p-3 border-t space-y-2 shrink-0"
              style={{ borderColor: 'var(--fm-line)' }}
            >
              {uploadPct !== null && (
                <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? `মিডিয়া আপলোড হচ্ছে ${uploadPct}%` : `Uploading attachment ${uploadPct}%...`}
                </div>
              )}

              {recordingVoice ? (
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border"
                  style={{ background: 'rgba(239,68,68,0.1)', borderColor: '#ef4444' }}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-red-400">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                    <span>
                      {isBn ? 'রেকর্ডিং' : 'Recording'}{' '}
                      {String(Math.floor(recordSeconds / 60)).padStart(2, '0')}:
                      {String(recordSeconds % 60).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStopVoiceRecord(true)}
                      className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{isBn ? 'বাতিল' : 'Cancel'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStopVoiceRecord(false)}
                      className="fm-btn-primary px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>{isBn ? 'পাঠান' : 'Send'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <label
                    className="p-2 rounded-xl border hover:bg-[var(--fm-surface-2)] cursor-pointer shrink-0"
                    style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
                    title={isBn ? 'ছবি বা ভিডিও পাঠান' : 'Attach photo or video'}
                  >
                    <ImageIcon className="w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const chosen = e.currentTarget.files?.[0] || null;
                        e.currentTarget.value = '';
                        void handleSendMedia(chosen);
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    disabled={uploadPct !== null}
                    onClick={() => void handleStartVoiceRecord()}
                    className="p-2 rounded-xl border hover:bg-[var(--fm-surface-2)] cursor-pointer shrink-0 disabled:opacity-50"
                    style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-gold)' }}
                    title={isBn ? 'ভয়েস মেসেজ রেকর্ড করুন' : 'Record voice message'}
                    aria-label="Record voice message"
                  >
                    <Mic className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={draftText}
                    onChange={(e) => handleTypingChange(e.target.value)}
                    maxLength={3500}
                    placeholder={isBn ? 'মেসেজ লিখুন...' : 'Write a message...'}
                    className="fm-input flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm"
                  />

                  <button
                    type="submit"
                    disabled={!draftText.trim() || sending || uploadPct !== null}
                    className="fm-btn-primary px-3.5 sm:px-4 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </form>
          </>
        )}
      </div>

      {/* Create Group Chat Modal */}
      {newGroupOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNewGroupOpen(false)}
        >
          <form
            onSubmit={handleCreateGroupChat}
            className="fm-card w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'নতুন গ্রুপ চ্যাট তৈরি করুন' : 'Create Group Conversation'}
              </h3>
              <button type="button" onClick={() => setNewGroupOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              maxLength={80}
              required
              placeholder={isBn ? 'গ্রুপ চ্যাটের নাম (যেমন: HSC Physics Team)' : 'Group chat name'}
              className="fm-input w-full px-3 py-2 text-xs"
            />
            <div className="max-h-52 overflow-y-auto space-y-1.5 border rounded-xl p-2" style={{ borderColor: 'var(--fm-line)' }}>
              {quickPeople.map((p) => {
                const picked = selectedGroupUids.includes(p.uid);
                return (
                  <label
                    key={p.uid}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-[var(--fm-surface-2)] text-xs cursor-pointer"
                  >
                    <span style={{ color: 'var(--fm-text)' }}>{p.username}</span>
                    <input
                      type="checkbox"
                      checked={picked}
                      onChange={() =>
                        setSelectedGroupUids((prev) =>
                          picked ? prev.filter((u) => u !== p.uid) : [...prev, p.uid]
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
            <button
              type="submit"
              disabled={selectedGroupUids.length === 0}
              className="fm-btn-primary w-full py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {isBn ? 'গ্রুপ চ্যাট শুরু করুন' : 'Start Group Chat'}
            </button>
          </form>
        </div>
      )}

      {viewerMedia && (
        <MediaViewerModal items={viewerMedia} onClose={() => setViewerMedia(null)} />
      )}
    </div>
  );
};
