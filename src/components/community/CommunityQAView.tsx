import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  CornerDownRight,
  Flag,
  HelpCircle,
  MessageSquare,
  Search,
  Send,
  ThumbsUp,
} from 'lucide-react';
import type {
  CommunityAnswer,
  CommunityComment,
  CommunityQuestion,
  CommunityReaction,
  CommunitySubjectGroupId,
  Language,
} from '../../types';
import {
  COMMUNITY_STUDY_GROUPS,
  validateCommunitySubmission,
} from '../../data/communityData';

interface CommunityQAViewProps {
  language: Language;
  isSignedIn: boolean;
  isAdmin: boolean;
  currentUid: string | null;
  questions: CommunityQuestion[];
  answers: CommunityAnswer[];
  comments: CommunityComment[];
  reactions: CommunityReaction[];
  blockedUserIds: string[];
  onCreateQuestion: (payload: {
    subject: CommunitySubjectGroupId;
    title: string;
    body: string;
  }) => Promise<void>;
  onCreateAnswer: (question: CommunityQuestion, body: string) => Promise<void>;
  onReplyToAnswer: (answer: CommunityAnswer, body: string) => Promise<void>;
  onToggleHelpfulVote: (answer: CommunityAnswer, currentlyVoted: boolean) => Promise<void>;
  onMarkMostHelpful: (question: CommunityQuestion, answer: CommunityAnswer, nextValue: boolean) => Promise<void>;
  onReportItem: (targetType: 'question' | 'answer', targetId: string, targetAuthorUid: string, excerpt: string, reason: string) => Promise<void>;
}

