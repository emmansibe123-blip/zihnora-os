import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AcademicLevel,
  CommunityAnswer,
  CommunityChallengeProgress,
  CommunityComment,
  CommunityModerationStatus,
  CommunityNotification,
  CommunityNotificationKind,
  CommunityPost,
  CommunityPostCategory,
  CommunityPrivatePrefs,
  CommunityProfile,
  CommunityQuestion,
  CommunityReaction,
  CommunityReport,
  CommunitySectionTab,
  CommunitySubjectGroupId,
  NasheedCategory,
  NasheedTrack,
  SocialAudioAttachment,
  SocialChatMessage,
  SocialChatThread,
  SocialFollow,
  SocialFriendRequest,
  SocialGroup,
  SocialGroupMember,
  SocialLiveMessage,
  SocialLiveMode,
  SocialLiveSession,
  SocialLiveSignal,
  SocialLiveStageParticipant,
  SocialLiveViewer,
  SocialMediaAttachment,
  SocialPollOption,
  SocialPollVote,
  SocialPostAudience,
  SocialPostType,
  SocialReactionKind,
  SocialStory,
  SocialStoryView,
} from './types';
import {
  COMMUNITY_GUIDELINES,
  computeContributionScore,
  computeEarnedBadges,
  DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
  makeSocialHandle,
  sanitizeHttpUrl,
} from './data/communityData';

function toMillis(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function parseCommunityProfile(id: string, raw: Record<string, unknown>): CommunityProfile {
  const uid = String(raw.uid || id);
  const username = String(raw.username || 'Scholar');
  return {
    uid,
    username,
    handle: typeof raw.handle === 'string' && raw.handle ? raw.handle : makeSocialHandle(username, uid),
    bio: String(raw.bio || ''),
    location: typeof raw.location === 'string' ? raw.location : '',
    avatarUrl: String(raw.avatarUrl || ''),
    coverUrl: typeof raw.coverUrl === 'string' ? raw.coverUrl : '',
    academicLevel: (raw.academicLevel as AcademicLevel) || 'hsc',
    favouriteSubjects: Array.isArray(raw.favouriteSubjects) ? raw.favouriteSubjects.map(String) : [],
    joinedGroups: Array.isArray(raw.joinedGroups) ? (raw.joinedGroups as CommunitySubjectGroupId[]) : [],
    earnedBadges: Array.isArray(raw.earnedBadges) ? raw.earnedBadges : [],
    postsCount: Number(raw.postsCount) || 0,
    answersCount: Number(raw.answersCount) || 0,
    helpfulCount: Number(raw.helpfulCount) || 0,
    completedChallengesCount: Number(raw.completedChallengesCount) || 0,
    contributionScore: Number(raw.contributionScore) || 0,
    challengeProgress: (raw.challengeProgress && typeof raw.challengeProgress === 'object'
      ? raw.challengeProgress
      : {}) as Record<string, CommunityChallengeProgress>,
    showProfilePublicly: raw.showProfilePublicly !== false,
    showAcademicLevel: raw.showAcademicLevel !== false,
    showJoinedGroups: raw.showJoinedGroups !== false,
    showStudyStats: raw.showStudyStats !== false,
    lastSeenAt: Number(raw.lastSeenAt) || 0,
    suspended: Boolean(raw.suspended),
    updatedAt: toMillis(raw.updatedAt),
  };
}

function parseAudioTrack(raw: unknown): SocialAudioAttachment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const o = raw as Record<string, unknown>;
  const audioUrl = typeof o.audioUrl === 'string' ? o.audioUrl.trim() : '';
  if (!audioUrl) return undefined;
  return {
    id: String(o.id || 'track').slice(0, 128),
    title: String(o.title || 'Nasheed').slice(0, 120),
    artist: String(o.artist || '').slice(0, 80),
    audioUrl: audioUrl.slice(0, 1200),
    startSec: Math.max(0, Math.round(Number(o.startSec) || 0)),
    audioVolume: Math.min(1, Math.max(0, Number.isFinite(Number(o.audioVolume)) ? Number(o.audioVolume) : 0.85)),
    videoVolume: Math.min(1, Math.max(0, Number.isFinite(Number(o.videoVolume)) ? Number(o.videoVolume) : 0.25)),
  };
}

function sanitizeAudioTrack(track?: SocialAudioAttachment | null): SocialAudioAttachment | null {
  if (!track || !track.audioUrl?.trim()) return null;
  return {
    id: String(track.id || 'track').trim().slice(0, 128),
    title: String(track.title || 'Nasheed').trim().slice(0, 120) || 'Nasheed',
    artist: String(track.artist || '').trim().slice(0, 80),
    audioUrl: track.audioUrl.trim().slice(0, 1200),
    startSec: Math.max(0, Math.min(3600, Math.round(Number(track.startSec) || 0))),
    audioVolume: Math.min(1, Math.max(0, Number.isFinite(Number(track.audioVolume)) ? Number(track.audioVolume) : 0.85)),
    videoVolume: Math.min(1, Math.max(0, Number.isFinite(Number(track.videoVolume)) ? Number(track.videoVolume) : 0.25)),
  };
}

function parseCommunityPost(id: string, raw: Record<string, unknown>): CommunityPost {
  const mediaRaw = Array.isArray(raw.mediaItems) ? raw.mediaItems : [];
  const mediaItems: SocialMediaAttachment[] = mediaRaw
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object' && 'url' in m))
    .map((m, idx) => ({
      id: String(m.id || `m_${idx}`),
      kind: m.kind === 'video' ? ('video' as const) : ('image' as const),
      url: String(m.url || ''),
      ...(typeof m.thumbUrl === 'string' && m.thumbUrl ? { thumbUrl: m.thumbUrl } : {}),
      ...(typeof m.mimeType === 'string' && m.mimeType ? { mimeType: m.mimeType } : {}),
      ...(typeof m.name === 'string' && m.name ? { name: m.name } : {}),
    }))
    .filter((m) => m.url);

  const pollRaw = Array.isArray(raw.pollOptions) ? raw.pollOptions : [];
  const pollOptions: SocialPollOption[] = pollRaw
    .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object' && 'text' in o))
    .map((o, idx) => ({
      id: String(o.id || `opt_${idx}`),
      text: String(o.text || ''),
    }))
    .filter((o) => o.text);

  return {
    id: String(raw.id || id),
    authorUid: String(raw.authorUid || ''),
    authorName: String(raw.authorName || 'Scholar'),
    authorHandle: typeof raw.authorHandle === 'string' ? raw.authorHandle : undefined,
    authorAvatar: String(raw.authorAvatar || ''),
    authorLevel: (raw.authorLevel as AcademicLevel) || 'hsc',
    category: (raw.category as CommunityPostCategory) || 'Academic Discussion',
    subject: String(raw.subject || ''),
    groupId: String(raw.groupId || 'none'),
    postType: (raw.postType as SocialPostType) || (mediaItems.length > 1 ? 'photos' : mediaItems.length === 1 ? (mediaItems[0].kind === 'video' ? 'video' : 'photo') : 'text'),
    audience: (raw.audience as SocialPostAudience) || 'public',
    feeling: typeof raw.feeling === 'string' ? raw.feeling : undefined,
    title: String(raw.title || ''),
    content: String(raw.content || ''),
    mediaItems: mediaItems.length > 0 ? mediaItems : undefined,
    audioTrack: parseAudioTrack(raw.audioTrack),
    linkUrl: typeof raw.linkUrl === 'string' ? raw.linkUrl : undefined,
    linkTitle: typeof raw.linkTitle === 'string' ? raw.linkTitle : undefined,
    pollOptions: pollOptions.length >= 2 ? pollOptions : undefined,
    hashtags: Array.isArray(raw.hashtags) ? raw.hashtags.map(String) : undefined,
    mentions: Array.isArray(raw.mentions) ? raw.mentions.map(String) : undefined,
    sharedPostId: typeof raw.sharedPostId === 'string' ? raw.sharedPostId : undefined,
    achievementSummary: raw.achievementSummary ? String(raw.achievementSummary) : undefined,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    pinned: Boolean(raw.pinned),
    moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function createDefaultCommunityProfile(
  uid: string,
  displayName: string,
  avatarUrl: string | null,
  academicLevel: AcademicLevel,
  favouriteSubjects: string[]
): CommunityProfile {
  const cleanName = (displayName || 'ZIHNORA Scholar').trim().slice(0, 80) || 'ZIHNORA Scholar';
  return {
    uid,
    username: cleanName,
    handle: makeSocialHandle(cleanName, uid),
    bio: '',
    location: '',
    avatarUrl: (avatarUrl || '').trim().slice(0, 1000),
    coverUrl: '',
    academicLevel,
    favouriteSubjects: favouriteSubjects.slice(0, 6),
    joinedGroups: ['general'],
    earnedBadges: [],
    postsCount: 0,
    answersCount: 0,
    helpfulCount: 0,
    completedChallengesCount: 0,
    contributionScore: 0,
    challengeProgress: {},
    showProfilePublicly: true,
    showAcademicLevel: true,
    showJoinedGroups: true,
    showStudyStats: true,
    lastSeenAt: Date.now(),
    suspended: false,
    updatedAt: Date.now(),
  };
}

export function createDefaultCommunityPrivatePrefs(uid: string): CommunityPrivatePrefs {
  return {
    uid,
    bookmarkedPostIds: [],
    blockedUserIds: [],
    mutedUserIds: [],
    notificationPrefs: { ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS },
    updatedAt: Date.now(),
  };
}

export function subscribePublicCommunityProfiles(
  onUpdate: (profiles: CommunityProfile[]) => void,
  isAdmin = false,
  onError?: (err: Error) => void
): () => void {
  const path = 'communityProfiles';
  const q = isAdmin
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('showProfilePublicly', '==', true), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityProfile[] = [];
      snap.forEach((d) => {
        items.push(parseCommunityProfile(d.id, d.data() as Record<string, unknown>));
      });
      items.sort((a, b) => b.contributionScore - a.contributionScore);
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Community profiles subscription error:', err);
    }
  );
}

export function subscribeOwnCommunityProfile(
  uid: string,
  onUpdate: (profile: CommunityProfile | null) => void
): () => void {
  const ref = doc(db, 'communityProfiles', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseCommunityProfile(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      console.error('Own community profile subscription error:', err);
    }
  );
}

export function subscribeCommunityPrivatePrefs(
  uid: string,
  onUpdate: (prefs: CommunityPrivatePrefs) => void
): () => void {
  const ref = doc(db, 'communityProfiles', uid, 'private', 'prefs');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(createDefaultCommunityPrivatePrefs(uid));
        return;
      }
      const raw = snap.data();
      onUpdate({
        uid,
        bookmarkedPostIds: Array.isArray(raw.bookmarkedPostIds) ? raw.bookmarkedPostIds.map(String) : [],
        blockedUserIds: Array.isArray(raw.blockedUserIds) ? raw.blockedUserIds.map(String) : [],
        mutedUserIds: Array.isArray(raw.mutedUserIds) ? raw.mutedUserIds.map(String) : [],
        notificationPrefs: {
          ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
          ...(raw.notificationPrefs && typeof raw.notificationPrefs === 'object' ? raw.notificationPrefs : {}),
        },
        updatedAt: toMillis(raw.updatedAt),
      });
    },
    (err) => {
      console.error('Community private prefs subscription error:', err);
    }
  );
}

