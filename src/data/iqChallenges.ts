import type { IQChallenge } from '../types';

export interface CuratedQuranVerse {
  id: string;
  surahNum: number;
  ayahNum: number;
  surahNameEn: string;
  surahNameBn: string;
  arabic: string;
  bangla: string;
  english: string;
  reference: string;
}

export interface VerifiedHadith {
  id: string;
  arabic: string;
  bangla: string;
  english: string;
  reference: string;
  narrator: string;
}

export const CURATED_DAILY_AYAHS: CuratedQuranVerse[] = [
  {
    id: 'ayah-94-6',
    surahNum: 94,
    ayahNum: 6,
    surahNameEn: 'Surah Ash-Sharh',
    surahNameBn: 'সূরা আশ-শারহ',
    arabic: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    bangla: 'নিশ্চয়ই কষ্টের সাথেই রয়েছে স্বস্তি।',
    english: 'Indeed, with hardship [will be] ease.',
    reference: 'Surah Ash-Sharh · 94:6',
  },
  {
    id: 'ayah-53-39',
    surahNum: 53,
    ayahNum: 39,
    surahNameEn: 'Surah An-Najm',
    surahNameBn: 'সূরা আন-নাজম',
    arabic: 'وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ',
    bangla: 'আর মানুষ তাই পায়, যার জন্য সে চেষ্টা ও সাধনা করে।',
    english: 'And that there is not for man except that [good] for which he strives.',
    reference: 'Surah An-Najm · 53:39',
  },
  {
    id: 'ayah-20-114',
    surahNum: 20,
    ayahNum: 114,
    surahNameEn: 'Surah Ta-Ha',
    surahNameBn: 'সূরা ত্বা-হা',
    arabic: 'وَقُل رَّبِّ زِدْنِي عِلْمًا',
    bangla: 'এবং বলো, হে আমার প্রতিপালক, আমার জ্ঞান বৃদ্ধি করে দিন।',
    english: 'And say, "My Lord, increase me in knowledge."',
    reference: 'Surah Ta-Ha · 20:114',
  },
  {
    id: 'ayah-2-255',
    surahNum: 2,
    ayahNum: 255,
    surahNameEn: 'Surah Al-Baqarah (Ayatul Kursi)',
    surahNameBn: 'সূরা আল-বাকারা (আয়াতুল কুরসি)',
    arabic: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ',
    bangla: 'আল্লাহ—তিনি ব্যতীত কোনো উপাস্য নেই। তিনি চিরঞ্জীব, সব কিছুর ধারক। তন্দ্রা বা নিদ্রা তাঁকে স্পর্শ করে না।',
    english: 'Allah — there is no deity except Him, the Ever-Living, the Sustainer of [all] existence. Neither drowsiness overtakes Him nor sleep.',
    reference: 'Surah Al-Baqarah · 2:255',
  },
  {
    id: 'ayah-13-11',
    surahNum: 13,
    ayahNum: 11,
    surahNameEn: "Surah Ar-Ra'd",
    surahNameBn: 'সূরা আর-রাদ',
    arabic: 'إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنفُسِهِمْ',
    bangla: 'নিশ্চয়ই আল্লাহ কোনো জাতির অবস্থা পরিবর্তন করেন না, যতক্ষণ না তারা নিজেরা নিজেদের অবস্থা পরিবর্তন করে।',
    english: 'Indeed, Allah will not change the condition of a people until they change what is in themselves.',
    reference: "Surah Ar-Ra'd · 13:11",
  },
  {
    id: 'ayah-29-69',
    surahNum: 29,
    ayahNum: 69,
    surahNameEn: 'Surah Al-Ankabut',
    surahNameBn: 'সূরা আল-আনকাবুত',
    arabic: 'وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا',
    bangla: 'যারা আমার পথে সাধনা করে, আমি অবশ্যই তাদের আমার পথে পরিচালিত করব।',
    english: 'And those who strive for Us — We will surely guide them to Our ways.',
    reference: 'Surah Al-Ankabut · 29:69',
  },
  {
    id: 'ayah-58-11',
    surahNum: 58,
    ayahNum: 11,
    surahNameEn: 'Surah Al-Mujadila',
    surahNameBn: 'সূরা আল-মুজাদালা',
    arabic: 'يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ',
    bangla: 'তোমাদের মধ্যে যারা ঈমান এনেছে ও যাদেরকে জ্ঞান দান করা হয়েছে, আল্লাহ তাদের মর্যাদা বহুগুণে বাড়িয়ে দেবেন।',
    english: 'Allah will raise those who have believed among you and those who were given knowledge, by degrees.',
    reference: 'Surah Al-Mujadila · 58:11',
  },
  {
    id: 'ayah-39-9',
    surahNum: 39,
    ayahNum: 9,
    surahNameEn: 'Surah Az-Zumar',
    surahNameBn: 'সূরা আয-যুমার',
    arabic: 'قُلْ هَلْ يَسْتَوِي الَّذِينَ يَعْلَمُونَ وَالَّذِينَ لَا يَعْلَمُونَ',
    bangla: 'বলো, যারা জানে এবং যারা জানে না—তারা কি কখনো সমান হতে পারে?',
    english: 'Say, "Are those who know equal to those who do not know?"',
    reference: 'Surah Az-Zumar · 39:9',
  },
  {
    id: 'ayah-2-153',
    surahNum: 2,
    ayahNum: 153,
    surahNameEn: 'Surah Al-Baqarah',
    surahNameBn: 'সূরা আল-বাকারা',
    arabic: 'يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
    bangla: 'হে মুমিনগণ, ধৈর্য ও সালাতের মাধ্যমে সাহায্য চাও; নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সাথে আছেন।',
    english: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.',
    reference: 'Surah Al-Baqarah · 2:153',
  },
  {
    id: 'ayah-103-1',
    surahNum: 103,
    ayahNum: 2,
    surahNameEn: 'Surah Al-Asr',
    surahNameBn: 'সূরা আল-আসর',
    arabic: 'وَالْعَصْرِ ۝ إِنَّ الْإِنسَانَ لَفِي خُسْرٍ',
    bangla: 'সময়ের শপথ! নিশ্চয়ই মানুষ ক্ষতির মধ্যে রয়েছে। (তারা ছাড়া যারা ঈমান আনে, সৎকর্ম করে, সত্য ও ধৈর্যের উপদেশ দেয়।)',
    english: 'By time, indeed, mankind is in loss — except those who believe, do righteous deeds, and advise one another to truth and patience.',
    reference: 'Surah Al-Asr · 103:1-3',
  },
  {
    id: 'ayah-96-1',
    surahNum: 96,
    ayahNum: 1,
    surahNameEn: 'Surah Al-Alaq',
    surahNameBn: 'সূরা আল-আলাক',
    arabic: 'اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ',
    bangla: 'পড়ো তোমার প্রতিপালকের নামে, যিনি সৃষ্টি করেছেন।',
    english: 'Recite in the name of your Lord who created.',
    reference: 'Surah Al-Alaq · 96:1',
  },
  {
    id: 'ayah-2-286',
    surahNum: 2,
    ayahNum: 286,
    surahNameEn: 'Surah Al-Baqarah',
    surahNameBn: 'সূরা আল-বাকারা',
    arabic: 'لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا',
    bangla: 'আল্লাহ কোনো ব্যক্তিকে তার সাধ্যের বাইরে দায়িত্ব চাপিয়ে দেন না।',
    english: 'Allah does not charge a soul except [with that within] its capacity.',
    reference: 'Surah Al-Baqarah · 2:286',
  },
  {
    id: 'ayah-3-139',
    surahNum: 3,
    ayahNum: 139,
    surahNameEn: 'Surah Al-Imran',
    surahNameBn: 'সূরা আলে-ইমরান',
    arabic: 'وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ',
    bangla: 'তোমরা দুর্বল হয়ো না এবং দুঃখ কোরো না; তোমরাই বিজয়ী হবে যদি তোমরা মুমিন হও।',
    english: 'So do not weaken and do not grieve, and you will be superior if you are [true] believers.',
    reference: 'Surah Al-Imran · 3:139',
  },
  {
    id: 'ayah-65-3',
    surahNum: 65,
    ayahNum: 3,
    surahNameEn: 'Surah At-Talaq',
    surahNameBn: 'সূরা আত-তালাক',
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    bangla: 'আর যে আল্লাহর ওপর ভরসা করে, তিনিই তার জন্য যথেষ্ট।',
    english: 'And whoever relies upon Allah — then He is sufficient for him.',
    reference: 'Surah At-Talaq · 65:3',
  },
  {
    id: 'ayah-17-78',
    surahNum: 17,
    ayahNum: 78,
    surahNameEn: 'Surah Al-Isra',
    surahNameBn: 'সূরা আল-ইসরা',
    arabic: 'أَقِمِ الصَّلَاةَ لِدُلُوكِ الشَّمْسِ إِلَىٰ غَسَقِ اللَّيْلِ وَقُرْآنَ الْفَجْرِ ۖ إِنَّ قُرْآنَ الْفَجْرِ كَانَ مَشْهُودًا',
    bangla: 'সূর্য হেলে যাওয়া থেকে রাতের অন্ধকার পর্যন্ত সালাত কায়েম করো এবং ফজরের কুরআন পাঠ; নিশ্চয়ই ফজরের পাঠ (ফেরেশতাদের) প্রত্যক্ষকৃত।',
    english: 'Establish prayer at the decline of the sun until the darkness of the night and [also] the Quran of dawn. Indeed, the recitation of dawn is ever witnessed.',
    reference: 'Surah Al-Isra · 17:78',
  },
];

