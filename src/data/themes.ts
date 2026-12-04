import type { SalahSettings, SkyPhase, ThemeId } from '../types';
import { computeSalahTimes } from '../utils/salah';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  nameBn: string;
  description: string;
  isLight: boolean;
  swatches: [string, string, string];
  vars: Record<string, string>;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    nameBn: 'মিডনাইট ব্লু',
    description: 'Signature deep nocturnal blue for calm, distraction-free study.',
    isLight: false,
    swatches: ['#080d18', '#151f31', '#83a9ff'],
    vars: {
      '--fm-bg': '#080d18',
      '--fm-bg-glow-1': 'rgba(23, 44, 77, 0.9)',
      '--fm-bg-glow-2': 'rgba(16, 32, 57, 0.8)',
      '--fm-sidebar': 'rgba(9, 15, 27, 0.92)',
      '--fm-surface': '#101827',
      '--fm-surface-2': '#151f31',
      '--fm-surface-3': '#1b2940',
      '--fm-input': '#0b1422',
      '--fm-line': 'rgba(169, 190, 220, 0.14)',
      '--fm-text': '#f4f7fc',
      '--fm-muted': '#93a3bc',
      '--fm-accent': '#83a9ff',
      '--fm-accent-strong': '#5d83f5',
      '--fm-accent-text': '#07101e',
      '--fm-accent-soft': 'rgba(131, 169, 255, 0.15)',
      '--fm-cyan': '#82e4ed',
      '--fm-gold': '#e8c98a',
      '--fm-green': '#7edbb0',
      '--fm-red': '#ff929b',
      '--fm-hero-bg': 'linear-gradient(115deg, #1b3151, #17243b 58%, #1a2941)',
      '--fm-quote-bg': 'linear-gradient(140deg, #202d47, #171f32)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #1d2d49, #101827 70%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #1b3154, #080d18 65%)',
      '--fm-shadow': '0 18px 48px rgba(0, 0, 0, 0.35)',
    },
  },
  {
    id: 'apple-light',
    name: 'Apple Light',
    nameBn: 'অ্যাপল লাইট',
    description: 'Clean daylight white and neutral slate with crisp high-contrast legibility.',
    isLight: true,
    swatches: ['#f5f5f7', '#ffffff', '#0071e3'],
    vars: {
      '--fm-bg': '#f5f5f7',
      '--fm-bg-glow-1': 'rgba(219, 234, 254, 0.65)',
      '--fm-bg-glow-2': 'rgba(226, 232, 240, 0.55)',
      '--fm-sidebar': 'rgba(255, 255, 255, 0.94)',
      '--fm-surface': '#ffffff',
      '--fm-surface-2': '#ffffff',
      '--fm-surface-3': '#f0f2f6',
      '--fm-input': '#f8fafc',
      '--fm-line': 'rgba(15, 23, 42, 0.11)',
      '--fm-text': '#111827',
      '--fm-muted': '#4b5563',
      '--fm-accent': '#0071e3',
      '--fm-accent-strong': '#005bb5',
      '--fm-accent-text': '#ffffff',
      '--fm-accent-soft': 'rgba(0, 113, 227, 0.11)',
      '--fm-cyan': '#0284c7',
      '--fm-gold': '#b45309',
      '--fm-green': '#059669',
      '--fm-red': '#dc2626',
      '--fm-hero-bg': 'linear-gradient(120deg, #ffffff, #eef4ff 62%, #f8fafc)',
      '--fm-quote-bg': 'linear-gradient(140deg, #fffbeb, #ffffff)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #ffffff, #f3f6fb 75%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 35%, #e8f0fe, #f5f5f7 70%)',
      '--fm-shadow': '0 10px 30px rgba(15, 23, 42, 0.06)',
    },
  },
  {
    id: 'aurora-purple',
    name: 'Aurora Purple',
    nameBn: 'অরোরা পার্পল',
    description: 'Deep cosmic indigo paired with luminous violet and northern cyan.',
    isLight: false,
    swatches: ['#0c0818', '#18112d', '#b894ff'],
    vars: {
      '--fm-bg': '#0c0818',
      '--fm-bg-glow-1': 'rgba(88, 42, 168, 0.42)',
      '--fm-bg-glow-2': 'rgba(28, 88, 128, 0.35)',
      '--fm-sidebar': 'rgba(14, 9, 28, 0.92)',
      '--fm-surface': '#130e24',
      '--fm-surface-2': '#191330',
      '--fm-surface-3': '#221a3f',
      '--fm-input': '#0f0a1d',
      '--fm-line': 'rgba(196, 174, 255, 0.15)',
      '--fm-text': '#f5f2ff',
      '--fm-muted': '#a79ec7',
      '--fm-accent': '#b894ff',
      '--fm-accent-strong': '#8b5cf6',
      '--fm-accent-text': '#120826',
      '--fm-accent-soft': 'rgba(184, 148, 255, 0.16)',
      '--fm-cyan': '#67e8f9',
      '--fm-gold': '#f5d08a',
      '--fm-green': '#6ee7b7',
      '--fm-red': '#fda4af',
      '--fm-hero-bg': 'linear-gradient(115deg, #271a4a, #191233 58%, #1d163c)',
      '--fm-quote-bg': 'linear-gradient(140deg, #251a44, #17102c)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #241944, #130e24 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #2a1c52, #0c0818 68%)',
      '--fm-shadow': '0 18px 48px rgba(8, 3, 20, 0.45)',
    },
  },
  {
    id: 'emerald-focus',
    name: 'Emerald Focus',
    nameBn: 'এমেরাল্ড ফোকাস',
    description: 'Grounded forest obsidian with restorative mint and jade tones.',
    isLight: false,
    swatches: ['#06120e', '#0d2019', '#4ade80'],
    vars: {
      '--fm-bg': '#06120e',
      '--fm-bg-glow-1': 'rgba(16, 78, 57, 0.55)',
      '--fm-bg-glow-2': 'rgba(11, 52, 46, 0.48)',
      '--fm-sidebar': 'rgba(7, 19, 15, 0.92)',
      '--fm-surface': '#0b1a15',
      '--fm-surface-2': '#10241d',
      '--fm-surface-3': '#153027',
      '--fm-input': '#081410',
      '--fm-line': 'rgba(125, 224, 184, 0.14)',
      '--fm-text': '#effbf6',
      '--fm-muted': '#8eb3a5',
      '--fm-accent': '#5eead4',
      '--fm-accent-strong': '#10b981',
      '--fm-accent-text': '#041c14',
      '--fm-accent-soft': 'rgba(94, 234, 212, 0.14)',
      '--fm-cyan': '#7dd3fc',
      '--fm-gold': '#ecd08c',
      '--fm-green': '#6ee7b7',
      '--fm-red': '#fda4af',
      '--fm-hero-bg': 'linear-gradient(115deg, #11352a, #0c241c 58%, #0f2c23)',
      '--fm-quote-bg': 'linear-gradient(140deg, #163329, #0e201a)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #143329, #0b1a15 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #133c2f, #06120e 68%)',
      '--fm-shadow': '0 18px 48px rgba(0, 12, 8, 0.45)',
    },
  },
  {
    id: 'warm-sunset',
    name: 'Warm Sunset',
    nameBn: 'ওয়ার্ম সানসেট',
    description: 'Warm espresso mahogany with soft amber and sunset tangerine.',
    isLight: false,
    swatches: ['#150e0b', '#221712', '#fb923c'],
    vars: {
      '--fm-bg': '#150e0b',
      '--fm-bg-glow-1': 'rgba(138, 59, 24, 0.42)',
      '--fm-bg-glow-2': 'rgba(104, 48, 28, 0.35)',
      '--fm-sidebar': 'rgba(24, 16, 13, 0.92)',
      '--fm-surface': '#1c130f',
      '--fm-surface-2': '#241813',
      '--fm-surface-3': '#302019',
      '--fm-input': '#140d0a',
      '--fm-line': 'rgba(251, 189, 146, 0.14)',
      '--fm-text': '#fdf6f0',
      '--fm-muted': '#bfa393',
      '--fm-accent': '#fb923c',
      '--fm-accent-strong': '#ea580c',
      '--fm-accent-text': '#1f0d04',
      '--fm-accent-soft': 'rgba(251, 146, 60, 0.16)',
      '--fm-cyan': '#fcd34d',
      '--fm-gold': '#f6c878',
      '--fm-green': '#86efac',
      '--fm-red': '#fca5a5',
      '--fm-hero-bg': 'linear-gradient(115deg, #3c2216, #271710 58%, #321d13)',
      '--fm-quote-bg': 'linear-gradient(140deg, #342117, #211510)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #342016, #1c130f 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #442416, #150e0b 68%)',
      '--fm-shadow': '0 18px 48px rgba(15, 6, 2, 0.48)',
    },
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    nameBn: 'সাইবার নিওন',
    description: 'High-contrast obsidian slate with razor-sharp electric cyan accents.',
    isLight: false,
    swatches: ['#05070e', '#0d1221', '#22d3ee'],
    vars: {
      '--fm-bg': '#05070e',
      '--fm-bg-glow-1': 'rgba(6, 182, 212, 0.22)',
      '--fm-bg-glow-2': 'rgba(236, 72, 153, 0.16)',
      '--fm-sidebar': 'rgba(8, 11, 22, 0.94)',
      '--fm-surface': '#0b101e',
      '--fm-surface-2': '#101629',
      '--fm-surface-3': '#17203a',
      '--fm-input': '#070a14',
      '--fm-line': 'rgba(56, 226, 255, 0.17)',
      '--fm-text': '#f0faff',
      '--fm-muted': '#8ea4c2',
      '--fm-accent': '#22d3ee',
      '--fm-accent-strong': '#06b6d4',
      '--fm-accent-text': '#03151c',
      '--fm-accent-soft': 'rgba(34, 211, 238, 0.15)',
      '--fm-cyan': '#67e8f9',
      '--fm-gold': '#fde047',
      '--fm-green': '#4ade80',
      '--fm-red': '#fb7185',
      '--fm-hero-bg': 'linear-gradient(115deg, #0d2137, #0c1428 58%, #161836)',
      '--fm-quote-bg': 'linear-gradient(140deg, #131c36, #0b101e)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #12213d, #0b101e 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #0e2842, #05070e 68%)',
      '--fm-shadow': '0 18px 48px rgba(0, 0, 0, 0.55)',
    },
  },
  {
    id: 'ocean-glass',
    name: 'Ocean Glass',
    nameBn: 'ওশান গ্লাস',
    description: 'Deep marine translucency with frosted ice-blue glass surfaces.',
    isLight: false,
    swatches: ['#061523', '#0e283f', '#38bdf8'],
    vars: {
      '--fm-bg': '#061523',
      '--fm-bg-glow-1': 'rgba(14, 116, 144, 0.45)',
      '--fm-bg-glow-2': 'rgba(3, 105, 161, 0.35)',
      '--fm-sidebar': 'rgba(8, 25, 42, 0.78)',
      '--fm-surface': 'rgba(13, 35, 56, 0.72)',
      '--fm-surface-2': 'rgba(18, 46, 73, 0.72)',
      '--fm-surface-3': 'rgba(24, 59, 92, 0.78)',
      '--fm-input': 'rgba(7, 23, 38, 0.85)',
      '--fm-line': 'rgba(125, 211, 252, 0.18)',
      '--fm-text': '#f0f9ff',
      '--fm-muted': '#96b9d4',
      '--fm-accent': '#38bdf8',
      '--fm-accent-strong': '#0284c7',
      '--fm-accent-text': '#031726',
      '--fm-accent-soft': 'rgba(56, 189, 248, 0.17)',
      '--fm-cyan': '#7dd3fc',
      '--fm-gold': '#fcd34d',
      '--fm-green': '#6ee7b7',
      '--fm-red': '#fda4af',
      '--fm-hero-bg':
        'linear-gradient(115deg, rgba(16, 61, 94, 0.85), rgba(11, 40, 66, 0.85) 58%, rgba(16, 52, 82, 0.85))',
      '--fm-quote-bg': 'linear-gradient(140deg, rgba(20, 56, 86, 0.8), rgba(12, 34, 54, 0.85))',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #123859, #091e32 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #10426b, #061523 68%)',
      '--fm-shadow': '0 18px 48px rgba(2, 12, 22, 0.42)',
    },
  },
  {
    id: 'warm-paper',
    name: 'Paper / Warm Sepia',
    nameBn: 'পেপার / ওয়ার্ম সেপিয়া',
    description: 'Eye-comfort warm parchment surface crafted for long reading and study sheets.',
    isLight: true,
    swatches: ['#f6f1e7', '#fbf8f1', '#b45309'],
    vars: {
      '--fm-bg': '#f6f1e7',
      '--fm-bg-glow-1': 'rgba(217, 169, 98, 0.28)',
      '--fm-bg-glow-2': 'rgba(180, 130, 72, 0.16)',
      '--fm-sidebar': 'rgba(249, 245, 236, 0.94)',
      '--fm-surface': '#fbf8f1',
      '--fm-surface-2': '#ffffff',
      '--fm-surface-3': '#efe7d8',
      '--fm-input': '#fdfaf3',
      '--fm-line': 'rgba(84, 58, 30, 0.14)',
      '--fm-text': '#261f18',
      '--fm-muted': '#6b5b4b',
      '--fm-accent': '#b45309',
      '--fm-accent-strong': '#92400e',
      '--fm-accent-text': '#fffdf9',
      '--fm-accent-soft': 'rgba(180, 83, 9, 0.12)',
      '--fm-cyan': '#0e7490',
      '--fm-gold': '#a16207',
      '--fm-green': '#15803d',
      '--fm-red': '#b91c1c',
      '--fm-hero-bg': 'linear-gradient(120deg, #fffdf8, #f5ecdc 62%, #fbf7ef)',
      '--fm-quote-bg': 'linear-gradient(140deg, #fef7e8, #fbf8f1)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #fffdf8, #efe6d5 75%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 35%, #f5ebd9, #ede2cd 72%)',
      '--fm-shadow': '0 10px 28px rgba(68, 46, 20, 0.08)',
    },
  },
];