export async function saveCommunityProfile(
  user: User,
  profile: CommunityProfile,
  streakDays = 0
): Promise<void> {
  if (!user?.uid || auth.currentUser?.uid !== user.uid) return;
  const path = `communityProfiles/${user.uid}`;
  const earnedBadges = computeEarnedBadges(profile, streakDays);
  const contributionScore = computeContributionScore(profile);

  const sanitizedChallengeProgress: Record<string, CommunityChallengeProgress> = {};
  Object.entries(profile.challengeProgress || {})
    .slice(0, 8)
    .forEach(([k, v]) => {
      if (v && typeof v === 'object') {
        sanitizedChallengeProgress[k.slice(0, 64)] = {
          joined: Boolean(v.joined),
          daysCompleted: Math.max(0, Math.min(365, Math.round(Number(v.daysCompleted) || 0))),
          lastCheckInDate: String(v.lastCheckInDate || '').slice(0, 20),
          completed: Boolean(v.completed),
          joinedAt: Number(v.joinedAt) || Date.now(),
        };
      }
    });

  const cleanUsername = (profile.username || user.displayName || 'Scholar').trim().slice(0, 80) || 'Scholar';
  const cleanHandle = (profile.handle || makeSocialHandle(cleanUsername, user.uid))
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .slice(0, 36);

  const safeAcademicLevel: AcademicLevel =
    profile.academicLevel === 'junior' ||
    profile.academicLevel === 'ssc' ||
    profile.academicLevel === 'hsc' ||
    profile.academicLevel === 'admission'
      ? profile.academicLevel
      : 'hsc';

  const payload: Record<string, unknown> = {
    uid: user.uid,
    username: cleanUsername,
    handle: cleanHandle,
    bio: (profile.bio || '').trim().slice(0, 400),
    location: (profile.location || '').trim().slice(0, 100),
    avatarUrl: (profile.avatarUrl || '').trim().slice(0, 1200),
    coverUrl: (profile.coverUrl || '').trim().slice(0, 1200),
    academicLevel: safeAcademicLevel,
    favouriteSubjects: (profile.favouriteSubjects || [])
      .map((s) => String(s).trim().slice(0, 48))
      .filter(Boolean)
      .slice(0, 12),
    joinedGroups: (profile.joinedGroups || [])
      .map((g) => String(g).trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 24),
    earnedBadges: earnedBadges.slice(0, 10),
    postsCount: Math.max(0, Math.round(profile.postsCount || 0)),
    answersCount: Math.max(0, Math.round(profile.answersCount || 0)),
    helpfulCount: Math.max(0, Math.round(profile.helpfulCount || 0)),
    completedChallengesCount: Math.max(0, Math.round(profile.completedChallengesCount || 0)),
    contributionScore,
    challengeProgress: sanitizedChallengeProgress,
    showProfilePublicly: Boolean(profile.showProfilePublicly),
    showAcademicLevel: Boolean(profile.showAcademicLevel),
    showJoinedGroups: Boolean(profile.showJoinedGroups),
    showStudyStats: Boolean(profile.showStudyStats),
    lastSeenAt: Date.now(),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(doc(db, 'communityProfiles', user.uid));
    if (existingSnap.exists()) {
      const existingData = existingSnap.data();
      if ('suspended' in existingData) {
        payload.suspended = Boolean(existingData.suspended);
      }
    }
    await setDoc(doc(db, 'communityProfiles', user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureCommunityProfileDoc(
  user: User,
  profile: CommunityProfile,
  streakDays = 0
): Promise<boolean> {
  if (!user?.uid || auth.currentUser?.uid !== user.uid) return false;
  try {
    const ref = doc(db, 'communityProfiles', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return true;
    await saveCommunityProfile(user, profile, streakDays);
    return true;
  } catch (err) {
    console.warn('Could not ensure community profile doc:', err);
    return false;
  }
}

export async function updateSocialPresence(user: User | null): Promise<void> {
  if (!user?.uid || auth.currentUser?.uid !== user.uid) return;
  try {
    await updateDoc(doc(db, 'communityProfiles', user.uid), {
      lastSeenAt: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Presence heartbeat fails silently offline / if profile not yet created / quota reached
  }
}

export async function adminSetUserSuspended(uid: string, suspended: boolean): Promise<void> {
  const path = `communityProfiles/${uid}`;
  try {
    await updateDoc(doc(db, 'communityProfiles', uid), {
      suspended: Boolean(suspended),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCommunityPrivatePrefs(
  user: User,
  prefs: CommunityPrivatePrefs
): Promise<void> {
  if (!user?.uid || auth.currentUser?.uid !== user.uid) return;
  const path = `communityProfiles/${user.uid}/private/prefs`;
  try {
    await setDoc(doc(db, 'communityProfiles', user.uid, 'private', 'prefs'), {
      uid: user.uid,
      bookmarkedPostIds: (prefs.bookmarkedPostIds || []).map(String).slice(0, 200),
      blockedUserIds: (prefs.blockedUserIds || []).map(String).slice(0, 200),
      mutedUserIds: (prefs.mutedUserIds || []).map(String).slice(0, 200),
      notificationPrefs: {
        comments: Boolean(prefs.notificationPrefs.comments),
        replies: Boolean(prefs.notificationPrefs.replies),
        helpfulAnswers: Boolean(prefs.notificationPrefs.helpfulAnswers),
        groupActivities: Boolean(prefs.notificationPrefs.groupActivities),
        challengeUpdates: Boolean(prefs.notificationPrefs.challengeUpdates),
        achievements: Boolean(prefs.notificationPrefs.achievements),
        friendRequests: prefs.notificationPrefs.friendRequests !== false,
        reactions: prefs.notificationPrefs.reactions !== false,
        mentions: prefs.notificationPrefs.mentions !== false,
        shares: prefs.notificationPrefs.shares !== false,
        messages: prefs.notificationPrefs.messages !== false,
        quietMode: Boolean(prefs.notificationPrefs.quietMode),
        blockDuringFocus: Boolean(prefs.notificationPrefs.blockDuringFocus),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeSocialFeedPosts(
  currentUid: string | null,
  friendUids: string[],
  followingUids: string[],
  isAdmin: boolean,
  onUpdate: (posts: CommunityPost[]) => void
): () => void {
  const buckets = new Map<string, Map<string, CommunityPost>>();

  const emit = () => {
    const merged = new Map<string, CommunityPost>();
    buckets.forEach((b) => {
      b.forEach((p, id) => {
        if (isAdmin) {
          merged.set(id, p);
          return;
        }
        if (p.moderationStatus !== 'active') {
          if (currentUid && p.authorUid === currentUid) {
            merged.set(id, p);
          }
          return;
        }
        if (p.audience === 'public') {
          merged.set(id, p);
        } else if (currentUid && p.authorUid === currentUid) {
          merged.set(id, p);
        } else if (p.audience === 'friends' && currentUid && friendUids.includes(p.authorUid)) {
          merged.set(id, p);
        } else if (
          p.audience === 'followers' &&
          currentUid &&
          (friendUids.includes(p.authorUid) || followingUids.includes(p.authorUid))
        ) {
          merged.set(id, p);
        }
      });
    });

    const items = Array.from(merged.values()).sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    onUpdate(items);
  };

  const unsubs: (() => void)[] = [];

  if (isAdmin) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'communityPosts'), limit(80)),
        (snap) => {
          const m = new Map<string, CommunityPost>();
          snap.forEach((d) => m.set(d.id, parseCommunityPost(d.id, d.data() as Record<string, unknown>)));
          buckets.set('admin', m);
          emit();
        },
        (err) => console.error('Admin feed subscription error:', err)
      )
    );
    return () => unsubs.forEach((u) => u());
  }

  // Rule-safe public posts query (works for signed-out visitors and non-admin users)
  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'communityPosts'),
        where('moderationStatus', '==', 'active'),
        where('audience', '==', 'public'),
        limit(80)
      ),
      (snap) => {
        const m = new Map<string, CommunityPost>();
        snap.forEach((d) => m.set(d.id, parseCommunityPost(d.id, d.data() as Record<string, unknown>)));
        buckets.set('public', m);
        emit();
      },
      (err) => console.warn('Public feed subscription warning:', err)
    )
  );

  // Rule-safe own posts query
  if (currentUid) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'communityPosts'), where('authorUid', '==', currentUid), limit(50)),
        (snap) => {
          const m = new Map<string, CommunityPost>();
          snap.forEach((d) => m.set(d.id, parseCommunityPost(d.id, d.data() as Record<string, unknown>)));
          buckets.set('own', m);
          emit();
        },
        (err) => console.warn('Own feed subscription warning:', err)
      )
    );

    const uniqueFriends = Array.from(new Set(friendUids.filter((u) => u && u !== currentUid))).slice(0, 30);
    if (uniqueFriends.length > 0) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'communityPosts'),
            where('moderationStatus', '==', 'active'),
            where('audience', '==', 'friends'),
            where('authorUid', 'in', uniqueFriends),
            limit(40)
          ),
          (snap) => {
            const m = new Map<string, CommunityPost>();
            snap.forEach((d) => m.set(d.id, parseCommunityPost(d.id, d.data() as Record<string, unknown>)));
            buckets.set('friends', m);
            emit();
          },
          (err) => console.warn('Friends feed subscription warning:', err)
        )
      );
    }

    const followerTargets = Array.from(
      new Set([...friendUids, ...followingUids].filter((u) => u && u !== currentUid))
    ).slice(0, 30);
    if (followerTargets.length > 0) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'communityPosts'),
            where('moderationStatus', '==', 'active'),
            where('audience', '==', 'followers'),
            where('authorUid', 'in', followerTargets),
            limit(40)
          ),
          (snap) => {
            const m = new Map<string, CommunityPost>();
            snap.forEach((d) => m.set(d.id, parseCommunityPost(d.id, d.data() as Record<string, unknown>)));
            buckets.set('followers', m);
            emit();
          },
          (err) => console.warn('Followers feed subscription warning:', err)
        )
      );
    }
  }

  return () => unsubs.forEach((u) => u());
}

export function subscribeCommunityPosts(
  isAdmin: boolean,
  onUpdate: (posts: CommunityPost[]) => void
): () => void {
  return subscribeSocialFeedPosts(auth.currentUser?.uid || null, [], [], isAdmin, onUpdate);
}

export function subscribeCommunityComments(
  isAdmin: boolean,
  onUpdate: (comments: CommunityComment[]) => void
): () => void {
  const path = 'communityComments';
  const q = isAdmin
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityComment[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          targetType: raw.targetType === 'answer' ? 'answer' : 'post',
          targetId: String(raw.targetId || ''),
          parentCommentId: String(raw.parentCommentId || ''),
          authorUid: String(raw.authorUid || ''),
          authorName: String(raw.authorName || 'Scholar'),
          authorAvatar: String(raw.authorAvatar || ''),
          body: String(raw.body || ''),
          edited: Boolean(raw.edited),
          moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => a.createdAt - b.createdAt);
      onUpdate(items);
    },
    (err) => {
      console.error('Community comments subscription error:', err);
    }
  );
}

