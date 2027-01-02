import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { User } from 'firebase/auth';
import {
  Award,
  Bell,
  BellOff,
  Clapperboard,
  Compass,
  Flame,
  Hash,
  HelpCircle,
  Home,
  LogIn,
  MessageCircle,
  MessageSquare,
  Music2,
  Pause,
  Phone,
  PhoneOff,
  Play,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Target,
  Trophy,
  User as UserIcon,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  AcademicLevel,
  CommunityAnswer,
  CommunityBadgeId,
  CommunityChallengeId,
  CommunityComment,
  CommunityModerationStatus,
  CommunityNotification,
  CommunityNotificationPrefs,
  CommunityPost,
  CommunityPostCategory,
  CommunityPrivatePrefs,
  CommunityProfile,
  CommunityQuestion,
  CommunityReaction,
  CommunityReport,
  CommunitySectionTab,
  CommunitySubjectGroupId,
  Language,
  NasheedTrack,
  ScholarLeaderboardEntry,
  SocialAudioAttachment,
  SocialChatThread,
  SocialFollow,
  SocialFriendRequest,
  SocialGroup,
  SocialLiveSession,
  SocialMediaAttachment,
  SocialPollOption,
  SocialPollVote,
  SocialPostAudience,
  SocialPostType,
  SocialReactionKind,
  SocialStory,
} from '../../types';
import {
  COMMUNITY_BADGES,
  COMMUNITY_CHALLENGES,
  COMMUNITY_GUIDELINES,
  COMMUNITY_STUDY_GROUPS,
  computeContributionScore,
  computeEarnedBadges,
  DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
  extractHashtags,
  extractMentions,
  makeSocialHandle,
} from '../../data/communityData';
import {
  adminSetUserSuspended,
  castSocialPollVote,
  createCommunityAnswer,
  createCommunityComment,
  createCommunityPost,
  createCommunityQuestion,
  createDefaultCommunityPrivatePrefs,
  createDefaultCommunityProfile,
  createSocialCallInvite,
  deleteCommunityComment,
  deleteCommunityPost,
  editCommunityComment,
  endSocialLive,
  ensureCommunityProfileDoc,
  getOrCreateDirectChat,
  isLiveSessionActive,
  markAllCommunityNotificationsRead,
  markAnswerMostHelpful,
  markCommunityNotificationRead,
  moderateCommunityContent,
  removeFriendOrCancelRequest,
  respondFriendRequest,
  saveCommunityPrivatePrefs,
  saveCommunityProfile,
  sendCommunityNotification,
  sendFriendRequest,
  setSocialReaction,
  submitCommunityReport,
  subscribeCommunityAnswers,
  subscribeCommunityComments,
  subscribeCommunityNotifications,
  subscribeCommunityPrivatePrefs,
  subscribeCommunityQuestions,
  subscribeCommunityReactions,
  subscribeCommunityReports,
  subscribeIncomingSocialCalls,
  subscribeOwnCommunityProfile,
  subscribePublicCommunityProfiles,
  subscribeSocialCallDoc,
  subscribeSocialChats,
  subscribeSocialFeedPosts,
  subscribeSocialFollows,
  subscribeSocialFriendRequests,
  subscribeSocialGroups,
  subscribeSocialGuidelines,
  subscribeSocialLives,
  subscribeSocialNasheeds,
  subscribeSocialPollVotes,
  subscribeSocialStories,
  toggleCommunityReaction,
  toggleFollowUser,
  togglePinCommunityPost,
  updateCommunityPost,
  updateCommunityReportStatus,
  updateSocialCallStatus,
  updateSocialPresence,
  type SocialGuidelinesDoc,
} from '../../communityFirebase';
import { BUILT_IN_NASHEED_TRACKS } from '../../data/nasheedCatalog';
import { getDateKey } from '../../utils/storage';
import { SocialMediaImage } from '../../socialMedia';
import { CommunityHomeView } from './CommunityHomeView';
import { CommunityFeedView } from './CommunityFeedView';
import { CommunityGroupsView } from './CommunityGroupsView';
import { CommunityQAView } from './CommunityQAView';
import { CommunityChallengesView } from './CommunityChallengesView';
import { CommunityLeaderboardView } from './CommunityLeaderboardView';
import { CommunityNotificationsView } from './CommunityNotificationsView';
import { CommunityProfileView } from './CommunityProfileView';
import { CommunityModerationView } from './CommunityModerationView';
import { SocialFriendsView } from './SocialFriendsView';
import { SocialMessengerView } from './SocialMessengerView';
import { SocialExploreView } from './SocialExploreView';
import { SocialReelsView } from './SocialReelsView';
import { SocialLiveView } from './SocialLiveView';
import { LiveUploadQueueBanner } from './LiveUploadQueueBanner';
import { SocialNasheedView } from './SocialNasheedView';
import { SocialCallModal, type ActiveDirectCallSession } from './SocialCallModal';
import { ZihnoraSocialLogo } from './ZihnoraSocialLogo';

const LOCAL_PREFS_KEY = 'zihnora_community_local_prefs_v1';
const NASHEED_FAVS_KEY = 'zihnora_nasheed_favs_v1';
const CACHE_REACTIONS_KEY = 'zihnora_social_reactions_cache_v2';
const CACHE_FOLLOWS_KEY = 'zihnora_social_follows_cache_v2';
const CACHE_FRIENDS_KEY = 'zihnora_social_friends_cache_v2';
const CACHE_POLL_VOTES_KEY = 'zihnora_social_poll_votes_cache_v2';

function loadCachedSocialArray<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function persistSocialArray<T>(key: string, items: T[], max = 500): void {
  try {
    if (!Array.isArray(items) || items.length === 0) return;
    localStorage.setItem(key, JSON.stringify(items.slice(0, max)));
  } catch {
    // storage quota fallback
  }
}

interface CommunityHubProps {
  language: Language;
  fbUser: User | null;
  isAdmin: boolean;
  isFocusSessionActive: boolean;
  todayFocusMinutes: number;
  streakDays: number;
  ownerName: string;
  avatarUrl: string | null;
  academicLevel: AcademicLevel;
  favouriteSubjects: string[];
  scholarRows: ScholarLeaderboardEntry[];
  initialLiveRoomIdFromUrl?: string | null;
  initialLiveInviteCodeFromUrl?: string;
  onRequestSignIn: () => void;
}

function loadLocalNotificationPrefs(): CommunityNotificationPrefs {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return { ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS };
  }
}

