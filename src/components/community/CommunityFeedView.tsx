import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  CornerDownRight,
  Flag,
  Heart,
  MessageSquare,
  Pin,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  UserX,
} from 'lucide-react';
import type {
  CommunityComment,
  CommunityPost,
  CommunityPostCategory,
  CommunityProfile,
  CommunityReaction,
  Language,
} from '../../types';
import { COMMUNITY_CATEGORIES, validateCommunitySubmission } from '../../data/communityData';

interface CommunityFeedViewProps {
  language: Language;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid: string | null;
  todayFocusMinutes: number;
  streakDays: number;
  posts: CommunityPost[];
  comments: CommunityComment[];
  reactions: CommunityReaction[];
  bookmarkedPostIds: string[];
  blockedUserIds: string[];
  publicProfiles: CommunityProfile[];
  onCreatePost: (payload: {
    category: CommunityPostCategory;
    subject: string;
    groupId: 'none';
    title: string;
    content: string;
    achievementSummary?: string;
  }) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onToggleLike: (post: CommunityPost, currentlyLiked: boolean) => Promise<void>;
  onToggleBookmark: (postId: string) => Promise<void>;
  onCreateComment: (post: CommunityPost, parentCommentId: string, body: string) => Promise<void>;
  onReportItem: (targetType: 'post' | 'comment', targetId: string, targetAuthorUid: string, excerpt: string, reason: string) => Promise<void>;
  onBlockUser: (targetUid: string) => Promise<void>;
  onTogglePinPost: (postId: string, nextPinned: boolean) => Promise<void>;
  onOpenAuthorProfile: (uid: string, fallbackName: string) => void;
}

