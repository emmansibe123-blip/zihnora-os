import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AnimationIntensity, BackgroundEffectType, ResolvedPerformanceTier, ThemeId } from '../types';
import { resolveThemeDefinition } from '../data/themes';

export const SNOW_ACCUM_STORAGE_KEY = 'zihnora_snow_accum_v2';
export const LEGACY_SNOW_ACCUM_STORAGE_KEY = 'zihnora_snow_accum_v1';
export const CLEAR_SNOW_EVENT = 'zihnora:clear-snow';
export const SNOW_UPDATED_EVENT = 'zihnora:snow-updated';

const SNOW_SURFACE_SELECTOR =
  '.fm-card, .fm-hero, .fm-quote, .fm-liquid-glass, [data-snow-surface="true"]';

const THICKNESS_MAX_PX: Record<AnimationIntensity, number> = {
  low: 5,
  medium: 8.5,
  high: 13,
};

export interface SnowStatsPayload {
  percent: number;
  surfaces: number;
}

export function clearPersistedSnow(): void {
  try {
    localStorage.removeItem(SNOW_ACCUM_STORAGE_KEY);
    localStorage.removeItem(LEGACY_SNOW_ACCUM_STORAGE_KEY);
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLEAR_SNOW_EVENT));
    window.dispatchEvent(
      new CustomEvent(SNOW_UPDATED_EVENT, { detail: { percent: 0, surfaces: 0 } })
    );
  }
}

export function readPersistedSnowPercent(): number {
  try {
    const raw = localStorage.getItem(SNOW_ACCUM_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { percent?: number };
    const n = Number(parsed?.percent ?? 0);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
  } catch {
    return 0;
  }
}

export function readPersistedSnowStats(): SnowStatsPayload {
  try {
    const raw = localStorage.getItem(SNOW_ACCUM_STORAGE_KEY);
    if (!raw) return { percent: 0, surfaces: 0 };
    const parsed = JSON.parse(raw) as { percent?: number; surfaces?: number };
    return {
      percent: Number.isFinite(Number(parsed?.percent))
        ? Math.max(0, Math.min(100, Math.round(Number(parsed.percent))))
        : 0,
      surfaces: Number.isFinite(Number(parsed?.surfaces))
        ? Math.max(0, Math.round(Number(parsed.surfaces)))
        : 0,
    };
  } catch {
    return { percent: 0, surfaces: 0 };
  }
}

export function computeSnowFillPercent(bins: Float32Array): number {
  if (bins.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < bins.length; i++) {
    sum += Math.max(0, Math.min(1, bins[i]));
  }
  return Math.min(100, Math.round((sum / bins.length) * 100));
}

export function relaxSnowHeightmap(bins: Float32Array, maxSlope = 0.085): number {
  let spilled = 0;
  for (let i = 0; i < bins.length - 1; i++) {
    const diff = bins[i] - bins[i + 1];
    if (diff > maxSlope) {
      const transfer = (diff - maxSlope) * 0.34;
      bins[i] -= transfer;
      bins[i + 1] += transfer;
    } else if (diff < -maxSlope) {
      const transfer = (-diff - maxSlope) * 0.34;
      bins[i] += transfer;
      bins[i + 1] -= transfer;
    }
  }
  // Gently taper extreme ends so snow hugs rounded corners cleanly
  if (bins.length >= 2) {
    if (bins[0] > 0.35) {
      spilled += bins[0] - 0.35;
      bins[0] = 0.35;
    }
    const last = bins.length - 1;
    if (bins[last] > 0.35) {
      spilled += bins[last] - 0.35;
      bins[last] = 0.35;
    }
  }
  for (let i = 1; i < bins.length - 1; i++) {
    const avg = (bins[i - 1] + bins[i] * 2 + bins[i + 1]) * 0.25;
    bins[i] = bins[i] * 0.9 + avg * 0.1;
  }
  return spilled;
}

export function depositSnowOnHeightmap(
  bins: Float32Array,
  normX: number,
  amount: number,
  spread = 2
): number {
  const n = bins.length;
  if (n === 0) return 0;
  const center = Math.max(0, Math.min(n - 1, Math.round(normX * (n - 1))));
  let overflow = 0;
  for (let offset = -spread; offset <= spread; offset++) {
    const idx = center + offset;
    if (idx < 0 || idx >= n) continue;
    const weight = Math.exp(-(offset * offset) / Math.max(1.2, spread * 1.15));
    // Soft organic unevenness via deterministic micro-variance + random jitter
    const edgeTaper = idx === 0 || idx === n - 1 ? 0.32 : idx === 1 || idx === n - 2 ? 0.72 : 1;
    const next = bins[idx] + amount * weight * edgeTaper;
    if (next > 1) {
      overflow += next - 1;
      bins[idx] = 1;
    } else {
      bins[idx] = next;
    }
  }
  return overflow;
}

export function disturbSnowHeightmap(
  bins: Float32Array,
  normX: number,
  normRadius: number,
  strength: number
): number {
  const n = bins.length;
  if (n === 0) return 0;
  const minIdx = Math.max(0, Math.floor((normX - normRadius) * (n - 1)));
  const maxIdx = Math.min(n - 1, Math.ceil((normX + normRadius) * (n - 1)));
  let displaced = 0;
  for (let i = minIdx; i <= maxIdx; i++) {
    const bx = i / Math.max(1, n - 1);
    const d = Math.abs(bx - normX);
    if (d > normRadius) continue;
    const falloff = Math.cos((d / normRadius) * Math.PI * 0.5);
    const remove = Math.min(bins[i], bins[i] * strength * falloff);
    if (remove > 0.002) {
      bins[i] -= remove;
      displaced += remove;
    }
  }
  return displaced;
}

function hashStringSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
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
    labelEn: 'Interactive Snowfall',
    labelBn: 'ইন্টারঅ্যাকটিভ তুষারপাত',
    descEn: 'Soft snow settles on cards & reacts to cursor motion',
    descBn: 'কার্ডের উপরে হালকা তুষার জমে ও কার্সারে সাড়া দেয়',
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
  snowAccumulationEnabled?: boolean;
  snowCursorInteraction?: boolean;
  snowThickness?: AnimationIntensity;
  snowIntensity?: AnimationIntensity;
  performanceTier?: ResolvedPerformanceTier;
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

interface SurfaceSnow {
  el: HTMLElement;
  left: number;
  top: number;
  width: number;
  height: number;
  radiusPx: number;
  bins: Float32Array;
  maxFactor: number; // 0.58 .. 1.12 so each card holds a distinct organic level
  glints: Array<{ u: number; v: number; r: number; phase: number; a: number }>;
  seed: number;
  isModal: boolean;
  isClipped: boolean;
  addedRel: boolean;
  dirty: boolean;
  lastSvgPaint: number;
  lastRenderedWidth: number;
  gradId: string;
}

interface LooseSnowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  life: number;
  maxLife: number;
  phase: number;
  canSettle: boolean;
}

