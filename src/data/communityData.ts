import type {
  CommunityBadgeId,
  CommunityChallengeId,
  CommunityNotificationPrefs,
  CommunityPostCategory,
  CommunityProfile,
  CommunitySubjectGroupId,
} from '../types';

export interface CommunityCategoryMeta {
  id: CommunityPostCategory;
  labelEn: string;
  labelBn: string;
  hintEn: string;
  hintBn: string;
}

export const COMMUNITY_CATEGORIES: CommunityCategoryMeta[] = [
  {
    id: 'Academic Discussion',
    labelEn: 'Academic Discussion',
    labelBn: 'একাডেমিক আলোচনা',
    hintEn: 'Concepts, derivations, syllabus insights & deep clarity',
    hintBn: 'ধারণা, প্রমাণ, সিলেবাস বিশ্লেষণ ও গভীর আলোচনা',
  },
  {
    id: 'Study Motivation',
    labelEn: 'Study Motivation',
    labelBn: 'পড়াশোনার অনুপ্রেরণা',
    hintEn: 'Discipline reflections & overcoming study inertia',
    hintBn: 'শৃঙ্খলা, নিয়মিত পড়া ও আলস্য জয়ের অভিজ্ঞতা',
  },
  {
    id: 'Daily Achievement',
    labelEn: 'Daily Achievement',
    labelBn: 'দৈনিক অর্জন',
    hintEn: 'Share verified ZIHNORA focus milestones & streak wins',
    hintBn: 'ফোকাস সেশন সম্পন্ন ও প্রতিদিনের পড়াশোনার মাইলফলক',
  },
  {
    id: 'Questions',
    labelEn: 'Questions',
    labelBn: 'প্রশ্ন',
    hintEn: 'Quick conceptual doubts & problem-solving threads',
    hintBn: 'বিষয়ভিত্তিক প্রশ্ন ও সমাধান আলোচনা',
  },
  {
    id: 'Study Resources',
    labelEn: 'Study Resources',
    labelBn: 'স্টাডি রিসোর্স',
    hintEn: 'Formula summaries, revision checklists & curated guides',
    hintBn: 'সূত্রের তালিকা, রিভিশন নোট ও গাইডলাইন',
  },
  {
    id: 'Productivity Tips',
    labelEn: 'Productivity Tips',
    labelBn: 'প্রোডাক্টিভিটি টিপস',
    hintEn: 'Active recall, Pomodoro pacing & distraction control',
    hintBn: 'অ্যাক্টিভ রিকল, পমোডোরো ও মনোযোগ ধরে রাখার কৌশল',
  },
];

export interface CommunityStudyGroupMeta {
  id: CommunitySubjectGroupId;
  nameEn: string;
  nameBn: string;
  code: string;
  descriptionEn: string;
  descriptionBn: string;
  challengeTitleEn: string;
  challengeTitleBn: string;
  challengeGoalEn: string;
  challengeGoalBn: string;
  accentVar: string;
}

