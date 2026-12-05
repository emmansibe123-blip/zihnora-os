import type { LibraryClassGrade } from '../types';

export interface NCTBSubjectMeta {
  id: string;
  nameEn: string;
  nameBn: string;
  grades: LibraryClassGrade[];
  keywords: string[];
}

export const NCTB_SUBJECTS: NCTBSubjectMeta[] = [
  // Common Core (Class 6-12)
  {
    id: 'bangla-1',
    nameEn: 'Bangla 1st Paper',
    nameBn: 'বাংলা ১ম পত্র',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['bangla 1st', 'bangla 1', 'বাংলা ১ম', 'সাহিত্যপাঠ', 'চারুপাঠ', 'সপ্তবর্ণা', 'সাহিত্য কণিকা'],
  },
  {
    id: 'bangla-2',
    nameEn: 'Bangla 2nd Paper (Grammar)',
    nameBn: 'বাংলা ২য় পত্র (ব্যাকরণ)',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['bangla 2nd', 'bangla 2', 'বাংলা ২য়', 'বাংলা ব্যাকরণ', 'নির্মিতি', 'ব্যাকরণ'],
  },
  {
    id: 'english-1',
    nameEn: 'English 1st Paper',
    nameBn: 'ইংরেজি ১ম পত্র',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['english for today', 'english 1st', 'english 1', 'ইংরেজি ১ম'],
  },
  {
    id: 'english-2',
    nameEn: 'English 2nd Paper (Grammar)',
    nameBn: 'ইংরেজি ২য় পত্র (গ্রামার)',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['english 2nd', 'english 2', 'english grammar', 'ইংরেজি ২য়'],
  },
  {
    id: 'ict',
    nameEn: 'ICT (Info & Communication Tech)',
    nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি (ICT)',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['ict', 'information and communication', 'তথ্য ও যোগাযোগ', 'ডিজিটাল প্রযুক্তি', 'digital technology'],
  },

  // Class 6-8 Specific & New/Core NCTB
  {
    id: 'math-gen',
    nameEn: 'Mathematics',
    nameBn: 'গণিত (সাধারণ)',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['mathematics', 'general math', 'গণিত', 'সাধারণ গণিত'],
  },
  {
    id: 'science-gen',
    nameEn: 'General Science',
    nameBn: 'বিজ্ঞান (সাধারণ)',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['general science', 'science', 'বিজ্ঞান', 'অনুসন্ধানী পাঠ', 'অনুশীলন বই'],
  },
  {
    id: 'bgs',
    nameEn: 'Bangladesh & Global Studies',
    nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['bangladesh and global', 'bgs', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস ও সামাজিক বিজ্ঞান'],
  },
  {
    id: 'islam',
    nameEn: 'Islam & Moral Education',
    nameBn: 'ইসলাম ও নৈতিক শিক্ষা',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['islam', 'ইসলাম ও নৈতিক', 'ইসলাম শিক্ষা'],
  },
  {
    id: 'hindu',
    nameEn: 'Hindu Religion & Moral Ed.',
    nameBn: 'হিন্দুধর্ম ও নৈতিক শিক্ষা',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['hindu', 'হিন্দুধর্ম'],
  },
  {
    id: 'buddhist',
    nameEn: 'Buddhist Religion & Moral Ed.',
    nameBn: 'বৌদ্ধধর্ম ও নৈতিক শিক্ষা',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['buddhist', 'বৌদ্ধধর্ম'],
  },
  {
    id: 'christian',
    nameEn: 'Christian Religion & Moral Ed.',
    nameBn: 'খ্রিষ্টধর্ম ও নৈতিক শিক্ষা',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['christian', 'খ্রিষ্টধর্ম'],
  },
  {
    id: 'agriculture',
    nameEn: 'Agriculture Studies',
    nameBn: 'কৃষিশিক্ষা',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['agriculture', 'কৃষিশিক্ষা', 'কৃষি'],
  },
  {
    id: 'home-science',
    nameEn: 'Home Science',
    nameBn: 'গার্হস্থ্য বিজ্ঞান',
    grades: ['6', '7', '8', '9', '10', '11', '12'],
    keywords: ['home science', 'গার্হস্থ্য বিজ্ঞান', 'গার্হস্থ্য'],
  },
  {
    id: 'work-life',
    nameEn: 'Work & Life Oriented Education',
    nameBn: 'কর্ম ও জীবনমুখী শিক্ষা',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['work and life', 'কর্ম ও জীবনমুখী', 'জীবন ও জীবিকা'],
  },
  {
    id: 'physical-ed',
    nameEn: 'Physical Education & Health',
    nameBn: 'শারীরিক শিক্ষা ও স্বাস্থ্য',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['physical education', 'স্বাস্থ্য সুরক্ষা', 'শারীরিক শিক্ষা'],
  },
  {
    id: 'arts-crafts',
    nameEn: 'Arts & Crafts',
    nameBn: 'চারু ও কারুকলা',
    grades: ['6', '7', '8', '9', '10'],
    keywords: ['arts', 'crafts', 'চারু ও কারুকলা', 'শিল্প ও সংস্কৃতি'],
  },

  // SSC & HSC Science
  {
    id: 'physics',
    nameEn: 'Physics',
    nameBn: 'পদার্থবিজ্ঞান',
    grades: ['9', '10'],
    keywords: ['physics', 'পদার্থবিজ্ঞান'],
  },
  {
    id: 'physics-1',
    nameEn: 'Physics 1st Paper',
    nameBn: 'পদার্থবিজ্ঞান ১ম পত্র',
    grades: ['11', '12'],
    keywords: ['physics 1st', 'physics 1', 'পদার্থবিজ্ঞান ১ম'],
  },
  {
    id: 'physics-2',
    nameEn: 'Physics 2nd Paper',
    nameBn: 'পদার্থবিজ্ঞান ২য় পত্র',
    grades: ['11', '12'],
    keywords: ['physics 2nd', 'physics 2', 'পদার্থবিজ্ঞান ২য়'],
  },
  {
    id: 'chemistry',
    nameEn: 'Chemistry',
    nameBn: 'রসায়ন',
    grades: ['9', '10'],
    keywords: ['chemistry', 'রসায়ন'],
  },
  {
    id: 'chemistry-1',
    nameEn: 'Chemistry 1st Paper',
    nameBn: 'রসায়ন ১ম পত্র',
    grades: ['11', '12'],
    keywords: ['chemistry 1st', 'chemistry 1', 'রসায়ন ১ম'],
  },
  {
    id: 'chemistry-2',
    nameEn: 'Chemistry 2nd Paper',
    nameBn: 'রসায়ন ২য় পত্র',
    grades: ['11', '12'],
    keywords: ['chemistry 2nd', 'chemistry 2', 'রসায়ন ২য়'],
  },
  {
    id: 'biology',
    nameEn: 'Biology',
    nameBn: 'জীববিজ্ঞান',
    grades: ['9', '10'],
    keywords: ['biology', 'জীববিজ্ঞান'],
  },
  {
    id: 'biology-1',
    nameEn: 'Biology 1st Paper (Botany)',
    nameBn: 'জীববিজ্ঞান ১ম পত্র (উদ্ভিদবিজ্ঞান)',
    grades: ['11', '12'],
    keywords: ['biology 1st', 'botany', 'জীববিজ্ঞান ১ম', 'উদ্ভিদবিজ্ঞান'],
  },
  {
    id: 'biology-2',
    nameEn: 'Biology 2nd Paper (Zoology)',
    nameBn: 'জীববিজ্ঞান ২য় পত্র (প্রাণিবিজ্ঞান)',
    grades: ['11', '12'],
    keywords: ['biology 2nd', 'zoology', 'জীববিজ্ঞান ২য়', 'প্রাণিবিজ্ঞান'],
  },
  {
    id: 'higher-math',
    nameEn: 'Higher Mathematics',
    nameBn: 'উচ্চতর গণিত',
    grades: ['9', '10'],
    keywords: ['higher math', 'higher mathematics', 'উচ্চতর গণিত'],
  },
  {
    id: 'higher-math-1',
    nameEn: 'Higher Math 1st Paper',
    nameBn: 'উচ্চতর গণিত ১ম পত্র',
    grades: ['11', '12'],
    keywords: ['higher math 1st', 'উচ্চতর গণিত ১ম'],
  },
  {
    id: 'higher-math-2',
    nameEn: 'Higher Math 2nd Paper',
    nameBn: 'উচ্চতর গণিত ২য় পত্র',
    grades: ['11', '12'],
    keywords: ['higher math 2nd', 'উচ্চতর গণিত ২য়'],
  },

  // Business Studies (SSC & HSC)
  {
    id: 'accounting',
    nameEn: 'Accounting',
    nameBn: 'হিসাববিজ্ঞান',
    grades: ['9', '10', '11', '12'],
    keywords: ['accounting', 'হিসাববিজ্ঞান'],
  },
  {
    id: 'finance',
    nameEn: 'Finance, Banking & Insurance',
    nameBn: 'ফিন্যান্স, ব্যাংকিং ও বিমা',
    grades: ['9', '10', '11', '12'],
    keywords: ['finance', 'banking', 'ফিন্যান্স', 'ব্যাংকিং'],
  },
  {
    id: 'business-ent',
    nameEn: 'Business Entrepreneurship',
    nameBn: 'ব্যবসায় উদ্যোগ',
    grades: ['9', '10'],
    keywords: ['business entrepreneurship', 'ব্যবসায় উদ্যোগ'],
  },
  {
    id: 'business-org',
    nameEn: 'Business Org. & Management',
    nameBn: 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা',
    grades: ['11', '12'],
    keywords: ['business organization', 'management', 'ব্যবসায় সংগঠন', 'ব্যবস্থাপনা'],
  },
  {
    id: 'marketing',
    nameEn: 'Production Mgmt. & Marketing',
    nameBn: 'উৎপাদন ব্যবস্থাপনা ও বিপণন',
    grades: ['11', '12'],
    keywords: ['marketing', 'production management', 'বিপণন', 'উৎপাদন ব্যবস্থাপনা'],
  },

  // Humanities / Arts (SSC & HSC)
  {
    id: 'history',
    nameEn: 'History & World Civilization',
    nameBn: 'ইতিহাস ও বিশ্বসভ্যতা',
    grades: ['9', '10', '11', '12'],
    keywords: ['history', 'ইতিহাস', 'বিশ্বসভ্যতা'],
  },
  {
    id: 'islamic-history',
    nameEn: 'Islamic History & Culture',
    nameBn: 'ইসলামের ইতিহাস ও সংস্কৃতি',
    grades: ['11', '12'],
    keywords: ['islamic history', 'ইসলামের ইতিহাস'],
  },
  {
    id: 'geography',
    nameEn: 'Geography & Environment',
    nameBn: 'ভূগোল ও পরিবেশ',
    grades: ['9', '10', '11', '12'],
    keywords: ['geography', 'ভূগোল'],
  },
  {
    id: 'civics',
    nameEn: 'Civics & Good Governance',
    nameBn: 'পৌরনীতি ও সুশাসন',
    grades: ['9', '10', '11', '12'],
    keywords: ['civics', 'governance', 'পৌরনীতি', 'নাগরিকতা', 'সুশাসন'],
  },
  {
    id: 'economics',
    nameEn: 'Economics',
    nameBn: 'অর্থনীতি',
    grades: ['9', '10', '11', '12'],
    keywords: ['economics', 'অর্থনীতি'],
  },
  {
    id: 'sociology',
    nameEn: 'Sociology',
    nameBn: 'সমাজবিজ্ঞান',
    grades: ['11', '12'],
    keywords: ['sociology', 'সমাজবিজ্ঞান'],
  },
  {
    id: 'social-work',
    nameEn: 'Social Work',
    nameBn: 'সমাজকর্ম',
    grades: ['11', '12'],
    keywords: ['social work', 'সমাজকর্ম'],
  },
  {
    id: 'logic',
    nameEn: 'Logic',
    nameBn: 'যুক্তিবিদ্যা',
    grades: ['11', '12'],
    keywords: ['logic', 'যুক্তিবিদ্যা'],
  },
  {
    id: 'psychology',
    nameEn: 'Psychology',
    nameBn: 'মনোবিজ্ঞান',
    grades: ['11', '12'],
    keywords: ['psychology', 'মনোবিজ্ঞান'],
  },
  {
    id: 'statistics',
    nameEn: 'Statistics',
    nameBn: 'পরিসংখ্যান',
    grades: ['11', '12'],
    keywords: ['statistics', 'পরিসংখ্যান'],
  },
];

export function getNctbSubjectsForGrade(grade: LibraryClassGrade | 'all'): NCTBSubjectMeta[] {
  if (grade === 'all') return NCTB_SUBJECTS;
  return NCTB_SUBJECTS.filter((s) => s.grades.includes(grade));
}

export function detectClassGradeFromText(text: string): LibraryClassGrade | null {
  const t = text.toLowerCase();
  if (/(\bclass\s*12\b|\b12th\b|\bhsc\s*2nd\b|২য়\s*পত্র|দ্বাদশ|শ্রেণি\s*১২|\b12\b\s*class)/.test(t)) return '12';
  if (/(\bclass\s*11\b|\b11th\b|\bhsc\s*1st\b|\bhsc\b|১ম\s*পত্র|একাদশ|শ্রেণি\s*১১)/.test(t)) return '11';
  if (/(\bclass\s*10\b|\b10th\b|\bssc\b|দশম|শ্রেণি\s*১০|৯ম[-–]১০ম)/.test(t)) return '10';
  if (/(\bclass\s*9\b|\b9th\b|নবম|শ্রেণি\s*৯)/.test(t)) return '9';
  if (/(\bclass\s*8\b|\b8th\b|\bjsc\b|অষ্টম|শ্রেণি\s*৮|৮ম)/.test(t)) return '8';
  if (/(\bclass\s*7\b|\b7th\b|সপ্তম|শ্রেণি\s*৭|৭ম)/.test(t)) return '7';
  if (/(\bclass\s*6\b|\b6th\b|ষষ্ঠ|শ্রেণি\s*৬|৬ষ্ঠ)/.test(t)) return '6';
  return null;
}

export function detectSubjectFromText(text: string, gradeHint?: LibraryClassGrade | null): string | null {
  const t = text.toLowerCase();
  const pool = gradeHint ? getNctbSubjectsForGrade(gradeHint) : NCTB_SUBJECTS;
  for (const sub of pool) {
    if (sub.keywords.some((kw) => t.includes(kw.toLowerCase()))) {
      return sub.nameEn;
    }
  }
  if (gradeHint) {
    for (const sub of NCTB_SUBJECTS) {
      if (sub.keywords.some((kw) => t.includes(kw.toLowerCase()))) {
        return sub.nameEn;
      }
    }
  }
  return null;
}