export const VERIFIED_HADITHS: VerifiedHadith[] = [
  {
    id: 'had-1',
    arabic: 'طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلَى كُلِّ مُسْلِمٍ',
    bangla: 'প্রত্যেক মুসলিমের ওপর জ্ঞান অর্জন করা ফরজ (অপরিহার্য কর্তব্য)।',
    english: 'Seeking knowledge is an obligation upon every Muslim.',
    reference: 'Sunan Ibn Majah · Hadith 224',
    narrator: 'Anas ibn Malik (RA)',
  },
  {
    id: 'had-2',
    arabic: 'مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ',
    bangla: 'যে ব্যক্তি জ্ঞান অন্বেষণের পথে চলে, আল্লাহ তার জন্য জান্নাতের পথ সহজ করে দেন।',
    english: 'Whoever treads a path in search of knowledge, Allah makes easy for him the path to Paradise.',
    reference: 'Sahih Muslim · Hadith 2699',
    narrator: 'Abu Hurairah (RA)',
  },
  {
    id: 'had-3',
    arabic: 'أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ تَعَالَى أَدْوَمُهَا وَإِنْ قَلَّ',
    bangla: 'আল্লাহর নিকট সবচেয়ে প্রিয় আমল হলো যা নিয়মিত করা হয়, তা পরিমাণে অল্প হলেও।',
    english: 'The most beloved of deeds to Allah are those that are most consistent, even if small.',
    reference: 'Sahih al-Bukhari · Hadith 6464 & Sahih Muslim · 783',
    narrator: "Aisha (RA)",
  },
  {
    id: 'had-4',
    arabic: 'نِعْمَتَانِ مَغْبُونٌ فِيهِمَا كَثِيرٌ مِنَ النَّاسِ الصِّحَّةُ وَالْفَرَاغُ',
    bangla: 'দুটি নেয়ামতের ব্যাপারে অধিকাংশ মানুষই ক্ষতিগ্রস্ত ও ধোঁকার মধ্যে থাকে: সুস্থতা ও অবসর সময়।',
    english: 'There are two blessings which many people lose: health and free time.',
    reference: 'Sahih al-Bukhari · Hadith 6412',
    narrator: 'Ibn Abbas (RA)',
  },
  {
    id: 'had-5',
    arabic: 'اللَّهُمَّ بَارِكْ لِأُمَّتِي فِي بُكُورِهَا',
    bangla: 'হে আল্লাহ! আপনি আমার উম্মতের সকাল বেলায় (ভোরের কাজে) বরকত দান করুন।',
    english: 'O Allah, bless my nation in their early mornings.',
    reference: 'Sunan Abi Dawud · Hadith 2606 & Jami at-Tirmidhi · 1212',
    narrator: "Sakhr al-Ghamidi (RA)",
  },
  {
    id: 'had-6',
    arabic: 'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى',
    bangla: 'সকল কাজের ফলাফল নিয়তের ওপর নির্ভরশীল, এবং প্রত্যেক ব্যক্তি তাই পাবে যা সে নিয়ত করে।',
    english: 'Actions are judged by intentions, and every person shall get what they intended.',
    reference: 'Sahih al-Bukhari · Hadith 1 & Sahih Muslim · 1907',
    narrator: 'Umar ibn al-Khattab (RA)',
  },
  {
    id: 'had-7',
    arabic: 'احْرِصْ عَلَى مَا يَنْفَعُكَ وَاسْتَعِنْ بِاللَّهِ وَلَا تَعْجَزْ',
    bangla: 'যা তোমার উপকারে আসে তার প্রতি আগ্রহী হও, আল্লাহর সাহায্য চাও এবং হাল ছেড়ো না।',
    english: 'Strive for that which benefits you, seek help from Allah, and do not feel helpless.',
    reference: 'Sahih Muslim · Hadith 2664',
    narrator: 'Abu Hurairah (RA)',
  },
  {
    id: 'had-8',
    arabic: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
    bangla: 'তোমাদের মধ্যে সর্বোত্তম সেই ব্যক্তি, যে নিজে কুরআন শেখে এবং অন্যকে শেখায়।',
    english: 'The best among you are those who learn the Quran and teach it.',
    reference: 'Sahih al-Bukhari · Hadith 5027',
    narrator: 'Uthman ibn Affan (RA)',
  },
];