export const CommunityQAView: React.FC<CommunityQAViewProps> = ({
  language,
  isSignedIn,
  isAdmin,
  currentUid,
  questions,
  answers,
  comments,
  reactions,
  blockedUserIds,
  onCreateQuestion,
  onCreateAnswer,
  onReplyToAnswer,
  onToggleHelpfulVote,
  onMarkMostHelpful,
  onReportItem,
}) => {
  const isBn = language === 'bn';
  const [subjectFilter, setSubjectFilter] = useState<'all' | CommunitySubjectGroupId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'solved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [askOpen, setAskOpen] = useState(false);

  const [newSubject, setNewSubject] = useState<CommunitySubjectGroupId>('physics');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastAskAt, setLastAskAt] = useState(0);

  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const filteredQuestions = useMemo(() => {
    const blockedSet = new Set(blockedUserIds);
    const q = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (blockedSet.has(item.authorUid)) return false;
      if (subjectFilter !== 'all' && item.subject !== subjectFilter) return false;
      if (statusFilter === 'open' && item.solved) return false;
      if (statusFilter === 'solved' && !item.solved) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.body.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [questions, blockedUserIds, subjectFilter, statusFilter, searchQuery]);

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isSignedIn) {
      setErrorMsg(isBn ? 'প্রশ্ন করতে Google দিয়ে সাইন-ইন করুন।' : 'Sign in with Google to ask a question.');
      return;
    }
    const titleCheck = validateCommunitySubmission(newTitle, 6, lastAskAt, 8000, isBn);
    if (!titleCheck.ok) {
      setErrorMsg(titleCheck.error || null);
      return;
    }
    const bodyCheck = validateCommunitySubmission(newBody, 10, lastAskAt, 8000, isBn);
    if (!bodyCheck.ok) {
      setErrorMsg(bodyCheck.error || null);
      return;
    }
    setSubmitting(true);
    try {
      await onCreateQuestion({
        subject: newSubject,
        title: newTitle.trim(),
        body: newBody.trim(),
      });
      setLastAskAt(Date.now());
      setNewTitle('');
      setNewBody('');
      setAskOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search, Filters & Ask CTA */}
      <div className="fm-card p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--fm-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'আগের প্রশ্ন বা টপিক সার্চ করুন...' : 'Search previous academic questions...'}
              className="w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            />
          </div>
          <button
            type="button"
            onClick={() => setAskOpen((v) => !v)}
            className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{askOpen ? (isBn ? 'বন্ধ করুন' : 'Close Form') : isBn ? 'নতুন প্রশ্ন করুন' : 'Ask a Question'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSubjectFilter('all')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
              style={{
                background: subjectFilter === 'all' ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                color: subjectFilter === 'all' ? 'var(--fm-accent)' : 'var(--fm-muted)',
                border: subjectFilter === 'all' ? '1px solid var(--fm-accent)' : '1px solid var(--fm-line)',
              }}
            >
              {isBn ? 'সকল বিষয়' : 'All Subjects'}
            </button>
            {COMMUNITY_STUDY_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSubjectFilter(g.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  background: subjectFilter === g.id ? 'var(--fm-accent-soft)' : 'var(--fm-surface-2)',
                  color: subjectFilter === g.id ? 'var(--fm-accent)' : 'var(--fm-muted)',
                  border: subjectFilter === g.id ? '1px solid var(--fm-accent)' : '1px solid var(--fm-line)',
                }}
              >
                {isBn ? g.nameBn : g.nameEn}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg" style={{ background: 'var(--fm-surface-2)' }}>
            {(['all', 'open', 'solved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className="px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{
                  background: statusFilter === st ? 'var(--fm-surface)' : 'transparent',
                  color: statusFilter === st ? 'var(--fm-text)' : 'var(--fm-muted)',
                }}
              >
                {st === 'all' ? (isBn ? 'সব' : 'All') : st === 'open' ? (isBn ? 'অমীমাংসিত' : 'Open') : isBn ? 'সমাধানকৃত' : 'Solved'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl border text-xs font-semibold" style={{ borderColor: 'var(--fm-red)', color: 'var(--fm-red)' }}>
          {errorMsg}
        </div>
      )}

      {askOpen && (
        <form onSubmit={handleAskSubmit} className="fm-card p-5 space-y-3.5">
          <h3 className="font-display text-sm font-bold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'স্পষ্টভাবে একাডেমিক প্রশ্ন লিখুন' : 'Ask an Academic Question'}
          </h3>
          <div>
            <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'বিষয় নির্বাচন করুন' : 'Subject'}
            </label>
            <select
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value as CommunitySubjectGroupId)}
              className="w-full sm:w-64 px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
            >
              {COMMUNITY_STUDY_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {isBn ? g.nameBn : g.nameEn}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            maxLength={180}
            required
            placeholder={isBn ? 'প্রশ্নের শিরোনাম (যেমন: কার্শফের দ্বিতীয় সূত্রের চিহ্ন নির্ণয়)...' : 'Concise question title...'}
            className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
          />
          <textarea
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            rows={4}
            maxLength={4000}
            required
            placeholder={isBn ? 'কোন অংশে সমস্যা হচ্ছে এবং আপনি কতটুকু চেষ্টা করেছেন তা লিখুন...' : 'Share where you got stuck and what approach you already tried...'}
            className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
            style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !isSignedIn}
              className="fm-btn-primary px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {submitting ? (isBn ? 'জমা হচ্ছে...' : 'Submitting...') : isBn ? 'প্রশ্ন পোস্ট করুন' : 'Post Question'}
            </button>
          </div>
        </form>
      )}

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div className="fm-card p-10 text-center space-y-2">
          <HelpCircle className="w-7 h-7 mx-auto" style={{ color: 'var(--fm-muted)' }} />
          <div className="text-sm font-semibold" style={{ color: 'var(--fm-text)' }}>
            {isBn ? 'কোনো প্রশ্ন পাওয়া যায়নি' : 'No matching questions found'}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((question) => {
            const qAnswers = answers
              .filter((a) => a.questionId === question.id && !blockedUserIds.includes(a.authorUid))
              .sort((a, b) => {
                if (a.isMostHelpful !== b.isMostHelpful) return a.isMostHelpful ? -1 : 1;
                const votesA = reactions.filter((r) => r.targetType === 'answer' && r.targetId === a.id).length;
                const votesB = reactions.filter((r) => r.targetType === 'answer' && r.targetId === b.id).length;
                return votesB - votesA;
              });
            const isExpanded = selectedQuestionId === question.id;
            const groupMeta = COMMUNITY_STUDY_GROUPS.find((g) => g.id === question.subject);
            const canSelectBest = Boolean(currentUid && (question.authorUid === currentUid || isAdmin));

            return (
              <div key={question.id} className="fm-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--fm-muted)' }}>
                      <span style={{ color: 'var(--fm-cyan)', fontWeight: 600 }}>
                        {isBn ? groupMeta?.nameBn || question.subject : groupMeta?.nameEn || question.subject}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{question.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: question.solved ? 'var(--fm-green)' : 'var(--fm-gold)', fontWeight: 600 }}>
                        {question.solved ? (isBn ? 'সমাধান হয়েছে' : 'Solved') : (isBn ? 'সমাধান অপেক্ষমাণ' : 'Open')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedQuestionId(isExpanded ? null : question.id)}
                      className="font-display text-base font-bold text-left hover:underline cursor-pointer"
                      style={{ color: 'var(--fm-text)' }}
                    >
                      {question.title}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {currentUid && question.authorUid !== currentUid && (
                      <button
                        type="button"
                        onClick={() => {
                          const reason = isBn ? 'অনুপযুক্ত বা অস্পষ্ট প্রশ্ন' : 'Spam or off-topic question';
                          void onReportItem('question', question.id, question.authorUid, question.title, reason);
                        }}
                        className="p-1.5 rounded-lg cursor-pointer"
                        style={{ color: 'var(--fm-muted)' }}
                        title="Report question"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedQuestionId(isExpanded ? null : question.id)}
                      className="fm-btn-secondary px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{qAnswers.length} {isBn ? 'উত্তর' : 'Answers'}</span>
                    </button>
                  </div>
                </div>

                <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fm-text)', opacity: 0.9 }}>
                  {question.body}
                </p>

                {isExpanded && (
                  <div className="pt-3 border-t space-y-4" style={{ borderColor: 'var(--fm-line)' }}>
                    {qAnswers.length === 0 ? (
                      <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                        {isBn ? 'এখনো কেউ উত্তর দেয়নি। প্রথম সহায়ক উত্তরটি দিন!' : 'No answers yet. Write the first helpful explanation!'}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {qAnswers.map((ans) => {
                          const votes = reactions.filter((r) => r.targetType === 'answer' && r.targetId === ans.id);
                          const votedByMe = Boolean(currentUid && votes.some((r) => r.uid === currentUid));
                          const ansReplies = comments.filter((c) => c.targetType === 'answer' && c.targetId === ans.id);

                          return (
                            <div
                              key={ans.id}
                              className="p-4 rounded-xl border space-y-3"
                              style={{
                                background: 'var(--fm-surface-2)',
                                borderColor: ans.isMostHelpful ? 'var(--fm-green)' : 'var(--fm-line)',
                              }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-bold" style={{ color: 'var(--fm-text)' }}>{ans.authorName}</span>
                                  <span style={{ color: 'var(--fm-muted)' }}>·</span>
                                  <span style={{ color: 'var(--fm-muted)' }}>{ans.authorLevel.toUpperCase()}</span>
                                  {ans.isMostHelpful && (
                                    <>
                                      <span style={{ color: 'var(--fm-muted)' }}>·</span>
                                      <span className="font-bold inline-flex items-center gap-1" style={{ color: 'var(--fm-green)' }}>
                                        <Award className="w-3.5 h-3.5" />
                                        {isBn ? 'সর্বাধিক সহায়ক উত্তর' : 'Most Helpful Answer'}
                                      </span>
                                    </>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={!isSignedIn || ans.authorUid === currentUid}
                                    onClick={() => void onToggleHelpfulVote(ans, votedByMe)}
                                    className="px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    style={{
                                      borderColor: votedByMe ? 'var(--fm-cyan)' : 'var(--fm-line)',
                                      color: votedByMe ? 'var(--fm-cyan)' : 'var(--fm-muted)',
                                    }}
                                  >
                                    <ThumbsUp className="w-3 h-3" />
                                    <span className="tabular-nums">{votes.length} {isBn ? 'সহায়ক' : 'Helpful'}</span>
                                  </button>
                                  {canSelectBest && (
                                    <button
                                      type="button"
                                      onClick={() => void onMarkMostHelpful(question, ans, !ans.isMostHelpful)}
                                      className="px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      style={{
                                        borderColor: ans.isMostHelpful ? 'var(--fm-green)' : 'var(--fm-line)',
                                        color: ans.isMostHelpful ? 'var(--fm-green)' : 'var(--fm-muted)',
                                      }}
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>{ans.isMostHelpful ? (isBn ? 'সেরা নির্বাচিত' : 'Accepted') : isBn ? 'সেরা হিসেবে বেছে নিন' : 'Mark Best'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--fm-text)' }}>
                                {ans.body}
                              </p>

                              {ansReplies.length > 0 && (
                                <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--fm-line)' }}>
                                  {ansReplies.map((r) => (
                                    <div key={r.id} className="flex items-start gap-2 text-xs">
                                      <CornerDownRight className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: 'var(--fm-muted)' }} />
                                      <div>
                                        <span className="font-bold" style={{ color: 'var(--fm-text)' }}>{r.authorName}</span>{' '}
                                        <span style={{ color: 'var(--fm-muted)' }}>·</span>{' '}
                                        <span style={{ color: 'var(--fm-text)' }}>{r.body}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {isSignedIn && (
                                <div className="flex items-center gap-2 pt-1">
                                  <input
                                    type="text"
                                    value={replyDrafts[ans.id] || ''}
                                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [ans.id]: e.target.value }))}
                                    placeholder={isBn ? 'উত্তরে ফলো-আপ প্রশ্ন বা ধন্যবাদ লিখুন...' : 'Reply to this answer...'}
                                    className="flex-1 px-3 py-1.5 rounded-lg border text-xs outline-none"
                                    style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
                                  />
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const text = (replyDrafts[ans.id] || '').trim();
                                      if (text.length < 2) return;
                                      await onReplyToAnswer(ans, text);
                                      setReplyDrafts((prev) => ({ ...prev, [ans.id]: '' }));
                                    }}
                                    className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                                  >
                                    {isBn ? 'রিপ্লাই' : 'Reply'}
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Answer Composer */}
                    {isSignedIn && (
                      <div className="space-y-2 pt-1">
                        <textarea
                          value={answerDraft}
                          onChange={(e) => setAnswerDraft(e.target.value)}
                          rows={3}
                          maxLength={4000}
                          placeholder={isBn ? 'ধাপে ধাপে স্পষ্ট উত্তর লিখুন...' : 'Write a clear, helpful explanation...'}
                          className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
                          style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)', color: 'var(--fm-text)' }}
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={async () => {
                              const check = validateCommunitySubmission(answerDraft, 8, 0, 0, isBn);
                              if (!check.ok) {
                                setErrorMsg(check.error || null);
                                return;
                              }
                              setErrorMsg(null);
                              await onCreateAnswer(question, answerDraft.trim());
                              setAnswerDraft('');
                            }}
                            className="fm-btn-primary px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{isBn ? 'উত্তর জমা দিন' : 'Post Answer'}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
