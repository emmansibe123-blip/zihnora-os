import type { AcademicLevel, AcademicMode, FocusmateState } from '../types';
import { calculateStreak, createEmptySalahLog, getDateKey } from '../utils/storage';

export interface SyllabusPresetItem {
  subject: string;
  chapterName: string;
  lecturesTotal: number;
  lectureAvgMinutes: number;
}

export const JUNIOR_PRESET_CHAPTERS: SyllabusPresetItem[] = [
  { subject: 'Science', chapterName: 'Scientific Process, Cell & Living Organisms (কোষ ও জীবজগৎ)', lecturesTotal: 8, lectureAvgMinutes: 35 },
  { subject: 'Science', chapterName: 'Force, Energy & Simple Machines (বল ও শক্তি)', lecturesTotal: 8, lectureAvgMinutes: 35 },
  { subject: 'Science', chapterName: 'Matter, Atoms & Acids-Bases (পদার্থ ও অম্ল-ক্ষার)', lecturesTotal: 9, lectureAvgMinutes: 40 },
  { subject: 'Mathematics', chapterName: 'Patterns, Fractions & Ratio-Proportion (প্যাটার্ন ও অনুপাত)', lecturesTotal: 10, lectureAvgMinutes: 40 },
  { subject: 'Mathematics', chapterName: 'Algebraic Expressions & Equations (বীজগাণিতিক রাশি)', lecturesTotal: 12, lectureAvgMinutes: 40 },
  { subject: 'Mathematics', chapterName: 'Geometry: Triangles, Quadrilaterals & Circles (জ্যামিতি)', lecturesTotal: 10, lectureAvgMinutes: 40 },
  { subject: 'English', chapterName: 'Parts of Speech, Tense & Voice Transformation', lecturesTotal: 10, lectureAvgMinutes: 35 },
  { subject: 'ICT', chapterName: 'Computer Basics, Internet & Safe Digital World', lecturesTotal: 6, lectureAvgMinutes: 30 },
  { subject: 'Bangla', chapterName: 'ব্যাকরণ: সন্ধি, সমাস, উপসর্গ ও ভাবসম্প্রসারণ', lecturesTotal: 8, lectureAvgMinutes: 35 },
];

export const SSC_PRESET_CHAPTERS: SyllabusPresetItem[] = [
  { subject: 'Physics', chapterName: 'Physical Quantities, Motion & Force (গতি ও বল)', lecturesTotal: 12, lectureAvgMinutes: 45 },
  { subject: 'Physics', chapterName: 'Work, Power, Energy & Pressure (কাজ, শক্তি ও চাপ)', lecturesTotal: 10, lectureAvgMinutes: 45 },
  { subject: 'Physics', chapterName: 'Reflection, Refraction & Electricity (আলোক ও তড়িৎ)', lecturesTotal: 14, lectureAvgMinutes: 45 },
  { subject: 'Chemistry', chapterName: 'Structure of Matter & Periodic Table (পদার্থের গঠন ও পর্যায় সারণি)', lecturesTotal: 12, lectureAvgMinutes: 45 },
  { subject: 'Chemistry', chapterName: 'Chemical Bonds, Mole Concept & Equations (রাসায়নিক বন্ধন ও মোল)', lecturesTotal: 12, lectureAvgMinutes: 50 },
  { subject: 'Chemistry', chapterName: 'Mineral Resources & Hydrocarbons (হাইড্রোকার্বন)', lecturesTotal: 10, lectureAvgMinutes: 45 },
  { subject: 'Biology', chapterName: 'Bioenergetics, Transport & Coordination (জীবনীশক্তি ও পরিবহন)', lecturesTotal: 12, lectureAvgMinutes: 45 },
  { subject: 'Higher Mathematics', chapterName: 'Sets, Trigonometry & Coordinate Geometry (ত্রিকোণমিতি ও জ্যামিতি)', lecturesTotal: 14, lectureAvgMinutes: 50 },
  { subject: 'English', chapterName: 'SSC Grammar: Narration, Tag Questions, Completing Sentences', lecturesTotal: 10, lectureAvgMinutes: 40 },
  { subject: 'ICT', chapterName: 'ICT in Society, Multimedia, Spreadsheet & Troubleshooting', lecturesTotal: 8, lectureAvgMinutes: 35 },
];