export function subscribeCommunityQuestions(
  isAdmin: boolean,
  onUpdate: (questions: CommunityQuestion[]) => void
): () => void {
  const path = 'communityQuestions';
  const q = isAdmin
    ? query(collection(db, path), limit(40))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityQuestion[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          authorUid: String(raw.authorUid || ''),
          authorName: String(raw.authorName || 'Scholar'),
          authorAvatar: String(raw.authorAvatar || ''),
          authorLevel: (raw.authorLevel as AcademicLevel) || 'hsc',
          subject: (raw.subject as CommunitySubjectGroupId) || 'general',
          title: String(raw.title || ''),
          body: String(raw.body || ''),
          acceptedAnswerId: String(raw.acceptedAnswerId || ''),
          answersCount: 0,
          solved: Boolean(raw.solved),
          moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(items);
    },
    (err) => {
      console.error('Community questions subscription error:', err);
    }
  );
}

export function subscribeCommunityAnswers(
  isAdmin: boolean,
  onUpdate: (answers: CommunityAnswer[]) => void
): () => void {
  const path = 'communityAnswers';
  const q = isAdmin
    ? query(collection(db, path), limit(40))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityAnswer[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          questionId: String(raw.questionId || ''),
          authorUid: String(raw.authorUid || ''),
          authorName: String(raw.authorName || 'Scholar'),
          authorAvatar: String(raw.authorAvatar || ''),
          authorLevel: (raw.authorLevel as AcademicLevel) || 'hsc',
          body: String(raw.body || ''),
          helpfulVotesCount: 0,
          isMostHelpful: Boolean(raw.isMostHelpful),
          moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => {
        if (a.isMostHelpful !== b.isMostHelpful) return a.isMostHelpful ? -1 : 1;
        return a.createdAt - b.createdAt;
      });
      onUpdate(items);
    },
    (err) => {
      console.error('Community answers subscription error:', err);
    }
  );
}

export function subscribeCommunityReactions(
  onUpdate: (reactions: CommunityReaction[]) => void
): () => void {
  const path = 'communityReactions';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityReaction[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        const tType = raw.targetType;
        items.push({
          id: String(raw.id || d.id),
          targetType:
            tType === 'answer' || tType === 'comment' || tType === 'story' ? tType : 'post',
          targetId: String(raw.targetId || ''),
          uid: String(raw.uid || ''),
          reactionType: (raw.reactionType as SocialReactionKind) || 'like',
          createdAt: toMillis(raw.createdAt),
        });
      });
      onUpdate(items);
    },
    (err) => {
      console.error('Community reactions subscription error:', err);
    }
  );
}

export function subscribeCommunityNotifications(
  uid: string,
  onUpdate: (notifications: CommunityNotification[]) => void
): () => void {
  const path = 'communityNotifications';
  const q = query(collection(db, path), where('recipientUid', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityNotification[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          recipientUid: String(raw.recipientUid || uid),
          actorUid: String(raw.actorUid || ''),
          actorName: String(raw.actorName || 'Scholar'),
          kind: (raw.kind as CommunityNotificationKind) || 'comment',
          title: String(raw.title || ''),
          body: String(raw.body || ''),
          targetSection: (raw.targetSection as CommunitySectionTab) || 'feed',
          targetId: String(raw.targetId || ''),
          read: Boolean(raw.read),
          createdAt: toMillis(raw.createdAt),
        });
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(items);
    },
    (err) => {
      console.error('Community notifications subscription error:', err);
    }
  );
}

export function subscribeCommunityReports(
  user: User,
  isAdmin: boolean,
  onUpdate: (reports: CommunityReport[]) => void
): () => void {
  const path = 'communityReports';
  const q = isAdmin
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('reporterUid', '==', user.uid), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityReport[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          reporterUid: String(raw.reporterUid || ''),
          reporterName: String(raw.reporterName || 'Scholar'),
          targetType: (raw.targetType as CommunityReport['targetType']) || 'post',
          targetId: String(raw.targetId || ''),
          targetAuthorUid: String(raw.targetAuthorUid || ''),
          targetExcerpt: String(raw.targetExcerpt || ''),
          reason: String(raw.reason || ''),
          status: (raw.status as CommunityReport['status']) || 'pending',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(items);
    },
    (err) => {
      console.error('Community reports subscription error:', err);
    }
  );
}

