import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  Bell,
  BellOff,
  Flame,
  HelpCircle,
  Home,
  LogIn,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trophy,
  User as UserIcon,
  Users,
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
  ScholarLeaderboardEntry,
} from '../../types';
import {
  COMMUNITY_BADGES,
  COMMUNITY_CHALLENGES,
  COMMUNITY_STUDY_GROUPS,
  computeContributionScore,
  computeEarnedBadges,
  DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
} from '../../data/communityData';
import {
  createCommunityAnswer,
  createCommunityComment,
  createCommunityPost,
  createCommunityQuestion,
  createDefaultCommunityPrivatePrefs,
  createDefaultCommunityProfile,
  deleteCommunityPost,
  markAllCommunityNotificationsRead,
  markAnswerMostHelpful,
  markCommunityNotificationRead,
  moderateCommunityContent,
  saveCommunityPrivatePrefs,
  saveCommunityProfile,
  sendCommunityNotification,
  submitCommunityReport,
  subscribeCommunityAnswers,
  subscribeCommunityComments,
  subscribeCommunityNotifications,
  subscribeCommunityPosts,
  subscribeCommunityPrivatePrefs,
  subscribeCommunityQuestions,
  subscribeCommunityReactions,
  subscribeCommunityReports,
  subscribeOwnCommunityProfile,
  subscribePublicCommunityProfiles,
  toggleCommunityReaction,
  togglePinCommunityPost,
  updateCommunityReportStatus,
} from '../../communityFirebase';
import { getDateKey } from '../../utils/storage';
import { CommunityHomeView } from './CommunityHomeView';
import { CommunityFeedView } from './CommunityFeedView';
import { CommunityGroupsView } from './CommunityGroupsView';
import { CommunityQAView } from './CommunityQAView';
import { CommunityChallengesView } from './CommunityChallengesView';
import { CommunityLeaderboardView } from './CommunityLeaderboardView';
import { CommunityNotificationsView } from './CommunityNotificationsView';
import { CommunityProfileView } from './CommunityProfileView';
import { CommunityModerationView } from './CommunityModerationView';

