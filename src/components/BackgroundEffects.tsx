import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimationIntensity, BackgroundEffectType, ThemeId } from '../types';
import { resolveThemeDefinition } from '../data/themes';

export const SNOW_ACCUM_STORAGE_KEY = 'zihnora_snow_accum_v1';
export const CLEAR_SNOW_EVENT = 'zihnora:clear-snow';
export const SNOW_UPDATED_EVENT = 'zihnora:snow-updated';

const SNOW_BINS = 128;

export function clearPersistedSnow(): void {
  try {
    localStorage.removeItem(SNOW_ACCUM_STORAGE_KEY);
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLEAR_SNOW_EVENT));
    window.dispatchEvent(new CustomEvent(SNOW_UPDATED_EVENT, { detail: { percent: 0 } }));
  }
}

export function readPersistedSnowPercent(): number {
  try {
    const raw = localStorage.getItem(SNOW_ACCUM_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return 0;
    let sum = 0;
    let count = 0;
    for (const v of parsed) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) {
        sum += Math.min(1, n);
        count++;
      }
    }
    return count > 0 ? Math.min(100, Math.round((sum / count) * 100)) : 0;
  } catch {
    return 0;
  }
}

function loadSnowBins(): Float32Array {
  const bins = new Float32Array(SNOW_BINS);
  try {
    const raw = localStorage.getItem(SNOW_ACCUM_STORAGE_KEY);
    if (!raw) return bins;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return bins;
    for (let i = 0; i < SNOW_BINS; i++) {
      const srcIdx = Math.min(
        parsed.length - 1,
        Math.floor((i / SNOW_BINS) * parsed.length)
      );
      const val = Number(parsed[srcIdx]);
      bins[i] = Number.isFinite(val) ? Math.max(0, Math.min(1, val)) : 0;
    }
  } catch {}
  return bins;
}

function saveSnowBins(bins: Float32Array): number {
  let sum = 0;
  const serialized: number[] = new Array(SNOW_BINS);
  for (let i = 0; i < SNOW_BINS; i++) {
    const v = Math.max(0, Math.min(1, bins[i]));
    sum += v;
    serialized[i] = Math.round(v * 1000) / 1000;
  }
  const percent = Math.min(100, Math.round((sum / SNOW_BINS) * 100));
  try {
    if (percent === 0) {
      localStorage.removeItem(SNOW_ACCUM_STORAGE_KEY);
    } else {
      localStorage.setItem(SNOW_ACCUM_STORAGE_KEY, JSON.stringify(serialized));
    }
  } catch {}
  return percent;
}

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
    descEn: 'Soft drifting snow with real bottom accumulation',
    descBn: 'প্রাকৃতিক তুষারপাত ও নিচে জমে থাকা বাস্তব বরফের স্তর',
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