export type ResolvedSkyPhase = Exclude<SkyPhase, 'auto'>;

export interface SkyAtmosphereMeta {
  phase: ResolvedSkyPhase;
  labelEn: string;
  labelBn: string;
  emoji: string;
  glow1Dark: string;
  glow2Dark: string;
  glow1Light: string;
  glow2Light: string;
}

export const SKY_ATMOSPHERES: Record<ResolvedSkyPhase, SkyAtmosphereMeta> = {
  fajr: {
    phase: 'fajr',
    labelEn: 'Fajr Dawn Glow',
    labelBn: 'ফজরের স্নিগ্ধ ভোর',
    emoji: '🌌',
    glow1Dark: 'rgba(56, 189, 248, 0.34)',
    glow2Dark: 'rgba(99, 102, 241, 0.28)',
    glow1Light: 'rgba(186, 230, 253, 0.72)',
    glow2Light: 'rgba(221, 214, 254, 0.58)',
  },
  dhuhr: {
    phase: 'dhuhr',
    labelEn: 'Dhuhr Golden Sun',
    labelBn: 'যোহরের উজ্জ্বল রোদ',
    emoji: '☀️',
    glow1Dark: 'rgba(250, 204, 21, 0.24)',
    glow2Dark: 'rgba(56, 189, 248, 0.26)',
    glow1Light: 'rgba(254, 243, 199, 0.75)',
    glow2Light: 'rgba(219, 234, 254, 0.65)',
  },
  asr: {
    phase: 'asr',
    labelEn: 'Asr Warm Amber',
    labelBn: 'আসরের সোনালি বিকেল',
    emoji: '🌤️',
    glow1Dark: 'rgba(245, 158, 11, 0.28)',
    glow2Dark: 'rgba(234, 88, 12, 0.20)',
    glow1Light: 'rgba(253, 230, 138, 0.72)',
    glow2Light: 'rgba(254, 215, 170, 0.58)',
  },
  maghrib: {
    phase: 'maghrib',
    labelEn: 'Maghrib Twilight Dusk',
    labelBn: 'মাগরিবের গোধূলি',
    emoji: '🌇',
    glow1Dark: 'rgba(244, 114, 182, 0.28)',
    glow2Dark: 'rgba(139, 92, 246, 0.26)',
    glow1Light: 'rgba(251, 207, 232, 0.70)',
    glow2Light: 'rgba(221, 214, 254, 0.58)',
  },
  isha: {
    phase: 'isha',
    labelEn: 'Isha Nocturnal Deep Blue',
    labelBn: 'ইশার গভীর রাত',
    emoji: '🌙',
    glow1Dark: 'rgba(37, 99, 235, 0.36)',
    glow2Dark: 'rgba(15, 23, 42, 0.65)',
    glow1Light: 'rgba(191, 219, 254, 0.68)',
    glow2Light: 'rgba(203, 213, 225, 0.58)',
  },
};

