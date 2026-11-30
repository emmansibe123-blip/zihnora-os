import React, { useMemo, useState } from 'react';
import type { DayStats, Language } from '../types';
import { getDateKey } from '../utils/storage';

interface StudyHeatmapProps {
  days: Record<string, DayStats>;
  language: Language;
}

export const StudyHeatmap: React.FC<StudyHeatmapProps> = ({ days, language }) => {
  const isBn = language === 'bn';
  const [hoveredCell, setHoveredCell] = useState<{
    dateKey: string;
    minutes: number;
    sessions: number;
  } | null>(null);

  // Generate 52 weeks (364 days) leading up to today
  const gridDays = useMemo(() => {
    const list: { dateKey: string; dayOfWeek: number; minutes: number; sessions: number }[] = [];
    const today = new Date();
    // 52 weeks = 364 days
    for (let i = 363; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = getDateKey(d);
      const stat = days[key];
      list.push({
        dateKey: key,
        dayOfWeek: d.getDay(),
        minutes: stat?.focusMinutes ?? 0,
        sessions: stat?.sessions ?? 0,
      });
    }
    return list;
  }, [days]);

  // Group into columns of 7 days (weeks)
  const weeks = useMemo(() => {
    const cols: typeof gridDays[] = [];
    for (let i = 0; i < gridDays.length; i += 7) {
      cols.push(gridDays.slice(i, i + 7));
    }
    return cols;
  }, [gridDays]);

  const getIntensityColor = (mins: number) => {
    if (mins === 0) return 'rgba(255, 255, 255, 0.04)';
    if (mins <= 30) return 'rgba(130, 228, 237, 0.35)'; // cyan-soft
    if (mins <= 60) return 'rgba(130, 228, 237, 0.7)'; // cyan-med
    if (mins <= 120) return 'rgba(126, 219, 176, 0.9)'; // emerald
    return 'rgba(232, 201, 138, 1)'; // gold
  };

  const totalActiveDays = useMemo(() => {
    return Object.values(days).filter((d) => d.focusMinutes > 0).length;
  }, [days]);

  return (
    <div className="fm-card p-5 sm:p-6 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-extrabold flex items-center gap-2">
            <span>{isBn ? 'বাৎসরিক অধ্যবসায় হিটম্যাপ' : '52-Week Study Heatmap'}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full font-mono-num bg-white/10" style={{ color: 'var(--fm-gold)' }}>
              {isBn ? `${totalActiveDays} দিন সক্রিয়` : `${totalActiveDays} active days`}
            </span>
          </h3>
          <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'প্রতিদিনের পড়ালেখার ধারাবাহিকতা ও সময়ের গভীরতা (প্রতিটি বক্স = ১ দিন)'
              : 'Daily consistency & focus density over the past 52 weeks'}
          </p>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--fm-muted)' }}>
          <span>{isBn ? 'কম' : 'Less'}</span>
          <span className="w-2.5 h-2.5 rounded-xs" style={{ background: 'rgba(255, 255, 255, 0.05)' }} />
          <span className="w-2.5 h-2.5 rounded-xs" style={{ background: 'rgba(130, 228, 237, 0.35)' }} />
          <span className="w-2.5 h-2.5 rounded-xs" style={{ background: 'rgba(130, 228, 237, 0.7)' }} />
          <span className="w-2.5 h-2.5 rounded-xs" style={{ background: 'rgba(126, 219, 176, 0.9)' }} />
          <span className="w-2.5 h-2.5 rounded-xs" style={{ background: 'rgba(232, 201, 138, 1)' }} />
          <span>{isBn ? 'বেশি (১২০+ মি.)' : 'More (120m+)'}</span>
        </div>
      </div>

      {/* Grid Canvas */}
      <div className="overflow-x-auto pb-2 pt-1">
        <div className="flex gap-[3px] min-w-[680px]">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-[3px]">
              {week.map((day) => (
                <div
                  key={day.dateKey}
                  onMouseEnter={() =>
                    setHoveredCell({
                      dateKey: day.dateKey,
                      minutes: day.minutes,
                      sessions: day.sessions,
                    })
                  }
                  onMouseLeave={() => setHoveredCell(null)}
                  className="w-[11px] h-[11px] rounded-[2px] transition-transform hover:scale-125 cursor-pointer"
                  style={{
                    background: getIntensityColor(day.minutes),
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Hover Info Tooltip Bar */}
      <div className="h-5 flex items-center justify-between text-[11px] font-mono-num" style={{ color: 'var(--fm-cyan)' }}>
        {hoveredCell ? (
          <div>
            <span className="font-bold text-white">{hoveredCell.dateKey}: </span>
            <span>
              {hoveredCell.minutes > 0
                ? isBn
                  ? `${hoveredCell.minutes} মিনিট অধ্যবসায় (${hoveredCell.sessions}টি সেশন)`
                  : `${hoveredCell.minutes} min studied (${hoveredCell.sessions} sessions)`
                : isBn
                  ? 'কোনো পড়া রেকর্ড হয়নি'
                  : 'No study recorded'}
            </span>
          </div>
        ) : (
          <div className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'যেকোনো বক্সের উপর মাউস রাখলে বিস্তারিত দেখা যাবে' : 'Hover over any day cell to view session details'}
          </div>
        )}
      </div>
    </div>
  );
};
