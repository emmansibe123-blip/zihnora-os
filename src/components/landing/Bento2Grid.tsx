import React, { useState } from 'react';
import { BarChart3, Calculator, Check, MoonStar, Repeat } from 'lucide-react';
import type { Language } from '../../types';
import { triggerCelebrateConfetti } from '../../utils/confetti';

interface Bento2GridProps {
  language: Language;
}

const SALAH_PRAYERS = [
  { id: 'Fajr', bn: 'ফজর', en: 'Fajr' },
  { id: 'Dhuhr', bn: 'যোহর', en: 'Dhuhr' },
  { id: 'Asr', bn: 'আসর', en: 'Asr' },
  { id: 'Maghrib', bn: 'মাগরিব', en: 'Maghrib' },
  { id: 'Isha', bn: 'ইশা', en: 'Isha' },
];

export const Bento2Grid: React.FC<Bento2GridProps> = ({ language }) => {
  const isBn = language === 'bn';
  const [prayed, setPrayed] = useState<Record<string, boolean>>({
    Fajr: true,
    Dhuhr: true,
    Asr: true,
  });
  const [srsStage, setSrsStage] = useState<number>(7);
  const [decInput, setDecInput] = useState('42');
  const [habits, setHabits] = useState<Record<string, boolean>>({
    quran: true,
    math: false,
    sleep: false,
  });

  const decVal = Math.max(0, Math.min(65535, parseInt(decInput, 10) || 0));

  return (
    <section className="w-full max-w-[1160px] mx-auto space-y-5">
      <div className="text-center space-y-1.5">
        <h2 className="font-display text-xl sm:text-2xl font-extrabold">
          {isBn ? 'একই সাথে ইবাদত, পড়াশোনা ও মেধার সমন্বয়' : 'Bento 2.0 — Built for Faith, Study & Clarity'}
        </h2>
        <p className="text-xs sm:text-sm" style={{ color: 'var(--fm-muted)' }}>
          {isBn
            ? 'প্রতিটি কার্ডেই বাস্তব টুলস—ক্লিক করে সরাসরি অভিজ্ঞতা নাও।'
            : 'Every card inside ZIHNORA is functional—tap and interact directly below.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Card 1: Salah & Quran Orbs */}
        <div className="md:col-span-5 fm-card fm-kpi-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display font-extrabold text-sm">
              <MoonStar className="w-4 h-4" style={{ color: 'var(--fm-green)' }} />
              <span>{isBn ? 'সালাত ও কুরআন ট্র্যাকার' : 'Salah & Quran Tracker'}</span>
            </div>
            <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--fm-green)' }}>
              {Object.values(prayed).filter(Boolean).length} / 5
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {SALAH_PRAYERS.map((p) => {
              const done = Boolean(prayed[p.id]);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={(e) => {
                    const next = !done;
                    setPrayed((prev) => ({ ...prev, [p.id]: next }));
                    if (next) triggerCelebrateConfetti(e.currentTarget);
                  }}
                  className="py-2.5 px-1 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all"
                  style={{
                    background: done ? 'rgba(126, 219, 176, 0.14)' : 'var(--fm-input)',
                    borderColor: done ? 'var(--fm-green)' : 'var(--fm-line)',
                    color: done ? 'var(--fm-green)' : 'var(--fm-muted)',
                  }}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span className="text-[11px] font-bold">{isBn ? p.bn : p.en}</span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
            {isBn ? 'মিশারি আল-আফাসির তিলাওয়াত ও বাংলা অর্থসহ কুরআন ও হিফজ রিভিশন অন্তর্ভুক্ত।' : 'Includes Mishary Alafasy audio recitation, Bangla meaning & Hifz revision.'}
          </p>
        </div>

        {/* Card 2: Spaced Repetition Engine */}
        <div className="md:col-span-4 fm-card fm-kpi-card p-5 space-y-4">
          <div className="flex items-center gap-2 font-display font-extrabold text-sm">
            <Repeat className="w-4 h-4" style={{ color: 'var(--fm-cyan)' }} />
            <span>{isBn ? 'স্পেসড রিপিটিশন (১/৩/৭/১৫/৩০ দিন)' : 'Spaced Repetition Engine'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 3, 7, 15, 30].map((day) => {
              const active = srsStage === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSrsStage(day)}
                  className="flex-1 py-2 rounded-xl border font-mono-num text-xs font-extrabold cursor-pointer transition-all"
                  style={{
                    background: active ? 'var(--fm-accent)' : 'var(--fm-input)',
                    color: active ? 'var(--fm-accent-text)' : 'var(--fm-muted)',
                    borderColor: active ? 'var(--fm-accent)' : 'var(--fm-line)',
                  }}
                >
                  {day}d
                </button>
              );
            })}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? `${srsStage} দিনের চক্রে কঠিন সূত্র ও ভুল উত্তরগুলো স্বয়ংক্রিয়ভাবে সামনে আসে।`
              : `At Day ${srsStage}, high-forgetfulness flashcards & mistakes surface automatically.`}
          </p>
        </div>

        {/* Card 3: ICT Base-N Calculator */}
        <div className="md:col-span-3 fm-card fm-kpi-card p-5 space-y-3">
          <div className="flex items-center gap-2 font-display font-extrabold text-sm">
            <Calculator className="w-4 h-4" style={{ color: 'var(--fm-gold)' }} />
            <span>{isBn ? 'ICT Base-N কনভার্টার' : 'ICT Base-N Live'}</span>
          </div>
          <input
            type="number"
            min={0}
            max={65535}
            value={decInput}
            onChange={(e) => setDecInput(e.target.value)}
            className="fm-input w-full px-3 py-1.5 text-xs font-mono-num"
            aria-label="Decimal input"
          />
          <div className="space-y-1 text-[11px] font-mono-num">
            <div className="flex justify-between">
              <span style={{ color: 'var(--fm-muted)' }}>BIN</span>
              <span style={{ color: 'var(--fm-cyan)' }}>{decVal.toString(2)}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--fm-muted)' }}>HEX</span>
              <span style={{ color: 'var(--fm-gold)' }}>0x{decVal.toString(16).toUpperCase()}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Weekly Focus Insights Bars */}
        <div className="md:col-span-7 fm-card fm-kpi-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display font-extrabold text-sm">
              <BarChart3 className="w-4 h-4" style={{ color: 'var(--fm-accent)' }} />
              <span>{isBn ? 'সাপ্তাহিক ফোকাস ইনসাইটস ও অ্যানালিটিক্স' : 'Weekly Focus Insights'}</span>
            </div>
            <span className="font-mono-num text-xs font-bold" style={{ color: 'var(--fm-cyan)' }}>
              24.5h / week
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
            {[
              { d: isBn ? 'শনি' : 'Sat', h: 55 },
              { d: isBn ? 'রবি' : 'Sun', h: 72 },
              { d: isBn ? 'সোম' : 'Mon', h: 64 },
              { d: isBn ? 'মঙ্গল' : 'Tue', h: 88 },
              { d: isBn ? 'বুধ' : 'Wed', h: 76 },
              { d: isBn ? 'বৃহ' : 'Thu', h: 95 },
              { d: isBn ? 'শুক্র' : 'Fri', h: 82 },
            ].map((bar) => (
              <div key={bar.d} className="flex flex-col items-center gap-1 h-full justify-end">
                <div
                  className="w-full rounded-t-lg transition-all duration-300"
                  style={{
                    height: `${bar.h}%`,
                    background: 'linear-gradient(180deg, var(--fm-cyan), var(--fm-accent-strong))',
                  }}
                />
                <span className="text-[10px]" style={{ color: 'var(--fm-muted)' }}>{bar.d}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Card 5: Interactive Habit Checklist */}
        <div className="md:col-span-5 fm-card fm-kpi-card p-5 space-y-3">
          <div className="font-display font-extrabold text-sm">
            {isBn ? 'দৈনিক শৃঙ্খলা ও অভ্যাস' : 'Daily Habit Checklist'}
          </div>
          <div className="space-y-2">
            {[
              { id: 'quran', label: isBn ? 'ফজরের পর ১০ মিনিট কুরআন তিলাওয়াত' : '10m Quran after Fajr' },
              { id: 'math', label: isBn ? '২০টি ম্যাথ/ফিজিক্স প্র্যাকটিস' : 'Solve 20 Physics / Math problems' },
              { id: 'sleep', label: isBn ? 'রাত ১১:৩০ এর মধ্যে ঘুম ও রিভিশন' : 'Sleep by 11:30 PM & revise notes' },
            ].map((item) => {
              const checked = Boolean(habits[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    const next = !checked;
                    setHabits((prev) => ({ ...prev, [item.id]: next }));
                    if (next) triggerCelebrateConfetti(e.currentTarget);
                  }}
                  className="w-full p-2.5 rounded-xl border flex items-center gap-2.5 text-left text-xs font-semibold cursor-pointer transition-all"
                  style={{
                    background: checked ? 'rgba(126, 219, 176, 0.12)' : 'var(--fm-input)',
                    borderColor: checked ? 'var(--fm-green)' : 'var(--fm-line)',
                  }}
                >
                  <span
                    className="w-4 h-4 rounded-md border flex items-center justify-center shrink-0"
                    style={{
                      background: checked ? 'var(--fm-green)' : 'transparent',
                      borderColor: checked ? 'var(--fm-green)' : 'var(--fm-muted)',
                      color: '#080d18',
                    }}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                  <span className={checked ? 'line-through opacity-75' : ''}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
