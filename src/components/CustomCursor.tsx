import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  enabled: boolean;
}

export const CustomCursor: React.FC<CustomCursorProps> = ({ enabled }) => {
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return true;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth < 768
    );
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const burstRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const checkTouchOrMobile = () => {
      if (typeof window === 'undefined') return;
      const isTouchOrSmall =
        window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0 ||
        window.innerWidth < 768;
      setIsTouchDevice(isTouchOrSmall);
    };
    checkTouchOrMobile();
    window.addEventListener('resize', checkTouchOrMobile, { passive: true });
    return () => window.removeEventListener('resize', checkTouchOrMobile);
  }, []);

  useEffect(() => {
    if (!enabled || isTouchDevice) {
      document.documentElement.classList.remove('zihnora-custom-cursor');
      return;
    }

    document.documentElement.classList.add('zihnora-custom-cursor');

    let rafId = 0;
    let visible = false;
    let hovering = false;
    let pressed = false;
    let targetX = -120;
    let targetY = -120;
    let ringX = -120;
    let ringY = -120;
    let lastCheckedTarget: EventTarget | null = null;
    let burstTimer = 0;

    const applyRingVisuals = () => {
      const ring = ringRef.current;
      const dot = dotRef.current;
      if (ring) {
        const scale = pressed ? 0.82 : hovering ? 1.38 : 1;
        ring.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale})`;
        ring.style.borderColor = hovering ? 'var(--fm-cyan)' : 'var(--fm-accent)';
        ring.style.background = hovering ? 'var(--fm-accent-soft)' : 'transparent';
      }
      if (dot) {
        dot.style.background = pressed ? 'var(--fm-gold)' : 'var(--fm-cyan)';
      }
    };

    const tick = () => {
      rafId = 0;
      const dx = targetX - ringX;
      const dy = targetY - ringY;

      if (Math.abs(dx) < 0.18 && Math.abs(dy) < 0.18) {
        ringX = targetX;
        ringY = targetY;
        applyRingVisuals();
        return; // Sleep RAF until next pointer movement
      }

      ringX += dx * 0.28;
      ringY += dy * 0.28;
      applyRingVisuals();
      rafId = window.requestAnimationFrame(tick);
    };

    const wakeRaf = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) {
        visible = true;
        ringX = targetX;
        ringY = targetY;
        if (containerRef.current) containerRef.current.style.opacity = '1';
      }

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      }

      if (e.target !== lastCheckedTarget) {
        lastCheckedTarget = e.target;
        const el = e.target as HTMLElement | null;
        const nextHover = Boolean(
          el?.closest?.('button, a, input, select, textarea, [role="button"], label')
        );
        if (nextHover !== hovering) {
          hovering = nextHover;
        }
      }

      wakeRaf();
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      pressed = true;
      wakeRaf();

      const burst = burstRef.current;
      if (burst) {
        burst.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1)`;
        burst.style.opacity = '0.85';
        window.clearTimeout(burstTimer);
        burstTimer = window.setTimeout(() => {
          if (burstRef.current) {
            burstRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1.9)`;
            burstRef.current.style.opacity = '0';
          }
        }, 16);
      }
    };

    const onUp = () => {
      pressed = false;
      wakeRaf();
    };

    const onLeave = () => {
      visible = false;
      lastCheckedTarget = null;
      if (containerRef.current) containerRef.current.style.opacity = '0';
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(burstTimer);
      document.documentElement.classList.remove('zihnora-custom-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled, isTouchDevice]);

  if (!enabled || isTouchDevice) return null;

  return (
    <div
      ref={containerRef}
      style={{ opacity: 0 }}
      className="no-print pointer-events-none fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-150"
    >
      <div
        ref={ringRef}
        className="fixed top-0 left-0 w-9 h-9 rounded-full border will-change-transform"
        style={{
          borderColor: 'var(--fm-accent)',
          background: 'transparent',
          transform: 'translate3d(-120px, -120px, 0) translate(-50%, -50%)',
        }}
      >
        <span
          className="absolute -top-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
          style={{ background: 'var(--fm-gold)' }}
        />
        <span
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full"
          style={{ background: 'var(--fm-cyan)' }}
        />
      </div>

      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-2 h-2 rounded-full will-change-transform"
        style={{
          background: 'var(--fm-cyan)',
          transform: 'translate3d(-120px, -120px, 0) translate(-50%, -50%)',
        }}
      />

      <span
        ref={burstRef}
        className="fixed top-0 left-0 w-8 h-8 rounded-full border pointer-events-none will-change-transform transition-[transform,opacity] duration-300"
        style={{
          opacity: 0,
          borderColor: 'var(--fm-cyan)',
          transform: 'translate3d(-120px, -120px, 0) translate(-50%, -50%) scale(0.6)',
        }}
      />
    </div>
  );
};
