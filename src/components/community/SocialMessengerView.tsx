import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCheck,
  Image as ImageIcon,
  LogIn,
  MessageCircle,
  Plus,
  Search,
  Send,
  Users,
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
  ACCEPTED_PHOTO_MIMES,
  ACCEPTED_VIDEO_MIMES,
  SocialMediaImage,
  SocialMediaVideo,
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
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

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
    const mime = (file.type || '').toLowerCase();
    if (
      !ACCEPTED_PHOTO_MIMES.has(mime) &&
      mime !== 'image/jpg' &&
      !ACCEPTED_VIDEO_MIMES.has(mime)
    ) {
      onStatusToast(isBn ? 'JPG/PNG/WEBP ছবি বা MP4/WebM ভিডিও দিন।' : 'Allowed: JPG, PNG, WEBP, MP4, WebM.');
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[74vh] min-h-[520px]">
      {/* Left Sidebar: Conversations */}
      <div
        className="lg:col-span-4 fm-card p-3 sm:p-4 flex flex-col gap-3 overflow-hidden"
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
                  onClick={() => onSelectChat(thread.id)}
                  className="w-full p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors"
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

      {/* Right Pane: Active Conversation */}
      <div
        className="lg:col-span-8 fm-card flex flex-col overflow-hidden"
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
            {/* Chat Header */}
            <div
              className="px-4 py-3 border-b flex items-center justify-between gap-3 shrink-0"
              style={{ borderColor: 'var(--fm-line)' }}
            >
              <div className="flex items-center gap-3 min-w-0">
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
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                    {activeMeta.name}
                  </div>
                  <div className="text-[11px]" style={{ color: activeMeta.online ? '#22c55e' : 'var(--fm-muted)' }}>
                    {typingNowNames.length > 0
                      ? `${typingNowNames.join(', ')} ${isBn ? 'টাইপ করছে...' : 'typing...'}`
                      : activeMeta.subtitle}
                  </div>
                </div>
              </div>
            </div>

            {/* Message Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((msg) => {
                const isMine = msg.senderUid === currentUid;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    {!isMine && activeThread.type === 'group' && (
                      <span className="text-[10px] font-semibold mb-0.5 px-1" style={{ color: 'var(--fm-muted)' }}>
                        {msg.senderName}
                      </span>
                    )}
                    <div
                      className="max-w-[78%] rounded-2xl px-3.5 py-2 space-y-1.5"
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
              })}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSendText}
              className="p-3 border-t space-y-2 shrink-0"
              style={{ borderColor: 'var(--fm-line)' }}
            >
              {uploadPct !== null && (
                <div className="text-[11px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {isBn ? `মিডিয়া আপলোড হচ্ছে ${uploadPct}%` : `Uploading attachment ${uploadPct}%...`}
                </div>
              )}

              <div className="flex items-center gap-2">
                <label
                  className="p-2 rounded-xl border hover:bg-[var(--fm-surface-2)] cursor-pointer shrink-0"
                  style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
                  title={isBn ? 'ছবি বা ভিডিও পাঠান' : 'Attach photo or video'}
                >
                  <ImageIcon className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => void handleSendMedia(e.target.files?.[0] || null)}
                  />
                </label>

                <input
                  type="text"
                  value={draftText}
                  onChange={(e) => handleTypingChange(e.target.value)}
                  maxLength={3500}
                  placeholder={isBn ? 'মেসেজ লিখুন...' : 'Write a message...'}
                  className="fm-input flex-1 px-3.5 py-2 text-xs sm:text-sm"
                />

                <button
                  type="submit"
                  disabled={!draftText.trim() || sending || uploadPct !== null}
                  className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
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