interface SnowCluster {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  alpha: number;
  pellets: Array<{ ox: number; oy: number; r: number }>;
}

interface FallingFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  sway: number;
  driftPush: number;
}

interface GenericParticle {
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

export const BackgroundEffects: React.FC<BackgroundEffectsProps> = ({
  themeId,
  enabled,
  effect,
  intensity,
  density,
  speed,
  reducedMotion,
  customAccentHex,
  snowAccumulationEnabled = true,
  snowCursorInteraction = true,
  snowThickness = 'medium',
  snowIntensity = 'medium',
  performanceTier = 'balanced',
}) => {
  const perfDensityScale = performanceTier === 'low' ? 0.45 : performanceTier === 'balanced' ? 0.72 : 1.0;
  const minFrameMs = performanceTier === 'low' ? 32 : performanceTier === 'balanced' ? 20 : 0;
  const maxCanvasDpr = performanceTier === 'low' ? 1 : performanceTier === 'balanced' ? 1.25 : 1.5;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    speed: number;
    active: boolean;
    lastTs: number;
    isTouch: boolean;
  }>({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    active: false,
    lastTs: 0,
    isTouch: false,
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

  const isSnowMode = resolvedEffect === 'snowfall';
  const shouldRender =
    enabled && !reducedMotion && !systemReducedMotion && resolvedEffect !== 'none';

  const intensityMultiplier =
    intensity === 'low' ? 0.55 : intensity === 'high' ? 1.45 : 1.0;
  const snowIntensityMultiplier =
    snowIntensity === 'low' ? 0.6 : snowIntensity === 'high' ? 1.42 : 1.0;
  const clampedDensity = Math.max(20, Math.min(100, density || 60));
  const clampedSpeed = Math.max(0.4, Math.min(2.0, speed || 1.0));
  const maxSurfaceThicknessPx = THICKNESS_MAX_PX[snowThickness] ?? THICKNESS_MAX_PX.medium;

  const accentRgb = useMemo(
    () => hexToRgb(customAccentHex || theme.vars['--fm-accent'], [101, 214, 196]),
    [customAccentHex, theme.vars]
  );
  const secondaryRgb = useMemo(
    () => hexToRgb(theme.vars['--fm-cyan'], [142, 169, 255]),
    [theme.vars]
  );

  // Interactive Surface-Aware Snow Engine
  useEffect(() => {
    if (!shouldRender || !isSnowMode) return;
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
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? Math.min(maxCanvasDpr, 1.25) : maxCanvasDpr);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scheduleScan();
    };

    const surfaceMap = new WeakMap<Element, SurfaceSnow>();
    const mountedHosts = new Set<HTMLElement>();
    let trackedSurfaces: SurfaceSnow[] = [];
    let activeSurfaces: SurfaceSnow[] = [];
    let scanScheduled = false;
    let resizeDebounceTimer = 0;
    let scrollSyncTimer = 0;
    let lastMutationScan = 0;
    let lastScrollTs = 0;
    let lastScrollSyncTs = 0;
    let lastStatsEmit = 0;
    let relaxCounter = 0;
    let surfaceIdCounter = 0;
    let maxSurfaces =
      performanceTier === 'low'
        ? isMobile ? 6 : 12
        : performanceTier === 'balanced'
          ? isMobile ? 8 : 16
          : isMobile ? 12 : 28;
    const VOID_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'IMG', 'BR', 'HR']);

    const detachSurfaceHost = (el: HTMLElement, entry?: SurfaceSnow) => {
      el.classList.remove('zihnora-snow-host', 'zihnora-snow-clipped');
      if (!entry || entry.addedRel) {
        el.classList.remove('zihnora-snow-rel');
      }
      el.style.removeProperty('--zihnora-snow-img');
      el.style.removeProperty('--zihnora-snow-h');
      el.style.removeProperty('--zihnora-snow-top');
      mountedHosts.delete(el);
    };

