import type { BackgroundEffectType, SalahSettings, SkyPhase, ThemeId } from '../types';
import { computeSalahTimes } from '../utils/salah';

export type ThemeCategory = 'studio' | 'classic';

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
  defaultEffect: Exclude<BackgroundEffectType, 'auto'>;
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

export const LIGHT_STUDY_DOODLE_URI = buildStudyDoodleSvgUri('#7A664D', 0.24);
export const DARK_STUDY_DOODLE_URI = buildStudyDoodleSvgUri('#FFFFFF', 0.16);

export const THEMES: ThemeDefinition[] = [
  // =========================================================================
  // THEME STUDIO — 7 SIGNATURE ATMOSPHERIC THEMES
  // =========================================================================
  {
    id: 'midnight-blue',
    name: 'Midnight Premium',
    nameBn: 'মিডনাইট প্রিমিয়াম',
    description: 'Signature deep sapphire Midnight Navy workspace crafted for calm, distraction-free study.',
    descriptionBn: 'মনোযোগ ধরে রাখার সিগনেচার ডিপ স্যাফায়ার মিডনাইট নেভি ইন্টারফেস।',
    materialTag: 'Signature Navy',
    materialTagBn: 'সিগনেচার নেভি',
    category: 'studio',
    isLight: false,
    defaultEffect: 'cursor-glow',
    swatches: ['#070D19', '#0F192A', '#5EEAD4'],
    vars: {
      '--fm-bg': '#070D19',
      '--fm-bg-glow-1': 'rgba(56, 189, 248, 0.16)',
      '--fm-bg-glow-2': 'rgba(16, 185, 129, 0.14)',
      '--fm-bg-glow-3': 'rgba(139, 92, 246, 0.13)',
      '--fm-sidebar': 'rgba(9, 15, 28, 0.97)',
      '--fm-surface': '#0F192A',
      '--fm-surface-2': '#152339',
      '--fm-surface-3': '#1D2F4A',
      '--fm-input': '#0B1322',
      '--fm-line': 'rgba(148, 174, 214, 0.14)',
      '--fm-text': '#F3F7FD',
      '--fm-muted': '#92A6C0',
      '--fm-accent': '#5EEAD4',
      '--fm-accent-strong': '#14B8A6',
      '--fm-accent-text': '#041A18',
      '--fm-accent-soft': 'rgba(94, 234, 212, 0.14)',
      '--fm-spotlight-color': 'rgba(94, 234, 212, 0.08)',
      '--fm-cyan': '#7DD3FC',
      '--fm-violet': '#A78BFA',
      '--fm-gold': '#F2D089',
      '--fm-green': '#4ADE80',
      '--fm-red': '#FB7185',
      '--fm-hero-bg': 'linear-gradient(135deg, #13223B 0%, #0E1829 52%, #192242 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #122036, #0D1625)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #1A2D49, #0B1322 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #12233E, #070D19 70%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(13, 22, 38, 0.96), rgba(21, 35, 57, 0.94))',
      '--fm-specular': 'rgba(241, 245, 250, 0.08)',
      '--fm-shadow': '0 14px 36px rgba(2, 6, 16, 0.42)',
    },
  },
  {
    id: 'aurora-dreams',
    name: 'Aurora Dreams',
    nameBn: 'অরোরা ড্রিমস',
    description: 'Vibrant Nordic twilight sky with flowing emerald and violet aurora ribbons.',
    descriptionBn: 'নর্দান লাইটস সবুজ ও ভায়োলেট আভাময় উজ্জ্বল রাতের প্রিমিয়াম থিম।',
    materialTag: 'Aurora Borealis',
    materialTagBn: 'অরোরা মোশন',
    category: 'studio',
    isLight: false,
    defaultEffect: 'aurora',
    swatches: ['#100E2B', '#1C1844', '#34F5C5'],
    vars: {
      '--fm-bg': '#100E2B',
      '--fm-bg-glow-1': 'rgba(52, 245, 197, 0.28)',
      '--fm-bg-glow-2': 'rgba(168, 85, 247, 0.36)',
      '--fm-bg-glow-3': 'rgba(56, 189, 248, 0.2)',
      '--fm-sidebar': 'rgba(15, 12, 38, 0.95)',
      '--fm-surface': '#1B1740',
      '--fm-surface-2': '#252052',
      '--fm-surface-3': '#302968',
      '--fm-input': '#141133',
      '--fm-line': 'rgba(167, 139, 250, 0.24)',
      '--fm-text': '#F6F3FF',
      '--fm-muted': '#B2A8D8',
      '--fm-accent': '#34F5C5',
      '--fm-accent-strong': '#0EA5A4',
      '--fm-accent-text': '#041C1A',
      '--fm-accent-soft': 'rgba(52, 245, 197, 0.16)',
      '--fm-spotlight-color': 'rgba(168, 85, 247, 0.10)',
      '--fm-cyan': '#C084FC',
      '--fm-gold': '#F6D38A',
      '--fm-green': '#4ADE80',
      '--fm-red': '#FB7185',
      '--fm-hero-bg': 'linear-gradient(135deg, #16314A 0%, #1F1B4A 52%, #361C5E 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #221C4D, #151234)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #2B2460, #141133 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #261C54, #100E2B 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(27, 23, 64, 0.95), rgba(45, 34, 86, 0.92))',
      '--fm-specular': 'rgba(220, 200, 255, 0.14)',
      '--fm-shadow': '0 14px 36px rgba(10, 4, 28, 0.46)',
    },
  },
  {
    id: 'winter-atmosphere',
    name: 'Winter Atmosphere',
    nameBn: 'উইন্টার অ্যাটমোস্ফিয়ার',
    description: 'Crisp frosted arctic slate-blue with glacier glass surfaces and interactive snowfall.',
    descriptionBn: 'হিমবাহের স্নিগ্ধ নীল ফ্রস্টেড গ্লাস ও ইন্টারঅ্যাকটিভ তুষারপাতের পরিবেশ।',
    materialTag: 'Glacier Frost',
    materialTagBn: 'গ্লেসিয়ার ফ্রস্ট',
    category: 'studio',
    isLight: false,
    defaultEffect: 'snowfall',
    swatches: ['#0E1F30', '#18324C', '#7DD3FC'],
    vars: {
      '--fm-bg': '#0E1F30',
      '--fm-bg-glow-1': 'rgba(125, 211, 252, 0.30)',
      '--fm-bg-glow-2': 'rgba(186, 230, 253, 0.22)',
      '--fm-bg-glow-3': 'rgba(14, 165, 233, 0.18)',
      '--fm-sidebar': 'rgba(13, 28, 44, 0.94)',
      '--fm-surface': '#18324C',
      '--fm-surface-2': '#1F3F5E',
      '--fm-surface-3': '#274E73',
      '--fm-input': '#12263B',
      '--fm-line': 'rgba(186, 230, 253, 0.24)',
      '--fm-text': '#F2FAFF',
      '--fm-muted': '#A5C4DC',
      '--fm-accent': '#7DD3FC',
      '--fm-accent-strong': '#0284C7',
      '--fm-accent-text': '#061B2A',
      '--fm-accent-soft': 'rgba(125, 211, 252, 0.18)',
      '--fm-spotlight-color': 'rgba(186, 230, 253, 0.10)',
      '--fm-cyan': '#BAE6FD',
      '--fm-gold': '#F2D594',
      '--fm-green': '#6EE7B7',
      '--fm-red': '#FCA5A5',
      '--fm-hero-bg': 'linear-gradient(135deg, #1E3E5C 0%, #18324C 56%, #244C70 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #1E3C58, #14293E)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #234768, #13283D 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #1C3E5E, #0E1F30 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(24, 50, 76, 0.94), rgba(31, 63, 94, 0.92))',
      '--fm-specular': 'rgba(224, 242, 254, 0.20)',
      '--fm-shadow': '0 14px 36px rgba(4, 16, 28, 0.42)',
    },
  },
  {
    id: 'cosmic-universe',
    name: 'Cosmic Universe',
    nameBn: 'কসমিক ইউনিভার্স',
    description: 'Deep royal-indigo nebula sky accented with starlight blue, nebula gold, and meteors.',
    descriptionBn: 'মহাকাশের গভীর নীলাভ-বেগুনি নেবুলা, তারা ও উল্কাপাতের প্রিমিয়াম থিম।',
    materialTag: 'Deep Space',
    materialTagBn: 'ডিপ স্পেস',
    category: 'studio',
    isLight: false,
    defaultEffect: 'shooting-stars',
    swatches: ['#0B0820', '#18143B', '#93C5FD'],
    vars: {
      '--fm-bg': '#0B0820',
      '--fm-bg-glow-1': 'rgba(99, 102, 241, 0.34)',
      '--fm-bg-glow-2': 'rgba(236, 72, 153, 0.18)',
      '--fm-bg-glow-3': 'rgba(56, 189, 248, 0.20)',
      '--fm-sidebar': 'rgba(11, 8, 30, 0.95)',
      '--fm-surface': '#161336',
      '--fm-surface-2': '#1F1B49',
      '--fm-surface-3': '#2A245E',
      '--fm-input': '#100D28',
      '--fm-line': 'rgba(165, 180, 252, 0.22)',
      '--fm-text': '#F4F5FF',
      '--fm-muted': '#A0A7D4',
      '--fm-accent': '#8AB4F8',
      '--fm-accent-strong': '#4F46E5',
      '--fm-accent-text': '#060E26',
      '--fm-accent-soft': 'rgba(138, 180, 248, 0.17)',
      '--fm-spotlight-color': 'rgba(99, 102, 241, 0.11)',
      '--fm-cyan': '#7DD3FC',
      '--fm-gold': '#F6C177',
      '--fm-green': '#5AD8A6',
      '--fm-red': '#FB7185',
      '--fm-hero-bg': 'linear-gradient(135deg, #1E1A4D 0%, #161336 52%, #2B174A 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #1D1847, #110E2A)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #231E54, #0F0C24 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #1F194C, #0B0820 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(22, 19, 54, 0.95), rgba(35, 29, 76, 0.92))',
      '--fm-specular': 'rgba(224, 231, 255, 0.12)',
      '--fm-shadow': '0 14px 38px rgba(4, 2, 18, 0.50)',
    },
  },
  {
    id: 'cyber-matrix',
    name: 'Cyber Matrix',
    nameBn: 'সাইবার ম্যাট্রিক্স',
    description: 'High-contrast obsidian-emerald precision interface with electric teal highlights and grid flow.',
    descriptionBn: 'হাই-কনট্রাস্ট অবসিডিয়ান-এমেরাল্ড গ্রিড ফিনিশ ও ইলেকট্রিক টিল অ্যাকসেন্ট।',
    materialTag: 'Precision Grid',
    materialTagBn: 'প্রিসিশন গ্রিড',
    category: 'studio',
    isLight: false,
    defaultEffect: 'geometric',
    swatches: ['#04120F', '#0B221D', '#10F5A0'],
    vars: {
      '--fm-bg': '#04120F',
      '--fm-bg-glow-1': 'rgba(16, 245, 160, 0.22)',
      '--fm-bg-glow-2': 'rgba(0, 229, 255, 0.20)',
      '--fm-bg-glow-3': 'rgba(5, 150, 105, 0.24)',
      '--fm-sidebar': 'rgba(5, 18, 15, 0.96)',
      '--fm-surface': '#0A221D',
      '--fm-surface-2': '#0F3028',
      '--fm-surface-3': '#154035',
      '--fm-input': '#061814',
      '--fm-line': 'rgba(16, 245, 160, 0.24)',
      '--fm-text': '#E9FFF7',
      '--fm-muted': '#7EB8A8',
      '--fm-accent': '#10F5A0',
      '--fm-accent-strong': '#059669',
      '--fm-accent-text': '#021A12',
      '--fm-accent-soft': 'rgba(16, 245, 160, 0.16)',
      '--fm-spotlight-color': 'rgba(16, 245, 160, 0.09)',
      '--fm-cyan': '#00E5FF',
      '--fm-gold': '#F0D06E',
      '--fm-green': '#34F5A4',
      '--fm-red': '#FB7185',
      '--fm-hero-bg': 'linear-gradient(135deg, #0D332B 0%, #0A221D 58%, #0B2E38 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #0E2B25, #071915)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #11352D, #061814 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #0C3028, #04120F 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(10, 34, 29, 0.95), rgba(15, 48, 40, 0.93))',
      '--fm-specular': 'rgba(110, 255, 200, 0.12)',
      '--fm-shadow': '0 14px 36px rgba(1, 10, 8, 0.50)',
    },
  },
  {
    id: 'enchanted-forest',
    name: 'Enchanted Forest',
    nameBn: 'এনচ্যান্টেড ফরেস্ট',
    description: 'Lush deep cedar-pine woodland illuminated by warm drifting fireflies.',
    descriptionBn: 'প্রাকৃতিক গভীর সবুজ সিডার অরণ্য ও সোনালি জোনাকি আলোর প্রশান্ত পরিবেশ।',
    materialTag: 'Cedar & Fireflies',
    materialTagBn: 'সিডার ও জোনাকি',
    category: 'studio',
    isLight: false,
    defaultEffect: 'fireflies',
    swatches: ['#091A13', '#132C21', '#6EE7B7'],
    vars: {
      '--fm-bg': '#091A13',
      '--fm-bg-glow-1': 'rgba(16, 185, 129, 0.30)',
      '--fm-bg-glow-2': 'rgba(234, 179, 8, 0.14)',
      '--fm-bg-glow-3': 'rgba(21, 128, 61, 0.28)',
      '--fm-sidebar': 'rgba(8, 25, 18, 0.95)',
      '--fm-surface': '#132C21',
      '--fm-surface-2': '#1A3B2C',
      '--fm-surface-3': '#224C39',
      '--fm-input': '#0C2118',
      '--fm-line': 'rgba(110, 231, 183, 0.22)',
      '--fm-text': '#EFFCF5',
      '--fm-muted': '#96C2AE',
      '--fm-accent': '#6EE7B7',
      '--fm-accent-strong': '#10B981',
      '--fm-accent-text': '#041C13',
      '--fm-accent-soft': 'rgba(110, 231, 183, 0.16)',
      '--fm-spotlight-color': 'rgba(110, 231, 183, 0.09)',
      '--fm-cyan': '#7DD3FC',
      '--fm-gold': '#FDE047',
      '--fm-green': '#4ADE80',
      '--fm-red': '#FDA4AF',
      '--fm-hero-bg': 'linear-gradient(135deg, #1B4230 0%, #132C21 58%, #1F3D24 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #1A3A2C, #0F231A)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #1E4433, #0E2219 74%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #183E2D, #091A13 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(19, 44, 33, 0.95), rgba(26, 59, 44, 0.93))',
      '--fm-specular': 'rgba(209, 250, 229, 0.12)',
      '--fm-shadow': '0 14px 36px rgba(2, 14, 8, 0.44)',
    },
  },
  {
    id: 'neural-network',
    name: 'Neural Network',
    nameBn: 'নিউরাল নেটওয়ার্ক',
    description: 'Vibrant cobalt-indigo intelligence studio with luminous interconnected synapse nodes.',
    descriptionBn: 'আধুনিক কোবাল্ট-ইন্ডিগো স্টুডিও ও সূক্ষ্ম সংযুক্ত নিউরাল নেটওয়ার্ক গ্রাফ।',
    materialTag: 'Synapse Mesh',
    materialTagBn: 'সিন্যাপ্স মেশ',
    category: 'studio',
    isLight: false,
    defaultEffect: 'neural',
    swatches: ['#0C1226', '#162040', '#818CF8'],
    vars: {
      '--fm-bg': '#0C1226',
      '--fm-bg-glow-1': 'rgba(99, 102, 241, 0.34)',
      '--fm-bg-glow-2': 'rgba(34, 211, 238, 0.24)',
      '--fm-bg-glow-3': 'rgba(59, 130, 246, 0.20)',
      '--fm-sidebar': 'rgba(11, 17, 36, 0.95)',
      '--fm-surface': '#162040',
      '--fm-surface-2': '#1E2B54',
      '--fm-surface-3': '#27376B',
      '--fm-input': '#101832',
      '--fm-line': 'rgba(129, 140, 248, 0.24)',
      '--fm-text': '#F1F5FF',
      '--fm-muted': '#9BAAD4',
      '--fm-accent': '#818CF8',
      '--fm-accent-strong': '#4F46E5',
      '--fm-accent-text': '#080E26',
      '--fm-accent-soft': 'rgba(129, 140, 248, 0.18)',
      '--fm-spotlight-color': 'rgba(34, 211, 238, 0.09)',
      '--fm-cyan': '#22D3EE',
      '--fm-gold': '#E8C98A',
      '--fm-green': '#5AD8A6',
      '--fm-red': '#F8818E',
      '--fm-hero-bg': 'linear-gradient(135deg, #1E2C59 0%, #162040 58%, #1A2F58 100%)',
      '--fm-quote-bg': 'linear-gradient(145deg, #1C2950, #121B36)',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #223261, #111936 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #1D2B57, #0C1226 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(22, 32, 64, 0.95), rgba(30, 43, 84, 0.92))',
      '--fm-specular': 'rgba(224, 231, 255, 0.13)',
      '--fm-shadow': '0 14px 36px rgba(4, 8, 22, 0.44)',
    },
  },

  // =========================================================================
  // 6 MOST-WANTED CURATED CLASSIC THEMES
  // =========================================================================
  {
    id: 'doodle-cream',
    name: 'Study Doodle · Cream',
    nameBn: 'স্টাডি ডুডল · ক্রিম লাইট',
    description: 'Seamless study & productivity doodle canvas on warm cream with crisp solid white cards.',
    descriptionBn: 'হালকা ক্রিম ব্যাকগ্রাউন্ডে বই, ঘড়ি ও কলমের ডুডল আর্ট এবং উজ্জ্বল সাদা কার্ড।',
    materialTag: 'Doodle Cream',
    materialTagBn: 'ডুডল ক্রিম',
    category: 'classic',
    isLight: true,
    hasDoodle: true,
    defaultEffect: 'none',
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
    description: 'Deep charcoal dark mode layered with subtle white study doodles and solid slate cards.',
    descriptionBn: 'গভীর চারকোল ব্যাকগ্রাউন্ডে সূক্ষ্ম সাদা স্টাডি ডুডল এবং সলিড ডার্ক কার্ড।',
    materialTag: 'Doodle Dark',
    materialTagBn: 'ডুডল ডার্ক',
    category: 'classic',
    isLight: false,
    hasDoodle: true,
    defaultEffect: 'none',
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
      '--fm-shadow': '0 14px 34px rgba(0, 0, 0, 0.44)',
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
    defaultEffect: 'none',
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
    id: 'royal-madinah',
    name: 'Madinah Travertine',
    nameBn: 'মদিনা ট্র্যাভার্‌টিন',
    description: 'Sunlit natural ivory marble stone paired with brushed antique brass and deep teal.',
    descriptionBn: 'প্রশান্ত আইভরি পাথর, সোনালি ব্রাশড পিতল ও গভীর টিল রঙের মেলবন্ধন।',
    materialTag: 'Ivory Stone',
    materialTagBn: 'আইভরি মার্বেল',
    category: 'classic',
    isLight: true,
    defaultEffect: 'none',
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
    id: 'obsidian-graphite',
    name: 'Obsidian Graphite',
    nameBn: 'অবসিডিয়ান গ্রাফাইট',
    description: 'Anodized space-black titanium aluminum with crisp steel-blue legibility.',
    descriptionBn: 'অ্যানোডাইজড স্পেস-ব্ল্যাক টাইটেনিয়াম ফিনিশ ও স্টিল-ব্লু অ্যাকসেন্ট।',
    materialTag: 'Titanium Matte',
    materialTagBn: 'টাইটেনিয়াম ম্যাট',
    category: 'classic',
    isLight: false,
    defaultEffect: 'cosmic',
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
      '--fm-shadow': '0 14px 36px rgba(0, 0, 0, 0.42)',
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
    defaultEffect: 'rain',
    swatches: ['#061523', '#0e283f', '#38bdf8'],
    vars: {
      '--fm-bg': '#061523',
      '--fm-bg-glow-1': 'rgba(14, 116, 144, 0.45)',
      '--fm-bg-glow-2': 'rgba(3, 105, 161, 0.35)',
      '--fm-sidebar': 'rgba(8, 25, 42, 0.84)',
      '--fm-surface': 'rgba(13, 35, 56, 0.82)',
      '--fm-surface-2': 'rgba(18, 46, 73, 0.82)',
      '--fm-surface-3': 'rgba(24, 59, 92, 0.85)',
      '--fm-input': 'rgba(7, 23, 38, 0.88)',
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
        'linear-gradient(115deg, rgba(16, 61, 94, 0.88), rgba(11, 40, 66, 0.88) 58%, rgba(16, 52, 82, 0.88))',
      '--fm-quote-bg': 'linear-gradient(140deg, rgba(20, 56, 86, 0.85), rgba(12, 34, 54, 0.88))',
      '--fm-ring-inner': 'radial-gradient(circle at 50% 35%, #123859, #091e32 72%)',
      '--fm-overlay-bg': 'radial-gradient(ellipse at 50% 40%, #10426b, #061523 68%)',
      '--fm-pill-bg': 'linear-gradient(135deg, rgba(10, 31, 50, 0.92), rgba(17, 46, 72, 0.9))',
      '--fm-specular': 'rgba(255, 255, 255, 0.16)',
      '--fm-shadow': '0 14px 36px rgba(2, 12, 22, 0.42)',
    },
  },
];

