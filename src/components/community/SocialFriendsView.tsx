import React, { useMemo, useState } from 'react';
import {
  Check,
  MessageCircle,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityProfile,
  Language,
  SocialFollow,
  SocialFriendRequest,
} from '../../types';
import { SocialMediaImage } from '../../socialMedia';

interface SocialFriendsViewProps {
  language: Language;
  isSignedIn: boolean;
  currentUid: string | null;
  myProfile: CommunityProfile;
  profiles: CommunityProfile[];
  friendRequests: SocialFriendRequest[];
  follows: SocialFollow[];
  blockedUserIds: string[];
  onRequestSignIn: () => void;
  onSendFriendRequest: (targetUid: string) => Promise<void>;
  onRespondFriendRequest: (req: SocialFriendRequest, decision: 'accepted' | 'rejected') => Promise<void>;
  onCancelOrRemoveFriend: (reqId: string) => Promise<void>;
  onToggleFollow: (targetUid: string, currentlyFollowing: boolean) => Promise<void>;
  onOpenMessage: (targetUid: string, targetName: string) => void;
  onOpenUserProfile: (uid: string, fallbackName: string) => void;
}

export const SocialFriendsView: React.FC<SocialFriendsViewProps> = ({
  language,
  isSignedIn,
  currentUid,
  myProfile,
  profiles,
  friendRequests,
  follows,
  blockedUserIds,
  onRequestSignIn,
  onSendFriendRequest,
  onRespondFriendRequest,
  onCancelOrRemoveFriend,
  onToggleFollow,
  onOpenMessage,
  onOpenUserProfile,
}) => {
  const isBn = language === 'bn';
  const [subTab, setSubTab] = useState<
    'suggestions' | 'requests' | 'friends' | 'followers' | 'following'
  >('suggestions');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const runAction = async (key: string, fn: () => Promise<void>) => {
    if (busyKey === key) return;
    setBusyKey(key);
    try {
      await fn();
    } catch {
      // Hub already displays errorNotice toast
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const profileMap = useMemo(() => {
    const m = new Map<string, CommunityProfile>();
    profiles.forEach((p) => m.set(p.uid, p));
    m.set(myProfile.uid, myProfile);
    return m;
  }, [profiles, myProfile]);

  const blockedSet = useMemo(() => new Set(blockedUserIds), [blockedUserIds]);

  const incomingRequests = useMemo(
    () =>
      currentUid
        ? friendRequests.filter((r) => r.toUid === currentUid && r.status === 'pending')
        : [],
    [friendRequests, currentUid]
  );

  const outgoingRequests = useMemo(
    () =>
      currentUid
        ? friendRequests.filter((r) => r.fromUid === currentUid && r.status === 'pending')
        : [],
    [friendRequests, currentUid]
  );

  const acceptedFriendEdges = useMemo(
    () =>
      currentUid
        ? friendRequests.filter(
            (r) =>
              r.status === 'accepted' &&
              (r.fromUid === currentUid || r.toUid === currentUid)
          )
        : [],
    [friendRequests, currentUid]
  );

  const friendUidSet = useMemo(() => {
    const s = new Set<string>();
    acceptedFriendEdges.forEach((e) => {
      s.add(e.fromUid === currentUid ? e.toUid : e.fromUid);
    });
    return s;
  }, [acceptedFriendEdges, currentUid]);

  const followingUidSet = useMemo(() => {
    const s = new Set<string>();
    if (!currentUid) return s;
    follows.forEach((f) => {
      if (f.followerUid === currentUid) s.add(f.followingUid);
    });
    return s;
  }, [follows, currentUid]);

  const followerUidSet = useMemo(() => {
    const s = new Set<string>();
    if (!currentUid) return s;
    follows.forEach((f) => {
      if (f.followingUid === currentUid) s.add(f.followerUid);
    });
    return s;
  }, [follows, currentUid]);

  const getRelationEdge = (targetUid: string) =>
    friendRequests.find(
      (r) =>
        (r.fromUid === currentUid && r.toUid === targetUid) ||
        (r.toUid === currentUid && r.fromUid === targetUid)
    );

  const q = searchQuery.trim().toLowerCase();
  const matchesQuery = (p: CommunityProfile) => {
    if (!q) return true;
    return (
      p.username.toLowerCase().includes(q) ||
      (p.handle || '').toLowerCase().includes(q) ||
      p.bio.toLowerCase().includes(q) ||
      p.favouriteSubjects.some((s) => s.toLowerCase().includes(q))
    );
  };

  const suggestedProfiles = useMemo(
    () =>
      profiles.filter(
        (p) =>
          p.uid !== currentUid &&
          !blockedSet.has(p.uid) &&
          !friendUidSet.has(p.uid) &&
          matchesQuery(p)
      ),
    [profiles, currentUid, blockedSet, friendUidSet, q]
  );

  const isOnline = (p?: CommunityProfile) =>
    Boolean(p?.lastSeenAt && Date.now() - p.lastSeenAt < 180_000);

  const renderUserCard = (
    p: CommunityProfile,
    extraControl?: React.ReactNode
  ) => {
    const edge = getRelationEdge(p.uid);
    const isFriend = edge?.status === 'accepted';
    const isIncomingPending = edge?.status === 'pending' && edge.toUid === currentUid;
    const isOutgoingPending = edge?.status === 'pending' && edge.fromUid === currentUid;
    const isFollowing = followingUidSet.has(p.uid);
    const online = isOnline(p);

    return (
      <div
        key={p.uid}
        className="fm-card p-4 flex flex-col justify-between gap-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => onOpenUserProfile(p.uid, p.username)}
            className="relative w-12 h-12 rounded-full overflow-hidden border flex items-center justify-center font-display font-bold shrink-0 cursor-pointer"
            style={{
              background: 'var(--fm-accent-soft)',
              borderColor: 'var(--fm-line)',
              color: 'var(--fm-accent)',
            }}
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
            {online && (
              <span
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full border-2"
                style={{ background: '#22c55e', borderColor: 'var(--fm-surface)' }}
                title="Online"
              />
            )}
          </button>

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onOpenUserProfile(p.uid, p.username)}
              className="font-bold text-sm hover:underline cursor-pointer truncate block text-left"
              style={{ color: 'var(--fm-text)' }}
            >
              {p.username}
            </button>
            <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
              @{p.handle || p.uid.slice(0, 8)} · {p.academicLevel.toUpperCase()}
            </div>
            {p.bio && (
              <p className="text-xs line-clamp-2 mt-1" style={{ color: 'var(--fm-muted)' }}>
                {p.bio}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          {extraControl}

          {!extraControl && (
            <>
              {isFriend && edge ? (
                <button
                  type="button"
                  disabled={busyKey === `fr:${p.uid}`}
                  onClick={() => void runAction(`fr:${p.uid}`, () => onCancelOrRemoveFriend(edge.id))}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  <span>{busyKey === `fr:${p.uid}` ? '...' : isBn ? 'আনফ্রেন্ড' : 'Unfriend'}</span>
                </button>
              ) : isIncomingPending && edge ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyKey === `fr:${p.uid}`}
                    onClick={() => void runAction(`fr:${p.uid}`, () => onRespondFriendRequest(edge, 'accepted'))}
                    className="fm-btn-primary px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{busyKey === `fr:${p.uid}` ? '...' : isBn ? 'গ্রহণ' : 'Accept'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `fr:${p.uid}`}
                    onClick={() => void runAction(`fr:${p.uid}`, () => onRespondFriendRequest(edge, 'rejected'))}
                    className="fm-btn-secondary px-2 py-1.5 text-xs font-semibold inline-flex items-center cursor-pointer disabled:opacity-50"
                    title={isBn ? 'বাতিল' : 'Decline'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : isOutgoingPending && edge ? (
                <button
                  type="button"
                  disabled={busyKey === `fr:${p.uid}`}
                  onClick={() => void runAction(`fr:${p.uid}`, () => onCancelOrRemoveFriend(edge.id))}
                  className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{busyKey === `fr:${p.uid}` ? '...' : isBn ? 'অনুরোধ বাতিল' : 'Cancel Request'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyKey === `fr:${p.uid}`}
                  onClick={() => {
                    if (!isSignedIn) {
                      onRequestSignIn();
                      return;
                    }
                    void runAction(`fr:${p.uid}`, () => onSendFriendRequest(p.uid));
                  }}
                  className="fm-btn-primary px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{busyKey === `fr:${p.uid}` ? '...' : isBn ? 'বন্ধু যোগ করুন' : 'Add Friend'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={busyKey === `fl:${p.uid}`}
                onClick={() => {
                  if (!isSignedIn) {
                    onRequestSignIn();
                    return;
                  }
                  void runAction(`fl:${p.uid}`, () => onToggleFollow(p.uid, isFollowing));
                }}
                className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                style={{
                  color: isFollowing ? 'var(--fm-cyan)' : undefined,
                  borderColor: isFollowing ? 'var(--fm-cyan)' : undefined,
                }}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>
                  {busyKey === `fl:${p.uid}`
                    ? '...'
                    : isFollowing
                      ? isBn
                        ? 'ফলোয়িং'
                        : 'Following'
                      : isBn
                        ? 'ফলো'
                        : 'Follow'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) {
                    onRequestSignIn();
                    return;
                  }
                  onOpenMessage(p.uid, p.username);
                }}
                className="fm-btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ml-auto"
                title={isBn ? 'মেসেজ পাঠান' : 'Message'}
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div
        className="fm-card p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
              <Users className="w-5 h-5" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'বন্ধু ও ফলোয়ার নেটওয়ার্ক' : 'Friends & Followers'}</span>
            </h2>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {friendUidSet.size} {isBn ? 'বন্ধু' : 'friends'} · {followerUidSet.size}{' '}
              {isBn ? 'ফলোয়ার' : 'followers'} · {followingUidSet.size}{' '}
              {isBn ? 'ফলোয়িং' : 'following'}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--fm-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'মানুষ বা @হ্যান্ডেল খুঁজুন...' : 'Find people or @handle...'}
              className="fm-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          {(
            [
              { id: 'suggestions', en: 'Suggestions', bn: 'সুপারিশ', count: suggestedProfiles.length },
              {
                id: 'requests',
                en: 'Requests',
                bn: 'অনুরোধ',
                count: incomingRequests.length + outgoingRequests.length,
              },
              { id: 'friends', en: 'Friends', bn: 'বন্ধু', count: friendUidSet.size },
              { id: 'followers', en: 'Followers', bn: 'ফলোয়ার', count: followerUidSet.size },
              { id: 'following', en: 'Following', bn: 'ফলোয়িং', count: followingUidSet.size },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                <span>{isBn ? t.bn : t.en}</span>
                <span className="tabular-nums text-[11px] opacity-80">({t.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tab Contents */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'আগত ফ্রেন্ড রিকোয়েস্ট' : 'Incoming Friend Requests'} ({incomingRequests.length})
            </h3>
            {incomingRequests.length === 0 ? (
              <div className="fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'কোনো নতুন ফ্রেন্ড রিকোয়েস্ট নেই।' : 'No pending incoming requests.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {incomingRequests.map((req) => {
                  const sender = profileMap.get(req.fromUid) || {
                    ...myProfile,
                    uid: req.fromUid,
                    username: `Scholar ${req.fromUid.slice(0, 6)}`,
                    avatarUrl: '',
                    bio: '',
                  };
                  return renderUserCard(
                    sender,
                    <div className="flex items-center gap-2 w-full">
                      <button
                        type="button"
                        disabled={busyKey === `req:${req.id}`}
                        onClick={() => void runAction(`req:${req.id}`, () => onRespondFriendRequest(req, 'accepted'))}
                        className="flex-1 fm-btn-primary py-1.5 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{busyKey === `req:${req.id}` ? '...' : isBn ? 'গ্রহণ করুন' : 'Accept'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `req:${req.id}`}
                        onClick={() => void runAction(`req:${req.id}`, () => onRespondFriendRequest(req, 'rejected'))}
                        className="flex-1 fm-btn-secondary py-1.5 text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isBn ? 'বাতিল' : 'Decline'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {outgoingRequests.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'পাঠানো অনুরোধ' : 'Sent Requests'} ({outgoingRequests.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {outgoingRequests.map((req) => {
                  const target = profileMap.get(req.toUid) || {
                    ...myProfile,
                    uid: req.toUid,
                    username: `Scholar ${req.toUid.slice(0, 6)}`,
                    avatarUrl: '',
                    bio: '',
                  };
                  return renderUserCard(
                    target,
                    <button
                      type="button"
                      disabled={busyKey === `req:${req.id}`}
                      onClick={() => void runAction(`req:${req.id}`, () => onCancelOrRemoveFriend(req.id))}
                      className="w-full fm-btn-secondary py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {busyKey === `req:${req.id}` ? '...' : isBn ? 'অনুরোধ বাতিল করুন' : 'Cancel Sent Request'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'suggestions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {suggestedProfiles.length === 0 ? (
            <div className="md:col-span-2 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'কোনো নতুন ব্যবহারকারী পাওয়া যায়নি।' : 'No suggested people found right now.'}
            </div>
          ) : (
            suggestedProfiles.map((p) => renderUserCard(p))
          )}
        </div>
      )}

      {subTab === 'friends' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from(friendUidSet)
            .map((uid) => profileMap.get(uid))
            .filter((p): p is CommunityProfile => Boolean(p && matchesQuery(p)))
            .map((p) => renderUserCard(p))}
          {friendUidSet.size === 0 && (
            <div className="md:col-span-2 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'এখনও কোনো বন্ধু যুক্ত হয়নি। Suggestions থেকে বন্ধু যোগ করুন।' : 'No friends added yet. Check Suggestions to connect!'}
            </div>
          )}
        </div>
      )}

      {subTab === 'followers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from(followerUidSet)
            .map((uid) => profileMap.get(uid))
            .filter((p): p is CommunityProfile => Boolean(p && matchesQuery(p)))
            .map((p) => renderUserCard(p))}
          {followerUidSet.size === 0 && (
            <div className="md:col-span-2 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'এখনও কোনো ফলোয়ার নেই।' : 'No followers yet.'}
            </div>
          )}
        </div>
      )}

      {subTab === 'following' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from(followingUidSet)
            .map((uid) => profileMap.get(uid))
            .filter((p): p is CommunityProfile => Boolean(p && matchesQuery(p)))
            .map((p) => renderUserCard(p))}
          {followingUidSet.size === 0 && (
            <div className="md:col-span-2 fm-card p-6 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'আপনি এখনও কাউকে ফলো করেননি।' : 'You are not following anyone yet.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