export const COMMUNITY_STUDY_GROUPS: CommunityStudyGroupMeta[] = [
  {
    id: 'physics',
    nameEn: 'Physics',
    nameBn: 'পদার্থবিজ্ঞান',
    code: 'PHY',
    descriptionEn: 'Mechanics, waves, electricity, optics & numerical problem solving.',
    descriptionBn: 'বলবিদ্যা, তরঙ্গ, তড়িৎ, আলোকবিজ্ঞান ও গাণিতিক সমস্যা সমাধান।',
    challengeTitleEn: 'Physics 5-Numerical Daily Sprint',
    challengeTitleBn: 'পদার্থবিজ্ঞান দৈনিক ৫টি গাণিতিক সমাধান',
    challengeGoalEn: 'Solve 5 conceptual physics numericals cleanly without peaking at solutions first.',
    challengeGoalBn: 'আগে সমাধান না দেখে প্রতিদিন ৫টি পদার্থবিজ্ঞান অঙ্ক নিজে সমাধান করুন।',
    accentVar: 'var(--fm-cyan)',
  },
  {
    id: 'chemistry',
    nameEn: 'Chemistry',
    nameBn: 'রসায়ন',
    code: 'CHM',
    descriptionEn: 'Organic mechanisms, stoichiometry, periodic trends & equilibrium.',
    descriptionBn: 'জৈব বিক্রিয়া, স্টয়কিওমেট্রি, পর্যায়বৃত্ত ধর্ম ও রাসায়নিক সাম্যাবস্থা।',
    challengeTitleEn: 'Organic Reaction Pathway Recall',
    challengeTitleBn: 'জৈব বিক্রিয়া রিভিশন চ্যালেঞ্জ',
    challengeGoalEn: 'Map 3 reaction pathways from memory with conditions and catalysts.',
    challengeGoalBn: 'শর্ত ও প্রভাবকসহ ৩টি জৈব বিক্রিয়ার ধাপ না দেখে লিখে অনুশীলন করুন।',
    accentVar: 'var(--fm-gold)',
  },
  {
    id: 'biology',
    nameEn: 'Biology',
    nameBn: 'জীববিজ্ঞান',
    code: 'BIO',
    descriptionEn: 'Cell biology, genetics, human physiology & active diagram recall.',
    descriptionBn: 'কোষতত্ত্ব, জিনতত্ত্ব, মানব শারীরতত্ত্ব ও চিত্রভিত্তিক অ্যাক্টিভ রিকল।',
    challengeTitleEn: 'Diagram & Terminology Precision',
    challengeTitleBn: 'চিত্র ও পরিভাষা নিখুঁত অনুশীলন',
    challengeGoalEn: 'Sketch and label 2 core biological diagrams cleanly during deep focus.',
    challengeGoalBn: 'মনোযোগের সাথে ২টি গুরুত্বপূর্ণ জীববিজ্ঞান চিত্র এঁকে চিহ্নিত করুন।',
    accentVar: 'var(--fm-green)',
  },
  {
    id: 'higher-math',
    nameEn: 'Higher Mathematics',
    nameBn: 'উচ্চতর গণিত',
    code: 'HMA',
    descriptionEn: 'Calculus, vectors, matrices, conics, trigonometry & proof mastery.',
    descriptionBn: 'ক্যালকুলাস, ভেক্টর, ম্যাট্রিক্স, কনিক, ত্রিকোণমিতি ও প্রমাণ।',
    challengeTitleEn: 'Zero-Calculator Proof Practice',
    challengeTitleBn: 'ক্যালকুলেটর ছাড়াই গাণিতিক প্রমাণ',
    challengeGoalEn: 'Complete 4 calculus or algebra derivations step by step with clean logic.',
    challengeGoalBn: 'ক্যালকুলাস বা বীজগণিতের ৪টি প্রমাণ ধাপে ধাপে সম্পূর্ণ করুন।',
    accentVar: 'var(--fm-accent)',
  },
  {
    id: 'english',
    nameEn: 'English',
    nameBn: 'ইংরেজি',
    code: 'ENG',
    descriptionEn: 'Grammar accuracy, academic writing, vocabulary & comprehension.',
    descriptionBn: 'গ্রামার, একাডেমিক রাইটিং, ভোকাবুলারি ও কম্প্রিহেনশন দক্ষতা।',
    challengeTitleEn: 'Concise Academic Paragraph Drill',
    challengeTitleBn: 'নির্ভুল একাডেমিক প্যারাগ্রাফ অনুশীলন',
    challengeGoalEn: 'Write one crisp analytical paragraph and review 15 core vocabulary usages.',
    challengeGoalBn: 'একটি নির্ভুল বিশ্লেষণধর্মী অনুচ্ছেদ লিখুন ও ১৫টি শব্দচয়ন রিভিউ করুন।',
    accentVar: 'var(--fm-cyan)',
  },
  {
    id: 'bangla',
    nameEn: 'Bangla',
    nameBn: 'বাংলা',
    code: 'BNG',
    descriptionEn: 'Literature analysis, grammar precision, CQ structure & composition.',
    descriptionBn: 'সাহিত্য বিশ্লেষণ, বাংলা ব্যাকরণ, সৃজনশীল কাঠামো ও রচনা কৌশল।',
    challengeTitleEn: 'CQ Analytical Structure Practice',
    challengeTitleBn: 'সৃজনশীল (গ ও ঘ) বিশ্লেষণ চর্চা',
    challengeGoalEn: 'Draft one structured higher-order CQ answer grounded directly in the text.',
    challengeGoalBn: 'পাঠ্যবইয়ের আলোকে একটি পূর্ণাঙ্গ অনুধাবন ও উচ্চতর দক্ষতার উত্তর লিখুন।',
    accentVar: 'var(--fm-gold)',
  },
  {
    id: 'ict',
    nameEn: 'ICT',
    nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি',
    code: 'ICT',
    descriptionEn: 'Number systems, logic gates, HTML/SQL, C programming & networking.',
    descriptionBn: 'সংখ্যা পদ্ধতি, লজিক গেট, HTML, সি-প্রোগ্রামিং ও ডেটাবেজ।',
    challengeTitleEn: 'Logic Gate & Algorithm Trace',
    challengeTitleBn: 'লজিক গেট ও কোড ট্রেসিং',
    challengeGoalEn: 'Trace 3 C loops or simplify 4 Boolean expressions using truth tables.',
    challengeGoalBn: '৩টি সি-প্রোগ্রাম লুপ ট্রেস করুন অথবা ৪টি বুলিয়ান সমীকরণ সরল করুন।',
    accentVar: 'var(--fm-accent)',
  },
  {
    id: 'general',
    nameEn: 'General Discussion',
    nameBn: 'সাধারণ আলোচনা',
    code: 'GEN',
    descriptionEn: 'Study routines, exam psychology, time blocking & peer accountability.',
    descriptionBn: 'পড়ার রুটিন, পরীক্ষার প্রস্তুতি, সময় ব্যবস্থাপনা ও একে অপরকে সহায়তা।',
    challengeTitleEn: 'Evening Planning Reset',
    challengeTitleBn: 'রাতের রুটিন ও আগামীকালের পরিকল্পনা',
    challengeGoalEn: 'Lock in tomorrow’s top 3 non-negotiable academic priorities before sleep.',
    challengeGoalBn: 'ঘুমানোর আগে আগামীকালের ৩টি সবচেয়ে গুরুত্বপূর্ণ পড়ার লক্ষ্য ঠিক করুন।',
    accentVar: 'var(--fm-green)',
  },
];

