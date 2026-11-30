export interface SurahAudioTrack {
  surahNum: number;
  nameEn: string;
  nameBn: string;
  arabicName: string;
  versesCount: number;
  revelation: 'Meccan' | 'Medinan';
}

export interface SurahAyahTranslation {
  num: number;
  arabic: string;
  bangla: string;
}

export const BANGLA_QURAN_TRANSLATOR = {
  id: 'bn.bengali' as const,
  nameBn: 'মাওলানা মহিউদ্দীন খান (রহ.)',
  nameEn: 'Maulana Muhiuddin Khan (Bangladesh)',
  altId: 'bn.hoque' as const,
  altNameBn: 'ড. জহুরুল হক',
  altNameEn: 'Dr. Zohurul Hoque (Bangladesh)',
};

export const ALAFASY_SURAHS: SurahAudioTrack[] = [
  {
    "surahNum": 1,
    "nameEn": "Al-Faatiha",
    "nameBn": "আল-ফাতিহা",
    "arabicName": "ٱلْفَاتِحَةِ",
    "versesCount": 7,
    "revelation": "Meccan"
  },
  {
    "surahNum": 2,
    "nameEn": "Al-Baqara",
    "nameBn": "আল-বাকারা",
    "arabicName": "البَقَرَةِ",
    "versesCount": 286,
    "revelation": "Medinan"
  },
  {
    "surahNum": 3,
    "nameEn": "Aal-i-Imraan",
    "nameBn": "আলে-ইমরান",
    "arabicName": "آلِ عِمۡرَانَ",
    "versesCount": 200,
    "revelation": "Medinan"
  },
  {
    "surahNum": 4,
    "nameEn": "An-Nisaa",
    "nameBn": "আন-নিসা",
    "arabicName": "النِّسَاءِ",
    "versesCount": 176,
    "revelation": "Medinan"
  },
  {
    "surahNum": 5,
    "nameEn": "Al-Maaida",
    "nameBn": "আল-মায়িদাহ",
    "arabicName": "المَائـِدَةِ",
    "versesCount": 120,
    "revelation": "Medinan"
  },
  {
    "surahNum": 6,
    "nameEn": "Al-An'aam",
    "nameBn": "আল-আনআম",
    "arabicName": "الأَنۡعَامِ",
    "versesCount": 165,
    "revelation": "Meccan"
  },
  {
    "surahNum": 7,
    "nameEn": "Al-A'raaf",
    "nameBn": "আল-আরাফ",
    "arabicName": "الأَعۡرَافِ",
    "versesCount": 206,
    "revelation": "Meccan"
  },
  {
    "surahNum": 8,
    "nameEn": "Al-Anfaal",
    "nameBn": "আল-আনফাল",
    "arabicName": "الأَنفَالِ",
    "versesCount": 75,
    "revelation": "Medinan"
  },
  {
    "surahNum": 9,
    "nameEn": "At-Tawba",
    "nameBn": "আত-তাওবাহ",
    "arabicName": "التَّوۡبَةِ",
    "versesCount": 129,
    "revelation": "Medinan"
  },
  {
    "surahNum": 10,
    "nameEn": "Yunus",
    "nameBn": "ইউনুস",
    "arabicName": "يُونُسَ",
    "versesCount": 109,
    "revelation": "Meccan"
  },
  {
    "surahNum": 11,
    "nameEn": "Hud",
    "nameBn": "হুদ",
    "arabicName": "هُودٍ",
    "versesCount": 123,
    "revelation": "Meccan"
  },
  {
    "surahNum": 12,
    "nameEn": "Yusuf",
    "nameBn": "ইউসুফ",
    "arabicName": "يُوسُفَ",
    "versesCount": 111,
    "revelation": "Meccan"
  },
  {
    "surahNum": 13,
    "nameEn": "Ar-Ra'd",
    "nameBn": "আর-রাদ",
    "arabicName": "الرَّعۡدِ",
    "versesCount": 43,
    "revelation": "Medinan"
  },
  {
    "surahNum": 14,
    "nameEn": "Ibrahim",
    "nameBn": "ইবরাহিম",
    "arabicName": "إِبۡرَاهِيمَ",
    "versesCount": 52,
    "revelation": "Meccan"
  },
  {
    "surahNum": 15,
    "nameEn": "Al-Hijr",
    "nameBn": "আল-হিজর",
    "arabicName": "الحِجۡرِ",
    "versesCount": 99,
    "revelation": "Meccan"
  },
  {
    "surahNum": 16,
    "nameEn": "An-Nahl",
    "nameBn": "আন-নাহল",
    "arabicName": "النَّحۡلِ",
    "versesCount": 128,
    "revelation": "Meccan"
  },
  {
    "surahNum": 17,
    "nameEn": "Al-Israa",
    "nameBn": "বনি ইসরাইল",
    "arabicName": "الإِسۡرَاءِ",
    "versesCount": 111,
    "revelation": "Meccan"
  },
  {
    "surahNum": 18,
    "nameEn": "Al-Kahf",
    "nameBn": "আল-কাহফ",
    "arabicName": "الكَهۡفِ",
    "versesCount": 110,
    "revelation": "Meccan"
  },
  {
    "surahNum": 19,
    "nameEn": "Maryam",
    "nameBn": "মারইয়াম",
    "arabicName": "مَرۡيَمَ",
    "versesCount": 98,
    "revelation": "Meccan"
  },
  {
    "surahNum": 20,
    "nameEn": "Taa-Haa",
    "nameBn": "ত্বা-হা",
    "arabicName": "طه",
    "versesCount": 135,
    "revelation": "Meccan"
  },
  {
    "surahNum": 21,
    "nameEn": "Al-Anbiyaa",
    "nameBn": "আল-আম্বিয়া",
    "arabicName": "الأَنبِيَاءِ",
    "versesCount": 112,
    "revelation": "Meccan"
  },
  {
    "surahNum": 22,
    "nameEn": "Al-Hajj",
    "nameBn": "আল-হজ্জ",
    "arabicName": "الحَجِّ",
    "versesCount": 78,
    "revelation": "Medinan"
  },
  {
    "surahNum": 23,
    "nameEn": "Al-Muminoon",
    "nameBn": "আল-মুমিনুন",
    "arabicName": "المُؤۡمِنُونَ",
    "versesCount": 118,
    "revelation": "Meccan"
  },
  {
    "surahNum": 24,
    "nameEn": "An-Noor",
    "nameBn": "আন-নূর",
    "arabicName": "النُّورِ",
    "versesCount": 64,
    "revelation": "Medinan"
  },
  {
    "surahNum": 25,
    "nameEn": "Al-Furqaan",
    "nameBn": "আল-ফুরকান",
    "arabicName": "الفُرۡقَانِ",
    "versesCount": 77,
    "revelation": "Meccan"
  },
  {
    "surahNum": 26,
    "nameEn": "Ash-Shu'araa",
    "nameBn": "আশ-শুআরা",
    "arabicName": "الشُّعَرَاءِ",
    "versesCount": 227,
    "revelation": "Meccan"
  },
  {
    "surahNum": 27,
    "nameEn": "An-Naml",
    "nameBn": "আন-নামল",
    "arabicName": "النَّمۡلِ",
    "versesCount": 93,
    "revelation": "Meccan"
  },
  {
    "surahNum": 28,
    "nameEn": "Al-Qasas",
    "nameBn": "আল-কাসাস",
    "arabicName": "القَصَصِ",
    "versesCount": 88,
    "revelation": "Meccan"
  },
  {
    "surahNum": 29,
    "nameEn": "Al-Ankaboot",
    "nameBn": "আল-আনকাবুত",
    "arabicName": "العَنكَبُوتِ",
    "versesCount": 69,
    "revelation": "Meccan"
  },
  {
    "surahNum": 30,
    "nameEn": "Ar-Room",
    "nameBn": "আর-রূম",
    "arabicName": "الرُّومِ",
    "versesCount": 60,
    "revelation": "Meccan"
  },
  {
    "surahNum": 31,
    "nameEn": "Luqman",
    "nameBn": "লুকমান",
    "arabicName": "لُقۡمَانَ",
    "versesCount": 34,
    "revelation": "Meccan"
  },
  {
    "surahNum": 32,
    "nameEn": "As-Sajda",
    "nameBn": "আস-সাজদাহ",
    "arabicName": "السَّجۡدَةِ",
    "versesCount": 30,
    "revelation": "Meccan"
  },
  {
    "surahNum": 33,
    "nameEn": "Al-Ahzaab",
    "nameBn": "আল-আহযাব",
    "arabicName": "الأَحۡزَابِ",
    "versesCount": 73,
    "revelation": "Medinan"
  },
  {
    "surahNum": 34,
    "nameEn": "Saba",
    "nameBn": "সাবা",
    "arabicName": "سَبَإٍ",
    "versesCount": 54,
    "revelation": "Meccan"
  },
  {
    "surahNum": 35,
    "nameEn": "Faatir",
    "nameBn": "ফাতির",
    "arabicName": "فَاطِرٍ",
    "versesCount": 45,
    "revelation": "Meccan"
  },
  {
    "surahNum": 36,
    "nameEn": "Yaseen",
    "nameBn": "ইয়াসীন",
    "arabicName": "يسٓ",
    "versesCount": 83,
    "revelation": "Meccan"
  },
  {
    "surahNum": 37,
    "nameEn": "As-Saaffaat",
    "nameBn": "আস-সাফফাত",
    "arabicName": "الصَّافَّاتِ",
    "versesCount": 182,
    "revelation": "Meccan"
  },
  {
    "surahNum": 38,
    "nameEn": "Saad",
    "nameBn": "সোয়াদ",
    "arabicName": "صٓ",
    "versesCount": 88,
    "revelation": "Meccan"
  },
  {
    "surahNum": 39,
    "nameEn": "Az-Zumar",
    "nameBn": "আয-যুমার",
    "arabicName": "الزُّمَرِ",
    "versesCount": 75,
    "revelation": "Meccan"
  },
  {
    "surahNum": 40,
    "nameEn": "Ghafir",
    "nameBn": "আল-মুমিন (গাফির)",
    "arabicName": "غَافِرٍ",
    "versesCount": 85,
    "revelation": "Meccan"
  },
  {
    "surahNum": 41,
    "nameEn": "Fussilat",
    "nameBn": "হা-মীম সাজদাহ",
    "arabicName": "فُصِّلَتۡ",
    "versesCount": 54,
    "revelation": "Meccan"
  },
  {
    "surahNum": 42,
    "nameEn": "Ash-Shura",
    "nameBn": "আশ-শূরা",
    "arabicName": "الشُّورَىٰ",
    "versesCount": 53,
    "revelation": "Meccan"
  },
  {
    "surahNum": 43,
    "nameEn": "Az-Zukhruf",
    "nameBn": "আয-যুখরুফ",
    "arabicName": "الزُّخۡرُفِ",
    "versesCount": 89,
    "revelation": "Meccan"
  },
  {
    "surahNum": 44,
    "nameEn": "Ad-Dukhaan",
    "nameBn": "আদ-দুখান",
    "arabicName": "الدُّخَانِ",
    "versesCount": 59,
    "revelation": "Meccan"
  },
  {
    "surahNum": 45,
    "nameEn": "Al-Jaathiya",
    "nameBn": "আল-জাসিয়াহ",
    "arabicName": "الجَاثِيَةِ",
    "versesCount": 37,
    "revelation": "Meccan"
  },
  {
    "surahNum": 46,
    "nameEn": "Al-Ahqaf",
    "nameBn": "আল-আহকাফ",
    "arabicName": "الأَحۡقَافِ",
    "versesCount": 35,
    "revelation": "Meccan"
  },
  {
    "surahNum": 47,
    "nameEn": "Muhammad",
    "nameBn": "মুহাম্মাদ",
    "arabicName": "مُحَمَّدٍ",
    "versesCount": 38,
    "revelation": "Medinan"
  },
  {
    "surahNum": 48,
    "nameEn": "Al-Fath",
    "nameBn": "আল-ফাতহ",
    "arabicName": "الفَتۡحِ",
    "versesCount": 29,
    "revelation": "Medinan"
  },
  {
    "surahNum": 49,
    "nameEn": "Al-Hujuraat",
    "nameBn": "আল-হুজুরাত",
    "arabicName": "الحُجُرَاتِ",
    "versesCount": 18,
    "revelation": "Medinan"
  },
  {
    "surahNum": 50,
    "nameEn": "Qaaf",
    "nameBn": "ক্বাফ",
    "arabicName": "قٓ",
    "versesCount": 45,
    "revelation": "Meccan"
  },
  {
    "surahNum": 51,
    "nameEn": "Adh-Dhaariyat",
    "nameBn": "আয-যারিয়াত",
    "arabicName": "الذَّارِيَاتِ",
    "versesCount": 60,
    "revelation": "Meccan"
  },
  {
    "surahNum": 52,
    "nameEn": "At-Tur",
    "nameBn": "আত-তূর",
    "arabicName": "الطُّورِ",
    "versesCount": 49,
    "revelation": "Meccan"
  },
  {
    "surahNum": 53,
    "nameEn": "An-Najm",
    "nameBn": "আন-নাজম",
    "arabicName": "النَّجۡمِ",
    "versesCount": 62,
    "revelation": "Meccan"
  },
  {
    "surahNum": 54,
    "nameEn": "Al-Qamar",
    "nameBn": "আল-কামার",
    "arabicName": "القَمَرِ",
    "versesCount": 55,
    "revelation": "Meccan"
  },
  {
    "surahNum": 55,
    "nameEn": "Ar-Rahmaan",
    "nameBn": "আর-রহমান",
    "arabicName": "الرَّحۡمَٰن",
    "versesCount": 78,
    "revelation": "Medinan"
  },
  {
    "surahNum": 56,
    "nameEn": "Al-Waaqia",
    "nameBn": "আল-ওয়াকিয়া",
    "arabicName": "الوَاقِعَةِ",
    "versesCount": 96,
    "revelation": "Meccan"
  },
  {
    "surahNum": 57,
    "nameEn": "Al-Hadid",
    "nameBn": "আল-হাদীদ",
    "arabicName": "الحَدِيدِ",
    "versesCount": 29,
    "revelation": "Medinan"
  },
  {
    "surahNum": 58,
    "nameEn": "Al-Mujaadila",
    "nameBn": "আল-মুজাদালাহ",
    "arabicName": "المُجَادلَةِ",
    "versesCount": 22,
    "revelation": "Medinan"
  },
  {
    "surahNum": 59,
    "nameEn": "Al-Hashr",
    "nameBn": "আল-হাশর",
    "arabicName": "الحَشۡرِ",
    "versesCount": 24,
    "revelation": "Medinan"
  },
  {
    "surahNum": 60,
    "nameEn": "Al-Mumtahana",
    "nameBn": "আল-মুমতাহিনা",
    "arabicName": "المُمۡتَحنَةِ",
    "versesCount": 13,
    "revelation": "Medinan"
  },
  {
    "surahNum": 61,
    "nameEn": "As-Saff",
    "nameBn": "আস-সাফ",
    "arabicName": "الصَّفِّ",
    "versesCount": 14,
    "revelation": "Medinan"
  },
  {
    "surahNum": 62,
    "nameEn": "Al-Jumu'a",
    "nameBn": "আল-জুমুআহ",
    "arabicName": "الجُمُعَةِ",
    "versesCount": 11,
    "revelation": "Medinan"
  },
  {
    "surahNum": 63,
    "nameEn": "Al-Munaafiqoon",
    "nameBn": "আল-মুনাফিকুন",
    "arabicName": "المُنَافِقُونَ",
    "versesCount": 11,
    "revelation": "Medinan"
  },
  {
    "surahNum": 64,
    "nameEn": "At-Taghaabun",
    "nameBn": "আত-তাগাবুন",
    "arabicName": "التَّغَابُنِ",
    "versesCount": 18,
    "revelation": "Medinan"
  },
  {
    "surahNum": 65,
    "nameEn": "At-Talaaq",
    "nameBn": "আত-তালাক",
    "arabicName": "الطَّلَاقِ",
    "versesCount": 12,
    "revelation": "Medinan"
  },
  {
    "surahNum": 66,
    "nameEn": "At-Tahrim",
    "nameBn": "আত-তাহরীম",
    "arabicName": "التَّحۡرِيمِ",
    "versesCount": 12,
    "revelation": "Medinan"
  },
  {
    "surahNum": 67,
    "nameEn": "Al-Mulk",
    "nameBn": "আল-মুলক",
    "arabicName": "المُلۡكِ",
    "versesCount": 30,
    "revelation": "Meccan"
  },
  {
    "surahNum": 68,
    "nameEn": "Al-Qalam",
    "nameBn": "আল-ক্বালাম",
    "arabicName": "القَلَمِ",
    "versesCount": 52,
    "revelation": "Meccan"
  },
  {
    "surahNum": 69,
    "nameEn": "Al-Haaqqa",
    "nameBn": "আল-হাক্কাহ",
    "arabicName": "الحَاقَّةِ",
    "versesCount": 52,
    "revelation": "Meccan"
  },
  {
    "surahNum": 70,
    "nameEn": "Al-Ma'aarij",
    "nameBn": "আল-মাআরিজ",
    "arabicName": "المَعَارِجِ",
    "versesCount": 44,
    "revelation": "Meccan"
  },
  {
    "surahNum": 71,
    "nameEn": "Nooh",
    "nameBn": "নূহ",
    "arabicName": "نُوحٍ",
    "versesCount": 28,
    "revelation": "Meccan"
  },
  {
    "surahNum": 72,
    "nameEn": "Al-Jinn",
    "nameBn": "আল-জিন",
    "arabicName": "الجِنِّ",
    "versesCount": 28,
    "revelation": "Meccan"
  },
  {
    "surahNum": 73,
    "nameEn": "Al-Muzzammil",
    "nameBn": "আল-মুযযাম্মিল",
    "arabicName": "المُزَّمِّلِ",
    "versesCount": 20,
    "revelation": "Meccan"
  },
  {
    "surahNum": 74,
    "nameEn": "Al-Muddaththir",
    "nameBn": "আল-মুদ্দাসসির",
    "arabicName": "المُدَّثِّرِ",
    "versesCount": 56,
    "revelation": "Meccan"
  },
  {
    "surahNum": 75,
    "nameEn": "Al-Qiyaama",
    "nameBn": "আল-কিয়ামাহ",
    "arabicName": "القِيَامَةِ",
    "versesCount": 40,
    "revelation": "Meccan"
  },
  {
    "surahNum": 76,
    "nameEn": "Al-Insaan",
    "nameBn": "আদ-দাহর (আল-ইনসান)",
    "arabicName": "الإِنسَانِ",
    "versesCount": 31,
    "revelation": "Medinan"
  },
  {
    "surahNum": 77,
    "nameEn": "Al-Mursalaat",
    "nameBn": "আল-মুরসালাত",
    "arabicName": "المُرۡسَلَاتِ",
    "versesCount": 50,
    "revelation": "Meccan"
  },
  {
    "surahNum": 78,
    "nameEn": "An-Naba",
    "nameBn": "আন-নাবা",
    "arabicName": "النَّبَإِ",
    "versesCount": 40,
    "revelation": "Meccan"
  },
  {
    "surahNum": 79,
    "nameEn": "An-Naazi'aat",
    "nameBn": "আন-নাযিয়াত",
    "arabicName": "النَّازِعَاتِ",
    "versesCount": 46,
    "revelation": "Meccan"
  },
  {
    "surahNum": 80,
    "nameEn": "Abasa",
    "nameBn": "আবাসা",
    "arabicName": "عَبَسَ",
    "versesCount": 42,
    "revelation": "Meccan"
  },
  {
    "surahNum": 81,
    "nameEn": "At-Takwir",
    "nameBn": "আত-তাকভীর",
    "arabicName": "التَّكۡوِيرِ",
    "versesCount": 29,
    "revelation": "Meccan"
  },
  {
    "surahNum": 82,
    "nameEn": "Al-Infitaar",
    "nameBn": "আল-ইনফিতার",
    "arabicName": "الانفِطَارِ",
    "versesCount": 19,
    "revelation": "Meccan"
  },
  {
    "surahNum": 83,
    "nameEn": "Al-Mutaffifin",
    "nameBn": "আল-মুতাফফিফীন",
    "arabicName": "المُطَفِّفِينَ",
    "versesCount": 36,
    "revelation": "Meccan"
  },
  {
    "surahNum": 84,
    "nameEn": "Al-Inshiqaaq",
    "nameBn": "আল-ইনশিকাক",
    "arabicName": "الانشِقَاقِ",
    "versesCount": 25,
    "revelation": "Meccan"
  },
  {
    "surahNum": 85,
    "nameEn": "Al-Burooj",
    "nameBn": "আল-বুরূজ",
    "arabicName": "البُرُوجِ",
    "versesCount": 22,
    "revelation": "Meccan"
  },
  {
    "surahNum": 86,
    "nameEn": "At-Taariq",
    "nameBn": "আত-তারিক",
    "arabicName": "الطَّارِقِ",
    "versesCount": 17,
    "revelation": "Meccan"
  },
  {
    "surahNum": 87,
    "nameEn": "Al-A'laa",
    "nameBn": "আল-আলা",
    "arabicName": "الأَعۡلَىٰ",
    "versesCount": 19,
    "revelation": "Meccan"
  },
  {
    "surahNum": 88,
    "nameEn": "Al-Ghaashiya",
    "nameBn": "আল-গাশিয়াহ",
    "arabicName": "الغَاشِيَةِ",
    "versesCount": 26,
    "revelation": "Meccan"
  },
  {
    "surahNum": 89,
    "nameEn": "Al-Fajr",
    "nameBn": "আল-ফাজর",
    "arabicName": "الفَجۡرِ",
    "versesCount": 30,
    "revelation": "Meccan"
  },
  {
    "surahNum": 90,
    "nameEn": "Al-Balad",
    "nameBn": "আল-বালাদ",
    "arabicName": "البَلَدِ",
    "versesCount": 20,
    "revelation": "Meccan"
  },
  {
    "surahNum": 91,
    "nameEn": "Ash-Shams",
    "nameBn": "আশ-শামস",
    "arabicName": "الشَّمۡسِ",
    "versesCount": 15,
    "revelation": "Meccan"
  },
  {
    "surahNum": 92,
    "nameEn": "Al-Lail",
    "nameBn": "আল-লাইল",
    "arabicName": "اللَّيۡلِ",
    "versesCount": 21,
    "revelation": "Meccan"
  },
  {
    "surahNum": 93,
    "nameEn": "Ad-Dhuhaa",
    "nameBn": "আদ-দুহা",
    "arabicName": "الضُّحَىٰ",
    "versesCount": 11,
    "revelation": "Meccan"
  },
  {
    "surahNum": 94,
    "nameEn": "Ash-Sharh",
    "nameBn": "আশ-শারহ",
    "arabicName": "الشَّرۡحِ",
    "versesCount": 8,
    "revelation": "Meccan"
  },
  {
    "surahNum": 95,
    "nameEn": "At-Tin",
    "nameBn": "আত-তীন",
    "arabicName": "التِّينِ",
    "versesCount": 8,
    "revelation": "Meccan"
  },
  {
    "surahNum": 96,
    "nameEn": "Al-Alaq",
    "nameBn": "আল-আলাক",
    "arabicName": "العَلَقِ",
    "versesCount": 19,
    "revelation": "Meccan"
  },
  {
    "surahNum": 97,
    "nameEn": "Al-Qadr",
    "nameBn": "আল-কাদর",
    "arabicName": "القَدۡرِ",
    "versesCount": 5,
    "revelation": "Meccan"
  },
  {
    "surahNum": 98,
    "nameEn": "Al-Bayyina",
    "nameBn": "আল-বাইয়্যিনাহ",
    "arabicName": "البَيِّنَةِ",
    "versesCount": 8,
    "revelation": "Medinan"
  },
  {
    "surahNum": 99,
    "nameEn": "Az-Zalzala",
    "nameBn": "আয-যিলযাল",
    "arabicName": "الزَّلۡزَلَةِ",
    "versesCount": 8,
    "revelation": "Medinan"
  },
  {
    "surahNum": 100,
    "nameEn": "Al-Aadiyaat",
    "nameBn": "আল-আদিয়াত",
    "arabicName": "العَادِيَاتِ",
    "versesCount": 11,
    "revelation": "Meccan"
  },
  {
    "surahNum": 101,
    "nameEn": "Al-Qaari'a",
    "nameBn": "আল-কারিআহ",
    "arabicName": "القَارِعَةِ",
    "versesCount": 11,
    "revelation": "Meccan"
  },
  {
    "surahNum": 102,
    "nameEn": "At-Takaathur",
    "nameBn": "আত-তাকাসুর",
    "arabicName": "التَّكَاثُرِ",
    "versesCount": 8,
    "revelation": "Meccan"
  },
  {
    "surahNum": 103,
    "nameEn": "Al-Asr",
    "nameBn": "আল-আসর",
    "arabicName": "العَصۡرِ",
    "versesCount": 3,
    "revelation": "Meccan"
  },
  {
    "surahNum": 104,
    "nameEn": "Al-Humaza",
    "nameBn": "আল-হুমাযাহ",
    "arabicName": "الهُمَزَةِ",
    "versesCount": 9,
    "revelation": "Meccan"
  },
  {
    "surahNum": 105,
    "nameEn": "Al-Fil",
    "nameBn": "আল-ফীল",
    "arabicName": "الفِيلِ",
    "versesCount": 5,
    "revelation": "Meccan"
  },
  {
    "surahNum": 106,
    "nameEn": "Quraish",
    "nameBn": "কুরাইশ",
    "arabicName": "قُرَيۡشٍ",
    "versesCount": 4,
    "revelation": "Meccan"
  },
  {
    "surahNum": 107,
    "nameEn": "Al-Maa'un",
    "nameBn": "আল-মাউন",
    "arabicName": "المَاعُونِ",
    "versesCount": 7,
    "revelation": "Meccan"
  },
  {
    "surahNum": 108,
    "nameEn": "Al-Kawthar",
    "nameBn": "আল-কাউসার",
    "arabicName": "الكَوۡثَرِ",
    "versesCount": 3,
    "revelation": "Meccan"
  },
  {
    "surahNum": 109,
    "nameEn": "Al-Kaafiroon",
    "nameBn": "আল-কাফিরুন",
    "arabicName": "الكَافِرُونَ",
    "versesCount": 6,
    "revelation": "Meccan"
  },
  {
    "surahNum": 110,
    "nameEn": "An-Nasr",
    "nameBn": "আন-নাসর",
    "arabicName": "النَّصۡرِ",
    "versesCount": 3,
    "revelation": "Medinan"
  },
  {
    "surahNum": 111,
    "nameEn": "Al-Masad",
    "nameBn": "আল-লাহাব",
    "arabicName": "المَسَدِ",
    "versesCount": 5,
    "revelation": "Meccan"
  },
  {
    "surahNum": 112,
    "nameEn": "Al-Ikhlaas",
    "nameBn": "আল-ইখলাস",
    "arabicName": "الإِخۡلَاصِ",
    "versesCount": 4,
    "revelation": "Meccan"
  },
  {
    "surahNum": 113,
    "nameEn": "Al-Falaq",
    "nameBn": "আল-ফালাক",
    "arabicName": "الفَلَقِ",
    "versesCount": 5,
    "revelation": "Meccan"
  },
  {
    "surahNum": 114,
    "nameEn": "An-Naas",
    "nameBn": "আন-নাস",
    "arabicName": "النَّاسِ",
    "versesCount": 6,
    "revelation": "Meccan"
  }
];