    const buildCapSvgDataUrl = (s: SurfaceSnow): { url: string; capH: number; topOffset: number } | null => {
      const bins = s.bins;
      const n = bins.length;
      if (n < 2) return null;
      const maxH = maxSurfaceThicknessPx * s.maxFactor;
      let peak = 0;
      for (let i = 0; i < n; i++) {
        if (bins[i] > peak) peak = bins[i];
      }
      if (peak <= 0.015) return null;

      const W = Math.max(110, Math.round(s.width));
      const pad = Math.min(10, s.radiusPx * 0.45);
      const usableW = Math.max(12, W - pad * 2);
      const stepX = usableW / (n - 1);
      const gid = s.gradId;

      if (s.isClipped) {
        const capH = Math.ceil(Math.min(12, maxH * 0.92)) + 4;
        const ptsTop = (scaleH: number, offsetY = 0) => {
          let d = `M ${pad.toFixed(1)} 0`;
          d += ` L ${(pad + usableW).toFixed(1)} 0`;
          d += ` L ${(pad + usableW).toFixed(1)} ${(1.2 + Math.min(2, bins[n - 1] * maxH * 0.3) + offsetY).toFixed(1)}`;
          for (let i = n - 1; i >= 0; i--) {
            const x = pad + i * stepX;
            const h = Math.min(capH - 3, bins[i] * maxH * 0.72 * scaleH);
            const y = 1.6 + h + offsetY;
            if (i === n - 1) {
              d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
            } else {
              const nx = pad + (i + 1) * stepX;
              const nh = Math.min(capH - 3, bins[i + 1] * maxH * 0.72 * scaleH);
              const ny = 1.6 + nh + offsetY;
              d += ` Q ${nx.toFixed(1)} ${ny.toFixed(1)} ${((nx + x) * 0.5).toFixed(1)} ${((ny + y) * 0.5).toFixed(1)}`;
            }
          }
          d += ` L ${pad.toFixed(1)} 0 Z`;
          return d;
        };

        const gStops = theme.isLight
          ? `<stop offset="0%" stop-color="rgba(255,255,255,0.94)"/><stop offset="60%" stop-color="rgba(226,237,248,0.88)"/><stop offset="100%" stop-color="rgba(176,198,224,0.72)"/>`
          : `<stop offset="0%" stop-color="rgba(248,252,255,0.92)"/><stop offset="58%" stop-color="rgba(216,232,248,0.78)"/><stop offset="100%" stop-color="rgba(156,186,220,0.48)"/>`;
        const shadowFill = theme.isLight ? 'rgba(100,126,158,0.14)' : 'rgba(6,16,32,0.28)';
        const strokeColor = theme.isLight ? 'rgba(116,146,182,0.32)' : 'rgba(255,255,255,0.62)';

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${capH}" viewBox="0 0 ${W} ${capH}" preserveAspectRatio="none"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${gStops}</linearGradient></defs><path d="${ptsTop(1.0, 1.4)}" fill="${shadowFill}"/><path d="${ptsTop(1.0, 0)}" fill="url(#${gid})"/><line x1="${pad.toFixed(1)}" y1="0.8" x2="${(pad + usableW).toFixed(1)}" y2="0.8" stroke="${strokeColor}" stroke-width="1"/></svg>`;
        return {
          url: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
          capH,
          topOffset: 0,
        };
      }

      const capH = Math.ceil(maxH) + 8;
      const baseY = capH - 3.5;
      const topOffset = -(baseY - 1.2);

      const buildCapPath = (offsetY = 0, scaleH = 1) => {
        let d = `M ${pad.toFixed(1)} ${(baseY + 1).toFixed(1)}`;
        const firstH = bins[0] * maxH * scaleH;
        d += ` L ${pad.toFixed(1)} ${(baseY - Math.min(2, firstH * 0.3) + offsetY).toFixed(1)}`;
        for (let i = 1; i < n; i++) {
          const px = pad + (i - 1) * stepX;
          const py = baseY - bins[i - 1] * maxH * scaleH + offsetY;
          const x = pad + i * stepX;
          const y = baseY - bins[i] * maxH * scaleH + offsetY;
          d += ` Q ${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) * 0.5).toFixed(1)} ${((py + y) * 0.5).toFixed(1)}`;
        }
        const lastX = pad + usableW;
        const lastH = bins[n - 1] * maxH * scaleH;
        d += ` L ${lastX.toFixed(1)} ${(baseY - Math.min(2, lastH * 0.3) + offsetY).toFixed(1)}`;
        d += ` L ${lastX.toFixed(1)} ${(baseY + 1.5).toFixed(1)}`;
        for (let i = n - 1; i >= 0; i--) {
          const x = pad + i * stepX;
          const under = Math.min(2.6, bins[i] * 2.4);
          d += ` L ${x.toFixed(1)} ${(baseY + under * 0.65).toFixed(1)}`;
        }
        d += ' Z';
        return d;
      };

      let ridge = `M ${pad.toFixed(1)} ${(baseY - bins[0] * maxH * 0.35).toFixed(1)}`;
      for (let i = 1; i < n; i++) {
        const px = pad + (i - 1) * stepX;
        const py = baseY - bins[i - 1] * maxH;
        const x = pad + i * stepX;
        const y = baseY - bins[i] * maxH;
        ridge += ` Q ${px.toFixed(1)} ${py.toFixed(1)} ${((px + x) * 0.5).toFixed(1)} ${((py + y) * 0.5).toFixed(1)}`;
      }

      let glintsSvg = '';
      for (const g of s.glints) {
        const idx = Math.max(1, Math.min(n - 2, Math.round(g.u * (n - 1))));
        const h = bins[idx] * maxH;
        if (h < 3.2) continue;
        const gx = pad + g.u * usableW;
        const gy = baseY - h * (0.45 + g.v * 0.35);
        glintsSvg += `<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="${g.r.toFixed(2)}" fill="rgba(255,255,255,${(g.a * 0.72).toFixed(2)})"/>`;
      }

      const gStops = theme.isLight
        ? `<stop offset="0%" stop-color="rgba(255,255,255,0.96)"/><stop offset="55%" stop-color="rgba(228,238,249,0.92)"/><stop offset="100%" stop-color="rgba(176,198,224,0.80)"/>`
        : `<stop offset="0%" stop-color="rgba(248,252,255,0.94)"/><stop offset="55%" stop-color="rgba(216,232,248,0.84)"/><stop offset="100%" stop-color="rgba(156,186,220,0.56)"/>`;
      const shadowFill = theme.isLight ? 'rgba(100,126,158,0.16)' : 'rgba(6,16,32,0.32)';
      const strokeColor = theme.isLight ? 'rgba(116,146,182,0.36)' : 'rgba(255,255,255,0.74)';

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${capH}" viewBox="0 0 ${W} ${capH}" preserveAspectRatio="none"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">${gStops}</linearGradient></defs><path d="${buildCapPath(1.8, 0.92)}" fill="${shadowFill}"/><path d="${buildCapPath(0, 1)}" fill="url(#${gid})"/><path d="${ridge}" fill="none" stroke="${strokeColor}" stroke-width="1" stroke-linecap="round"/>${glintsSvg}</svg>`;
      return {
        url: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
        capH,
        topOffset,
      };
    };

    const applySurfaceSnowCss = (s: SurfaceSnow, force: boolean, now: number) => {
      if (!snowAccumulationEnabled) {
        detachSurfaceHost(s.el, s);
        s.dirty = false;
        return;
      }
      if (!force && now - s.lastSvgPaint < 190) return;
      s.lastSvgPaint = now;
      s.dirty = false;
      s.lastRenderedWidth = Math.round(s.width);

      const built = buildCapSvgDataUrl(s);
      if (!built) {
        s.el.style.setProperty('--zihnora-snow-img', 'none');
        return;
      }
      s.el.classList.add('zihnora-snow-host');
      if (s.isClipped) {
        s.el.classList.add('zihnora-snow-clipped');
      } else {
        s.el.classList.remove('zihnora-snow-clipped');
      }
      if (s.addedRel) {
        s.el.classList.add('zihnora-snow-rel');
      }
      s.el.style.setProperty('--zihnora-snow-img', built.url);
      s.el.style.setProperty('--zihnora-snow-h', `${built.capH}px`);
      s.el.style.setProperty('--zihnora-snow-top', `${built.topOffset.toFixed(1)}px`);
      mountedHosts.add(s.el);
    };

    // Pre-rendered soft halo sprite avoids per-flake createRadialGradient allocation every frame
    const haloSprite = document.createElement('canvas');
    haloSprite.width = 32;
    haloSprite.height = 32;
    const hCtx = haloSprite.getContext('2d');
    if (hCtx) {
      const spriteRgb = theme.isLight ? '110, 140, 174' : '240, 248, 255';
      const hg = hCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
      hg.addColorStop(0, `rgba(${spriteRgb}, 0.92)`);
      hg.addColorStop(0.45, `rgba(${spriteRgb}, 0.42)`);
      hg.addColorStop(1, `rgba(${spriteRgb}, 0)`);
      hCtx.fillStyle = hg;
      hCtx.fillRect(0, 0, 32, 32);
    }

    const pelletSprite = document.createElement('canvas');
    pelletSprite.width = 24;
    pelletSprite.height = 24;
    const pCtx = pelletSprite.getContext('2d');
    if (pCtx) {
      const pg = pCtx.createRadialGradient(9, 9, 0, 12, 12, 11);
      pg.addColorStop(0, theme.isLight ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.95)');
      pg.addColorStop(1, theme.isLight ? 'rgba(176,198,224,0.82)' : 'rgba(182,210,240,0.72)');
      pCtx.beginPath();
      pCtx.arc(12, 12, 11, 0, Math.PI * 2);
      pCtx.fillStyle = pg;
      pCtx.fill();
    }

    const createSurfaceSnow = (
      el: HTMLElement,
      rect: DOMRect,
      cs: CSSStyleDeclaration,
      isModal: boolean
    ): SurfaceSnow => {
      const binsCount = Math.max(10, Math.min(34, Math.round(rect.width / 18)));
      const bins = new Float32Array(binsCount);
      const seedKey = `${el.tagName}-${Math.round(rect.width)}-${Math.round(rect.left / 40)}-${Math.round(rect.top / 40)}`;
      const seed = hashStringSeed(seedKey);
      const maxFactor = 0.58 + seed * 0.54;

      if (snowAccumulationEnabled) {
        const crestCenterA = 0.18 + seed * 0.25;
        const crestCenterB = 0.55 + (1 - seed) * 0.27;
        for (let i = 1; i < binsCount - 1; i++) {
          const u = i / Math.max(1, binsCount - 1);
          const wave =
            0.22 +
            0.16 * Math.exp(-((u - crestCenterA) ** 2) / 0.04) +
            0.18 * Math.exp(-((u - crestCenterB) ** 2) / 0.05) +
            0.06 * Math.sin(u * Math.PI * 5 + seed * 6.28);
          const edgeFade = Math.min(1, u * 6, (1 - u) * 6);
          bins[i] = Math.max(0.05, Math.min(0.42, wave * edgeFade));
        }
      }

      const glints = Array.from({ length: 3 }, (_, idx) => ({
        u: 0.14 + ((seed * 17 + idx * 0.31) % 0.72),
        v: 0.15 + ((seed * 29 + idx * 0.23) % 0.55),
        r: 0.7 + ((seed + idx * 0.3) % 0.8),
        phase: seed * 10 + idx * 2.1,
        a: 0.45 + ((seed * 13 + idx * 0.17) % 0.4),
      }));

      const radiusPx = Math.max(6, Math.min(20, parseFloat(cs.borderTopLeftRadius) || 14));
      const isClipped =
        cs.overflow === 'hidden' ||
        cs.overflow === 'clip' ||
        cs.overflowY === 'hidden' ||
        cs.overflowY === 'clip';
      const addedRel = cs.position === 'static';

      return {
        el,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
        radiusPx,
        bins,
        maxFactor,
        glints,
        seed,
        isModal,
        isClipped,
        addedRel,
        dirty: true,
        lastSvgPaint: 0,
        lastRenderedWidth: 0,
        gradId: `zsg${++surfaceIdCounter}`,
      };
    };

    const syncSurfaceRects = () => {
      const visible: SurfaceSnow[] = [];
      for (let i = 0; i < trackedSurfaces.length; i++) {
        const s = trackedSurfaces[i];
        if (!s.el.isConnected) continue;
        const rect = s.el.getBoundingClientRect();
        s.left = rect.left;
        s.top = rect.top;
        s.width = rect.width;
        s.height = rect.height;

        if (
          rect.width < 110 ||
          rect.height < 46 ||
          rect.bottom < 8 ||
          rect.top > height - 6 ||
          rect.right < 24 ||
          rect.left > width - 24
        ) {
          continue;
        }
        let duplicate = false;
        for (let j = 0; j < visible.length; j++) {
          const ex = visible[j];
          if (
            Math.abs(ex.top - rect.top) < 12 &&
            Math.abs(ex.left - rect.left) < 16 &&
            Math.abs(ex.width - rect.width) < 28
          ) {
            duplicate = true;
            break;
          }
        }
        if (duplicate) continue;
        visible.push(s);
        if (Math.abs(Math.round(rect.width) - s.lastRenderedWidth) > 12) {
          s.dirty = true;
        }
      }

      if (visible.length > 1) {
        visible.sort((a, b) => a.top - b.top);
      }
      activeSurfaces = visible.length > maxSurfaces ? visible.slice(0, maxSurfaces) : visible;
    };

    const scanSurfaces = () => {
      scanScheduled = false;
      maxSurfaces =
        performanceTier === 'low'
          ? isMobile ? 6 : 12
          : performanceTier === 'balanced'
            ? isMobile ? 8 : 16
            : isMobile ? 12 : 28;
      const modalOverlay = document.querySelector('.fixed.inset-0.z-\\[180\\]');
      canvas.style.zIndex = modalOverlay ? '185' : '45';

      // Clean up any hosts no longer connected or excluded
      if (!snowAccumulationEnabled) {
        for (const host of Array.from(mountedHosts)) {
          detachSurfaceHost(host);
        }
        trackedSurfaces = [];
        activeSurfaces = [];
        return;
      }

      const nodes = document.querySelectorAll(SNOW_SURFACE_SELECTOR);
      const discovered: SurfaceSnow[] = [];
      const activeSet = new Set<HTMLElement>();
      const now = performance.now();

      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!(node instanceof HTMLElement) || VOID_TAGS.has(node.tagName)) continue;
        if (!node.isConnected || node.closest('.no-snow')) continue;
        const isModalCard = Boolean(modalOverlay && modalOverlay.contains(node));
        if (modalOverlay && !isModalCard) continue;

        const cs = window.getComputedStyle(node);
        if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.25) {
          continue;
        }

        const rect = node.getBoundingClientRect();
        if (rect.width < 110 || rect.height < 46) continue;

        let entry = surfaceMap.get(node);
        if (!entry) {
          entry = createSurfaceSnow(node, rect, cs, isModalCard);
          surfaceMap.set(node, entry);
        } else {
          entry.left = rect.left;
          entry.top = rect.top;
          entry.width = rect.width;
          entry.height = rect.height;
          entry.isModal = isModalCard;
          entry.isClipped =
            cs.overflow === 'hidden' ||
            cs.overflow === 'clip' ||
            cs.overflowY === 'hidden' ||
            cs.overflowY === 'clip';
        }
        discovered.push(entry);
        activeSet.add(node);
      }

      // Skip duplicate overlapping top-edge hosts before attaching ::before snow
      const deduped: SurfaceSnow[] = [];
      for (let i = 0; i < discovered.length; i++) {
        const s = discovered[i];
        let dup = false;
        for (let j = 0; j < deduped.length; j++) {
          const ex = deduped[j];
          if (
            Math.abs(ex.top - s.top) < 12 &&
            Math.abs(ex.left - s.left) < 16 &&
            Math.abs(ex.width - s.width) < 28
          ) {
            dup = true;
            break;
          }
        }
        if (dup) {
          detachSurfaceHost(s.el, s);
          continue;
        }
        deduped.push(s);
        if (s.dirty || Math.abs(Math.round(s.width) - s.lastRenderedWidth) > 12) {
          applySurfaceSnowCss(s, true, now);
        }
      }

      for (const host of Array.from(mountedHosts)) {
        if (!activeSet.has(host) || !host.isConnected) {
          detachSurfaceHost(host, surfaceMap.get(host));
        }
      }

      trackedSurfaces = deduped;
      syncSurfaceRects();
    };

    const scheduleScan = () => {
      if (scanScheduled) return;
      scanScheduled = true;
      window.clearTimeout(resizeDebounceTimer);
      resizeDebounceTimer = window.setTimeout(() => {
        if (scanScheduled) scanSurfaces();
      }, 120);
    };

    const onMutation = () => {
      const now = performance.now();
      // Never trigger expensive DOM discovery while actively scrolling
      if (now - lastScrollTs < 280) return;
      if (now - lastMutationScan > 650) {
        lastMutationScan = now;
        scheduleScan();
      }
    };

    resize();
    scanSurfaces();

    const observer = new MutationObserver(onMutation);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    // Subtle dusting along bottom edge (intentionally very thin — never a giant mountain)
    const floorBinsCount = 96;
    const floorBins = new Float32Array(floorBinsCount);
    const getFloorMaxPx = () => (snowThickness === 'low' ? 3 : snowThickness === 'high' ? 6 : 4.5);

    const flakeTargetCount = Math.max(
      18,
      Math.min(
        isMobile ? 48 : 96,
        Math.round((isMobile ? 34 : 66) * (clampedDensity / 60) * snowIntensityMultiplier)
      )
    );

    const spawnFlake = (initialY?: number): FallingFlake => {
      const tier = Math.random();
      const r =
        tier < 0.48
          ? 1.0 + Math.random() * 0.9
          : tier < 0.85
            ? 1.85 + Math.random() * 1.1
            : 2.8 + Math.random() * 1.25;
      return {
        x: Math.random() * width,
        y: initialY !== undefined ? initialY : -12 - Math.random() * 50,
        vx: (Math.random() - 0.5) * 0.32,
        vy: 0.48 + (r / 4.0) * 1.15 + Math.random() * 0.25,
        r,
        alpha: tier < 0.48 ? 0.36 + Math.random() * 0.26 : tier < 0.85 ? 0.58 + Math.random() * 0.28 : 0.78 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        sway: 0.28 + Math.random() * 0.55,
        driftPush: 0,
      };
    };

    const flakes: FallingFlake[] = Array.from({ length: flakeTargetCount }, () =>
      spawnFlake(Math.random() * height)
    );

    const looseParticles: LooseSnowParticle[] = [];
    const maxLoose = isMobile ? 55 : 140;
    const clusters: SnowCluster[] = [];
    const maxClusters = isMobile ? 4 : 9;

    const spawnLoose = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      r: number,
      canSettle = true
    ) => {
      if (looseParticles.length >= maxLoose) return;
      looseParticles.push({
        x,
        y,
        vx,
        vy,
        r,
        alpha: 0.65 + Math.random() * 0.3,
        life: 0,
        maxLife: 1.2 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        canSettle,
      });
    };

    const spawnCluster = (x: number, y: number, vx: number, vy: number, scale: number) => {
      if (clusters.length >= maxClusters) return;
      const r = Math.max(3.6, Math.min(7.2, (3.8 + Math.random() * 2.4) * scale));
      const pelletCount = 4 + Math.floor(Math.random() * 3);
      const pellets = Array.from({ length: pelletCount }, (_, i) => {
        const ang = (i / pelletCount) * Math.PI * 2 + Math.random() * 0.6;
        const dist = (0.28 + Math.random() * 0.42) * r;
        return {
          ox: Math.cos(ang) * dist,
          oy: Math.sin(ang) * dist,
          r: r * (0.4 + Math.random() * 0.26),
        };
      });
      clusters.push({
        x,
        y,
        vx,
        vy,
        r,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 6.5,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.72,
        alpha: 0.9,
        pellets,
      });
    };

    const breakCluster = (c: SnowCluster) => {
      const count = 4 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 55;
        spawnLoose(
          c.x + (Math.random() - 0.5) * c.r,
          c.y + (Math.random() - 0.5) * c.r,
          c.vx * 0.35 + Math.cos(ang) * spd,
          c.vy * 0.25 + Math.sin(ang) * spd - 12,
          1.1 + Math.random() * 1.4,
          true
        );
      }
    };

    const emitStats = (force = false) => {
      const now = performance.now();
      if (!force && now - lastStatsEmit < 1600) return;
      lastStatsEmit = now;

      let totalFill = 0;
      for (const s of activeSurfaces) {
        totalFill += computeSnowFillPercent(s.bins);
      }
      const percent = activeSurfaces.length > 0 ? Math.round(totalFill / activeSurfaces.length) : 0;
      const payload: SnowStatsPayload = { percent, surfaces: activeSurfaces.length };
      try {
        if (percent === 0) {
          localStorage.removeItem(SNOW_ACCUM_STORAGE_KEY);
        } else {
          localStorage.setItem(SNOW_ACCUM_STORAGE_KEY, JSON.stringify(payload));
        }
      } catch {}
      window.dispatchEvent(new CustomEvent(SNOW_UPDATED_EVENT, { detail: payload }));
    };

    const updatePointer = (clientX: number, clientY: number, isTouch: boolean) => {
      const nowTs = performance.now();
      const prev = pointerRef.current;
      const dt = Math.max(0.008, Math.min(0.08, (nowTs - prev.lastTs) / 1000 || 0.016));
      const vx = prev.active ? (clientX - prev.x) / dt : 0;
      const vy = prev.active ? (clientY - prev.y) / dt : 0;
      const speedPx = Math.hypot(vx, vy);
      pointerRef.current = {
        x: clientX,
        y: clientY,
        vx: Math.max(-1800, Math.min(1800, vx)),
        vy: Math.max(-1800, Math.min(1800, vy)),
        speed: Math.min(2000, speedPx),
        active: true,
        lastTs: nowTs,
        isTouch,
      };

      if (!snowCursorInteraction || speedPx < 35) return;

      const radius = isTouch ? 44 : Math.min(92, 48 + speedPx * 0.028);
      const strengthBase = isTouch ? 0.28 : Math.min(0.75, 0.22 + speedPx / 1500);
      const dirX = speedPx > 1 ? vx / speedPx : 0;
      const dirY = speedPx > 1 ? vy / speedPx : -0.3;

      // Disturb nearby accumulated snow on UI surfaces
      if (snowAccumulationEnabled) {
        for (const s of activeSurfaces) {
          if (
            clientX < s.left - radius ||
            clientX > s.left + s.width + radius ||
            clientY < s.top - radius ||
            clientY > s.top + radius * 0.85
          ) {
            continue;
          }
          const normX = Math.max(0, Math.min(1, (clientX - s.left) / Math.max(1, s.width)));
          const normRadius = radius / Math.max(40, s.width);
          const displaced = disturbSnowHeightmap(s.bins, normX, normRadius, strengthBase);
          if (displaced > 0.02) {
            // Repaint disturbed card snow immediately for snappy brushing feedback
            applySurfaceSnowCss(s, true, nowTs);
            const burstCount = Math.min(isMobile ? 5 : 11, Math.max(2, Math.round(displaced * 16)));
            for (let k = 0; k < burstCount; k++) {
              const px = Math.max(s.left, Math.min(s.left + s.width, clientX + (Math.random() - 0.5) * radius * 0.7));
              const py = s.top - 1 - Math.random() * 4;
              const boost = 0.22 + Math.random() * 0.35;
              spawnLoose(
                px,
                py,
                vx * boost + (Math.random() - 0.5) * 90 + dirX * 45,
                Math.min(-18, vy * boost * 0.45 - 35 - Math.random() * 65 + dirY * 25),
                1.2 + Math.random() * 1.9,
                true
              );
            }
            // Fast sweep forms a temporary snowball-like particle cluster
            if (speedPx > 320 && displaced > 0.14 && Math.random() < (isTouch ? 0.35 : 0.65)) {
              const scale = Math.min(1.35, 0.75 + speedPx / 1600);
              spawnCluster(
                Math.max(s.left + 8, Math.min(s.left + s.width - 8, clientX)),
                s.top - 4,
                vx * 0.28 + (Math.random() - 0.5) * 55,
                Math.min(-65, -70 - Math.random() * 65),
                scale
              );
            }
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY, e.pointerType === 'touch');
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const t = e.touches[0];
        updatePointer(t.clientX, t.clientY, true);
      }
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
      pointerRef.current.speed = 0;
    };

    const onClearSnow = () => {
      const now = performance.now();
      for (const s of trackedSurfaces) {
        s.bins.fill(0);
        applySurfaceSnowCss(s, true, now);
      }
      floorBins.fill(0);
      looseParticles.length = 0;
      clusters.length = 0;
      emitStats(true);
    };

    const onScroll = () => {
      const now = performance.now();
      lastScrollTs = now;
      // Card snow caps move on the GPU compositor via ::before, so we only refresh cached
      // collision rects lazily (never inside the scroll frame or draw loop).
      if (now - lastScrollSyncTs > 220) {
        lastScrollSyncTs = now;
        syncSurfaceRects();
      }
      window.clearTimeout(scrollSyncTimer);
      scrollSyncTimer = window.setTimeout(() => {
        lastScrollSyncTs = performance.now();
        syncSurfaceRects();
      }, 140);
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused && rafId === 0) {
        lastTime = performance.now();
        syncSurfaceRects();
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener(CLEAR_SNOW_EVENT, onClearSnow);
    document.addEventListener('visibilitychange', onVisibility);

    // Card snow caps are rendered via GPU-composited CSS ::before SVG layers (zero scroll lag).
    // Fixed canvas renders only ambient falling flakes, loose bursts, clusters, and thin floor dusting.

    const drawSubtleFloorDusting = () => {
      const floorMax = getFloorMaxPx();
      let maxVal = 0;
      for (let i = 0; i < floorBinsCount; i++) {
        if (floorBins[i] > maxVal) maxVal = floorBins[i];
      }
      if (maxVal <= 0.02) return;
      const stepX = width / (floorBinsCount - 1);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height + 2);
      for (let i = 0; i < floorBinsCount; i++) {
        const x = i * stepX;
        const y = height - floorBins[i] * floorMax;
        if (i === 0) ctx.lineTo(x, y);
        else {
          const px = (i - 1) * stepX;
          const py = height - floorBins[i - 1] * floorMax;
          ctx.quadraticCurveTo(px, py, (px + x) * 0.5, (py + y) * 0.5);
        }
      }
      ctx.lineTo(width, height + 2);
      ctx.closePath();
      ctx.fillStyle = theme.isLight ? 'rgba(220, 232, 246, 0.48)' : 'rgba(224, 238, 255, 0.24)';
      ctx.fill();
      ctx.restore();
    };

    const tryDepositOnSurface = (
      x: number,
      prevY: number,
      nextY: number,
      amount: number
    ): boolean => {
      if (!snowAccumulationEnabled) return false;
      for (let sIdx = 0; sIdx < activeSurfaces.length; sIdx++) {
        const s = activeSurfaces[sIdx];
        if (x < s.left + 8 || x > s.left + s.width - 8) continue;
        if (prevY <= s.top + 3 && nextY >= s.top - 1) {
          // Let ~48% pass through upper cards so lower cards also receive natural snowfall
          if (Math.random() < 0.48) continue;
          const normX = (x - s.left) / Math.max(1, s.width);
          const overflow = depositSnowOnHeightmap(s.bins, normX, amount, 2);
          s.dirty = true;
          if (overflow > 0.04 && Math.random() < 0.55) {
            // Slide excess snow gently off the side edge
            const sideDir = normX < 0.5 ? -1 : 1;
            spawnLoose(x, s.top + 1, sideDir * (14 + Math.random() * 20), 22 + Math.random() * 18, 1.3, false);
          }
          return true;
        }
      }
      return false;
    };

    let lastTime = performance.now();
    let lastDrawTime = 0;

    const tick = (now: number) => {
      rafId = 0;
      if (paused) return;
      if (minFrameMs > 0 && now - lastDrawTime < minFrameMs) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      const step = dt * 60 * clampedSpeed;

      ctx.clearRect(0, 0, width, height);

      // Decay pointer velocity smoothly when cursor stops moving
      pointerRef.current.vx *= Math.pow(0.06, dt);
      pointerRef.current.vy *= Math.pow(0.06, dt);
      pointerRef.current.speed = Math.hypot(pointerRef.current.vx, pointerRef.current.vy);

      const snowRgb = theme.isLight ? '110, 140, 174' : '240, 248, 255';

      // 1. Subtle bottom viewport dusting (card caps live on cards' GPU ::before layers)
      if (snowAccumulationEnabled) {
        drawSubtleFloorDusting();
      }

      // 2. Update & render falling snowflakes
      const pActive = snowCursorInteraction && pointerRef.current.active && pointerRef.current.speed > 18;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const prevY = f.y;
        f.phase += (0.015 + f.r * 0.003) * step;

        if (pActive) {
          const dx = f.x - pointerRef.current.x;
          const dy = f.y - pointerRef.current.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 105 && dist > 1) {
            const influence = (1 - dist / 105) * Math.min(1.6, pointerRef.current.speed / 280);
            f.driftPush += ((pointerRef.current.vx * 0.0038 + (dx / dist) * 0.85) * influence) * dt * 18;
            f.y += (pointerRef.current.vy * 0.0014) * influence * step;
          }
        }
        f.driftPush *= Math.pow(0.25, dt);
        f.x += (Math.sin(f.phase) * f.sway + f.vx * 0.4 + f.driftPush) * step;
        f.y += f.vy * step;

        if (f.x > width + 14) f.x = -14;
        if (f.x < -14) f.x = width + 14;

        // Check surface landing
        const depositAmt = (0.045 + f.r * 0.018) * (snowThickness === 'low' ? 0.72 : snowThickness === 'high' ? 1.18 : 1.0);
        if (tryDepositOnSurface(f.x, prevY, f.y, depositAmt)) {
          flakes[i] = spawnFlake();
          continue;
        }

        // Bottom edge: ultra-light dusting only, never a mountain
        if (f.y >= height - 2) {
          if (snowAccumulationEnabled) {
            const fNorm = Math.max(0, Math.min(1, f.x / Math.max(1, width)));
            depositSnowOnHeightmap(floorBins, fNorm, 0.04, 1);
          }
          flakes[i] = spawnFlake();
          continue;
        }

        if (f.r >= 2.6) {
          const drawSize = f.r * 4.2;
          ctx.globalAlpha = f.alpha;
          ctx.drawImage(haloSprite, f.x - drawSize * 0.5, f.y - drawSize * 0.5, drawSize, drawSize);
          ctx.globalAlpha = 1;
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${snowRgb}, ${(f.alpha * 0.88).toFixed(3)})`;
          ctx.fill();
        }
      }