export interface CommunityChallengeMeta {
  id: CommunityChallengeId;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  targetDays: number;
  dailyRuleEn: string;
  dailyRuleBn: string;
  badgeReward: CommunityBadgeId;
  cadenceLabelEn: string;
  cadenceLabelBn: string;
}

export const COMMUNITY_CHALLENGES: CommunityChallengeMeta[] = [
  {
    id: 'challenge-7d-study',
    titleEn: '7-Day Study Challenge',
    titleBn: '৭-দিনের স্টাডি চ্যালেঞ্জ',
    subtitleEn: 'Build an unbroken 7-day academic study rhythm using focused sessions.',
    subtitleBn: 'টানা ৭ দিন মনোযোগী ফোকাস সেশনের মাধ্যমে পড়ার ছন্দ তৈরি করুন।',
    targetDays: 7,
    dailyRuleEn: 'Complete at least 45 minutes of distraction-free study daily.',
    dailyRuleBn: 'প্রতিদিন কমপক্ষে ৪৫ মিনিট মনোযোগী পড়াশোনা সম্পন্ন করুন।',
    badgeReward: 'consistency-master',
    cadenceLabelEn: '7 Days',
    cadenceLabelBn: '৭ দিন',
  },
  {
    id: 'challenge-30d-consistency',
    titleEn: '30-Day Consistency Challenge',
    titleBn: '৩০-দিনের ধারাবাহিকতা চ্যালেঞ্জ',
    subtitleEn: 'Commit to a full month of disciplined daily learning and revision.',
    subtitleBn: 'পুরো এক মাস নিয়মানুবর্তিতার সাথে প্রতিদিন পড়া ও রিভিশন বজায় রাখুন।',
    targetDays: 30,
    dailyRuleEn: 'Log at least one deep focus block and check in every day for 30 days.',
    dailyRuleBn: 'টানা ৩০ দিন অন্তত একটি ডিপ ফোকাস সেশন ও দৈনিক চেক-ইন সম্পন্ন করুন।',
    badgeReward: 'challenge-champion',
    cadenceLabelEn: '30 Days',
    cadenceLabelBn: '৩০ দিন',
  },
  {
    id: 'challenge-daily-focus',
    titleEn: 'Daily Focus Challenge',
    titleBn: 'দৈনিক ফোকাস চ্যালেঞ্জ',
    subtitleEn: 'Hit today’s deep focus block with zero tab-switching or phone distractions.',
    subtitleBn: 'আজকের নির্ধারিত ফোকাস সেশন সম্পূর্ণ মনোযোগের সাথে শেষ করুন।',
    targetDays: 1,
    dailyRuleEn: 'Complete 25+ minutes in ZIHNORA Solar Focus mode today.',
    dailyRuleBn: 'আজ ZIHNORA সোলার ফোকাস মোডে কমপক্ষে ২৫ মিনিট সম্পন্ন করুন।',
    badgeReward: 'first-contribution',
    cadenceLabelEn: 'Daily',
    cadenceLabelBn: 'দৈনিক',
  },
  {
    id: 'challenge-weekly-revision',
    titleEn: 'Weekly Revision Challenge',
    titleBn: 'সাপ্তাহিক রিভিশন চ্যালেঞ্জ',
    subtitleEn: 'Convert passive reading into retention through structured active recall.',
    subtitleBn: 'অ্যাক্টিভ রিকল ও নোট পর্যালোচনার মাধ্যমে সপ্তাহের পড়া পাকা করুন।',
    targetDays: 7,
    dailyRuleEn: 'Review chapters, flashcards, or mistake log across 7 revision checkpoints.',
    dailyRuleBn: '৭টি ধাপে অধ্যায়, ফ্ল্যাশকার্ড বা ভুলের খাতা রিভিশন দিয়ে চেক-ইন করুন।',
    badgeReward: 'knowledge-sharer',
    cadenceLabelEn: '7 Checkpoints',
    cadenceLabelBn: '৭ ধাপ',
  },
  {
    id: 'challenge-no-procrastination',
    titleEn: 'No Procrastination Challenge',
    titleBn: 'গড়িমসি বর্জন চ্যালেঞ্জ',
    subtitleEn: 'Start your hardest academic subject within the first hour of study time.',
    subtitleBn: 'পড়তে বসার প্রথম ঘণ্টাতেই সবচেয়ে কঠিন বিষয়টি দিয়ে শুরু করুন।',
    targetDays: 14,
    dailyRuleEn: 'Start immediately without delaying difficult tasks for 14 consecutive days.',
    dailyRuleBn: 'টানা ১৪ দিন কঠিন পড়া ফেলে না রেখে নির্ধারিত সময়েই শুরু করুন।',
    badgeReward: 'helpful-learner',
    cadenceLabelEn: '14 Days',
    cadenceLabelBn: '১৪ দিন',
  },
];