export const OFFLINE_SURAH_TRANSLATIONS: Record<number, SurahAyahTranslation[]> = {
  "1": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
      "bangla": "শুরু করছি আল্লাহর নামে যিনি পরম করুণাময়, অতি দয়ালু।"
    },
    {
      "num": 2,
      "arabic": "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ",
      "bangla": "যাবতীয় প্রশংসা আল্লাহ তাআলার যিনি সকল সৃষ্টি জগতের পালনকর্তা।"
    },
    {
      "num": 3,
      "arabic": "ٱلرَّحْمَٰنِ ٱلرَّحِيمِ",
      "bangla": "যিনি নিতান্ত মেহেরবান ও দয়ালু।"
    },
    {
      "num": 4,
      "arabic": "مَٰلِكِ يَوْمِ ٱلدِّينِ",
      "bangla": "যিনি বিচার দিনের মালিক।"
    },
    {
      "num": 5,
      "arabic": "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
      "bangla": "আমরা একমাত্র তোমারই ইবাদত করি এবং শুধুমাত্র তোমারই সাহায্য প্রার্থনা করি।"
    },
    {
      "num": 6,
      "arabic": "ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ",
      "bangla": "আমাদেরকে সরল পথ দেখাও,"
    },
    {
      "num": 7,
      "arabic": "صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ",
      "bangla": "সে সমস্ত লোকের পথ, যাদেরকে তুমি নেয়ামত দান করেছ। তাদের পথ নয়, যাদের প্রতি তোমার গজব নাযিল হয়েছে এবং যারা পথভ্রষ্ট হয়েছে।"
    }
  ],
  "67": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ تَبَٰرَكَ ٱلَّذِى بِيَدِهِ ٱلْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَىْءٍۢ قَدِيرٌ",
      "bangla": "পূণ্যময় তিনি, যাঁর হাতে রাজত্ব। তিনি সবকিছুর উপর সর্বশক্তিমান।"
    },
    {
      "num": 2,
      "arabic": "ٱلَّذِى خَلَقَ ٱلْمَوْتَ وَٱلْحَيَوٰةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًۭا ۚ وَهُوَ ٱلْعَزِيزُ ٱلْغَفُورُ",
      "bangla": "যিনি সৃষ্টি করেছেন মরণ ও জীবন, যাতে তোমাদেরকে পরীক্ষা করেন-কে তোমাদের মধ্যে কর্মে শ্রেষ্ঠ? তিনি পরাক্রমশালী, ক্ষমাময়।"
    },
    {
      "num": 3,
      "arabic": "ٱلَّذِى خَلَقَ سَبْعَ سَمَٰوَٰتٍۢ طِبَاقًۭا ۖ مَّا تَرَىٰ فِى خَلْقِ ٱلرَّحْمَٰنِ مِن تَفَٰوُتٍۢ ۖ فَٱرْجِعِ ٱلْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍۢ",
      "bangla": "তিনি সপ্ত আকাশ স্তরে স্তরে সৃষ্টি করেছেন। তুমি করুণাময় আল্লাহ তা’আলার সৃষ্টিতে কোন তফাত দেখতে পাবে না। আবার দৃষ্টিফেরাও; কোন ফাটল দেখতে পাও কি?"
    },
    {
      "num": 4,
      "arabic": "ثُمَّ ٱرْجِعِ ٱلْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ ٱلْبَصَرُ خَاسِئًۭا وَهُوَ حَسِيرٌۭ",
      "bangla": "অতঃপর তুমি বার বার তাকিয়ে দেখ-তোমার দৃষ্টি ব্যর্থ ও পরিশ্রান্ত হয়ে তোমার দিকে ফিরে আসবে।"
    },
    {
      "num": 5,
      "arabic": "وَلَقَدْ زَيَّنَّا ٱلسَّمَآءَ ٱلدُّنْيَا بِمَصَٰبِيحَ وَجَعَلْنَٰهَا رُجُومًۭا لِّلشَّيَٰطِينِ ۖ وَأَعْتَدْنَا لَهُمْ عَذَابَ ٱلسَّعِيرِ",
      "bangla": "আমি সর্বনিম্ন আকাশকে প্রদীপমালা দ্বারা সুসজ্জত করেছি; সেগুলোকে শয়তানদের জন্যে ক্ষেপণাস্ত্রবৎ করেছি এবং প্রস্তুত করে রেখেছি তাদের জন্যে জলন্ত অগ্নির শাস্তি।"
    },
    {
      "num": 6,
      "arabic": "وَلِلَّذِينَ كَفَرُوا۟ بِرَبِّهِمْ عَذَابُ جَهَنَّمَ ۖ وَبِئْسَ ٱلْمَصِيرُ",
      "bangla": "যারা তাদের পালনকর্তাকে অস্বীকার করেছে তাদের জন্যে রয়েছে জাহান্নামের শাস্তি। সেটা কতই না নিকৃষ্ট স্থান।"
    },
    {
      "num": 7,
      "arabic": "إِذَآ أُلْقُوا۟ فِيهَا سَمِعُوا۟ لَهَا شَهِيقًۭا وَهِىَ تَفُورُ",
      "bangla": "যখন তারা তথায় নিক্ষিপ্ত হবে, তখন তার উৎক্ষিপ্ত গর্জন শুনতে পাবে।"
    },
    {
      "num": 8,
      "arabic": "تَكَادُ تَمَيَّزُ مِنَ ٱلْغَيْظِ ۖ كُلَّمَآ أُلْقِىَ فِيهَا فَوْجٌۭ سَأَلَهُمْ خَزَنَتُهَآ أَلَمْ يَأْتِكُمْ نَذِيرٌۭ",
      "bangla": "ক্রোধে জাহান্নাম যেন ফেটে পড়বে। যখনই তাতে কোন সম্প্রদায় নিক্ষিপ্ত হবে তখন তাদেরকে তার সিপাহীরা জিজ্ঞাসা করবে। তোমাদের কাছে কি কোন সতর্ককারী আগমন করেনি?"
    },
    {
      "num": 9,
      "arabic": "قَالُوا۟ بَلَىٰ قَدْ جَآءَنَا نَذِيرٌۭ فَكَذَّبْنَا وَقُلْنَا مَا نَزَّلَ ٱللَّهُ مِن شَىْءٍ إِنْ أَنتُمْ إِلَّا فِى ضَلَٰلٍۢ كَبِيرٍۢ",
      "bangla": "তারা বলবেঃ হ্যাঁ আমাদের কাছে সতর্ককারী আগমন করেছিল, অতঃপর আমরা মিথ্যারোপ করেছিলাম এবং বলেছিলামঃ আল্লাহ তা’আলা কোন কিছু নাজিল করেননি। তোমরা মহাবিভ্রান্তিতে পড়ে রয়েছ।"
    },
    {
      "num": 10,
      "arabic": "وَقَالُوا۟ لَوْ كُنَّا نَسْمَعُ أَوْ نَعْقِلُ مَا كُنَّا فِىٓ أَصْحَٰبِ ٱلسَّعِيرِ",
      "bangla": "তারা আরও বলবেঃ যদি আমরা শুনতাম অথবা বুদ্ধি খাটাতাম, তবে আমরা জাহান্নামবাসীদের মধ্যে থাকতাম না।"
    },
    {
      "num": 11,
      "arabic": "فَٱعْتَرَفُوا۟ بِذَنۢبِهِمْ فَسُحْقًۭا لِّأَصْحَٰبِ ٱلسَّعِيرِ",
      "bangla": "অতঃপর তারা তাদের অপরাধ স্বীকার করবে। জাহান্নামীরা দূর হোক।"
    },
    {
      "num": 12,
      "arabic": "إِنَّ ٱلَّذِينَ يَخْشَوْنَ رَبَّهُم بِٱلْغَيْبِ لَهُم مَّغْفِرَةٌۭ وَأَجْرٌۭ كَبِيرٌۭ",
      "bangla": "নিশ্চয় যারা তাদের পালনকর্তাকে না দেখে ভয় করে, তাদের জন্যে রয়েছে ক্ষমা ও মহাপুরস্কার।"
    },
    {
      "num": 13,
      "arabic": "وَأَسِرُّوا۟ قَوْلَكُمْ أَوِ ٱجْهَرُوا۟ بِهِۦٓ ۖ إِنَّهُۥ عَلِيمٌۢ بِذَاتِ ٱلصُّدُورِ",
      "bangla": "তোমরা তোমাদের কথা গোপনে বল অথবা প্রকাশ্যে বল, তিনি তো অন্তরের বিষয়াদি সম্পর্কে সম্যক অবগত।"
    },
    {
      "num": 14,
      "arabic": "أَلَا يَعْلَمُ مَنْ خَلَقَ وَهُوَ ٱللَّطِيفُ ٱلْخَبِيرُ",
      "bangla": "যিনি সৃষ্টি করেছেন, তিনি কি করে জানবেন না? তিনি সূক্ষ্নজ্ঞানী, সম্যক জ্ঞাত।"
    },
    {
      "num": 15,
      "arabic": "هُوَ ٱلَّذِى جَعَلَ لَكُمُ ٱلْأَرْضَ ذَلُولًۭا فَٱمْشُوا۟ فِى مَنَاكِبِهَا وَكُلُوا۟ مِن رِّزْقِهِۦ ۖ وَإِلَيْهِ ٱلنُّشُورُ",
      "bangla": "তিনি তোমাদের জন্যে পৃথিবীকে সুগম করেছেন, অতএব, তোমরা তার কাঁধে বিচরণ কর এবং তাঁর দেয়া রিযিক আহার কর। তাঁরই কাছে পুনরুজ্জীবন হবে।"
    },
    {
      "num": 16,
      "arabic": "ءَأَمِنتُم مَّن فِى ٱلسَّمَآءِ أَن يَخْسِفَ بِكُمُ ٱلْأَرْضَ فَإِذَا هِىَ تَمُورُ",
      "bangla": "তোমরা কি ভাবনামুক্ত হয়ে গেছ যে, আকাশে যিনি আছেন তিনি তোমাদেরকে ভূগর্ভে বিলীন করে দেবেন, অতঃপর তা কাঁপতে থাকবে।"
    },
    {
      "num": 17,
      "arabic": "أَمْ أَمِنتُم مَّن فِى ٱلسَّمَآءِ أَن يُرْسِلَ عَلَيْكُمْ حَاصِبًۭا ۖ فَسَتَعْلَمُونَ كَيْفَ نَذِيرِ",
      "bangla": "না তোমরা নিশ্চিন্ত হয়ে গেছ যে, আকাশে যিনি আছেন, তিনি তোমাদের উপর প্রস্তর বৃষ্টি বর্ষণ করবেন, অতঃপর তোমরা জানতে পারবে কেমন ছিল আমার সতর্কবাণী।"
    },
    {
      "num": 18,
      "arabic": "وَلَقَدْ كَذَّبَ ٱلَّذِينَ مِن قَبْلِهِمْ فَكَيْفَ كَانَ نَكِيرِ",
      "bangla": "তাদের পূর্ববর্তীরা মিথ্যারোপ করেছিল, অতঃপর কত কঠোর হয়েছিল আমার অস্বীকৃতি।"
    },
    {
      "num": 19,
      "arabic": "أَوَلَمْ يَرَوْا۟ إِلَى ٱلطَّيْرِ فَوْقَهُمْ صَٰٓفَّٰتٍۢ وَيَقْبِضْنَ ۚ مَا يُمْسِكُهُنَّ إِلَّا ٱلرَّحْمَٰنُ ۚ إِنَّهُۥ بِكُلِّ شَىْءٍۭ بَصِيرٌ",
      "bangla": "তারা কি লক্ষ্য করে না, তাদের মাথার উপর উড়ন্ত পক্ষীকুলের প্রতি পাখা বিস্তারকারী ও পাখা সংকোচনকারী? রহমান আল্লাহ-ই তাদেরকে স্থির রাখেন। তিনি সর্ব-বিষয় দেখেন।"
    },
    {
      "num": 20,
      "arabic": "أَمَّنْ هَٰذَا ٱلَّذِى هُوَ جُندٌۭ لَّكُمْ يَنصُرُكُم مِّن دُونِ ٱلرَّحْمَٰنِ ۚ إِنِ ٱلْكَٰفِرُونَ إِلَّا فِى غُرُورٍ",
      "bangla": "রহমান আল্লাহ তা’আলা ব্যতীত তোমাদের কোন সৈন্য আছে কি, যে তোমাদেরকে সাহায্য করবে? কাফেররা বিভ্রান্তিতেই পতিত আছে।"
    },
    {
      "num": 21,
      "arabic": "أَمَّنْ هَٰذَا ٱلَّذِى يَرْزُقُكُمْ إِنْ أَمْسَكَ رِزْقَهُۥ ۚ بَل لَّجُّوا۟ فِى عُتُوٍّۢ وَنُفُورٍ",
      "bangla": "তিনি যদি রিযিক বন্ধ করে দেন, তবে কে আছে, যে তোমাদেরকে রিযিক দিবে বরং তারা অবাধ্যতা ও বিমুখতায় ডুবে রয়েছে।"
    },
    {
      "num": 22,
      "arabic": "أَفَمَن يَمْشِى مُكِبًّا عَلَىٰ وَجْهِهِۦٓ أَهْدَىٰٓ أَمَّن يَمْشِى سَوِيًّا عَلَىٰ صِرَٰطٍۢ مُّسْتَقِيمٍۢ",
      "bangla": "যে ব্যক্তি উপুড় হয়ে মুখে ভর দিয়ে চলে, সে-ই কি সৎ পথে চলে, না সে ব্যক্তি যে সোজা হয়ে সরলপথে চলে?"
    },
    {
      "num": 23,
      "arabic": "قُلْ هُوَ ٱلَّذِىٓ أَنشَأَكُمْ وَجَعَلَ لَكُمُ ٱلسَّمْعَ وَٱلْأَبْصَٰرَ وَٱلْأَفْـِٔدَةَ ۖ قَلِيلًۭا مَّا تَشْكُرُونَ",
      "bangla": "বলুন, তিনিই তোমাদেরকে সৃষ্টি করেছেন এবং দিয়েছেন কর্ণ, চক্ষু ও অন্তর। তোমরা অল্পই কৃতজ্ঞতা প্রকাশ কর।"
    },
    {
      "num": 24,
      "arabic": "قُلْ هُوَ ٱلَّذِى ذَرَأَكُمْ فِى ٱلْأَرْضِ وَإِلَيْهِ تُحْشَرُونَ",
      "bangla": "বলুন, তিনিই তোমাদেরকে পৃথিবীতে বিস্তৃত করেছেন এবং তাঁরই কাছে তোমরা সমবেত হবে।"
    },
    {
      "num": 25,
      "arabic": "وَيَقُولُونَ مَتَىٰ هَٰذَا ٱلْوَعْدُ إِن كُنتُمْ صَٰدِقِينَ",
      "bangla": "কাফেররা বলেঃ এই প্রতিশ্রুতি কবে হবে, যদি তোমরা সত্যবাদী হও?"
    },
    {
      "num": 26,
      "arabic": "قُلْ إِنَّمَا ٱلْعِلْمُ عِندَ ٱللَّهِ وَإِنَّمَآ أَنَا۠ نَذِيرٌۭ مُّبِينٌۭ",
      "bangla": "বলুন, এর জ্ঞান আল্লাহ তা’আলার কাছেই আছে। আমি তো কেবল প্রকাশ্য সতর্ককারী।"
    },
    {
      "num": 27,
      "arabic": "فَلَمَّا رَأَوْهُ زُلْفَةًۭ سِيٓـَٔتْ وُجُوهُ ٱلَّذِينَ كَفَرُوا۟ وَقِيلَ هَٰذَا ٱلَّذِى كُنتُم بِهِۦ تَدَّعُونَ",
      "bangla": "যখন তারা সেই প্রতিশ্রুতিকে আসন্ন দেখবে তখন কাফেরদের মুখমন্ডল মলিন হয়ে পড়বে এবং বলা হবেঃ এটাই তো তোমরা চাইতে।"
    },
    {
      "num": 28,
      "arabic": "قُلْ أَرَءَيْتُمْ إِنْ أَهْلَكَنِىَ ٱللَّهُ وَمَن مَّعِىَ أَوْ رَحِمَنَا فَمَن يُجِيرُ ٱلْكَٰفِرِينَ مِنْ عَذَابٍ أَلِيمٍۢ",
      "bangla": "বলুন, তোমরা কি ভেবে দেখেছ-যদি আল্লাহ তা’আলা আমাকে ও আমার সংগীদেরকে ধ্বংস করেন অথবা আমাদের প্রতি দয়া করেন, তবে কাফেরদেরকে কে যন্ত্রণাদায়ক শাস্তি থেকে রক্ষা করবে?"
    },
    {
      "num": 29,
      "arabic": "قُلْ هُوَ ٱلرَّحْمَٰنُ ءَامَنَّا بِهِۦ وَعَلَيْهِ تَوَكَّلْنَا ۖ فَسَتَعْلَمُونَ مَنْ هُوَ فِى ضَلَٰلٍۢ مُّبِينٍۢ",
      "bangla": "বলুন, তিনি পরম করুণাময়, আমরা তাতে বিশ্বাস রাখি এবং তাঁরই উপর ভরসা করি। সত্ত্বরই তোমরা জানতে পারবে, কে প্রকাশ্য পথ-ভ্রষ্টতায় আছে।"
    },
    {
      "num": 30,
      "arabic": "قُلْ أَرَءَيْتُمْ إِنْ أَصْبَحَ مَآؤُكُمْ غَوْرًۭا فَمَن يَأْتِيكُم بِمَآءٍۢ مَّعِينٍۭ",
      "bangla": "বলুন, তোমরা ভেবে দেখেছ কি, যদি তোমাদের পানি ভূগর্ভের গভীরে চলে যায়, তবে কে তোমাদেরকে সরবরাহ করবে পানির স্রোতধারা?"
    }
  ],
  "93": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ وَٱلضُّحَىٰ",
      "bangla": "শপথ পূর্বাহ্নের,"
    },
    {
      "num": 2,
      "arabic": "وَٱلَّيْلِ إِذَا سَجَىٰ",
      "bangla": "শপথ রাত্রির যখন তা গভীর হয়,"
    },
    {
      "num": 3,
      "arabic": "مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ",
      "bangla": "আপনার পালনকর্তা আপনাকে ত্যাগ করেনি এবং আপনার প্রতি বিরূপও হননি।"
    },
    {
      "num": 4,
      "arabic": "وَلَلْءَاخِرَةُ خَيْرٌۭ لَّكَ مِنَ ٱلْأُولَىٰ",
      "bangla": "আপনার জন্যে পরকাল ইহকাল অপেক্ষা শ্রেয়।"
    },
    {
      "num": 5,
      "arabic": "وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰٓ",
      "bangla": "আপনার পালনকর্তা সত্বরই আপনাকে দান করবেন, অতঃপর আপনি সন্তুষ্ট হবেন।"
    },
    {
      "num": 6,
      "arabic": "أَلَمْ يَجِدْكَ يَتِيمًۭا فَـَٔاوَىٰ",
      "bangla": "তিনি কি আপনাকে এতীমরূপে পাননি? অতঃপর তিনি আশ্রয় দিয়েছেন।"
    },
    {
      "num": 7,
      "arabic": "وَوَجَدَكَ ضَآلًّۭا فَهَدَىٰ",
      "bangla": "তিনি আপনাকে পেয়েছেন পথহারা, অতঃপর পথপ্রদর্শন করেছেন।"
    },
    {
      "num": 8,
      "arabic": "وَوَجَدَكَ عَآئِلًۭا فَأَغْنَىٰ",
      "bangla": "তিনি আপনাকে পেয়েছেন নিঃস্ব, অতঃপর অভাবমুক্ত করেছেন।"
    },
    {
      "num": 9,
      "arabic": "فَأَمَّا ٱلْيَتِيمَ فَلَا تَقْهَرْ",
      "bangla": "সুতরাং আপনি এতীমের প্রতি কঠোর হবেন না;"
    },
    {
      "num": 10,
      "arabic": "وَأَمَّا ٱلسَّآئِلَ فَلَا تَنْهَرْ",
      "bangla": "সওয়ালকারীকে ধমক দেবেন না।"
    },
    {
      "num": 11,
      "arabic": "وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ",
      "bangla": "এবং আপনার পালনকর্তার নেয়ামতের কথা প্রকাশ করুন।"
    }
  ],
  "94": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ",
      "bangla": "আমি কি আপনার বক্ষ উম্মুক্ত করে দেইনি?"
    },
    {
      "num": 2,
      "arabic": "وَوَضَعْنَا عَنكَ وِزْرَكَ",
      "bangla": "আমি লাঘব করেছি আপনার বোঝা,"
    },
    {
      "num": 3,
      "arabic": "ٱلَّذِىٓ أَنقَضَ ظَهْرَكَ",
      "bangla": "যা ছিল আপনার জন্যে অতিশয় দুঃসহ।"
    },
    {
      "num": 4,
      "arabic": "وَرَفَعْنَا لَكَ ذِكْرَكَ",
      "bangla": "আমি আপনার আলোচনাকে সমুচ্চ করেছি।"
    },
    {
      "num": 5,
      "arabic": "فَإِنَّ مَعَ ٱلْعُسْرِ يُسْرًا",
      "bangla": "নিশ্চয় কষ্টের সাথে স্বস্তি রয়েছে।"
    },
    {
      "num": 6,
      "arabic": "إِنَّ مَعَ ٱلْعُسْرِ يُسْرًۭا",
      "bangla": "নিশ্চয় কষ্টের সাথে স্বস্তি রয়েছে।"
    },
    {
      "num": 7,
      "arabic": "فَإِذَا فَرَغْتَ فَٱنصَبْ",
      "bangla": "অতএব, যখন অবসর পান পরিশ্রম করুন।"
    },
    {
      "num": 8,
      "arabic": "وَإِلَىٰ رَبِّكَ فَٱرْغَب",
      "bangla": "এবং আপনার পালনকর্তার প্রতি মনোনিবেশ করুন।"
    }
  ],
  "97": [
    {
      "num": 1,
      "arabic": "بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّآ أَنزَلْنَٰهُ فِى لَيْلَةِ ٱلْقَدْرِ",
      "bangla": "আমি একে নাযিল করেছি শবে-কদরে।"
    },
    {
      "num": 2,
      "arabic": "وَمَآ أَدْرَىٰكَ مَا لَيْلَةُ ٱلْقَدْرِ",
      "bangla": "শবে-কদর সমন্ধে আপনি কি জানেন?"
    },
    {
      "num": 3,
      "arabic": "لَيْلَةُ ٱلْقَدْرِ خَيْرٌۭ مِّنْ أَلْفِ شَهْرٍۢ",
      "bangla": "শবে-কদর হল এক হাজার মাস অপেক্ষা শ্রেষ্ঠ।"
    },
    {
      "num": 4,
      "arabic": "تَنَزَّلُ ٱلْمَلَٰٓئِكَةُ وَٱلرُّوحُ فِيهَا بِإِذْنِ رَبِّهِم مِّن كُلِّ أَمْرٍۢ",
      "bangla": "এতে প্রত্যেক কাজের জন্যে ফেরেশতাগণ ও রূহ অবতীর্ণ হয় তাদের পালনকর্তার নির্দেশক্রমে।"
    },
    {
      "num": 5,
      "arabic": "سَلَٰمٌ هِىَ حَتَّىٰ مَطْلَعِ ٱلْفَجْرِ",
      "bangla": "এটা নিরাপত্তা, যা ফজরের উদয় পর্যন্ত অব্যাহত থাকে।"
    }
  ],
  "103": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ وَٱلْعَصْرِ",
      "bangla": "কসম যুগের (সময়ের),"
    },
    {
      "num": 2,
      "arabic": "إِنَّ ٱلْإِنسَٰنَ لَفِى خُسْرٍ",
      "bangla": "নিশ্চয় মানুষ ক্ষতিগ্রস্ত;"
    },
    {
      "num": 3,
      "arabic": "إِلَّا ٱلَّذِينَ ءَامَنُوا۟ وَعَمِلُوا۟ ٱلصَّٰلِحَٰتِ وَتَوَاصَوْا۟ بِٱلْحَقِّ وَتَوَاصَوْا۟ بِٱلصَّبْرِ",
      "bangla": "কিন্তু তারা নয়, যারা বিশ্বাস স্থাপন করে ও সৎকর্ম করে এবং পরস্পরকে তাকীদ করে সত্যের এবং তাকীদ করে সবরের।"
    }
  ],
  "105": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَٰبِ ٱلْفِيلِ",
      "bangla": "আপনি কি দেখেননি আপনার পালনকর্তা হস্তীবাহিনীর সাথে কিরূপ ব্যবহার করেছেন?"
    },
    {
      "num": 2,
      "arabic": "أَلَمْ يَجْعَلْ كَيْدَهُمْ فِى تَضْلِيلٍۢ",
      "bangla": "তিনি কি তাদের চক্রান্ত নস্যাৎ করে দেননি?"
    },
    {
      "num": 3,
      "arabic": "وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ",
      "bangla": "তিনি তাদের উপর প্রেরণ করেছেন ঝাঁকে ঝাঁকে পাখী,"
    },
    {
      "num": 4,
      "arabic": "تَرْمِيهِم بِحِجَارَةٍۢ مِّن سِجِّيلٍۢ",
      "bangla": "যারা তাদের উপর পাথরের কংকর নিক্ষেপ করছিল।"
    },
    {
      "num": 5,
      "arabic": "فَجَعَلَهُمْ كَعَصْفٍۢ مَّأْكُولٍۭ",
      "bangla": "অতঃপর তিনি তাদেরকে ভক্ষিত তৃণসদৃশ করে দেন।"
    }
  ],
  "106": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ لِإِيلَٰفِ قُرَيْشٍ",
      "bangla": "কোরাইশের আসক্তির কারণে,"
    },
    {
      "num": 2,
      "arabic": "إِۦلَٰفِهِمْ رِحْلَةَ ٱلشِّتَآءِ وَٱلصَّيْفِ",
      "bangla": "আসক্তির কারণে তাদের শীত ও গ্রীষ্মকালীন সফরের।"
    },
    {
      "num": 3,
      "arabic": "فَلْيَعْبُدُوا۟ رَبَّ هَٰذَا ٱلْبَيْتِ",
      "bangla": "অতএব তারা যেন এবাদত করে এই ঘরের পালনকর্তার"
    },
    {
      "num": 4,
      "arabic": "ٱلَّذِىٓ أَطْعَمَهُم مِّن جُوعٍۢ وَءَامَنَهُم مِّنْ خَوْفٍۭ",
      "bangla": "যিনি তাদেরকে ক্ষুধায় আহার দিয়েছেন এবং যুদ্ধভীতি থেকে তাদেরকে নিরাপদ করেছেন।"
    }
  ],
  "107": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ أَرَءَيْتَ ٱلَّذِى يُكَذِّبُ بِٱلدِّينِ",
      "bangla": "আপনি কি দেখেছেন তাকে, যে বিচারদিবসকে মিথ্যা বলে?"
    },
    {
      "num": 2,
      "arabic": "فَذَٰلِكَ ٱلَّذِى يَدُعُّ ٱلْيَتِيمَ",
      "bangla": "সে সেই ব্যক্তি, যে এতীমকে গলা ধাক্কা দেয়"
    },
    {
      "num": 3,
      "arabic": "وَلَا يَحُضُّ عَلَىٰ طَعَامِ ٱلْمِسْكِينِ",
      "bangla": "এবং মিসকীনকে অন্ন দিতে উৎসাহিত করে না।"
    },
    {
      "num": 4,
      "arabic": "فَوَيْلٌۭ لِّلْمُصَلِّينَ",
      "bangla": "অতএব দুর্ভোগ সেসব নামাযীর,"
    },
    {
      "num": 5,
      "arabic": "ٱلَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ",
      "bangla": "যারা তাদের নামায সম্বন্ধে বে-খবর;"
    },
    {
      "num": 6,
      "arabic": "ٱلَّذِينَ هُمْ يُرَآءُونَ",
      "bangla": "যারা তা লোক-দেখানোর জন্য করে"
    },
    {
      "num": 7,
      "arabic": "وَيَمْنَعُونَ ٱلْمَاعُونَ",
      "bangla": "এবং নিত্য ব্যবহার্য্য বস্তু অন্যকে দেয় না।"
    }
  ],
  "108": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِنَّآ أَعْطَيْنَٰكَ ٱلْكَوْثَرَ",
      "bangla": "নিশ্চয় আমি আপনাকে কাওসার দান করেছি।"
    },
    {
      "num": 2,
      "arabic": "فَصَلِّ لِرَبِّكَ وَٱنْحَرْ",
      "bangla": "অতএব আপনার পালনকর্তার উদ্দেশ্যে নামায পড়ুন এবং কোরবানী করুন।"
    },
    {
      "num": 3,
      "arabic": "إِنَّ شَانِئَكَ هُوَ ٱلْأَبْتَرُ",
      "bangla": "যে আপনার শত্রু, সেই তো লেজকাটা, নির্বংশ।"
    }
  ],
  "109": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ يَٰٓأَيُّهَا ٱلْكَٰفِرُونَ",
      "bangla": "বলুন, হে কাফেরকূল,"
    },
    {
      "num": 2,
      "arabic": "لَآ أَعْبُدُ مَا تَعْبُدُونَ",
      "bangla": "আমি এবাদত করিনা, তোমরা যার এবাদত কর।"
    },
    {
      "num": 3,
      "arabic": "وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ",
      "bangla": "এবং তোমরাও এবাদতকারী নও, যার এবাদত আমি করি"
    },
    {
      "num": 4,
      "arabic": "وَلَآ أَنَا۠ عَابِدٌۭ مَّا عَبَدتُّمْ",
      "bangla": "এবং আমি এবাদতকারী নই, যার এবাদত তোমরা কর।"
    },
    {
      "num": 5,
      "arabic": "وَلَآ أَنتُمْ عَٰبِدُونَ مَآ أَعْبُدُ",
      "bangla": "তোমরা এবাদতকারী নও, যার এবাদত আমি করি।"
    },
    {
      "num": 6,
      "arabic": "لَكُمْ دِينُكُمْ وَلِىَ دِينِ",
      "bangla": "তোমাদের কর্ম ও কর্মফল তোমাদের জন্যে এবং আমার কর্ম ও কর্মফল আমার জন্যে।"
    }
  ],
  "110": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ إِذَا جَآءَ نَصْرُ ٱللَّهِ وَٱلْفَتْحُ",
      "bangla": "যখন আসবে আল্লাহর সাহায্য ও বিজয়"
    },
    {
      "num": 2,
      "arabic": "وَرَأَيْتَ ٱلنَّاسَ يَدْخُلُونَ فِى دِينِ ٱللَّهِ أَفْوَاجًۭا",
      "bangla": "এবং আপনি মানুষকে দলে দলে আল্লাহর দ্বীনে প্রবেশ করতে দেখবেন,"
    },
    {
      "num": 3,
      "arabic": "فَسَبِّحْ بِحَمْدِ رَبِّكَ وَٱسْتَغْفِرْهُ ۚ إِنَّهُۥ كَانَ تَوَّابًۢا",
      "bangla": "তখন আপনি আপনার পালনকর্তার পবিত্রতা বর্ণনা করুন এবং তাঁর কাছে ক্ষমা প্রার্থনা করুন। নিশ্চয় তিনি ক্ষমাকারী।"
    }
  ],
  "111": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ تَبَّتْ يَدَآ أَبِى لَهَبٍۢ وَتَبَّ",
      "bangla": "আবু লাহাবের হস্তদ্বয় ধ্বংস হোক এবং ধ্বংস হোক সে নিজে,"
    },
    {
      "num": 2,
      "arabic": "مَآ أَغْنَىٰ عَنْهُ مَالُهُۥ وَمَا كَسَبَ",
      "bangla": "কোন কাজে আসেনি তার ধন-সম্পদ ও যা সে উপার্জন করেছে।"
    },
    {
      "num": 3,
      "arabic": "سَيَصْلَىٰ نَارًۭا ذَاتَ لَهَبٍۢ",
      "bangla": "সত্বরই সে প্রবেশ করবে লেলিহান অগ্নিতে"
    },
    {
      "num": 4,
      "arabic": "وَٱمْرَأَتُهُۥ حَمَّالَةَ ٱلْحَطَبِ",
      "bangla": "এবং তার স্ত্রীও-যে ইন্ধন বহন করে,"
    },
    {
      "num": 5,
      "arabic": "فِى جِيدِهَا حَبْلٌۭ مِّن مَّسَدٍۭ",
      "bangla": "তার গলদেশে খর্জুরের রশি নিয়ে।"
    }
  ],
  "112": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ هُوَ ٱللَّهُ أَحَدٌ",
      "bangla": "বলুন, তিনি আল্লাহ, এক,"
    },
    {
      "num": 2,
      "arabic": "ٱللَّهُ ٱلصَّمَدُ",
      "bangla": "আল্লাহ অমুখাপেক্ষী,"
    },
    {
      "num": 3,
      "arabic": "لَمْ يَلِدْ وَلَمْ يُولَدْ",
      "bangla": "তিনি কাউকে জন্ম দেননি এবং কেউ তাকে জন্ম দেয়নি"
    },
    {
      "num": 4,
      "arabic": "وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ",
      "bangla": "এবং তার সমতুল্য কেউ নেই।"
    }
  ],
  "113": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ",
      "bangla": "বলুন, আমি আশ্রয় গ্রহণ করছি প্রভাতের পালনকর্তার,"
    },
    {
      "num": 2,
      "arabic": "مِن شَرِّ مَا خَلَقَ",
      "bangla": "তিনি যা সৃষ্টি করেছেন, তার অনিষ্ট থেকে,"
    },
    {
      "num": 3,
      "arabic": "وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ",
      "bangla": "অন্ধকার রাত্রির অনিষ্ট থেকে, যখন তা সমাগত হয়,"
    },
    {
      "num": 4,
      "arabic": "وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِى ٱلْعُقَدِ",
      "bangla": "গ্রন্থিতে ফুঁৎকার দিয়ে জাদুকারিনীদের অনিষ্ট থেকে"
    },
    {
      "num": 5,
      "arabic": "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ",
      "bangla": "এবং হিংসুকের অনিষ্ট থেকে যখন সে হিংসা করে।"
    }
  ],
  "114": [
    {
      "num": 1,
      "arabic": "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ",
      "bangla": "বলুন, আমি আশ্রয় গ্রহণ করিতেছি মানুষের পালনকর্তার,"
    },
    {
      "num": 2,
      "arabic": "مَلِكِ ٱلنَّاسِ",
      "bangla": "মানুষের অধিপতির,"
    },
    {
      "num": 3,
      "arabic": "إِلَٰهِ ٱلنَّاسِ",
      "bangla": "মানুষের মা’বুদের"
    },
    {
      "num": 4,
      "arabic": "مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ",
      "bangla": "তার অনিষ্ট থেকে, যে কুমন্ত্রণা দেয় ও আত্নগোপন করে,"
    },
    {
      "num": 5,
      "arabic": "ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ",
      "bangla": "যে কুমন্ত্রণা দেয় মানুষের অন্তরে"
    },
    {
      "num": 6,
      "arabic": "مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ",
      "bangla": "জ্বিনের মধ্য থেকে অথবা মানুষের মধ্য থেকে।"
    }
  ]
};
