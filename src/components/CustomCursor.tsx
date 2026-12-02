import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  enabled: boolean;
}

interface Burst {
  id: number;
  x: number;
  y: number;
}

export const CustomCursor: React.FC<CustomCursorProps> = ({ enabled }) => {
  const [visible, setVisible] = useState(false);
  const [hoveringInteractive, setHoveringInteractive] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const targetPos = useRef({ x: -100, y: -100 });
  const ringPos = useRef({ x: -100, y: -100 });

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
    window.addEventListener('resize', checkTouchOrMobile);
    return () => window.removeEventListener('resize', checkTouchOrMobile);
  }, []);

  useEffect(() => {
    if (!enabled || isTouchDevice) {
      document.documentElement.classList.remove('zihnora-custom-cursor');
      return;
    }

    document.documentElement.classList.add('zihnora-custom-cursor');
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetPos.current = { x: e.clientX, y: e.clientY };
      if (!visible) setVisible(true);
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      }
      const el = e.target as HTMLElement | null;
      const interactive = Boolean(
        el?.closest('button, a, input, select, textarea, [role="button"], label')
      );
      setHoveringInteractive(interactive);
    };

    const onDown = (e: MouseEvent) => {
      setPressed(true);
      const id = Date.now() + Math.random();
      setBursts((prev) => [...prev.slice(-4), { id, x: e.clientX, y: e.clientY }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== id));
      }, 480);
    };

    const onUp = () => setPressed(false);
    const onLeave = () => setVisible(false);

    const tick = () => {
      ringPos.current.x += (targetPos.current.x - ringPos.current.x) * 0.2;
      ringPos.current.y += (targetPos.current.y - ringPos.current.y) * 0.2;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPos.current.x}px, ${ringPos.current.y}px, 0) translate(-50%, -50%) scale(${
          pressed ? 0.8 : hoveringInteractive ? 1.45 : 1
        })`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      document.documentElement.classList.remove('zihnora-custom-cursor');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled, isTouchDevice, visible, hoveringInteractive, pressed]);

  if (!enabled || isTouchDevice || !visible) return null;

  return (
    <div className="no-print pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
      {/* Outer lagging orbital reticle */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 w-9 h-9 rounded-full border transition-[border-color,background-color] duration-150"
        style={{
          borderColor: hoveringInteractive ? 'var(--fm-cyan)' : 'var(--fm-accent)',
          background: hoveringInteractive ? 'var(--fm-accent-soft)' : 'transparent',
          boxShadow: hoveringInteractive
            ? '0 0 22px var(--fm-accent-soft)'
            : '0 0 10px var(--fm-accent-soft)',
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

      {/* Crisp center precision dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-2 h-2 rounded-full"
        style={{
          background: pressed ? 'var(--fm-gold)' : 'var(--fm-cyan)',
          boxShadow: '0 0 12px var(--fm-cyan)',
        }}
      />

      {/* Click ripple shockwaves */}
      {bursts.map((b) => (
        <span
          key={b.id}
          className="fixed rounded-full border pointer-events-none animate-ping"
          style={{
            left: b.x - 16,
            top: b.y - 16,
            width: 32,
            height: 32,
            borderColor: 'var(--fm-cyan)',
            animationDuration: '450ms',
          }}
        />
      ))}
    </div>
  );
};