export interface CommunityBadgeMeta {
  id: CommunityBadgeId;
  titleEn: string;
  titleBn: string;
  descriptionEn: string;
  descriptionBn: string;
  criteriaEn: string;
  criteriaBn: string;
}

export const COMMUNITY_BADGES: CommunityBadgeMeta[] = [
  {
    id: 'first-contribution',
    titleEn: 'First Contribution',
    titleBn: 'প্রথম অবদান',
    descriptionEn: 'Shared your first meaningful post, question, or academic answer.',
    descriptionBn: 'কমিউনিটিতে প্রথম অর্থবহ পোস্ট, প্রশ্ন বা একাডেমিক উত্তর দিয়েছেন।',
    criteriaEn: '1+ post or answer',
    criteriaBn: '১+ পোস্ট বা উত্তর',
  },
  {
    id: 'consistency-master',
    titleEn: 'Consistency Master',
    titleBn: 'ধারাবাহিকতার মাস্টার',
    descriptionEn: 'Maintained a 7-day study streak or completed the 7-Day Study Challenge.',
    descriptionBn: '৭ দিনের স্টাডি স্ট্রিক অথবা ৭-দিনের চ্যালেঞ্জ সম্পন্ন করেছেন।',
    criteriaEn: '7-day challenge or 7d streak',
    criteriaBn: '৭-দিনের চ্যালেঞ্জ বা স্ট্রিক',
  },
  {
    id: 'helpful-learner',
    titleEn: 'Helpful Learner',
    titleBn: 'সহায়ক শিক্ষার্থী',
    descriptionEn: 'Earned peer recognition for clear, accurate academic explanations.',
    descriptionBn: 'নির্ভুল ও স্পষ্ট একাডেমিক ব্যাখ্যার জন্য সহপাঠীদের স্বীকৃতি পেয়েছেন।',
    criteriaEn: '3+ helpful marks',
    criteriaBn: '৩+ সহায়ক স্বীকৃতি',
  },
  {
    id: 'knowledge-sharer',
    titleEn: 'Knowledge Sharer',
    titleBn: 'জ্ঞান বিনিময়কারী',
    descriptionEn: 'Consistently shared structured academic answers and study resources.',
    descriptionBn: 'নিয়মিতভাবে মানসম্মত উত্তর ও স্টাডি রিসোর্স শেয়ার করেছেন।',
    criteriaEn: '5+ answers & posts',
    criteriaBn: '৫+ উত্তর ও পোস্ট',
  },
  {
    id: 'challenge-champion',
    titleEn: 'Challenge Champion',
    titleBn: 'চ্যালেঞ্জ চ্যাম্পিয়ন',
    descriptionEn: 'Completed 2 or more ZIHNORA Community discipline challenges.',
    descriptionBn: 'কমিউনিটির ২টি বা তার বেশি ডিসিপ্লিন চ্যালেঞ্জ সম্পূর্ণ করেছেন।',
    criteriaEn: '2+ completed challenges',
    criteriaBn: '২+ চ্যালেঞ্জ সম্পন্ন',
  },
];