export const HSC_PRESET_CHAPTERS: SyllabusPresetItem[] = [
  { subject: 'Physics', chapterName: 'Vector & Kinematics (ভেক্টর ও গতিবিদ্যা)', lecturesTotal: 12, lectureAvgMinutes: 50 },
  { subject: 'Physics', chapterName: 'Newtonian Mechanics (নিউটনীয় বলবিদ্যা)', lecturesTotal: 14, lectureAvgMinutes: 55 },
  { subject: 'Physics', chapterName: 'Work, Power & Energy (কাজ, ক্ষমতা ও শক্তি)', lecturesTotal: 9, lectureAvgMinutes: 50 },
  { subject: 'Physics', chapterName: 'Thermodynamics & Waves (তাপগতিবিদ্যা)', lecturesTotal: 11, lectureAvgMinutes: 50 },
  { subject: 'Physics', chapterName: 'Electrostatics & Current Electricity', lecturesTotal: 15, lectureAvgMinutes: 55 },
  { subject: 'Chemistry', chapterName: 'Qualitative & Periodic Chemistry (গুণগত রসায়ন)', lecturesTotal: 14, lectureAvgMinutes: 50 },
  { subject: 'Chemistry', chapterName: 'Chemical Changes & Equilibrium (রাসায়নিক পরিবর্তন)', lecturesTotal: 12, lectureAvgMinutes: 55 },
  { subject: 'Chemistry', chapterName: 'Organic Chemistry (জৈব রসায়ন)', lecturesTotal: 22, lectureAvgMinutes: 60 },
  { subject: 'Higher Math', chapterName: 'Matrix & Determinant (ম্যাট্রিক্স ও নির্ণায়ক)', lecturesTotal: 8, lectureAvgMinutes: 45 },
  { subject: 'Higher Math', chapterName: 'Straight Lines & Circles (সরলরেখা ও বৃত্ত)', lecturesTotal: 14, lectureAvgMinutes: 50 },
  { subject: 'Higher Math', chapterName: 'Differentiation & Integration (ক্যালকুলাস)', lecturesTotal: 20, lectureAvgMinutes: 55 },
  { subject: 'Biology', chapterName: 'Cell & Its Structure (কোষ ও এর গঠন)', lecturesTotal: 10, lectureAvgMinutes: 45 },
  { subject: 'Biology', chapterName: 'Human Physiology: Digestion & Blood', lecturesTotal: 12, lectureAvgMinutes: 50 },
  { subject: 'English', chapterName: 'Grammar Transformation, Modifiers & Connectors', lecturesTotal: 10, lectureAvgMinutes: 40 },
  { subject: 'ICT', chapterName: 'Number System, Digital Logic & HTML/C', lecturesTotal: 12, lectureAvgMinutes: 45 },
];

export const MEDICAL_PRESET_CHAPTERS: SyllabusPresetItem[] = [
  { subject: 'Biology', chapterName: 'Botany: Cell, Cell Division & Plant Physiology', lecturesTotal: 16, lectureAvgMinutes: 50 },
  { subject: 'Biology', chapterName: 'Zoology: Animal Diversity & Classification', lecturesTotal: 12, lectureAvgMinutes: 50 },
  { subject: 'Biology', chapterName: 'Zoology: Human Digestion, Circulation & Respiration', lecturesTotal: 18, lectureAvgMinutes: 55 },
  { subject: 'Biology', chapterName: 'Zoology: Nervous System, Genetics & Evolution', lecturesTotal: 14, lectureAvgMinutes: 55 },
  { subject: 'Chemistry', chapterName: 'Inorganic & Periodic Properties (1st Paper)', lecturesTotal: 14, lectureAvgMinutes: 50 },
  { subject: 'Chemistry', chapterName: 'Quantitative, Electrochemistry & Environmental Chem', lecturesTotal: 14, lectureAvgMinutes: 50 },
  { subject: 'Chemistry', chapterName: 'Organic Reagents, Isomerism & Biomolecules', lecturesTotal: 18, lectureAvgMinutes: 55 },
  { subject: 'Physics', chapterName: 'Mechanics, Gravitation & Properties of Matter', lecturesTotal: 12, lectureAvgMinutes: 45 },
  { subject: 'Physics', chapterName: 'Optics, Waves & Modern Physics (Medical Core)', lecturesTotal: 14, lectureAvgMinutes: 45 },
  { subject: 'English', chapterName: 'Medical Admission Grammar, Vocabulary & Idioms', lecturesTotal: 12, lectureAvgMinutes: 40 },
  { subject: 'General Knowledge', chapterName: 'Bangladesh Liberation War, Geography & Current Affairs', lecturesTotal: 10, lectureAvgMinutes: 35 },
];