export const CommunityHub: React.FC<CommunityHubProps> = ({
  language,
  fbUser,
  isAdmin,
  isFocusSessionActive,
  todayFocusMinutes,
  streakDays,
  ownerName,
  avatarUrl,
  academicLevel,
  favouriteSubjects,
  scholarRows,
  initialLiveRoomIdFromUrl = null,
  initialLiveInviteCodeFromUrl = '',
  onRequestSignIn,
}) => {
  const isBn = language === 'bn';
  const todayDateKey = getDateKey();
  const isSignedIn = Boolean(fbUser?.uid);
  const currentUid = fbUser?.uid || null;

  const [activeTab, setActiveTab] = useState<CommunitySectionTab>(() =>
    initialLiveRoomIdFromUrl ? 'live' : 'feed'
  );
  const [inspectedProfileUid, setInspectedProfileUid] = useState<string | null>(null);
  const [inspectedFallbackName, setInspectedFallbackName] = useState<string>('');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [initialLiveRoomId, setInitialLiveRoomId] = useState<string | null>(
    initialLiveRoomIdFromUrl || null
  );
  const [initialLiveInviteCode, setInitialLiveInviteCode] = useState<string>(
    initialLiveInviteCodeFromUrl || ''
  );
  const [feedHashtagFilter, setFeedHashtagFilter] = useState<string>('');
  const [incomingCall, setIncomingCall] = useState<{
    roomId: string;
    fromUid: string;
    fromName: string;
    fromAvatar: string;
    mode: 'audio' | 'video';
  } | null>(null);
  const [activeDirectCall, setActiveDirectCall] = useState<ActiveDirectCallSession | null>(null);
  const activeDirectCallRoomRef = useRef<string | null>(null);
  const dismissedCallIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    activeDirectCallRoomRef.current = activeDirectCall?.roomId || null;
  }, [activeDirectCall?.roomId]);

  const [publicProfiles, setPublicProfiles] = useState<CommunityProfile[]>([]);
  const [ownProfileDoc, setOwnProfileDoc] = useState<CommunityProfile | null>(null);
  const [privatePrefs, setPrivatePrefs] = useState<CommunityPrivatePrefs>(() => ({
    ...createDefaultCommunityPrivatePrefs('local'),
    notificationPrefs: loadLocalNotificationPrefs(),
  }));

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [questions, setQuestions] = useState<CommunityQuestion[]>([]);
  const [answers, setAnswers] = useState<CommunityAnswer[]>([]);
  const [reactions, setReactions] = useState<CommunityReaction[]>(() =>
    loadCachedSocialArray<CommunityReaction>(CACHE_REACTIONS_KEY)
  );
  const [optimisticReactions, setOptimisticReactions] = useState<
    Record<string, SocialReactionKind | null>
  >({});
  const [pollVotes, setPollVotes] = useState<SocialPollVote[]>(() =>
    loadCachedSocialArray<SocialPollVote>(CACHE_POLL_VOTES_KEY)
  );
  const [friendRequests, setFriendRequests] = useState<SocialFriendRequest[]>(() =>
    loadCachedSocialArray<SocialFriendRequest>(CACHE_FRIENDS_KEY)
  );
  const [follows, setFollows] = useState<SocialFollow[]>(() =>
    loadCachedSocialArray<SocialFollow>(CACHE_FOLLOWS_KEY)
  );

  // Synchronize social state changes to local storage cache so reloads never lose reactions, follows, or friends
  useEffect(() => {
    if (reactions.length > 0) persistSocialArray(CACHE_REACTIONS_KEY, reactions, 1000);
  }, [reactions]);

  useEffect(() => {
    if (follows.length > 0) persistSocialArray(CACHE_FOLLOWS_KEY, follows, 600);
  }, [follows]);

  useEffect(() => {
    if (friendRequests.length > 0) persistSocialArray(CACHE_FRIENDS_KEY, friendRequests, 400);
  }, [friendRequests]);

  useEffect(() => {
    if (pollVotes.length > 0) persistSocialArray(CACHE_POLL_VOTES_KEY, pollVotes, 400);
  }, [pollVotes]);
  const [stories, setStories] = useState<SocialStory[]>([]);
  const [socialGroups, setSocialGroups] = useState<SocialGroup[]>([]);
  const [lives, setLives] = useState<SocialLiveSession[]>([]);
  const [communityNasheeds, setCommunityNasheeds] = useState<NasheedTrack[]>([]);
  const [chats, setChats] = useState<SocialChatThread[]>([]);
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [guidelines, setGuidelines] = useState<SocialGuidelinesDoc>({
    en: COMMUNITY_GUIDELINES.en,
    bn: COMMUNITY_GUIDELINES.bn,
    updatedAt: 0,
  });

  const [optimisticFollows, setOptimisticFollows] = useState<Record<string, boolean>>({});
  const ensuredProfileUidRef = useRef<string | null>(null);

  // Persistent Nasheed Player State (keeps playing across Community tabs)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [nasheedTrackId, setNasheedTrackId] = useState<string | null>(null);
  const [nasheedPlaying, setNasheedPlaying] = useState(false);
  const [nasheedTime, setNasheedTime] = useState(0);
  const [nasheedDuration, setNasheedDuration] = useState(0);
  const [nasheedVolume, setNasheedVolume] = useState(0.8);
  const [nasheedMuted, setNasheedMuted] = useState(false);
  const [nasheedLoop, setNasheedLoop] = useState(false);
  const [nasheedShuffle, setNasheedShuffle] = useState(false);
  const [nasheedError, setNasheedError] = useState<string | null>(null);
  const [nasheedFavIds, setNasheedFavIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(NASHEED_FAVS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  });

  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const allNasheedTracks = useMemo(
    () => [...communityNasheeds, ...BUILT_IN_NASHEED_TRACKS],
    [communityNasheeds]
  );

  const currentNasheed = useMemo(
    () => allNasheedTracks.find((t) => t.id === nasheedTrackId) || null,
    [allNasheedTracks, nasheedTrackId]
  );

  const autoEndedLiveIdsRef = useRef<Set<string>>(new Set());

  const liveActiveCount = useMemo(
    () => lives.filter((l) => isLiveSessionActive(l)).length,
    [lives]
  );

  // Permanently mark stale live sessions (>4h inactive) as ended once per ID for host/admin
  useEffect(() => {
    if (!fbUser?.uid || lives.length === 0) return;
    const staleOwnLives = lives.filter(
      (live) =>
        live.status === 'live' &&
        !isLiveSessionActive(live) &&
        (isAdmin || live.hostUid === fbUser.uid) &&
        !autoEndedLiveIdsRef.current.has(live.id)
    );
    if (staleOwnLives.length === 0) return;
    staleOwnLives.forEach((live) => {
      autoEndedLiveIdsRef.current.add(live.id);
      void endSocialLive(live.id).catch(() => {
        // Keep in ref so we don't loop writes on transient errors
      });
    });
  }, [fbUser?.uid, isAdmin, lives]);

  // Derive accepted friends & following UIDs (with optimistic follows)
  const friendUids = useMemo(() => {
    if (!currentUid) return [];
    const set = new Set<string>();
    friendRequests.forEach((r) => {
      if (r.status !== 'accepted') return;
      if (r.fromUid === currentUid) set.add(r.toUid);
      else if (r.toUid === currentUid) set.add(r.fromUid);
    });
    return Array.from(set);
  }, [friendRequests, currentUid]);

  const effectiveFollows = useMemo(() => {
    const entries = Object.entries(optimisticFollows);
    if (!currentUid || entries.length === 0) return follows;
    const map = new Map<string, SocialFollow>();
    follows.forEach((f) => map.set(f.id, f));
    entries.forEach(([targetUid, active]) => {
      const id = `${currentUid}_${targetUid}`;
      if (active) {
        map.set(id, { id, followerUid: currentUid, followingUid: targetUid, createdAt: Date.now() });
      } else {
        map.delete(id);
      }
    });
    return Array.from(map.values());
  }, [follows, optimisticFollows, currentUid]);

  const followingUids = useMemo(() => {
    if (!currentUid) return [];
    const set = new Set<string>();
    effectiveFollows.forEach((f) => {
      if (f.followerUid === currentUid) set.add(f.followingUid);
    });
    return Array.from(set);
  }, [effectiveFollows, currentUid]);

  // Serialize dependency keys so scoped queries only resubscribe when actual lists change
  const friendKey = friendUids.slice().sort().join(',');
  const followingKey = followingUids.slice().sort().join(',');

  // Shared real-time streams
  useEffect(() => {
    const unsubProfiles = subscribePublicCommunityProfiles(setPublicProfiles, isAdmin);
    const unsubComments = subscribeCommunityComments(isAdmin, setComments);
    const unsubQuestions = subscribeCommunityQuestions(isAdmin, setQuestions);
    const unsubAnswers = subscribeCommunityAnswers(isAdmin, setAnswers);
    const unsubReactions = subscribeCommunityReactions(setReactions);
    const unsubPollVotes = subscribeSocialPollVotes(setPollVotes);
    const unsubFollows = subscribeSocialFollows(setFollows);
    const unsubGroups = subscribeSocialGroups(isAdmin, setSocialGroups);
    const unsubLives = subscribeSocialLives(setLives);
    const unsubNasheeds = subscribeSocialNasheeds(setCommunityNasheeds);
    const unsubGuidelines = subscribeSocialGuidelines(setGuidelines);

    return () => {
      unsubProfiles();
      unsubComments();
      unsubQuestions();
      unsubAnswers();
      unsubReactions();
      unsubPollVotes();
      unsubFollows();
      unsubGroups();
      unsubLives();
      unsubNasheeds();
      unsubGuidelines();
    };
  }, [isAdmin]);

  // Audience-scoped Posts & 24h Stories subscriptions
  useEffect(() => {
    const unsubPosts = subscribeSocialFeedPosts(
      currentUid,
      friendUids,
      followingUids,
      isAdmin,
      setPosts
    );
    const unsubStories = subscribeSocialStories(currentUid, friendUids, isAdmin, setStories);
    return () => {
      unsubPosts();
      unsubStories();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUid, friendKey, followingKey, isAdmin]);

  // Auto-seed initial welcome post if community feed posts are empty
  useEffect(() => {
    if (isSignedIn && fbUser && posts.length === 0) {
      const seedKey = `zihnora_seeded_posts_${fbUser.uid}`;
      if (!localStorage.getItem(seedKey)) {
        localStorage.setItem(seedKey, 'true');
        const profileObj = ownProfileDoc || {
          uid: fbUser.uid,
          username: ownerName || fbUser.displayName || 'Scholar',
          handle: makeSocialHandle(ownerName || 'Scholar', fbUser.uid),
          bio: '',
          avatarUrl: avatarUrl || '',
          academicLevel: academicLevel || 'hsc',
          favouriteSubjects: favouriteSubjects || [],
          joinedGroups: [],
          earnedBadges: [],
          postsCount: 0,
          answersCount: 0,
          helpfulCount: 0,
          completedChallengesCount: 0,
          contributionScore: 10,
          challengeProgress: {},
          showProfilePublicly: true,
          showAcademicLevel: true,
          showJoinedGroups: true,
          showStudyStats: true,
          lastSeenAt: Date.now(),
          updatedAt: Date.now(),
        };
        void createCommunityPost(fbUser, profileObj, {
          category: 'Academic Discussion',
          subject: 'Physics',
          groupId: 'none',
          postType: 'text',
          audience: 'public',
          title: 'আলহামদুলিল্লাহ! ZIHNORA সোশ্যাল কমিউনিটিতে স্বাগতম',
          content: 'এখানে আপনারা পড়াশোনার সমস্যা নিয়ে আলোচনা করতে পারবেন, পদার্থবিজ্ঞান, রসায়ন ও উচ্চতর গণিতের শর্টকাট শেয়ার করতে পারবেন এবং একে অপরকে ফোকাস রাখতে সাহায্য করতে পারবেন।',
          hashtags: ['#zihnora', '#study', '#hsc'],
        });
      }
    }
  }, [isSignedIn, fbUser?.uid, posts.length, ownProfileDoc, ownerName, avatarUrl, academicLevel, favouriteSubjects]);

  // Authenticated private & user-scoped real-time streams + Presence heartbeat
  useEffect(() => {
    if (!fbUser) {
      setOwnProfileDoc(null);
      setFriendRequests([]);
      setChats([]);
      setNotifications([]);
      setReports([]);
      setPrivatePrefs({
        ...createDefaultCommunityPrivatePrefs('local'),
        notificationPrefs: loadLocalNotificationPrefs(),
      });
      return;
    }

    const unsubOwnProfile = subscribeOwnCommunityProfile(fbUser.uid, setOwnProfileDoc);
    const unsubPrefs = subscribeCommunityPrivatePrefs(fbUser.uid, setPrivatePrefs);
    const unsubRequests = subscribeSocialFriendRequests(fbUser.uid, isAdmin, setFriendRequests);
    const unsubChats = subscribeSocialChats(fbUser.uid, setChats);
    const unsubNotifs = subscribeCommunityNotifications(fbUser.uid, setNotifications);
    const unsubReports = subscribeCommunityReports(fbUser, isAdmin, setReports);

    void updateSocialPresence(fbUser);
    const hb = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updateSocialPresence(fbUser);
      }
    }, 900_000);

    return () => {
      window.clearInterval(hb);
      unsubOwnProfile();
      unsubPrefs();
      unsubRequests();
      unsubChats();
      unsubNotifs();
      unsubReports();
    };
  }, [fbUser, isAdmin]);

  // Hybrid cross-server listener (WebSocket + SSE + Firestore socialCalls) for incoming 1-on-1 Audio/Video calls
  useEffect(() => {
    if (!fbUser?.uid) {
      setIncomingCall(null);
      setActiveDirectCall(null);
      return;
    }

    let disposed = false;
    let ws: WebSocket | null = null;
    let wsReconnectTimer: number | null = null;

    const handleCallInviteData = (data: {
      roomId?: string;
      fromUid?: string;
      fromName?: string;
      fromAvatar?: string;
      mode?: 'audio' | 'video';
    }) => {
      if (!data.roomId || !data.fromUid || data.fromUid === fbUser.uid) return;
      if (dismissedCallIdsRef.current.has(data.roomId)) return;
      if (activeDirectCallRoomRef.current === data.roomId) return;
      setIncomingCall({
        roomId: data.roomId,
        fromUid: data.fromUid,
        fromName: data.fromName || 'ZIHNORA Scholar',
        fromAvatar: data.fromAvatar || '',
        mode: data.mode === 'audio' ? 'audio' : 'video',
      });
    };

    const handleCallResponseData = (data: {
      roomId?: string;
      status?: 'accepted' | 'declined' | 'busy';
    }) => {
      if (!data.roomId) return;
      if (data.status === 'accepted') {
        setActiveDirectCall((prev) =>
          prev && prev.roomId === data.roomId ? { ...prev, accepted: true } : prev
        );
      } else {
        dismissedCallIdsRef.current.add(data.roomId);
        setActiveDirectCall((prev) =>
          prev && prev.roomId === data.roomId ? null : prev
        );
        showToast(
          isBn
            ? 'কলটি রিসিভ করা হয়নি বা বাতিল হয়েছে।'
            : 'Call was declined or unavailable.'
        );
      }
    };

    const handleCallHangupData = (data: { roomId?: string }) => {
      if (!data.roomId) return;
      dismissedCallIdsRef.current.add(data.roomId);
      setIncomingCall((prev) => (prev && prev.roomId === data.roomId ? null : prev));
      setActiveDirectCall((prev) => (prev && prev.roomId === data.roomId ? null : prev));
    };

    // Firestore cross-server incoming call subscription (works seamlessly between ais-dev & ais-pre or different devices)
    const unsubIncomingCalls = subscribeIncomingSocialCalls(fbUser.uid, (calls) => {
      if (disposed) return;
      const now = Date.now();
      const freshRinging = calls.find(
        (c) =>
          c.status === 'ringing' &&
          c.callerUid !== fbUser.uid &&
          !dismissedCallIdsRef.current.has(c.roomId) &&
          (c.createdAt <= 0 || now - c.createdAt <= 90_000)
      );
      if (freshRinging) {
        handleCallInviteData({
          roomId: freshRinging.roomId,
          fromUid: freshRinging.callerUid,
          fromName: freshRinging.callerName,
          fromAvatar: freshRinging.callerAvatar,
          mode: freshRinging.mode,
        });
      }
      setIncomingCall((prev) => {
        if (!prev) return null;
        const match = calls.find((c) => c.roomId === prev.roomId);
        if (
          match &&
          (match.status === 'declined' || match.status === 'ended' || match.status === 'missed')
        ) {
          dismissedCallIdsRef.current.add(prev.roomId);
          return null;
        }
        return prev;
      });
    });

    const es = new EventSource(`/api/call/events?uid=${encodeURIComponent(fbUser.uid)}`);

    es.addEventListener('call_invite', (ev) => {
      try {
        handleCallInviteData(JSON.parse((ev as MessageEvent).data));
      } catch {
        // ignore malformed invite
      }
    });

    es.addEventListener('call_response', (ev) => {
      try {
        handleCallResponseData(JSON.parse((ev as MessageEvent).data));
      } catch {
        // ignore malformed response
      }
    });

    es.addEventListener('call_hangup', (ev) => {
      try {
        handleCallHangupData(JSON.parse((ev as MessageEvent).data));
      } catch {
        // ignore malformed hangup
      }
    });

    const connectCallInboxWs = () => {
      if (disposed || typeof window === 'undefined') return;
      try {
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const sock = new WebSocket(
          `${proto}//${window.location.host}/ws/rtc-signal?userInbox=${encodeURIComponent(fbUser.uid)}`
        );
        ws = sock;
        sock.onmessage = (ev) => {
          if (disposed || typeof ev.data !== 'string') return;
          try {
            const msg = JSON.parse(ev.data) as { type?: string; data?: Record<string, unknown> };
            if (!msg.data) return;
            if (msg.type === 'call_invite') handleCallInviteData(msg.data);
            else if (msg.type === 'call_response') handleCallResponseData(msg.data);
            else if (msg.type === 'call_hangup') handleCallHangupData(msg.data);
          } catch {
            // ignore malformed ws frame
          }
        };
        sock.onclose = () => {
          if (ws === sock) ws = null;
          if (!disposed && wsReconnectTimer === null) {
            wsReconnectTimer = window.setTimeout(() => {
              wsReconnectTimer = null;
              connectCallInboxWs();
            }, 3000);
          }
        };
      } catch {
        // SSE + Firestore remain active fallbacks
      }
    };
    connectCallInboxWs();

    return () => {
      disposed = true;
      unsubIncomingCalls();
      if (wsReconnectTimer !== null) window.clearTimeout(wsReconnectTimer);
      if (ws) {
        try {
          ws.onclose = null;
          ws.close();
        } catch {
          // ignore
        }
      }
      es.close();
    };
  }, [fbUser?.uid, isBn]);

  // Keep active outgoing/incoming call state synchronized across separate app origins via Firestore doc
  useEffect(() => {
    const roomId = activeDirectCall?.roomId;
    if (!roomId || !fbUser?.uid) return;
    return subscribeSocialCallDoc(roomId, (docCall) => {
      if (!docCall) return;
      if (docCall.status === 'accepted') {
        setActiveDirectCall((prev) =>
          prev && prev.roomId === roomId ? { ...prev, accepted: true } : prev
        );
      } else if (
        docCall.status === 'declined' ||
        docCall.status === 'ended' ||
        docCall.status === 'missed'
      ) {
        dismissedCallIdsRef.current.add(roomId);
        setActiveDirectCall((prev) => (prev && prev.roomId === roomId ? null : prev));
        if (docCall.status === 'declined') {
          showToast(
            isBn
              ? 'কলটি রিসিভ করা হয়নি বা বাতিল হয়েছে।'
              : 'Call was declined or unavailable.'
          );
        }
      }
    });
  }, [activeDirectCall?.roomId, fbUser?.uid, isBn]);

  const handleStartDirectCall = (target: {
    uid: string;
    name: string;
    avatarUrl: string;
    mode: 'audio' | 'video';
  }) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const pairPrefix = [fbUser.uid, target.uid].sort().join('_').slice(0, 88);
    const roomId = `call_${pairPrefix}_${Date.now().toString(36)}`.slice(0, 118);
    setActiveDirectCall({
      roomId,
      peerUid: target.uid,
      peerName: target.name,
      peerAvatar: target.avatarUrl,
      mode: target.mode,
      direction: 'outgoing',
      accepted: false,
    });
    void createSocialCallInvite(fbUser, myProfile, {
      callId: roomId,
      calleeUid: target.uid,
      calleeName: target.name,
      mode: target.mode,
    });
    void fetch('/api/call/invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId,
        fromUid: fbUser.uid,
        fromName: myProfile.username || fbUser.displayName || 'ZIHNORA Scholar',
        fromAvatar: myProfile.avatarUrl || '',
        toUid: target.uid,
        mode: target.mode,
      }),
    }).catch(() => {});
  };

  const handleAcceptIncomingCall = () => {
    if (!fbUser || !incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    setActiveDirectCall({
      roomId: call.roomId,
      peerUid: call.fromUid,
      peerName: call.fromName,
      peerAvatar: call.fromAvatar,
      mode: call.mode,
      direction: 'incoming',
      accepted: true,
    });
    void updateSocialCallStatus(call.roomId, 'accepted');
    void fetch('/api/call/respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: call.roomId,
        fromUid: fbUser.uid,
        toUid: call.fromUid,
        status: 'accepted',
      }),
    }).catch(() => {});
  };

  const handleDeclineIncomingCall = () => {
    if (!fbUser || !incomingCall) return;
    const call = incomingCall;
    dismissedCallIdsRef.current.add(call.roomId);
    setIncomingCall(null);
    void updateSocialCallStatus(call.roomId, 'declined');
    void fetch('/api/call/respond', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        roomId: call.roomId,
        fromUid: fbUser.uid,
        toUid: call.fromUid,
        status: 'declined',
      }),
    }).catch(() => {});
  };

  const handleHangupDirectCall = () => {
    if (fbUser && activeDirectCall) {
      dismissedCallIdsRef.current.add(activeDirectCall.roomId);
      void updateSocialCallStatus(activeDirectCall.roomId, 'ended');
      void fetch('/api/call/hangup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: activeDirectCall.roomId,
          fromUid: fbUser.uid,
          toUid: activeDirectCall.peerUid,
        }),
      }).catch(() => {});
    }
    setActiveDirectCall(null);
  };

  const baseMyProfile = useMemo<CommunityProfile>(() => {
    if (ownProfileDoc) return ownProfileDoc;
    return createDefaultCommunityProfile(
      currentUid || 'local-scholar',
      fbUser?.displayName || ownerName || 'ZIHNORA Scholar',
      avatarUrl || fbUser?.photoURL || null,
      academicLevel,
      favouriteSubjects
    );
  }, [ownProfileDoc, currentUid, fbUser, ownerName, avatarUrl, academicLevel, favouriteSubjects]);

  // Automatically create communityProfiles/{uid} once per signed-in user so they appear in Friends/Search/Online
  useEffect(() => {
    if (!fbUser?.uid) {
      ensuredProfileUidRef.current = null;
      return;
    }
    if (ensuredProfileUidRef.current === fbUser.uid) return;
    ensuredProfileUidRef.current = fbUser.uid;
    const starter = createDefaultCommunityProfile(
      fbUser.uid,
      fbUser.displayName || ownerName || 'ZIHNORA Scholar',
      avatarUrl || fbUser.photoURL || null,
      academicLevel,
      favouriteSubjects
    );
    void ensureCommunityProfileDoc(fbUser, starter, streakDays);
  }, [fbUser, ownerName, avatarUrl, academicLevel, favouriteSubjects, streakDays]);

  // Clear optimistic reaction entries once Firestore snapshot reflects the same state
  useEffect(() => {
    if (!currentUid || Object.keys(optimisticReactions).length === 0) return;
    setOptimisticReactions((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.entries(prev).forEach(([optKey, desired]) => {
        const sep = optKey.indexOf(':');
        if (sep <= 0) return;
        const tType = optKey.slice(0, sep);
        const tId = optKey.slice(sep + 1);
        const docId = `${tType}_${tId}_${currentUid}`;
        const live = reactions.find((r) => r.id === docId);
        const matches = desired === null ? !live : live?.reactionType === desired;
        if (matches) {
          delete next[optKey];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [reactions, currentUid]);

  // Clear optimistic follow entries once Firestore snapshot reflects the same state
  useEffect(() => {
    if (!currentUid || Object.keys(optimisticFollows).length === 0) return;
    setOptimisticFollows((prev) => {
      let changed = false;
      const next = { ...prev };
      Object.entries(prev).forEach(([targetUid, desired]) => {
        const live = follows.some(
          (f) => f.followerUid === currentUid && f.followingUid === targetUid
        );
        if (live === desired) {
          delete next[targetUid];
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [follows, currentUid]);

  // Persistent HTML5 Audio controller for Nasheed library
  const lastNasheedUrlRef = React.useRef<string>('');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentNasheed) return;
    if (lastNasheedUrlRef.current !== currentNasheed.audioUrl) {
      lastNasheedUrlRef.current = currentNasheed.audioUrl;
      audio.src = currentNasheed.audioUrl;
      audio.preload = 'auto';
      audio.load();
      setNasheedTime(0);
      setNasheedDuration(0);
      setNasheedError(null);
    }
    audio.muted = nasheedMuted;
    audio.volume = nasheedMuted ? 0 : nasheedVolume;
    audio.loop = nasheedLoop;
    if (nasheedPlaying) {
      audio.play().catch(() => {
        setNasheedPlaying(false);
        setNasheedError(
          isBn
            ? 'এই অডিও ট্র্যাকটি প্লে করা যায়নি — অন্য একটি ট্র্যাক চেষ্টা করুন।'
            : 'Could not play this audio stream. Please try another track.'
        );
      });
    } else {
      audio.pause();
    }
  }, [currentNasheed, nasheedPlaying, nasheedVolume, nasheedMuted, nasheedLoop, isBn]);

  // Pause background Nasheed player when opening Reels so two audios don't clash
  useEffect(() => {
    if (activeTab === 'reels' && nasheedPlaying) {
      setNasheedPlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleSelectNasheed = (track: NasheedTrack) => {
    setNasheedError(null);
    if (nasheedTrackId === track.id) {
      setNasheedPlaying((p) => !p);
    } else {
      setNasheedTrackId(track.id);
      setNasheedPlaying(true);
    }
  };

  const handleNextNasheed = () => {
    if (allNasheedTracks.length === 0) return;
    if (nasheedShuffle && allNasheedTracks.length > 1) {
      const others = allNasheedTracks.filter((t) => t.id !== nasheedTrackId);
      const pick = others[Math.floor(Math.random() * others.length)];
      if (pick) {
        setNasheedTrackId(pick.id);
        setNasheedPlaying(true);
      }
      return;
    }
    const idx = allNasheedTracks.findIndex((t) => t.id === nasheedTrackId);
    const next = allNasheedTracks[(idx + 1) % allNasheedTracks.length];
    if (next) {
      setNasheedTrackId(next.id);
      setNasheedPlaying(true);
    }
  };

  const handlePrevNasheed = () => {
    if (allNasheedTracks.length === 0) return;
    const idx = allNasheedTracks.findIndex((t) => t.id === nasheedTrackId);
    const prev = allNasheedTracks[(idx - 1 + allNasheedTracks.length) % allNasheedTracks.length];
    if (prev) {
      setNasheedTrackId(prev.id);
      setNasheedPlaying(true);
    }
  };

  const handleToggleNasheedFav = (trackId: string) => {
    setNasheedFavIds((prev) => {
      const next = prev.includes(trackId)
        ? prev.filter((id) => id !== trackId)
        : [trackId, ...prev];
      try {
        localStorage.setItem(NASHEED_FAVS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  // Merge live Firestore reactions with instant optimistic user reactions
  const effectiveReactions = useMemo(() => {
    const entries = Object.entries(optimisticReactions);
    if (!currentUid || entries.length === 0) return reactions;
    const byId = new Map<string, CommunityReaction>();
    reactions.forEach((r) => byId.set(r.id, r));
    entries.forEach(([key, kind]) => {
      const sep = key.indexOf(':');
      if (sep <= 0) return;
      const targetType = key.slice(0, sep) as CommunityReaction['targetType'];
      const targetId = key.slice(sep + 1);
      const docId = `${targetType}_${targetId}_${currentUid}`;
      if (kind === null) {
        byId.delete(docId);
      } else {
        byId.set(docId, {
          id: docId,
          targetType,
          targetId,
          uid: currentUid,
          reactionType: kind,
          createdAt: Date.now(),
        });
      }
    });
    return Array.from(byId.values());
  }, [reactions, optimisticReactions, currentUid]);

  // Live contribution metrics
  const liveMetricsByUid = useMemo(() => {
    const map = new Map<string, { posts: number; answers: number; helpful: number }>();
    const bump = (uid: string, field: 'posts' | 'answers' | 'helpful', delta = 1) => {
      if (!uid) return;
      const cur = map.get(uid) || { posts: 0, answers: 0, helpful: 0 };
      cur[field] += delta;
      map.set(uid, cur);
    };

    const answerHelpfulVotes = new Map<string, number>();
    effectiveReactions.forEach((r) => {
      if (r.targetType === 'answer') {
        answerHelpfulVotes.set(r.targetId, (answerHelpfulVotes.get(r.targetId) || 0) + 1);
      }
    });

    posts.forEach((p) => {
      if (p.moderationStatus === 'active') bump(p.authorUid, 'posts', 1);
    });

    answers.forEach((a) => {
      if (a.moderationStatus !== 'active') return;
      bump(a.authorUid, 'answers', 1);
      const votes = answerHelpfulVotes.get(a.id) || 0;
      const mostHelpfulBonus = a.isMostHelpful ? 1 : 0;
      if (votes + mostHelpfulBonus > 0) {
        bump(a.authorUid, 'helpful', votes + mostHelpfulBonus);
      }
    });

    return map;
  }, [posts, answers, effectiveReactions]);

  const enrichProfile = (p: CommunityProfile): CommunityProfile => {
    const live = liveMetricsByUid.get(p.uid);
    const postsCount = live ? Math.max(live.posts, 0) : p.postsCount;
    const answersCount = live ? Math.max(live.answers, 0) : p.answersCount;
    const helpfulCount = live ? Math.max(live.helpful, 0) : p.helpfulCount;
    const completedChallengesCount = Object.values(p.challengeProgress || {}).filter(
      (c) => c?.completed
    ).length;

    const merged: CommunityProfile = {
      ...p,
      handle: p.handle || makeSocialHandle(p.username, p.uid),
      postsCount,
      answersCount,
      helpfulCount,
      completedChallengesCount,
    };
    const isSelf = p.uid === baseMyProfile.uid;
    const earnedBadges = computeEarnedBadges(merged, isSelf ? streakDays : 0);
    const contributionScore = computeContributionScore(merged);
    return {
      ...merged,
      earnedBadges,
      contributionScore,
    };
  };

  const myProfile = useMemo(
    () => enrichProfile(baseMyProfile),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseMyProfile, liveMetricsByUid, streakDays]
  );

  const enrichedPublicProfiles = useMemo(
    () =>
      publicProfiles
        .map(enrichProfile)
        .sort((a, b) => b.contributionScore - a.contributionScore),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [publicProfiles, liveMetricsByUid, streakDays, baseMyProfile.uid]
  );

  const suspendedUidSet = useMemo(() => {
    const s = new Set<string>();
    enrichedPublicProfiles.forEach((p) => {
      if (p.suspended) s.add(p.uid);
    });
    return s;
  }, [enrichedPublicProfiles]);

  const enrichedPosts = useMemo(() => {
    const likesMap = new Map<string, number>();
    const commentsMap = new Map<string, number>();
    const sharesMap = new Map<string, number>();
    effectiveReactions.forEach((r) => {
      if (r.targetType === 'post') likesMap.set(r.targetId, (likesMap.get(r.targetId) || 0) + 1);
    });
    comments.forEach((c) => {
      if (c.targetType === 'post' && c.moderationStatus === 'active') {
        commentsMap.set(c.targetId, (commentsMap.get(c.targetId) || 0) + 1);
      }
    });
    posts.forEach((p) => {
      if (p.sharedPostId && p.moderationStatus === 'active') {
        sharesMap.set(p.sharedPostId, (sharesMap.get(p.sharedPostId) || 0) + 1);
      }
    });
    return posts
      .filter((p) => isAdmin || !suspendedUidSet.has(p.authorUid))
      .map((p) => ({
        ...p,
        likesCount: likesMap.get(p.id) || 0,
        commentsCount: commentsMap.get(p.id) || 0,
        sharesCount: sharesMap.get(p.id) || p.sharesCount || 0,
      }));
  }, [posts, effectiveReactions, comments, isAdmin, suspendedUidSet]);

  const enrichedQuestions = useMemo(() => {
    const answersMap = new Map<string, number>();
    answers.forEach((a) => {
      if (a.moderationStatus === 'active') {
        answersMap.set(a.questionId, (answersMap.get(a.questionId) || 0) + 1);
      }
    });
    return questions.map((q) => ({
      ...q,
      answersCount: answersMap.get(q.id) || 0,
    }));
  }, [questions, answers]);

  const enrichedAnswers = useMemo(() => {
    const votesMap = new Map<string, number>();
    effectiveReactions.forEach((r) => {
      if (r.targetType === 'answer') {
        votesMap.set(r.targetId, (votesMap.get(r.targetId) || 0) + 1);
      }
    });
    return answers.map((a) => ({
      ...a,
      helpfulVotesCount: votesMap.get(a.id) || 0,
    }));
  }, [answers, effectiveReactions]);

  const quietMode = privatePrefs.notificationPrefs.quietMode;
  const focusSessionBlockingActive =
    isFocusSessionActive && privatePrefs.notificationPrefs.blockDuringFocus;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;
  const pendingFriendReqCount = useMemo(
    () =>
      friendRequests.filter((r) => r.status === 'pending' && r.toUid === currentUid).length,
    [friendRequests, currentUid]
  );
  const unreadChatsCount = useMemo(() => {
    if (!currentUid) return 0;
    return chats.filter(
      (c) =>
        c.lastSenderUid &&
        c.lastSenderUid !== currentUid &&
        c.lastMessageAt > (c.readBy?.[currentUid] || 0)
    ).length;
  }, [chats, currentUid]);

  // Right sidebar data: Online friends, Suggested friends, Trending hashtags
  const onlineFriends = useMemo(() => {
    const now = Date.now();
    const fSet = new Set(friendUids);
    return enrichedPublicProfiles.filter(
      (p) => fSet.has(p.uid) && now - (p.lastSeenAt || 0) < 3 * 60 * 1000
    );
  }, [enrichedPublicProfiles, friendUids]);

  const suggestedFriends = useMemo(() => {
    const excluded = new Set<string>([
      ...(currentUid ? [currentUid] : []),
      ...friendUids,
      ...privatePrefs.blockedUserIds,
    ]);
    friendRequests.forEach((r) => {
      if (r.status === 'pending') {
        excluded.add(r.fromUid);
        excluded.add(r.toUid);
      }
    });
    return enrichedPublicProfiles
      .filter((p) => !excluded.has(p.uid) && !p.suspended)
      .slice(0, 4);
  }, [enrichedPublicProfiles, currentUid, friendUids, friendRequests, privatePrefs.blockedUserIds]);

  const trendingHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    enrichedPosts.forEach((p) => {
      if (p.moderationStatus !== 'active') return;
      const tags = p.hashtags && p.hashtags.length > 0 ? p.hashtags : extractHashtags(`${p.title} ${p.content}`);
      tags.forEach((t) => {
        const clean = t.replace(/^#/, '').toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [enrichedPosts]);

  const showToast = (msg: string) => {
    if (quietMode || focusSessionBlockingActive) return;
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const persistOwnProfile = async (nextProfile: CommunityProfile) => {
    if (!fbUser) return;
    await saveCommunityProfile(fbUser, nextProfile, streakDays);
    setOwnProfileDoc(nextProfile);
  };

  const handleUpdatePrefs = async (nextNotifPrefs: CommunityNotificationPrefs) => {
    const nextPrefs: CommunityPrivatePrefs = {
      ...privatePrefs,
      notificationPrefs: nextNotifPrefs,
      updatedAt: Date.now(),
    };
    setPrivatePrefs(nextPrefs);
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(nextNotifPrefs));
    } catch {
      // ignore storage quota errors
    }
    if (fbUser) {
      await saveCommunityPrivatePrefs(fbUser, nextPrefs);
    }
  };

  const handleToggleQuietMode = () => {
    void handleUpdatePrefs({
      ...privatePrefs.notificationPrefs,
      quietMode: !privatePrefs.notificationPrefs.quietMode,
    });
  };

  const notifyMentionedUsers = async (
    textMentions: string[],
    targetSection: CommunitySectionTab,
    targetId: string,
    excerpt: string
  ) => {
    if (!fbUser || textMentions.length === 0) return;
    const mentionSet = new Set(textMentions.map((m) => m.toLowerCase()));
    const targets = enrichedPublicProfiles
      .filter(
        (p) =>
          p.uid !== fbUser.uid &&
          (mentionSet.has((p.handle || '').toLowerCase()) ||
            mentionSet.has(p.username.toLowerCase().replace(/\s+/g, '_')))
      )
      .slice(0, 5);
    await Promise.all(
      targets.map((rec) =>
        sendCommunityNotification(fbUser, myProfile.username, {
          recipientUid: rec.uid,
          kind: 'mention',
          title: isBn
            ? `${myProfile.username} আপনাকে মেনশন করেছেন`
            : `${myProfile.username} mentioned you`,
          body: excerpt.slice(0, 120),
          targetSection,
          targetId,
        })
      )
    );
  };

  const handleCreatePostWithId = async (payload: {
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
  }): Promise<string> => {
    if (!fbUser) return '';
    if (myProfile.suspended) {
      showToast(isBn ? 'আপনার অ্যাকাউন্ট সাময়িকভাবে সীমিত রয়েছে।' : 'Your account is currently suspended.');
      return '';
    }
    const prevBadges = new Set<CommunityBadgeId>(myProfile.earnedBadges);
    const postId = await createCommunityPost(fbUser, myProfile, payload);
    const updatedProfile: CommunityProfile = {
      ...myProfile,
      postsCount: myProfile.postsCount + 1,
    };
    void persistOwnProfile(updatedProfile).catch(() => {});

    const newBadges = computeEarnedBadges(updatedProfile, streakDays);
    const unlockedNow = newBadges.find((b) => !prevBadges.has(b));
    if (unlockedNow) {
      const meta = COMMUNITY_BADGES.find((b) => b.id === unlockedNow);
      showToast(
        isBn
          ? `অভিনন্দন! "${meta?.titleBn || unlockedNow}" ব্যাজ অর্জিত হয়েছে।`
          : `Badge Unlocked: ${meta?.titleEn || unlockedNow}!`
      );
    } else {
      showToast(isBn ? 'পোস্ট সফলভাবে প্রকাশিত হয়েছে।' : 'Post published.');
    }

    // Notify mentions
    if (payload.mentions && payload.mentions.length > 0) {
      void notifyMentionedUsers(
        payload.mentions,
        'feed',
        postId,
        payload.content || payload.title
      );
    }

    // Notify original author if shared
    if (payload.sharedPostId) {
      const orig = posts.find((p) => p.id === payload.sharedPostId);
      if (orig && orig.authorUid !== fbUser.uid) {
        void sendCommunityNotification(fbUser, myProfile.username, {
          recipientUid: orig.authorUid,
          kind: 'share',
          title: isBn
            ? `${myProfile.username} আপনার পোস্ট শেয়ার করেছেন`
            : `${myProfile.username} shared your post`,
          body: (payload.content || orig.content || orig.title).slice(0, 120),
          targetSection: 'feed',
          targetId: postId,
        });
      }
    }

    // Notify subject group members if academic subject group post
    if (payload.groupId !== 'none') {
      const groupMeta = COMMUNITY_STUDY_GROUPS.find((g) => g.id === payload.groupId);
      if (groupMeta) {
        const recipients = enrichedPublicProfiles
          .filter(
            (p) =>
              p.uid !== fbUser.uid &&
              p.joinedGroups.includes(payload.groupId as CommunitySubjectGroupId)
          )
          .slice(0, 6);
        await Promise.all(
          recipients.map((rec) =>
            sendCommunityNotification(fbUser, myProfile.username, {
              recipientUid: rec.uid,
              kind: 'group',
              title: isBn
                ? `${groupMeta.nameBn} গ্রুপে নতুন আলোচনা`
                : `New post in ${groupMeta.nameEn}`,
              body: (payload.title || payload.content).slice(0, 120),
              targetSection: 'groups',
              targetId: postId,
            })
          )
        );
      }
    }
    return postId;
  };

  const handleCreatePost = async (payload: Parameters<typeof handleCreatePostWithId>[0]): Promise<void> => {
    await handleCreatePostWithId(payload);
  };

  const handleUpdatePost = async (
    postId: string,
    payload: {
      title: string;
      content: string;
      audience: SocialPostAudience;
      feeling?: string;
      hashtags?: string[];
      mentions?: string[];
    }
  ) => {
    if (!fbUser) return;
    await updateCommunityPost(postId, payload);
    showToast(isBn ? 'পোস্ট আপডেট হয়েছে।' : 'Post updated.');
  };

  const handleDeletePost = async (postId: string) => {
    if (!fbUser) return;
    await deleteCommunityPost(postId);
    showToast(isBn ? 'পোস্ট মুছে ফেলা হয়েছে।' : 'Post deleted.');
  };

  const handleSetReaction = async (
    targetType: 'post' | 'comment' | 'answer' | 'story',
    targetId: string,
    targetAuthorUid: string,
    nextReaction: SocialReactionKind | null,
    excerpt: string
  ) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const optKey = `${targetType}:${targetId}`;
    setOptimisticReactions((prev) => ({ ...prev, [optKey]: nextReaction }));
    setErrorNotice(null);
    try {
      await setSocialReaction(fbUser, targetType, targetId, nextReaction);
      if (nextReaction && targetAuthorUid && targetAuthorUid !== fbUser.uid) {
        void sendCommunityNotification(fbUser, myProfile.username, {
          recipientUid: targetAuthorUid,
          kind: targetType === 'story' ? 'reaction' : nextReaction === 'like' ? 'like' : 'reaction',
          title: isBn
            ? `${myProfile.username} আপনার ${targetType === 'comment' ? 'মন্তব্যে' : targetType === 'story' ? 'স্টোরিতে' : 'পোস্টে'} রিঅ্যাক্ট করেছেন`
            : `${myProfile.username} reacted (${nextReaction}) to your ${targetType}`,
          body: excerpt.slice(0, 120),
          targetSection: 'feed',
          targetId,
        });
      }
      // Safety fallback: clear optimistic slot after 6s if snapshot was somehow delayed
      window.setTimeout(() => {
        setOptimisticReactions((prev) => {
          if (!(optKey in prev) || prev[optKey] !== nextReaction) return prev;
          const next = { ...prev };
          delete next[optKey];
          return next;
        });
      }, 6000);
    } catch (err) {
      console.error('Reaction failed:', err);
      setOptimisticReactions((prev) => {
        if (!(optKey in prev)) return prev;
        const next = { ...prev };
        delete next[optKey];
        return next;
      });
      setErrorNotice(
        isBn
          ? 'রিঅ্যাকশন সেভ করা যায়নি — অনুগ্রহ করে ইন্টারনেট সংযোগ বা সাইন-ইন পরীক্ষা করুন।'
          : 'Could not save reaction. Please check your connection or sign-in status and try again.'
      );
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    try {
      await castSocialPollVote(fbUser, postId, optionId);
    } catch (err) {
      console.error('Poll vote failed:', err);
      setErrorNotice(
        isBn ? 'ভোট সেভ করা যায়নি। আবার চেষ্টা করুন।' : 'Could not record your vote. Please try again.'
      );
    }
  };

  const handleToggleBookmark = async (postId: string) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const prevPrefs = privatePrefs;
    const exists = privatePrefs.bookmarkedPostIds.includes(postId);
    const nextBookmarks = exists
      ? privatePrefs.bookmarkedPostIds.filter((id) => id !== postId)
      : [postId, ...privatePrefs.bookmarkedPostIds];
    const nextPrefs: CommunityPrivatePrefs = {
      ...privatePrefs,
      bookmarkedPostIds: nextBookmarks,
      updatedAt: Date.now(),
    };
    setPrivatePrefs(nextPrefs);
    try {
      await saveCommunityPrivatePrefs(fbUser, nextPrefs);
      showToast(
        exists
          ? isBn ? 'সেভড থেকে সরানো হয়েছে।' : 'Removed from saved posts.'
          : isBn ? 'পোস্ট সেভ করা হয়েছে।' : 'Post saved.'
      );
    } catch {
      setPrivatePrefs(prevPrefs);
      setErrorNotice(isBn ? 'বুকমার্ক আপডেট করা যায়নি।' : 'Could not update saved posts.');
    }
  };

  const handleCreateComment = async (post: CommunityPost, parentCommentId: string, body: string) => {
    if (!fbUser) return;
    if (!ownProfileDoc) {
      void persistOwnProfile(myProfile).catch(() => {});
    }
    try {
      await createCommunityComment(fbUser, myProfile, {
        targetType: 'post',
        targetId: post.id,
        parentCommentId,
        body,
      });
    } catch (err) {
      console.error('Comment failed:', err);
      setErrorNotice(isBn ? 'মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।' : 'Could not post comment. Please try again.');
      throw err;
    }

    const bodyMentions = extractMentions(body);
    if (bodyMentions.length > 0) {
      void notifyMentionedUsers(bodyMentions, 'feed', post.id, body);
    }

    if (parentCommentId) {
      const parentComment = comments.find((c) => c.id === parentCommentId);
      if (parentComment && parentComment.authorUid !== fbUser.uid) {
        await sendCommunityNotification(fbUser, myProfile.username, {
          recipientUid: parentComment.authorUid,
          kind: 'reply',
          title: isBn
            ? `${myProfile.username} আপনার মন্তব্যের উত্তর দিয়েছেন`
            : `${myProfile.username} replied to your comment`,
          body: body.slice(0, 120),
          targetSection: 'feed',
          targetId: post.id,
        });
      }
    } else if (post.authorUid !== fbUser.uid) {
      await sendCommunityNotification(fbUser, myProfile.username, {
        recipientUid: post.authorUid,
        kind: 'comment',
        title: isBn
          ? `${myProfile.username} আপনার পোস্টে মন্তব্য করেছেন`
          : `${myProfile.username} commented on your post`,
        body: body.slice(0, 120),
        targetSection: 'feed',
        targetId: post.id,
      });
    }
  };

  const handleEditComment = async (commentId: string, body: string) => {
    if (!fbUser) return;
    await editCommunityComment(commentId, body);
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!fbUser) return;
    await deleteCommunityComment(commentId);
  };

  const handleCreateQuestion = async (payload: {
    subject: CommunitySubjectGroupId;
    title: string;
    body: string;
  }) => {
    if (!fbUser) return;
    if (!ownProfileDoc) await persistOwnProfile(myProfile);
    await createCommunityQuestion(fbUser, myProfile, payload);
    showToast(isBn ? 'আপনার প্রশ্ন Ask & Learn-এ যুক্ত হয়েছে।' : 'Question posted to Ask & Learn.');
  };

  const handleCreateAnswer = async (question: CommunityQuestion, body: string) => {
    if (!fbUser) return;
    const prevBadges = new Set<CommunityBadgeId>(myProfile.earnedBadges);
    await createCommunityAnswer(fbUser, myProfile, {
      questionId: question.id,
      body,
    });
    const updatedProfile: CommunityProfile = {
      ...myProfile,
      answersCount: myProfile.answersCount + 1,
    };
    await persistOwnProfile(updatedProfile);

    if (question.authorUid !== fbUser.uid) {
      await sendCommunityNotification(fbUser, myProfile.username, {
        recipientUid: question.authorUid,
        kind: 'comment',
        title: isBn
          ? `${myProfile.username} আপনার প্রশ্নের উত্তর দিয়েছেন`
          : `${myProfile.username} answered "${question.title.slice(0, 45)}"`,
        body: body.slice(0, 120),
        targetSection: 'qa',
        targetId: question.id,
      });
    }

    const newBadges = computeEarnedBadges(updatedProfile, streakDays);
    const unlockedNow = newBadges.find((b) => !prevBadges.has(b));
    if (unlockedNow) {
      const meta = COMMUNITY_BADGES.find((b) => b.id === unlockedNow);
      showToast(
        isBn
          ? `অভিনন্দন! "${meta?.titleBn || unlockedNow}" ব্যাজ আনলক হয়েছে!`
          : `Badge Unlocked: ${meta?.titleEn || unlockedNow}!`
      );
    }
  };

  const handleReplyToAnswer = async (answer: CommunityAnswer, body: string) => {
    if (!fbUser) return;
    if (!ownProfileDoc) await persistOwnProfile(myProfile);
    await createCommunityComment(fbUser, myProfile, {
      targetType: 'answer',
      targetId: answer.id,
      parentCommentId: '',
      body,
    });
    if (answer.authorUid !== fbUser.uid) {
      await sendCommunityNotification(fbUser, myProfile.username, {
        recipientUid: answer.authorUid,
        kind: 'reply',
        title: isBn
          ? `${myProfile.username} আপনার উত্তরে রিপ্লাই দিয়েছেন`
          : `${myProfile.username} replied to your answer`,
        body: body.slice(0, 120),
        targetSection: 'qa',
        targetId: answer.questionId,
      });
    }
  };

  const handleToggleHelpfulVote = async (answer: CommunityAnswer, currentlyVoted: boolean) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    await toggleCommunityReaction(fbUser, 'answer', answer.id, currentlyVoted);
    if (!currentlyVoted && answer.authorUid !== fbUser.uid) {
      await sendCommunityNotification(fbUser, myProfile.username, {
        recipientUid: answer.authorUid,
        kind: 'helpful',
        title: isBn
          ? `${myProfile.username} আপনার উত্তরটিকে "সহায়ক" চিহ্নিত করেছেন`
          : `${myProfile.username} marked your answer as helpful`,
        body: answer.body.slice(0, 120),
        targetSection: 'qa',
        targetId: answer.questionId,
      });
    }
  };

  const handleMarkMostHelpful = async (
    question: CommunityQuestion,
    answer: CommunityAnswer,
    nextValue: boolean
  ) => {
    if (!fbUser) return;
    await markAnswerMostHelpful(question.id, answer.id, nextValue);
    if (nextValue && answer.authorUid !== fbUser.uid) {
      await sendCommunityNotification(fbUser, myProfile.username, {
        recipientUid: answer.authorUid,
        kind: 'helpful',
        title: isBn
          ? 'আপনার উত্তরটি সেরা সমাধান হিসেবে নির্বাচিত হয়েছে!'
          : 'Your answer was highlighted as Most Helpful!',
        body: question.title.slice(0, 120),
        targetSection: 'qa',
        targetId: question.id,
      });
    }
  };

  const handleToggleJoinGroup = async (groupId: CommunitySubjectGroupId) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const exists = myProfile.joinedGroups.includes(groupId);
    const nextGroups = exists
      ? myProfile.joinedGroups.filter((g) => g !== groupId)
      : [...myProfile.joinedGroups, groupId];
    await persistOwnProfile({
      ...myProfile,
      joinedGroups: nextGroups,
    });
    const meta = COMMUNITY_STUDY_GROUPS.find((g) => g.id === groupId);
    showToast(
      exists
        ? isBn
          ? `${meta?.nameBn || groupId} গ্রুপ থেকে বের হয়েছেন।`
          : `Left ${meta?.nameEn || groupId} Circle.`
        : isBn
          ? `${meta?.nameBn || groupId} স্টাডি গ্রুপে যুক্ত হয়েছেন!`
          : `Joined ${meta?.nameEn || groupId} Circle!`
    );
  };

  const handleJoinOrLeaveChallenge = async (challengeId: CommunityChallengeId, join: boolean) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const nextProgress = { ...(myProfile.challengeProgress || {}) };
    if (join) {
      nextProgress[challengeId] = nextProgress[challengeId] || {
        joined: true,
        daysCompleted: 0,
        lastCheckInDate: '',
        completed: false,
        joinedAt: Date.now(),
      };
      nextProgress[challengeId] = {
        ...nextProgress[challengeId],
        joined: true,
      };
    } else {
      delete nextProgress[challengeId];
    }
    await persistOwnProfile({
      ...myProfile,
      challengeProgress: nextProgress,
    });
  };

  const handleCheckInChallenge = async (challengeId: CommunityChallengeId) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    const meta = COMMUNITY_CHALLENGES.find((c) => c.id === challengeId);
    if (!meta) return;
    const prevProg = myProfile.challengeProgress?.[challengeId] || {
      joined: true,
      daysCompleted: 0,
      lastCheckInDate: '',
      completed: false,
      joinedAt: Date.now(),
    };
    if (prevProg.lastCheckInDate === todayDateKey || prevProg.completed) return;

    const nextDays = Math.min(meta.targetDays, (prevProg.daysCompleted || 0) + 1);
    const nowCompleted = nextDays >= meta.targetDays;
    const nextChallengeProgress = {
      ...(myProfile.challengeProgress || {}),
      [challengeId]: {
        ...prevProg,
        joined: true,
        daysCompleted: nextDays,
        lastCheckInDate: todayDateKey,
        completed: nowCompleted,
      },
    };
    const nextProfile: CommunityProfile = {
      ...myProfile,
      challengeProgress: nextChallengeProgress,
      completedChallengesCount: Object.values(nextChallengeProgress).filter((c) => c.completed).length,
    };
    await persistOwnProfile(nextProfile);
    showToast(
      nowCompleted
        ? isBn
          ? `অভিনন্দন! "${meta.titleBn}" চ্যালেঞ্জ সম্পূর্ণ হয়েছে!`
          : `Challenge Completed: ${meta.titleEn}!`
        : isBn
          ? `আজকের চেক-ইন সম্পন্ন (${nextDays}/${meta.targetDays})।`
          : `Daily check-in recorded (${nextDays}/${meta.targetDays}).`
    );
  };

  const handleBlockUser = async (targetUid: string) => {
    if (!fbUser || !targetUid || targetUid === fbUser.uid) return;
    if (privatePrefs.blockedUserIds.includes(targetUid)) return;
    const nextPrefs: CommunityPrivatePrefs = {
      ...privatePrefs,
      blockedUserIds: [...privatePrefs.blockedUserIds, targetUid],
      updatedAt: Date.now(),
    };
    setPrivatePrefs(nextPrefs);
    await saveCommunityPrivatePrefs(fbUser, nextPrefs);
    showToast(isBn ? 'ব্যবহারকারীকে ব্লক করা হয়েছে।' : 'User blocked.');
  };

  const handleUnblockUser = async (targetUid: string) => {
    if (!fbUser) return;
    const nextPrefs: CommunityPrivatePrefs = {
      ...privatePrefs,
      blockedUserIds: privatePrefs.blockedUserIds.filter((id) => id !== targetUid),
      updatedAt: Date.now(),
    };
    setPrivatePrefs(nextPrefs);
    await saveCommunityPrivatePrefs(fbUser, nextPrefs);
  };

  const handleMuteUser = async (targetUid: string) => {
    if (!fbUser || !targetUid || targetUid === fbUser.uid) return;
    const existing = privatePrefs.mutedUserIds || [];
    if (existing.includes(targetUid)) return;
    const nextPrefs: CommunityPrivatePrefs = {
      ...privatePrefs,
      mutedUserIds: [...existing, targetUid],
      updatedAt: Date.now(),
    };
    setPrivatePrefs(nextPrefs);
    await saveCommunityPrivatePrefs(fbUser, nextPrefs);
    showToast(isBn ? 'ব্যবহারকারীর পোস্ট মিউট করা হয়েছে।' : 'User muted.');
  };

  const handleUnmuteUser = async (targetUid: string) => {
    if (!fbUser) return;
    const existing = privatePrefs.mutedUserIds || [];
    const nextPrefs: CommunityPrivatePrefs = {
      ...privatePrefs,
      mutedUserIds: existing.filter((id) => id !== targetUid),
      updatedAt: Date.now(),
    };
    setPrivatePrefs(nextPrefs);
    await saveCommunityPrivatePrefs(fbUser, nextPrefs);
  };

  // Friend & Follow actions (real-time synced with optimistic feedback & error recovery)
  const handleSendFriendRequest = async (targetUid: string) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setErrorNotice(null);
    try {
      const outcome = await sendFriendRequest(fbUser, myProfile.username, targetUid);
      showToast(
        outcome === 'auto_accepted'
          ? isBn
            ? 'আপনারা এখন বন্ধু!'
            : 'Friend request accepted automatically — you are now friends!'
          : isBn
            ? 'ফ্রেন্ড রিকোয়েস্ট পাঠানো হয়েছে।'
            : 'Friend request sent.'
      );
    } catch (err) {
      console.error('Send friend request failed:', err);
      setErrorNotice(isBn ? 'ফ্রেন্ড রিকোয়েস্ট পাঠানো যায়নি।' : 'Could not send friend request. Please try again.');
      throw err;
    }
  };

  const handleRespondFriendRequest = async (
    req: SocialFriendRequest,
    decision: 'accepted' | 'rejected'
  ) => {
    if (!fbUser) return;
    setErrorNotice(null);
    try {
      await respondFriendRequest(fbUser, myProfile.username, req, decision);
      showToast(
        decision === 'accepted'
          ? isBn ? 'ফ্রেন্ড রিকোয়েস্ট গ্রহণ করা হয়েছে!' : 'Friend request accepted!'
          : isBn ? 'রিকোয়েস্ট প্রত্যাখ্যান করা হয়েছে।' : 'Friend request declined.'
      );
    } catch (err) {
      console.error('Respond friend request failed:', err);
      setErrorNotice(isBn ? 'অনুরোধ আপডেট করা যায়নি।' : 'Could not respond to friend request.');
      throw err;
    }
  };

  const handleCancelOrRemoveFriend = async (reqId: string) => {
    if (!fbUser) return;
    setErrorNotice(null);
    try {
      await removeFriendOrCancelRequest(reqId);
      showToast(isBn ? 'আপডেট সম্পন্ন হয়েছে।' : 'Friend connection updated.');
    } catch (err) {
      console.error('Remove friend failed:', err);
      setErrorNotice(isBn ? 'ফ্রেন্ড আপডেট করা যায়নি।' : 'Could not update friend connection.');
      throw err;
    }
  };

  const handleToggleFollow = async (targetUid: string, currentlyFollowing: boolean) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    setErrorNotice(null);
    const nextState = !currentlyFollowing;
    setOptimisticFollows((prev) => ({ ...prev, [targetUid]: nextState }));
    try {
      await toggleFollowUser(fbUser, myProfile.username, targetUid, currentlyFollowing);
      showToast(
        currentlyFollowing
          ? isBn ? 'আনফলো করা হয়েছে।' : 'Unfollowed.'
          : isBn ? 'ফলো করা শুরু হয়েছে!' : 'Following!'
      );
    } catch (err) {
      console.error('Toggle follow failed:', err);
      setOptimisticFollows((prev) => {
        const next = { ...prev };
        delete next[targetUid];
        return next;
      });
      setErrorNotice(isBn ? 'ফলো স্ট্যাটাস আপডেট করা যায়নি।' : 'Could not update follow status.');
      throw err;
    }
  };

  const handleOpenMessage = async (targetUid: string, targetName: string) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    try {
      const chatId = await getOrCreateDirectChat(fbUser, targetUid, targetName);
      setActiveChatId(chatId);
      setInspectedProfileUid(null);
      setActiveTab('messenger');
    } catch (err) {
      console.error('Open chat failed:', err);
      setErrorNotice(isBn ? 'চ্যাট চালু করা যায়নি।' : 'Could not open message thread.');
    }
  };

  const handleReportItem = async (
    targetType: CommunityReport['targetType'],
    targetId: string,
    targetAuthorUid: string,
    excerpt: string,
    reason: string
  ) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    await submitCommunityReport(fbUser, myProfile.username, {
      targetType,
      targetId,
      targetAuthorUid,
      targetExcerpt: excerpt,
      reason,
    });
    showToast(
      isBn
        ? 'রিপোর্ট মডারেশন টিমে পাঠানো হয়েছে। ধন্যবাদ।'
        : 'Report submitted to Community Moderation.'
    );
  };

  const handleModerateTarget = async (
    targetType: CommunityReport['targetType'],
    targetId: string,
    status: CommunityModerationStatus,
    reportId: string
  ) => {
    await moderateCommunityContent(targetType, targetId, status);
    await updateCommunityReportStatus(reportId, 'resolved');
    showToast(isBn ? 'মডারেশন অ্যাকশন সম্পন্ন হয়েছে।' : 'Moderation action applied.');
  };

  const handleDismissReport = async (reportId: string) => {
    await updateCommunityReportStatus(reportId, 'dismissed');
  };

  const handleSetUserSuspended = async (uid: string, suspended: boolean) => {
    await adminSetUserSuspended(uid, suspended);
    showToast(
      suspended
        ? isBn ? 'ব্যবহারকারীকে সাসপেন্ড করা হয়েছে।' : 'User suspended.'
        : isBn ? 'সাসপেনশন প্রত্যাহার করা হয়েছে।' : 'User unsuspended.'
    );
  };

  const handleModerateGroupDirect = async (
    groupId: string,
    status: CommunityModerationStatus
  ) => {
    await moderateCommunityContent('group', groupId, status);
    showToast(isBn ? 'গ্রুপ স্ট্যাটাস আপডেট হয়েছে।' : 'Group status updated.');
  };

  const handleTogglePinPost = async (postId: string, nextPinned: boolean) => {
    await togglePinCommunityPost(postId, nextPinned);
  };

  const handleOpenAuthorProfile = (uid: string, fallbackName: string) => {
    if (!uid) return;
    if (uid === currentUid) {
      setInspectedProfileUid(null);
      setActiveTab('profile');
      return;
    }
    setInspectedFallbackName(fallbackName);
    setInspectedProfileUid(uid);
  };

  const handleSelectNavTab = (tab: CommunitySectionTab) => {
    setInspectedProfileUid(null);
    if (tab !== 'feed') setFeedHashtagFilter('');
    setActiveTab(tab);
  };

  const inspectedProfileObj = useMemo(() => {
    if (!inspectedProfileUid) return null;
    if (inspectedProfileUid === myProfile.uid) return myProfile;
    return (
      enrichedPublicProfiles.find((p) => p.uid === inspectedProfileUid) ||
      createDefaultCommunityProfile(
        inspectedProfileUid,
        inspectedFallbackName || 'ZIHNORA Scholar',
        null,
        'hsc',
        []
      )
    );
  }, [inspectedProfileUid, myProfile, enrichedPublicProfiles, inspectedFallbackName]);

  const navItems: {
    id: CommunitySectionTab;
    labelEn: string;
    labelBn: string;
    icon: React.ReactNode;
    badgeCount?: number;
  }[] = [
    { id: 'feed', labelEn: 'News Feed', labelBn: 'নিউজ ফিড', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'reels', labelEn: 'Reels', labelBn: 'রিলস', icon: <Clapperboard className="w-4 h-4" /> },
    {
      id: 'live',
      labelEn: 'Live',
      labelBn: 'লাইভ',
      icon: <Radio className="w-4 h-4" />,
      badgeCount: liveActiveCount,
    },
    { id: 'nasheed', labelEn: 'Nasheed', labelBn: 'নাশিদ', icon: <Music2 className="w-4 h-4" /> },
    {
      id: 'friends',
      labelEn: 'Friends',
      labelBn: 'বন্ধু ও ফলো',
      icon: <UserPlus className="w-4 h-4" />,
      badgeCount: pendingFriendReqCount,
    },
    {
      id: 'messenger',
      labelEn: 'Messenger',
      labelBn: 'মেসেঞ্জার',
      icon: <MessageCircle className="w-4 h-4" />,
      badgeCount: unreadChatsCount,
    },
    { id: 'groups', labelEn: 'Groups', labelBn: 'গ্রুপস', icon: <Users className="w-4 h-4" /> },
    { id: 'explore', labelEn: 'Explore', labelBn: 'এক্সপ্লোর', icon: <Compass className="w-4 h-4" /> },
    { id: 'qa', labelEn: 'Ask & Learn', labelBn: 'প্রশ্ন ও উত্তর', icon: <HelpCircle className="w-4 h-4" /> },
    { id: 'challenges', labelEn: 'Challenges', labelBn: 'চ্যালেঞ্জ', icon: <Target className="w-4 h-4" /> },
    { id: 'leaderboard', labelEn: 'Leaderboard', labelBn: 'লিডারবোর্ড', icon: <Trophy className="w-4 h-4" /> },
    { id: 'home', labelEn: 'Hub Overview', labelBn: 'ওভারভিউ', icon: <Home className="w-4 h-4" /> },
    {
      id: 'notifications',
      labelEn: 'Notifications',
      labelBn: 'নোটিফিকেশন',
      icon:
        quietMode || focusSessionBlockingActive ? (
          <BellOff className="w-4 h-4" />
        ) : (
          <Bell className="w-4 h-4" />
        ),
      badgeCount: unreadNotificationsCount,
    },
    { id: 'profile', labelEn: 'My Profile', labelBn: 'প্রোফাইল', icon: <UserIcon className="w-4 h-4" /> },
    ...(isAdmin
      ? [
          {
            id: 'moderation' as CommunitySectionTab,
            labelEn: 'Admin',
            labelBn: 'মডারেশন',
            icon: <ShieldAlert className="w-4 h-4" />,
            badgeCount: pendingReportsCount,
          },
        ]
      : []),
  ];

  // Decide when right sidebar is useful (feed / explore / home / challenges)
  const showRightSidebar =
    !inspectedProfileObj &&
    (activeTab === 'feed' ||
      activeTab === 'home' ||
      activeTab === 'explore' ||
      activeTab === 'challenges');

  return (
    <div className="space-y-4 pb-24 lg:pb-6">
      {/* Clean ZIHNORA Social Top Bar */}
      <header
        className="px-1 pt-1 pb-3 space-y-2.5 border-b"
        style={{ borderColor: 'var(--fm-line)' }}
      >
        <div className="flex items-center justify-between gap-3 min-w-0">
          <button
            type="button"
            onClick={() => handleSelectNavTab('feed')}
            className="flex items-center gap-2 text-left cursor-pointer min-w-0 shrink hover:opacity-90 transition-opacity"
          >
            <ZihnoraSocialLogo size="sm" isBn={isBn} />
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {liveActiveCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const firstLive = lives.find((l) => isLiveSessionActive(l));
                  if (firstLive) setInitialLiveRoomId(firstLive.id);
                  handleSelectNavTab('live');
                }}
                className="px-2.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                title={isBn ? 'চলমান লাইভ দেখুন' : 'Watch active Live Stream'}
              >
                <Radio className="w-3.5 h-3.5" />
                <span className="tabular-nums">LIVE · {liveActiveCount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelectNavTab('explore')}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--fm-surface)]"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Search"
              title={isBn ? 'খুঁজুন' : 'Search'}
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleSelectNavTab('messenger')}
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--fm-surface)]"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Messenger"
              title={isBn ? 'মেসেঞ্জার' : 'Messenger'}
            >
              <MessageCircle className="w-4 h-4" />
              {unreadChatsCount > 0 && (
                <span
                  className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold tabular-nums flex items-center justify-center"
                  style={{ background: 'var(--fm-accent)', color: '#fff' }}
                >
                  {unreadChatsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectNavTab('notifications')}
              className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-[var(--fm-surface)]"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Notifications"
              title={isBn ? 'নোটিফিকেশন' : 'Notifications'}
            >
              {quietMode || focusSessionBlockingActive ? (
                <BellOff className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
              ) : (
                <Bell className="w-4 h-4" />
              )}
              {unreadNotificationsCount > 0 && (
                <span
                  className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-bold tabular-nums flex items-center justify-center"
                  style={{ background: 'var(--fm-gold)', color: '#111' }}
                >
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {!isSignedIn ? (
              <button
                type="button"
                onClick={onRequestSignIn}
                className="fm-btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ml-0.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isBn ? 'সাইন-ইন' : 'Sign In'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSelectNavTab('profile')}
                className="ml-0.5 w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold cursor-pointer shrink-0 ring-1 ring-[var(--fm-line)]"
                style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                aria-label="Profile"
                title={myProfile.username}
              >
                {myProfile.avatarUrl ? (
                  <SocialMediaImage src={myProfile.avatarUrl} alt={myProfile.username} className="w-full h-full object-cover" />
                ) : (
                  myProfile.username.charAt(0).toUpperCase()
                )}
              </button>
            )}
          </div>
        </div>

        {/* Scrollable top tab bar on small/tablet screens */}
        <nav
          aria-label="ZIHNORA Social sections"
          className="flex lg:hidden items-center gap-1.5 overflow-x-auto pt-2 border-t pb-0.5"
          style={{ borderColor: 'var(--fm-line)' }}
        >
          {navItems.map((tab) => {
            const active = !inspectedProfileObj && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectNavTab(tab.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--fm-accent)' : 'transparent',
                  color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {tab.icon}
                <span>{isBn ? tab.labelBn : tab.labelEn}</span>
                {typeof tab.badgeCount === 'number' && tab.badgeCount > 0 && (
                  <span
                    className="ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums"
                    style={{
                      background: tab.id === 'moderation' ? 'rgba(255,107,107,0.18)' : 'var(--fm-surface-2)',
                      color: tab.id === 'moderation' ? 'var(--fm-red)' : 'var(--fm-gold)',
                    }}
                  >
                    {tab.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {errorNotice && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3"
          style={{
            background: 'var(--fm-surface)',
            borderColor: 'var(--fm-red)',
            color: 'var(--fm-red)',
          }}
        >
          <span className="inline-flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setErrorNotice(null)}
            className="cursor-pointer opacity-75 hover:opacity-100"
            aria-label="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Non-intrusive toast confirmation */}
      {statusNotice && !quietMode && !focusSessionBlockingActive && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3"
          style={{
            background: 'var(--fm-surface)',
            borderColor: 'var(--fm-green)',
            color: 'var(--fm-green)',
          }}
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{statusNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="cursor-pointer opacity-75 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3-Column Desktop Social Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Navigation Column (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3 space-y-3 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto overscroll-contain pr-0.5">
          {/* Quick Profile Spotlight Card */}
          <button
            type="button"
            onClick={() => handleSelectNavTab('profile')}
            className="w-full fm-feed-card overflow-hidden text-left cursor-pointer transition-all hover:border-[var(--fm-accent)]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fm-accent)]/60 rounded-[22px] group"
          >
            <div
              className="h-16 w-full relative overflow-hidden"
              style={{
                background:
                  'linear-gradient(125deg, color-mix(in srgb, var(--fm-accent) 34%, transparent), color-mix(in srgb, var(--fm-cyan) 24%, transparent), color-mix(in srgb, var(--fm-violet) 18%, var(--fm-surface-2)))',
              }}
            >
              {myProfile.coverUrl && (
                <SocialMediaImage
                  src={myProfile.coverUrl}
                  alt={myProfile.username}
                  className="w-full h-full object-cover"
                />
              )}
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-8"
                style={{
                  background: 'linear-gradient(to top, rgba(6, 12, 24, 0.55), transparent)',
                }}
              />
            </div>
            <div className="px-3.5 pb-3 -mt-6 flex items-end gap-3 relative z-10">
              <div
                className="w-12 h-12 rounded-full overflow-hidden border-2 flex items-center justify-center font-social-display font-bold shrink-0 shadow-md ring-2 ring-[var(--fm-accent)]/25"
                style={{
                  background: 'var(--fm-surface-2)',
                  borderColor: 'var(--fm-surface)',
                  color: 'var(--fm-accent)',
                }}
              >
                {myProfile.avatarUrl ? (
                  <SocialMediaImage
                    src={myProfile.avatarUrl}
                    alt={myProfile.username}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  myProfile.username.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1 pt-6">
                <div className="font-social-display text-sm font-bold truncate group-hover:underline" style={{ color: 'var(--fm-text)' }}>
                  {myProfile.username}
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                  @{myProfile.handle}
                </div>
              </div>
            </div>
            <div
              className="px-3.5 py-2.5 border-t flex items-center flex-wrap gap-x-2 gap-y-1 text-[11px] tabular-nums"
              style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}
            >
              <span>
                <span className="font-semibold" style={{ color: 'var(--fm-text)' }}>
                  {friendUids.length}
                </span>{' '}
                {isBn ? 'বন্ধু' : 'friends'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  {effectiveFollows.filter((f) => f.followingUid === currentUid).length}
                </span>{' '}
                {isBn ? 'ফলোয়ার' : 'followers'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold" style={{ color: 'var(--fm-accent)' }}>
                  {myProfile.postsCount}
                </span>{' '}
                {isBn ? 'পোস্ট' : 'posts'}
              </span>
            </div>
          </button>

          {/* Left Nav Items — Organized into 3 clear scannable sections */}
          <nav
            aria-label="Desktop Social Navigation"
            className="fm-card p-2 space-y-2"
          >
            {(
              [
                {
                  key: 'media',
                  labelEn: 'Feed & Media',
                  labelBn: 'ফিড ও মিডিয়া',
                  ids: ['feed', 'reels', 'live', 'nasheed'] as CommunitySectionTab[],
                },
                {
                  key: 'connect',
                  labelEn: 'Connect',
                  labelBn: 'যোগাযোগ',
                  ids: ['friends', 'messenger', 'groups', 'explore'] as CommunitySectionTab[],
                },
                {
                  key: 'learn',
                  labelEn: 'Learning & You',
                  labelBn: 'শেখা ও প্রোফাইল',
                  ids: ['qa', 'challenges', 'leaderboard', 'home', 'notifications', 'profile', 'moderation'] as CommunitySectionTab[],
                },
              ]
            ).map((group, groupIdx) => {
              const items = group.ids
                .map((id) => navItems.find((item) => item.id === id))
                .filter((item): item is (typeof navItems)[number] => Boolean(item));
              if (items.length === 0) return null;
              return (
                <div
                  key={group.key}
                  className={groupIdx > 0 ? 'pt-2 border-t space-y-0.5' : 'space-y-0.5'}
                  style={groupIdx > 0 ? { borderColor: 'var(--fm-line)' } : undefined}
                >
                  <div
                    className="px-3 pt-0.5 pb-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--fm-muted)' }}
                  >
                    {isBn ? group.labelBn : group.labelEn}
                  </div>
                  {items.map((tab) => {
                    const active = !inspectedProfileObj && activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleSelectNavTab(tab.id)}
                        className="relative w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-all hover:bg-[var(--fm-surface-2)]"
                        style={{
                          background: active
                            ? 'linear-gradient(95deg, var(--fm-accent-soft), color-mix(in srgb, var(--fm-cyan) 10%, transparent))'
                            : undefined,
                          color: active ? 'var(--fm-accent)' : 'var(--fm-text)',
                          boxShadow: active
                            ? 'inset 0 0 0 1px color-mix(in srgb, var(--fm-accent) 26%, transparent)'
                            : undefined,
                        }}
                      >
                        <span className="inline-flex items-center gap-2.5 min-w-0">
                          <span style={{ color: active ? 'var(--fm-accent)' : 'var(--fm-muted)' }}>
                            {tab.icon}
                          </span>
                          <span className="truncate">{isBn ? tab.labelBn : tab.labelEn}</span>
                        </span>
                        {typeof tab.badgeCount === 'number' && tab.badgeCount > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0"
                            style={{
                              background:
                                tab.id === 'moderation' ? 'rgba(255,107,107,0.18)' : tab.id === 'live' ? '#dc2626' : 'var(--fm-accent)',
                              color: tab.id === 'moderation' ? 'var(--fm-red)' : '#fff',
                            }}
                          >
                            {tab.badgeCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Center Main Content */}
        <main className={showRightSidebar ? 'lg:col-span-6 space-y-4' : 'lg:col-span-9 space-y-4'}>
          {inspectedProfileObj ? (
            <CommunityProfileView
              language={language}
              fbUser={fbUser}
              isSignedIn={isSignedIn}
              currentUid={currentUid}
              profile={inspectedProfileObj}
              isOwnProfile={inspectedProfileObj.uid === currentUid}
              allProfiles={enrichedPublicProfiles}
              posts={enrichedPosts.filter((p) => p.moderationStatus === 'active')}
              friendRequests={friendRequests}
              follows={effectiveFollows}
              blockedUserIds={privatePrefs.blockedUserIds}
              mutedUserIds={privatePrefs.mutedUserIds || []}
              onBack={() => setInspectedProfileUid(null)}
              onSaveProfile={persistOwnProfile}
              onUnblockUser={handleUnblockUser}
              onUnmuteUser={handleUnmuteUser}
              onSendFriendRequest={handleSendFriendRequest}
              onRespondFriendRequest={handleRespondFriendRequest}
              onCancelOrRemoveFriend={handleCancelOrRemoveFriend}
              onToggleFollow={handleToggleFollow}
              onOpenMessage={handleOpenMessage}
              onOpenUserProfile={handleOpenAuthorProfile}
              onReportProfile={(uid, name, reason) =>
                handleReportItem('profile', uid, uid, `${name} profile`, reason)
              }
              onStatusToast={showToast}
            />
          ) : (
            <>
              <LiveUploadQueueBanner
                language={language}
                fbUser={fbUser}
                myProfile={myProfile}
                onStatusToast={showToast}
                onOpenFeedTab={() => handleSelectNavTab('feed')}
              />
              {activeTab === 'feed' && (
                <CommunityFeedView
                  language={language}
                  fbUser={fbUser}
                  isSignedIn={isSignedIn}
                  isAdmin={isAdmin}
                  currentUid={currentUid}
                  myProfile={myProfile}
                  todayFocusMinutes={todayFocusMinutes}
                  streakDays={streakDays}
                  posts={enrichedPosts.filter((p) => p.moderationStatus === 'active' || isAdmin)}
                  allPostsForShareLookup={enrichedPosts}
                  comments={comments.filter((c) => c.moderationStatus === 'active')}
                  reactions={effectiveReactions}
                  pollVotes={pollVotes}
                  stories={stories}
                  groups={socialGroups}
                  friendUids={friendUids}
                  followingUids={followingUids}
                  bookmarkedPostIds={privatePrefs.bookmarkedPostIds}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  mutedUserIds={privatePrefs.mutedUserIds || []}
                  publicProfiles={enrichedPublicProfiles}
                  nasheedTracks={allNasheedTracks}
                  lives={lives}
                  initialHashtagFilter={feedHashtagFilter}
                  onOpenLiveRoom={(liveId) => {
                    setInitialLiveRoomId(liveId);
                    handleSelectNavTab('live');
                  }}
                  onRequestSignIn={onRequestSignIn}
                  onStatusToast={showToast}
                  onCreatePost={handleCreatePost}
                  onUpdatePost={handleUpdatePost}
                  onDeletePost={handleDeletePost}
                  onSetReaction={handleSetReaction}
                  onVotePoll={handleVotePoll}
                  onToggleBookmark={handleToggleBookmark}
                  onCreateComment={handleCreateComment}
                  onEditComment={handleEditComment}
                  onDeleteComment={handleDeleteComment}
                  onReportItem={handleReportItem}
                  onBlockUser={handleBlockUser}
                  onMuteUser={handleMuteUser}
                  onTogglePinPost={handleTogglePinPost}
                  onOpenAuthorProfile={handleOpenAuthorProfile}
                  onToggleFollow={handleToggleFollow}
                />
              )}

              {activeTab === 'reels' && (
                <SocialReelsView
                  language={language}
                  fbUser={fbUser}
                  isSignedIn={isSignedIn}
                  isAdmin={isAdmin}
                  currentUid={currentUid}
                  myProfile={myProfile}
                  posts={enrichedPosts.filter((p) => p.moderationStatus === 'active' || isAdmin)}
                  comments={comments.filter((c) => c.moderationStatus === 'active')}
                  reactions={effectiveReactions}
                  followingUids={followingUids}
                  nasheedTracks={allNasheedTracks}
                  onRequestSignIn={onRequestSignIn}
                  onStatusToast={showToast}
                  onCreatePost={handleCreatePost}
                  onDeletePost={handleDeletePost}
                  onSetReaction={handleSetReaction}
                  onCreateComment={handleCreateComment}
                  onToggleFollow={handleToggleFollow}
                  onOpenAuthorProfile={handleOpenAuthorProfile}
                />
              )}

              {activeTab === 'live' && (
                <SocialLiveView
                  language={language}
                  fbUser={fbUser}
                  isSignedIn={isSignedIn}
                  isAdmin={isAdmin}
                  myProfile={myProfile}
                  lives={lives}
                  initialLiveId={initialLiveRoomId}
                  initialInviteCode={initialLiveInviteCode}
                  onConsumeInitialLiveId={() => {
                    setInitialLiveRoomId(null);
                    setInitialLiveInviteCode('');
                  }}
                  onCreatePost={handleCreatePostWithId}
                  onOpenFeedTab={() => handleSelectNavTab('feed')}
                  onRequestSignIn={onRequestSignIn}
                  onStatusToast={showToast}
                />
              )}

              {activeTab === 'nasheed' && (
                <SocialNasheedView
                  language={language}
                  fbUser={fbUser}
                  isAdmin={isAdmin}
                  myProfile={myProfile}
                  tracks={allNasheedTracks}
                  currentTrack={currentNasheed}
                  isPlaying={nasheedPlaying}
                  currentTime={nasheedTime}
                  duration={nasheedDuration}
                  volume={nasheedVolume}
                  muted={nasheedMuted}
                  loopOne={nasheedLoop}
                  shuffle={nasheedShuffle}
                  favoriteIds={nasheedFavIds}
                  audioError={nasheedError}
                  onSelectTrack={handleSelectNasheed}
                  onTogglePlay={() => setNasheedPlaying((p) => !p)}
                  onPrev={handlePrevNasheed}
                  onNext={handleNextNasheed}
                  onSeek={(sec) => {
                    if (audioRef.current) audioRef.current.currentTime = sec;
                    setNasheedTime(sec);
                  }}
                  onVolumeChange={(val) => {
                    setNasheedVolume(val);
                    if (val > 0 && nasheedMuted) setNasheedMuted(false);
                  }}
                  onToggleMute={() => setNasheedMuted((m) => !m)}
                  onToggleLoop={() => setNasheedLoop((l) => !l)}
                  onToggleShuffle={() => setNasheedShuffle((s) => !s)}
                  onToggleFavorite={handleToggleNasheedFav}
                  onRequestSignIn={onRequestSignIn}
                  onStatusToast={showToast}
                />
              )}

              {activeTab === 'friends' && (
                <SocialFriendsView
                  language={language}
                  isSignedIn={isSignedIn}
                  currentUid={currentUid}
                  myProfile={myProfile}
                  profiles={enrichedPublicProfiles}
                  friendRequests={friendRequests}
                  follows={effectiveFollows}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  onRequestSignIn={onRequestSignIn}
                  onSendFriendRequest={handleSendFriendRequest}
                  onRespondFriendRequest={handleRespondFriendRequest}
                  onCancelOrRemoveFriend={handleCancelOrRemoveFriend}
                  onToggleFollow={handleToggleFollow}
                  onOpenMessage={handleOpenMessage}
                  onOpenUserProfile={handleOpenAuthorProfile}
                />
              )}

              {activeTab === 'messenger' && (
                <SocialMessengerView
                  language={language}
                  fbUser={fbUser}
                  myProfile={myProfile}
                  profiles={enrichedPublicProfiles}
                  chats={chats}
                  activeChatId={activeChatId}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  onSelectChat={setActiveChatId}
                  onOpenUserProfile={handleOpenAuthorProfile}
                  onStartCall={handleStartDirectCall}
                  onRequestSignIn={onRequestSignIn}
                  onStatusToast={showToast}
                />
              )}

              {activeTab === 'groups' && (
                <CommunityGroupsView
                  language={language}
                  fbUser={fbUser}
                  isSignedIn={isSignedIn}
                  isAdmin={isAdmin}
                  currentUid={currentUid}
                  myProfile={myProfile}
                  todayFocusMinutes={todayFocusMinutes}
                  streakDays={streakDays}
                  publicProfiles={enrichedPublicProfiles}
                  socialGroups={socialGroups}
                  posts={enrichedPosts.filter((p) => p.moderationStatus === 'active' || isAdmin)}
                  comments={comments.filter((c) => c.moderationStatus === 'active')}
                  reactions={effectiveReactions}
                  pollVotes={pollVotes}
                  questions={enrichedQuestions.filter((q) => q.moderationStatus === 'active')}
                  bookmarkedPostIds={privatePrefs.bookmarkedPostIds}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  mutedUserIds={privatePrefs.mutedUserIds || []}
                  friendUids={friendUids}
                  followingUids={followingUids}
                  onRequestSignIn={onRequestSignIn}
                  onStatusToast={showToast}
                  onToggleJoinSubjectGroup={handleToggleJoinGroup}
                  onCreatePost={handleCreatePost}
                  onUpdatePost={handleUpdatePost}
                  onDeletePost={handleDeletePost}
                  onSetReaction={handleSetReaction}
                  onVotePoll={handleVotePoll}
                  onToggleBookmark={handleToggleBookmark}
                  onCreateComment={handleCreateComment}
                  onEditComment={handleEditComment}
                  onDeleteComment={handleDeleteComment}
                  onReportItem={handleReportItem}
                  onBlockUser={handleBlockUser}
                  onMuteUser={handleMuteUser}
                  onTogglePinPost={handleTogglePinPost}
                  onCreateGroupQuestion={handleCreateQuestion}
                  onNavigateToQA={() => handleSelectNavTab('qa')}
                  onOpenAuthorProfile={handleOpenAuthorProfile}
                  onToggleFollow={handleToggleFollow}
                />
              )}

              {activeTab === 'explore' && (
                <SocialExploreView
                  language={language}
                  currentUid={currentUid}
                  profiles={enrichedPublicProfiles}
                  posts={enrichedPosts.filter((p) => p.moderationStatus === 'active')}
                  groups={socialGroups}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  onOpenUserProfile={handleOpenAuthorProfile}
                  onSelectHashtagForFeed={(tag) => {
                    setFeedHashtagFilter(tag);
                    setActiveTab('feed');
                  }}
                  onNavigateGroups={() => handleSelectNavTab('groups')}
                />
              )}

              {activeTab === 'home' && (
                <CommunityHomeView
                  language={language}
                  isSignedIn={isSignedIn}
                  quietMode={quietMode}
                  focusSessionBlockingActive={focusSessionBlockingActive}
                  todayFocusMinutes={todayFocusMinutes}
                  streakDays={streakDays}
                  myProfile={myProfile}
                  posts={enrichedPosts.filter((p) => p.moderationStatus === 'active')}
                  questions={enrichedQuestions.filter((q) => q.moderationStatus === 'active')}
                  publicProfiles={enrichedPublicProfiles}
                  onNavigateSection={handleSelectNavTab}
                  onToggleQuietMode={handleToggleQuietMode}
                  onOpenUserProfile={(p) => handleOpenAuthorProfile(p.uid, p.username)}
                />
              )}

              {activeTab === 'qa' && (
                <CommunityQAView
                  language={language}
                  isSignedIn={isSignedIn}
                  isAdmin={isAdmin}
                  currentUid={currentUid}
                  questions={enrichedQuestions.filter((q) => q.moderationStatus === 'active')}
                  answers={enrichedAnswers.filter((a) => a.moderationStatus === 'active')}
                  comments={comments.filter((c) => c.moderationStatus === 'active')}
                  reactions={effectiveReactions}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  onCreateQuestion={handleCreateQuestion}
                  onCreateAnswer={handleCreateAnswer}
                  onReplyToAnswer={handleReplyToAnswer}
                  onToggleHelpfulVote={handleToggleHelpfulVote}
                  onMarkMostHelpful={handleMarkMostHelpful}
                  onReportItem={handleReportItem}
                />
              )}

              {activeTab === 'challenges' && (
                <CommunityChallengesView
                  language={language}
                  isSignedIn={isSignedIn}
                  todayDateKey={todayDateKey}
                  todayFocusMinutes={todayFocusMinutes}
                  myProfile={myProfile}
                  publicProfiles={enrichedPublicProfiles}
                  onJoinOrLeaveChallenge={handleJoinOrLeaveChallenge}
                  onCheckInChallenge={handleCheckInChallenge}
                />
              )}

              {activeTab === 'leaderboard' && (
                <CommunityLeaderboardView
                  language={language}
                  currentUid={currentUid}
                  myProfile={myProfile}
                  publicProfiles={enrichedPublicProfiles}
                  scholarRows={scholarRows}
                  onOpenUserProfile={(p) => handleOpenAuthorProfile(p.uid, p.username)}
                />
              )}

              {activeTab === 'notifications' && (
                <CommunityNotificationsView
                  language={language}
                  isSignedIn={isSignedIn}
                  focusSessionBlockingActive={focusSessionBlockingActive}
                  notifications={notifications}
                  prefs={privatePrefs.notificationPrefs}
                  onUpdatePrefs={handleUpdatePrefs}
                  onMarkRead={markCommunityNotificationRead}
                  onMarkAllRead={() =>
                    markAllCommunityNotificationsRead(
                      notifications.filter((n) => !n.read).map((n) => n.id)
                    )
                  }
                  onNavigateTarget={handleSelectNavTab}
                />
              )}

              {activeTab === 'profile' && (
                <CommunityProfileView
                  language={language}
                  fbUser={fbUser}
                  isSignedIn={isSignedIn}
                  currentUid={currentUid}
                  profile={myProfile}
                  isOwnProfile={true}
                  allProfiles={enrichedPublicProfiles}
                  posts={enrichedPosts.filter((p) => p.moderationStatus === 'active')}
                  friendRequests={friendRequests}
                  follows={effectiveFollows}
                  blockedUserIds={privatePrefs.blockedUserIds}
                  mutedUserIds={privatePrefs.mutedUserIds || []}
                  onSaveProfile={persistOwnProfile}
                  onUnblockUser={handleUnblockUser}
                  onUnmuteUser={handleUnmuteUser}
                  onSendFriendRequest={handleSendFriendRequest}
                  onRespondFriendRequest={handleRespondFriendRequest}
                  onCancelOrRemoveFriend={handleCancelOrRemoveFriend}
                  onToggleFollow={handleToggleFollow}
                  onOpenMessage={handleOpenMessage}
                  onOpenUserProfile={handleOpenAuthorProfile}
                  onReportProfile={(uid, name, reason) =>
                    handleReportItem('profile', uid, uid, `${name} profile`, reason)
                  }
                  onStatusToast={showToast}
                />
              )}

              {activeTab === 'moderation' && isAdmin && (
                <CommunityModerationView
                  language={language}
                  reports={reports}
                  profiles={enrichedPublicProfiles}
                  posts={posts}
                  stories={stories}
                  groups={socialGroups}
                  guidelines={guidelines}
                  onModerateTarget={handleModerateTarget}
                  onDismissReport={handleDismissReport}
                  onSetUserSuspended={handleSetUserSuspended}
                  onModerateGroupDirect={handleModerateGroupDirect}
                  onStatusToast={showToast}
                />
              )}
            </>
          )}
        </main>

        {/* Right Sidebar (Desktop Widgets) */}
        {showRightSidebar && (
          <aside className="hidden lg:block lg:col-span-3 space-y-3.5 lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto overscroll-contain pr-0.5">
            {/* Online Friends */}
            <div className="fm-feed-card p-4 space-y-2.5">
              <div className="flex items-center justify-between pb-1">
                <h3 className="font-social-display text-xs font-extrabold tracking-wide" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'অনলাইন বন্ধু' : 'Online Friends'}
                </h3>
                <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--fm-green)' }}>
                  {onlineFriends.length} {isBn ? 'সক্রিয়' : 'online'}
                </span>
              </div>
              {onlineFriends.length === 0 ? (
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                  {isBn
                    ? 'এই মুহূর্তে কোনো বন্ধু সক্রিয় নেই।'
                    : 'No friends active right now.'}
                </p>
              ) : (
                <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                  {onlineFriends.slice(0, 6).map((f) => (
                    <button
                      key={f.uid}
                      type="button"
                      onClick={() => handleOpenMessage(f.uid, f.username)}
                      className="w-full py-2 first:pt-0.5 last:pb-0.5 px-1.5 -mx-1.5 rounded-lg flex items-center gap-2.5 text-left cursor-pointer transition-colors hover:bg-[var(--fm-surface-2)]"
                      style={{ borderColor: 'var(--fm-line)' }}
                    >
                      <div className="relative shrink-0">
                        <div
                          className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-[11px] font-bold"
                          style={{ background: 'var(--fm-surface-2)', color: 'var(--fm-text)' }}
                        >
                          {f.avatarUrl ? (
                            <SocialMediaImage
                              src={f.avatarUrl}
                              alt={f.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            f.username.charAt(0).toUpperCase()
                          )}
                        </div>
                        <span
                          className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
                          style={{ background: 'var(--fm-green)', borderColor: 'var(--fm-surface)' }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-social-display text-xs font-semibold truncate" style={{ color: 'var(--fm-text)' }}>
                          {f.username}
                        </div>
                        <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
                          {isBn ? 'মেসেজ পাঠান' : 'Message'}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Suggested Friends */}
            {suggestedFriends.length > 0 && (
              <div className="fm-feed-card p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-social-display text-xs font-extrabold tracking-wide" style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'প্রস্তাবিত বন্ধু' : 'People You May Know'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleSelectNavTab('friends')}
                    className="text-[11px] font-semibold cursor-pointer hover:underline whitespace-nowrap"
                    style={{ color: 'var(--fm-accent)' }}
                  >
                    {isBn ? 'সব দেখুন' : 'See all'}
                  </button>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                  {suggestedFriends.map((p) => (
                    <div
                      key={p.uid}
                      className="py-2.5 first:pt-1 last:pb-0.5 flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--fm-line)' }}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenAuthorProfile(p.uid, p.username)}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer group"
                      >
                        <div
                          className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center text-[11px] font-bold shrink-0"
                          style={{ background: 'var(--fm-surface-2)', color: 'var(--fm-text)' }}
                        >
                          {p.avatarUrl ? (
                            <SocialMediaImage
                              src={p.avatarUrl}
                              alt={p.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            p.username.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate group-hover:underline" style={{ color: 'var(--fm-text)' }}>
                            {p.username}
                          </div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                            @{p.handle}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendFriendRequest(p.uid)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold leading-normal inline-flex items-center gap-1 shrink-0 cursor-pointer transition-opacity hover:opacity-85 whitespace-nowrap"
                        style={{ background: 'var(--fm-accent-soft)', color: 'var(--fm-accent)' }}
                      >
                        <UserPlus className="w-3 h-3 shrink-0" />
                        <span>{isBn ? 'অ্যাড' : 'Add'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Trending Hashtags — Clean typographic list rows */}
            {trendingHashtags.length > 0 && (
              <div className="fm-feed-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-social-display text-xs font-extrabold tracking-wide flex items-center gap-1.5" style={{ color: 'var(--fm-text)' }}>
                    <Hash className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                    <span>{isBn ? 'ট্রেন্ডিং টপিক' : 'Trending Topics'}</span>
                  </h3>
                  {feedHashtagFilter && (
                    <button
                      type="button"
                      onClick={() => setFeedHashtagFilter('')}
                      className="text-[10px] font-semibold cursor-pointer hover:underline"
                      style={{ color: 'var(--fm-muted)' }}
                    >
                      {isBn ? 'ক্লিয়ার' : 'Clear'}
                    </button>
                  )}
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--fm-line)' }}>
                  {trendingHashtags.map(([tag, count]) => {
                    const isActive = feedHashtagFilter.replace(/^#/, '').toLowerCase() === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          setFeedHashtagFilter(isActive ? '' : `#${tag}`);
                          setActiveTab('feed');
                        }}
                        className="w-full py-2 first:pt-1 last:pb-0.5 px-1.5 -mx-1.5 rounded-lg flex items-center justify-between gap-2 text-left cursor-pointer transition-colors hover:bg-[var(--fm-surface-2)]"
                        style={{
                          borderColor: 'var(--fm-line)',
                          background: isActive ? 'var(--fm-accent-soft)' : undefined,
                        }}
                      >
                        <span
                          className="text-xs font-semibold truncate"
                          style={{ color: isActive ? 'var(--fm-accent)' : 'var(--fm-cyan)' }}
                        >
                          #{tag}
                        </span>
                        <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--fm-muted)' }}>
                          {count} {isBn ? 'টি' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Focus Mode & Guidelines */}
            <div className="fm-feed-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-social-display text-xs font-extrabold tracking-wide" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'কমিউনিটি গাইডলাইন' : 'Community Rules'}
                </h3>
                <button
                  type="button"
                  onClick={handleToggleQuietMode}
                  className="text-[11px] font-semibold cursor-pointer hover:underline whitespace-nowrap"
                  style={{ color: quietMode ? 'var(--fm-cyan)' : 'var(--fm-muted)' }}
                >
                  {quietMode
                    ? isBn ? 'কোয়ায়েট অন' : 'Quiet On'
                    : isBn ? 'কোয়ায়েট অফ' : 'Quiet Off'}
                </button>
              </div>
              <ol className="space-y-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {(isBn ? guidelines.bn : guidelines.en).slice(0, 4).map((rule, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="tabular-nums font-bold shrink-0" style={{ color: 'var(--fm-accent)' }}>
                      {idx + 1}.
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        )}
      </div>

      {/* Hidden Persistent Nasheed Audio Element */}
      <audio
        ref={audioRef}
        preload="none"
        onTimeUpdate={(e) => setNasheedTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setNasheedDuration(e.currentTarget.duration || 0)}
        onEnded={() => {
          if (!nasheedLoop) handleNextNasheed();
        }}
        onError={() => {
          setNasheedPlaying(false);
          setNasheedError(
            isBn
              ? 'অডিও স্ট্রিম লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন বা অন্য ট্র্যাক চালান।'
              : 'Could not load this audio stream. Please try another track.'
          );
        }}
      />

      {/* Persistent Mini-Player when browsing other Community tabs */}
      {currentNasheed &&
        activeTab !== 'nasheed' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed bottom-20 lg:bottom-4 right-3 left-3 sm:left-auto sm:w-80 z-[70] rounded-2xl border px-3 py-2.5 flex items-center gap-2.5 shadow-2xl backdrop-blur-md"
            style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-accent)' }}
          >
            <button
              type="button"
              onClick={() => setNasheedPlaying((p) => !p)}
              className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 cursor-pointer"
              aria-label={nasheedPlaying ? 'Pause nasheed' : 'Play nasheed'}
            >
              {nasheedPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5 fill-white" />}
            </button>
            <button
              type="button"
              onClick={() => handleSelectNavTab('nasheed')}
              className="flex-1 min-w-0 text-left cursor-pointer"
            >
              <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>
                {currentNasheed.title}
              </div>
              <div className="text-[10px] truncate" style={{ color: 'var(--fm-muted)' }}>
                {currentNasheed.artist}
              </div>
            </button>
            <button
              type="button"
              onClick={handleNextNasheed}
              className="p-1.5 cursor-pointer"
              style={{ color: 'var(--fm-text)' }}
              aria-label="Next track"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setNasheedPlaying(false);
                setNasheedTrackId(null);
              }}
              className="p-1.5 cursor-pointer"
              style={{ color: 'var(--fm-muted)' }}
              aria-label="Close mini-player"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>,
          document.body
        )}

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Social Quick Bar"
        className="lg:hidden fixed bottom-2.5 left-2.5 right-2.5 z-[60] rounded-2xl border px-1.5 py-1.5 flex items-center justify-around shadow-2xl backdrop-blur-xs"
        style={{
          background: 'color-mix(in srgb, var(--fm-surface) 94%, transparent)',
          borderColor: 'var(--fm-line-strong)',
        }}
      >
        {(
          [
            { id: 'feed', label: isBn ? 'ফিড' : 'Feed', icon: <MessageSquare className="w-4 h-4" /> },
            { id: 'reels', label: isBn ? 'রিলস' : 'Reels', icon: <Clapperboard className="w-4 h-4" /> },
            {
              id: 'live',
              label: isBn ? 'লাইভ' : 'Live',
              icon: <Radio className="w-4 h-4" />,
              badge: liveActiveCount,
            },
            { id: 'nasheed', label: isBn ? 'নাশিদ' : 'Nasheed', icon: <Music2 className="w-4 h-4" /> },
            {
              id: 'friends',
              label: isBn ? 'বন্ধু' : 'Friends',
              icon: <UserPlus className="w-4 h-4" />,
              badge: pendingFriendReqCount,
            },
            {
              id: 'messenger',
              label: isBn ? 'চ্যাট' : 'Chat',
              icon: <MessageCircle className="w-4 h-4" />,
              badge: unreadChatsCount,
            },
          ] as const
        ).map((item) => {
          const active = !inspectedProfileObj && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNavTab(item.id)}
              className="relative px-2.5 py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-bold cursor-pointer transition-all"
              style={{
                color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                background: active ? 'var(--fm-accent-soft)' : 'transparent',
              }}
            >
              {item.icon}
              <span>{item.label}</span>
              {'badge' in item && typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className="absolute top-0 right-1 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                  style={{
                    background: item.id === 'live' ? '#ef4444' : 'var(--fm-accent)',
                    color: '#fff',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Incoming 1-on-1 Audio/Video Call Ring Banner */}
      {incomingCall &&
        !activeDirectCall &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed top-4 left-3 right-3 sm:left-auto sm:right-5 sm:w-80 z-[210] rounded-2xl border p-4 shadow-2xl backdrop-blur-md flex items-center justify-between gap-3"
            style={{
              background: 'var(--fm-surface)',
              borderColor: 'var(--fm-green)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0 animate-pulse"
                style={{ borderColor: 'var(--fm-green)', background: 'var(--fm-accent-soft)' }}
              >
                {incomingCall.fromAvatar ? (
                  <SocialMediaImage
                    src={incomingCall.fromAvatar}
                    alt={incomingCall.fromName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  incomingCall.fromName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                  {incomingCall.fromName}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--fm-green)' }}>
                  {incomingCall.mode === 'video'
                    ? isBn ? 'ইনকামিং ভিডিও কল...' : 'Incoming video call...'
                    : isBn ? 'ইনকামিং অডিও কল...' : 'Incoming audio call...'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleDeclineIncomingCall}
                className="w-9 h-9 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center cursor-pointer"
                aria-label="Decline call"
              >
                <PhoneOff className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleAcceptIncomingCall}
                className="w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer"
                aria-label="Accept call"
              >
                {incomingCall.mode === 'video' ? (
                  <Video className="w-4 h-4" />
                ) : (
                  <Phone className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Active 1-on-1 Audio/Video Call Modal */}
      {fbUser && activeDirectCall && (
        <SocialCallModal
          language={language}
          fbUser={fbUser}
          myProfile={myProfile}
          call={activeDirectCall}
          onHangup={handleHangupDirectCall}
          onStatusToast={showToast}
        />
      )}
    </div>
  );
};