export const COMMUNITY_GUIDELINES = {
  en: [
    'Keep every post, question, and reply focused on academics, clarity, discipline, and mutual respect.',
    'Explain your reasoning step by step when answering questions—avoid one-word or low-effort replies.',
    'No spam, self-promotion, off-topic memes, harassment, or engagement farming.',
    'Respect student privacy: never share personal phone numbers, addresses, or private credentials.',
    'Use Report responsibly to help moderators maintain a calm, distraction-free study space.',
  ],
  bn: [
    'সব পোস্ট, প্রশ্ন ও উত্তর যেন পড়াশোনা, স্পষ্ট ধারণা, শৃঙ্খলা এবং পারস্পরিক সম্মানের ওপর কেন্দ্রিত থাকে।',
    'প্রশ্নের উত্তর দেওয়ার সময় ধাপে ধাপে যুক্তি ব্যাখ্যা করুন—এক শব্দের বা অপ্রাসঙ্গিক উত্তর এড়িয়ে চলুন।',
    'কোনো স্প্যাম, অপ্রাসঙ্গিক মিম, ব্যক্তিগত প্রচারণা বা হয়রানিমূলক আচরণ সম্পূর্ণ নিষিদ্ধ।',
    'নিজের এবং অন্যের গোপনীয়তা রক্ষা করুন—ফোন নম্বর, ঠিকানা বা ব্যক্তিগত তথ্য শেয়ার করবেন না।',
    'পরিবেশ শান্ত ও পড়াশোনাবান্ধব রাখতে অসঙ্গতি দেখলে দায়িত্বশীলভাবে রিপোর্ট অপশন ব্যবহার করুন।',
  ],
};

