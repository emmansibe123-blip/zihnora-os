import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimationIntensity, BackgroundEffectType, ThemeId } from '../types';
import { resolveThemeDefinition } from '../data/themes';

export interface BackgroundEffectOptionMeta {
  id: BackgroundEffectType;
  labelEn: string;
  labelBn: string;
  descEn: string;
  descBn: string;
}

export const BACKGROUND_EFFECT_OPTIONS: BackgroundEffectOptionMeta[] = [
  {
    id: 'auto',
    labelEn: 'Auto (Match Theme)',
    labelBn: 'অটো (থিম অনুযায়ী)',
    descEn: 'Automatically matches your active theme atmosphere',
    descBn: 'সক্রিয় থিম অনুযায়ী স্বয়ংক্রিয়ভাবে মানানসই ইফেক্ট',
  },
  {
    id: 'none',
    labelEn: 'Static (Off)',
    labelBn: 'স্থির (বন্ধ)',
    descEn: 'No animated background effects',
    descBn: 'কোনো ব্যাকগ্রাউন্ড অ্যানিমেশন ছাড়া পরিষ্কার ক্যানভাস',
  },
  {
    id: 'snowfall',
    labelEn: 'Natural Snowfall',
    labelBn: 'প্রাকৃতিক তুষারপাত',
    descEn: 'Soft drifting winter snowflakes',
    descBn: 'শীতের হালকা ভেসে থাকা প্রাকৃতিক তুষারকণা',
  },
  {
    id: 'aurora',
    labelEn: 'Aurora Motion',
    labelBn: 'অরোরা মোশন',
    descEn: 'Smooth northern lights ribbons',
    descBn: 'মসৃণ নর্দান লাইটস রঙের তরঙ্গ',
  },
  {
    id: 'cosmic',
    labelEn: 'Cosmic Particles',
    labelBn: 'কসমিক পার্টিকেল',
    descEn: 'Calm drifting deep-space starlight',
    descBn: 'মহাকাশের শান্ত ভেসে থাকা আলোককণা',
  },
  {
    id: 'neural',
    labelEn: 'Neural Network',
    labelBn: 'নিউরাল নেটওয়ার্ক',
    descEn: 'Subtle connected synapse nodes',
    descBn: 'সংযুক্ত সিন্যাপ্স নোড ও হালকা নেটওয়ার্ক রেখা',
  },
  {
    id: 'geometric',
    labelEn: 'Geometric Flow',
    labelBn: 'জ্যামিতিক প্রবাহ',
    descEn: 'Minimal floating abstract geometry',
    descBn: 'সূক্ষ্ম ঘূর্ণায়মান জ্যামিতিক আকারের প্রবাহ',
  },
  {
    id: 'rain',
    labelEn: 'Gentle Rain',
    labelBn: 'মৃদু বৃষ্টি',
    descEn: 'Calm diagonal rainfall streaks',
    descBn: 'শান্ত বৃষ্টির ফোঁটার ছন্দময় ধারা',
  },
  {
    id: 'fireflies',
    labelEn: 'Floating Fireflies',
    labelBn: 'জোনাকি আলো',
    descEn: 'Warm drifting forest firefly glows',
    descBn: 'অরণ্যের মৃদু জ্বলজ্বলে জোনাকির আলো',
  },
  {
    id: 'shooting-stars',
    labelEn: 'Shooting Stars',
    labelBn: 'উল্কা ও তারা',
    descEn: 'Starfield with periodic shooting stars',
    descBn: 'রাতের তারাভরা আকাশ ও ধীরগতির উল্কাপাত',
  },
  {
    id: 'cursor-glow',
    labelEn: 'Cursor Light Dust',
    labelBn: 'কার্সার লাইট কণা',
    descEn: 'Subtle light motes reacting to pointer motion',
    descBn: 'মাউস নাড়াচাড়ায় সাড়া দেওয়া মৃদু আলোর কণা',
  },
];

interface BackgroundEffectsProps {
  themeId: ThemeId;
  enabled: boolean;
  effect: BackgroundEffectType;
  intensity: AnimationIntensity;
  density: number; // 20 - 100
  speed: number; // 0.4 - 2.0
  reducedMotion: boolean;
  customAccentHex?: string | null;
}

function hexToRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return fallback;
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export const BackgroundEffects: React.FC<BackgroundEffectsProps> = ({
  themeId,
  enabled,
  effect,
  intensity,
  density,
  speed,
  reducedMotion,
  customAccentHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystemReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const theme = useMemo(() => resolveThemeDefinition(themeId), [themeId]);
  const resolvedEffect: Exclude<BackgroundEffectType, 'auto'> =
    effect === 'auto' ? theme.defaultEffect : effect;

  const shouldRender =
    enabled && !reducedMotion && !systemReducedMotion && resolvedEffect !== 'none';

  const intensityMultiplier = intensity === 'low' ? 0.55 : intensity === 'high' ? 1.45 : 1.0;
  const clampedDensity = Math.max(20, Math.min(100, density || 60));
  const clampedSpeed = Math.max(0.4, Math.min(2.0, speed || 1.0));

  const accentRgb = useMemo(
    () => hexToRgb(customAccentHex || theme.vars['--fm-accent'], [101, 214, 196]),
    [customAccentHex, theme.vars]
  );
  const secondaryRgb = useMemo(
    () => hexToRgb(theme.vars['--fm-cyan'], [142, 169, 255]),
    [theme.vars]
  );

  // Canvas 2D lightweight animation loop
  useEffect(() => {
    if (!shouldRender || resolvedEffect === 'aurora') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let isMobile = width < 768;
    let paused = document.hidden;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const scaleFactor = (clampedDensity / 60) * intensityMultiplier * (isMobile ? 0.48 : 1.0);
    const baseAlpha = theme.isLight ? 0.42 : 0.72;

    // Particle pool
    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      alpha: number;
      phase: number;
      rot: number;
      vrot: number;
      shape: number;
      len: number;
    }

    const countMap: Record<Exclude<BackgroundEffectType, 'auto' | 'none' | 'aurora'>, number> = {
      snowfall: 58,
      cosmic: 52,
      neural: 34,
      geometric: 22,
      rain: 68,
      fireflies: 28,
      'shooting-stars': 48,
      'cursor-glow': 26,
    };

    const targetCount = Math.max(
      10,
      Math.min(110, Math.round(countMap[resolvedEffect] * scaleFactor))
    );

    const particles: Particle[] = Array.from({ length: targetCount }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy:
        resolvedEffect === 'snowfall'
          ? 0.45 + Math.random() * 0.9
          : resolvedEffect === 'rain'
            ? 5.5 + Math.random() * 4.5
            : (Math.random() - 0.5) * 0.4,
      r:
        resolvedEffect === 'snowfall'
          ? 1.2 + Math.random() * 2.4
          : resolvedEffect === 'geometric'
            ? 7 + Math.random() * 11
            : 1.1 + Math.random() * 2.0,
      alpha: 0.22 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.012,
      shape: idx % 3,
      len: 10 + Math.random() * 14,
    }));

    // Cursor trail particles (used in cursor-glow)
    const cursorMotes: Particle[] = [];
    let lastMouseEmit = 0;

    interface Meteor {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
    }
    const meteors: Meteor[] = [];
    let nextMeteorAt = performance.now() + 1800;

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
      if (resolvedEffect === 'cursor-glow' && !isMobile) {
        const nowTs = performance.now();
        if (nowTs - lastMouseEmit > 34 && cursorMotes.length < 36) {
          lastMouseEmit = nowTs;
          cursorMotes.push({
            x: e.clientX + (Math.random() - 0.5) * 14,
            y: e.clientY + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 0.7,
            vy: -0.35 - Math.random() * 0.5,
            r: 1.8 + Math.random() * 2.6,
            alpha: 0.65,
            phase: Math.random() * Math.PI * 2,
            rot: 0,
            vrot: 0,
            shape: 0,
            len: 0,
          });
        }
      }
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = 0;
      if (paused) return;
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      const step = dt * 60 * clampedSpeed;

      ctx.clearRect(0, 0, width, height);

      const [ar, ag, ab] = accentRgb;
      const [sr, sg, sb] = secondaryRgb;

      if (resolvedEffect === 'snowfall') {
        const snowRgb = theme.isLight ? '100, 116, 139' : '226, 240, 255';
        for (const p of particles) {
          p.phase += 0.018 * step;
          p.x += Math.sin(p.phase) * 0.42 * step;
          p.y += p.vy * step;
          if (p.y > height + 8) {
            p.y = -8;
            p.x = Math.random() * width;
          }
          if (p.x > width + 8) p.x = -8;
          if (p.x < -8) p.x = width + 8;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${snowRgb}, ${(p.alpha * baseAlpha * 0.72).toFixed(3)})`;
          ctx.fill();
        }
      } else if (resolvedEffect === 'rain') {
        const rainRgb = theme.isLight ? `${sr}, ${sg}, ${sb}` : '148, 197, 255';
        ctx.lineWidth = 1;
        for (const p of particles) {
          p.x -= 1.3 * step;
          p.y += p.vy * step;
          if (p.y > height + 20) {
            p.y = -20;
            p.x = Math.random() * (width + 120);
          }
          if (p.x < -20) p.x = width + 20;

          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 2.6, p.y + p.len);
          ctx.strokeStyle = `rgba(${rainRgb}, ${(p.alpha * baseAlpha * 0.42).toFixed(3)})`;
          ctx.stroke();
        }
      } else if (resolvedEffect === 'cosmic' || resolvedEffect === 'shooting-stars') {
        for (const p of particles) {
          p.phase += 0.025 * step;
          p.x += p.vx * 0.35 * step;
          p.y += p.vy * 0.35 * step;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;

          const twinkle = 0.55 + 0.45 * Math.sin(p.phase);
          const colorStr = p.shape === 0 ? `${ar}, ${ag}, ${ab}` : `${sr}, ${sg}, ${sb}`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${colorStr}, ${(p.alpha * twinkle * baseAlpha * 0.78).toFixed(3)})`;
          ctx.fill();
        }

        if (resolvedEffect === 'shooting-stars') {
          if (now > nextMeteorAt && meteors.length < 3) {
            nextMeteorAt = now + (2200 + Math.random() * 2800) / clampedSpeed;
            meteors.push({
              x: Math.random() * width * 0.8 + width * 0.1,
              y: Math.random() * height * 0.35,
              vx: 6.5 + Math.random() * 3.5,
              vy: 3.0 + Math.random() * 2.2,
              life: 0,
              maxLife: 38 + Math.random() * 18,
            });
          }
          for (let i = meteors.length - 1; i >= 0; i--) {
            const m = meteors[i];
            m.x += m.vx * step;
            m.y += m.vy * step;
            m.life += step;
            const progress = m.life / m.maxLife;
            if (progress >= 1) {
              meteors.splice(i, 1);
              continue;
            }
            const alpha = Math.sin(progress * Math.PI) * baseAlpha * 0.9;
            const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 11, m.y - m.vy * 11);
            grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${alpha.toFixed(3)})`);
            grad.addColorStop(1, `rgba(${sr}, ${sg}, ${sb}, 0)`);
            ctx.beginPath();
            ctx.moveTo(m.x, m.y);
            ctx.lineTo(m.x - m.vx * 11, m.y - m.vy * 11);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }
      } else if (resolvedEffect === 'neural') {
        const linkDist = isMobile ? 95 : 135;
        for (const p of particles) {
          p.x += p.vx * 0.8 * step;
          p.y += p.vy * 0.8 * step;
          if (p.x < 0 || p.x > width) p.vx *= -1;
          if (p.y < 0 || p.y > height) p.vy *= -1;
        }
        for (let i = 0; i < particles.length; i++) {
          const a = particles[i];
          for (let j = i + 1; j < particles.length; j++) {
            const b = particles[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < linkDist * linkDist) {
              const dist = Math.sqrt(d2);
              const lineAlpha = (1 - dist / linkDist) * 0.24 * intensityMultiplier * (theme.isLight ? 0.7 : 1);
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${lineAlpha.toFixed(3)})`;
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
          ctx.beginPath();
          ctx.arc(a.x, a.y, a.r * 0.9, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${(a.alpha * baseAlpha * 0.7).toFixed(3)})`;
          ctx.fill();
        }
      } else if (resolvedEffect === 'geometric') {
        for (const p of particles) {
          p.x += p.vx * 0.55 * step;
          p.y += p.vy * 0.55 * step;
          p.rot += p.vrot * step;
          if (p.x < -30) p.x = width + 30;
          if (p.x > width + 30) p.x = -30;
          if (p.y < -30) p.y = height + 30;
          if (p.y > height + 30) p.y = -30;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.strokeStyle = `rgba(${p.shape === 0 ? `${ar}, ${ag}, ${ab}` : `${sr}, ${sg}, ${sb}`}, ${(
            p.alpha *
            baseAlpha *
            0.34
          ).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          const sides = p.shape === 0 ? 3 : p.shape === 1 ? 4 : 6;
          for (let s = 0; s < sides; s++) {
            const ang = (s / sides) * Math.PI * 2;
            const px = Math.cos(ang) * p.r;
            const py = Math.sin(ang) * p.r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      } else if (resolvedEffect === 'fireflies') {
        for (const p of particles) {
          p.phase += 0.03 * step;
          p.x += (p.vx + Math.sin(p.phase * 0.7) * 0.25) * step;
          p.y += (p.vy + Math.cos(p.phase * 0.6) * 0.22) * step;
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
          if (p.y < -20) p.y = height + 20;
          if (p.y > height + 20) p.y = -20;

          const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p.phase));
          const rad = p.r * 3.4;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
          const col = p.shape === 0 ? `${ar}, ${ag}, ${ab}` : '232, 201, 138';
          grad.addColorStop(0, `rgba(${col}, ${(glow * baseAlpha * 0.8).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${col}, 0)`);
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        }
      } else if (resolvedEffect === 'cursor-glow') {
        for (const p of particles) {
          p.phase += 0.02 * step;
          p.x += p.vx * 0.32 * step;
          p.y += p.vy * 0.32 * step;
          if (pointerRef.current.active && !isMobile) {
            const dx = pointerRef.current.x - p.x;
            const dy = pointerRef.current.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 10 && dist < 210) {
              p.x += (dx / dist) * 0.28 * step;
              p.y += (dy / dist) * 0.28 * step;
            }
          }
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${(p.alpha * baseAlpha * 0.5).toFixed(3)})`;
          ctx.fill();
        }

        for (let i = cursorMotes.length - 1; i >= 0; i--) {
          const m = cursorMotes[i];
          m.x += m.vx * step;
          m.y += m.vy * step;
          m.alpha -= 0.015 * step;
          if (m.alpha <= 0) {
            cursorMotes.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${(m.alpha * 0.55).toFixed(3)})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    shouldRender,
    resolvedEffect,
    intensityMultiplier,
    clampedDensity,
    clampedSpeed,
    accentRgb,
    secondaryRgb,
    theme.isLight,
  ]);

  if (!shouldRender) return null;

  // Lightweight GPU-composited Aurora ribbon layer
  if (resolvedEffect === 'aurora') {
    const opacityScale = intensity === 'low' ? 0.45 : intensity === 'high' ? 0.95 : 0.72;
    const dur1 = `${Math.round(22 / clampedSpeed)}s`;
    const dur2 = `${Math.round(28 / clampedSpeed)}s`;
    return (
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none overflow-hidden z-0"
        style={{ opacity: opacityScale }}
      >
        <div
          className="fm-aurora-ribbon fm-aurora-ribbon-1"
          style={{
            animationDuration: dur1,
            background: `radial-gradient(60% 45% at 50% 40%, rgba(${accentRgb.join(',')}, 0.28), transparent 72%)`,
          }}
        />
        <div
          className="fm-aurora-ribbon fm-aurora-ribbon-2"
          style={{
            animationDuration: dur2,
            background: `radial-gradient(55% 42% at 50% 55%, rgba(${secondaryRgb.join(',')}, 0.24), transparent 74%)`,
          }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
};