const LEGACY_THEME_MAP: Record<string, ThemeId> = {
  'nordic-slate': 'apple-light',
  'warm-paper': 'doodle-cream',
  'matcha-botanical': 'enchanted-forest',
  'emerald-focus': 'enchanted-forest',
  'espresso-leather': 'royal-madinah',
  'warm-sunset': 'royal-madinah',
  'arctic-mist': 'winter-atmosphere',
  'aurora-purple': 'aurora-dreams',
  'cyber-neon': 'cyber-matrix',
};

export function resolveThemeDefinition(themeId: string | undefined): ThemeDefinition {
  const mappedId = (themeId && LEGACY_THEME_MAP[themeId]) || themeId;
  return (
    THEMES.find((t) => t.id === mappedId) ??
    THEMES.find((t) => t.id === 'midnight-blue') ??
    THEMES[0]
  );
}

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
  const theme = resolveThemeDefinition(themeId);
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  root.style.colorScheme = theme.isLight ? 'light' : 'dark';

  // Reset optional glow/spotlight vars so stale theme values never bleed over
  root.style.setProperty('--fm-bg-glow-3', 'transparent');
  root.style.setProperty(
    '--fm-spotlight-color',
    theme.isLight ? 'rgba(15, 23, 42, 0.04)' : 'rgba(101, 214, 196, 0.07)'
  );

  Object.entries(theme.vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  // Preserve each Studio Theme's signature sky atmosphere! Only apply Salah sky glow
  // when the user is on Midnight Premium OR explicitly overrides the sky phase manually.
  const explicitSkyOverride = opts?.skyPhaseOverride && opts.skyPhaseOverride !== 'auto';
  if (
    opts?.autoSalahSky &&
    opts?.salahSettings &&
    !theme.hasDoodle &&
    (theme.id === 'midnight-blue' || explicitSkyOverride)
  ) {
    const sky = resolveSalahSkyPhase(new Date(), opts.salahSettings, opts.skyPhaseOverride ?? 'auto');
    root.style.setProperty('--fm-bg-glow-1', theme.isLight ? sky.glow1Light : sky.glow1Dark);
    root.style.setProperty('--fm-bg-glow-2', theme.isLight ? sky.glow2Light : sky.glow2Dark);
  }

  if (opts?.customAccentHex && /^#[0-9a-fA-F]{6}$/.test(opts.customAccentHex)) {
    const hex = opts.customAccentHex;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    root.style.setProperty('--fm-accent', hex);
    root.style.setProperty('--fm-accent-strong', hex);
    root.style.setProperty('--fm-accent-soft', `rgba(${r}, ${g}, ${b}, 0.16)`);
    root.style.setProperty('--fm-spotlight-color', `rgba(${r}, ${g}, ${b}, 0.09)`);
  }

  const showDoodle = Boolean(
    opts?.doodlePattern !== undefined ? opts.doodlePattern : theme.hasDoodle
  );
  const rawOpacity = typeof opts?.doodleOpacity === 'number' ? opts.doodleOpacity : 0.22;
  const effectiveOpacity = theme.hasDoodle
    ? rawOpacity
    : Math.min(0.11, rawOpacity * 0.45);
  root.style.setProperty(
    '--fm-doodle-pattern',
    theme.isLight
      ? buildStudyDoodleSvgUri('#7A664D', effectiveOpacity)
      : buildStudyDoodleSvgUri('#FFFFFF', effectiveOpacity)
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