export const DEFAULT_COMMUNITY_NOTIFICATION_PREFS: CommunityNotificationPrefs = {
  comments: true,
  replies: true,
  helpfulAnswers: true,
  groupActivities: true,
  challengeUpdates: true,
  achievements: true,
  friendRequests: true,
  reactions: true,
  mentions: true,
  shares: true,
  messages: true,
  quietMode: false,
  blockDuringFocus: true,
};

export interface SocialReactionMeta {
  id: 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';
  emoji: string;
  labelEn: string;
  labelBn: string;
  color: string;
}

export const SOCIAL_REACTIONS: SocialReactionMeta[] = [
  { id: 'like', emoji: '👍', labelEn: 'Like', labelBn: 'লাইক', color: '#3b82f6' },
  { id: 'love', emoji: '❤️', labelEn: 'Love', labelBn: 'ভালোবাসা', color: '#ef4444' },
  { id: 'care', emoji: '🤗', labelEn: 'Care', labelBn: 'কেয়ার', color: '#f59e0b' },
  { id: 'haha', emoji: '😂', labelEn: 'Haha', labelBn: 'হাহা', color: '#eab308' },
  { id: 'wow', emoji: '😮', labelEn: 'Wow', labelBn: 'বাহ', color: '#06b6d4' },
  { id: 'sad', emoji: '😢', labelEn: 'Sad', labelBn: 'দুঃখিত', color: '#64748b' },
  { id: 'angry', emoji: '😡', labelEn: 'Angry', labelBn: 'রাগ', color: '#ea580c' },
];

export const SOCIAL_FEELINGS: { id: string; emoji: string; labelEn: string; labelBn: string }[] = [
  { id: 'focused', emoji: '🎯', labelEn: 'Focused', labelBn: 'মনোযোগী' },
  { id: 'motivated', emoji: '🔥', labelEn: 'Motivated', labelBn: 'অনুপ্রাণিত' },
  { id: 'studying', emoji: '📚', labelEn: 'Studying hard', labelBn: 'পড়াশোনায় ব্যস্ত' },
  { id: 'grateful', emoji: '🌿', labelEn: 'Grateful', labelBn: 'কৃতজ্ঞ' },
  { id: 'curious', emoji: '💡', labelEn: 'Curious', labelBn: 'জিজ্ঞাসু' },
  { id: 'proud', emoji: '🏆', labelEn: 'Accomplished', labelBn: 'সফল অনুভব' },
];

export const SOCIAL_STORY_GRADIENTS: { id: string; label: string; css: string }[] = [
  { id: 'aurora', label: 'Aurora', css: 'linear-gradient(135deg, #1d4ed8 0%, #6366f1 55%, #06b6d4 100%)' },
  { id: 'midnight', label: 'Midnight', css: 'linear-gradient(145deg, #0f172a 0%, #1e293b 50%, #312e81 100%)' },
  { id: 'emerald', label: 'Emerald', css: 'linear-gradient(135deg, #065f46 0%, #059669 50%, #0ea5e9 100%)' },
  { id: 'amber', label: 'Amber Dusk', css: 'linear-gradient(135deg, #b45309 0%, #d97706 50%, #e11d48 100%)' },
  { id: 'plum', label: 'Plum Glow', css: 'linear-gradient(135deg, #581c87 0%, #7c3aed 55%, #db2777 100%)' },
];

