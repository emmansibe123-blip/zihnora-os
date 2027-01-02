import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  Camera,
  Check,
  Edit3,
  Film,
  Flag,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Save,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AcademicLevel,
  CommunityPost,
  CommunityProfile,
  Language,
  SocialFollow,
  SocialFriendRequest,
  SocialMediaAttachment,
} from '../../types';
import {
  COMMUNITY_BADGES,
  COMMUNITY_STUDY_GROUPS,
  makeSocialHandle,
} from '../../data/communityData';
import {
  SocialMediaImage,
  SocialMediaVideo,
  uploadSocialMedia,
} from '../../socialMedia';
import { MediaViewerModal } from './MediaViewerModal';

interface CommunityProfileViewProps {
  language: Language;
  fbUser: User | null;
  isSignedIn: boolean;
  currentUid: string | null;
  profile: CommunityProfile;
  isOwnProfile: boolean;
  allProfiles: CommunityProfile[];
  posts: CommunityPost[];
  friendRequests: SocialFriendRequest[];
  follows: SocialFollow[];
  blockedUserIds: string[];
  mutedUserIds: string[];
  onBack?: () => void;
  onSaveProfile: (next: CommunityProfile) => Promise<void>;
  onUnblockUser: (uid: string) => Promise<void>;
  onUnmuteUser: (uid: string) => Promise<void>;
  onSendFriendRequest: (targetUid: string) => Promise<void>;
  onRespondFriendRequest: (req: SocialFriendRequest, decision: 'accepted' | 'rejected') => Promise<void>;
  onCancelOrRemoveFriend: (reqId: string) => Promise<void>;
  onToggleFollow: (targetUid: string, currentlyFollowing: boolean) => Promise<void>;
  onOpenMessage: (targetUid: string, targetName: string) => void;
  onOpenUserProfile: (uid: string, fallbackName: string) => void;
  onReportProfile: (targetUid: string, targetName: string, reason: string) => Promise<void>;
  onStatusToast: (msg: string) => void;
}

