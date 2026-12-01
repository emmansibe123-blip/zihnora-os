import React from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import type { Language } from '../types';
import { ZIHNORA_VERSION } from '../data/version';
import { ZihnoraLogo } from './ZihnoraLogo';

interface AboutZihnoraModalProps {
  language: Language;
  onClose: () => void;
}

export const AboutZihnoraModal: React.FC<AboutZihnoraModalProps> = ({ language, onClose }) => {
  const isBn = language === 'bn';

  return (
    <div
      className="no-print fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="fm-card w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-6 relative"
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--fm-surface)' }}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between pb-4 border-b bg-[var(--fm-surface)]/90 backdrop-blur-md" style={{ borderColor: 'var(--fm-line)' }}>
          <div className="flex items-center gap-3">
            <ZihnoraLogo size={42} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                  ZIHNORA
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono-num font-bold border" style={{ background: 'var(--fm-accent-soft)', borderColor: 'var(--fm-line)', color: 'var(--fm-cyan)' }}>
                  v{ZIHNORA_VERSION}
                </span>
              </div>
              <p className="text-xs" style={{ color: 'var(--fm-cyan)' }}>
                {isBn ? 'একটি শৃঙ্খলাবদ্ধ, অর্থবহ ও উন্নত জীবন গড়ার ডিজিটাল সহযাত্রা।' : 'A digital companion for disciplined, meaningful growth.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl cursor-pointer hover:opacity-80"
            style={{ color: 'var(--fm-muted)', background: 'var(--fm-input)' }}
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 text-sm leading-relaxed" style={{ color: 'var(--fm-text)' }}>
          <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
            <p>
              <strong>ZIHNORA</strong> একটি ব্যক্তিগত উৎপাদনশীলতা, মনোযোগ, শিক্ষাব্যবস্থা, সালাত ও দৈনন্দিন আত্ম-উন্নয়নকেন্দ্রিক অ্যাপ্লিকেশন। এটি এমন একটি ডিজিটাল পরিবেশ তৈরি করার উদ্দেশ্যে পরিকল্পিত, যেখানে একজন ব্যবহারকারী তার সময়, পড়াশোনা, মনোযোগ, দৈনন্দিন লক্ষ্য এবং গুরুত্বপূর্ণ অভ্যাসগুলোকে আরও সুন্দরভাবে পরিচালনা করতে পারেন।
            </p>
            <p>
              বর্তমান সময়ে প্রযুক্তি আমাদের জীবনের অবিচ্ছেদ্য অংশ। কিন্তু প্রযুক্তির অতিরিক্ত ও অনিয়ন্ত্রিত ব্যবহার অনেক সময় আমাদের মনোযোগ, সময়, অধ্যবসায় এবং দৈনন্দিন কাজের ধারাবাহিকতাকে ব্যাহত করে। সেই বাস্তবতা থেকেই ZIHNORA-র মূল ধারণা—প্রযুক্তিকে কেবল বিনোদনের মাধ্যম হিসেবে নয়, বরং নিজের জীবনকে আরও পরিকল্পিত, সুশৃঙ্খল ও অর্থবহ করে তোলার একটি সহায়ক মাধ্যম হিসেবে ব্যবহার করা।
            </p>
            <p>
              ZIHNORA ব্যবহারকারীর দৈনন্দিন জীবনের গুরুত্বপূর্ণ বিষয়গুলোকে একটি সমন্বিত ব্যবস্থার মধ্যে আনার চেষ্টা করে। মনোযোগ ধরে রাখা, পড়াশোনায় অগ্রগতি, সালাতের প্রতি যত্নশীল হওয়া, সময়ের সঠিক ব্যবহার এবং ব্যক্তিগত লক্ষ্য পূরণের মতো বিষয়গুলোকে একসঙ্গে পরিচালনা করার জন্য অ্যাপটির বিভিন্ন বিভাগ পরিকল্পিত হয়েছে।
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-accent)' }}>
              ZIHNORA কেন তৈরি করা হয়েছে?
            </h3>
            <p style={{ color: 'var(--fm-muted)' }}>
              ZIHNORA তৈরির মূল উদ্দেশ্য হলো দৈনন্দিন জীবনে শৃঙ্খলা, মনোযোগ, ধারাবাহিকতা এবং আত্ম-উন্নয়নের জন্য একটি কার্যকর ডিজিটাল সহায়ক ব্যবস্থা তৈরি করা। অনেকেই পড়াশোনা করতে বসে মনোযোগ হারিয়ে ফেলেন, কাজ শুরু করতে দেরি করেন, সময়ের সঠিক হিসাব রাখতে পারেন না, দৈনিক লক্ষ্য পূরণ করতে ব্যর্থ হন অথবা নিজের গুরুত্বপূর্ণ অভ্যাসগুলো নিয়মিত বজায় রাখতে অসুবিধা অনুভব করেন। ZIHNORA সেই সমস্যাগুলোর সমাধানের পথে কিছু কার্যকর সুবিধা একত্রিত করার চেষ্টা করে।
            </p>
          </div>

          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold" style={{ color: 'var(--fm-accent)' }}>
              অ্যাপের প্রধান বিভাগসমূহ
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <h4 className="font-bold text-sm" style={{ color: 'var(--fm-cyan)' }}>১. Focus — মনোযোগ ও অনলাইন ক্লাস</h4>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  নির্ধারিত সময়ের জন্য নিজের পড়াশোনা, অনলাইন লাইভ ক্লাস বা স্টপওয়াচের মাধ্যমে মনোযোগ ও সময়ের নিখুঁত হিসাব রাখার ব্যবস্থা।
                </p>
              </div>

              <div className="p-4 rounded-xl border space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <h4 className="font-bold text-sm" style={{ color: 'var(--fm-cyan)' }}>২. Salah — সালাত ও ইবাদতের যত্ন</h4>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  দৈনন্দিন ব্যস্ততার মাঝেও সালাত, ১১৪ সূরা, সহীহ হাদিস ও গুরুত্বপূর্ণ ইবাদতের প্রতি যত্নশীল থাকার ব্যবস্থা।
                </p>
              </div>

              <div className="p-4 rounded-xl border space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <h4 className="font-bold text-sm" style={{ color: 'var(--fm-cyan)' }}>৩. Study — নিম্ন মাধ্যমিক থেকে এডমিশন</h4>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  নিম্ন মাধ্যমিক, SSC, HSC এবং Admission—চারটি স্তরের পড়াশোনা, ফ্ল্যাশকার্ড ও অনুশীলন সংগঠিত করার পূর্ণাঙ্গ প্ল্যানার।
                </p>
              </div>

              <div className="p-4 rounded-xl border space-y-1.5" style={{ background: 'var(--fm-input)', borderColor: 'var(--fm-line)' }}>
                <h4 className="font-bold text-sm" style={{ color: 'var(--fm-cyan)' }}>৪. ZIHNORA AI — ছবি ও বিস্তারিত ব্যাখ্যা</h4>
                <p className="text-xs" style={{ color: 'var(--fm-muted)' }}>
                  বই বা প্রশ্নের ছবি দেখে ধাপে ধাপে সমাধান, বিস্তারিত অধ্যায় আলোচনা এবং এক ক্লিকে ২০টি MCQ তৈরি।
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--fm-hero-bg)', borderColor: 'var(--fm-line)' }}>
            <h3 className="font-display text-base font-extrabold" style={{ color: 'var(--fm-cyan)' }}>
              নির্মাতা ও উন্নয়ন (Creators &amp; Developers)
            </h3>
            <div className="space-y-1.5 text-xs">
              <p className="font-bold text-sm" style={{ color: 'var(--fm-text)' }}>
                Main Concept Builder &amp; Project Creator: Ertisham Mottaki Mansibe (EM Mansibe)
              </p>
              <p style={{ color: 'var(--fm-muted)' }}>
                ZIHNORA-র মূল ধারণা, এর উদ্দেশ্য, বিভিন্ন বিভাগের পরিকল্পনা, ব্যবহারকারীর অভিজ্ঞতার ধারণা এবং প্রকল্পের সামগ্রিক দিকনির্দেশনা নির্মাতার উদ্যোগে গড়ে উঠেছে।
              </p>
              <p className="pt-2 font-semibold" style={{ color: 'var(--fm-accent)' }}>
                AI-Assisted Development: Google AI Studio
              </p>
              <p style={{ color: 'var(--fm-muted)' }}>
                অ্যাপটির উন্নয়ন, কোডিং, পরিমার্জন এবং বিভিন্ন পর্যায়ে কৃত্রিম বুদ্ধিমত্তার সহায়তা ব্যবহার করা হয়েছে।
              </p>
            </div>
          </div>

          <div className="text-center pt-2 pb-4 border-t space-y-1 text-xs" style={{ borderColor: 'var(--fm-line)', color: 'var(--fm-muted)' }}>
            <p className="font-bold" style={{ color: 'var(--fm-text)' }}>
              ZIHNORA v{ZIHNORA_VERSION} — নিজের সময়কে মূল্য দিন। নিজের লক্ষ্যকে গুরুত্ব দিন। প্রতিদিন উন্নতির পথে এগিয়ে যান।
            </p>
            <p>© 2026 ZIHNORA. সর্বস্বত্ব সংরক্ষিত। | Created by Ertisham Mottaki Mansibe (EM Mansibe)</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
