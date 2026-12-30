import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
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
} from './types';
import {
  computeContributionScore,
  computeEarnedBadges,
  DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
} from './data/communityData';

function toMillis(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function createDefaultCommunityProfile(
  uid: string,
  displayName: string,
  avatarUrl: string | null,
  academicLevel: AcademicLevel,
  favouriteSubjects: string[]
): CommunityProfile {
  return {
    uid,
    username: (displayName || 'ZIHNORA Scholar').trim().slice(0, 80) || 'ZIHNORA Scholar',
    bio: '',
    avatarUrl: (avatarUrl || '').trim().slice(0, 1000),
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
    updatedAt: Date.now(),
  };
}

export function createDefaultCommunityPrivatePrefs(uid: string): CommunityPrivatePrefs {
  return {
    uid,
    bookmarkedPostIds: [],
    blockedUserIds: [],
    notificationPrefs: { ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS },
    updatedAt: Date.now(),
  };
}

export function subscribePublicCommunityProfiles(
  onUpdate: (profiles: CommunityProfile[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'communityProfiles';
  const q = query(collection(db, path), where('showProfilePublicly', '==', true), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityProfile[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          uid: String(raw.uid || d.id),
          username: String(raw.username || 'Scholar'),
          bio: String(raw.bio || ''),
          avatarUrl: String(raw.avatarUrl || ''),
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
          updatedAt: toMillis(raw.updatedAt),
        });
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
      const raw = snap.data();
      onUpdate({
        uid: String(raw.uid || snap.id),
        username: String(raw.username || 'Scholar'),
        bio: String(raw.bio || ''),
        avatarUrl: String(raw.avatarUrl || ''),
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
        updatedAt: toMillis(raw.updatedAt),
      });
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

  try {
    await setDoc(doc(db, 'communityProfiles', user.uid), {
      uid: user.uid,
      username: (profile.username || user.displayName || 'Scholar').trim().slice(0, 80),
      bio: (profile.bio || '').trim().slice(0, 400),
      avatarUrl: (profile.avatarUrl || '').trim().slice(0, 1000),
      academicLevel: profile.academicLevel || 'hsc',
      favouriteSubjects: (profile.favouriteSubjects || []).map((s) => String(s).trim().slice(0, 48)).filter(Boolean).slice(0, 12),
      joinedGroups: (profile.joinedGroups || []).map((g) => String(g).trim().slice(0, 32)).filter(Boolean).slice(0, 8),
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
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
      notificationPrefs: {
        comments: Boolean(prefs.notificationPrefs.comments),
        replies: Boolean(prefs.notificationPrefs.replies),
        helpfulAnswers: Boolean(prefs.notificationPrefs.helpfulAnswers),
        groupActivities: Boolean(prefs.notificationPrefs.groupActivities),
        challengeUpdates: Boolean(prefs.notificationPrefs.challengeUpdates),
        achievements: Boolean(prefs.notificationPrefs.achievements),
        quietMode: Boolean(prefs.notificationPrefs.quietMode),
        blockDuringFocus: Boolean(prefs.notificationPrefs.blockDuringFocus),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeCommunityPosts(
  isAdmin: boolean,
  onUpdate: (posts: CommunityPost[]) => void
): () => void {
  const path = 'communityPosts';
  const q = isAdmin
    ? query(collection(db, path), limit(80))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityPost[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          authorUid: String(raw.authorUid || ''),
          authorName: String(raw.authorName || 'Scholar'),
          authorAvatar: String(raw.authorAvatar || ''),
          authorLevel: (raw.authorLevel as AcademicLevel) || 'hsc',
          category: (raw.category as CommunityPostCategory) || 'Academic Discussion',
          subject: String(raw.subject || ''),
          groupId: (raw.groupId as CommunitySubjectGroupId | 'none') || 'none',
          title: String(raw.title || ''),
          content: String(raw.content || ''),
          achievementSummary: raw.achievementSummary ? String(raw.achievementSummary) : undefined,
          likesCount: 0,
          commentsCount: 0,
          pinned: Boolean(raw.pinned),
          moderationStatus: (raw.moderationStatus as CommunityModerationStatus) || 'active',
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt - a.createdAt;
      });
      onUpdate(items);
    },
    (err) => {
      console.error('Community posts subscription error:', err);
    }
  );
}

export function subscribeCommunityComments(
  isAdmin: boolean,
  onUpdate: (comments: CommunityComment[]) => void
): () => void {
  const path = 'communityComments';
  const q = isAdmin
    ? query(collection(db, path), limit(150))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(150));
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
    ? query(collection(db, path), limit(80))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(80));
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
    ? query(collection(db, path), limit(150))
    : query(collection(db, path), where('moderationStatus', '==', 'active'), limit(150));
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
  const q = query(collection(db, path), limit(300));
  return onSnapshot(
    q,
    (snap) => {
      const items: CommunityReaction[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        items.push({
          id: String(raw.id || d.id),
          targetType: raw.targetType === 'answer' ? 'answer' : 'post',
          targetId: String(raw.targetId || ''),
          uid: String(raw.uid || ''),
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
  const q = query(
    collection(db, path),
    where('recipientUid', '==', uid),
    limit(60)
  );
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
    ? query(collection(db, path), limit(80))
    : query(collection(db, path), where('reporterUid', '==', user.uid), limit(40));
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
    groupId: CommunitySubjectGroupId | 'none';
    title: string;
    content: string;
    achievementSummary?: string;
  }
): Promise<string> {
  const id = makeSafeDocId('post');
  const path = `communityPosts/${id}`;
  try {
    await setDoc(doc(db, 'communityPosts', id), {
      id,
      authorUid: user.uid,
      authorName: profile.username.trim().slice(0, 80),
      authorAvatar: profile.avatarUrl.trim().slice(0, 1000),
      authorLevel: profile.academicLevel,
      category: payload.category,
      subject: payload.subject.trim().slice(0, 64),
      groupId: payload.groupId,
      title: payload.title.trim().slice(0, 160),
      content: payload.content.trim().slice(0, 4000),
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
      authorAvatar: profile.avatarUrl.trim().slice(0, 1000),
      body: payload.body.trim().slice(0, 1500),
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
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
      authorAvatar: profile.avatarUrl.trim().slice(0, 1000),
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
      authorAvatar: profile.avatarUrl.trim().slice(0, 1000),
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

export async function toggleCommunityReaction(
  user: User,
  targetType: 'post' | 'answer',
  targetId: string,
  currentlyActive: boolean
): Promise<void> {
  const reactionId = `${targetType}_${targetId}_${user.uid}`;
  const path = `communityReactions/${reactionId}`;
  try {
    if (currentlyActive) {
      await deleteDoc(doc(db, 'communityReactions', reactionId));
    } else {
      await setDoc(doc(db, 'communityReactions', reactionId), {
        id: reactionId,
        targetType,
        targetId,
        uid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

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
    // Notifications must not break core user actions if recipient/prefs fail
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
  const colName =
    targetType === 'post'
      ? 'communityPosts'
      : targetType === 'comment'
        ? 'communityComments'
        : targetType === 'question'
          ? 'communityQuestions'
          : 'communityAnswers';
  const path = `${colName}/${targetId}`;
  try {
    await updateDoc(doc(db, colName, targetId), {
      moderationStatus: status,
      updatedAt: serverTimestamp(),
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