export {
  ALAFASY_SURAHS,
  BANGLA_QURAN_TRANSLATOR,
  OFFLINE_SURAH_TRANSLATIONS,
  type SurahAudioTrack,
  type SurahAyahTranslation,
} from './surahCatalog';

export {
  BANGLA_AUDIO_SOURCE_INFO,
  getAlafasyBanglaDualSurahUrl,
  getBanglaSurahAudioUrl,
} from './banglaAudioCatalog';

export function getAlafasyAyahUrl(surahNum: number, ayahNum: number): string {
  const s = String(surahNum).padStart(3, '0');
  const a = String(ayahNum).padStart(3, '0');
  return `https://everyayah.com/data/Alafasy_128kbps/${s}${a}.mp3`;
}

export function getAlafasySurahUrl(surahNum: number): string {
  const s = String(surahNum).padStart(3, '0');
  return `https://server8.mp3quran.net/afs/${s}.mp3`;
}

export function getDailyQuranVerse(offset = 0): CuratedQuranVerse {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const idx = (dayOfYear + offset + CURATED_DAILY_AYAHS.length) % CURATED_DAILY_AYAHS.length;
  return CURATED_DAILY_AYAHS[idx];
}

export function getDailyHadith(offset = 0): VerifiedHadith {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const idx = (dayOfYear + offset + VERIFIED_HADITHS.length) % VERIFIED_HADITHS.length;
  return VERIFIED_HADITHS[idx];
}