export function resolveSalahSkyPhase(
  now: Date,
  salahSettings: SalahSettings,
  override: SkyPhase = 'auto'
): SkyAtmosphereMeta {
  if (override !== 'auto' && SKY_ATMOSPHERES[override]) {
    return SKY_ATMOSPHERES[override];
  }
  const times = computeSalahTimes(now, salahSettings);
  const currentHour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;

  if (currentHour >= times.Fajr && currentHour < times.Sunrise + 1.0) {
    return SKY_ATMOSPHERES.fajr;
  }
  if (currentHour >= times.Sunrise + 1.0 && currentHour < times.Asr) {
    return SKY_ATMOSPHERES.dhuhr;
  }
  if (currentHour >= times.Asr && currentHour < times.Maghrib) {
    return SKY_ATMOSPHERES.asr;
  }
  if (currentHour >= times.Maghrib && currentHour < times.Isha) {
    return SKY_ATMOSPHERES.maghrib;
  }
  return SKY_ATMOSPHERES.isha;
}

export function applyTheme(
  themeId: ThemeId,
  opts?: {
    customAccentHex?: string | null;
    highContrast?: boolean;
    reducedMotion?: boolean;
    fontScale?: 'normal' | 'large';
    autoSalahSky?: boolean;
    skyPhaseOverride?: SkyPhase;
    salahSettings?: SalahSettings;
  }
): void {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const root = document.documentElement;
  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  if (opts?.autoSalahSky && opts?.salahSettings) {
    const sky = resolveSalahSkyPhase(new Date(), opts.salahSettings, opts.skyPhaseOverride ?? 'auto');
    root.style.setProperty('--fm-bg-glow-1', theme.isLight ? sky.glow1Light : sky.glow1Dark);
    root.style.setProperty('--fm-bg-glow-2', theme.isLight ? sky.glow2Light : sky.glow2Dark);
  }

  if (opts?.customAccentHex && /^#[0-9a-fA-F]{6}$/.test(opts.customAccentHex)) {
    root.style.setProperty('--fm-accent', opts.customAccentHex);
    root.style.setProperty('--fm-accent-strong', opts.customAccentHex);
  }
  root.classList.toggle('fm-reduced-motion', Boolean(opts?.reducedMotion));
  root.classList.toggle('fm-high-contrast', Boolean(opts?.highContrast));
  root.classList.toggle('fm-font-large', opts?.fontScale === 'large');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme.vars['--fm-bg']);
  }
}