export function getPresetChaptersForLevel(level: AcademicLevel): SyllabusPresetItem[] {
  if (level === 'junior') return JUNIOR_PRESET_CHAPTERS;
  if (level === 'ssc') return SSC_PRESET_CHAPTERS;
  if (level === 'admission') return MEDICAL_PRESET_CHAPTERS;
  return HSC_PRESET_CHAPTERS;
}

export function getPresetChaptersForMode(mode: AcademicMode): SyllabusPresetItem[] {
  if (mode === 'junior') return JUNIOR_PRESET_CHAPTERS;
  if (mode === 'ssc') return SSC_PRESET_CHAPTERS;
  if (mode === 'medical' || mode === 'admission') return MEDICAL_PRESET_CHAPTERS;
  return HSC_PRESET_CHAPTERS;
}

export interface PracticeMCQItem {
  id: string;
  mode: 'junior' | 'ssc' | 'hsc' | 'medical' | 'admission';
  subject: string;
  topic: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const PRACTICE_MCQ_BANK: PracticeMCQItem[] = [
  {
    id: 'mcq-jr-1',
    mode: 'junior',
    subject: 'Science',
    topic: 'Cell & Organisms',
    question: 'উদ্ভিদ কোষে সালোকসংশ্লেষণ প্রক্রিয়ায় খাদ্য তৈরির প্রধান অঙ্গাণু কোনটি?',
    options: ['মাইটোকন্ড্রিয়া', 'ক্লোরোপ্লাস্ট', 'রাইবোজোম', 'গলগি বডি'],
    correctIndex: 1,
    explanation: 'ক্লোরোপ্লাস্টের ক্লোরোফিল সূর্যালোক শোষণ করে উদ্ভিদের জন্য শর্করা জাতীয় খাদ্য তৈরি করে।',
  },
  {
    id: 'mcq-jr-2',
    mode: 'junior',
    subject: 'Mathematics',
    topic: 'Algebra',
    question: 'যদি a + b = 7 এবং ab = 10 হয়, তবে a² + b² এর মান কত?',
    options: ['19', '29', '39', '49'],
    correctIndex: 1,
    explanation: 'a² + b² = (a + b)² - 2ab = 7² - 2(10) = 49 - 20 = 29।',
  },
  {
    id: 'mcq-ssc-1',
    mode: 'ssc',
    subject: 'Physics',
    topic: 'Motion',
    question: 'স্থির অবস্থান থেকে 4 m/s² সুষম ত্বরণে চলন্ত একটি গাড়ির 5 সেকেন্ড পর বেগ কত হবে?',
    options: ['10 m/s', '16 m/s', '20 m/s', '25 m/s'],
    correctIndex: 2,
    explanation: 'v = u + at = 0 + 4 × 5 = 20 m/s।',
  },
  {
    id: 'mcq-ssc-2',
    mode: 'ssc',
    subject: 'Chemistry',
    topic: 'Mole Concept',
    question: 'STP-তে ১ মোল কার্বন ডাই-অক্সাইড (CO₂) গ্যাসের আয়তন কত লিটার?',
    options: ['11.2 L', '22.4 L', '24.8 L', '44.0 L'],
    correctIndex: 1,
    explanation: 'প্রমাণ তাপমাত্রা ও চাপে (STP) যেকোনো ১ মোল আদর্শ গ্যাসের আয়তন 22.4 লিটার।',
  },
  {
    id: 'mcq-med-1',
    mode: 'medical',
    subject: 'Biology',
    topic: 'Cell Structure',
    question: 'Which organelle is called the "suicide bag" of a eukaryotic cell because of its hydrolytic enzymes?',
    options: ['Golgi apparatus', 'Lysosome', 'Peroxisome', 'Smooth ER'],
    correctIndex: 1,
    explanation: 'Lysosomes contain acid hydrolases capable of autolysis and digesting worn-out organelles.',
  },
  {
    id: 'mcq-med-2',
    mode: 'medical',
    subject: 'Biology',
    topic: 'Human Blood',
    question: 'What is the approximate normal lifespan of human erythrocytes (RBCs) in circulating blood?',
    options: ['30 days', '60 days', '120 days', '180 days'],
    correctIndex: 2,
    explanation: 'Mature human RBCs lack a nucleus and survive approximately 120 days before splenic clearance.',
  },
  {
    id: 'mcq-med-3',
    mode: 'medical',
    subject: 'Biology',
    topic: 'Human Digestion',
    question: 'Which enzyme converts trypsinogen into active trypsin in the human small intestine?',
    options: ['Pepsin', 'Enterokinase', 'Amylase', 'Lipase'],
    correctIndex: 1,
    explanation: 'Enterokinase (enteropeptidase) secreted by duodenal mucosa activates trypsinogen to trypsin.',
  },
  {
    id: 'mcq-med-4',
    mode: 'medical',
    subject: 'Chemistry',
    topic: 'Periodic Properties',
    question: 'Which halogen has the highest electron affinity in the periodic table?',
    options: ['Fluorine (F)', 'Chlorine (Cl)', 'Bromine (Br)', 'Iodine (I)'],
    correctIndex: 1,
    explanation: 'Chlorine has a higher electron affinity than fluorine due to lower inter-electronic repulsion in 3p vs 2p.',
  },
  {
    id: 'mcq-med-5',
    mode: 'medical',
    subject: 'Chemistry',
    topic: 'Organic Chemistry',
    question: 'Lucas reagent (conc. HCl + anhydrous ZnCl₂) reacts fastest at room temperature with which alcohol?',
    options: ['Primary (1°) alcohol', 'Secondary (2°) alcohol', 'Tertiary (3°) alcohol', 'Methanol'],
    correctIndex: 2,
    explanation: '3° alcohols form immediate turbidity via a stable tertiary carbocation intermediate.',
  },
  {
    id: 'mcq-med-6',
    mode: 'medical',
    subject: 'Physics',
    topic: 'Modern Physics',
    question: 'What is the rest mass energy equivalent of 1 atomic mass unit (1 u) approximately?',
    options: ['0.511 MeV', '931.5 MeV', '13.6 eV', '1.022 MeV'],
    correctIndex: 1,
    explanation: 'Using E = mc², 1 u ≈ 1.6605 × 10⁻²⁷ kg corresponds to ~931.5 MeV.',
  },
  {
    id: 'mcq-med-7',
    mode: 'medical',
    subject: 'English',
    topic: 'Prepositions',
    question: 'Choose the correct preposition: "The patient succumbed ___ his injuries last night."',
    options: ['of', 'from', 'to', 'by'],
    correctIndex: 2,
    explanation: '"Succumb" always takes the preposition "to" (yield/die from).',
  },
  {
    id: 'mcq-med-8',
    mode: 'medical',
    subject: 'General Knowledge',
    topic: 'Bangladesh',
    question: 'On which date did Bangladesh adopt its Constitution in the Constituent Assembly?',
    options: ['26 March 1971', '16 December 1971', '4 November 1972', '16 December 1972'],
    correctIndex: 2,
    explanation: 'The Constitution of Bangladesh was adopted on 4 November 1972 and took effect on 16 December 1972.',
  },
  {
    id: 'mcq-hsc-1',
    mode: 'hsc',
    subject: 'Physics',
    topic: 'Vector',
    question: 'If |A + B| = |A - B| for two non-zero vectors A and B, what is the angle between A and B?',
    options: ['0°', '45°', '60°', '90°'],
    correctIndex: 3,
    explanation: 'Squaring both sides gives 4 A·B = 0 ⇒ cos θ = 0 ⇒ θ = 90°.',
  },
  {
    id: 'mcq-hsc-2',
    mode: 'hsc',
    subject: 'Physics',
    topic: 'Thermodynamics',
    question: 'In an isothermal process of an ideal gas, which physical quantity remains constant?',
    options: ['Pressure', 'Volume', 'Internal Energy', 'Entropy'],
    correctIndex: 2,
    explanation: 'Ideal gas internal energy depends strictly on temperature (U = f/2 nRT), so ΔT = 0 ⇒ ΔU = 0.',
  },
  {
    id: 'mcq-hsc-3',
    mode: 'hsc',
    subject: 'Chemistry',
    topic: 'Chemical Equilibrium',
    question: 'Which factor changes the numerical value of the equilibrium constant Kp?',
    options: ['Pressure change', 'Adding a catalyst', 'Temperature change', 'Changing reactant concentration'],
    correctIndex: 2,
    explanation: 'Equilibrium constants Kp and Kc depend solely on temperature.',
  },
  {
    id: 'mcq-hsc-4',
    mode: 'hsc',
    subject: 'Higher Math',
    topic: 'Calculus',
    question: 'What is the value of lim(x→0) (sin 5x) / x ?',
    options: ['0', '1', '5', '1/5'],
    correctIndex: 2,
    explanation: 'lim(x→0) [5 · sin(5x)/(5x)] = 5 × 1 = 5.',
  },
  {
    id: 'mcq-hsc-5',
    mode: 'hsc',
    subject: 'Higher Math',
    topic: 'Matrix',
    question: 'If A is a 2×2 matrix with det(A) = 4, what is det(3A)?',
    options: ['12', '24', '36', '108'],
    correctIndex: 2,
    explanation: 'For an n×n matrix, det(kA) = kⁿ det(A) = 3² × 4 = 36.',
  },
  {
    id: 'mcq-hsc-6',
    mode: 'hsc',
    subject: 'ICT',
    topic: 'Number System',
    question: 'What is the hexadecimal equivalent of the binary number (11011010)₂?',
    options: ['DA', 'C8', 'B9', 'EA'],
    correctIndex: 0,
    explanation: 'Grouping in 4 bits: 1101 = 13 (D), 1010 = 10 (A) ⇒ (DA)₁₆.',
  },
];

export interface PracticeCQItem {
  id: string;
  level?: AcademicLevel;
  subject: string;
  chapter: string;
  stem: string;
  subQuestions: [string, string, string];
  keyPoints: string[];
}

export const PRACTICE_CQ_BANK: PracticeCQItem[] = [
  {
    id: 'cq-ssc-1',
    level: 'ssc',
    subject: 'Physics (SSC)',
    chapter: 'কাজ, ক্ষমতা ও শক্তি',
    stem: '50 kg ভরের একজন শিক্ষার্থী 20 সেকেন্ডে 25টি সিঁড়ি বেয়ে ছাদে ওঠে। প্রতিটি সিঁড়ির উচ্চতা 20 cm (g = 9.8 m/s²)।',
    subQuestions: [
      '(ক) ক্ষমতার সংজ্ঞা দাও। (১ নম্বর)',
      '(খ) কোনো বস্তুর গতিশক্তি কখনো ঋণাত্মক হতে পারে না কেন? (২ নম্বর)',
      '(গ/ঘ) শিক্ষার্থীটির কৃতকাজ ও ক্ষমতা নির্ণয় করো এবং সে কত উচ্চতায় উঠেছে তা গাণিতিকভাবে দেখাও।',
    ],
    keyPoints: [
      'মোট উচ্চতা h = 25 × 0.20 m = 5 m।',
      'কৃতকাজ W = mgh = 50 × 9.8 × 5 = 2450 J।',
      'ক্ষমতা P = W/t = 2450 / 20 = 122.5 W।',
    ],
  },
  {
    id: 'cq-phy-1',
    level: 'hsc',
    subject: 'Physics',
    chapter: 'Newtonian Mechanics & Work-Energy',
    stem: 'A 2 kg block starts from rest at the top of a smooth 30° inclined plane of length 10 m and slides down onto a rough horizontal floor (μ = 0.25).',
    subQuestions: [
      '(ক) What is conservative force? (1 mark)',
      '(খ) Why does mechanical energy remain conserved on a frictionless incline? (2 marks)',
      '(গ/ঘ) Find the velocity at the bottom of the incline and the stopping distance on the rough floor. (g = 9.8 m/s²)',
    ],
    keyPoints: [
      'Vertical height h = 10 sin(30°) = 5 m.',
      'Bottom velocity v = √(2gh) = √(2 × 9.8 × 5) = √98 ≈ 9.90 m/s.',
      'On rough floor: μmg·s = mgh ⇒ s = h / μ = 5 / 0.25 = 20 m.',
    ],
  },
  {
    id: 'cq-bio-1',
    level: 'hsc',
    subject: 'Biology',
    chapter: 'Human Physiology · Circulation',
    stem: 'During cardiac auscultation, a physician measures a resting heart rate of 75 beats/min and stroke volume of 70 mL in an adult athlete.',
    subQuestions: [
      '(ক) What is cardiac cycle? (1 mark)',
      '(খ) Why is the SA node called the natural pacemaker? (2 marks)',
      '(গ/ঘ) Calculate the cardiac output per minute and explain electrical conduction through AV node and Purkinje fibers.',
    ],
    keyPoints: [
      'Cardiac cycle duration = 60 / 75 = 0.8 seconds.',
      'Cardiac Output = Heart Rate × Stroke Volume = 75 × 70 mL = 5250 mL = 5.25 L/min.',
      'Conduction pathway: SA node → Internodal tracts → AV node → Bundle of His → Purkinje fibers.',
    ],
  },
  {
    id: 'cq-chem-1',
    level: 'hsc',
    subject: 'Chemistry',
    chapter: 'Acid-Base Equilibrium',
    stem: '25 mL of 0.1 M CH₃COOH (Ka = 1.8 × 10⁻⁵) is mixed with 25 mL of 0.1 M CH₃COONa solution at 25°C.',
    subQuestions: [
      '(ক) Define buffer capacity. (1 mark)',
      '(খ) Why does pH resist sharp change when small amounts of acid or alkali are added? (2 marks)',
      '(গ/ঘ) Compute the pH of the resulting mixture using the Henderson-Hasselbalch equation.',
    ],
    keyPoints: [
      'pKa = -log₁₀(1.8 × 10⁻⁵) ≈ 4.745.',
      'Equal volumes and molarities ⇒ [Salt]/[Acid] = 1, so log₁₀(1) = 0.',
      'pH = pKa + log([Salt]/[Acid]) = 4.745.',
    ],
  },
];

export interface AdhkarItem {
  id: string;
  category: 'morning' | 'evening' | 'after-salah' | 'study';
  titleEn: string;
  titleBn: string;
  arabic: string;
  bangla: string;
  english: string;
  repeatTarget: number;
  reference: string;
}

export const ADHKAR_LIBRARY: AdhkarItem[] = [
  {
    id: 'dhk-morning-1',
    category: 'morning',
    titleEn: 'Sayyid al-Istighfar',
    titleBn: 'সাইয়্যিদুল ইস্তিগফার',
    arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ',
    bangla: 'হে আল্লাহ! আপনি আমার রব, আপনি ব্যতীত কোনো উপাস্য নেই। আপনি আমাকে সৃষ্টি করেছেন এবং আমি আপনার বান্দা...',
    english: 'O Allah, You are my Lord, there is no deity worthy of worship except You. You created me and I am Your servant...',
    repeatTarget: 1,
    reference: 'Sahih al-Bukhari · Hadith 6306',
  },
  {
    id: 'dhk-morning-2',
    category: 'morning',
    titleEn: 'Protection & Sufficiency',
    titleBn: 'সকালের সুরক্ষা দোয়া',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    bangla: 'আল্লাহর নামে (শুরু করছি), যাঁর নামের বরকতে আসমান ও জমিনের কোনো কিছুই ক্ষতি করতে পারে না; তিনি সর্বশ্রোতা, সর্বজ্ঞ।',
    english: 'In the name of Allah, with whose name nothing in the earth or the heavens can cause harm, and He is the All-Hearing, All-Knowing.',
    repeatTarget: 3,
    reference: 'Sunan Abi Dawud · 5088 & Jami at-Tirmidhi · 3388',
  },
  {
    id: 'dhk-evening-1',
    category: 'evening',
    titleEn: 'Evening Remembrance of Sovereignty',
    titleBn: 'সন্ধ্যার যিকির',
    arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    bangla: 'আমরা সন্ধ্যায় উপনীত হয়েছি এবং সমস্ত রাজত্ব আল্লাহরই; সমস্ত প্রশংসা আল্লাহর জন্য, তিনি একক, তাঁর কোনো শরিক নেই।',
    english: 'We have reached the evening and at this very time all sovereignty belongs to Allah, and all praise is for Allah.',
    repeatTarget: 1,
    reference: 'Sahih Muslim · Hadith 2723',
  },
  {
    id: 'dhk-evening-2',
    category: 'evening',
    titleEn: 'Refuge from Anxiety & Laziness',
    titleBn: 'দুশ্চিন্তা ও অলসতা থেকে আশ্রয়',
    arabic: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ',
    bangla: 'হে আল্লাহ! আমি আপনার নিকট দুশ্চিন্তা, দুঃখ, অক্ষমতা ও অলসতা থেকে আশ্রয় প্রার্থনা করছি।',
    english: 'O Allah, I seek refuge in You from anxiety and grief, weakness and laziness.',
    repeatTarget: 1,
    reference: 'Sahih al-Bukhari · Hadith 6369',
  },
  {
    id: 'dhk-salah-1',
    category: 'after-salah',
    titleEn: 'Tasbih Fatimah (33-33-34)',
    titleBn: 'সালাতের পর তাসবিহ (৩৩-৩৩-৩৪)',
    arabic: 'سُبْحَانَ اللَّهِ (٣٣) · الْحَمْدُ لِلَّهِ (٣٣) · اللَّهُ أَكْبَرُ (٣٤)',
    bangla: 'সুবহানাল্লাহ (৩৩ বার), আলহামদুলিল্লাহ (৩৩ বার), আল্লাহু আকবার (৩৪ বার)।',
    english: 'SubhanAllah (33x), Alhamdulillah (33x), Allahu Akbar (34x) after every obligatory prayer.',
    repeatTarget: 1,
    reference: 'Sahih Muslim · Hadith 597',
  },
  {
    id: 'dhk-salah-2',
    category: 'after-salah',
    titleEn: 'Ayatul Kursi After Fard Salah',
    titleBn: 'ফরজ সালাতের পর আয়াতুল কুরসি',
    arabic: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ',
    bangla: 'প্রতি ফরজ সালাতের পর আয়াতুল কুরসি পাঠ করা।',
    english: 'Reciting Ayatul Kursi (2:255) immediately after every obligatory prayer.',
    repeatTarget: 1,
    reference: "Sunan an-Nasa'i al-Kubra · 9848 (Sahih)",
  },
  {
    id: 'dhk-study-1',
    category: 'study',
    titleEn: 'Beneficial Knowledge & Provision',
    titleBn: 'উপকারী জ্ঞান ও হালাল রিজিকের দোয়া',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    bangla: 'হে আল্লাহ! আমি আপনার কাছে উপকারী জ্ঞান, পবিত্র রিজিক এবং কবুলযোগ্য আমল প্রার্থনা করছি।',
    english: 'O Allah, I ask You for beneficial knowledge, goodly provision, and acceptable deeds.',
    repeatTarget: 1,
    reference: 'Sunan Ibn Majah · Hadith 925',
  },
  {
    id: 'dhk-study-2',
    category: 'study',
    titleEn: 'Ease in Difficult Tasks',
    titleBn: 'কঠিন পড়া সহজ হওয়ার দোয়া',
    arabic: 'اللَّهُمَّ لَا سَهْلَ إِلَّا مَا جَعَلْتَهُ سَهْلًا، وَأَنْتَ تَجْعَلُ الْحَزْنَ إِذَا شِئْتَ سَهْلًا',
    bangla: 'হে আল্লাহ! আপনি যা সহজ করেন তা ছাড়া কোনো কিছুই সহজ নয়, এবং আপনি চাইলে কঠিন বিষয়কেও সহজ করে দেন।',
    english: 'O Allah, there is no ease except in that which You have made easy, and You make the difficulty easy if You wish.',
    repeatTarget: 1,
    reference: 'Sahih Ibn Hibban · Hadith 974',
  },
];

export interface AchievementBadge {
  id: string;
  titleEn: string;
  titleBn: string;
  descEn: string;
  descBn: string;
  xpReward: number;
  check: (s: FocusmateState) => boolean;
}

export const ACHIEVEMENT_BADGES: AchievementBadge[] = [
  {
    id: 'ach-first-focus',
    titleEn: 'First Deep Block',
    titleBn: 'প্রথম ফোকাস ব্লক',
    descEn: 'Complete at least 1 focus session.',
    descBn: 'অন্তত ১টি ফোকাস সেশন সম্পন্ন করুন।',
    xpReward: 50,
    check: (s) => s.history.length >= 1,
  },
  {
    id: 'ach-streak-7',
    titleEn: '7-Day Consistency',
    titleBn: '৭ দিনের ধারাবাহিকতা',
    descEn: 'Maintain a 7-day study streak.',
    descBn: 'টানা ৭ দিন পড়াশোনার স্ট্রিক বজায় রাখুন।',
    xpReward: 150,
    check: (s) => Math.max(calculateStreak(s.days), s.longestStreakEver || 0) >= 7,
  },
  {
    id: 'ach-salah-5',
    titleEn: 'Full 5-Waqt Day',
    titleBn: '৫ ওয়াক্ত পূর্ণ দিন',
    descEn: 'Log all 5 daily prayers on any single day.',
    descBn: 'এক দিনে ৫ ওয়াক্ত সালাত সম্পন্ন করুন।',
    xpReward: 100,
    check: (s) =>
      Object.values(s.salahLogs).some(
        (log) => log.Fajr && log.Dhuhr && log.Asr && log.Maghrib && log.Isha
      ),
  },
  {
    id: 'ach-syllabus-5',
    titleEn: 'Syllabus Builder',
    titleBn: 'সিলেবাস মাস্টার',
    descEn: 'Master 3 or more syllabus chapters (100%).',
    descBn: 'অন্তত ৩টি অধ্যায় ১০০% সম্পন্ন করুন।',
    xpReward: 120,
    check: (s) => s.chapters.filter((c) => c.progressPercent >= 100).length >= 3,
  },
  {
    id: 'ach-10-hours',
    titleEn: '10-Hour Scholar',
    titleBn: '১০ ঘণ্টা সাধনা',
    descEn: 'Accumulate 600+ total focus minutes.',
    descBn: 'মোট ৬০০ মিনিট (১০ ঘণ্টা) ডিপ ফোকাস পূর্ণ করুন।',
    xpReward: 200,
    check: (s) =>
      Object.values(s.days).reduce((acc, d) => acc + d.focusMinutes, 0) >= 600,
  },
  {
    id: 'ach-well-rounded',
    titleEn: 'Balanced Life',
    titleBn: 'ভারসাম্যপূর্ণ জীবন',
    descEn: 'Complete a mock test, journal entry, and personal goal.',
    descBn: 'মক টেস্ট, জার্নাল ও পার্সোনাল গোল যুক্ত করুন।',
    xpReward: 100,
    check: (s) => s.mockTests.length >= 1 && s.journals.length >= 1 && s.goals.length >= 1,
  },
];

export function computeSmartProductivityScore(state: FocusmateState): {
  score: number;
  focusPct: number;
  taskPct: number;
  salahPct: number;
  habitPct: number;
} {
  const todayKey = getDateKey();
  const day = state.days[todayKey];
  const focusTarget = Math.max(15, state.settings.dailyTarget);
  const focusPct = Math.min(100, Math.round(((day?.focusMinutes ?? 0) / focusTarget) * 100));

  const todayTasks = state.tasks.filter((t) => t.date === todayKey || !t.done);
  const doneTasks = state.tasks.filter((t) => t.done).length;
  const taskPct =
    todayTasks.length > 0
      ? Math.min(100, Math.round((doneTasks / Math.max(1, state.tasks.length)) * 100))
      : doneTasks > 0
        ? 100
        : 0;

  const salahLog = state.salahLogs[todayKey] ?? createEmptySalahLog();
  const salahDone = (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).filter(
    (p) => salahLog[p]
  ).length;
  const salahPct = Math.round((salahDone / 5) * 100);

  const totalHabits = Math.max(1, state.habits.length);
  const doneHabits = (state.habitLogs[todayKey] ?? []).length;
  const habitPct = Math.min(100, Math.round((doneHabits / totalHabits) * 100));

  const score = Math.round(
    focusPct * 0.4 + salahPct * 0.25 + taskPct * 0.2 + habitPct * 0.15
  );

  return { score, focusPct, taskPct, salahPct, habitPct };
}