export interface MotivationalQuote {
  id: string;
  bangla: string;
  english: string;
  author: string;
  tag: string;
}

export const MOTIVATIONAL_QUOTES: MotivationalQuote[] = [
  {
    id: 'mot-1',
    bangla: 'আজকের এক ঘণ্টার গভীর মনোযোগ আগামীকালের একশত দুশ্চিন্তাকে দূর করে দেয়। ফজর থেকে শুরু হোক সাফল্যের দিন।',
    english: 'One hour of deep, distraction-free focus today prevents a hundred regrets tomorrow. Begin strong after Fajr.',
    author: 'ZIHNORA Discipline Code',
    tag: 'Deep Focus',
  },
  {
    id: 'mot-2',
    bangla: 'বড় স্বপ্ন শুধু ইচ্ছায় পূরণ হয় না; প্রতিদিন ছোট ছোট ধাপ, সালাতের শৃঙ্খলা আর নিয়মিত রিভিশনই তোমাকে শীর্ষে পৌঁছে দেবে।',
    english: 'Great goals are won through daily consistency, Salah-anchored discipline, and relentless active recall.',
    author: 'Ertisham Mottaki Mansibe (EM Mansibe)',
    tag: 'Consistency',
  },
  {
    id: 'mot-3',
    bangla: 'যে অধ্যায়টি আজ সবচেয়ে কঠিন মনে হচ্ছে, ৩ দিন পর স্পেসড রিপিটেশন শেষে সেটিই তোমার সবচেয়ে শক্তিশালী অস্ত্র হবে।',
    english: 'The topic that feels hardest today will become your strongest weapon after 3 rounds of spaced repetition.',
    author: 'Medical & HSC Mastery Principle',
    tag: 'Active Recall',
  },
  {
    id: 'mot-4',
    bangla: 'জ্ঞান তখনই নূরে পরিণত হয় যখন তা আল্লাহর সন্তুষ্টির নিয়তে এবং বিনয়ের সাথে অর্জন করা হয়।',
    english: 'Knowledge becomes light (Noor) when sought with sincerity for Allah, discipline, and humility.',
    author: 'Imam Al-Shafi’i Wisdom',
    tag: 'Ilm & Iman',
  },
  {
    id: 'mot-5',
    bangla: 'ক্লান্তি এলে থামবে না, বিশ্রাম নাও; তারপর দ্বিগুণ সংকল্প নিয়ে আবার টেবিলে ফিরে এসো।',
    english: 'When you feel tired, rest intentionally—do not quit. Return to your desk with renewed resolve.',
    author: 'Scholar Endurance',
    tag: 'Resilience',
  },
  {
    id: 'mot-6',
    bangla: 'মোবাইল দূরে রেখে ৪৫ মিনিট মনোযোগ দিয়ে পড়া, ৩ ঘণ্টা অমনোযোগী হয়ে বই খুলে রাখার চেয়ে অনেক উত্তম।',
    english: '45 minutes of phone-free deep study outperforms 3 hours of distracted textbook staring.',
    author: 'ZIHNORA Focus Rule',
    tag: 'Anti-Distraction',
  },
];