const LOCAL_PREFS_KEY = 'zihnora_community_local_prefs_v1';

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
  onRequestSignIn,
}) => {
  const isBn = language === 'bn';
  const todayDateKey = getDateKey();
  const isSignedIn = Boolean(fbUser?.uid);
  const currentUid = fbUser?.uid || null;

  const [activeTab, setActiveTab] = useState<CommunitySectionTab>('home');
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
  const [reactions, setReactions] = useState<CommunityReaction[]>([]);
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [reports, setReports] = useState<CommunityReport[]>([]);

  const [inspectedProfile, setInspectedProfile] = useState<CommunityProfile | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Public & shared real-time streams
  useEffect(() => {
    const unsubProfiles = subscribePublicCommunityProfiles(setPublicProfiles);
    const unsubPosts = subscribeCommunityPosts(isAdmin, setPosts);
    const unsubComments = subscribeCommunityComments(isAdmin, setComments);
    const unsubQuestions = subscribeCommunityQuestions(isAdmin, setQuestions);
    const unsubAnswers = subscribeCommunityAnswers(isAdmin, setAnswers);
    const unsubReactions = subscribeCommunityReactions(setReactions);

    return () => {
      unsubProfiles();
      unsubPosts();
      unsubComments();
      unsubQuestions();
      unsubAnswers();
      unsubReactions();
    };
  }, [isAdmin]);

  // Authenticated private & user-scoped real-time streams
  useEffect(() => {
    if (!fbUser) {
      setOwnProfileDoc(null);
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
    const unsubNotifs = subscribeCommunityNotifications(fbUser.uid, setNotifications);
    const unsubReports = subscribeCommunityReports(fbUser, isAdmin, setReports);

    return () => {
      unsubOwnProfile();
      unsubPrefs();
      unsubNotifs();
      unsubReports();
    };
  }, [fbUser, isAdmin]);

  // Build fallback profile merged with user account defaults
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

  // Compute live anti-farming contribution counts across all active community records
  const liveMetricsByUid = useMemo(() => {
    const map = new Map<string, { posts: number; answers: number; helpful: number }>();
    const bump = (uid: string, field: 'posts' | 'answers' | 'helpful', delta = 1) => {
      if (!uid) return;
      const cur = map.get(uid) || { posts: 0, answers: 0, helpful: 0 };
      cur[field] += delta;
      map.set(uid, cur);
    };

    const answerHelpfulVotes = new Map<string, number>();
    reactions.forEach((r) => {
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
  }, [posts, answers, reactions]);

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

  const enrichedPosts = useMemo(() => {
    const likesMap = new Map<string, number>();
    const commentsMap = new Map<string, number>();
    reactions.forEach((r) => {
      if (r.targetType === 'post') likesMap.set(r.targetId, (likesMap.get(r.targetId) || 0) + 1);
    });
    comments.forEach((c) => {
      if (c.targetType === 'post' && c.moderationStatus === 'active') {
        commentsMap.set(c.targetId, (commentsMap.get(c.targetId) || 0) + 1);
      }
    });
    return posts.map((p) => ({
      ...p,
      likesCount: likesMap.get(p.id) || 0,
      commentsCount: commentsMap.get(p.id) || 0,
    }));
  }, [posts, reactions, comments]);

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
    reactions.forEach((r) => {
      if (r.targetType === 'answer') {
        votesMap.set(r.targetId, (votesMap.get(r.targetId) || 0) + 1);
      }
    });
    return answers.map((a) => ({
      ...a,
      helpfulVotesCount: votesMap.get(a.id) || 0,
    }));
  }, [answers, reactions]);

  const quietMode = privatePrefs.notificationPrefs.quietMode;
  const focusSessionBlockingActive =
    isFocusSessionActive && privatePrefs.notificationPrefs.blockDuringFocus;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;
  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;

  const showToast = (msg: string) => {
    if (quietMode || focusSessionBlockingActive) return;
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  // Ensure profile doc exists before/after user actions
  const persistOwnProfile = async (nextProfile: CommunityProfile) => {
    if (!fbUser) return;
    await saveCommunityProfile(fbUser, nextProfile, streakDays);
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

  const handleCreatePost = async (payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: CommunitySubjectGroupId | 'none';
    title: string;
    content: string;
    achievementSummary?: string;
  }) => {
    if (!fbUser) return;
    const prevBadges = new Set<CommunityBadgeId>(myProfile.earnedBadges);
    const postId = await createCommunityPost(fbUser, myProfile, payload);
    const updatedProfile: CommunityProfile = {
      ...myProfile,
      postsCount: myProfile.postsCount + 1,
    };
    await persistOwnProfile(updatedProfile);

    // Check newly unlocked badges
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
      showToast(isBn ? 'পোস্ট সফলভাবে প্রকাশিত হয়েছে।' : 'Post published to community.');
    }

    // Notify group members if group post
    if (payload.groupId !== 'none') {
      const groupMeta = COMMUNITY_STUDY_GROUPS.find((g) => g.id === payload.groupId);
      const recipients = enrichedPublicProfiles
        .filter((p) => p.uid !== fbUser.uid && p.joinedGroups.includes(payload.groupId as CommunitySubjectGroupId))
        .slice(0, 6);
      await Promise.all(
        recipients.map((rec) =>
          sendCommunityNotification(fbUser, myProfile.username, {
            recipientUid: rec.uid,
            kind: 'group',
            title: isBn
              ? `${groupMeta?.nameBn || payload.subject} গ্রুপে নতুন আলোচনা`
              : `New discussion in ${groupMeta?.nameEn || payload.subject}`,
            body: payload.title,
            targetSection: 'groups',
            targetId: postId,
          })
        )
      );
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!fbUser) return;
    await deleteCommunityPost(postId);
    showToast(isBn ? 'পোস্ট মুছে ফেলা হয়েছে।' : 'Post deleted.');
  };

  const handleToggleLike = async (post: CommunityPost, currentlyLiked: boolean) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
    await toggleCommunityReaction(fbUser, 'post', post.id, currentlyLiked);
  };

  const handleToggleBookmark = async (postId: string) => {
    if (!fbUser) {
      onRequestSignIn();
      return;
    }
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
    await saveCommunityPrivatePrefs(fbUser, nextPrefs);
  };

  const handleCreateComment = async (post: CommunityPost, parentCommentId: string, body: string) => {
    if (!fbUser) return;
    if (!ownProfileDoc) await persistOwnProfile(myProfile);
    await createCommunityComment(fbUser, myProfile, {
      targetType: 'post',
      targetId: post.id,
      parentCommentId,
      body,
    });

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
          : `${myProfile.username} commented on "${post.title.slice(0, 40)}"`,
        body: body.slice(0, 120),
        targetSection: 'feed',
        targetId: post.id,
      });
    }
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
          ? `আপনার উত্তরটি সেরা সমাধান হিসেবে নির্বাচিত হয়েছে!`
          : `Your answer was highlighted as Most Helpful!`,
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
          : `Left ${meta?.nameEn || groupId} Study Group.`
        : isBn
          ? `${meta?.nameBn || groupId} স্টাডি গ্রুপে যুক্ত হয়েছেন!`
          : `Joined ${meta?.nameEn || groupId} Study Group!`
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
    showToast(isBn ? 'ব্যবহারকারীকে ব্লক করা হয়েছে।' : 'User hidden from your community feeds.');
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
  };

  const handleDismissReport = async (reportId: string) => {
    await updateCommunityReportStatus(reportId, 'dismissed');
  };

  const handleTogglePinPost = async (postId: string, nextPinned: boolean) => {
    await togglePinCommunityPost(postId, nextPinned);
  };

  const handleOpenAuthorProfile = (uid: string, fallbackName: string) => {
    const found =
      uid === myProfile.uid
        ? myProfile
        : enrichedPublicProfiles.find((p) => p.uid === uid) ||
          createDefaultCommunityProfile(uid, fallbackName, null, 'hsc', []);
    setInspectedProfile(found);
  };

  const navItems: {
    id: CommunitySectionTab;
    labelEn: string;
    labelBn: string;
    icon: React.ReactNode;
    badgeCount?: number;
  }[] = [
    { id: 'home', labelEn: 'Community Home', labelBn: 'কমিউনিটি হোম', icon: <Home className="w-3.5 h-3.5" /> },
    { id: 'feed', labelEn: 'Community Feed', labelBn: 'ফিড', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'groups', labelEn: 'Study Groups', labelBn: 'স্টাডি গ্রুপ', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'qa', labelEn: 'Ask & Learn', labelBn: 'প্রশ্ন ও উত্তর', icon: <HelpCircle className="w-3.5 h-3.5" /> },
    { id: 'challenges', labelEn: 'Challenges', labelBn: 'চ্যালেঞ্জ', icon: <Target className="w-3.5 h-3.5" /> },
    { id: 'leaderboard', labelEn: 'Leaderboard', labelBn: 'লিডারবোর্ড', icon: <Trophy className="w-3.5 h-3.5" /> },
    {
      id: 'notifications',
      labelEn: 'Notifications',
      labelBn: 'নোটিফিকেশন',
      icon: quietMode || focusSessionBlockingActive ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />,
      badgeCount: unreadNotificationsCount,
    },
    { id: 'profile', labelEn: 'My Profile', labelBn: 'আমার প্রোফাইল', icon: <UserIcon className="w-3.5 h-3.5" /> },
    ...(isAdmin
      ? [
          {
            id: 'moderation' as CommunitySectionTab,
            labelEn: 'Moderation',
            labelBn: 'মডারেশন',
            icon: <ShieldAlert className="w-3.5 h-3.5" />,
            badgeCount: pendingReportsCount,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      {/* Top Bar: Identity, Quiet/Focus Status & Horizontal Navigation */}
      <header
        className="fm-card p-4 sm:p-5 space-y-4"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                background: 'var(--fm-accent-soft)',
                borderColor: 'var(--fm-accent)',
                color: 'var(--fm-accent)',
              }}
            >
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight" style={{ color: 'var(--fm-text)' }}>
                  ZIHNORA COMMUNITY
                </h1>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  · {isBn ? 'কম স্ক্রলিং, বেশি শেখা' : 'Less distraction. More discipline.'}
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn
                  ? 'আপনার ফোকাস। আপনার কমিউনিটি। আপনার অগ্রগতি।'
                  : 'Your Focus. Your Community. Your Growth.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(quietMode || focusSessionBlockingActive) && (
              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{ color: 'var(--fm-cyan)', borderColor: 'var(--fm-cyan)' }}
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>
                  {focusSessionBlockingActive
                    ? isBn ? 'ফোকাস ব্লক সক্রিয়' : 'Focus Blocking On'
                    : isBn ? 'কোয়ায়েট মোড চালু' : 'Quiet Mode On'}
                </span>
              </button>
            )}

            {!isSignedIn ? (
              <button
                type="button"
                onClick={onRequestSignIn}
                className="fm-btn-primary px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isBn ? 'অংশ নিতে সাইন-ইন করুন' : 'Sign In to Participate'}</span>
              </button>
            ) : (
              <div
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 tabular-nums whitespace-nowrap"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
              >
                <Flame className="w-3.5 h-3.5" style={{ color: 'var(--fm-gold)' }} />
                <span>{myProfile.contributionScore} pts</span>
                <span style={{ color: 'var(--fm-muted)' }}>·</span>
                <Award className="w-3.5 h-3.5" style={{ color: 'var(--fm-cyan)' }} />
                <span>{myProfile.earnedBadges.length}/5</span>
              </div>
            )}
          </div>
        </div>

        {/* 8 (+1 Admin) Section Navigation */}
        <nav
          aria-label="ZIHNORA Community sections"
          className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t pb-0.5"
          style={{ borderColor: 'var(--fm-line)' }}
        >
          {navItems.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all"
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

      {/* Non-intrusive status confirmation (muted in Quiet Mode / Active Focus) */}
      {statusNotice && !quietMode && !focusSessionBlockingActive && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-green)', color: 'var(--fm-green)' }}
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

      {/* Active Section View */}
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
          onNavigateSection={setActiveTab}
          onToggleQuietMode={handleToggleQuietMode}
          onOpenUserProfile={setInspectedProfile}
        />
      )}

      {activeTab === 'feed' && (
        <CommunityFeedView
          language={language}
          isSignedIn={isSignedIn}
          isAdmin={isAdmin}
          currentUid={currentUid}
          todayFocusMinutes={todayFocusMinutes}
          streakDays={streakDays}
          posts={enrichedPosts.filter((p) => p.moderationStatus === 'active' || isAdmin)}
          comments={comments.filter((c) => c.moderationStatus === 'active')}
          reactions={reactions}
          bookmarkedPostIds={privatePrefs.bookmarkedPostIds}
          blockedUserIds={privatePrefs.blockedUserIds}
          publicProfiles={enrichedPublicProfiles}
          onCreatePost={handleCreatePost}
          onDeletePost={handleDeletePost}
          onToggleLike={handleToggleLike}
          onToggleBookmark={handleToggleBookmark}
          onCreateComment={handleCreateComment}
          onReportItem={handleReportItem}
          onBlockUser={handleBlockUser}
          onTogglePinPost={handleTogglePinPost}
          onOpenAuthorProfile={handleOpenAuthorProfile}
        />
      )}

      {activeTab === 'groups' && (
        <CommunityGroupsView
          language={language}
          isSignedIn={isSignedIn}
          myProfile={myProfile}
          publicProfiles={enrichedPublicProfiles}
          posts={enrichedPosts.filter((p) => p.moderationStatus === 'active')}
          questions={enrichedQuestions.filter((q) => q.moderationStatus === 'active')}
          onToggleJoinGroup={handleToggleJoinGroup}
          onCreateGroupPost={handleCreatePost}
          onCreateGroupQuestion={handleCreateQuestion}
          onNavigateToQA={() => setActiveTab('qa')}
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
          reactions={reactions}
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
          onOpenUserProfile={setInspectedProfile}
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
            markAllCommunityNotificationsRead(notifications.filter((n) => !n.read).map((n) => n.id))
          }
          onNavigateTarget={setActiveTab}
        />
      )}

      {activeTab === 'profile' && (
        <CommunityProfileView
          language={language}
          isSignedIn={isSignedIn}
          myProfile={myProfile}
          blockedUserIds={privatePrefs.blockedUserIds}
          onSaveProfile={persistOwnProfile}
          onUnblockUser={handleUnblockUser}
        />
      )}

      {activeTab === 'moderation' && isAdmin && (
        <CommunityModerationView
          language={language}
          reports={reports}
          onModerateTarget={handleModerateTarget}
          onDismissReport={handleDismissReport}
        />
      )}

      {/* Fellow Scholar Profile Preview Modal (honors user privacy flags) */}
      {inspectedProfile && (
        <div
          className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setInspectedProfile(null)}
        >
          <div
            className="fm-card w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-full overflow-hidden border flex items-center justify-center font-display font-bold shrink-0"
                  style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-accent)', color: 'var(--fm-accent)' }}
                >
                  {inspectedProfile.avatarUrl ? (
                    <img
                      src={inspectedProfile.avatarUrl}
                      alt={inspectedProfile.username}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    inspectedProfile.username.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                    {inspectedProfile.username}
                  </h3>
                  <div className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                    {inspectedProfile.showAcademicLevel
                      ? `${inspectedProfile.academicLevel.toUpperCase()} · `
                      : ''}
                    {inspectedProfile.contributionScore} {isBn ? 'কমিউনিটি পয়েন্ট' : 'community pts'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedProfile(null)}
                className="p-1.5 rounded-lg cursor-pointer"
                style={{ color: 'var(--fm-muted)' }}
                aria-label="Close scholar modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {inspectedProfile.bio && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-muted)' }}>
                {inspectedProfile.bio}
              </p>
            )}

            {inspectedProfile.showStudyStats && (
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'উত্তর' : 'Answers'}</div>
                  <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--fm-text)' }}>{inspectedProfile.answersCount}</div>
                </div>
                <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'সহায়ক' : 'Helpful'}</div>
                  <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--fm-green)' }}>{inspectedProfile.helpfulCount}</div>
                </div>
                <div className="p-2.5 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
                  <div className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>{isBn ? 'চ্যালেঞ্জ' : 'Challenges'}</div>
                  <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--fm-gold)' }}>{inspectedProfile.completedChallengesCount}</div>
                </div>
              </div>
            )}

            {inspectedProfile.earnedBadges.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'অর্জিত ব্যাজ' : 'Earned Badges'}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--fm-gold)' }}>
                  {inspectedProfile.earnedBadges.map((bId) => {
                    const meta = COMMUNITY_BADGES.find((m) => m.id === bId);
                    return (
                      <span key={bId} className="inline-flex items-center gap-1">
                        <Award className="w-3.5 h-3.5" />
                        {isBn ? meta?.titleBn || bId : meta?.titleEn || bId}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {inspectedProfile.showJoinedGroups && inspectedProfile.joinedGroups.length > 0 && (
              <div className="space-y-1 text-xs">
                <div className="text-[11px] font-bold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'যুক্ত স্টাডি গ্রুপ' : 'Joined Study Groups'}
                </div>
                <div style={{ color: 'var(--fm-muted)' }}>
                  {inspectedProfile.joinedGroups
                    .map((gid) => {
                      const gm = COMMUNITY_STUDY_GROUPS.find((g) => g.id === gid);
                      return isBn ? gm?.nameBn || gid : gm?.nameEn || gid;
                    })
                    .join(' · ')}
                </div>
              </div>
            )}

            {currentUid && inspectedProfile.uid !== currentUid && (
              <div className="pt-2 border-t flex justify-end" style={{ borderColor: 'var(--fm-line)' }}>
                <button
                  type="button"
                  onClick={() => {
                    void handleBlockUser(inspectedProfile.uid);
                    setInspectedProfile(null);
                  }}
                  className="text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--fm-red)' }}
                >
                  {isBn ? 'এই ব্যবহারকারীকে ব্লক করুন' : 'Block User'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