export async function createCommunityPost(
  user: User,
  profile: CommunityProfile,
  payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: string;
    postType?: SocialPostType;
    audience?: SocialPostAudience;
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
  }
): Promise<string> {
  const id = makeSafeDocId('post');
  const path = `communityPosts/${id}`;

  const cleanLink = payload.linkUrl ? sanitizeHttpUrl(payload.linkUrl) : '';
  const cleanMedia = (payload.mediaItems || []).slice(0, 6).map((m) => ({
    id: String(m.id || makeSafeDocId('m')).slice(0, 64),
    kind: m.kind === 'video' ? 'video' : 'image',
    url: String(m.url || '').slice(0, 1200),
    ...(m.thumbUrl ? { thumbUrl: String(m.thumbUrl).slice(0, 1200) } : {}),
    ...(m.mimeType ? { mimeType: String(m.mimeType).slice(0, 64) } : {}),
    ...(m.name ? { name: String(m.name).slice(0, 80) } : {}),
  }));
  const cleanPoll = (payload.pollOptions || [])
    .filter((o) => o.text.trim())
    .slice(0, 4)
    .map((o, idx) => ({
      id: String(o.id || `opt_${idx + 1}`).slice(0, 40),
      text: o.text.trim().slice(0, 100),
    }));
  const cleanAudio = sanitizeAudioTrack(payload.audioTrack);
  const cleanHashtags = (payload.hashtags || []).map((h) => h.trim().slice(0, 48)).filter(Boolean).slice(0, 12);
  const cleanMentions = (payload.mentions || []).map((m) => m.trim().slice(0, 48)).filter(Boolean).slice(0, 12);

  // Prohibit secular instrumental music/DJ songs while 100% allowing halal Nasheed, Gojol, Tilawat & Ahat
  const prohibitedMusicPatterns = [
    /\bdj\s*remix\b/i,
    /\bpop\s*music\b/i,
    /\brock\s*music\b/i,
    /\bitem\s*song\b/i,
    /\bdance\s*track\b/i,
    /\bdisco\b/i,
    /\bclub\s*remix\b/i,
    /\bparty\s*song\b/i,
    /\bband\s*music\b/i,
  ];
  const postCombinedText = `${payload.title} ${payload.content} ${cleanAudio?.title || ''}`;
  if (prohibitedMusicPatterns.some((pattern) => pattern.test(postCombinedText))) {
    throw new Error(
      'ইসলামিক প্ল্যাটফর্মে বাদ্যযন্ত্র ও অপসংস্কৃতির মিউজিক নিষিদ্ধ। শুধুমাত্র নাশিদ, গজল ও কুরআন তিলাওয়াত অনুমোদিত।'
    );
  }

  try {
    await setDoc(doc(db, 'communityPosts', id), {
      id,
      authorUid: user.uid,
      authorHandle: (profile.handle || makeSocialHandle(profile.username, user.uid)).slice(0, 40),
      authorName: profile.username.trim().slice(0, 80),
      authorAvatar: profile.avatarUrl.trim().slice(0, 1200),
      authorLevel: profile.academicLevel,
      category: payload.category,
      subject: payload.subject.trim().slice(0, 64),
      groupId: (payload.groupId || 'none').trim().slice(0, 120),
      postType: payload.postType || 'text',
      audience: payload.audience || 'public',
      ...(payload.feeling?.trim() ? { feeling: payload.feeling.trim().slice(0, 80) } : {}),
      title: payload.title.trim().slice(0, 180),
      content: payload.content.trim().slice(0, 5000),
      ...(cleanMedia.length > 0 ? { mediaItems: cleanMedia } : {}),
      ...(cleanAudio ? { audioTrack: cleanAudio } : {}),
      ...(cleanLink ? { linkUrl: cleanLink } : {}),
      ...(payload.linkTitle?.trim() ? { linkTitle: payload.linkTitle.trim().slice(0, 160) } : {}),
      ...(cleanPoll.length >= 2 ? { pollOptions: cleanPoll } : {}),
      ...(cleanHashtags.length > 0 ? { hashtags: cleanHashtags } : {}),
      ...(cleanMentions.length > 0 ? { mentions: cleanMentions } : {}),
      ...(payload.sharedPostId?.trim() ? { sharedPostId: payload.sharedPostId.trim().slice(0, 128) } : {}),
      ...(payload.achievementSummary ? { achievementSummary: payload.achievementSummary.trim().slice(0, 200) } : {}),
      pinned: false,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommunityPost(
  postId: string,
  payload: {
    title: string;
    content: string;
    audience: SocialPostAudience;
    feeling?: string;
    hashtags?: string[];
    mentions?: string[];
  }
): Promise<void> {
  const path = `communityPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'communityPosts', postId), {
      title: payload.title.trim().slice(0, 180),
      content: payload.content.trim().slice(0, 5000),
      audience: payload.audience,
      feeling: (payload.feeling || '').trim().slice(0, 80),
      hashtags: (payload.hashtags || []).map((h) => h.trim().slice(0, 48)).filter(Boolean).slice(0, 12),
      mentions: (payload.mentions || []).map((m) => m.trim().slice(0, 48)).filter(Boolean).slice(0, 12),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function attachMediaToCommunityPost(
  postId: string,
  media: SocialMediaAttachment,
  cleanContent?: string
): Promise<void> {
  const path = `communityPosts/${postId}`;
  try {
    const cleanItem = {
      id: String(media.id || makeSafeDocId('m')).slice(0, 64),
      kind: media.kind === 'video' ? 'video' : 'image',
      url: String(media.url || '').slice(0, 1200),
      ...(media.thumbUrl ? { thumbUrl: String(media.thumbUrl).slice(0, 1200) } : {}),
      ...(media.mimeType ? { mimeType: String(media.mimeType).slice(0, 64) } : {}),
      ...(media.name ? { name: String(media.name).slice(0, 80) } : {}),
    };
    const patch: Record<string, unknown> = {
      postType: media.kind === 'video' ? 'video' : 'photo',
      mediaItems: [cleanItem],
      updatedAt: serverTimestamp(),
    };
    if (typeof cleanContent === 'string' && cleanContent.trim().length > 0) {
      patch.content = cleanContent.trim().slice(0, 5000);
    }
    await updateDoc(doc(db, 'communityPosts', postId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const path = `communityPosts/${postId}`;
  try {
    await deleteDoc(doc(db, 'communityPosts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCommunityComment(
  user: User,
  profile: CommunityProfile,
  payload: {
    targetType: 'post' | 'answer';
    targetId: string;
    parentCommentId: string;
    body: string;
  }
): Promise<string> {
  const id = makeSafeDocId('cmt');
  const path = `communityComments/${id}`;
  try {
    await setDoc(doc(db, 'communityComments', id), {
      id,
      targetType: payload.targetType,
      targetId: payload.targetId,
      parentCommentId: payload.parentCommentId || '',
      authorUid: user.uid,
      authorName: profile.username.trim().slice(0, 80),
      authorAvatar: profile.avatarUrl.trim().slice(0, 1200),
      body: payload.body.trim().slice(0, 1500),
      edited: false,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function editCommunityComment(commentId: string, body: string): Promise<void> {
  const path = `communityComments/${commentId}`;
  try {
    await updateDoc(doc(db, 'communityComments', commentId), {
      body: body.trim().slice(0, 1500),
      edited: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityComment(commentId: string): Promise<void> {
  const path = `communityComments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'communityComments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCommunityQuestion(
  user: User,
  profile: CommunityProfile,
  payload: {
    subject: CommunitySubjectGroupId;
    title: string;
    body: string;
  }
): Promise<string> {
  const id = makeSafeDocId('qst');
  const path = `communityQuestions/${id}`;
  try {
    await setDoc(doc(db, 'communityQuestions', id), {
      id,
      authorUid: user.uid,
      authorName: profile.username.trim().slice(0, 80),
      authorAvatar: profile.avatarUrl.trim().slice(0, 1200),
      authorLevel: profile.academicLevel,
      subject: payload.subject,
      title: payload.title.trim().slice(0, 180),
      body: payload.body.trim().slice(0, 4000),
      acceptedAnswerId: '',
      solved: false,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCommunityAnswer(
  user: User,
  profile: CommunityProfile,
  payload: {
    questionId: string;
    body: string;
  }
): Promise<string> {
  const id = makeSafeDocId('ans');
  const path = `communityAnswers/${id}`;
  try {
    await setDoc(doc(db, 'communityAnswers', id), {
      id,
      questionId: payload.questionId,
      authorUid: user.uid,
      authorName: profile.username.trim().slice(0, 80),
      authorAvatar: profile.avatarUrl.trim().slice(0, 1200),
      authorLevel: profile.academicLevel,
      body: payload.body.trim().slice(0, 4000),
      isMostHelpful: false,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markAnswerMostHelpful(
  questionId: string,
  answerId: string,
  nextValue: boolean
): Promise<void> {
  const qPath = `communityQuestions/${questionId}`;
  const aPath = `communityAnswers/${answerId}`;
  try {
    await updateDoc(doc(db, 'communityAnswers', answerId), {
      isMostHelpful: nextValue,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, aPath);
  }
  try {
    await updateDoc(doc(db, 'communityQuestions', questionId), {
      acceptedAnswerId: nextValue ? answerId : '',
      solved: nextValue,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, qPath);
  }
}

export async function setSocialReaction(
  user: User,
  targetType: 'post' | 'comment' | 'answer' | 'story',
  targetId: string,
  nextReaction: SocialReactionKind | null,
  _hasExistingHint?: boolean
): Promise<void> {
  const reactionId = `${targetType}_${targetId}_${user.uid}`;
  const path = `communityReactions/${reactionId}`;
  const ref = doc(db, 'communityReactions', reactionId);
  try {
    if (!nextReaction) {
      try {
        await deleteDoc(ref);
      } catch (delErr: unknown) {
        const code = (delErr as { code?: string })?.code;
        if (code !== 'not-found') throw delErr;
      }
      return;
    }

    const payload = {
      id: reactionId,
      targetType,
      targetId,
      uid: user.uid,
      reactionType: nextReaction,
      createdAt: serverTimestamp(),
    };

    const snap = await getDoc(ref);
    if (snap.exists()) {
      try {
        await updateDoc(ref, { reactionType: nextReaction });
      } catch (updErr: unknown) {
        const code = (updErr as { code?: string })?.code;
        if (code === 'not-found') {
          await setDoc(ref, payload);
        } else {
          throw updErr;
        }
      }
    } else {
      try {
        await setDoc(ref, payload);
      } catch (setErr: unknown) {
        const code = (setErr as { code?: string })?.code;
        if (code === 'permission-denied' || code === 'already-exists') {
          await updateDoc(ref, { reactionType: nextReaction });
        } else {
          throw setErr;
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleCommunityReaction(
  user: User,
  targetType: 'post' | 'answer' | 'comment' | 'story',
  targetId: string,
  currentlyActive: boolean,
  reactionType: SocialReactionKind = 'like'
): Promise<void> {
  await setSocialReaction(user, targetType, targetId, currentlyActive ? null : reactionType);
}

// Poll votes
export function subscribeSocialPollVotes(
  onUpdate: (votes: SocialPollVote[]) => void
): () => void {
  const q = query(collection(db, 'socialPollVotes'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialPollVote[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          postId: String(raw.postId || ''),
          optionId: String(raw.optionId || ''),
          uid: String(raw.uid || ''),
          createdAt: toMillis(raw.createdAt),
        });
      });
      onUpdate(items);
    },
    (err) => console.error('Poll votes subscription error:', err)
  );
}

export async function castSocialPollVote(
  user: User,
  postId: string,
  optionId: string
): Promise<void> {
  const voteId = `${postId}_${user.uid}`;
  const path = `socialPollVotes/${voteId}`;
  try {
    const ref = doc(db, 'socialPollVotes', voteId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: voteId,
        postId,
        optionId,
        uid: user.uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        optionId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Friend Requests & Follows
export function subscribeSocialFriendRequests(
  uid: string,
  isAdmin: boolean,
  onUpdate: (requests: SocialFriendRequest[]) => void
): () => void {
  const buckets = new Map<string, Map<string, SocialFriendRequest>>();
  const emit = () => {
    const merged = new Map<string, SocialFriendRequest>();
    buckets.forEach((b) => b.forEach((v, k) => merged.set(k, v)));
    onUpdate(Array.from(merged.values()));
  };

  const unsubs: (() => void)[] = [];
  const parse = (id: string, raw: Record<string, unknown>): SocialFriendRequest => ({
    id: String(raw.id || id),
    fromUid: String(raw.fromUid || ''),
    toUid: String(raw.toUid || ''),
    status: (raw.status as SocialFriendRequest['status']) || 'pending',
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  });

  if (isAdmin) {
    unsubs.push(
      onSnapshot(query(collection(db, 'socialFriendRequests'), limit(60)), (snap) => {
        const m = new Map<string, SocialFriendRequest>();
        snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
        buckets.set('all', m);
        emit();
      })
    );
    return () => unsubs.forEach((u) => u());
  }

  // Accepted friendships globally so friends lists/counts work across profiles
  unsubs.push(
    onSnapshot(
      query(collection(db, 'socialFriendRequests'), where('status', '==', 'accepted'), limit(60)),
      (snap) => {
        const m = new Map<string, SocialFriendRequest>();
        snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
        buckets.set('accepted', m);
        emit();
      },
      (err) => console.warn('Accepted friends subscription warning:', err)
    )
  );

  // Own outgoing requests (pending/rejected)
  unsubs.push(
    onSnapshot(
      query(collection(db, 'socialFriendRequests'), where('fromUid', '==', uid), limit(30)),
      (snap) => {
        const m = new Map<string, SocialFriendRequest>();
        snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
        buckets.set('from', m);
        emit();
      },
      (err) => console.warn('Outgoing friend requests subscription warning:', err)
    )
  );

  // Own incoming requests
  unsubs.push(
    onSnapshot(
      query(collection(db, 'socialFriendRequests'), where('toUid', '==', uid), limit(30)),
      (snap) => {
        const m = new Map<string, SocialFriendRequest>();
        snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
        buckets.set('to', m);
        emit();
      },
      (err) => console.warn('Incoming friend requests subscription warning:', err)
    )
  );

  return () => unsubs.forEach((u) => u());
}

export async function sendFriendRequest(
  user: User,
  senderName: string,
  targetUid: string
): Promise<'requested' | 'auto_accepted'> {
  if (!targetUid || targetUid === user.uid) return 'requested';
  const reqId = `${user.uid}_${targetUid}`;
  const reverseReqId = `${targetUid}_${user.uid}`;
  const path = `socialFriendRequests/${reqId}`;
  try {
    // If the other user already sent a pending request, accept it cleanly instead of creating duplicates
    const reverseSnap = await getDoc(doc(db, 'socialFriendRequests', reverseReqId));
    if (reverseSnap.exists() && reverseSnap.data()?.status === 'pending') {
      await updateDoc(doc(db, 'socialFriendRequests', reverseReqId), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      void sendCommunityNotification(user, senderName, {
        recipientUid: targetUid,
        kind: 'friend_accepted',
        title: `${senderName} accepted your friend request`,
        body: 'You are now connected as friends on ZIHNORA Social.',
        targetSection: 'friends',
        targetId: user.uid,
      });
      return 'auto_accepted';
    }

    await setDoc(doc(db, 'socialFriendRequests', reqId), {
      id: reqId,
      fromUid: user.uid,
      toUid: targetUid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void sendCommunityNotification(user, senderName, {
      recipientUid: targetUid,
      kind: 'friend_request',
      title: `${senderName} sent you a friend request`,
      body: 'Open Friends to accept or respond.',
      targetSection: 'friends',
      targetId: user.uid,
    });
    return 'requested';
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondFriendRequest(
  user: User,
  responderName: string,
  req: SocialFriendRequest,
  decision: 'accepted' | 'rejected'
): Promise<void> {
  const path = `socialFriendRequests/${req.id}`;
  try {
    if (decision === 'rejected') {
      await deleteDoc(doc(db, 'socialFriendRequests', req.id));
    } else {
      await updateDoc(doc(db, 'socialFriendRequests', req.id), {
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      void sendCommunityNotification(user, responderName, {
        recipientUid: req.fromUid,
        kind: 'friend_accepted',
        title: `${responderName} accepted your friend request`,
        body: 'You are now connected as friends on ZIHNORA Social.',
        targetSection: 'friends',
        targetId: user.uid,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendOrCancelRequest(reqId: string): Promise<void> {
  const path = `socialFriendRequests/${reqId}`;
  try {
    await deleteDoc(doc(db, 'socialFriendRequests', reqId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSocialFollows(onUpdate: (follows: SocialFollow[]) => void): () => void {
  return onSnapshot(
    query(collection(db, 'socialFollows'), limit(80)),
    (snap) => {
      const items: SocialFollow[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          followerUid: String(raw.followerUid || ''),
          followingUid: String(raw.followingUid || ''),
          createdAt: toMillis(raw.createdAt),
        });
      });
      onUpdate(items);
    },
    (err) => console.error('Follows subscription error:', err)
  );
}

export async function toggleFollowUser(
  user: User,
  followerName: string,
  targetUid: string,
  currentlyFollowing: boolean
): Promise<void> {
  if (!targetUid || targetUid === user.uid) return;
  const followId = `${user.uid}_${targetUid}`;
  const path = `socialFollows/${followId}`;
  try {
    const ref = doc(db, 'socialFollows', followId);
    if (currentlyFollowing) {
      try {
        await deleteDoc(ref);
      } catch (delErr: unknown) {
        const code = (delErr as { code?: string })?.code;
        if (code !== 'not-found') throw delErr;
      }
    } else {
      const payload = {
        id: followId,
        followerUid: user.uid,
        followingUid: targetUid,
        createdAt: serverTimestamp(),
      };
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        try {
          await setDoc(ref, payload);
        } catch (setErr: unknown) {
          const code = (setErr as { code?: string })?.code;
          if (code !== 'already-exists') throw setErr;
        }
      }
      try {
        await sendCommunityNotification(user, followerName, {
          recipientUid: targetUid,
          kind: 'follow',
          title: `${followerName} started following you`,
          body: 'View their profile in Friends & Explore.',
          targetSection: 'friends',
          targetId: user.uid,
        });
      } catch {
        // non-blocking notification failure
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// Stories (24h expiration)
export function subscribeSocialStories(
  currentUid: string | null,
  friendUids: string[],
  isAdmin: boolean,
  onUpdate: (stories: SocialStory[]) => void
): () => void {
  const buckets = new Map<string, Map<string, SocialStory>>();
  const emit = () => {
    const now = Date.now();
    const merged = new Map<string, SocialStory>();
    buckets.forEach((b) =>
      b.forEach((st, id) => {
        if (isAdmin || (st.moderationStatus === 'active' && st.expiresAt > now)) {
          merged.set(id, st);
        }
      })
    );
    const list = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
    onUpdate(list);
  };

  const parse = (id: string, raw: Record<string, unknown>): SocialStory => ({
    id: String(raw.id || id),
    authorUid: String(raw.authorUid || ''),
    authorName: String(raw.authorName || 'Scholar'),
    authorAvatar: String(raw.authorAvatar || ''),
    mediaKind: raw.mediaKind === 'image' || raw.mediaKind === 'video' ? raw.mediaKind : 'text',
    mediaUrl: String(raw.mediaUrl || ''),
    audioTrack: parseAudioTrack(raw.audioTrack),
    caption: String(raw.caption || ''),
    bgGradient: String(raw.bgGradient || ''),
    audience: (raw.audience as SocialStory['audience']) || 'public',
    moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
    expiresAt: Number(raw.expiresAt) || Date.now() + 86_400_000,
    createdAt: toMillis(raw.createdAt),
  });

  const unsubs: (() => void)[] = [];

  if (isAdmin) {
    unsubs.push(
      onSnapshot(query(collection(db, 'socialStories'), limit(50)), (snap) => {
        const m = new Map<string, SocialStory>();
        snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
        buckets.set('admin', m);
        emit();
      })
    );
    return () => unsubs.forEach((u) => u());
  }

  unsubs.push(
    onSnapshot(
      query(
        collection(db, 'socialStories'),
        where('moderationStatus', '==', 'active'),
        where('audience', '==', 'public'),
        limit(40)
      ),
        (snap) => {
          const m = new Map<string, SocialStory>();
          snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
          buckets.set('public', m);
          emit();
        },
        (err) => console.warn('Public stories subscription warning:', err)
      )
    );

  if (currentUid) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'socialStories'), where('authorUid', '==', currentUid), limit(30)),
        (snap) => {
          const m = new Map<string, SocialStory>();
          snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
          buckets.set('own', m);
          emit();
        },
        (err) => console.warn('Own stories subscription warning:', err)
      )
    );
  }

  const uniqFriends = Array.from(new Set(friendUids.filter((u) => u && u !== currentUid)));
  for (let i = 0; i < uniqFriends.length; i += 10) {
    const chunk = uniqFriends.slice(i, i + 10);
    const key = `friends_${i}`;
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'socialStories'),
          where('moderationStatus', '==', 'active'),
          where('audience', '==', 'friends'),
          where('authorUid', 'in', chunk),
          limit(40)
        ),
        (snap) => {
          const m = new Map<string, SocialStory>();
          snap.forEach((d) => m.set(d.id, parse(d.id, d.data() as Record<string, unknown>)));
          buckets.set(key, m);
          emit();
        },
        (err) => console.warn('Friends stories subscription warning:', err)
      )
    );
  }

  return () => unsubs.forEach((u) => u());
}

export async function createSocialStory(
  user: User,
  profile: CommunityProfile,
  payload: {
    mediaKind: 'image' | 'video' | 'text';
    mediaUrl: string;
    audioTrack?: SocialAudioAttachment | null;
    caption: string;
    bgGradient: string;
    audience: 'public' | 'friends' | 'only_me';
  }
): Promise<string> {
  const id = makeSafeDocId('sty');
  const path = `socialStories/${id}`;
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
  const cleanAudio = sanitizeAudioTrack(payload.audioTrack);
  try {
    await setDoc(doc(db, 'socialStories', id), {
      id,
      authorUid: user.uid,
      authorName: profile.username.trim().slice(0, 80),
      authorAvatar: profile.avatarUrl.trim().slice(0, 1200),
      mediaKind: payload.mediaKind,
      mediaUrl: payload.mediaUrl.trim().slice(0, 1200),
      ...(cleanAudio ? { audioTrack: cleanAudio } : {}),
      caption: payload.caption.trim().slice(0, 400),
      bgGradient: payload.bgGradient.trim().slice(0, 120),
      audience: payload.audience,
      moderationStatus: 'active',
      expiresAt,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSocialStory(storyId: string): Promise<void> {
  const path = `socialStories/${storyId}`;
  try {
    await deleteDoc(doc(db, 'socialStories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStoryView(
  user: User,
  profile: CommunityProfile,
  story: SocialStory,
  options?: { reaction?: SocialReactionKind | ''; replyText?: string }
): Promise<void> {
  const path = `socialStories/${story.id}/views/${user.uid}`;
  try {
    const viewPayload: Record<string, unknown> = {
      uid: user.uid,
      viewerName: profile.username.trim().slice(0, 80),
      viewerAvatar: profile.avatarUrl.trim().slice(0, 1200),
      viewedAt: serverTimestamp(),
    };
    if (options?.reaction !== undefined) {
      viewPayload.reaction = options.reaction;
    }
    if (options?.replyText?.trim()) {
      viewPayload.replyText = options.replyText.trim().slice(0, 400);
    }
    await setDoc(doc(db, 'socialStories', story.id, 'views', user.uid), viewPayload, {
      merge: true,
    });
  } catch (err) {
    console.warn('Story view record warning:', path, err);
  }
}

export function subscribeStoryViews(
  storyId: string,
  onUpdate: (views: SocialStoryView[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'socialStories', storyId, 'views'), limit(120)),
    (snap) => {
      const items: SocialStoryView[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          uid: String(raw.uid || d.id),
          viewerName: String(raw.viewerName || 'Scholar'),
          viewerAvatar: String(raw.viewerAvatar || ''),
          reaction: (raw.reaction as SocialReactionKind | '') || '',
          replyText: typeof raw.replyText === 'string' ? raw.replyText : undefined,
          viewedAt: toMillis(raw.viewedAt),
        });
      });
      items.sort((a, b) => b.viewedAt - a.viewedAt);
      onUpdate(items);
    },
    () => onUpdate([])
  );
}

// Social Groups
export function subscribeSocialGroups(
  isAdmin: boolean,
  onUpdate: (groups: SocialGroup[]) => void
): () => void {
  const q = isAdmin
    ? query(collection(db, 'socialGroups'), limit(40))
    : query(collection(db, 'socialGroups'), where('moderationStatus', '==', 'active'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialGroup[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          name: String(raw.name || 'Study Group'),
          description: String(raw.description || ''),
          coverUrl: String(raw.coverUrl || ''),
          subjectTag: String(raw.subjectTag || 'General'),
          privacy: raw.privacy === 'private' ? 'private' : 'public',
          creatorUid: String(raw.creatorUid || ''),
          memberCount: Number(raw.memberCount) || 1,
          moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      onUpdate(items);
    },
    (err) => console.error('Social groups subscription error:', err)
  );
}

export async function createSocialGroup(
  user: User,
  profile: CommunityProfile,
  payload: {
    name: string;
    description: string;
    coverUrl: string;
    subjectTag: string;
    privacy: 'public' | 'private';
  }
): Promise<string> {
  const id = makeSafeDocId('grp');
  const path = `socialGroups/${id}`;
  try {
    await setDoc(doc(db, 'socialGroups', id), {
      id,
      name: payload.name.trim().slice(0, 100),
      description: payload.description.trim().slice(0, 600),
      coverUrl: payload.coverUrl.trim().slice(0, 1200),
      subjectTag: payload.subjectTag.trim().slice(0, 60) || 'General',
      privacy: payload.privacy,
      creatorUid: user.uid,
      memberCount: 1,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'socialGroups', id, 'members', user.uid), {
      uid: user.uid,
      groupId: id,
      displayName: profile.username.trim().slice(0, 80),
      avatarUrl: profile.avatarUrl.trim().slice(0, 1200),
      role: 'admin',
      status: 'active',
      joinedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeGroupMembers(
  groupId: string,
  onUpdate: (members: SocialGroupMember[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'socialGroups', groupId, 'members'), limit(150)),
    (snap) => {
      const items: SocialGroupMember[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          uid: String(raw.uid || d.id),
          groupId: String(raw.groupId || groupId),
          displayName: String(raw.displayName || 'Scholar'),
          avatarUrl: String(raw.avatarUrl || ''),
          role:
            raw.role === 'admin' || raw.role === 'moderator' ? raw.role : 'member',
          status: raw.status === 'pending' ? 'pending' : 'active',
          joinedAt: toMillis(raw.joinedAt),
        });
      });
      items.sort((a, b) => a.joinedAt - b.joinedAt);
      onUpdate(items);
    },
    () => onUpdate([])
  );
}

export async function joinOrRequestSocialGroup(
  user: User,
  profile: CommunityProfile,
  group: SocialGroup
): Promise<void> {
  const path = `socialGroups/${group.id}/members/${user.uid}`;
  try {
    await setDoc(doc(db, 'socialGroups', group.id, 'members', user.uid), {
      uid: user.uid,
      groupId: group.id,
      displayName: profile.username.trim().slice(0, 80),
      avatarUrl: profile.avatarUrl.trim().slice(0, 1200),
      role: 'member',
      status: group.privacy === 'private' ? 'pending' : 'active',
      joinedAt: serverTimestamp(),
    });
    if (group.creatorUid !== user.uid) {
      void sendCommunityNotification(user, profile.username, {
        recipientUid: group.creatorUid,
        kind: 'group',
        title:
          group.privacy === 'private'
            ? `${profile.username} requested to join "${group.name}"`
            : `${profile.username} joined "${group.name}"`,
        body:
          group.privacy === 'private'
            ? 'Review pending group join requests inside Groups.'
            : 'Say hello in the group discussion!',
        targetSection: 'groups',
        targetId: group.id,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function leaveSocialGroup(groupId: string, uid: string): Promise<void> {
  const path = `socialGroups/${groupId}/members/${uid}`;
  try {
    await deleteDoc(doc(db, 'socialGroups', groupId, 'members', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateGroupMemberStatusOrRole(
  groupId: string,
  memberUid: string,
  updates: { role?: 'admin' | 'moderator' | 'member'; status?: 'active' | 'pending' }
): Promise<void> {
  const path = `socialGroups/${groupId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'socialGroups', groupId, 'members', memberUid), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Messenger (1-to-1 & Group real-time chats)
export function makeDirectChatId(uidA: string, uidB: string): string {
  const sorted = [uidA, uidB].sort();
  return `dm_${sorted[0]}_${sorted[1]}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function subscribeSocialChats(
  uid: string,
  onUpdate: (threads: SocialChatThread[]) => void
): () => void {
  const q = query(
    collection(db, 'socialChats'),
    where('participantUids', 'array-contains', uid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialChatThread[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          type: raw.type === 'group' ? 'group' : 'direct',
          title: String(raw.title || ''),
          participantUids: Array.isArray(raw.participantUids) ? raw.participantUids.map(String) : [],
          lastMessageText: String(raw.lastMessageText || ''),
          lastMessageAt: Number(raw.lastMessageAt) || 0,
          lastSenderUid: String(raw.lastSenderUid || ''),
          typingBy: (raw.typingBy && typeof raw.typingBy === 'object' ? raw.typingBy : {}) as Record<string, number>,
          readBy: (raw.readBy && typeof raw.readBy === 'object' ? raw.readBy : {}) as Record<string, number>,
          createdAt: toMillis(raw.createdAt),
        });
      });
      items.sort((a, b) => (b.lastMessageAt || b.createdAt) - (a.lastMessageAt || a.createdAt));
      onUpdate(items);
    },
    (err) => console.error('Social chats subscription error:', err)
  );
}

export async function getOrCreateDirectChat(
  user: User,
  otherUid: string,
  otherName = ''
): Promise<string> {
  const chatId = makeDirectChatId(user.uid, otherUid);
  const ref = doc(db, 'socialChats', chatId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const participants = [user.uid, otherUid].sort();
      await setDoc(ref, {
        id: chatId,
        type: 'direct',
        title: otherName.trim().slice(0, 100),
        participantUids: participants,
        lastMessageText: '',
        lastMessageAt: Date.now(),
        lastSenderUid: '',
        typingBy: {},
        readBy: { [user.uid]: Date.now() },
        createdAt: serverTimestamp(),
      });
    }
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `socialChats/${chatId}`);
  }
}

export async function createGroupChat(
  user: User,
  title: string,
  participantUids: string[]
): Promise<string> {
  const chatId = makeSafeDocId('gchat');
  const uniq = Array.from(new Set([user.uid, ...participantUids])).slice(0, 30);
  try {
    await setDoc(doc(db, 'socialChats', chatId), {
      id: chatId,
      type: 'group',
      title: title.trim().slice(0, 100) || 'Study Group Chat',
      participantUids: uniq,
      lastMessageText: '',
      lastMessageAt: Date.now(),
      lastSenderUid: user.uid,
      typingBy: {},
      readBy: { [user.uid]: Date.now() },
      createdAt: serverTimestamp(),
    });
    return chatId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `socialChats/${chatId}`);
  }
}

export function subscribeChatMessages(
  chatId: string,
  onUpdate: (messages: SocialChatMessage[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'socialChats', chatId, 'messages'), limit(70)),
    (snap) => {
      const items: SocialChatMessage[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          chatId: String(raw.chatId || chatId),
          senderUid: String(raw.senderUid || ''),
          senderName: String(raw.senderName || 'Scholar'),
          senderAvatar: String(raw.senderAvatar || ''),
          text: String(raw.text || ''),
          mediaKind:
            raw.mediaKind === 'image' || raw.mediaKind === 'video' || raw.mediaKind === 'audio'
              ? raw.mediaKind
              : 'none',
          mediaUrl: String(raw.mediaUrl || ''),
          createdAt: toMillis(raw.createdAt),
        });
      });
      items.sort((a, b) => a.createdAt - b.createdAt);
      onUpdate(items);
    },
    (err) => console.error('Chat messages subscription error:', err)
  );
}

export async function sendChatMessage(
  user: User,
  profile: CommunityProfile,
  thread: SocialChatThread,
  payload: {
    text: string;
    mediaKind?: 'none' | 'image' | 'video' | 'audio';
    mediaUrl?: string;
  }
): Promise<string> {
  const msgId = makeSafeDocId('msg');
  const now = Date.now();
  const cleanText = payload.text.trim().slice(0, 4000);
  const mediaKind = payload.mediaKind || 'none';
  const mediaUrl = (payload.mediaUrl || '').trim().slice(0, 1200);
  if (!cleanText && !mediaUrl) throw new Error('Empty message.');

  try {
    await setDoc(doc(db, 'socialChats', thread.id, 'messages', msgId), {
      id: msgId,
      chatId: thread.id,
      senderUid: user.uid,
      senderName: profile.username.trim().slice(0, 80),
      senderAvatar: profile.avatarUrl.trim().slice(0, 1200),
      text: cleanText,
      mediaKind,
      mediaUrl,
      createdAt: serverTimestamp(),
    });

    const preview =
      cleanText.slice(0, 120) ||
      (mediaKind === 'audio'
        ? 'Voice message'
        : mediaKind === 'video'
          ? 'Sent a video'
          : mediaKind === 'image'
            ? 'Sent a photo'
            : 'New message');

    const nextTyping = { ...(thread.typingBy || {}) };
    delete nextTyping[user.uid];

    await updateDoc(doc(db, 'socialChats', thread.id), {
      lastMessageText: preview,
      lastMessageAt: now,
      lastSenderUid: user.uid,
      typingBy: nextTyping,
      readBy: { ...(thread.readBy || {}), [user.uid]: now },
    });

    // Notify other participants
    thread.participantUids
      .filter((pid) => pid && pid !== user.uid)
      .slice(0, 10)
      .forEach((recipientUid) => {
        void sendCommunityNotification(user, profile.username, {
          recipientUid,
          kind: 'message',
          title: `New message from ${profile.username}`,
          body: preview,
          targetSection: 'messenger',
          targetId: thread.id,
        });
      });

    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `socialChats/${thread.id}/messages/${msgId}`);
  }
}

export async function setChatTyping(
  thread: SocialChatThread,
  uid: string,
  isTyping: boolean
): Promise<void> {
  try {
    const nextTyping = { ...(thread.typingBy || {}) };
    if (isTyping) {
      nextTyping[uid] = Date.now();
    } else {
      delete nextTyping[uid];
    }
    await updateDoc(doc(db, 'socialChats', thread.id), {
      typingBy: nextTyping,
    });
  } catch {
    // Non-critical live typing indicator
  }
}

export async function markChatRead(thread: SocialChatThread, uid: string): Promise<void> {
  try {
    const lastRead = thread.readBy?.[uid] || 0;
    if (lastRead >= thread.lastMessageAt) return;
    await updateDoc(doc(db, 'socialChats', thread.id), {
      readBy: { ...(thread.readBy || {}), [uid]: Date.now() },
    });
  } catch {
    // Ignore transient read receipt update
  }
}

// Notifications & Reports & Admin Guidelines
export async function sendCommunityNotification(
  actor: User,
  actorName: string,
  payload: {
    recipientUid: string;
    kind: CommunityNotificationKind;
    title: string;
    body: string;
    targetSection: CommunitySectionTab;
    targetId: string;
  }
): Promise<void> {
  if (!payload.recipientUid || payload.recipientUid === actor.uid) return;
  const id = makeSafeDocId('ntf');
  const path = `communityNotifications/${id}`;
  try {
    await setDoc(doc(db, 'communityNotifications', id), {
      id,
      recipientUid: payload.recipientUid,
      actorUid: actor.uid,
      actorName: (actorName || 'Scholar').trim().slice(0, 80),
      kind: payload.kind,
      title: payload.title.trim().slice(0, 140),
      body: payload.body.trim().slice(0, 400),
      targetSection: payload.targetSection,
      targetId: payload.targetId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not send community notification:', path, err);
  }
}

export async function markCommunityNotificationRead(notifId: string): Promise<void> {
  const path = `communityNotifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'communityNotifications', notifId), {
      read: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllCommunityNotificationsRead(notifIds: string[]): Promise<void> {
  if (notifIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    notifIds.slice(0, 50).forEach((id) => {
      batch.update(doc(db, 'communityNotifications', id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'communityNotifications');
  }
}

export async function submitCommunityReport(
  user: User,
  reporterName: string,
  payload: {
    targetType: CommunityReport['targetType'];
    targetId: string;
    targetAuthorUid: string;
    targetExcerpt: string;
    reason: string;
  }
): Promise<string> {
  const id = makeSafeDocId('rep');
  const path = `communityReports/${id}`;
  try {
    await setDoc(doc(db, 'communityReports', id), {
      id,
      reporterUid: user.uid,
      reporterName: (reporterName || 'Scholar').trim().slice(0, 80),
      targetType: payload.targetType,
      targetId: payload.targetId,
      targetAuthorUid: payload.targetAuthorUid,
      targetExcerpt: payload.targetExcerpt.trim().slice(0, 300),
      reason: payload.reason.trim().slice(0, 400),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moderateCommunityContent(
  targetType: CommunityReport['targetType'],
  targetId: string,
  status: CommunityModerationStatus
): Promise<void> {
  if (targetType === 'profile') {
    await adminSetUserSuspended(targetId, status !== 'active');
    return;
  }
  const colName =
    targetType === 'post'
      ? 'communityPosts'
      : targetType === 'comment'
        ? 'communityComments'
        : targetType === 'question'
          ? 'communityQuestions'
          : targetType === 'story'
            ? 'socialStories'
            : targetType === 'group'
              ? 'socialGroups'
              : 'communityAnswers';
  const path = `${colName}/${targetId}`;
  try {
    await updateDoc(doc(db, colName, targetId), {
      moderationStatus: status,
      ...(targetType === 'story' ? {} : { updatedAt: serverTimestamp() }),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function togglePinCommunityPost(postId: string, pinned: boolean): Promise<void> {
  const path = `communityPosts/${postId}`;
  try {
    await updateDoc(doc(db, 'communityPosts', postId), {
      pinned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCommunityReportStatus(
  reportId: string,
  status: CommunityReport['status']
): Promise<void> {
  const path = `communityReports/${reportId}`;
  try {
    await updateDoc(doc(db, 'communityReports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SocialGuidelinesDoc {
  en: string[];
  bn: string[];
  updatedAt: number;
}

export function subscribeSocialGuidelines(
  onUpdate: (docVal: SocialGuidelinesDoc) => void
): () => void {
  return onSnapshot(
    doc(db, 'system', 'socialGuidelines'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ en: COMMUNITY_GUIDELINES.en, bn: COMMUNITY_GUIDELINES.bn, updatedAt: 0 });
        return;
      }
      const d = snap.data();
      onUpdate({
        en: Array.isArray(d.en) && d.en.length > 0 ? d.en.map(String) : COMMUNITY_GUIDELINES.en,
        bn: Array.isArray(d.bn) && d.bn.length > 0 ? d.bn.map(String) : COMMUNITY_GUIDELINES.bn,
        updatedAt: toMillis(d.updatedAt),
      });
    },
    () => onUpdate({ en: COMMUNITY_GUIDELINES.en, bn: COMMUNITY_GUIDELINES.bn, updatedAt: 0 })
  );
}

export async function saveSocialGuidelines(en: string[], bn: string[]): Promise<void> {
  await setDoc(doc(db, 'system', 'socialGuidelines'), {
    en: en.map((l) => l.trim().slice(0, 300)).filter(Boolean).slice(0, 12),
    bn: bn.map((l) => l.trim().slice(0, 300)).filter(Boolean).slice(0, 12),
    updatedAt: serverTimestamp(),
  });
}

// ============================================================
// LIVE ROOMS (Real-time Firestore status, heartbeats, chat & reactions)
// ============================================================
export const STALE_LIVE_MAX_AGE_MS = 4 * 60 * 60 * 1000; // 4 hours without update/end

export function isLiveSessionActive(
  live: Pick<SocialLiveSession, 'status' | 'startedAt' | 'updatedAt'>,
  nowMs = Date.now()
): boolean {
  if (live.status !== 'live') return false;
  const lastActivity = Math.max(Number(live.updatedAt) || 0, Number(live.startedAt) || 0);
  if (lastActivity <= 0) return true;
  return nowMs - lastActivity <= STALE_LIVE_MAX_AGE_MS;
}

export function subscribeSocialLives(
  onUpdate: (lives: SocialLiveSession[]) => void
): () => void {
  const q = query(
    collection(db, 'socialLives'),
    where('moderationStatus', '==', 'active'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialLiveSession[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        const mode: SocialLiveMode =
          raw.mode === 'audio' || raw.mode === 'screen' ? raw.mode : 'camera';
        const roomType: SocialLiveSession['roomType'] =
          raw.roomType === 'coaching' || raw.roomType === 'group' || raw.roomType === 'solo_qa'
            ? raw.roomType
            : 'group';
        items.push({
          id: String(raw.id || d.id),
          hostUid: String(raw.hostUid || ''),
          hostName: String(raw.hostName || 'Scholar'),
          hostAvatar: String(raw.hostAvatar || ''),
          title: String(raw.title || 'Live Session'),
          description: String(raw.description || ''),
          topic: String(raw.topic || 'General'),
          mode,
          roomType,
          visibility: raw.visibility === 'private' ? 'private' : 'public',
          approvalRequired: Boolean(raw.approvalRequired),
          hasPasscode: Boolean(raw.hasPasscode),
          coachInfo: typeof raw.coachInfo === 'string' && raw.coachInfo ? raw.coachInfo : undefined,
          maxParticipants:
            typeof raw.maxParticipants === 'number' && Number.isFinite(raw.maxParticipants)
              ? Math.min(50, Math.max(2, Math.round(raw.maxParticipants)))
              : undefined,
          status: raw.status === 'ended' ? 'ended' : 'live',
          reactionsCount: Math.max(0, Number(raw.reactionsCount) || 0),
          peakViewers: Math.max(0, Number(raw.peakViewers) || 0),
          moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
          recordingUrl: typeof raw.recordingUrl === 'string' && raw.recordingUrl ? raw.recordingUrl : undefined,
          recordingThumbUrl:
            typeof raw.recordingThumbUrl === 'string' && raw.recordingThumbUrl
              ? raw.recordingThumbUrl
              : undefined,
          endedPostId: typeof raw.endedPostId === 'string' && raw.endedPostId ? raw.endedPostId : undefined,
          startedAt: toMillis(raw.startedAt),
          endedAt: raw.endedAt ? toMillis(raw.endedAt) : 0,
          updatedAt: toMillis(raw.updatedAt || raw.startedAt),
        });
      });
      items.sort((a, b) => {
        if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
        return b.startedAt - a.startedAt;
      });
      onUpdate(items);
    },
    (err) => console.warn('Social lives subscription warning:', err)
  );
}

export async function createSocialLive(
  user: User,
  profile: CommunityProfile,
  payload: {
    title: string;
    description?: string;
    topic: string;
    mode: SocialLiveMode;
    roomType?: SocialLiveSession['roomType'];
    visibility?: 'public' | 'private';
    approvalRequired?: boolean;
    hasPasscode?: boolean;
    coachInfo?: string;
    maxParticipants?: number;
  }
): Promise<string> {
  const id = makeSafeDocId('live');
  const path = `socialLives/${id}`;
  const roomType = payload.roomType || 'group';
  const visibility = payload.visibility === 'private' ? 'private' : 'public';
  const maxParticipants =
    roomType === 'coaching'
      ? 2
      : Math.min(50, Math.max(2, Math.round(payload.maxParticipants || 16)));
  try {
    await setDoc(doc(db, 'socialLives', id), {
      id,
      hostUid: user.uid,
      hostName: profile.username.trim().slice(0, 80) || 'Scholar',
      hostAvatar: (profile.avatarUrl || '').trim().slice(0, 1200),
      title: payload.title.trim().slice(0, 120),
      description: (payload.description || '').trim().slice(0, 500),
      topic: payload.topic.trim().slice(0, 48) || 'Study',
      mode: payload.mode,
      roomType,
      visibility,
      approvalRequired: Boolean(payload.approvalRequired),
      hasPasscode: Boolean(payload.hasPasscode),
      ...(payload.coachInfo?.trim() ? { coachInfo: payload.coachInfo.trim().slice(0, 240) } : {}),
      maxParticipants,
      status: 'live',
      reactionsCount: 0,
      peakViewers: 1,
      moderationStatus: 'active',
      startedAt: serverTimestamp(),
      endedAt: 0,
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function endSocialLive(
  liveId: string,
  extras?: { recordingUrl?: string; recordingThumbUrl?: string; endedPostId?: string }
): Promise<void> {
  const path = `socialLives/${liveId}`;
  try {
    await updateDoc(doc(db, 'socialLives', liveId), {
      status: 'ended',
      endedAt: serverTimestamp(),
      ...(extras?.recordingUrl ? { recordingUrl: extras.recordingUrl.slice(0, 1200) } : {}),
      ...(extras?.recordingThumbUrl ? { recordingThumbUrl: extras.recordingThumbUrl.slice(0, 1200) } : {}),
      ...(extras?.endedPostId ? { endedPostId: extras.endedPostId.slice(0, 128) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSocialLiveRecording(
  liveId: string,
  extras: { recordingUrl?: string; recordingThumbUrl?: string; endedPostId?: string }
): Promise<void> {
  const path = `socialLives/${liveId}`;
  try {
    const patch: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (extras.recordingUrl) patch.recordingUrl = extras.recordingUrl.slice(0, 1200);
    if (extras.recordingThumbUrl) patch.recordingThumbUrl = extras.recordingThumbUrl.slice(0, 1200);
    if (extras.endedPostId) patch.endedPostId = extras.endedPostId.slice(0, 128);
    await updateDoc(doc(db, 'socialLives', liveId), patch);
  } catch (err) {
    console.warn('Could not update live recording metadata:', err);
  }
}

export async function deleteSocialLive(liveId: string): Promise<void> {
  const path = `socialLives/${liveId}`;
  try {
    await deleteDoc(doc(db, 'socialLives', liveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function bumpLiveReactionCount(liveId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'socialLives', liveId), {
      reactionsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not bump live reaction:', err);
  }
}

export function subscribeLiveMessages(
  liveId: string,
  onUpdate: (messages: SocialLiveMessage[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'socialLives', liveId, 'messages'), limit(150)),
    (snap) => {
      const items: SocialLiveMessage[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          liveId: String(raw.liveId || liveId),
          senderUid: String(raw.senderUid || ''),
          senderName: String(raw.senderName || 'Scholar'),
          senderAvatar: String(raw.senderAvatar || ''),
          text: String(raw.text || ''),
          reactionEmoji:
            typeof raw.reactionEmoji === 'string' && raw.reactionEmoji
              ? raw.reactionEmoji
              : undefined,
          createdAt: toMillis(raw.createdAt),
        });
      });
      items.sort((a, b) => a.createdAt - b.createdAt);
      onUpdate(items);
    },
    (err) => console.warn('Live messages subscription warning:', err)
  );
}

export async function sendLiveMessage(
  user: User,
  profile: CommunityProfile,
  liveId: string,
  payload: { text: string; reactionEmoji?: string }
): Promise<string> {
  const msgId = makeSafeDocId('lmsg');
  const path = `socialLives/${liveId}/messages/${msgId}`;
  try {
    await setDoc(doc(db, 'socialLives', liveId, 'messages', msgId), {
      id: msgId,
      liveId,
      senderUid: user.uid,
      senderName: profile.username.trim().slice(0, 80) || 'Scholar',
      senderAvatar: (profile.avatarUrl || '').trim().slice(0, 1200),
      text: payload.text.trim().slice(0, 400),
      ...(payload.reactionEmoji ? { reactionEmoji: payload.reactionEmoji.slice(0, 12) } : {}),
      createdAt: serverTimestamp(),
    });
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function sendLiveViewerHeartbeat(
  user: User,
  profile: CommunityProfile,
  liveId: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'socialLives', liveId, 'viewers', user.uid), {
      uid: user.uid,
      displayName: profile.username.trim().slice(0, 80) || 'Scholar',
      avatarUrl: (profile.avatarUrl || '').trim().slice(0, 1200),
      lastHeartbeatAt: Date.now(),
    });
  } catch {
    // Non-critical live heartbeat
  }
}

export function subscribeLiveViewers(
  liveId: string,
  onUpdate: (viewers: SocialLiveViewer[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'socialLives', liveId, 'viewers'), limit(120)),
    (snap) => {
      const items: SocialLiveViewer[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          uid: String(raw.uid || d.id),
          displayName: String(raw.displayName || 'Scholar'),
          avatarUrl: String(raw.avatarUrl || ''),
          lastHeartbeatAt: Number(raw.lastHeartbeatAt) || 0,
        });
      });
      onUpdate(items);
    },
    (err) => console.warn('Live viewers subscription warning:', err)
  );
}

export async function joinLiveStage(
  user: User,
  profile: CommunityProfile,
  liveId: string,
  payload: {
    mode: SocialLiveMode;
    micEnabled: boolean;
    camEnabled: boolean;
    sessionEpoch: number;
    joinedAt?: number;
  }
): Promise<void> {
  const now = Date.now();
  await setDoc(doc(db, 'socialLives', liveId, 'participants', user.uid), {
    uid: user.uid,
    displayName: profile.username.trim().slice(0, 80) || 'Scholar',
    avatarUrl: (profile.avatarUrl || '').trim().slice(0, 1200),
    mode: payload.mode,
    micEnabled: Boolean(payload.micEnabled),
    camEnabled: Boolean(payload.camEnabled),
    sessionEpoch: Math.max(1, Math.round(payload.sessionEpoch)),
    joinedAt: Math.max(1, Math.round(payload.joinedAt || now)),
    lastHeartbeatAt: now,
  });
}

export async function leaveLiveStage(liveId: string, participantUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'socialLives', liveId, 'participants', participantUid));
  } catch {
    // Non-critical cleanup if already removed
  }
}

export function subscribeLiveStageParticipants(
  liveId: string,
  onUpdate: (participants: SocialLiveStageParticipant[]) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'socialLives', liveId, 'participants'), limit(32)),
    (snap) => {
      const items: SocialLiveStageParticipant[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        const mode: SocialLiveMode =
          raw.mode === 'audio' || raw.mode === 'screen' ? raw.mode : 'camera';
        items.push({
          uid: String(raw.uid || d.id),
          displayName: String(raw.displayName || 'Scholar'),
          avatarUrl: String(raw.avatarUrl || ''),
          mode,
          micEnabled: Boolean(raw.micEnabled),
          camEnabled: Boolean(raw.camEnabled),
          sessionEpoch: Math.max(1, Number(raw.sessionEpoch) || 1),
          joinedAt: Number(raw.joinedAt) || 0,
          lastHeartbeatAt: Number(raw.lastHeartbeatAt) || 0,
        });
      });
      items.sort((a, b) => a.joinedAt - b.joinedAt);
      onUpdate(items);
    },
    (err) => console.warn('Live stage participants warning:', err)
  );
}

export async function sendLiveRtcSignal(
  fromUser: User,
  liveId: string,
  payload: {
    toUid: string;
    sessionEpoch: number;
    kind: 'offer' | 'answer' | 'candidate';
    payload: string;
  }
): Promise<void> {
  if (!payload.toUid || payload.toUid === fromUser.uid) return;
  const signalId = makeSafeDocId('sig');
  try {
    await setDoc(doc(db, 'socialLives', liveId, 'signals', signalId), {
      id: signalId,
      liveId,
      fromUid: fromUser.uid,
      toUid: payload.toUid,
      sessionEpoch: Math.max(1, Math.round(payload.sessionEpoch)),
      kind: payload.kind,
      payload: payload.payload.slice(0, 32000),
      createdAt: Date.now(),
    });
  } catch (err) {
    console.warn('Could not send WebRTC signal:', err);
  }
}

export async function deleteLiveRtcSignal(liveId: string, signalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'socialLives', liveId, 'signals', signalId));
  } catch {
    // Non-critical signal cleanup
  }
}

export function subscribeLiveRtcSignals(
  liveId: string,
  myUid: string,
  onSignals: (signals: SocialLiveSignal[]) => void
): () => void {
  const q = query(
    collection(db, 'socialLives', liveId, 'signals'),
    where('toUid', '==', myUid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialLiveSignal[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        const kind =
          raw.kind === 'offer' || raw.kind === 'answer' || raw.kind === 'candidate'
            ? raw.kind
            : null;
        if (!kind) return;
        items.push({
          id: String(raw.id || d.id),
          liveId: String(raw.liveId || liveId),
          fromUid: String(raw.fromUid || ''),
          toUid: String(raw.toUid || myUid),
          sessionEpoch: Math.max(1, Number(raw.sessionEpoch) || 1),
          kind,
          payload: String(raw.payload || ''),
          createdAt: Number(raw.createdAt) || 0,
        });
      });
      items.sort((a, b) => a.createdAt - b.createdAt);
      onSignals(items);
    },
    (err) => console.warn('WebRTC signal subscription warning:', err)
  );
}

// ============================================================
// SHARED COMMUNITY NASHEEDS (Firestore + Built-in verified catalog)
// ============================================================
export function subscribeSocialNasheeds(
  onUpdate: (tracks: NasheedTrack[]) => void
): () => void {
  const q = query(collection(db, 'socialNasheeds'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items: NasheedTrack[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        const cat: NasheedCategory =
          raw.category === 'arabic' || raw.category === 'tilawat' || raw.category === 'community'
            ? raw.category
            : 'bangla';
        items.push({
          id: String(raw.id || d.id),
          title: String(raw.title || 'Nasheed'),
          artist: String(raw.artist || 'Community'),
          category: cat,
          audioUrl: String(raw.audioUrl || ''),
          durationSec:
            typeof raw.durationSec === 'number' && Number.isFinite(raw.durationSec)
              ? raw.durationSec
              : undefined,
          description: typeof raw.description === 'string' ? raw.description : undefined,
          addedByUid: typeof raw.addedByUid === 'string' ? raw.addedByUid : undefined,
          addedByName: typeof raw.addedByName === 'string' ? raw.addedByName : undefined,
          isBuiltIn: false,
          createdAt: toMillis(raw.createdAt),
        });
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(items);
    },
    (err) => console.warn('Social nasheeds subscription warning:', err)
  );
}

export async function createSocialNasheed(
  user: User,
  profile: CommunityProfile,
  payload: {
    title: string;
    artist: string;
    category: NasheedCategory;
    audioUrl: string;
    description?: string;
    durationSec?: number;
  }
): Promise<string> {
  const id = makeSafeDocId('nsh');
  const path = `socialNasheeds/${id}`;
  try {
    await setDoc(doc(db, 'socialNasheeds', id), {
      id,
      title: payload.title.trim().slice(0, 120),
      artist: payload.artist.trim().slice(0, 80) || profile.username.trim().slice(0, 80),
      category: payload.category,
      audioUrl: payload.audioUrl.trim().slice(0, 1200),
      description: (payload.description || '').trim().slice(0, 300),
      ...(typeof payload.durationSec === 'number' && Number.isFinite(payload.durationSec)
        ? { durationSec: Math.max(0, Math.round(payload.durationSec)) }
        : {}),
      addedByUid: user.uid,
      addedByName: profile.username.trim().slice(0, 80) || 'Scholar',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSocialNasheed(trackId: string): Promise<void> {
  const path = `socialNasheeds/${trackId}`;
  try {
    await deleteDoc(doc(db, 'socialNasheeds', trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function leaveLiveViewer(liveId: string, viewerUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'socialLives', liveId, 'viewers', viewerUid));
  } catch {
    // Non-critical viewer cleanup
  }
}

// ============================================================
// CROSS-SERVER 1-ON-1 CALL SIGNALING (socialCalls + /signals)
// ============================================================
export interface SocialCallDoc {
  id: string;
  roomId: string;
  callerUid: string;
  callerName: string;
  callerAvatar: string;
  calleeUid: string;
  calleeName: string;
  mode: 'audio' | 'video';
  status: 'ringing' | 'accepted' | 'declined' | 'ended' | 'missed';
  createdAt: number;
  updatedAt: number;
}

export async function createSocialCallInvite(
  user: User,
  profile: CommunityProfile,
  payload: {
    callId: string;
    calleeUid: string;
    calleeName: string;
    mode: 'audio' | 'video';
  }
): Promise<void> {
  if (!payload.callId || !payload.calleeUid || payload.calleeUid === user.uid) return;
  try {
    await setDoc(doc(db, 'socialCalls', payload.callId), {
      id: payload.callId,
      roomId: payload.callId,
      callerUid: user.uid,
      callerName: profile.username.trim().slice(0, 80) || user.displayName?.slice(0, 80) || 'Scholar',
      callerAvatar: (profile.avatarUrl || '').trim().slice(0, 1200),
      calleeUid: payload.calleeUid,
      calleeName: payload.calleeName.trim().slice(0, 80) || 'Scholar',
      mode: payload.mode === 'audio' ? 'audio' : 'video',
      status: 'ringing',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Firestore call invite warning:', err);
  }
}

export async function updateSocialCallStatus(
  callId: string,
  status: 'accepted' | 'declined' | 'ended' | 'missed'
): Promise<void> {
  if (!callId) return;
  try {
    await updateDoc(doc(db, 'socialCalls', callId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical if doc already terminal or deleted
  }
}

export function subscribeIncomingSocialCalls(
  myUid: string,
  onCalls: (calls: SocialCallDoc[]) => void
): () => void {
  const q = query(
    collection(db, 'socialCalls'),
    where('calleeUid', '==', myUid),
    limit(15)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialCallDoc[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          roomId: String(raw.roomId || d.id),
          callerUid: String(raw.callerUid || ''),
          callerName: String(raw.callerName || 'ZIHNORA Scholar'),
          callerAvatar: String(raw.callerAvatar || ''),
          calleeUid: String(raw.calleeUid || myUid),
          calleeName: String(raw.calleeName || 'Scholar'),
          mode: raw.mode === 'audio' ? 'audio' : 'video',
          status:
            raw.status === 'accepted' ||
            raw.status === 'declined' ||
            raw.status === 'ended' ||
            raw.status === 'missed'
              ? raw.status
              : 'ringing',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt || raw.createdAt),
        });
      });
      items.sort((a, b) => b.createdAt - a.createdAt);
      onCalls(items);
    },
    (err) => console.warn('Incoming call subscription warning:', err)
  );
}

export function subscribeSocialCallDoc(
  callId: string,
  onUpdate: (call: SocialCallDoc | null) => void
): () => void {
  return onSnapshot(
    doc(db, 'socialCalls', callId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const raw = snap.data();
      onUpdate({
        id: String(raw.id || snap.id),
        roomId: String(raw.roomId || snap.id),
        callerUid: String(raw.callerUid || ''),
        callerName: String(raw.callerName || 'ZIHNORA Scholar'),
        callerAvatar: String(raw.callerAvatar || ''),
        calleeUid: String(raw.calleeUid || ''),
        calleeName: String(raw.calleeName || 'Scholar'),
        mode: raw.mode === 'audio' ? 'audio' : 'video',
        status:
          raw.status === 'accepted' ||
          raw.status === 'declined' ||
          raw.status === 'ended' ||
          raw.status === 'missed'
            ? raw.status
            : 'ringing',
        createdAt: toMillis(raw.createdAt),
        updatedAt: toMillis(raw.updatedAt || raw.createdAt),
      });
    },
    (err) => console.warn('Call doc subscription warning:', err)
  );
}

export async function sendDirectCallRtcSignal(
  fromUser: User,
  callId: string,
  payload: {
    toUid: string;
    sessionEpoch: number;
    kind: 'offer' | 'answer' | 'candidate';
    payload: string;
  }
): Promise<void> {
  if (!callId || !payload.toUid || payload.toUid === fromUser.uid) return;
  const signalId = makeSafeDocId('csig');
  try {
    await setDoc(doc(db, 'socialCalls', callId, 'signals', signalId), {
      id: signalId,
      callId,
      fromUid: fromUser.uid,
      toUid: payload.toUid,
      sessionEpoch: Math.max(1, Math.round(payload.sessionEpoch)),
      kind: payload.kind,
      payload: payload.payload.slice(0, 32000),
      createdAt: Date.now(),
    });
  } catch (err) {
    console.warn('Could not send direct call WebRTC signal:', err);
  }
}

export async function deleteDirectCallRtcSignal(callId: string, signalId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'socialCalls', callId, 'signals', signalId));
  } catch {
    // Non-critical signal cleanup
  }
}

export function subscribeDirectCallRtcSignals(
  callId: string,
  myUid: string,
  onSignals: (signals: SocialLiveSignal[]) => void
): () => void {
  const q = query(
    collection(db, 'socialCalls', callId, 'signals'),
    where('toUid', '==', myUid),
    limit(250)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: SocialLiveSignal[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        const kind =
          raw.kind === 'offer' || raw.kind === 'answer' || raw.kind === 'candidate'
            ? raw.kind
            : null;
        if (!kind) return;
        items.push({
          id: String(raw.id || d.id),
          liveId: String(raw.callId || callId),
          fromUid: String(raw.fromUid || ''),
          toUid: String(raw.toUid || myUid),
          sessionEpoch: Math.max(1, Number(raw.sessionEpoch) || 1),
          kind,
          payload: String(raw.payload || ''),
          createdAt: Number(raw.createdAt) || 0,
        });
      });
      items.sort((a, b) => a.createdAt - b.createdAt);
      onSignals(items);
    },
    (err) => console.warn('Direct call signal subscription warning:', err)
  );
}