function hexToRgb(
  hex: string | undefined,
  fallback: [number, number, number]
): [number, number, number] {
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
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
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

  const intensityMultiplier =
    intensity === 'low' ? 0.55 : intensity === 'high' ? 1.45 : 1.0;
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

  // Canvas 2D lightweight animation loop (with real particle-based snow accumulation)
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

    const scaleFactor =
      (clampedDensity / 60) * intensityMultiplier * (isMobile ? 0.52 : 1.0);
    const baseAlpha = theme.isLight ? 0.52 : 0.78;

    // Snow accumulation heightmap & resting crest sparkles
    const snowBins = resolvedEffect === 'snowfall' ? loadSnowBins() : new Float32Array(SNOW_BINS);
    interface SnowGlint {
      binRatio: number; // 0..1 across width
      depthRatio: number; // 0..1 within snowbank height
      r: number;
      phase: number;
      alpha: number;
    }
    const snowGlints: SnowGlint[] = [];
    const maxGlints = isMobile ? 28 : 54;
    let lastSnowSaveAt = performance.now();
    let relaxCounter = 0;
    let dirtySnow = false;

    const getMaxDriftPx = () => Math.min(height * 0.14, isMobile ? 44 : 78);

    const getDriftHeightAtX = (x: number): number => {
      const fIdx = Math.max(0, Math.min(SNOW_BINS - 1, (x / Math.max(1, width)) * (SNOW_BINS - 1)));
      const i0 = Math.floor(fIdx);
      const i1 = Math.min(SNOW_BINS - 1, i0 + 1);
      const frac = fIdx - i0;
      const norm = snowBins[i0] * (1 - frac) + snowBins[i1] * frac;
      return norm * getMaxDriftPx();
    };

    const relaxSnowSlopes = () => {
      const maxSlope = 0.032; // organic angle of repose
      // Forward pass
      for (let i = 0; i < SNOW_BINS - 1; i++) {
        const diff = snowBins[i] - snowBins[i + 1];
        if (diff > maxSlope) {
          const transfer = (diff - maxSlope) * 0.34;
          snowBins[i] -= transfer;
          snowBins[i + 1] += transfer;
        } else if (diff < -maxSlope) {
          const transfer = (-diff - maxSlope) * 0.34;
          snowBins[i] += transfer;
          snowBins[i + 1] -= transfer;
        }
      }
      // Subtle smoothing pass to avoid jagged spikes while keeping rolling drifts
      for (let i = 1; i < SNOW_BINS - 1; i++) {
        const avg = (snowBins[i - 1] + snowBins[i] * 2 + snowBins[i + 1]) * 0.25;
        snowBins[i] = snowBins[i] * 0.92 + avg * 0.08;
      }
    };

    const depositSnowAt = (x: number, radius: number, alpha: number) => {
      const center = Math.max(0, Math.min(SNOW_BINS - 1, Math.round((x / Math.max(1, width)) * (SNOW_BINS - 1))));
      // Organic drift kernel: wider radius creates natural mounds
      const spread = 3;
      const baseAmount =
        (0.011 + (radius / 4.2) * 0.018) *
        (0.75 + alpha * 0.45) *
        (0.9 + Math.random() * 0.32) *
        (intensity === 'low' ? 0.72 : intensity === 'high' ? 1.28 : 1.0);

      for (let offset = -spread; offset <= spread; offset++) {
        const idx = center + offset;
        if (idx < 0 || idx >= SNOW_BINS) continue;
        // Soft natural mound profile
        const w = Math.exp(-(offset * offset) / 4.4);
        const microBump = 0.85 + Math.random() * 0.3;
        snowBins[idx] = Math.min(1, snowBins[idx] + baseAmount * w * microBump);
      }
      dirtySnow = true;

      // Occasional surface ice glint / resting flake sparkle (strictly capped)
      if (snowGlints.length < maxGlints && Math.random() < 0.24) {
        snowGlints.push({
          binRatio: Math.max(0.01, Math.min(0.99, x / Math.max(1, width))),
          depthRatio: 0.06 + Math.random() * 0.42,
          r: 0.9 + Math.random() * 1.4,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.55,
        });
      }
    };

    const flushSnowPersistence = () => {
      if (resolvedEffect !== 'snowfall') return;
      const percent = saveSnowBins(snowBins);
      dirtySnow = false;
      window.dispatchEvent(new CustomEvent(SNOW_UPDATED_EVENT, { detail: { percent } }));
    };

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
      snowfall: 68,
      cosmic: 52,
      neural: 34,
      geometric: 22,
      rain: 68,
      fireflies: 28,
      'shooting-stars': 48,
      'cursor-glow': 26,
    };

    const targetCount = Math.max(
      12,
      Math.min(120, Math.round(countMap[resolvedEffect] * scaleFactor))
    );

    const spawnSnowflake = (initialY?: number): Particle => {
      const sizeTier = Math.random();
      // Varied depth layers: small distant flakes fall slower, larger near flakes faster
      const r =
        sizeTier < 0.45
          ? 1.1 + Math.random() * 1.0
          : sizeTier < 0.85
            ? 2.0 + Math.random() * 1.15
            : 3.1 + Math.random() * 1.25;
      const vy = 0.45 + (r / 4.35) * 1.15 + Math.random() * 0.35;
      const alpha =
        sizeTier < 0.45
          ? 0.28 + Math.random() * 0.28
          : sizeTier < 0.85
            ? 0.5 + Math.random() * 0.32
            : 0.72 + Math.random() * 0.24;
      return {
        x: Math.random() * width,
        y: initialY !== undefined ? initialY : -10 - Math.random() * 40,
        vx: (Math.random() - 0.5) * 0.38,
        vy,
        r,
        alpha,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.02,
        shape: Math.random() < 0.22 ? 1 : 0, // occasional crisp crystal glint
        len: 0.3 + Math.random() * 0.55, // sway amplitude
      };
    };

    const particles: Particle[] = Array.from({ length: targetCount }, (_, idx) => {
      if (resolvedEffect === 'snowfall') {
        return spawnSnowflake(Math.random() * height);
      }
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy:
          resolvedEffect === 'rain'
            ? 5.5 + Math.random() * 4.5
            : (Math.random() - 0.5) * 0.4,
        r:
          resolvedEffect === 'geometric'
            ? 7 + Math.random() * 11
            : 1.1 + Math.random() * 2.0,
        alpha: 0.22 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.012,
        shape: idx % 3,
        len: 10 + Math.random() * 14,
      };
    });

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

    const onClearSnow = () => {
      snowBins.fill(0);
      snowGlints.length = 0;
      dirtySnow = false;
      try {
        localStorage.removeItem(SNOW_ACCUM_STORAGE_KEY);
      } catch {}
      window.dispatchEvent(new CustomEvent(SNOW_UPDATED_EVENT, { detail: { percent: 0 } }));
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (paused && dirtySnow) {
        flushSnowPersistence();
      }
      if (!paused && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    const onBeforeUnload = () => {
      if (dirtySnow) flushSnowPersistence();
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener(CLEAR_SNOW_EVENT, onClearSnow);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibility);

    let lastTime = performance.now();

    const drawSnowbank = (now: number) => {
      const maxDriftPx = getMaxDriftPx();
      let maxBin = 0;
      for (let i = 0; i < SNOW_BINS; i++) {
        if (snowBins[i] > maxBin) maxBin = snowBins[i];
      }
      if (maxBin <= 0.002) return;

      const stepX = width / (SNOW_BINS - 1);

      const buildDriftPath = (offsetY = 0) => {
        ctx.beginPath();
        ctx.moveTo(0, height + 2);
        const firstY = height - snowBins[0] * maxDriftPx + offsetY;
        ctx.lineTo(0, firstY);
        for (let i = 0; i < SNOW_BINS - 1; i++) {
          const x0 = i * stepX;
          const y0 = height - snowBins[i] * maxDriftPx + offsetY;
          const x1 = (i + 1) * stepX;
          const y1 = height - snowBins[i + 1] * maxDriftPx + offsetY;
          const mx = (x0 + x1) * 0.5;
          const my = (y0 + y1) * 0.5;
          ctx.quadraticCurveTo(x0, y0, mx, my);
        }
        ctx.lineTo(width, height - snowBins[SNOW_BINS - 1] * maxDriftPx + offsetY);
        ctx.lineTo(width, height + 2);
        ctx.closePath();
      };

      // Back secondary shadow mound for subtle depth
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height + 2);
      for (let i = 0; i < SNOW_BINS - 1; i++) {
        const x0 = i * stepX;
        const shiftIdx = (i + 7) % SNOW_BINS;
        const y0 = height - snowBins[shiftIdx] * maxDriftPx * 0.86 - 3;
        const x1 = (i + 1) * stepX;
        const shiftNext = (i + 8) % SNOW_BINS;
        const y1 = height - snowBins[shiftNext] * maxDriftPx * 0.86 - 3;
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
      }
      ctx.lineTo(width, height + 2);
      ctx.closePath();
      ctx.fillStyle = theme.isLight
        ? 'rgba(148, 174, 204, 0.28)'
        : 'rgba(165, 198, 232, 0.24)';
      ctx.fill();

      // Main accumulated snowbank gradient fill
      const peakY = height - maxBin * maxDriftPx;
      const bankGrad = ctx.createLinearGradient(0, peakY - 4, 0, height);
      if (theme.isLight) {
        bankGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        bankGrad.addColorStop(0.45, 'rgba(220, 233, 247, 0.90)');
        bankGrad.addColorStop(1, 'rgba(156, 180, 208, 0.78)');
      } else {
        bankGrad.addColorStop(0, 'rgba(246, 250, 255, 0.94)');
        bankGrad.addColorStop(0.42, 'rgba(208, 226, 246, 0.84)');
        bankGrad.addColorStop(1, 'rgba(142, 174, 210, 0.68)');
      }
      buildDriftPath(0);
      ctx.fillStyle = bankGrad;
      ctx.fill();

      // Crisp frosty crest highlight stroke (helps definition on both light & dark themes)
      ctx.beginPath();
      ctx.moveTo(0, height - snowBins[0] * maxDriftPx);
      for (let i = 0; i < SNOW_BINS - 1; i++) {
        const x0 = i * stepX;
        const y0 = height - snowBins[i] * maxDriftPx;
        const x1 = (i + 1) * stepX;
        const y1 = height - snowBins[i + 1] * maxDriftPx;
        ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
      }
      ctx.strokeStyle = theme.isLight
        ? 'rgba(100, 128, 162, 0.42)'
        : 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1.35;
      ctx.stroke();

      // Subtle resting ice-crystal sparkles embedded inside the drift
      for (const g of snowGlints) {
        const gx = g.binRatio * width;
        const driftH = getDriftHeightAtX(gx);
        if (driftH < 4) continue;
        const gy = height - driftH * (1 - g.depthRatio * 0.68);
        const twinkle = 0.45 + 0.55 * Math.sin(now * 0.0022 + g.phase);
        ctx.beginPath();
        ctx.arc(gx, gy, g.r, 0, Math.PI * 2);
        ctx.fillStyle = theme.isLight
          ? `rgba(255, 255, 255, ${(g.alpha * twinkle * 0.9).toFixed(3)})`
          : `rgba(255, 255, 255, ${(g.alpha * twinkle * 0.85).toFixed(3)})`;
        ctx.fill();
      }
      ctx.restore();
    };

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
        const snowRgb = theme.isLight ? '100, 126, 158' : '236, 245, 255';

        // Gently draw accumulated drift first
        drawSnowbank(now);

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.phase += (0.015 + p.r * 0.003) * step;
          p.x += (Math.sin(p.phase) * p.len + p.vx * 0.4) * step;
          p.y += p.vy * step;

          if (p.x > width + 10) p.x = -10;
          if (p.x < -10) p.x = width + 10;

          // Check collision with actual accumulated snow surface
          const surfaceY = height - getDriftHeightAtX(p.x) - p.r * 0.35;
          if (p.y >= surfaceY) {
            depositSnowAt(p.x, p.r, p.alpha);
            particles[i] = spawnSnowflake();
            continue;
          }

          // Soft halo for larger near-camera flakes
          if (p.r >= 2.7) {
            const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.2);
            halo.addColorStop(
              0,
              `rgba(${snowRgb}, ${(p.alpha * baseAlpha * 0.85).toFixed(3)})`
            );
            halo.addColorStop(1, `rgba(${snowRgb}, 0)`);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
            ctx.fillStyle = halo;
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${snowRgb}, ${(p.alpha * baseAlpha * 0.85).toFixed(3)})`;
            ctx.fill();
          }
        }

        // Periodic avalanche relaxation keeps mounds smooth & organic
        relaxCounter++;
        if (relaxCounter >= 4) {
          relaxCounter = 0;
          relaxSnowSlopes();
        }

        // Persist snowbank periodically (~2.5s)
        if (dirtySnow && now - lastSnowSaveAt >= 2500) {
          lastSnowSaveAt = now;
          flushSnowPersistence();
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
              const lineAlpha =
                (1 - dist / linkDist) * 0.24 * intensityMultiplier * (theme.isLight ? 0.7 : 1);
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
          ctx.strokeStyle = `rgba(${
            p.shape === 0 ? `${ar}, ${ag}, ${ab}` : `${sr}, ${sg}, ${sb}`
          }, ${(p.alpha * baseAlpha * 0.34).toFixed(3)})`;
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
      if (dirtySnow) flushSnowPersistence();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener(CLEAR_SNOW_EVENT, onClearSnow);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    shouldRender,
    resolvedEffect,
    intensity,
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
        className="fixed inset-0 pointer-events-none overflow-hidden z-[2]"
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
      className="fixed inset-0 pointer-events-none z-[2]"
    />
  );
};
