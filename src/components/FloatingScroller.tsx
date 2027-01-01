import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import type { Language } from '../types';

interface FloatingScrollerProps {
  language: Language;
}

export const FloatingScroller: React.FC<FloatingScrollerProps> = ({ language }) => {
  const [visible, setVisible] = useState(false);
  const isBn = language === 'bn';

  useEffect(() => {
    const getMainEl = () => document.getElementById('zihnora-main-scroll');
    const handleScroll = () => {
      const mainEl = getMainEl();
      const top = Math.max(window.scrollY || 0, mainEl ? mainEl.scrollTop : 0);
      setVisible(top > 220);
    };
    const mainEl = getMainEl();
    window.addEventListener('scroll', handleScroll, { passive: true });
    mainEl?.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      mainEl?.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    const mainEl = document.getElementById('zihnora-main-scroll');
    if (mainEl && mainEl.scrollTop > 0) {
      mainEl.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!visible) return null;

  return (
    <div className="no-print fixed bottom-24 md:bottom-6 right-4 md:right-6 z-[55] flex flex-col gap-2">
      <button
        type="button"
        onClick={scrollToTop}
        className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-xl cursor-pointer transition-all hover:scale-105 active:scale-95"
        style={{
          background: 'linear-gradient(135deg, var(--fm-accent), var(--fm-accent-strong))',
          color: 'var(--fm-accent-text)',
          border: '1px solid rgba(255,255,255,0.2)',
          boxShadow: '0 8px 24px rgba(131, 169, 255, 0.35)',
        }}
        title={isBn ? 'উপরে ফিরে যান (Scroll to Top)' : 'Scroll to top'}
        aria-label="Scroll to top"
      >
        <ArrowUp className="w-5 h-5" />
      </button>
    </div>
  );
};
