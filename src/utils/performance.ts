import type { PerformanceMode, ResolvedPerformanceTier } from '../types';

export interface HardwareProfileSummary {
  cores: number;
  memoryGb: number | null;
  reducedMotion: boolean;
  coarsePointer: boolean;
  recommendedTier: ResolvedPerformanceTier;
}

let cachedSummary: HardwareProfileSummary | null = null;

export function detectHardwareProfile(): HardwareProfileSummary {
  if (cachedSummary) return cachedSummary;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      cores: 4,
      memoryGb: 8,
      reducedMotion: false,
      coarsePointer: false,
      recommendedTier: 'balanced',
    };
  }

  const cores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0
    ? navigator.hardwareConcurrency
    : 4;
  const rawMem = (navigator as { deviceMemory?: number }).deviceMemory;
  const memoryGb = typeof rawMem === 'number' && rawMem > 0 ? rawMem : null;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

  let recommendedTier: ResolvedPerformanceTier = 'high';
  if (reducedMotion || cores <= 2 || (memoryGb !== null && memoryGb <= 4)) {
    recommendedTier = 'low';
  } else if (cores <= 4 || (memoryGb !== null && memoryGb <= 8) || coarsePointer) {
    // Targets Intel Core i5-4200U (2C/4T, 8GB, Intel HD 4400) & mid-tier mobile devices smoothly
    recommendedTier = 'balanced';
  }

  cachedSummary = {
    cores,
    memoryGb,
    reducedMotion,
    coarsePointer,
    recommendedTier,
  };
  return cachedSummary;
}

export function resolvePerformanceTier(
  mode: PerformanceMode | undefined,
  reducedMotionFlag = false
): ResolvedPerformanceTier {
  if (reducedMotionFlag) return 'low';
  if (mode === 'high' || mode === 'balanced' || mode === 'low') {
    return mode;
  }
  return detectHardwareProfile().recommendedTier;
}

export function applyPerformanceTierClasses(tier: ResolvedPerformanceTier): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.remove('zihnora-perf-high', 'zihnora-perf-balanced', 'zihnora-perf-low');
  root.classList.add(`zihnora-perf-${tier}`);
}
