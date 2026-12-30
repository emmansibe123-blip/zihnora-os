import type { SalahSettings, SkyPhase, ThemeId } from '../types';
import { computeSalahTimes } from '../utils/salah';

export type ThemeCategory = 'realistic' | 'classic';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  nameBn: string;
  description: string;
  descriptionBn: string;
  materialTag: string;
  materialTagBn: string;
  category: ThemeCategory;
  isLight: boolean;
  hasDoodle?: boolean;
  swatches: [string, string, string];
  vars: Record<string, string>;
}

function buildStudyDoodleSvgUri(strokeHex: string, strokeOpacity: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140" fill="none" stroke="${strokeHex}" stroke-opacity="${strokeOpacity}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">` +
    `<g transform="translate(14 14) rotate(-10 13 10)">` +
      `<path d="M2 4c4-2 8-1 11 2 3-3 7-4 11-2v14c-4-2-8-1-11 2-3-3-7-4-11-2Z"/>` +
      `<path d="M13 6v14"/>` +
      `<path d="M5 8h4M5 12h4M17 8h4M17 12h4"/>` +
    `</g>` +
    `<g transform="translate(65 11)">` +
      `<path d="M10 3a7.5 7.5 0 1 0 8.5 10.5A6.2 6.2 0 0 1 10 3Z"/>` +
      `<path d="M19 4v3M17.5 5.5h3"/>` +
    `</g>` +
    `<g transform="translate(103 18) rotate(10 11 11)">` +
      `<circle cx="11" cy="12" r="8.5"/>` +
      `<path d="M11 3.5V1.5M8.5 1.5h5M11 7.5V12l3 2"/>` +
    `</g>` +
    `<g transform="translate(17 58) rotate(-32 10 10)">` +
      `<path d="M4 16l2.5-9L15 2l3 3-8.5 8.5L4 16Z"/>` +
      `<path d="M13 4l3 3"/>` +
    `</g>` +
    `<g transform="translate(60 53) rotate(8 10 12)">` +
      `<path d="M10 4a5.5 5.5 0 0 0-3.5 9.8c.7.6 1 1.4 1 2.2h5c0-.8.3-1.6 1-2.2A5.5 5.5 0 0 0 10 4Z"/>` +
      `<path d="M8 18.5h4M8.5 21h3"/>` +
      `<path d="M10 1v1M3.5 4l.8.8M16.5 4l-.8.8"/>` +
    `</g>` +
    `<g transform="translate(105 66)">` +
      `<path d="M10 2l2.2 5.4L17.5 9.5l-5.3 2.1L10 17l-2.2-5.4L2.5 9.5l5.3-2.1Z"/>` +
    `</g>` +
    `<g transform="translate(18 102) rotate(-8 13 10)">` +
      `<path d="M2 9l11-5 11 5-11 5-11-5Z"/>` +
      `<path d="M6.5 11.2v4.8c0 1.8 2.9 3.2 6.5 3.2s6.5-1.4 6.5-3.2v-4.8"/>` +
      `<path d="M22 9.5v6.5"/>` +
    `</g>` +
    `<g transform="translate(74 103)">` +
      `<rect x="2" y="2" width="16" height="19" rx="2.5"/>` +
      `<path d="M6 7h8M6 11h8M6 15h5"/>` +
    `</g>` +
    `<circle cx="51" cy="39" r="1.3" fill="${strokeHex}" fill-opacity="${strokeOpacity}" stroke="none"/>` +
    `<circle cx="96" cy="51" r="1.3" fill="${strokeHex}" fill-opacity="${strokeOpacity}" stroke="none"/>` +
    `<circle cx="49" cy="91" r="1.2" fill="${strokeHex}" fill-opacity="${strokeOpacity}" stroke="none"/>` +
    `<circle cx="124" cy="113" r="1.4" fill="${strokeHex}" fill-opacity="${strokeOpacity}" stroke="none"/>` +
    `<path d="M12 90v3M10.5 91.5h3M122 50v3M120.5 51.5h3"/>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const LIGHT_STUDY_DOODLE_URI = buildStudyDoodleSvgUri('#7A664D', 0.26);
export const DARK_STUDY_DOODLE_URI = buildStudyDoodleSvgUri('#FFFFFF', 0.20);

export const THEMES: ThemeDefinition[] = [
  {
    id: 'doodle-cream',
    name: 'Study Doodle · Cream',
    nameBn: 'স্টাডি ডুডল · ক্রিম লাইট',
    description: 'WhatsApp-style seamless study & Islamic productivity doodle canvas on warm cream with crisp solid white cards.',
    descriptionBn: 'হালকা ক্রিম (#FAF6F0) ব্যাকগ্রাউন্ডে বই, ঘড়ি, কলম ও চাঁদ-তারার ডুডল আর্ট এবং উজ্জ্বল সাদা কার্ড।',
    materialTag: 'Doodle Cream',
    materialTagBn: 'ডুডল ক্রিম',
    category: 'realistic',
    isLight: true,
    hasDoodle: true,
    swatches: ['#FAF6F0', '#FFFFFF', '#8C5E2A'],
    vars: {
      '--fm-bg': '#FAF6F0',
      '--fm-bg-glow-1': 'rgba(156, 140, 116, 0.08)',
      '--fm-bg-glow-2': 'rgba(156, 140, 116, 0.05)',
      '--fm-sidebar': '#FFFFFF',
      '--fm-surface': '#FFFFFF',
      '--fm-surface-2': '#FFFFFF',
      '--fm-surface-3': '#F3ECE1',
      '--fm-input': '#F7F3EC',
      '--fm-line': 'rgba(156, 140, 116, 0.24)',
      '--fm-text': '#1F1B16',
      '--fm-muted': '#63594D',
      '--fm-accent': '#8C5E2A',
      '--fm-accent-strong': '#70491E',
      '--fm-accent-text': '#FFFFFF',
      '--fm-accent-soft': 'rgba(140, 94, 42, 0.12)',
      '--fm-cyan': '#0F766E',
      '--fm-gold': '#B45309',
      '--fm-green': '#15803D',
      '--fm-red': '#B91C1C',
      '--fm-hero-bg': 'linear-gradient(135deg, #FFFFFF, #FAF5EC)',
      '--fm-quote-bg': 'linear-gradient(135deg, #FFFFFF, #F8F2E7)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #FFFFFF, #F4ECE0 76%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 35%, #F2E9DA, #FAF6F0 72%)',
      '--fm-pill-bg': '#FFFFFF',
      '--fm-specular': 'rgba(255, 255, 255, 0.92)',
      '--fm-shadow': '0 10px 28px rgba(72, 54, 30, 0.06)',
    },
  },
  {
    id: 'doodle-charcoal',
    name: 'Study Doodle · Charcoal',
    nameBn: 'স্টাডি ডুডল · চারকোল ডার্ক',
    description: 'Deep charcoal dark mode layered with subtle white study doodles and crisp solid slate panels.',
    descriptionBn: 'গভীর চারকোল (#121514) ব্যাকগ্রাউন্ডে সূক্ষ্ম সাদা স্টাডি ডুডল এবং সলিড ডার্ক কার্ড।',
    materialTag: 'Doodle Dark',
    materialTagBn: 'ডুডল ডার্ক',
    category: 'realistic',
    isLight: false,
    hasDoodle: true,
    swatches: ['#121514', '#1E2221', '#7EDBB0'],
    vars: {
      '--fm-bg': '#121514',
      '--fm-bg-glow-1': 'rgba(255, 255, 255, 0.025)',
      '--fm-bg-glow-2': 'rgba(126, 219, 176, 0.04)',
      '--fm-sidebar': '#191D1C',
      '--fm-surface': '#1E2221',
      '--fm-surface-2': '#242927',
      '--fm-surface-3': '#2C3230',
      '--fm-input': '#161918',
      '--fm-line': 'rgba(255, 255, 255, 0.11)',
      '--fm-text': '#F4F6F5',
      '--fm-muted': '#9FAEA8',
      '--fm-accent': '#7EDBB0',
      '--fm-accent-strong': '#34D399',
      '--fm-accent-text': '#0A1611',
      '--fm-accent-soft': 'rgba(126, 219, 176, 0.14)',
      '--fm-cyan': '#82E4ED',
      '--fm-gold': '#E8C98A',
      '--fm-green': '#7EDBB0',
      '--fm-red': '#FDA4AF',
      '--fm-hero-bg': 'linear-gradient(135deg, #1E2221, #232826)',
      '--fm-quote-bg': 'linear-gradient(135deg, #1E2221, #222725)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #262C2A, #1E2221 76%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #1E2422, #121514 70%)',
      '--fm-pill-bg': '#1E2221',
      '--fm-specular': 'rgba(255, 255, 255, 0.10)',
      '--fm-shadow': '0 18px 44px rgba(0, 0, 0, 0.48)',
    },
  },
  {
    id: 'obsidian-graphite',
    name: 'Obsidian Graphite',
    nameBn: 'অবসিডিয়ান গ্রাফাইট',
    description: 'Anodized space-black titanium aluminum with crisp steel-blue legibility.',
    descriptionBn: 'অ্যানোডাইজড স্পেস-ব্ল্যাক টাইটেনিয়াম ফিনিশ ও স্টিল-ব্লু অ্যাকসেন্ট।',
    materialTag: 'Titanium Matte',
    materialTagBn: 'টাইটেনিয়াম ম্যাট',
    category: 'realistic',
    isLight: false,
    swatches: ['#0b0d11', '#151921', '#7eb6ff'],
    vars: {
      '--fm-bg': '#0b0d11',
      '--fm-bg-glow-1': 'rgba(71, 85, 105, 0.28)',
      '--fm-bg-glow-2': 'rgba(30, 41, 59, 0.34)',
      '--fm-sidebar': 'rgba(13, 16, 22, 0.94)',
      '--fm-surface': '#131720',
      '--fm-surface-2': '#191e29',
      '--fm-surface-3': '#212836',
      '--fm-input': '#0e1118',
      '--fm-line': 'rgba(203, 213, 225, 0.12)',
      '--fm-text': '#f3f5f8',
      '--fm-muted': '#94a0b4',
      '--fm-accent': '#7eb6ff',
      '--fm-accent-strong': '#3b82f6',
      '--fm-accent-text': '#071120',
      '--fm-accent-soft': 'rgba(126, 182, 255, 0.14)',
      '--fm-cyan': '#7dd3fc',
      '--fm-gold': '#e5c17d',
      '--fm-green': '#6ee7b7',
      '--fm-red': '#fda4af',
      '--fm-hero-bg': 'linear-gradient(125deg, #1b2230, #131720 60%, #171c27)',
      '--fm-quote-bg': 'linear-gradient(140deg, #1d2433, #131720)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #202736, #12161f 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #1c2433, #0b0d11 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(19, 23, 32, 0.92), rgba(27, 34, 48, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.14)',
      '--fm-shadow': '0 18px 46px rgba(0, 0, 0, 0.45)',
    },
  },
  {
    id: 'nordic-slate',
    name: 'Nordic Daylight Frost',
    nameBn: 'নর্ডিক ডে-লাইট ফ্রস্ট',
    description: 'Scandinavian architectural limestone paper with frosted daylight glass and cobalt ink.',
    descriptionBn: 'প্রাকৃতিক দিনের আলোর মতো নর্ডিক ফ্রস্টেড সাদা ও কোবাল্ট কালি।',
    materialTag: 'Daylight Frost',
    materialTagBn: 'ডে-লাইট ফ্রস্ট',
    category: 'realistic',
    isLight: true,
    swatches: ['#edf2f7', '#ffffff', '#1d4ed8'],
    vars: {
      '--fm-bg': '#edf2f7',
      '--fm-bg-glow-1': 'rgba(191, 219, 254, 0.65)',
      '--fm-bg-glow-2': 'rgba(203, 213, 225, 0.55)',
      '--fm-sidebar': 'rgba(255, 255, 255, 0.94)',
      '--fm-surface': '#ffffff',
      '--fm-surface-2': '#f9fbfd',
      '--fm-surface-3': '#e6edf5',
      '--fm-input': '#f4f7fb',
      '--fm-line': 'rgba(15, 23, 42, 0.11)',
      '--fm-text': '#0f172a',
      '--fm-muted': '#475569',
      '--fm-accent': '#1d4ed8',
      '--fm-accent-strong': '#1e40af',
      '--fm-accent-text': '#ffffff',
      '--fm-accent-soft': 'rgba(29, 78, 216, 0.10)',
      '--fm-cyan': '#0369a1',
      '--fm-gold': '#b45309',
      '--fm-green': '#047857',
      '--fm-red': '#dc2626',
      '--fm-hero-bg': 'linear-gradient(125deg, #ffffff, #e8f0fe 62%, #f8fafc)',
      '--fm-quote-bg': 'linear-gradient(140deg, #f8fafc, #eef4ff)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #ffffff, #edf2f9 76%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 35%, #e2ecfb, #edf2f7 72%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(255, 255, 255, 0.92), rgba(241, 245, 249, 0.92))',
      '--fm-specular': 'rgba(255, 255, 255, 0.85)',
      '--fm-shadow': '0 12px 32px rgba(15, 23, 42, 0.07)',
    },
  },
  {
    id: 'matcha-botanical',
    name: 'Kyoto Botanical',
    nameBn: 'কিয়োটো বোটানিক্যাল',
    description: 'Deep cedar moss shadow balanced with organic sage leaf and warm parchment text.',
    descriptionBn: 'শান্ত গভীর অরণ্যের সবুজ ছায়া ও আরামদায়ক সেজ-পাতা টোন।',
    materialTag: 'Cedar & Sage',
    materialTagBn: 'সিডার ও সেজ',
    category: 'realistic',
    isLight: false,
    swatches: ['#09120e', '#13221a', '#6ee7b7'],
    vars: {
      '--fm-bg': '#09120e',
      '--fm-bg-glow-1': 'rgba(22, 101, 52, 0.36)',
      '--fm-bg-glow-2': 'rgba(17, 94, 89, 0.3)',
      '--fm-sidebar': 'rgba(10, 20, 15, 0.93)',
      '--fm-surface': '#0f1c16',
      '--fm-surface-2': '#15261e',
      '--fm-surface-3': '#1c3227',
      '--fm-input': '#0b1611',
      '--fm-line': 'rgba(167, 243, 208, 0.13)',
      '--fm-text': '#f0faf4',
      '--fm-muted': '#94b5a3',
      '--fm-accent': '#6ee7b7',
      '--fm-accent-strong': '#10b981',
      '--fm-accent-text': '#041b12',
      '--fm-accent-soft': 'rgba(110, 231, 183, 0.14)',
      '--fm-cyan': '#7dd3fc',
      '--fm-gold': '#e9cb87',
      '--fm-green': '#86efac',
      '--fm-red': '#fda4af',
      '--fm-hero-bg': 'linear-gradient(125deg, #173428, #0f1c16 60%, #142920)',
      '--fm-quote-bg': 'linear-gradient(140deg, #183026, #0f1c16)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #193629, #0f1c16 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #163829, #09120e 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(15, 28, 22, 0.92), rgba(21, 38, 30, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.13)',
      '--fm-shadow': '0 18px 46px rgba(0, 10, 6, 0.45)',
    },
  },
  {
    id: 'royal-madinah',
    name: 'Madinah Travertine',
    nameBn: 'মদিনা ট্র্যাভার্‌টিন',
    description: 'Sunlit natural ivory marble stone paired with brushed antique brass and deep teal.',
    descriptionBn: 'প্রশান্ত আইভরি পাথর, সোনালি ব্রাশড পিতল ও গভীর টিল রঙের মেলবন্ধন।',
    materialTag: 'Ivory Stone',
    materialTagBn: 'আইভরি মার্বেল',
    category: 'realistic',
    isLight: true,
    swatches: ['#f6f1e6', '#fffdf8', '#9a6522'],
    vars: {
      '--fm-bg': '#f6f1e6',
      '--fm-bg-glow-1': 'rgba(217, 179, 114, 0.32)',
      '--fm-bg-glow-2': 'rgba(13, 148, 136, 0.12)',
      '--fm-sidebar': 'rgba(251, 248, 240, 0.95)',
      '--fm-surface': '#fffdf8',
      '--fm-surface-2': '#fbf6eb',
      '--fm-surface-3': '#efe6d4',
      '--fm-input': '#f8f3e8',
      '--fm-line': 'rgba(110, 82, 42, 0.14)',
      '--fm-text': '#221c14',
      '--fm-muted': '#675946',
      '--fm-accent': '#9a6522',
      '--fm-accent-strong': '#7c4e15',
      '--fm-accent-text': '#fffdf9',
      '--fm-accent-soft': 'rgba(154, 101, 34, 0.12)',
      '--fm-cyan': '#0f766e',
      '--fm-gold': '#a16207',
      '--fm-green': '#15803d',
      '--fm-red': '#b91c1c',
      '--fm-hero-bg': 'linear-gradient(125deg, #fffdf8, #f3e9d6 64%, #faf4e8)',
      '--fm-quote-bg': 'linear-gradient(140deg, #fbf3e2, #fffdf8)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #fffdf8, #efe6d4 76%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 35%, #f4ebd8, #eee2cb 72%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(255, 253, 248, 0.94), rgba(244, 236, 220, 0.92))',
      '--fm-specular': 'rgba(255, 255, 255, 0.85)',
      '--fm-shadow': '0 12px 30px rgba(72, 50, 20, 0.08)',
    },
  },
  {
    id: 'espresso-leather',
    name: 'Oxford Walnut',
    nameBn: 'অক্সফোর্ড ওয়ালনাট',
    description: 'Rich library walnut wood lit by a warm brass study lamp for late-night reading.',
    descriptionBn: 'রাতের পড়াশোনার জন্য ক্লাসিক লাইব্রেরি কাঠ ও উষ্ণ পিতলের আলো।',
    materialTag: 'Walnut & Brass',
    materialTagBn: 'ওয়ালনাট ও ব্রাস',
    category: 'realistic',
    isLight: false,
    swatches: ['#120d0a', '#211813', '#e5a967'],
    vars: {
      '--fm-bg': '#120d0a',
      '--fm-bg-glow-1': 'rgba(180, 106, 48, 0.3)',
      '--fm-bg-glow-2': 'rgba(120, 72, 42, 0.28)',
      '--fm-sidebar': 'rgba(22, 16, 13, 0.94)',
      '--fm-surface': '#1b130f',
      '--fm-surface-2': '#241a14',
      '--fm-surface-3': '#31231b',
      '--fm-input': '#140e0b',
      '--fm-line': 'rgba(229, 184, 138, 0.14)',
      '--fm-text': '#fbf5ef',
      '--fm-muted': '#b89e8c',
      '--fm-accent': '#e5a967',
      '--fm-accent-strong': '#c87f35',
      '--fm-accent-text': '#1c1008',
      '--fm-accent-soft': 'rgba(229, 169, 103, 0.16)',
      '--fm-cyan': '#93c5fd',
      '--fm-gold': '#f3cf86',
      '--fm-green': '#86efac',
      '--fm-red': '#fca5a5',
      '--fm-hero-bg': 'linear-gradient(125deg, #322218, #1b130f 62%, #291c14)',
      '--fm-quote-bg': 'linear-gradient(140deg, #2e2017, #1b130f)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #302118, #1b130f 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #382418, #120d0a 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(27, 19, 15, 0.94), rgba(38, 27, 21, 0.92))',
      '--fm-specular': 'rgba(255, 240, 224, 0.12)',
      '--fm-shadow': '0 18px 48px rgba(10, 4, 2, 0.5)',
    },
  },
  {
    id: 'arctic-mist',
    name: 'Arctic Titanium',
    nameBn: 'আর্কটিক টাইটেনিয়াম',
    description: 'Deep Nordic fjord slate with mineral glacier ice accents and razor focus clarity.',
    descriptionBn: 'হিমবাহের স্বচ্ছ নীল ও গভীর ফজর্ড স্লেটের প্রিমিয়াম রিয়ালিস্টিক অনুভূতি।',
    materialTag: 'Glacier Slate',
    materialTagBn: 'গ্লেসিয়ার স্লেট',
    category: 'realistic',
    isLight: false,
    swatches: ['#071218', '#0f222c', '#38bdf8'],
    vars: {
      '--fm-bg': '#071218',
      '--fm-bg-glow-1': 'rgba(14, 116, 144, 0.38)',
      '--fm-bg-glow-2': 'rgba(30, 64, 175, 0.25)',
      '--fm-sidebar': 'rgba(9, 22, 29, 0.93)',
      '--fm-surface': '#0d1d26',
      '--fm-surface-2': '#132834',
      '--fm-surface-3': '#193545',
      '--fm-input': '#09151c',
      '--fm-line': 'rgba(148, 210, 236, 0.14)',
      '--fm-text': '#f0f8fc',
      '--fm-muted': '#8eb3c7',
      '--fm-accent': '#54c8f5',
      '--fm-accent-strong': '#0284c7',
      '--fm-accent-text': '#031724',
      '--fm-accent-soft': 'rgba(84, 200, 245, 0.15)',
      '--fm-cyan': '#7dd3fc',
      '--fm-gold': '#f3d085',
      '--fm-green': '#6ee7b7',
      '--fm-red': '#fda4af',
      '--fm-hero-bg': 'linear-gradient(125deg, #143344, #0d1d26 60%, #112a38)',
      '--fm-quote-bg': 'linear-gradient(140deg, #142f3e, #0d1d26)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #163647, #0d1d26 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #13394d, #071218 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(13, 29, 38, 0.93), rgba(19, 40, 52, 0.9))',
      '--fm-specular': 'rgba(224, 247, 255, 0.14)',
      '--fm-shadow': '0 18px 48px rgba(2, 10, 15, 0.46)',
    },
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Premium',
    nameBn: 'মিডনাইট প্রিমিয়াম',
    description: 'Signature deep Midnight Navy workspace crafted for calm, distraction-free study.',
    descriptionBn: 'মনোযোগ ধরে রাখার সিগনেচার ডিপ মিডনাইট নেভি ইন্টারফেস।',
    materialTag: 'Signature Dark',
    materialTagBn: 'সিগনেচার ডার্ক',
    category: 'classic',
    isLight: false,
    swatches: ['#0B1220', '#121D30', '#65D6C4'],
    vars: {
      '--fm-bg': '#0B1220',
      '--fm-bg-glow-1': 'rgba(30, 58, 95, 0.36)',
      '--fm-bg-glow-2': 'rgba(16, 42, 67, 0.28)',
      '--fm-sidebar': 'rgba(12, 20, 34, 0.96)',
      '--fm-surface': '#121D30',
      '--fm-surface-2': '#19263A',
      '--fm-surface-3': '#1E2D44',
      '--fm-input': '#101A2A',
      '--fm-line': 'rgba(148, 163, 184, 0.16)',
      '--fm-text': '#F1F5FA',
      '--fm-muted': '#94A3B8',
      '--fm-accent': '#65D6C4',
      '--fm-accent-strong': '#3EB8A5',
      '--fm-accent-text': '#061519',
      '--fm-accent-soft': 'rgba(101, 214, 196, 0.14)',
      '--fm-cyan': '#8EA9FF',
      '--fm-gold': '#E8C98A',
      '--fm-green': '#5AD8A6',
      '--fm-red': '#F8818E',
      '--fm-hero-bg': 'linear-gradient(135deg, #142238 0%, #121D30 58%, #16263F 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #16243A, #111B2D)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #1A2A42, #101A2A 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #14253D, #0B1220 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(16, 26, 42, 0.94), rgba(25, 38, 58, 0.92))',
      '--fm-specular': 'rgba(241, 245, 250, 0.08)',
      '--fm-shadow': '0 10px 30px rgba(3, 8, 18, 0.34)',
    },
  },
  {
    id: 'apple-light',
    name: 'Apple Light',
    nameBn: 'অ্যাপল লাইট',
    description: 'Clean daylight white and neutral slate with crisp high-contrast legibility.',
    descriptionBn: 'পরিচ্ছন্ন সাদা ও হাই-কনট্রাস্ট দিনের আলোর ইন্টারফেস।',
    materialTag: 'Studio White',
    materialTagBn: 'স্টুডিও হোয়াইট',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(255, 255, 255, 0.94), rgba(244, 246, 250, 0.92))',
      '--fm-specular': 'rgba(255, 255, 255, 0.85)',
      '--fm-shadow': '0 10px 30px rgba(15, 23, 42, 0.06)',
    },
  },
  {
    id: 'warm-paper',
    name: 'Paper / Warm Sepia',
    nameBn: 'পেপার / ওয়ার্ম সেপিয়া',
    description: 'Eye-comfort warm parchment surface crafted for long reading and study sheets.',
    descriptionBn: 'চোখের আরামের জন্য কাগজের মতো উষ্ণ সেপিয়া রিডিং থিম।',
    materialTag: 'Warm Paper',
    materialTagBn: 'ওয়ার্ম পেপার',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(251, 248, 241, 0.95), rgba(242, 234, 218, 0.92))',
      '--fm-specular': 'rgba(255, 255, 255, 0.8)',
      '--fm-shadow': '0 10px 28px rgba(68, 46, 20, 0.08)',
    },
  },
  {
    id: 'ocean-glass',
    name: 'Ocean Glass',
    nameBn: 'ওশান গ্লাস',
    description: 'Deep marine translucency with frosted ice-blue glass surfaces.',
    descriptionBn: 'স্বচ্ছ সামুদ্রিক ফ্রস্টেড গ্লাস ও আইস-ব্লু আভা।',
    materialTag: 'Marine Glass',
    materialTagBn: 'মেরিন গ্লাস',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(10, 31, 50, 0.9), rgba(17, 46, 72, 0.88))',
      '--fm-specular': 'rgba(255, 255, 255, 0.16)',
      '--fm-shadow': '0 18px 48px rgba(2, 12, 22, 0.42)',
    },
  },
  {
    id: 'aurora-purple',
    name: 'Aurora Purple',
    nameBn: 'অরোরা পার্পল',
    description: 'Deep cosmic indigo paired with luminous violet and northern cyan.',
    descriptionBn: 'মহাজাগতিক ইন্ডিগো ও ভায়োলেট আভার রঙিন ডার্ক থিম।',
    materialTag: 'Cosmic Dark',
    materialTagBn: 'কসমিক ডার্ক',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(19, 14, 36, 0.92), rgba(29, 21, 56, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.14)',
      '--fm-shadow': '0 18px 48px rgba(8, 3, 20, 0.45)',
    },
  },
  {
    id: 'emerald-focus',
    name: 'Emerald Focus',
    nameBn: 'এমেরাল্ড ফোকাস',
    description: 'Grounded forest obsidian with restorative mint and jade tones.',
    descriptionBn: 'প্রশান্ত পান্না ও সবুজ ছোঁয়ার ডিপ-ফোকাস থিম।',
    materialTag: 'Jade Obsidian',
    materialTagBn: 'জেড অবসিডিয়ান',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(11, 26, 21, 0.92), rgba(16, 36, 29, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.13)',
      '--fm-shadow': '0 18px 48px rgba(0, 12, 8, 0.45)',
    },
  },
  {
    id: 'warm-sunset',
    name: 'Warm Sunset',
    nameBn: 'ওয়ার্ম সানসেট',
    description: 'Warm espresso mahogany with soft amber and sunset tangerine.',
    descriptionBn: 'সন্ধ্যার মৃদু কমলা ও মেহগনি উষ্ণতার সংমিশ্রণ।',
    materialTag: 'Mahogany Ember',
    materialTagBn: 'মেহগনি এম্বার',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(28, 19, 15, 0.92), rgba(38, 26, 20, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.12)',
      '--fm-shadow': '0 18px 48px rgba(15, 6, 2, 0.48)',
    },
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Neon',
    nameBn: 'সাইবার নিওন',
    description: 'High-contrast obsidian slate with razor-sharp electric cyan accents.',
    descriptionBn: 'হাই-কনট্রাস্ট স্লেট ও ধারালো ইলেকট্রিক সায়ান লুক।',
    materialTag: 'Electric Slate',
    materialTagBn: 'ইলেকট্রিক স্লেট',
    category: 'classic',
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
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(11, 16, 30, 0.93), rgba(16, 22, 41, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.14)',
      '--fm-shadow': '0 18px 48px rgba(0, 0, 0, 0.55)',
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
    doodlePattern?: boolean;
    doodleOpacity?: number;
  }
): void {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES.find((t) => t.id === 'midnight-blue') ?? THEMES[0];
  const root = document.documentElement;
  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  if (opts?.autoSalahSky && opts?.salahSettings && !theme.hasDoodle) {
    const sky = resolveSalahSkyPhase(new Date(), opts.salahSettings, opts.skyPhaseOverride ?? 'auto');
    root.style.setProperty('--fm-bg-glow-1', theme.isLight ? sky.glow1Light : sky.glow1Dark);
    root.style.setProperty('--fm-bg-glow-2', theme.isLight ? sky.glow2Light : sky.glow2Dark);
  }

  if (opts?.customAccentHex && /^#[0-9a-fA-F]{6}$/.test(opts.customAccentHex)) {
    root.style.setProperty('--fm-accent', opts.customAccentHex);
    root.style.setProperty('--fm-accent-strong', opts.customAccentHex);
  }

  const showDoodle = Boolean(opts?.doodlePattern ?? theme.hasDoodle);
  const opacity = typeof opts?.doodleOpacity === 'number' ? opts.doodleOpacity : 0.22;
  root.style.setProperty(
    '--fm-doodle-pattern',
    theme.isLight
      ? buildStudyDoodleSvgUri('#7A664D', opacity)
      : buildStudyDoodleSvgUri('#FFFFFF', Math.min(0.35, opacity * 0.9))
  );
  root.classList.toggle('fm-doodle-bg', showDoodle);
  root.classList.toggle('fm-light-theme', theme.isLight);
  root.classList.toggle('fm-reduced-motion', Boolean(opts?.reducedMotion));
  root.classList.toggle('fm-high-contrast', Boolean(opts?.highContrast));
  root.classList.toggle('fm-font-large', opts?.fontScale === 'large');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme.vars['--fm-bg']);
  }
}