export const CommunityFeedView: React.FC<CommunityFeedViewProps> = ({
  language,
  isSignedIn,
  isAdmin,
  currentUid,
  todayFocusMinutes,
  streakDays,
  posts,
  comments,
  reactions,
  bookmarkedPostIds,
  blockedUserIds,
  onCreatePost,
  onDeletePost,
  onToggleLike,
  onToggleBookmark,
  onCreateComment,
  onReportItem,
  onBlockUser,
  onTogglePinPost,
  onOpenAuthorProfile,
}) => {
  const isBn = language === 'bn';
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Bookmarked' | CommunityPostCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer state
  const [category, setCategory] = useState<CommunityPostCategory>('Academic Discussion');
  const [subject, setSubject] = useState('Physics');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachAchievement, setAttachAchievement] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPostAt, setLastPostAt] = useState(0);

  // Comment & reply state
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [replyingTo, setReplyingTo] = useState<{ postId: string; commentId: string; authorName: string } | null>(null);
  const [lastCommentAt, setLastCommentAt] = useState(0);

  // Report modal state
  const [reportingTarget, setReportingTarget] = useState<{
    type: 'post' | 'comment';
    id: string;
    authorUid: string;
    excerpt: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('');

  const visiblePosts = useMemo(() => {
    const blockedSet = new Set(blockedUserIds);
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (p.groupId !== 'none') return false; // Group-specific posts appear in Study Groups
      if (blockedSet.has(p.authorUid)) return false;
      if (selectedCategory === 'Bookmarked' && !bookmarkedPostIds.includes(p.id)) return false;
      if (selectedCategory !== 'All' && selectedCategory !== 'Bookmarked' && p.category !== selectedCategory) return false;
      if (q) {
        return (
          p.title.toLowerCase().includes(q) ||
          p.content.toLowerCase().includes(q) ||
          p.subject.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [posts, blockedUserIds, selectedCategory, bookmarkedPostIds, searchQuery]);

  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isSignedIn) {
      setErrorMsg(isBn ? 'পোস্ট করতে Google দিয়ে সাইন-ইন করুন।' : 'Please sign in with Google to publish a post.');
      return;
    }
    const titleCheck = validateCommunitySubmission(title, 4, lastPostAt, 8000, isBn);
    if (!titleCheck.ok) {
      setErrorMsg(titleCheck.error || null);
      return;
    }
    const bodyCheck = validateCommunitySubmission(content, 10, lastPostAt, 8000, isBn);
    if (!bodyCheck.ok) {
      setErrorMsg(bodyCheck.error || null);
      return;
    }

    setSubmitting(true);
    try {
      const achievementSummary = attachAchievement
        ? isBn
          ? `আজ ${todayFocusMinutes} মিনিট ফোকাস · ${streakDays} দিনের স্ট্রিক`
          : `${todayFocusMinutes}m focused today · ${streakDays}d study streak`
        : undefined;
      await onCreatePost({
        category,
        subject,
        groupId: 'none',
        title: title.trim(),
        content: content.trim(),
        achievementSummary,
      });
      setLastPostAt(Date.now());
      setTitle('');
      setContent('');
      setAttachAchievement(false);
      setComposerOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to post');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitComment = async (post: CommunityPost) => {
    const draftKey = replyingTo?.postId === post.id ? replyingTo.commentId : post.id;
    const raw = (commentDrafts[draftKey] || '').trim();
    const check = validateCommunitySubmission(raw, 2, lastCommentAt, 4000, isBn);
    if (!check.ok) {
      setErrorMsg(check.error || null);
      return;
    }
    setErrorMsg(null);
    await onCreateComment(post, replyingTo?.postId === post.id ? replyingTo.commentId : '', raw);
    setLastCommentAt(Date.now());
    setCommentDrafts((prev) => ({ ...prev, [draftKey]: '' }));
    setReplyingTo(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Search + Create Post */}
      <div className="fm-card p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fm-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'ফিড পোস্ট, বিষয় বা শিক্ষার্থীর নাম খুঁজুন...' : 'Search feed posts, subjects, or authors...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none"
              style={{
                background: 'var(--fm-input)',
                borderColor: 'var(--fm-line)',
                color: 'var(--fm-text)',
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{composerOpen ? (isBn ? 'বন্ধ করুন' : 'Close Composer') : isBn ? 'নতুন পোস্ট লিখুন' : 'Create Post'}</span>
          </button>
        </div>

        {/* Category filter bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            style={{
              background: selectedCategory === 'All' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
              color: selectedCategory === 'All' ? 'var(--fm-accent)' : 'var(--fm-muted)',
              border: selectedCategory === 'All' ? '1px solid var(--fm-accent)' : '1px solid var(--fm-line)',
            }}
          >
            {isBn ? 'সব পোস্ট' : 'All Posts'}
          </button>
          {COMMUNITY_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                style={{
                  background: active ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  color: active ? 'var(--fm-accent)' : 'var(--fm-muted)',
                  border: active ? '1px solid var(--fm-accent)' : '1px solid var(--fm-line)',
                }}
              >
                {isBn ? cat.labelBn : cat.labelEn}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSelectedCategory('Bookmarked')}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            style={{
              background: selectedCategory === 'Bookmarked' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
              color: selectedCategory === 'Bookmarked' ? 'var(--fm-gold)' : 'var(--fm-muted)',
              border: selectedCategory === 'Bookmarked' ? '1px solid var(--fm-gold)' : '1px solid var(--fm-line)',
            }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{isBn ? 'সংরক্ষিত' : 'Saved'} ({bookmarkedPostIds.length})</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          className="p-3 rounded-xl border text-xs flex items-center gap-2"
          style={{ background: 'var(--fm-surface)', borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }}
        >
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Composer Card */}
      {composerOpen && (
        <form onSubmit={handleSubmitPost} className="fm-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'অর্থবহ একাডেমিক পোস্ট শেয়ার করুন' : 'Share an Academic Update or Resource'}
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'স্প্যাম ও অপ্রাসঙ্গিক লেখা নিষিদ্ধ' : 'Focused, constructive study content only'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'ক্যাটাগরি' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CommunityPostCategory)}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
              >
                {COMMUNITY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isBn ? c.labelBn : c.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'বিষয় / টপিক' : 'Subject / Topic'}
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={60}
                placeholder={isBn ? 'যেমন: পদার্থবিজ্ঞান, ক্যালকুলাস' : 'e.g. Physics, Calculus, Study Habit'}
                className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'শিরোনাম' : 'Headline'}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              required
              placeholder={isBn ? 'সংক্ষিপ্ত ও স্পষ্ট শিরোনাম লিখুন...' : 'Write a concise, clear title...'}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'বিস্তারিত' : 'Details'}
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              maxLength={4000}
              required
              placeholder={
                isBn
                  ? 'আপনার ধারণা, প্রশ্ন, টিপস বা অর্জনের অভিজ্ঞতা লিখুন...'
                  : 'Explain your reflection, solution strategy, study tip, or resource...'
              }
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none resize-y"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--fm-muted)' }}>
              <input
                type="checkbox"
                checked={attachAchievement}
                onChange={(e) => setAttachAchievement(e.target.checked)}
              />
              <span>
                {isBn
                  ? `আজকের ফোকাস স্ট্যাটাস যুক্ত করুন (${todayFocusMinutes}m · ${streakDays} দিন)`
                  : `Attach today's verified study stats (${todayFocusMinutes}m · ${streakDays}d streak)`}
              </span>
            </label>
            <button
              type="submit"
              disabled={submitting || !isSignedIn}
              className="fm-btn-primary px-5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {submitting ? (isBn ? 'পোস্ট হচ্ছে...' : 'Publishing...') : isBn ? 'পোস্ট প্রকাশ করুন' : 'Publish Post'}
            </button>
          </div>
        </form>
      )}

      {/* Feed List */}
      {visiblePosts.length === 0 ? (
        <div className="fm-card p-10 text-center space-y-2">
          <MessageSquare className="w-7 h-7 mx-auto" style={{ color: 'var(--fm-muted)' }} />
          <div className="text-sm font-semibold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'এই ফিল্টারে কোনো পোস্ট পাওয়া যায়নি' : 'No posts match this view yet'}
          </div>
          <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'উপরে "নতুন পোস্ট লিখুন" বাটনে ক্লিক করে আলোচনা শুরু করুন।'
              : 'Use Create Post above to share a study insight, tip, or achievement.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => {
            const postLikes = reactions.filter((r) => r.targetType === 'post' && r.targetId === post.id);
            const likedByMe = Boolean(currentUid && postLikes.some((r) => r.uid === currentUid));
            const bookmarked = bookmarkedPostIds.includes(post.id);
            const postComments = comments.filter((c) => c.targetType === 'post' && c.targetId === post.id);
            const topComments = postComments.filter((c) => !c.parentCommentId);
            const isCommentsOpen = expandedCommentsPostId === post.id;
            const isOwnPost = Boolean(currentUid && post.authorUid === currentUid);

            return (
              <article key={post.id} className="fm-card p-5 space-y-3.5">
                {/* Author & unboxed metadata header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenAuthorProfile(post.authorUid, post.authorName)}
                      className="w-9 h-9 rounded-full overflow-hidden border flex items-center justify-center font-bold text-xs shrink-0 cursor-pointer"
                      style={{
                        background: 'var(--fm-accent-soft)',
                        borderColor: 'var(--fm-line)',
                        color: 'var(--fm-accent)',
                      }}
                    >
                      {post.authorAvatar ? (
                        <img src={post.authorAvatar} alt={post.authorName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      ) : (
                        post.authorName.charAt(0).toUpperCase()
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenAuthorProfile(post.authorUid, post.authorName)}
                          className="text-xs font-bold hover:underline cursor-pointer truncate"
                          style={{ color: 'var(--fm-text)' }}
                        >
                          {post.authorName}
                        </button>
                        <span className="text-xs" style={{ color: 'var(--fm-muted)' }}>·</span>
                        <span className="text-xs font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                          {post.category}
                        </span>
                        {post.pinned && (
                          <>
                            <span className="text-xs" style={{ color: 'var(--fm-muted)' }}>·</span>
                            <span className="text-xs font-semibold inline-flex items-center gap-1" style={{ color: 'var(--fm-gold)' }}>
                              <Pin className="w-3 h-3" /> {isBn ? 'পিন করা' : 'Pinned'}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-[11px] flex flex-wrap items-center gap-2" style={{ color: 'var(--fm-muted)' }}>
                        <span>{post.authorLevel.toUpperCase()}</span>
                        {post.subject && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{post.subject}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {new Date(post.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void onTogglePinPost(post.id, !post.pinned)}
                        className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                        style={{ color: post.pinned ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                        title={post.pinned ? 'Unpin post' : 'Pin post'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {(isOwnPost || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => void onDeletePost(post.id)}
                        className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                        style={{ color: 'var(--fm-red)' }}
                        title={isBn ? 'পোস্ট মুছুন' : 'Delete post'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!isOwnPost && isSignedIn && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setReportingTarget({
                              type: 'post',
                              id: post.id,
                              authorUid: post.authorUid,
                              excerpt: `${post.title}: ${post.content.slice(0, 120)}`,
                            })
                          }
                          className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                          style={{ color: 'var(--fm-muted)' }}
                          title={isBn ? 'রিপোর্ট করুন' : 'Report content'}
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onBlockUser(post.authorUid)}
                          className="p-1.5 rounded-lg cursor-pointer hover:opacity-80"
                          style={{ color: 'var(--fm-muted)' }}
                          title={isBn ? 'ব্যবহারকারীকে ব্লক করুন' : 'Block user'}
                        >
                          <UserX className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Body */}
                <div className="space-y-1.5">
                  <h4 className="font-display text-base font-bold leading-snug" style={{ color: 'var(--fm-text)' }}>
                    {post.title}
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fm-text)', opacity: 0.9 }}>
                    {post.content}
                  </p>
                  {post.achievementSummary && (
                    <div
                      className="mt-2 px-3 py-2 rounded-lg border text-xs font-medium inline-block"
                      style={{
                        background: 'var(--fm-surface-2)',
                        borderColor: 'var(--fm-line)',
                        color: 'var(--fm-green)',
                      }}
                    >
                      {post.achievementSummary}
                    </div>
                  )}
                </div>

                {/* Action bar */}
                <div
                  className="pt-3 border-t flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--fm-line)' }}
                >
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => void onToggleLike(post, likedByMe)}
                      disabled={!isSignedIn}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      style={{ color: likedByMe ? 'var(--fm-red)' : 'var(--fm-muted)' }}
                    >
                      <Heart className={`w-4 h-4 ${likedByMe ? 'fill-current' : ''}`} />
                      <span className="tabular-nums">{postLikes.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedCommentsPostId(isCommentsOpen ? null : post.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
                      style={{ color: isCommentsOpen ? 'var(--fm-accent)' : 'var(--fm-muted)' }}
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span className="tabular-nums">
                        {postComments.length} {isBn ? 'মন্তব্য' : 'Comments'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onToggleBookmark(post.id)}
                    disabled={!isSignedIn}
                    className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    style={{ color: bookmarked ? 'var(--fm-gold)' : 'var(--fm-muted)' }}
                  >
                    <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
                    <span>{bookmarked ? (isBn ? 'সংরক্ষিত' : 'Saved') : isBn ? 'সেভ' : 'Save'}</span>
                  </button>
                </div>

                {/* Expandable Comments & Nested Replies */}
                {isCommentsOpen && (
                  <div
                    className="pt-3 border-t space-y-3"
                    style={{ borderColor: 'var(--fm-line)' }}
                  >
                    {topComments.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? 'এখনো কোনো মন্তব্য নেই।' : 'No comments yet. Add a constructive thought below.'}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {topComments.map((cmt) => {
                          const replies = postComments.filter((r) => r.parentCommentId === cmt.id);
                          return (
                            <div
                              key={cmt.id}
                              className="p-3 rounded-xl border space-y-2"
                              style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-bold" style={{ color: 'var(--fm-text)' }}>
                                    {cmt.authorName}
                                  </span>
                                  <span style={{ color: 'var(--fm-muted)' }}>·</span>
                                  <span className="text-[11px] tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                                    {new Date(cmt.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {isSignedIn && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReplyingTo({
                                          postId: post.id,
                                          commentId: cmt.id,
                                          authorName: cmt.authorName,
                                        })
                                      }
                                      className="text-[11px] font-semibold cursor-pointer hover:underline"
                                      style={{ color: 'var(--fm-accent)' }}
                                    >
                                      {isBn ? 'রিপ্লাই' : 'Reply'}
                                    </button>
                                  )}
                                  {currentUid && cmt.authorUid !== currentUid && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReportingTarget({
                                          type: 'comment',
                                          id: cmt.id,
                                          authorUid: cmt.authorUid,
                                          excerpt: cmt.body.slice(0, 120),
                                        })
                                      }
                                      className="p-1 cursor-pointer"
                                      style={{ color: 'var(--fm-muted)' }}
                                      title="Report comment"
                                    >
                                      <Flag className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-xs leading-relaxed" style={{ color: 'var(--fm-text)' }}>
                                {cmt.body}
                              </p>

                              {/* Replies */}
                              {replies.length > 0 && (
                                <div className="pl-4 pt-1.5 space-y-2 border-t" style={{ borderColor: 'var(--fm-line)' }}>
                                  {replies.map((rep) => (
                                    <div key={rep.id} className="flex items-start gap-2 text-xs">
                                      <CornerDownRight className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--fm-muted)' }} />
                                      <div className="min-w-0 flex-1">
                                        <span className="font-bold" style={{ color: 'var(--fm-text)' }}>
                                          {rep.authorName}
                                        </span>{' '}
                                        <span style={{ color: 'var(--fm-muted)' }}>·</span>{' '}
                                        <span style={{ color: 'var(--fm-text)' }}>{rep.body}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Comment/Reply Input */}
                    {isSignedIn && (
                      <div className="space-y-1.5">
                        {replyingTo?.postId === post.id && (
                          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--fm-cyan)' }}>
                            <span>
                              {isBn ? `${replyingTo.authorName}-কে উত্তর দিচ্ছেন` : `Replying to ${replyingTo.authorName}`}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReplyingTo(null)}
                              className="underline cursor-pointer"
                            >
                              {isBn ? 'বাতিল' : 'Cancel'}
                            </button>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={commentDrafts[replyingTo?.postId === post.id ? replyingTo.commentId : post.id] || ''}
                            onChange={(e) => {
                              const k = replyingTo?.postId === post.id ? replyingTo.commentId : post.id;
                              setCommentDrafts((prev) => ({ ...prev, [k]: e.target.value }));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSubmitComment(post);
                              }
                            }}
                            maxLength={1500}
                            placeholder={isBn ? 'আপনার গঠনমূলক মন্তব্য লিখুন...' : 'Write a thoughtful comment...'}
                            className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none"
                            style={{
                              background: 'var(--fm-input)',
                              borderColor: 'var(--fm-line)',
                              color: 'var(--fm-text)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => void handleSubmitComment(post)}
                            className="fm-btn-primary px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            {isBn ? 'পাঠান' : 'Send'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Report Content Modal */}
      {reportingTarget && (
        <div
          className="fixed inset-0 z-[220] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReportingTarget(null)}
        >
          <div
            className="fm-card w-full max-w-md p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-base font-bold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'কন্টেন্ট রিপোর্ট করুন' : 'Report Inappropriate Content'}
            </h3>
            <p className="text-xs p-3 rounded-xl border" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
              {reportingTarget.excerpt}
            </p>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              rows={3}
              maxLength={400}
              placeholder={isBn ? 'কেন রিপোর্ট করছেন তা সংক্ষেপে লিখুন...' : 'Describe the issue (spam, off-topic, disrespectful behavior)...'}
              className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingTarget(null)}
                className="fm-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (reportReason.trim().length < 3) return;
                  await onReportItem(
                    reportingTarget.type,
                    reportingTarget.id,
                    reportingTarget.authorUid,
                    reportingTarget.excerpt,
                    reportReason.trim()
                  );
                  setReportReason('');
                  setReportingTarget(null);
                }}
                className="fm-btn-primary px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {isBn ? 'রিপোর্ট জমা দিন' : 'Submit Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
