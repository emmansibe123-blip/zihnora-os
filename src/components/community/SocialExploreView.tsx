import React, { useMemo, useState } from 'react';
import {
  Compass,
  Film,
  Hash,
  Image as ImageIcon,
  Search,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  CommunityPost,
  CommunityProfile,
  Language,
  SocialGroup,
  SocialMediaAttachment,
} from '../../types';
import { SocialMediaImage, SocialMediaVideo } from '../../socialMedia';
import { MediaViewerModal } from './MediaViewerModal';

interface SocialExploreViewProps {
  language: Language;
  currentUid: string | null;
  profiles: CommunityProfile[];
  posts: CommunityPost[];
  groups: SocialGroup[];
  blockedUserIds: string[];
  onOpenUserProfile: (uid: string, fallbackName: string) => void;
  onSelectHashtagForFeed: (tag: string) => void;
  onNavigateGroups: () => void;
}

export const SocialExploreView: React.FC<SocialExploreViewProps> = ({
  language,
  currentUid,
  profiles,
  posts,
  groups,
  blockedUserIds,
  onOpenUserProfile,
  onSelectHashtagForFeed,
  onNavigateGroups,
}) => {
  const isBn = language === 'bn';
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<
    'all' | 'people' | 'posts' | 'groups' | 'hashtags' | 'photos' | 'videos'
  >('all');
  const [viewerState, setViewerState] = useState<{
    items: SocialMediaAttachment[];
    index: number;
  } | null>(null);

  const blockedSet = useMemo(() => new Set(blockedUserIds), [blockedUserIds]);
  const q = searchQuery.trim().toLowerCase();

  const activePosts = useMemo(
    () => posts.filter((p) => p.moderationStatus === 'active' && !blockedSet.has(p.authorUid)),
    [posts, blockedSet]
  );

  const trendingHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    activePosts.forEach((p) => {
      (p.hashtags || []).forEach((tag) => {
        const clean = tag.toLowerCase();
        counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .filter(([tag]) => !q || tag.includes(q.replace(/^#/, '')))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 18);
  }, [activePosts, q]);

  const matchingPeople = useMemo(
    () =>
      profiles.filter(
        (p) =>
          p.uid !== currentUid &&
          !blockedSet.has(p.uid) &&
          (!q ||
            p.username.toLowerCase().includes(q) ||
            (p.handle || '').toLowerCase().includes(q) ||
            p.bio.toLowerCase().includes(q) ||
            p.favouriteSubjects.some((s) => s.toLowerCase().includes(q)))
      ),
    [profiles, currentUid, blockedSet, q]
  );

  const matchingPosts = useMemo(
    () =>
      activePosts.filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.subject.toLowerCase().includes(q) ||
          (p.hashtags || []).some((h) => h.toLowerCase().includes(q))
      ),
    [activePosts, q]
  );

  const matchingGroups = useMemo(
    () =>
      groups.filter(
        (g) =>
          g.moderationStatus === 'active' &&
          (!q ||
            g.name.toLowerCase().includes(q) ||
            g.description.toLowerCase().includes(q) ||
            g.subjectTag.toLowerCase().includes(q))
      ),
    [groups, q]
  );

  const matchingPhotos = useMemo(() => {
    const items: { media: SocialMediaAttachment; post: CommunityPost }[] = [];
    matchingPosts.forEach((p) => {
      (p.mediaItems || []).forEach((m) => {
        if (m.kind === 'image') items.push({ media: m, post: p });
      });
    });
    return items;
  }, [matchingPosts]);

  const matchingVideos = useMemo(() => {
    const items: { media: SocialMediaAttachment; post: CommunityPost }[] = [];
    matchingPosts.forEach((p) => {
      (p.mediaItems || []).forEach((m) => {
        if (m.kind === 'video') items.push({ media: m, post: p });
      });
    });
    return items;
  }, [matchingPosts]);

  return (
    <div className="space-y-5">
      <div
        className="fm-card p-4 sm:p-5 space-y-3"
        style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-line)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold flex items-center gap-2" style={{ color: 'var(--fm-text)' }}>
              <Compass className="w-5 h-5" style={{ color: 'var(--fm-cyan)' }} />
              <span>{isBn ? 'সার্চ ও এক্সপ্লোর' : 'Search & Explore'}</span>
            </h2>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'মানুষ, পোস্ট, গ্রুপ, #হ্যাশট্যাগ, ছবি ও ভিডিও একসাথে খুঁজুন।'
                : 'Discover people, trending posts, groups, #hashtags, photos, and videos.'}
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--fm-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'যেকোনো কিছু খুঁজুন...' : 'Search people, posts, #tags, groups...'}
              className="fm-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
          {(
            [
              { id: 'all', en: 'Trending', bn: 'ট্রেন্ডিং' },
              { id: 'people', en: `People (${matchingPeople.length})`, bn: `মানুষ (${matchingPeople.length})` },
              { id: 'posts', en: `Posts (${matchingPosts.length})`, bn: `পোস্ট (${matchingPosts.length})` },
              { id: 'groups', en: `Groups (${matchingGroups.length})`, bn: `গ্রুপ (${matchingGroups.length})` },
              { id: 'hashtags', en: `Hashtags (${trendingHashtags.length})`, bn: `হ্যাশট্যাগ (${trendingHashtags.length})` },
              { id: 'photos', en: `Photos (${matchingPhotos.length})`, bn: `ছবি (${matchingPhotos.length})` },
              { id: 'videos', en: `Videos (${matchingVideos.length})`, bn: `ভিডিও (${matchingVideos.length})` },
            ] as const
          ).map((t) => {
            const active = filterTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id)}
                className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                  color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                }}
              >
                {isBn ? t.bn : t.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Trending Hashtags */}
      {(filterTab === 'all' || filterTab === 'hashtags') && (
        <div className="fm-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--fm-gold)' }}>
            <TrendingUp className="w-4 h-4" />
            <span>{isBn ? 'ট্রেন্ডিং #হ্যাশট্যাগ' : 'Trending #Hashtags'}</span>
          </div>
          {trendingHashtags.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'পোস্টে #ট্যাগ ব্যবহার করলে এখানে দেখা যাবে।' : 'No hashtags trending yet. Add #hashtags in posts to see them here.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {trendingHashtags.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectHashtagForFeed(tag)}
                  className="px-3 py-1.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--fm-accent)]"
                  style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}
                >
                  <Hash className="w-3.5 h-3.5" />
                  <span>{tag}</span>
                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                    ({count})
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* People */}
      {(filterTab === 'all' || filterTab === 'people') && matchingPeople.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1 flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isBn ? 'সদস্য ও সহপাঠী' : 'People'}</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matchingPeople.slice(0, filterTab === 'people' ? 30 : 6).map((p) => (
              <button
                key={p.uid}
                type="button"
                onClick={() => onOpenUserProfile(p.uid, p.username)}
                className="fm-card p-3.5 flex items-center gap-3 text-left cursor-pointer hover:border-[var(--fm-accent)]"
              >
                <div className="w-11 h-11 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-accent)' }}>
                  {p.avatarUrl ? (
                    <SocialMediaImage src={p.avatarUrl} alt={p.username} className="w-full h-full object-cover" />
                  ) : (
                    p.username.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--fm-text)' }}>{p.username}</div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--fm-muted)' }}>
                    @{p.handle || p.uid.slice(0, 8)} · {p.academicLevel.toUpperCase()}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Groups */}
      {(filterTab === 'all' || filterTab === 'groups') && matchingGroups.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1 flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <Users className="w-3.5 h-3.5" />
            <span>{isBn ? 'গ্রুপ' : 'Groups'}</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matchingGroups.slice(0, filterTab === 'groups' ? 20 : 4).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={onNavigateGroups}
                className="fm-card p-4 text-left space-y-1 cursor-pointer hover:border-[var(--fm-accent)]"
              >
                <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--fm-cyan)' }}>
                  {g.privacy} · {g.subjectTag}
                </div>
                <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>{g.name}</div>
                {g.description && <p className="text-xs line-clamp-2" style={{ color: 'var(--fm-muted)' }}>{g.description}</p>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Photos Gallery */}
      {(filterTab === 'all' || filterTab === 'photos') && matchingPhotos.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1 flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{isBn ? 'শেয়ার করা ছবি' : 'Explore Photos'}</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {matchingPhotos.slice(0, filterTab === 'photos' ? 40 : 8).map((item, idx) => (
              <button
                key={`${item.post.id}_${idx}`}
                type="button"
                onClick={() =>
                  setViewerState({
                    items: matchingPhotos.map((x) => x.media),
                    index: idx,
                  })
                }
                className="aspect-square rounded-xl overflow-hidden border cursor-pointer"
                style={{ borderColor: 'var(--fm-line)' }}
              >
                <SocialMediaImage src={item.media.url} alt={item.post.title || 'Photo'} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Videos Gallery */}
      {(filterTab === 'all' || filterTab === 'videos') && matchingVideos.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1 flex items-center gap-1.5" style={{ color: 'var(--fm-muted)' }}>
            <Film className="w-3.5 h-3.5" />
            <span>{isBn ? 'ভিডিও' : 'Explore Videos'}</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matchingVideos.slice(0, filterTab === 'videos' ? 20 : 4).map((item, idx) => (
              <div key={`${item.post.id}_v_${idx}`} className="fm-card overflow-hidden">
                <SocialMediaVideo src={item.media.url} thumbSrc={item.media.thumbUrl} controls className="w-full max-h-64 bg-black" />
                <div className="p-3 text-xs">
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(item.post.authorUid, item.post.authorName)}
                    className="font-bold hover:underline cursor-pointer"
                    style={{ color: 'var(--fm-text)' }}
                  >
                    {item.post.authorName}
                  </button>
                  {item.post.content && (
                    <p className="line-clamp-1 mt-0.5" style={{ color: 'var(--fm-muted)' }}>{item.post.content}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommended / Matching Posts */}
      {(filterTab === 'all' || filterTab === 'posts') && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider px-1" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'আলোচিত পোস্ট' : 'Recommended Posts'} ({matchingPosts.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {matchingPosts.slice(0, filterTab === 'posts' ? 30 : 6).map((p) => (
              <div key={p.id} className="fm-card p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => onOpenUserProfile(p.authorUid, p.authorName)}
                    className="font-bold hover:underline cursor-pointer"
                    style={{ color: 'var(--fm-text)' }}
                  >
                    {p.authorName}
                  </button>
                  <span style={{ color: 'var(--fm-cyan)' }}>{p.subject || p.category}</span>
                </div>
                {p.title && <div className="text-sm font-bold" style={{ color: 'var(--fm-text)' }}>{p.title}</div>}
                {p.content && <p className="text-xs line-clamp-3" style={{ color: 'var(--fm-muted)' }}>{p.content}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {viewerState && (
        <MediaViewerModal
          items={viewerState.items}
          initialIndex={viewerState.index}
          onClose={() => setViewerState(null)}
        />
      )}
    </div>
  );
};