export function getDailyMotivation(offset = 0): MotivationalQuote {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const idx = (dayOfYear + offset + MOTIVATIONAL_QUOTES.length) % MOTIVATIONAL_QUOTES.length;
  return MOTIVATIONAL_QUOTES[idx];
}

export const IQ_CHALLENGES: IQChallenge[] = [
  {
    id: 'iq-1',
    category: 'Number Pattern',
    difficulty: 'Advanced',
    question: 'Find the missing number in the sequence: 2, 6, 12, 20, 30, ?',
    acceptedAnswers: ['42'],
    numericAnswer: 42,
    hint: 'Differences increase by 2 each step (+4, +6, +8, +10, ...), or n(n+1).',
    explanation: '6×7 = 42 (differences: +4, +6, +8, +10, +12 ⇒ 30 + 12 = 42).',
  },
  {
    id: 'iq-2',
    category: 'Clock Reasoning',
    difficulty: 'Advanced',
    question: 'What is the smaller angle (in degrees) between the hour and minute hands of a clock at 3:30?',
    acceptedAnswers: ['75', '75 deg', '75 degrees'],
    numericAnswer: 75,
    hint: 'At 3:30 the minute hand is at 180°, while the hour hand moves 0.5° per minute past 3.',
    explanation: 'Hour hand = 3×30° + 30×0.5° = 105°. Minute hand = 180°. |180° − 105°| = 75°.',
  },
  {
    id: 'iq-3',
    category: 'Coding-Decoding',
    difficulty: 'Advanced',
    question: 'If FOCUS is coded as GPDVT, how is MIND coded in the same letter-shift pattern?',
    acceptedAnswers: ['NJOE'],
    hint: 'Each letter shifts forward by +1 in the English alphabet.',
    explanation: 'M→N, I→J, N→O, D→E ⇒ NJOE.',
  },
  {
    id: 'iq-4',
    category: 'Number Pattern',
    difficulty: 'Very Hard',
    question: 'Find the next number in the series: 3, 7, 15, 31, 63, ?',
    acceptedAnswers: ['127'],
    numericAnswer: 127,
    hint: 'Compare each term to powers of 2, or double and add 1.',
    explanation: 'Each term is 2×prev + 1 (or 2^n − 1): 2×63 + 1 = 127.',
  },
  {
    id: 'iq-5',
    category: 'Logical Deduction',
    difficulty: 'Advanced',
    question: 'Pointing to a photograph, Tariq said: "He is the only son of my grandfather’s only son." Who is in the photograph if Tariq has no brothers?',
    acceptedAnswers: ['himself', 'tariq', 'me', 'self'],
    hint: 'My grandfather’s only son = Tariq’s father. Only son of Tariq’s father = ?',
    explanation: 'Grandfather’s only son is Tariq’s father, whose only son is Tariq himself.',
  },
  {
    id: 'iq-6',
    category: 'Number Pattern',
    difficulty: 'Very Hard',
    question: 'Find the missing term: 1, 1, 2, 3, 5, 8, 13, 21, ?',
    acceptedAnswers: ['34'],
    numericAnswer: 34,
    hint: 'Fibonacci sequence: each term equals the sum of the previous two.',
    explanation: '13 + 21 = 34.',
  },
  {
    id: 'iq-7',
    category: 'Analytical Reasoning',
    difficulty: 'Very Hard',
    question: 'A snail climbs 3 meters up a 10-meter wall every day and slips down 2 meters every night. On which day does it first reach the top?',
    acceptedAnswers: ['8', '8th', 'day 8', '8th day'],
    numericAnswer: 8,
    hint: 'Once it reaches 10 m during daytime, it does not slip back at night.',
    explanation: 'After 7 full days & nights it is at 7 m. On Day 8 morning it climbs +3 m to 10 m and reaches the top.',
  },
  {
    id: 'iq-8',
    category: 'Spatial Logic',
    difficulty: 'Expert',
    question: 'A 3×3×3 wooden cube is painted blue on all 6 outer faces and then cut into 27 identical 1×1×1 unit cubes. How many small cubes have NO blue paint at all?',
    acceptedAnswers: ['1'],
    numericAnswer: 1,
    hint: 'Only the interior (n − 2)³ unit cubes remain unpainted.',
    explanation: '(3 − 2)³ = 1³ = 1 core cube in the exact center.',
  },
  {
    id: 'iq-9',
    category: 'Calendar Logic',
    difficulty: 'Advanced',
    question: 'If 1st January of a non-leap year is Monday, what day of the week is 1st February of the same year?',
    acceptedAnswers: ['thursday'],
    hint: 'January has 31 days; find 31 mod 7.',
    explanation: '31 days = 4 weeks + 3 odd days. Monday + 3 days = Thursday.',
  },
  {
    id: 'iq-10',
    category: 'Number Matrix',
    difficulty: 'Expert',
    question: 'If 2 ⊕ 3 = 13, 3 ⊕ 4 = 25, and 5 ⊕ 6 = 61, what is 4 ⊕ 7?',
    acceptedAnswers: ['65'],
    numericAnswer: 65,
    hint: 'Look at a² + b².',
    explanation: '2²+3²=13, 3²+4²=25, 5²+6²=61. Therefore 4²+7² = 16 + 49 = 65.',
  },
  {
    id: 'iq-11',
    category: 'Verbal IQ',
    difficulty: 'Advanced',
    question: 'Book is to Author as Symphony is to ___?',
    acceptedAnswers: ['composer', 'musician'],
    hint: 'Who creates a musical symphony?',
    explanation: 'An author creates a book; a composer creates a symphony.',
  },
  {
    id: 'iq-12',
    category: 'Direction Sense',
    difficulty: 'Advanced',
    question: 'Nabil walks 4 km North, turns right and walks 3 km East. What is the shortest straight-line distance (in km) from his starting point?',
    acceptedAnswers: ['5', '5 km'],
    numericAnswer: 5,
    hint: 'Apply the Pythagorean theorem on the 3-4 right triangle.',
    explanation: '√(4² + 3²) = √(16 + 9) = 5 km.',
  },
  {
    id: 'iq-13',
    category: 'Syllogism',
    difficulty: 'Very Hard',
    question: 'If 5 machines take 5 minutes to make 5 widgets, how many minutes would 100 machines take to make 100 widgets?',
    acceptedAnswers: ['5', '5 minutes', '5 mins'],
    numericAnswer: 5,
    hint: 'Each machine makes 1 widget independently.',
    explanation: 'Rate per machine = 1 widget in 5 minutes. 100 machines working simultaneously take 5 minutes for 100 widgets.',
  },
  {
    id: 'iq-14',
    category: 'Number Pattern',
    difficulty: 'Expert',
    question: 'Find the missing number: 1, 4, 27, 256, ?',
    acceptedAnswers: ['3125'],
    numericAnswer: 3125,
    hint: 'Express each term as n^n.',
    explanation: '1¹=1, 2²=4, 3³=27, 4⁴=256, 5⁵ = 3125.',
  },
  {
    id: 'iq-15',
    category: 'Ratio & Age',
    difficulty: 'Very Hard',
    question: 'A father is 4 times as old as his son. In 20 years, he will be twice as old as his son. How old is the son now?',
    acceptedAnswers: ['10', '10 years'],
    numericAnswer: 10,
    hint: 'Let son = x, father = 4x; solve 4x + 20 = 2(x + 20).',
    explanation: '4x + 20 = 2x + 40 ⇒ 2x = 20 ⇒ x = 10 years.',
  },
  {
    id: 'iq-16',
    category: 'Letter Series',
    difficulty: 'Advanced',
    question: 'Find the next letter in the pattern: A, C, F, J, O, ?',
    acceptedAnswers: ['U'],
    hint: 'Positions in alphabet: 1, 3, 6, 10, 15, ... (triangular numbers).',
    explanation: 'Gaps are +2, +3, +4, +5, +6 ⇒ 15 + 6 = 21st letter = U.',
  },
  {
    id: 'iq-17',
    category: 'Lateral Logic',
    difficulty: 'Very Hard',
    question: 'In a race, you overtake the person in 2nd place right before the finish line. What position are you in now?',
    acceptedAnswers: ['2', '2nd', 'second'],
    numericAnswer: 2,
    hint: 'If you pass 2nd place, you take their spot—not 1st!',
    explanation: 'Taking the position of the person in 2nd place puts you in 2nd place.',
  },
  {
    id: 'iq-18',
    category: 'Combinatorics IQ',
    difficulty: 'Expert',
    question: 'There are 6 people in a study circle. Each person shakes hands with every other person exactly once. How many total handshakes occur?',
    acceptedAnswers: ['15'],
    numericAnswer: 15,
    hint: 'Use n(n − 1) / 2.',
    explanation: '6 × 5 / 2 = 15 handshakes.',
  },
  {
    id: 'iq-19',
    category: 'Truth & Liar Logic',
    difficulty: 'Expert',
    question: 'A lily pad in a pond doubles in size every day. If it takes 48 days to cover the entire pond, on which day does it cover half the pond?',
    acceptedAnswers: ['47', '47th', 'day 47'],
    numericAnswer: 47,
    hint: 'Work backwards one doubling step from Day 48.',
    explanation: 'Since it doubles each day, it must be half-covered on Day 47.',
  },
  {
    id: 'iq-20',
    category: 'Number Logic',
    difficulty: 'Very Hard',
    question: 'What is the next prime number after 47?',
    acceptedAnswers: ['53'],
    numericAnswer: 53,
    hint: 'Check 49 (=7²), 51 (=3×17), 53.',
    explanation: '49 = 7×7 and 51 = 3×17 are composite; 53 is prime.',
  },
  {
    id: 'iq-21',
    category: 'Mirror & Symmetry',
    difficulty: 'Advanced',
    question: 'How many capital letters in the word "MATH" look identical in a vertical plane mirror?',
    acceptedAnswers: ['4'],
    numericAnswer: 4,
    hint: 'Check bilateral vertical symmetry of M, A, T, H individually.',
    explanation: 'All 4 letters — M, A, T, and H — have vertical mirror symmetry.',
  },
  {
    id: 'iq-22',
    category: 'Cryptarithmetic',
    difficulty: 'Expert',
    question: 'Find the smallest positive integer (> 1) that leaves remainder 1 when divided by 2, 3, 4, 5, and 6.',
    acceptedAnswers: ['61'],
    numericAnswer: 61,
    hint: 'Compute LCM(2, 3, 4, 5, 6) + 1.',
    explanation: 'LCM(2, 3, 4, 5, 6) = 60. Smallest solution > 1 is 60 + 1 = 61.',
  },
  {
    id: 'iq-23',
    category: 'Set Reasoning',
    difficulty: 'Very Hard',
    question: 'In a class of 40 students, 24 like Physics, 20 like Chemistry, and 6 like neither. How many like BOTH Physics and Chemistry?',
    acceptedAnswers: ['10'],
    numericAnswer: 10,
    hint: 'Students liking at least one = 40 − 6 = 34. Use |A ∪ B| = |A| + |B| − |A ∩ B|.',
    explanation: '24 + 20 − 34 = 10 students like both.',
  },
  {
    id: 'iq-24',
    category: 'Speed & Logic',
    difficulty: 'Expert',
    question: 'A train 120 m long crosses a pole in 6 seconds. What is its speed in km/h?',
    acceptedAnswers: ['72', '72 km/h'],
    numericAnswer: 72,
    hint: 'Speed in m/s = 120 / 6 = 20 m/s; multiply by 18/5.',
    explanation: '20 m/s × (18/5) = 72 km/h.',
  },
];