      // 3. Update & render scattered loose snow particles (disturbed by cursor or sliding off edges)
      for (let i = looseParticles.length - 1; i >= 0; i--) {
        const lp = looseParticles[i];
        const prevY = lp.y;
        lp.life += dt;
        lp.phase += dt * 4;
        lp.vy += 175 * dt; // soft gravity
        lp.vx *= Math.pow(0.45, dt); // air drag
        lp.x += (lp.vx + Math.sin(lp.phase) * 14) * dt;
        lp.y += lp.vy * dt;

        const lifeRatio = lp.life / lp.maxLife;
        if (lifeRatio >= 1 || lp.y > height + 10 || lp.x < -20 || lp.x > width + 20) {
          looseParticles.splice(i, 1);
          continue;
        }

        if (lp.canSettle && lp.vy > 18 && lp.life > 0.25) {
          if (tryDepositOnSurface(lp.x, prevY, lp.y, 0.05)) {
            looseParticles.splice(i, 1);
            continue;
          }
        }

        const fade = lifeRatio > 0.7 ? (1 - lifeRatio) / 0.3 : 1;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, lp.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${snowRgb}, ${(lp.alpha * fade).toFixed(3)})`;
        ctx.fill();
      }

      // 4. Update & render temporary snowball-like particle clusters (NOT characters)
      for (let i = clusters.length - 1; i >= 0; i--) {
        const c = clusters[i];
        c.life += dt;
        c.vy += 260 * dt;
        c.vx *= Math.pow(0.55, dt);
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;

        if (c.life >= c.maxLife || c.y > height + 16) {
          breakCluster(c);
          clusters.splice(i, 1);
          continue;
        }

        const fade = c.life > c.maxLife * 0.72 ? (c.maxLife - c.life) / (c.maxLife * 0.28) : 1;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = c.alpha * fade;
        // Soft clump shading via pre-rendered sprite (zero per-frame gradient allocations)
        for (const pel of c.pellets) {
          const diam = pel.r * 2;
          ctx.drawImage(pelletSprite, pel.ox - pel.r, pel.oy - pel.r, diam, diam);
        }
        ctx.restore();
      }

      // 5. Periodic slope relaxation & throttled SVG cap updates (skipped during active scroll)
      if (snowAccumulationEnabled) {
        relaxCounter++;
        const isScrollingNow = now - lastScrollTs < 240;
        if (relaxCounter >= 8) {
          relaxCounter = 0;
          relaxSnowHeightmap(floorBins, 0.06);
          for (const s of activeSurfaces) {
            const spilled = relaxSnowHeightmap(s.bins, 0.085);
            if (spilled > 0.003) s.dirty = true;
            if (spilled > 0.06 && Math.random() < 0.25) {
              const fromLeft = Math.random() < 0.5;
              spawnLoose(
                fromLeft ? s.left + 8 : s.left + s.width - 8,
                s.top + 1,
                fromLeft ? -18 : 18,
                16,
                1.3,
                false
              );
            }
          }
          if (!isScrollingNow && now - lastScrollTs > 450) {
            emitStats(false);
          }
        }
        if (!isScrollingNow) {
          for (let i = 0; i < activeSurfaces.length; i++) {
            const s = activeSurfaces[i];
            if (s.dirty) {
              applySurfaceSnowCss(s, false, now);
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(resizeDebounceTimer);
      window.clearTimeout(scrollSyncTimer);
      observer.disconnect();
      for (const host of Array.from(mountedHosts)) {
        detachSurfaceHost(host, surfaceMap.get(host));
      }
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener(CLEAR_SNOW_EVENT, onClearSnow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    shouldRender,
    isSnowMode,
    snowAccumulationEnabled,
    snowCursorInteraction,
    snowThickness,
    snowIntensityMultiplier,
    clampedDensity,
    clampedSpeed,
    maxSurfaceThicknessPx,
    theme.isLight,
  ]);

  // Non-snow ambient Canvas 2D effects (Aurora handled below with GPU ribbons)
  useEffect(() => {
    if (!shouldRender || isSnowMode || resolvedEffect === 'aurora') return;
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
      const dpr = Math.min(window.devicePixelRatio || 1, maxCanvasDpr);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const scaleFactor =
      (clampedDensity / 60) * intensityMultiplier * perfDensityScale * (isMobile ? 0.52 : 1.0);
    const baseAlpha = theme.isLight ? 0.52 : 0.78;

    const countMap: Record<Exclude<BackgroundEffectType, 'auto' | 'none' | 'aurora' | 'snowfall'>, number> = {
      cosmic: 56,
      neural: 36,
      geometric: 24,
      rain: 68,
      fireflies: 30,
      'shooting-stars': 52,
      'cursor-glow': 28,
    };

    const targetCount = Math.max(
      8,
      Math.min(110, Math.round(countMap[resolvedEffect] * scaleFactor))
    );

    const makeGlowSprite = (rgb: string): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 32;
      c.height = 32;
      const gctx = c.getContext('2d');
      if (gctx) {
        const g = gctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0, `rgba(${rgb}, 0.95)`);
        g.addColorStop(0.45, `rgba(${rgb}, 0.35)`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, 32, 32);
      }
      return c;
    };
    const [initAr, initAg, initAb] = accentRgb;
    const fireflyAccentSprite = makeGlowSprite(`${initAr}, ${initAg}, ${initAb}`);
    const fireflyGoldSprite = makeGlowSprite('246, 214, 122');

    const particles: GenericParticle[] = Array.from({ length: targetCount }, (_, idx) => ({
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
      alpha: 0.24 + Math.random() * 0.54,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.012,
      shape: idx % 3,
      len: 10 + Math.random() * 14,
    }));

    const cursorMotes: GenericParticle[] = [];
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
    let nextMeteorAt = performance.now() + 1600;

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.active = true;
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
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    let lastTime = performance.now();
    let lastDrawTime = 0;

    const tick = (now: number) => {
      rafId = 0;
      if (paused) return;
      if (minFrameMs > 0 && now - lastDrawTime < minFrameMs) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDrawTime = now;
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      const step = dt * 60 * clampedSpeed;

      ctx.clearRect(0, 0, width, height);

      const [ar, ag, ab] = accentRgb;
      const [sr, sg, sb] = secondaryRgb;

      if (resolvedEffect === 'rain') {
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
                (1 - dist / linkDist) * 0.28 * intensityMultiplier * (theme.isLight ? 0.7 : 1);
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
          ctx.fillStyle = `rgba(${sr}, ${sg}, ${sb}, ${(a.alpha * baseAlpha * 0.75).toFixed(3)})`;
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
          }, ${(p.alpha * baseAlpha * 0.36).toFixed(3)})`;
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
          const diam = rad * 2;
          const sprite = p.shape === 0 ? fireflyAccentSprite : fireflyGoldSprite;
          ctx.globalAlpha = glow * baseAlpha * 0.85;
          ctx.drawImage(sprite, p.x - rad, p.y - rad, diam, diam);
          ctx.globalAlpha = 1;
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
    isSnowMode,
    resolvedEffect,
    intensityMultiplier,
    clampedDensity,
    clampedSpeed,
    accentRgb,
    secondaryRgb,
    theme.isLight,
    perfDensityScale,
    minFrameMs,
    maxCanvasDpr,
  ]);

  if (!shouldRender) return null;

  // Lightweight GPU-composited Aurora ribbon layer
  if (resolvedEffect === 'aurora') {
    const opacityScale = intensity === 'low' ? 0.5 : intensity === 'high' ? 1.0 : 0.8;
    const dur1 = `${Math.round(22 / clampedSpeed)}s`;
    const dur2 = `${Math.round(28 / clampedSpeed)}s`;
    return (
      <div
        aria-hidden="true"
        className="no-print fixed inset-0 pointer-events-none overflow-hidden z-[2]"
        style={{ opacity: opacityScale }}
      >
        <div
          className="fm-aurora-ribbon fm-aurora-ribbon-1"
          style={{
            animationDuration: dur1,
            background: `radial-gradient(60% 45% at 50% 40%, rgba(${accentRgb.join(',')}, 0.36), transparent 72%)`,
          }}
        />
        <div
          className="fm-aurora-ribbon fm-aurora-ribbon-2"
          style={{
            animationDuration: dur2,
            background: `radial-gradient(55% 42% at 50% 55%, rgba(${secondaryRgb.join(',')}, 0.30), transparent 74%)`,
          }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`no-print fixed inset-0 pointer-events-none transform-gpu will-change-transform ${isSnowMode ? 'z-[45]' : 'z-[2]'}`}
    />
  );
};
