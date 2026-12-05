import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { Language } from '../../types';
import { ZihnoraLogo } from '../ZihnoraLogo';

interface HolographicIDGeneratorProps {
  language: Language;
}

export const HolographicIDGenerator: React.FC<HolographicIDGeneratorProps> = ({ language }) => {
  const isBn = language === 'bn';
  const [name, setName] = useState(isBn ? 'তানভীর আহমেদ' : 'Tanvir Ahmed');
  const [dept, setDept] = useState('HSC · Science');
  const [college, setCollege] = useState(isBn ? 'নটর ডেম কলেজ, ঢাকা' : 'Notre Dame College, Dhaka');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 18,
      ry: (px - 0.5) * 18,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  return (
    <section className="w-full max-w-[1160px] mx-auto fm-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-6 space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: 'var(--fm-gold)' }}>
            <ShieldCheck className="w-4 h-4" />
            <span>{isBn ? 'ডিজিটাল স্কলার আইডি প্রিভিউ' : 'Holographic Scholar ID Generator'}</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold">
            {isBn ? 'তোমার নিজস্ব হলোগ্রাফিক স্কলার আইডি তৈরি করে দেখো' : 'Preview Your 3D Holographic ZIHNORA Scholar ID'}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--fm-muted)' }}>
            {isBn
              ? 'নিজের নাম, বিভাগ ও প্রতিষ্ঠানের নাম লিখে মাউস নাড়ালেই কার্ডটি ৩ডি অ্যাঙ্গেলে ঝলমল করবে।'
              : 'Type your name, group, and institution—move your cursor across the card for 3D iridescent motion.'}
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
              {isBn ? 'তোমার নাম' : 'Scholar Name'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="fm-input w-full px-3.5 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'শ্রেণি ও বিভাগ' : 'Level & Group'}
              </label>
              <input
                type="text"
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: 'var(--fm-muted)' }}>
                {isBn ? 'স্কুল / কলেজ' : 'Institution'}
              </label>
              <input
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="fm-input w-full px-3.5 py-2 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 flex justify-center fm-perspective">
        <div
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
          className="relative w-full max-w-[400px] rounded-2xl border p-6 overflow-hidden transition-transform duration-200 ease-out shadow-2xl"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transformStyle: 'preserve-3d',
            borderColor: 'rgba(232, 201, 138, 0.45)',
            background: `
              radial-gradient(280px circle at ${tilt.gx}% ${tilt.gy}%, rgba(130, 228, 237, 0.22), transparent 60%),
              linear-gradient(135deg, #101b33, #192948 55%, #111b2e)
            `,
          }}
        >
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/15">
            <div className="flex items-center gap-2.5">
              <ZihnoraLogo size={34} />
              <div>
                <div className="font-display font-extrabold text-sm tracking-wide text-white">ZIHNORA</div>
                <div className="text-[10px] font-semibold" style={{ color: 'var(--fm-cyan)' }}>
                  SCHOLAR PASS · 2026
                </div>
              </div>
            </div>
            <span className="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded border border-amber-300/40 text-amber-200">
              #ZHN-2026
            </span>
          </div>

          <div className="py-5 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {isBn ? 'নিবন্ধিত শিক্ষার্থী' : 'Verified Scholar'}
            </div>
            <div className="font-display text-xl font-extrabold text-white truncate">
              {name.trim() || (isBn ? 'শিক্ষার্থী নাম' : 'Scholar Name')}
            </div>
            <div className="text-xs font-semibold" style={{ color: 'var(--fm-gold)' }}>
              {dept.trim() || 'HSC · Science'}
            </div>
            <div className="text-xs text-slate-300 truncate">
              {college.trim() || (isBn ? 'প্রতিষ্ঠানের নাম' : 'Institution')}
            </div>
          </div>

          <div className="pt-3 border-t border-white/15 flex items-center justify-between text-[11px] font-mono-num text-slate-300">
            <span>FOCUS · SALAH · EXAMS</span>
            <span style={{ color: 'var(--fm-green)' }}>SYNC ACTIVE</span>
          </div>
        </div>
      </div>
    </section>
  );
};