export const CommunityProfileView: React.FC<CommunityProfileViewProps> = ({
  language,
  fbUser,
  isSignedIn,
  currentUid,
  profile,
  isOwnProfile,
  allProfiles,
  posts,
  friendRequests,
  follows,
  blockedUserIds,
  mutedUserIds,
  onBack,
  onSaveProfile,
  onUnblockUser,
  onUnmuteUser,
  onSendFriendRequest,
  onRespondFriendRequest,
  onCancelOrRemoveFriend,
  onToggleFollow,
  onOpenMessage,
  onOpenUserProfile,
  onReportProfile,
  onStatusToast,
}) => {
  const isBn = language === 'bn';
  const [profileTab, setProfileTab] = useState<
    'posts' | 'about' | 'photos' | 'videos' | 'friends' | 'followers' | 'following'
  >('posts');
  const [editOpen, setEditOpen] = useState(false);

  // Edit form fields
  const [username, setUsername] = useState(profile.username);
  const [handle, setHandle] = useState(profile.handle || makeSocialHandle(profile.username, profile.uid));
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [coverUrl, setCoverUrl] = useState(profile.coverUrl || '');
  const [academicLevel, setAcademicLevel] = useState<AcademicLevel>(profile.academicLevel);
  const [favSubjectsInput, setFavSubjectsInput] = useState(profile.favouriteSubjects.join(', '));
  const [showProfilePublicly, setShowProfilePublicly] = useState(profile.showProfilePublicly);
  const [showAcademicLevel, setShowAcademicLevel] = useState(profile.showAcademicLevel);
  const [showJoinedGroups, setShowJoinedGroups] = useState(profile.showJoinedGroups);
  const [showStudyStats, setShowStudyStats] = useState(profile.showStudyStats);
  const [saving, setSaving] = useState(false);
  const [uploadingPhotoType, setUploadingPhotoType] = useState<'avatar' | 'cover' | null>(null);
  const [photoFeedback, setPhotoFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [viewerItems, setViewerItems] = useState<{ items: SocialMediaAttachment[]; idx: number } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');

  useEffect(() => {
    setUsername(profile.username);
    setHandle(profile.handle || makeSocialHandle(profile.username, profile.uid));
    setBio(profile.bio);
    setLocation(profile.location || '');
    setAvatarUrl(profile.avatarUrl);
    setCoverUrl(profile.coverUrl || '');
    setAcademicLevel(profile.academicLevel);
    setFavSubjectsInput(profile.favouriteSubjects.join(', '));
    setShowProfilePublicly(profile.showProfilePublicly);
    setShowAcademicLevel(profile.showAcademicLevel);
    setShowJoinedGroups(profile.showJoinedGroups);
    setShowStudyStats(profile.showStudyStats);
    setEditOpen(false);
    setPhotoFeedback(null);
  }, [profile.uid]);

  useEffect(() => {
    if (!editOpen && uploadingPhotoType !== 'avatar') {
      setAvatarUrl(profile.avatarUrl || '');
    }
    if (!editOpen && uploadingPhotoType !== 'cover') {
      setCoverUrl(profile.coverUrl || '');
    }
  }, [profile.avatarUrl, profile.coverUrl, editOpen, uploadingPhotoType]);

  const profileMap = useMemo(() => {
    const m = new Map<string, CommunityProfile>();
    allProfiles.forEach((p) => m.set(p.uid, p));
    m.set(profile.uid, profile);
    return m;
  }, [allProfiles, profile]);

  const userPosts = useMemo(
    () => posts.filter((p) => p.authorUid === profile.uid && p.moderationStatus === 'active'),
    [posts, profile.uid]
  );

  const userPhotos = useMemo(() => {
    const list: SocialMediaAttachment[] = [];
    userPosts.forEach((p) => {
      (p.mediaItems || []).forEach((m) => {
        if (m.kind === 'image') list.push(m);
      });
    });
    return list;
  }, [userPosts]);

  const userVideos = useMemo(() => {
    const list: SocialMediaAttachment[] = [];
    userPosts.forEach((p) => {
      (p.mediaItems || []).forEach((m) => {
        if (m.kind === 'video') list.push(m);
      });
    });
    return list;
  }, [userPosts]);

  const userFriends = useMemo(() => {
    const uids = new Set<string>();
    friendRequests.forEach((r) => {
      if (r.status === 'accepted') {
        if (r.fromUid === profile.uid) uids.add(r.toUid);
        if (r.toUid === profile.uid) uids.add(r.fromUid);
      }
    });
    return Array.from(uids)
      .map((u) => profileMap.get(u))
      .filter((p): p is CommunityProfile => Boolean(p));
  }, [friendRequests, profile.uid, profileMap]);

  const userFollowers = useMemo(() => {
    const uids = new Set<string>();
    follows.forEach((f) => {
      if (f.followingUid === profile.uid && f.followerUid) uids.add(f.followerUid);
    });
    return Array.from(uids).map((u) => {
      const found = profileMap.get(u);
      return found || {
        ...profile,
        uid: u,
        username: `Scholar ${u.slice(0, 6)}`,
        handle: u.slice(0, 8),
        avatarUrl: '',
      };
    });
  }, [follows, profile, profileMap]);

  const userFollowing = useMemo(() => {
    const uids = new Set<string>();
    follows.forEach((f) => {
      if (f.followerUid === profile.uid && f.followingUid) uids.add(f.followingUid);
    });
    return Array.from(uids).map((u) => {
      const found = profileMap.get(u);
      return found || {
        ...profile,
        uid: u,
        username: `Scholar ${u.slice(0, 6)}`,
        handle: u.slice(0, 8),
        avatarUrl: '',
      };
    });
  }, [follows, profile, profileMap]);

  const followersCount = userFollowers.length;
  const followingCount = userFollowing.length;

  const relationEdge = currentUid
    ? friendRequests.find(
        (r) =>
          (r.fromUid === currentUid && r.toUid === profile.uid) ||
          (r.toUid === currentUid && r.fromUid === profile.uid)
      )
    : undefined;
  const isFollowing = Boolean(
    currentUid && follows.some((f) => f.followerUid === currentUid && f.followingUid === profile.uid)
  );

  const handlePhotoUpload = async (
    file: File | null,
    kind: 'avatar' | 'cover',
    inputEl?: HTMLInputElement | null
  ) => {
    if (inputEl) inputEl.value = '';
    if (!file || !isOwnProfile) return;
    if (!fbUser) {
      setPhotoFeedback({
        kind: 'err',
        text: isBn ? 'ছবি পরিবর্তন করতে আগে গুগল দিয়ে সাইন ইন করুন।' : 'Please sign in with Google to change photos.',
      });
      return;
    }
    setPhotoFeedback(null);
    setUploadingPhotoType(kind);
    try {
      const uploaded = await uploadSocialMedia(fbUser, file, { preset: kind });
      const next: CommunityProfile = {
        ...profile,
        username: (editOpen ? username : profile.username) || profile.username,
        bio: editOpen ? bio : profile.bio,
        location: editOpen ? location : profile.location,
        avatarUrl: kind === 'avatar' ? uploaded.url : (avatarUrl || profile.avatarUrl),
        coverUrl: kind === 'cover' ? uploaded.url : (coverUrl || profile.coverUrl),
      };
      if (kind === 'avatar') setAvatarUrl(uploaded.url);
      else setCoverUrl(uploaded.url);
      await onSaveProfile(next);
      const okMsg =
        kind === 'avatar'
          ? isBn ? 'প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে!' : 'Profile photo updated!'
          : isBn ? 'কভার ফটো সফলভাবে আপডেট হয়েছে!' : 'Cover photo updated!';
      setPhotoFeedback({ kind: 'ok', text: okMsg });
      onStatusToast(okMsg);
      window.setTimeout(() => setPhotoFeedback((prev) => (prev?.text === okMsg ? null : prev)), 4000);
    } catch (err) {
      const errMsg =
        err instanceof Error && err.message
          ? err.message
          : isBn
            ? 'ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।'
            : 'Photo upload failed. Please try again.';
      setPhotoFeedback({ kind: 'err', text: errMsg });
      onStatusToast(errMsg);
    } finally {
      setUploadingPhotoType(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn || !isOwnProfile) return;
    setSaving(true);
    try {
      const parsedSubjects = favSubjectsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10);
      await onSaveProfile({
        ...profile,
        username: username.trim() || profile.username,
        handle: handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase(),
        bio: bio.trim(),
        location: location.trim(),
        avatarUrl,
        coverUrl,
        academicLevel,
        favouriteSubjects: parsedSubjects,
        showProfilePublicly,
        showAcademicLevel,
        showJoinedGroups,
        showStudyStats,
      });
      setEditOpen(false);
      onStatusToast(isBn ? 'প্রোফাইল সংরক্ষিত হয়েছে!' : 'Profile saved.');
    } finally {
      setSaving(false);
    }
  };

  const isOnline = Boolean(profile.lastSeenAt && Date.now() - profile.lastSeenAt < 180_000);

  return (
    <div className="space-y-5">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline"
          style={{ color: 'var(--fm-muted)' }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isBn ? 'পেছনে ফিরুন' : 'Back'}</span>
        </button>
      )}

      {/* Facebook-style Profile Hero Card */}
      <div
        className="fm-card overflow-hidden"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        {/* Cover Photo */}
        <div
          className="relative h-44 sm:h-56 w-full overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, rgba(59,130,246,0.35), rgba(99,102,241,0.35), rgba(6,182,212,0.3))',
          }}
        >
          {(coverUrl || profile.coverUrl) && (
            <SocialMediaImage
              src={coverUrl || profile.coverUrl}
              alt={`${profile.username} cover`}
              className="w-full h-full object-cover"
            />
          )}

          {isOwnProfile && isSignedIn && (
            <label
              className="absolute top-3 right-3 z-30 px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/85 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-xs shadow-lg transition-colors"
              aria-label={isBn ? 'কভার ফটো পরিবর্তন' : 'Edit cover photo'}
            >
              {uploadingPhotoType === 'cover' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>
                {uploadingPhotoType === 'cover'
                  ? isBn ? 'আপলোড হচ্ছে...' : 'Uploading...'
                  : isBn ? 'কভার ফটো পরিবর্তন' : 'Edit Cover'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
                disabled={uploadingPhotoType !== null}
                className="hidden"
                onChange={(e) => void handlePhotoUpload(e.target.files?.[0] || null, 'cover', e.currentTarget)}
              />
            </label>
          )}
        </div>

        {/* Avatar + Name + Actions */}
        <div className="px-5 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
            <div className="flex items-end gap-4 min-w-0">
              <div className="relative shrink-0">
                <div
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-4 flex items-center justify-center font-display text-2xl font-extrabold shadow-lg relative"
                  style={{
                    background: 'var(--fm-surface-2)',
                    borderColor: 'var(--fm-surface)',
                    color: 'var(--fm-accent)',
                  }}
                >
                  {avatarUrl || profile.avatarUrl ? (
                    <SocialMediaImage
                      src={avatarUrl || profile.avatarUrl}
                      alt={profile.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    profile.username.charAt(0).toUpperCase()
                  )}
                  {uploadingPhotoType === 'avatar' && (
                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-white">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  )}
                </div>
                {isOwnProfile && isSignedIn && (
                  <label
                    className="absolute bottom-0.5 right-0.5 z-20 w-9 h-9 rounded-full border flex items-center justify-center shadow-lg cursor-pointer hover:scale-105 transition-transform"
                    style={{
                      background: 'var(--fm-surface)',
                      borderColor: 'var(--fm-accent)',
                      color: 'var(--fm-accent)',
                    }}
                    title={isBn ? 'প্রোফাইল ছবি আপলোড' : 'Upload profile photo'}
                    aria-label={isBn ? 'প্রোফাইল ছবি আপলোড' : 'Upload profile photo'}
                  >
                    {uploadingPhotoType === 'avatar' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
                      disabled={uploadingPhotoType !== null}
                      className="hidden"
                      onChange={(e) => void handlePhotoUpload(e.target.files?.[0] || null, 'avatar', e.currentTarget)}
                    />
                  </label>
                )}
                {isOnline && (
                  <span
                    className="pointer-events-none absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full border-2"
                    style={{ background: '#22c55e', borderColor: 'var(--fm-surface)' }}
                    title="Active now"
                  />
                )}
              </div>

              <div className="min-w-0 pb-1">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold truncate" style={{ color: 'var(--fm-text)' }}>
                  {profile.username}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--fm-muted)' }}>
                  <span>@{profile.handle || makeSocialHandle(profile.username, profile.uid)}</span>
                  {profile.location && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {profile.location}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwnProfile ? (
                <button
                  type="button"
                  onClick={() => setEditOpen((v) => !v)}
                  className="fm-btn-secondary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{editOpen ? (isBn ? 'সম্পাদনা বন্ধ করুন' : 'Close Editor') : (isBn ? 'প্রোফাইল এডিট' : 'Edit Profile')}</span>
                </button>
              ) : (
                <>
                  {relationEdge?.status === 'accepted' ? (
                    <button
                      type="button"
                      onClick={() => void onCancelOrRemoveFriend(relationEdge.id)}
                      className="fm-btn-secondary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>{isBn ? 'বন্ধু আছেন' : 'Friends'}</span>
                    </button>
                  ) : relationEdge?.status === 'pending' && relationEdge.toUid === currentUid ? (
                    <button
                      type="button"
                      onClick={() => void onRespondFriendRequest(relationEdge, 'accepted')}
                      className="fm-btn-primary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isBn ? 'বন্ধু গ্রহণ করুন' : 'Accept Request'}</span>
                    </button>
                  ) : relationEdge?.status === 'pending' && relationEdge.fromUid === currentUid ? (
                    <button
                      type="button"
                      onClick={() => void onCancelOrRemoveFriend(relationEdge.id)}
                      className="fm-btn-secondary px-3.5 py-2 text-xs font-bold cursor-pointer"
                    >
                      {isBn ? 'অনুরোধ বাতিল' : 'Requested'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void onSendFriendRequest(profile.uid)}
                      className="fm-btn-primary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{isBn ? 'বন্ধু যোগ করুন' : 'Add Friend'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void onToggleFollow(profile.uid, isFollowing)}
                    className="fm-btn-secondary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      color: isFollowing ? 'var(--fm-cyan)' : undefined,
                      borderColor: isFollowing ? 'var(--fm-cyan)' : undefined,
                    }}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>{isFollowing ? (isBn ? 'ফলোয়িং' : 'Following') : isBn ? 'ফলো' : 'Follow'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenMessage(profile.uid, profile.username)}
                    className="fm-btn-secondary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{isBn ? 'মেসেজ' : 'Message'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="p-2 rounded-xl border cursor-pointer"
                    style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-red)' }}
                    title="Report profile"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {photoFeedback && (
            <div
              className="mt-3 px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2"
              style={{
                background:
                  photoFeedback.kind === 'ok'
                    ? 'rgba(74, 222, 128, 0.12)'
                    : 'rgba(251, 113, 133, 0.14)',
                borderColor:
                  photoFeedback.kind === 'ok' ? 'var(--fm-green)' : 'var(--fm-red)',
                color: photoFeedback.kind === 'ok' ? 'var(--fm-green)' : 'var(--fm-red)',
              }}
            >
              <span>{photoFeedback.text}</span>
              <button
                type="button"
                onClick={() => setPhotoFeedback(null)}
                className="cursor-pointer opacity-80 hover:opacity-100"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {profile.bio && (
            <p className="text-xs sm:text-sm leading-relaxed mt-3 max-w-2xl" style={{ color: 'var(--fm-text)' }}>
              {profile.bio}
            </p>
          )}

          {/* 4 Clickable Real-Time Counters: Friends, Followers, Following, Posts */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-4 mt-4 pt-3 border-t text-center" style={{ borderColor: 'var(--fm-line)' }}>
            {(
              [
                { tab: 'friends', count: userFriends.length, bn: 'বন্ধু', en: 'Friends' },
                { tab: 'followers', count: followersCount, bn: 'ফলোয়ার', en: 'Followers' },
                { tab: 'following', count: followingCount, bn: 'ফলোয়িং', en: 'Following' },
                { tab: 'posts', count: userPosts.length, bn: 'পোস্ট', en: 'Posts' },
              ] as const
            ).map((stat) => {
              const active = profileTab === stat.tab;
              return (
                <button
                  key={stat.tab}
                  type="button"
                  onClick={() => setProfileTab(stat.tab)}
                  className="py-1.5 px-1 rounded-xl cursor-pointer transition-colors hover:bg-[var(--fm-surface-2)]"
                  style={{
                    background: active ? 'var(--fm-accent-soft)' : 'transparent',
                  }}
                >
                  <div
                    className="text-sm sm:text-base font-extrabold tabular-nums"
                    style={{ color: active ? 'var(--fm-accent)' : 'var(--fm-text)' }}
                  >
                    {stat.count}
                  </div>
                  <div className="text-[10px] sm:text-[11px]" style={{ color: 'var(--fm-muted)' }}>
                    {isBn ? stat.bn : stat.en}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Profile Tabs: Posts, About, Photos, Videos, Friends, Followers, Following */}
          <div className="flex items-center gap-1.5 overflow-x-auto mt-4 pt-3 border-t" style={{ borderColor: 'var(--fm-line)' }}>
            {(
              [
                { id: 'posts', en: 'Posts', bn: 'পোস্ট' },
                { id: 'about', en: 'About', bn: 'পরিচিতি' },
                { id: 'photos', en: `Photos (${userPhotos.length})`, bn: `ছবি (${userPhotos.length})` },
                { id: 'videos', en: `Videos (${userVideos.length})`, bn: `ভিডিও (${userVideos.length})` },
                { id: 'friends', en: `Friends (${userFriends.length})`, bn: `বন্ধু (${userFriends.length})` },
                { id: 'followers', en: `Followers (${followersCount})`, bn: `ফলোয়ার (${followersCount})` },
                { id: 'following', en: `Following (${followingCount})`, bn: `ফলোয়িং (${followingCount})` },
              ] as const
            ).map((t) => {
              const active = profileTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setProfileTab(t.id)}
                  className="px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    background: active ? 'var(--fm-accent-soft)' : 'transparent',
                    borderColor: active ? 'var(--fm-accent)' : 'transparent',
                    color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                  }}
                >
                  {isBn ? t.bn : t.en}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Inline Edit Profile & Privacy Panel */}
      {isOwnProfile && editOpen && (
        <form onSubmit={handleSave} className="fm-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--fm-line)' }}>
            <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'প্রোফাইল ও প্রাইভেসি এডিট করুন' : 'Edit Profile & Privacy'}
            </h3>
            <button type="button" onClick={() => setEditOpen(false)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              className="p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer hover:border-[var(--fm-accent)]/60 transition-colors"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              <span className="inline-flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                {uploadingPhotoType === 'avatar' ? (
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--fm-accent)' }} />
                ) : (
                  <Camera className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
                )}
                <span>{uploadingPhotoType === 'avatar' ? (isBn ? 'আপলোড হচ্ছে...' : 'Uploading...') : isBn ? 'প্রোফাইল ছবি পরিবর্তন' : 'Change Profile Photo'}</span>
              </span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
                disabled={uploadingPhotoType !== null}
                className="hidden"
                onChange={(e) => void handlePhotoUpload(e.target.files?.[0] || null, 'avatar', e.currentTarget)}
              />
            </label>

            <label
              className="p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer hover:border-[var(--fm-cyan)]/60 transition-colors"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}
            >
              <span className="inline-flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--fm-text)' }}>
                {uploadingPhotoType === 'cover' ? (
                  <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--fm-cyan)' }} />
                ) : (
                  <ImageIcon className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
                )}
                <span>{uploadingPhotoType === 'cover' ? (isBn ? 'আপলোড হচ্ছে...' : 'Uploading...') : isBn ? 'কভার ফটো পরিবর্তন' : 'Change Cover Photo'}</span>
              </span>
              <input
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,image/*"
                disabled={uploadingPhotoType !== null}
                className="hidden"
                onChange={(e) => void handlePhotoUpload(e.target.files?.[0] || null, 'cover', e.currentTarget)}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'নাম' : 'Display Name'}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={80}
                required
                className="fm-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                @Username Handle
              </label>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                maxLength={36}
                className="fm-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'লোকেশন (ঐচ্ছিক)' : 'Location (optional)'}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={100}
                placeholder="Dhaka, Bangladesh"
                className="fm-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'একাডেমিক স্তর' : 'Academic Level'}
              </label>
              <select
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value as AcademicLevel)}
                className="fm-input w-full px-3 py-2 text-xs"
              >
                <option value="junior">Junior (6–8)</option>
                <option value="ssc">SSC</option>
                <option value="hsc">HSC</option>
                <option value="admission">Admission</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'পছন্দের বিষয় (কমা দিয়ে)' : 'Favourite Subjects (comma separated)'}
            </label>
            <input
              type="text"
              value={favSubjectsInput}
              onChange={(e) => setFavSubjectsInput(e.target.value)}
              className="fm-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'বায়োগ্রাফি' : 'Biography'}
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={3}
              maxLength={400}
              className="fm-input w-full px-3 py-2 text-xs"
            />
          </div>

          <div className="pt-3 border-t space-y-2 text-xs" style={{ borderColor: 'var(--fm-line)' }}>
            <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--fm-cyan)' }}>
              <Lock className="w-3.5 h-3.5" />
              <span>{isBn ? 'প্রাইভেসি সেটিংস' : 'Privacy Settings'}</span>
            </div>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span>{isBn ? 'পাবলিক ডিরেক্টরিতে প্রোফাইল দেখান' : 'Show my profile publicly in directory & explore'}</span>
              <input type="checkbox" checked={showProfilePublicly} onChange={(e) => setShowProfilePublicly(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span>{isBn ? 'একাডেমিক স্তর দেখান' : 'Display academic level'}</span>
              <input type="checkbox" checked={showAcademicLevel} onChange={(e) => setShowAcademicLevel(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span>{isBn ? 'যুক্ত গ্রুপ দেখান' : 'Show joined groups'}</span>
              <input type="checkbox" checked={showJoinedGroups} onChange={(e) => setShowJoinedGroups(e.target.checked)} />
            </label>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span>{isBn ? 'অবদানের পরিসংখ্যান দেখান' : 'Show achievement & contribution stats'}</span>
              <input type="checkbox" checked={showStudyStats} onChange={(e) => setShowStudyStats(e.target.checked)} />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !isSignedIn}
              className="fm-btn-primary px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Profile Tabs Content */}
      {profileTab === 'posts' && (
        <div className="space-y-3">
          {userPosts.length === 0 ? (
            <div className="fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'এই প্রোফাইলে এখনও কোনো পোস্ট নেই।' : 'No posts shared on this timeline yet.'}
            </div>
          ) : (
            userPosts.map((p) => (
              <div key={p.id} className="fm-card p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--fm-muted)' }}>
                  <span className="font-bold" style={{ color: 'var(--fm-text)' }}>{p.authorName}</span>
                  <span>{new Date(p.createdAt).toLocaleDateString()}</span>
                </div>
                {p.title && <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>{p.title}</div>}
                {p.content && <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fm-text)' }}>{p.content}</p>}
                {p.mediaItems && p.mediaItems.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {p.mediaItems.map((m, idx) =>
                      m.kind === 'image' ? (
                        <button
                          key={m.id || idx}
                          type="button"
                          onClick={() => setViewerItems({ items: p.mediaItems!, idx })}
                          className="rounded-xl overflow-hidden border h-44 cursor-pointer"
                          style={{ borderColor: 'var(--fm-line)' }}
                        >
                          <SocialMediaImage src={m.url} alt={p.title || 'Post'} className="w-full h-full object-cover" />
                        </button>
                      ) : (
                        <div key={m.id || idx} className="col-span-2 rounded-xl overflow-hidden border bg-black" style={{ borderColor: 'var(--fm-line)' }}>
                          <SocialMediaVideo src={m.url} thumbSrc={m.thumbUrl} controls className="w-full max-h-80" />
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {profileTab === 'about' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="fm-card p-5 space-y-3">
            <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'পরিচিতি ও লক্ষ্য' : 'Academic Info & Interests'}
            </h3>
            <div className="text-xs space-y-2" style={{ color: 'var(--fm-muted)' }}>
              {profile.showAcademicLevel && (
                <div>
                  <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'স্তর:' : 'Level:'}</strong>{' '}
                  {profile.academicLevel.toUpperCase()}
                </div>
              )}
              {profile.location && (
                <div>
                  <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'অবস্থান:' : 'Location:'}</strong>{' '}
                  {profile.location}
                </div>
              )}
              <div>
                <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'পছন্দের বিষয়:' : 'Subjects:'}</strong>{' '}
                {profile.favouriteSubjects.length > 0 ? profile.favouriteSubjects.join(', ') : 'General'}
              </div>
              {profile.showJoinedGroups && profile.joinedGroups.length > 0 && (
                <div>
                  <strong style={{ color: 'var(--fm-text)' }}>{isBn ? 'স্টাডি গ্রুপ:' : 'Study Groups:'}</strong>{' '}
                  {profile.joinedGroups
                    .map((gid) => {
                      const g = COMMUNITY_STUDY_GROUPS.find((x) => x.id === gid);
                      return isBn ? g?.nameBn || gid : g?.nameEn || gid;
                    })
                    .join(' · ')}
                </div>
              )}
            </div>
          </div>

          <div className="fm-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
              <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
                {isBn ? 'অর্জিত ব্যাজ' : 'Earned Badges'}
              </h3>
            </div>
            {profile.earnedBadges.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'এখনও কোনো ব্যাজ অর্জিত হয়নি।' : 'No badges earned yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {profile.earnedBadges.map((bId) => {
                  const meta = COMMUNITY_BADGES.find((b) => b.id === bId);
                  return (
                    <div key={bId} className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--fm-gold)' }}>
                      <Check className="w-3.5 h-3.5" />
                      <span>{isBn ? meta?.titleBn || bId : meta?.titleEn || bId}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {profileTab === 'photos' && (
        <div className="fm-card p-4">
          {userPhotos.length === 0 ? (
            <div className="p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              <ImageIcon className="w-6 h-6 mx-auto mb-2 opacity-60" />
              {isBn ? 'কোনো ছবি পাওয়া যায়নি।' : 'No photos uploaded yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {userPhotos.map((ph, idx) => (
                <button
                  key={ph.id || idx}
                  type="button"
                  onClick={() => setViewerItems({ items: userPhotos, idx })}
                  className="aspect-square rounded-xl overflow-hidden border cursor-pointer"
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  <SocialMediaImage src={ph.url} alt="Gallery" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {profileTab === 'videos' && (
        <div className="fm-card p-4">
          {userVideos.length === 0 ? (
            <div className="p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              <Film className="w-6 h-6 mx-auto mb-2 opacity-60" />
              {isBn ? 'কোনো ভিডিও পাওয়া যায়নি।' : 'No videos uploaded yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {userVideos.map((vid, idx) => (
                <div key={vid.id || idx} className="rounded-xl overflow-hidden border bg-black" style={{ borderColor: 'var(--fm-line)' }}>
                  <SocialMediaVideo src={vid.url} thumbSrc={vid.thumbUrl} controls className="w-full max-h-72" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {profileTab === 'friends' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {userFriends.length === 0 ? (
            <div className="sm:col-span-3 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              <Users className="w-6 h-6 mx-auto mb-2 opacity-60" />
              {isBn ? 'কোনো বন্ধু নেই।' : 'No friends to display yet.'}
            </div>
          ) : (
            userFriends.map((fr) => (
              <button
                key={fr.uid}
                type="button"
                onClick={() => onOpenUserProfile(fr.uid, fr.username)}
                className="fm-card p-3.5 flex items-center gap-3 text-left cursor-pointer hover:border-[var(--fm-accent)]"
              >
                <div className="w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>
                  {fr.avatarUrl ? (
                    <SocialMediaImage src={fr.avatarUrl} alt={fr.username} className="w-full h-full object-cover" />
                  ) : (
                    fr.username.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>{fr.username}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>@{fr.handle || fr.uid.slice(0, 8)}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {profileTab === 'followers' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {userFollowers.length === 0 ? (
            <div className="sm:col-span-3 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              <Users className="w-6 h-6 mx-auto mb-2 opacity-60" />
              {isBn ? 'এখনও কোনো ফলোয়ার নেই।' : 'No followers yet.'}
            </div>
          ) : (
            userFollowers.map((fl) => (
              <button
                key={fl.uid}
                type="button"
                onClick={() => onOpenUserProfile(fl.uid, fl.username)}
                className="fm-card p-3.5 flex items-center gap-3 text-left cursor-pointer hover:border-[var(--fm-accent)]"
              >
                <div className="w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>
                  {fl.avatarUrl ? (
                    <SocialMediaImage src={fl.avatarUrl} alt={fl.username} className="w-full h-full object-cover" />
                  ) : (
                    fl.username.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>{fl.username}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>@{fl.handle || fl.uid.slice(0, 8)}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {profileTab === 'following' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {userFollowing.length === 0 ? (
            <div className="sm:col-span-3 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              <Users className="w-6 h-6 mx-auto mb-2 opacity-60" />
              {isBn ? 'এখনও কাউকে ফলো করছেন না।' : 'Not following anyone yet.'}
            </div>
          ) : (
            userFollowing.map((fl) => (
              <button
                key={fl.uid}
                type="button"
                onClick={() => onOpenUserProfile(fl.uid, fl.username)}
                className="fm-card p-3.5 flex items-center gap-3 text-left cursor-pointer hover:border-[var(--fm-accent)]"
              >
                <div className="w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>
                  {fl.avatarUrl ? (
                    <SocialMediaImage src={fl.avatarUrl} alt={fl.username} className="w-full h-full object-cover" />
                  ) : (
                    fl.username.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>{fl.username}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>@{fl.handle || fl.uid.slice(0, 8)}</div>
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Blocked & Muted Manager (own profile only) */}
      {isOwnProfile && (blockedUserIds.length > 0 || mutedUserIds.length > 0) && (
        <div className="fm-card p-5 space-y-3">
          <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'ব্লক ও মিউট তালিকা' : 'Blocked & Muted Accounts'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {blockedUserIds.map((uid) => (
              <div
                key={`blk_${uid}`}
                className="p-2.5 rounded-xl border flex items-center justify-between text-xs"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                <span style={{ color: 'var(--fm-muted)' }}>
                  Blocked: {profileMap.get(uid)?.username || uid.slice(0, 12)}
                </span>
                <button type="button" onClick={() => void onUnblockUser(uid)} className="fm-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
                  {isBn ? 'আনব্লক' : 'Unblock'}
                </button>
              </div>
            ))}
            {mutedUserIds.map((uid) => (
              <div
                key={`mut_${uid}`}
                className="p-2.5 rounded-xl border flex items-center justify-between text-xs"
                style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
              >
                <span style={{ color: 'var(--fm-muted)' }}>
                  Muted: {profileMap.get(uid)?.username || uid.slice(0, 12)}
                </span>
                <button type="button" onClick={() => void onUnmuteUser(uid)} className="fm-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
                  {isBn ? 'আনমিউট' : 'Unmute'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewerItems && (
        <MediaViewerModal
          items={viewerItems.items}
          initialIndex={viewerItems.idx}
          title={profile.username}
          onClose={() => setViewerItems(null)}
        />
      )}

      {reportOpen && (
        <div
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReportOpen(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (reportReason.trim().length < 3) return;
              await onReportProfile(profile.uid, profile.username, reportReason.trim());
              setReportOpen(false);
              setReportReason('');
            }}
            className="fm-card w-full max-w-md p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'প্রোফাইল রিপোর্ট করুন' : 'Report Profile'}
            </h3>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              rows={3}
              required
              minLength={3}
              placeholder={isBn ? 'কারণ লিখুন...' : 'Describe the issue...'}
              className="fm-input w-full px-3 py-2 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportOpen(false)} className="fm-btn-secondary px-4 py-1.5 text-xs cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="fm-btn-primary px-4 py-1.5 text-xs font-bold cursor-pointer">
                Submit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