export function makeSocialHandle(displayName: string, uid: string): string {
  const clean = (displayName || 'scholar')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  const suffix = uid.slice(0, 4).toLowerCase().replace(/[^a-z0-9]/g, 'x');
  return `${clean || 'scholar'}_${suffix}`;
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_\u0980-\u09FF]{2,36}/g) || [];
  const uniq = new Set<string>();
  for (const m of matches) {
    uniq.add(m.slice(1).toLowerCase());
    if (uniq.size >= 12) break;
  }
  return Array.from(uniq);
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@[a-zA-Z0-9_]{2,36}/g) || [];
  const uniq = new Set<string>();
  for (const m of matches) {
    uniq.add(m.slice(1).toLowerCase());
    if (uniq.size >= 12) break;
  }
  return Array.from(uniq);
}

export function sanitizeHttpUrl(rawUrl: string): string {
  const clean = rawUrl.trim().slice(0, 1200);
  if (!clean) return '';
  if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(clean)) {
    return clean;
  }
  return '';
}

export function validateCommunitySubmission(
  text: string,
  minLength: number,
  lastActionAt: number,
  cooldownMs = 8000,
  isBn = false
): { ok: boolean; error?: string } {
  const clean = text.trim();
  if (clean.length < minLength) {
    return {
      ok: false,
      error: isBn
        ? `অন্তত ${minLength} অক্ষরের অর্থবহ লেখা লিখুন (স্প্যাম রোধে)।`
        : `Please write at least ${minLength} meaningful characters to prevent low-effort spam.`,
    };
  }
  if (/^(.)\1{6,}$/i.test(clean.replace(/\s+/g, ''))) {
    return {
      ok: false,
      error: isBn
        ? 'একই অক্ষর বারবার দিয়ে স্প্যাম পোস্ট করা যাবে না।'
        : 'Repeated character spam is not permitted.',
    };
  }
  const now = Date.now();
  if (lastActionAt > 0 && now - lastActionAt < cooldownMs) {
    const waitSec = Math.ceil((cooldownMs - (now - lastActionAt)) / 1000);
    return {
      ok: false,
      error: isBn
        ? `অতিরিক্ত দ্রুত পোস্ট/কমেন্ট রোধে অনুগ্রহ করে ${waitSec} সেকেন্ড অপেক্ষা করুন।`
        : `Please wait ${waitSec}s before posting again (anti-spam cooldown).`,
    };
  }
  return { ok: true };
}

export function computeEarnedBadges(
  profile: Pick<
    CommunityProfile,
    'postsCount' | 'answersCount' | 'helpfulCount' | 'completedChallengesCount' | 'challengeProgress'
  >,
  studyStreakDays: number
): CommunityBadgeId[] {
  const badges = new Set<CommunityBadgeId>();
  const totalContrib = profile.postsCount + profile.answersCount;
  if (totalContrib >= 1) badges.add('first-contribution');
  if (
    studyStreakDays >= 7 ||
    profile.challengeProgress?.['challenge-7d-study']?.completed ||
    profile.challengeProgress?.['challenge-30d-consistency']?.completed
  ) {
    badges.add('consistency-master');
  }
  if (profile.helpfulCount >= 3) badges.add('helpful-learner');
  if (profile.answersCount + profile.postsCount >= 5) badges.add('knowledge-sharer');
  if (profile.completedChallengesCount >= 2) badges.add('challenge-champion');
  return Array.from(badges);
}

export function computeContributionScore(profile: {
  postsCount: number;
  answersCount: number;
  helpfulCount: number;
  completedChallengesCount: number;
}): number {
  // Contribution-first weighting: helpful verified answers & challenge discipline carry the highest weight
  return Math.max(
    0,
    profile.postsCount * 3 +
      profile.answersCount * 8 +
      profile.helpfulCount * 15 +
      profile.completedChallengesCount * 25
  );
}
