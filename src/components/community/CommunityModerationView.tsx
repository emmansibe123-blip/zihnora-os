import React from 'react';
import { Check, EyeOff, ShieldAlert, Trash2 } from 'lucide-react';
import type {
  CommunityModerationStatus,
  CommunityReport,
  Language,
} from '../../types';

interface CommunityModerationViewProps {
  language: Language;
  reports: CommunityReport[];
  onModerateTarget: (
    targetType: CommunityReport['targetType'],
    targetId: string,
    status: CommunityModerationStatus,
    reportId: string
  ) => Promise<void>;
  onDismissReport: (reportId: string) => Promise<void>;
}

export const CommunityModerationView: React.FC<CommunityModerationViewProps> = ({
  language,
  reports,
  onModerateTarget,
  onDismissReport,
}) => {
  const isBn = language === 'bn';
  const pendingCount = reports.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-5">
      <div className="fm-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5" style={{ color: 'var(--fm-gold)' }} />
          <div>
            <h2 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-text)' }}>
              {isBn ? 'অ্যাডমিন মডারেশন ড্যাশবোর্ড' : 'Admin Moderation Dashboard'}
            </h2>
            <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
              {isBn
                ? 'রিপোর্টকৃত পোস্ট, মন্তব্য ও প্রশ্ন পর্যালোচনা করে নিরাপদ শিক্ষার পরিবেশ বজায় রাখুন।'
                : 'Review flagged posts, comments, and Q&A threads to keep ZIHNORA Community safe and distraction-free.'}
            </p>
          </div>
        </div>
        <div className="text-xs font-bold tabular-nums shrink-0" style={{ color: pendingCount > 0 ? 'var(--fm-red)' : 'var(--fm-green)' }}>
          {pendingCount} {isBn ? 'টি পেন্ডিং রিপোর্ট' : 'Pending Reports'}
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="fm-card p-10 text-center text-xs" style={{ color: 'var(--fm-muted)' }}>
          {isBn ? 'কোনো মডারেশন রিপোর্ট জমা হয়নি।' : 'No moderation reports in the queue.'}
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((rep) => (
            <div key={rep.id} className="fm-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold uppercase" style={{ color: 'var(--fm-cyan)' }}>
                    {rep.targetType}
                  </span>
                  <span style={{ color: 'var(--fm-muted)' }}>·</span>
                  <span style={{ color: 'var(--fm-text)' }}>
                    {isBn ? 'রিপোর্টকারী:' : 'Reported by'} {rep.reporterName}
                  </span>
                  <span style={{ color: 'var(--fm-muted)' }}>·</span>
                  <span className="tabular-nums" style={{ color: 'var(--fm-muted)' }}>
                    {new Date(rep.createdAt).toLocaleString()}
                  </span>
                </div>
                <span
                  className="font-bold uppercase text-[11px]"
                  style={{
                    color:
                      rep.status === 'pending'
                        ? 'var(--fm-red)'
                        : rep.status === 'resolved'
                          ? 'var(--fm-green)'
                          : 'var(--fm-muted)',
                  }}
                >
                  {rep.status}
                </span>
              </div>

              <div className="p-3 rounded-xl border text-xs space-y-1" style={{ background: 'var(--fm-surface-2)', borderColor: 'var(--fm-line)' }}>
                <div className="font-semibold" style={{ color: 'var(--fm-text)' }}>
                  {isBn ? 'কারণ:' : 'Reason:'} {rep.reason}
                </div>
                <p style={{ color: 'var(--fm-muted)' }}>"{rep.targetExcerpt}"</p>
              </div>

              {rep.status === 'pending' && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void onDismissReport(rep.id)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isBn ? 'রিপোর্ট বাতিল' : 'Dismiss'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onModerateTarget(rep.targetType, rep.targetId, 'hidden', rep.id)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ color: 'var(--fm-gold)' }}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>{isBn ? 'লুকান (Hide)' : 'Hide Content'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onModerateTarget(rep.targetType, rep.targetId, 'removed', rep.id)}
                    className="fm-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ color: 'var(--fm-red)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isBn ? 'অপসারণ করুন' : 'Remove Content'}</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
