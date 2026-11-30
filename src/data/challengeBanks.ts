import type { DailyReflection, EnglishChallenge, MathChallenge } from "../types";

export const DAILY_REFLECTIONS: DailyReflection[] = [
  {
    "id": "m1",
    "type": "Quranic Verse",
    "arabic": "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا",
    "primaryText": "নিশ্চয়ই কষ্টের সাথেই রয়েছে স্বস্তি।",
    "secondaryText": "Indeed, with hardship will be ease.",
    "reference": "Surah Ash-Sharh · 94:6"
  },
  {
    "id": "m2",
    "type": "Quranic Verse",
    "arabic": "وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ",
    "primaryText": "আর মানুষ তাই পায়, যার জন্য সে চেষ্টা করে।",
    "secondaryText": "And that there is not for man except that [good] for which he strives.",
    "reference": "Surah An-Najm · 53:39"
  },
  {
    "id": "m3",
    "type": "Quranic Verse",
    "arabic": "لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا",
    "primaryText": "আল্লাহ কোনো ব্যক্তির ওপর তার সাধ্যের বাইরে দায়িত্ব চাপিয়ে দেন না।",
    "secondaryText": "Allah does not charge a soul except [with that within] its capacity.",
    "reference": "Surah Al-Baqarah · 2:286"
  },
  {
    "id": "m4",
    "type": "Quranic Verse",
    "arabic": "وَقُل رَّبِّ زِدْنِي عِلْمًا",
    "primaryText": "এবং বলো, হে আমার প্রতিপালক, আমার জ্ঞান বৃদ্ধি করে দিন।",
    "secondaryText": "And say, \"My Lord, increase me in knowledge.\"",
    "reference": "Surah Ta-Ha · 20:114"
  },
  {
    "id": "m5",
    "type": "Quranic Verse",
    "arabic": "إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنفُسِهِمْ",
    "primaryText": "নিশ্চয়ই আল্লাহ কোনো জাতির অবস্থা পরিবর্তন করেন না, যতক্ষণ না তারা নিজেরা নিজেদের অবস্থা পরিবর্তন করে।",
    "secondaryText": "Indeed, Allah will not change the condition of a people until they change what is in themselves.",
    "reference": "Surah Ar-Ra’d · 13:11"
  },
  {
    "id": "m6",
    "type": "Quranic Verse",
    "arabic": "وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ",
    "primaryText": "তোমরা দুর্বল হয়ো না এবং দুঃখ কোরো না; তোমরাই বিজয়ী হবে যদি তোমরা মুমিন হও।",
    "secondaryText": "So do not weaken and do not grieve, and you will be superior if you are [true] believers.",
    "reference": "Surah Al-Imran · 3:139"
  },
  {
    "id": "m7",
    "type": "Quranic Verse",
    "arabic": "وَالَّذِينَ جَاهَدُوا فِينَا لَنَهْدِيَنَّهُمْ سُبُلَنَا",
    "primaryText": "যারা আমার পথে সংগ্রাম ও সাধনা করে, আমি অবশ্যই তাদেরকে আমার পথে পরিচালিত করব।",
    "secondaryText": "And those who strive for Us — We will surely guide them to Our ways.",
    "reference": "Surah Al-Ankabut · 29:69"
  },
  {
    "id": "m8",
    "type": "Quranic Verse",
    "arabic": "يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ",
    "primaryText": "তোমাদের মধ্যে যারা ঈমান এনেছে এবং যাদেরকে জ্ঞান দান করা হয়েছে, আল্লাহ তাদের মর্যাদা বহু গুণে বাড়িয়ে দেবেন।",
    "secondaryText": "Allah will raise those who have believed among you and those who were given knowledge, by degrees.",
    "reference": "Surah Al-Mujadila · 58:11"
  },
  {
    "id": "m9",
    "type": "Quranic Verse",
    "arabic": "قُلْ هَلْ يَسْتَوِي الَّذِينَ يَعْلَمُونَ وَالَّذِينَ لَا يَعْلَمُونَ",
    "primaryText": "বলো, যারা জানে এবং যারা জানে না—তারা কি সমান হতে পারে?",
    "secondaryText": "Say, \"Are those who know equal to those who do not know?\"",
    "reference": "Surah Az-Zumar · 39:9"
  },
  {
    "id": "m10",
    "type": "Quranic Verse",
    "arabic": "يَا أَيُّهَا الَّذِينَ آمَنُوا اسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ ۚ إِنَّ اللَّهَ مَعَ الصَّابِرِينَ",
    "primaryText": "হে মুমিনগণ, ধৈর্য ও সালাতের মাধ্যমে সাহায্য প্রার্থনা করো; নিশ্চয়ই আল্লাহ ধৈর্যশীলদের সাথে আছেন।",
    "secondaryText": "O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.",
    "reference": "Surah Al-Baqarah · 2:153"
  },
  {
    "id": "m11",
    "type": "Quranic Verse",
    "arabic": "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ",
    "primaryText": "আর যে আল্লাহর ওপর ভরসা করে, তিনিই তার জন্য যথেষ্ট।",
    "secondaryText": "And whoever relies upon Allah — then He is sufficient for him.",
    "reference": "Surah At-Talaq · 65:3"
  },
  {
    "id": "m12",
    "type": "Islamic Reminder",
    "primaryText": "জ্ঞানের শুরু নীরবতা ও মনোযোগে; তার পরের ধাপ হলো প্রশ্ন, অনুশীলন এবং আমল।",
    "secondaryText": "Take advantage of five before five: your youth before old age, your health before sickness, your wealth before poverty, your free time before preoccupation, and your life before death.",
    "reference": "Islamic Wisdom & Prophetic Tradition"
  },
  {
    "id": "m13",
    "type": "Islamic Reminder",
    "primaryText": "অল্প হলেও যে সৎকাজ বা অধ্যবসায় নিয়মিত করা হয়, তা-ই সবচেয়ে টেকসই ও বরকতময়।",
    "secondaryText": "Consistency in small daily study blocks outperforms rare bursts of exhaustion.",
    "reference": "Islamic Discipline Principle"
  },
  {
    "id": "m14",
    "type": "English Wisdom",
    "primaryText": "Perseverance transforms seemingly insurmountable intellectual barriers into familiar milestones.",
    "secondaryText": "অধ্যবসায় আপাতদৃষ্টিতে অনতিক্রম্য বুদ্ধিবৃত্তিক বাধাকেও পরিচিত মাইলফলকে পরিণত করে।",
    "reference": "Daily English Reflection"
  },
  {
    "id": "m15",
    "type": "English Wisdom",
    "primaryText": "Diligence is the quiet architect of mastery; sporadic enthusiasm merely sketches what discipline builds.",
    "secondaryText": "নিরলস পরিশ্রমই দক্ষতার নীরব স্থপতি; ক্ষণস্থায়ী উচ্ছ্বাস কেবল নকশা আঁকে, আর শৃঙ্খলা তা নির্মাণ করে।",
    "reference": "Daily English Reflection"
  },
  {
    "id": "m16",
    "type": "English Wisdom",
    "primaryText": "He who governs his fleeting impulses today commands his academic destiny tomorrow.",
    "secondaryText": "যে আজ নিজের ক্ষণস্থায়ী আবেগ ও অস্থিরতাকে নিয়ন্ত্রণ করে, সে-ই আগামীকাল নিজের শিক্ষাজীবনের ভাগ্য নিয়ন্ত্রণ করে।",
    "reference": "Daily English Reflection"
  },
  {
    "id": "m17",
    "type": "English Wisdom",
    "primaryText": "Clarity of purpose renders every distraction inconsequential and every arduous chapter conquerable.",
    "secondaryText": "লক্ষ্যের স্বচ্ছতা প্রতিটি বিভ্রান্তিকে তুচ্ছ করে দেয় এবং প্রতিটি কঠিন অধ্যায়কে জয়যোগ্য করে তোলে।",
    "reference": "Daily English Reflection"
  },
  {
    "id": "m18",
    "type": "Discipline Reminder",
    "primaryText": "মনোযোগ হলো একটি পেশী—প্রতিবার মন সরে যাওয়ার পর শান্তভাবে বইয়ে ফিরে আসা মানেই তোমার শৃঙ্খলা আরও শক্তিশালী হচ্ছে।",
    "secondaryText": "Do not negotiate with boredom in the middle of a session. Finish the block first.",
    "reference": "Focus Discipline"
  },
  {
    "id": "m19",
    "type": "Study Focus",
    "primaryText": "এক সাথে পুরো সিলেবাস নিয়ে দুশ্চিন্তা কোরো না; সামনের ৩৫ মিনিটে কেবল একটি অধ্যায়, একটি সমস্যা এবং একটি পৃষ্ঠা নিখুঁতভাবে আয়ত্ত করো।",
    "secondaryText": "Deep mastery comes from solving one hard problem cleanly, not skimming ten chapters passively.",
    "reference": "Study Strategy"
  },
  {
    "id": "m20",
    "type": "Discipline Reminder",
    "primaryText": "কঠিন গণিত বা ইংরেজি প্যাসেজ দেখে থেমে যাওয়া মানেই তোমার মস্তিষ্ক নতুন সংযোগ তৈরি করছে—এই অস্বস্তিটুকু পার করতে পারলেই প্রকৃত শেখা শুরু হয়।",
    "secondaryText": "Cognitive friction is the clearest signal that real learning is taking place.",
    "reference": "Cognitive Endurance"
  }
];

export const MATH_CHALLENGES: MathChallenge[] = [
  {
    "id": "m-alg-1",
    "topic": "Algebra",
    "difficulty": "Advanced",
    "question": "If x + 1/x = 5, find the value of x³ + 1/x³.",
    "acceptedAnswers": [
      "110"
    ],
    "numericAnswer": 110,
    "hint": "Use the identity x³ + 1/x³ = (x + 1/x)³ − 3(x + 1/x).",
    "explanation": "(x + 1/x)³ − 3(x + 1/x) = 5³ − 3(5) = 125 − 15 = 110."
  },
  {
    "id": "m-alg-2",
    "topic": "Algebra",
    "difficulty": "Advanced",
    "question": "If α and β are the roots of 2x² − 7x + 3 = 0, find the value of α² + β².",
    "acceptedAnswers": [
      "37/4",
      "9.25"
    ],
    "numericAnswer": 9.25,
    "hint": "Use α + β = −b/a and αβ = c/a, then α² + β² = (α + β)² − 2αβ.",
    "explanation": "α + β = 7/2 and αβ = 3/2. Thus α² + β² = (7/2)² − 2(3/2) = 49/4 − 3 = 37/4 = 9.25."
  },
  {
    "id": "m-alg-3",
    "topic": "Algebra",
    "difficulty": "Very Hard",
    "question": "Find the sum of all real values of x satisfying |x − 3|² − 5|x − 3| + 6 = 0.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "Let u = |x − 3| and factor u² − 5u + 6 = 0.",
    "explanation": "(u − 2)(u − 3) = 0 gives |x − 3| = 2 (x = 5, 1) and |x − 3| = 3 (x = 6, 0). Sum = 5 + 1 + 6 + 0 = 12."
  },
  {
    "id": "m-alg-4",
    "topic": "Algebra",
    "difficulty": "Very Hard",
    "question": "If x² − 3x + 1 = 0, find the value of x⁴ + 1/x⁴.",
    "acceptedAnswers": [
      "47"
    ],
    "numericAnswer": 47,
    "hint": "Divide by x to get x + 1/x = 3, then square twice.",
    "explanation": "x + 1/x = 3 ⇒ x² + 1/x² = 9 − 2 = 7 ⇒ x⁴ + 1/x⁴ = 7² − 2 = 47."
  },
  {
    "id": "m-alg-5",
    "topic": "Algebra",
    "difficulty": "Expert",
    "question": "For what value of k does the equation x² − (k + 2)x + (2k + 1) = 0 have equal roots? (Enter the larger value of k)",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Set discriminant Δ = b² − 4ac = 0.",
    "explanation": "(k + 2)² − 4(2k + 1) = 0 ⇒ k² + 4k + 4 − 8k − 4 = 0 ⇒ k(k − 4) = 0. Roots: k = 0, 4. Larger value is 4."
  },
  {
    "id": "m-alg-6",
    "topic": "Algebra",
    "difficulty": "Advanced",
    "question": "Find the remainder when P(x) = x⁴ − 3x³ + 2x − 5 is divided by (x − 2).",
    "acceptedAnswers": [
      "-9"
    ],
    "numericAnswer": -9,
    "hint": "By the Remainder Theorem, evaluate P(2).",
    "explanation": "P(2) = 16 − 24 + 4 − 5 = −9."
  },
  {
    "id": "m-alg-7",
    "topic": "Algebra",
    "difficulty": "Very Hard",
    "question": "If a + b + c = 9 and ab + bc + ca = 26, find a² + b² + c².",
    "acceptedAnswers": [
      "29"
    ],
    "numericAnswer": 29,
    "hint": "Use (a + b + c)² = a² + b² + c² + 2(ab + bc + ca).",
    "explanation": "a² + b² + c² = 9² − 2(26) = 81 − 52 = 29."
  },
  {
    "id": "m-alg-8",
    "topic": "Algebra",
    "difficulty": "Expert",
    "question": "Solve for positive real x: √(x + √(x + √(x + ...))) = 4.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "Substitute the infinite tail with 4: √(x + 4) = 4.",
    "explanation": "√(x + 4) = 4 ⇒ x + 4 = 16 ⇒ x = 12."
  },
  {
    "id": "m-log-1",
    "topic": "Logarithms",
    "difficulty": "Advanced",
    "question": "Evaluate: log₂(32) + log₃(81) − log₅(125).",
    "acceptedAnswers": [
      "6"
    ],
    "numericAnswer": 6,
    "hint": "Express 32, 81, 125 as powers of 2, 3, and 5.",
    "explanation": "log₂(2⁵) + log₃(3⁴) − log₅(5³) = 5 + 4 − 3 = 6."
  },
  {
    "id": "m-log-2",
    "topic": "Logarithms",
    "difficulty": "Advanced",
    "question": "Solve for x: log₂(x − 1) + log₂(x + 1) = 3.",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Combine logarithms: log₂((x − 1)(x + 1)) = 3, keeping x > 1.",
    "explanation": "x² − 1 = 2³ = 8 ⇒ x² = 9. Since x > 1 for domain, x = 3."
  },
  {
    "id": "m-log-3",
    "topic": "Logarithms",
    "difficulty": "Very Hard",
    "question": "Find the value of log₂(3) · log₃(4) · log₄(5) · ... · log₁₅(16).",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Use the change-of-base formula to telescope the product.",
    "explanation": "Product telescopes to ln(16)/ln(2) = log₂(16) = 4."
  },
  {
    "id": "m-log-4",
    "topic": "Logarithms",
    "difficulty": "Very Hard",
    "question": "If log₁₀(2) ≈ 0.3010 and log₁₀(3) ≈ 0.4771, find log₁₀(72) rounded to 3 decimal places.",
    "acceptedAnswers": [
      "1.857"
    ],
    "numericAnswer": 1.857,
    "numericTolerance": 0.002,
    "hint": "Factor 72 = 2³ × 3².",
    "explanation": "log₁₀(72) = 3·log₁₀(2) + 2·log₁₀(3) = 3(0.3010) + 2(0.4771) = 0.9030 + 0.9542 = 1.8572 ≈ 1.857."
  },
  {
    "id": "m-log-5",
    "topic": "Logarithms",
    "difficulty": "Expert",
    "question": "Solve for x: 4^x − 3·2^(x+1) + 8 = 0. (Enter the sum of all solutions)",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Let y = 2^x, so 4^x = y² and 2^(x+1) = 2y.",
    "explanation": "y² − 6y + 8 = 0 ⇒ (y − 2)(y − 4) = 0 ⇒ 2^x = 2 (x=1) or 2^x = 4 (x=2). Sum = 1 + 2 = 3."
  },
  {
    "id": "m-log-6",
    "topic": "Logarithms",
    "difficulty": "Very Hard",
    "question": "Find x if log_x(81) = 4/3.",
    "acceptedAnswers": [
      "27"
    ],
    "numericAnswer": 27,
    "hint": "Rewrite in exponential form: x^(4/3) = 81.",
    "explanation": "x = 81^(3/4) = (3⁴)^(3/4) = 3³ = 27."
  },
  {
    "id": "m-log-7",
    "topic": "Logarithms",
    "difficulty": "Expert",
    "question": "Evaluate: 1/log₂(30) + 1/log₃(30) + 1/log₅(30).",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "Recall 1/log_a(b) = log_b(a).",
    "explanation": "log₃₀(2) + log₃₀(3) + log₃₀(5) = log₃₀(2·3·5) = log₃₀(30) = 1."
  },
  {
    "id": "m-log-8",
    "topic": "Logarithms",
    "difficulty": "Advanced",
    "question": "Solve for x: e^(2ln x) − 5e^(ln x) + 6 = 0. (Enter the larger root)",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Use e^(ln x) = x for x > 0.",
    "explanation": "x² − 5x + 6 = 0 ⇒ (x − 2)(x − 3) = 0. Larger root is 3."
  },
  {
    "id": "m-trig-1",
    "topic": "Trigonometry",
    "difficulty": "Advanced",
    "question": "If sin θ + cos θ = √2, find the value of sin(2θ).",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "Square both sides of sin θ + cos θ = √2.",
    "explanation": "sin²θ + cos²θ + 2sinθcosθ = 2 ⇒ 1 + sin(2θ) = 2 ⇒ sin(2θ) = 1."
  },
  {
    "id": "m-trig-2",
    "topic": "Trigonometry",
    "difficulty": "Advanced",
    "question": "Find the exact value of sin(75°) · cos(75°).",
    "acceptedAnswers": [
      "1/4",
      "0.25"
    ],
    "numericAnswer": 0.25,
    "hint": "Use sin(2θ) = 2sinθcosθ.",
    "explanation": "sin(75°)cos(75°) = (1/2)sin(150°) = (1/2)(1/2) = 1/4."
  },
  {
    "id": "m-trig-3",
    "topic": "Trigonometry",
    "difficulty": "Very Hard",
    "question": "In a triangle ABC, if a = 7, b = 8, and c = 5, find cos(C).",
    "acceptedAnswers": [
      "11/14",
      "0.7857"
    ],
    "numericAnswer": 0.7857142857142857,
    "numericTolerance": 0.002,
    "hint": "Apply the Law of Cosines: c² = a² + b² − 2ab·cos(C).",
    "explanation": "cos(C) = (7² + 8² − 5²) / (2·7·8) = (49 + 64 − 25) / 112 = 88 / 112 = 11/14."
  },
  {
    "id": "m-trig-4",
    "topic": "Trigonometry",
    "difficulty": "Very Hard",
    "question": "Evaluate: tan⁻¹(1/2) + tan⁻¹(1/3) in radians (write in terms of pi).",
    "acceptedAnswers": [
      "pi/4",
      "π/4"
    ],
    "numericAnswer": 0.7853981633974483,
    "hint": "Use tan⁻¹(a) + tan⁻¹(b) = tan⁻¹((a+b)/(1−ab)) for ab < 1.",
    "explanation": "(1/2 + 1/3) / (1 − 1/6) = (5/6) / (5/6) = 1, and tan⁻¹(1) = π/4."
  },
  {
    "id": "m-trig-5",
    "topic": "Trigonometry",
    "difficulty": "Expert",
    "question": "Find the maximum value of 3·sin(x) + 4·cos(x) + 7.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "Maximum of a·sin(x) + b·cos(x) is √(a² + b²).",
    "explanation": "Max of 3sin(x) + 4cos(x) is √(3² + 4²) = 5. Adding 7 gives 12."
  },
  {
    "id": "m-trig-6",
    "topic": "Trigonometry",
    "difficulty": "Very Hard",
    "question": "If tan θ = 3/4 and θ is in the third quadrant, find sin θ + cos θ.",
    "acceptedAnswers": [
      "-7/5",
      "-1.4"
    ],
    "numericAnswer": -1.4,
    "hint": "In Quadrant III, both sin θ and cos θ are negative.",
    "explanation": "sin θ = −3/5, cos θ = −4/5 ⇒ sin θ + cos θ = −7/5."
  },
  {
    "id": "m-trig-7",
    "topic": "Trigonometry",
    "difficulty": "Expert",
    "question": "Evaluate: cos(20°) · cos(40°) · cos(80°).",
    "acceptedAnswers": [
      "1/8",
      "0.125"
    ],
    "numericAnswer": 0.125,
    "hint": "Multiply and divide by 2·sin(20°) and repeatedly apply sin(2θ) = 2sinθcosθ.",
    "explanation": "Multiply by sin(20°): (sin40° cos40° cos80°)/(2sin20°) = sin(160°)/(8sin20°) = 1/8 since sin(160°)=sin(20°)."
  },
  {
    "id": "m-trig-8",
    "topic": "Trigonometry",
    "difficulty": "Advanced",
    "question": "How many solutions does sin(2x) = 1/2 have in the interval [0, 2π]?",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "2x lies in [0, 4π], covering two full periods.",
    "explanation": "In [0, 2π], sin(u)=1/2 has 2 solutions; in [0, 4π], it has 4 solutions."
  },
  {
    "id": "m-diff-1",
    "topic": "Differentiation",
    "difficulty": "Advanced",
    "question": "Find dy/dx at x = 1 if y = 3x⁴ − 5x² + 7x − 2.",
    "acceptedAnswers": [
      "9"
    ],
    "numericAnswer": 9,
    "hint": "Differentiate term by term, then plug in x = 1.",
    "explanation": "dy/dx = 12x³ − 10x + 7. At x = 1: 12 − 10 + 7 = 9."
  },
  {
    "id": "m-diff-2",
    "topic": "Differentiation",
    "difficulty": "Advanced",
    "question": "Find the derivative of f(x) = e^(3x) · cos(x) at x = 0.",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Apply the Product Rule: (uv)' = u'v + uv'.",
    "explanation": "f'(x) = 3e^(3x)cos(x) − e^(3x)sin(x). At x = 0: 3(1)(1) − 0 = 3."
  },
  {
    "id": "m-diff-3",
    "topic": "Differentiation",
    "difficulty": "Very Hard",
    "question": "If y = ln(x² + 1), find dy/dx at x = 2.",
    "acceptedAnswers": [
      "4/5",
      "0.8"
    ],
    "numericAnswer": 0.8,
    "hint": "Use the Chain Rule: d/dx[ln(u)] = u'/u.",
    "explanation": "dy/dx = 2x / (x² + 1). At x = 2: 4 / 5 = 0.8."
  },
  {
    "id": "m-diff-4",
    "topic": "Differentiation",
    "difficulty": "Very Hard",
    "question": "If x² + xy + y² = 7, find dy/dx at the point (1, 2).",
    "acceptedAnswers": [
      "-4/5",
      "-0.8"
    ],
    "numericAnswer": -0.8,
    "hint": "Use implicit differentiation with respect to x.",
    "explanation": "2x + y + x(dy/dx) + 2y(dy/dx) = 0 ⇒ dy/dx = −(2x + y)/(x + 2y). At (1,2): −4/5."
  },
  {
    "id": "m-diff-5",
    "topic": "Differentiation",
    "difficulty": "Expert",
    "question": "Find the x-coordinate of the local minimum of f(x) = x³ − 6x² + 9x + 4.",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Find critical points via f'(x) = 0 and verify with f''(x) > 0.",
    "explanation": "f'(x) = 3x² − 12x + 9 = 3(x−1)(x−3). f''(x) = 6x − 12; f''(3) = 6 > 0, so local min at x = 3."
  },
  {
    "id": "m-diff-6",
    "topic": "Differentiation",
    "difficulty": "Very Hard",
    "question": "If y = x^x (for x > 0), find dy/dx at x = 1.",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "Take ln of both sides: ln y = x ln x, then differentiate.",
    "explanation": "dy/dx = x^x(1 + ln x). At x = 1: 1¹(1 + 0) = 1."
  },
  {
    "id": "m-diff-7",
    "topic": "Differentiation",
    "difficulty": "Expert",
    "question": "Given parametric equations x = t² + 1 and y = t³ − 3t, find dy/dx at t = 2.",
    "acceptedAnswers": [
      "9/4",
      "2.25"
    ],
    "numericAnswer": 2.25,
    "hint": "dy/dx = (dy/dt) / (dx/dt).",
    "explanation": "dy/dt = 3t² − 3 = 9 at t=2; dx/dt = 2t = 4 at t=2. Thus dy/dx = 9/4."
  },
  {
    "id": "m-diff-8",
    "topic": "Differentiation",
    "difficulty": "Advanced",
    "question": "Find the slope of the tangent to y = √(2x + 5) at x = 2.",
    "acceptedAnswers": [
      "1/3",
      "0.3333"
    ],
    "numericAnswer": 0.3333333333333333,
    "numericTolerance": 0.002,
    "hint": "Differentiate (2x + 5)^(1/2) using the Chain Rule.",
    "explanation": "dy/dx = 2 / (2√(2x + 5)) = 1/√(2x + 5). At x = 2: 1/√9 = 1/3."
  },
  {
    "id": "m-diff-9",
    "topic": "Differentiation",
    "difficulty": "Expert",
    "question": "If f(x) = tan⁻¹(x), find f''(1).",
    "acceptedAnswers": [
      "-1/2",
      "-0.5"
    ],
    "numericAnswer": -0.5,
    "hint": "f'(x) = 1 / (1 + x²). Differentiate once more.",
    "explanation": "f''(x) = −2x / (1 + x²)². At x = 1: −2 / 4 = −1/2."
  },
  {
    "id": "m-int-1",
    "topic": "Integration",
    "difficulty": "Advanced",
    "question": "Evaluate the definite integral: ∫₀² (3x² + 2x) dx.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "Antiderivative is x³ + x².",
    "explanation": "[x³ + x²]₀² = (8 + 4) − 0 = 12."
  },
  {
    "id": "m-int-2",
    "topic": "Integration",
    "difficulty": "Advanced",
    "question": "Evaluate: ∫₀^(π/2) sin(x) dx.",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "Antiderivative of sin(x) is −cos(x).",
    "explanation": "[−cos(x)]₀^(π/2) = −0 − (−1) = 1."
  },
  {
    "id": "m-int-3",
    "topic": "Integration",
    "difficulty": "Very Hard",
    "question": "Evaluate: ∫₁^e (ln x / x) dx.",
    "acceptedAnswers": [
      "1/2",
      "0.5"
    ],
    "numericAnswer": 0.5,
    "hint": "Substitute u = ln x, du = (1/x) dx.",
    "explanation": "∫₀¹ u du = [u²/2]₀¹ = 1/2."
  },
  {
    "id": "m-int-4",
    "topic": "Integration",
    "difficulty": "Very Hard",
    "question": "Evaluate: ∫₀¹ x · e^(x²) dx.",
    "acceptedAnswers": [
      "(e-1)/2",
      "0.859"
    ],
    "numericAnswer": 0.8591409142295225,
    "numericTolerance": 0.005,
    "hint": "Substitute u = x², du = 2x dx.",
    "explanation": "(1/2)∫₀¹ e^u du = (e − 1)/2 ≈ 0.859."
  },
  {
    "id": "m-int-5",
    "topic": "Integration",
    "difficulty": "Expert",
    "question": "Evaluate: ∫₀^(π/2) [sin(x) / (sin(x) + cos(x))] dx.",
    "acceptedAnswers": [
      "pi/4",
      "π/4"
    ],
    "numericAnswer": 0.7853981633974483,
    "hint": "Use King's property: ∫₀^a f(x) dx = ∫₀^a f(a − x) dx.",
    "explanation": "Adding I and I(π/2 − x) gives 2I = ∫₀^(π/2) 1 dx = π/2 ⇒ I = π/4."
  },
  {
    "id": "m-int-6",
    "topic": "Integration",
    "difficulty": "Very Hard",
    "question": "Evaluate: ∫₀¹ 1 / (1 + x²) dx.",
    "acceptedAnswers": [
      "pi/4",
      "π/4"
    ],
    "numericAnswer": 0.7853981633974483,
    "hint": "Recall the derivative of tan⁻¹(x).",
    "explanation": "[tan⁻¹(x)]₀¹ = π/4 − 0 = π/4."
  },
  {
    "id": "m-int-7",
    "topic": "Integration",
    "difficulty": "Expert",
    "question": "Evaluate: ∫₀¹ x · e^x dx.",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "Use integration by parts: u = x, dv = e^x dx.",
    "explanation": "[x·e^x − e^x]₀¹ = (e − e) − (0 − 1) = 1."
  },
  {
    "id": "m-int-8",
    "topic": "Integration",
    "difficulty": "Very Hard",
    "question": "Find the area bounded by y = x² and the x-axis from x = 0 to x = 3.",
    "acceptedAnswers": [
      "9"
    ],
    "numericAnswer": 9,
    "hint": "Compute ∫₀³ x² dx.",
    "explanation": "[x³/3]₀³ = 27/3 = 9."
  },
  {
    "id": "m-int-9",
    "topic": "Integration",
    "difficulty": "Expert",
    "question": "Evaluate: ∫₋₂² (x⁵ · cos(x) + 3) dx.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "Check the parity (even/odd) of x⁵·cos(x) on a symmetric interval [−2, 2].",
    "explanation": "x⁵·cos(x) is odd, so its integral over [−2, 2] is 0. ∫₋₂² 3 dx = 3 × 4 = 12."
  },
  {
    "id": "m-lim-1",
    "topic": "Limits",
    "difficulty": "Advanced",
    "question": "Evaluate: lim(x→0) [sin(5x) / x].",
    "acceptedAnswers": [
      "5"
    ],
    "numericAnswer": 5,
    "hint": "Use lim(u→0) sin(u)/u = 1.",
    "explanation": "Rewrite as 5 · [sin(5x) / (5x)] → 5 · 1 = 5."
  },
  {
    "id": "m-lim-2",
    "topic": "Limits",
    "difficulty": "Advanced",
    "question": "Evaluate: lim(x→2) [(x² − 4) / (x − 2)].",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Factor the numerator x² − 4.",
    "explanation": "(x − 2)(x + 2)/(x − 2) = x + 2 → 4 as x → 2."
  },
  {
    "id": "m-lim-3",
    "topic": "Limits",
    "difficulty": "Very Hard",
    "question": "Evaluate: lim(x→0) [(1 − cos x) / x²].",
    "acceptedAnswers": [
      "1/2",
      "0.5"
    ],
    "numericAnswer": 0.5,
    "hint": "Use 1 − cos x = 2·sin²(x/2) or L'Hôpital's Rule twice.",
    "explanation": "2sin²(x/2)/x² = (1/2)[sin(x/2)/(x/2)]² → 1/2."
  },
  {
    "id": "m-lim-4",
    "topic": "Limits",
    "difficulty": "Very Hard",
    "question": "Evaluate: lim(x→∞) (1 + 3/x)^x.",
    "acceptedAnswers": [
      "e^3"
    ],
    "numericAnswer": 20.085536923187668,
    "numericTolerance": 0.05,
    "hint": "Recall lim(x→∞) (1 + k/x)^x = e^k.",
    "explanation": "Standard exponential limit yields e³."
  },
  {
    "id": "m-lim-5",
    "topic": "Limits",
    "difficulty": "Expert",
    "question": "Evaluate: lim(x→0) [(e^(2x) − 1 − 2x) / x²].",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "Use the Maclaurin expansion e^(2x) = 1 + 2x + (2x)²/2! + ... or L'Hôpital twice.",
    "explanation": "Applying L'Hôpital twice: (2e^(2x) − 2)/(2x) → 4e^(2x)/2 → 2."
  },
  {
    "id": "m-lim-6",
    "topic": "Limits",
    "difficulty": "Very Hard",
    "question": "Evaluate: lim(x→∞) [(3x² + 5x − 1) / (6x² − 2x + 9)].",
    "acceptedAnswers": [
      "1/2",
      "0.5"
    ],
    "numericAnswer": 0.5,
    "hint": "Divide numerator and denominator by x².",
    "explanation": "Ratio of leading coefficients = 3/6 = 1/2."
  },
  {
    "id": "m-lim-7",
    "topic": "Limits",
    "difficulty": "Expert",
    "question": "Evaluate: lim(x→0) [(tan x − sin x) / x³].",
    "acceptedAnswers": [
      "1/2",
      "0.5"
    ],
    "numericAnswer": 0.5,
    "hint": "Factor out sin x: sin x (1/cos x − 1) / x³.",
    "explanation": "(sin x / x) · [(1 − cos x)/x²] · (1 / cos x) → 1 · (1/2) · 1 = 1/2."
  },
  {
    "id": "m-lim-8",
    "topic": "Limits",
    "difficulty": "Advanced",
    "question": "Evaluate: lim(x→0) [(√(1 + x) − 1) / x].",
    "acceptedAnswers": [
      "1/2",
      "0.5"
    ],
    "numericAnswer": 0.5,
    "hint": "Rationalize the numerator by multiplying by √(1 + x) + 1.",
    "explanation": "x / [x(√(1 + x) + 1)] = 1 / (√(1 + x) + 1) → 1/2."
  },
  {
    "id": "m-comp-1",
    "topic": "Complex Numbers",
    "difficulty": "Advanced",
    "question": "Find the modulus |z| of the complex number z = 6 − 8i.",
    "acceptedAnswers": [
      "10"
    ],
    "numericAnswer": 10,
    "hint": "|a + bi| = √(a² + b²).",
    "explanation": "|6 − 8i| = √(36 + 64) = √100 = 10."
  },
  {
    "id": "m-comp-2",
    "topic": "Complex Numbers",
    "difficulty": "Advanced",
    "question": "Evaluate i²⁰²⁵ (where i = √−1).",
    "acceptedAnswers": [
      "i"
    ],
    "hint": "Divide the exponent 2025 by 4 and inspect the remainder.",
    "explanation": "2025 = 4×506 + 1, so i²⁰²⁵ = i¹ = i."
  },
  {
    "id": "m-comp-3",
    "topic": "Complex Numbers",
    "difficulty": "Very Hard",
    "question": "If ω is a non-real cube root of unity, evaluate (1 + ω − ω²)³.",
    "acceptedAnswers": [
      "-8"
    ],
    "numericAnswer": -8,
    "hint": "Use 1 + ω + ω² = 0 and ω³ = 1.",
    "explanation": "1 + ω = −ω², so (1 + ω − ω²)³ = (−2ω²)³ = −8ω⁶ = −8."
  },
  {
    "id": "m-comp-4",
    "topic": "Complex Numbers",
    "difficulty": "Very Hard",
    "question": "Find the real part of (3 + 4i) / (1 − 2i).",
    "acceptedAnswers": [
      "-1"
    ],
    "numericAnswer": -1,
    "hint": "Multiply numerator and denominator by the conjugate (1 + 2i).",
    "explanation": "(3 + 4i)(1 + 2i) / (1 + 4) = (3 + 10i − 8) / 5 = −1 + 2i. Real part is −1."
  },
  {
    "id": "m-comp-5",
    "topic": "Complex Numbers",
    "difficulty": "Expert",
    "question": "Find the principal argument (in degrees) of z = −1 + i√3.",
    "acceptedAnswers": [
      "120",
      "120°",
      "2pi/3"
    ],
    "numericAnswer": 120,
    "hint": "z lies in Quadrant II with reference angle tan⁻¹(√3) = 60°.",
    "explanation": "In Quadrant II, θ = 180° − 60° = 120°."
  },
  {
    "id": "m-comp-6",
    "topic": "Complex Numbers",
    "difficulty": "Expert",
    "question": "Evaluate |(1 + i)⁶|.",
    "acceptedAnswers": [
      "8"
    ],
    "numericAnswer": 8,
    "hint": "|zⁿ| = |z|ⁿ.",
    "explanation": "|1 + i| = √2, so |(1 + i)⁶| = (√2)⁶ = 2³ = 8."
  },
  {
    "id": "m-comp-7",
    "topic": "Complex Numbers",
    "difficulty": "Very Hard",
    "question": "If z + 1/z = 1, find z⁶ + 1/z⁶.",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "z² − z + 1 = 0 implies z³ = −1.",
    "explanation": "Multiply z² − z + 1 = 0 by (z + 1) to get z³ + 1 = 0 ⇒ z³ = −1 ⇒ z⁶ = 1. Thus 1 + 1 = 2."
  },
  {
    "id": "m-comp-8",
    "topic": "Complex Numbers",
    "difficulty": "Advanced",
    "question": "What is the product of z = 5 − 3i and its complex conjugate z̄?",
    "acceptedAnswers": [
      "34"
    ],
    "numericAnswer": 34,
    "hint": "z · z̄ = a² + b².",
    "explanation": "5² + (−3)² = 25 + 9 = 34."
  },
  {
    "id": "m-coord-1",
    "topic": "Coordinate Geometry",
    "difficulty": "Advanced",
    "question": "Find the perpendicular distance from the point (3, 4) to the line 3x + 4y − 5 = 0.",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Use d = |Ax₀ + By₀ + C| / √(A² + B²).",
    "explanation": "|3(3) + 4(4) − 5| / √(9 + 16) = |9 + 16 − 5| / 5 = 20 / 5 = 4."
  },
  {
    "id": "m-coord-2",
    "topic": "Coordinate Geometry",
    "difficulty": "Advanced",
    "question": "Find the radius of the circle x² + y² − 6x + 8y − 11 = 0.",
    "acceptedAnswers": [
      "6"
    ],
    "numericAnswer": 6,
    "hint": "For x² + y² + 2gx + 2fy + c = 0, radius r = √(g² + f² − c).",
    "explanation": "g = −3, f = 4, c = −11 ⇒ r = √(9 + 16 + 11) = √36 = 6."
  },
  {
    "id": "m-coord-3",
    "topic": "Coordinate Geometry",
    "difficulty": "Very Hard",
    "question": "For what value of k are the lines 2x + 3y = 7 and kx − 4y = 5 perpendicular?",
    "acceptedAnswers": [
      "6"
    ],
    "numericAnswer": 6,
    "hint": "Product of slopes m₁ · m₂ = −1 (or A₁A₂ + B₁B₂ = 0).",
    "explanation": "2(k) + 3(−4) = 0 ⇒ 2k = 12 ⇒ k = 6."
  },
  {
    "id": "m-coord-4",
    "topic": "Coordinate Geometry",
    "difficulty": "Very Hard",
    "question": "Find the area of the triangle with vertices (0, 0), (4, 1), and (2, 5).",
    "acceptedAnswers": [
      "9"
    ],
    "numericAnswer": 9,
    "hint": "Area = ½ |x₁y₂ − x₂y₁| when one vertex is at the origin.",
    "explanation": "½ |4(5) − 1(2)| = ½ |20 − 2| = 9."
  },
  {
    "id": "m-coord-5",
    "topic": "Coordinate Geometry",
    "difficulty": "Expert",
    "question": "Find the distance between the parallel lines 5x − 12y + 7 = 0 and 5x − 12y − 19 = 0.",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "Distance = |C₁ − C₂| / √(A² + B²).",
    "explanation": "|7 − (−19)| / √(25 + 144) = 26 / 13 = 2."
  },
  {
    "id": "m-coord-6",
    "topic": "Coordinate Geometry",
    "difficulty": "Very Hard",
    "question": "Find the length of the latus rectum of the parabola y² = 12x.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "For y² = 4ax, latus rectum length is 4a.",
    "explanation": "Comparing with y² = 4ax gives 4a = 12."
  },
  {
    "id": "m-coord-7",
    "topic": "Coordinate Geometry",
    "difficulty": "Expert",
    "question": "Find the eccentricity of the ellipse x²/25 + y²/9 = 1.",
    "acceptedAnswers": [
      "4/5",
      "0.8"
    ],
    "numericAnswer": 0.8,
    "hint": "e = √(1 − b²/a²) for a > b.",
    "explanation": "e = √(1 − 9/25) = √(16/25) = 4/5 = 0.8."
  },
  {
    "id": "m-coord-8",
    "topic": "Coordinate Geometry",
    "difficulty": "Advanced",
    "question": "What is the x-intercept of the line passing through (2, 3) with slope −1?",
    "acceptedAnswers": [
      "5"
    ],
    "numericAnswer": 5,
    "hint": "Write y − 3 = −1(x − 2) and set y = 0.",
    "explanation": "0 − 3 = −(x − 2) ⇒ x − 2 = 3 ⇒ x = 5."
  },
  {
    "id": "m-prob-1",
    "topic": "Probability",
    "difficulty": "Advanced",
    "question": "Two fair dice are thrown simultaneously. What is the probability that the sum is 9?",
    "acceptedAnswers": [
      "1/9"
    ],
    "numericAnswer": 0.1111111111111111,
    "numericTolerance": 0.002,
    "hint": "Count pairs (a, b) with a + b = 9 out of 36 outcomes.",
    "explanation": "Pairs: (3,6), (4,5), (5,4), (6,3) → 4/36 = 1/9."
  },
  {
    "id": "m-prob-2",
    "topic": "Probability",
    "difficulty": "Advanced",
    "question": "A bag contains 4 red and 6 blue balls. If 2 balls are drawn without replacement, what is the probability both are red?",
    "acceptedAnswers": [
      "2/15"
    ],
    "numericAnswer": 0.13333333333333333,
    "numericTolerance": 0.002,
    "hint": "Compute C(4, 2) / C(10, 2).",
    "explanation": "(4/10) × (3/9) = 12/90 = 2/15."
  },
  {
    "id": "m-prob-3",
    "topic": "Probability",
    "difficulty": "Very Hard",
    "question": "If P(A) = 0.5, P(B) = 0.4, and P(A ∩ B) = 0.2, find P(A | B).",
    "acceptedAnswers": [
      "0.5",
      "1/2"
    ],
    "numericAnswer": 0.5,
    "hint": "Conditional probability P(A | B) = P(A ∩ B) / P(B).",
    "explanation": "0.2 / 0.4 = 0.5."
  },
  {
    "id": "m-prob-4",
    "topic": "Probability",
    "difficulty": "Very Hard",
    "question": "Three fair coins are tossed. What is the probability of getting at least 2 heads?",
    "acceptedAnswers": [
      "1/2",
      "0.5"
    ],
    "numericAnswer": 0.5,
    "hint": "Count outcomes with 2 heads or 3 heads out of 8.",
    "explanation": "C(3,2) + C(3,3) = 3 + 1 = 4 out of 8 ⇒ 1/2."
  },
  {
    "id": "m-prob-5",
    "topic": "Probability",
    "difficulty": "Expert",
    "question": "Events A and B are independent with P(A) = 0.4 and P(B) = 0.5. Find P(A ∪ B).",
    "acceptedAnswers": [
      "0.7",
      "7/10"
    ],
    "numericAnswer": 0.7,
    "hint": "For independent events, P(A ∩ B) = P(A)·P(B).",
    "explanation": "P(A ∪ B) = 0.4 + 0.5 − (0.4)(0.5) = 0.9 − 0.2 = 0.7."
  },
  {
    "id": "m-prob-6",
    "topic": "Probability",
    "difficulty": "Expert",
    "question": "A number is chosen uniformly from {1, 2, ..., 30}. Find the probability it is divisible by 3 or 5.",
    "acceptedAnswers": [
      "7/15"
    ],
    "numericAnswer": 0.4666666666666667,
    "numericTolerance": 0.002,
    "hint": "Use inclusion-exclusion: n(3) + n(5) − n(15).",
    "explanation": "10 + 6 − 2 = 14 favorable numbers out of 30 ⇒ 14/30 = 7/15."
  },
  {
    "id": "m-prob-7",
    "topic": "Probability",
    "difficulty": "Very Hard",
    "question": "If the probability of hitting a target in a single shot is 1/3, what is the probability of hitting it at least once in 2 independent shots?",
    "acceptedAnswers": [
      "5/9"
    ],
    "numericAnswer": 0.5555555555555556,
    "numericTolerance": 0.002,
    "hint": "Compute 1 − P(miss both shots).",
    "explanation": "1 − (2/3)² = 1 − 4/9 = 5/9."
  },
  {
    "id": "m-prob-8",
    "topic": "Probability",
    "difficulty": "Advanced",
    "question": "What is the probability of drawing a King or a Heart from a standard 52-card deck?",
    "acceptedAnswers": [
      "4/13"
    ],
    "numericAnswer": 0.3076923076923077,
    "numericTolerance": 0.002,
    "hint": "Remember the King of Hearts is counted in both sets.",
    "explanation": "(4 + 13 − 1) / 52 = 16 / 52 = 4/13."
  },
  {
    "id": "m-perm-1",
    "topic": "Permutation & Combination",
    "difficulty": "Advanced",
    "question": "How many distinct arrangements can be made using all letters of the word \"FOCUS\"?",
    "acceptedAnswers": [
      "120"
    ],
    "numericAnswer": 120,
    "hint": "All 5 letters are distinct.",
    "explanation": "5! = 120."
  },
  {
    "id": "m-perm-2",
    "topic": "Permutation & Combination",
    "difficulty": "Advanced",
    "question": "How many distinct arrangements can be formed from all letters of the word \"BOOKKEEP\"?",
    "acceptedAnswers": [
      "5040"
    ],
    "numericAnswer": 5040,
    "hint": "Use 8! / (2! 2! 2!).",
    "explanation": "40320 / 8 = 5040."
  },
  {
    "id": "m-perm-3",
    "topic": "Permutation & Combination",
    "difficulty": "Very Hard",
    "question": "In how many ways can a committee of 3 boys and 2 girls be selected from 6 boys and 5 girls?",
    "acceptedAnswers": [
      "200"
    ],
    "numericAnswer": 200,
    "hint": "Multiply C(6, 3) × C(5, 2).",
    "explanation": "20 × 10 = 200."
  },
  {
    "id": "m-perm-4",
    "topic": "Permutation & Combination",
    "difficulty": "Very Hard",
    "question": "How many 3-digit even numbers can be formed from digits {1, 2, 3, 4, 5} without repetition?",
    "acceptedAnswers": [
      "24"
    ],
    "numericAnswer": 24,
    "hint": "The units digit must be 2 or 4 (2 choices).",
    "explanation": "2 choices for units × 4 choices for hundreds × 3 choices for tens = 24."
  },
  {
    "id": "m-perm-5",
    "topic": "Permutation & Combination",
    "difficulty": "Expert",
    "question": "How many diagonals does a regular decagon (10-sided polygon) have?",
    "acceptedAnswers": [
      "35"
    ],
    "numericAnswer": 35,
    "hint": "Use C(n, 2) − n.",
    "explanation": "C(10, 2) − 10 = 45 − 10 = 35."
  },
  {
    "id": "m-perm-6",
    "topic": "Permutation & Combination",
    "difficulty": "Expert",
    "question": "If C(n, 4) = C(n, 6), find the value of C(n, 2).",
    "acceptedAnswers": [
      "45"
    ],
    "numericAnswer": 45,
    "hint": "C(n, r) = C(n, k) with r ≠ k implies n = r + k.",
    "explanation": "n = 4 + 6 = 10, so C(10, 2) = 45."
  },
  {
    "id": "m-perm-7",
    "topic": "Permutation & Combination",
    "difficulty": "Very Hard",
    "question": "In how many distinct ways can 5 students be seated around a circular table?",
    "acceptedAnswers": [
      "24"
    ],
    "numericAnswer": 24,
    "hint": "Circular permutation of n distinct objects is (n − 1)!.",
    "explanation": "(5 − 1)! = 4! = 24."
  },
  {
    "id": "m-perm-8",
    "topic": "Permutation & Combination",
    "difficulty": "Expert",
    "question": "Find the number of non-negative integer solutions to x + y + z = 7.",
    "acceptedAnswers": [
      "36"
    ],
    "numericAnswer": 36,
    "hint": "Use stars and bars: C(n + k − 1, k − 1).",
    "explanation": "C(7 + 3 − 1, 3 − 1) = C(9, 2) = 36."
  },
  {
    "id": "m-seq-1",
    "topic": "Sequences & Series",
    "difficulty": "Advanced",
    "question": "In an arithmetic progression, the 3rd term is 11 and the 7th term is 27. Find the 12th term.",
    "acceptedAnswers": [
      "47"
    ],
    "numericAnswer": 47,
    "hint": "4d = 27 − 11 = 16.",
    "explanation": "d = 4, a = 11 − 2(4) = 3. T₁₂ = 3 + 11(4) = 47."
  },
  {
    "id": "m-seq-2",
    "topic": "Sequences & Series",
    "difficulty": "Advanced",
    "question": "Find the sum of the infinite geometric series: 12 + 4 + 4/3 + 4/9 + ...",
    "acceptedAnswers": [
      "18"
    ],
    "numericAnswer": 18,
    "hint": "S_∞ = a / (1 − r) for |r| < 1.",
    "explanation": "a = 12, r = 1/3 ⇒ S_∞ = 12 / (1 − 1/3) = 12 / (2/3) = 18."
  },
  {
    "id": "m-seq-3",
    "topic": "Sequences & Series",
    "difficulty": "Very Hard",
    "question": "Evaluate the sum: 1² + 2² + 3² + ... + 10².",
    "acceptedAnswers": [
      "385"
    ],
    "numericAnswer": 385,
    "hint": "Use n(n + 1)(2n + 1) / 6.",
    "explanation": "10 × 11 × 21 / 6 = 385."
  },
  {
    "id": "m-seq-4",
    "topic": "Sequences & Series",
    "difficulty": "Very Hard",
    "question": "If the sum of the first n terms of a sequence is S_n = 3n² + 2n, find the 10th term.",
    "acceptedAnswers": [
      "59"
    ],
    "numericAnswer": 59,
    "hint": "T_n = S_n − S_(n−1).",
    "explanation": "S₁₀ = 3(100) + 20 = 320; S₉ = 3(81) + 18 = 261; T₁₀ = 320 − 261 = 59."
  },
  {
    "id": "m-seq-5",
    "topic": "Sequences & Series",
    "difficulty": "Expert",
    "question": "Evaluate the telescoping sum: 1/(1·2) + 1/(2·3) + 1/(3·4) + ... + 1/(99·100).",
    "acceptedAnswers": [
      "99/100",
      "0.99"
    ],
    "numericAnswer": 0.99,
    "hint": "Write 1/[k(k+1)] = 1/k − 1/(k+1).",
    "explanation": "(1 − 1/2) + (1/2 − 1/3) + ... + (1/99 − 1/100) = 1 − 1/100 = 99/100."
  },
  {
    "id": "m-seq-6",
    "topic": "Sequences & Series",
    "difficulty": "Very Hard",
    "question": "Three numbers in geometric progression have product 216 and sum 21. Find the largest of the three numbers.",
    "acceptedAnswers": [
      "12"
    ],
    "numericAnswer": 12,
    "hint": "Represent the numbers as a/r, a, ar.",
    "explanation": "a³ = 216 ⇒ a = 6. Then 6/r + 6 + 6r = 21 ⇒ 2r² − 5r + 2 = 0 ⇒ r = 2 or 1/2. Numbers: 3, 6, 12."
  },
  {
    "id": "m-seq-7",
    "topic": "Sequences & Series",
    "difficulty": "Expert",
    "question": "Evaluate: 1³ + 2³ + 3³ + ... + 8³.",
    "acceptedAnswers": [
      "1296"
    ],
    "numericAnswer": 1296,
    "hint": "Sum of cubes = [n(n+1)/2]².",
    "explanation": "(8 × 9 / 2)² = 36² = 1296."
  },
  {
    "id": "m-seq-8",
    "topic": "Sequences & Series",
    "difficulty": "Advanced",
    "question": "Find the sum of all odd integers between 1 and 99 inclusive.",
    "acceptedAnswers": [
      "2500"
    ],
    "numericAnswer": 2500,
    "hint": "There are 50 odd numbers from 1 to 99, and sum of first k odd integers is k².",
    "explanation": "50² = 2500."
  },
  {
    "id": "m-mat-1",
    "topic": "Matrices & Determinants",
    "difficulty": "Advanced",
    "question": "Find the determinant of the 2×2 matrix [[5, 3], [2, 4]].",
    "acceptedAnswers": [
      "14"
    ],
    "numericAnswer": 14,
    "hint": "det([[a, b], [c, d]]) = ad − bc.",
    "explanation": "5(4) − 3(2) = 20 − 6 = 14."
  },
  {
    "id": "m-mat-2",
    "topic": "Matrices & Determinants",
    "difficulty": "Advanced",
    "question": "For what value of x is the matrix [[x, 4], [3, 6]] singular?",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "A singular matrix has determinant equal to 0.",
    "explanation": "6x − 12 = 0 ⇒ x = 2."
  },
  {
    "id": "m-mat-3",
    "topic": "Matrices & Determinants",
    "difficulty": "Very Hard",
    "question": "If A is a 3×3 matrix with det(A) = 5, find det(2A).",
    "acceptedAnswers": [
      "40"
    ],
    "numericAnswer": 40,
    "hint": "For an n×n matrix, det(kA) = kⁿ · det(A).",
    "explanation": "2³ × 5 = 8 × 5 = 40."
  },
  {
    "id": "m-mat-4",
    "topic": "Matrices & Determinants",
    "difficulty": "Very Hard",
    "question": "Compute the determinant of [[1, 2, 3], [0, 4, 5], [0, 0, 6]].",
    "acceptedAnswers": [
      "24"
    ],
    "numericAnswer": 24,
    "hint": "The determinant of an upper triangular matrix is the product of its diagonal entries.",
    "explanation": "1 × 4 × 6 = 24."
  },
  {
    "id": "m-mat-5",
    "topic": "Matrices & Determinants",
    "difficulty": "Expert",
    "question": "If A = [[2, 1], [5, 3]], what is the sum of all entries of A⁻¹?",
    "acceptedAnswers": [
      "-1"
    ],
    "numericAnswer": -1,
    "hint": "det(A) = 1, and A⁻¹ = [[d, −b], [−c, a]] / det(A).",
    "explanation": "A⁻¹ = [[3, −1], [−5, 2]]. Sum of entries = 3 − 1 − 5 + 2 = −1."
  },
  {
    "id": "m-mat-6",
    "topic": "Matrices & Determinants",
    "difficulty": "Very Hard",
    "question": "Find the trace (sum of main diagonal entries) of A² if A = [[1, 2], [3, 4]].",
    "acceptedAnswers": [
      "29"
    ],
    "numericAnswer": 29,
    "hint": "Compute the diagonal elements of A·A.",
    "explanation": "A² = [[1+6, 2+8], [3+12, 6+16]] = [[7, 10], [15, 22]]. Trace = 7 + 22 = 29."
  },
  {
    "id": "m-mat-7",
    "topic": "Matrices & Determinants",
    "difficulty": "Expert",
    "question": "If det(A) = 3 and det(B) = −4 for 3×3 matrices A, B, find det(A·Bᵀ·A⁻¹).",
    "acceptedAnswers": [
      "-4"
    ],
    "numericAnswer": -4,
    "hint": "det(XY) = det(X)det(Y), det(Bᵀ) = det(B), and det(A⁻¹) = 1/det(A).",
    "explanation": "3 × (−4) × (1/3) = −4."
  },
  {
    "id": "m-mat-8",
    "topic": "Matrices & Determinants",
    "difficulty": "Expert",
    "question": "Evaluate the determinant of [[1, 1, 1], [1, 2, 3], [1, 4, 9]] (Vandermonde determinant).",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "For nodes 1, 2, 3, Vandermonde det = (2−1)(3−1)(3−2).",
    "explanation": "(2 − 1)(3 − 1)(3 − 2) = 1 × 2 × 1 = 2."
  },
  {
    "id": "m-hsc-1",
    "topic": "HSC Higher Math",
    "difficulty": "Advanced",
    "question": "Find the coefficient of x³ in the binomial expansion of (1 + 2x)⁵.",
    "acceptedAnswers": [
      "80"
    ],
    "numericAnswer": 80,
    "hint": "Term is C(5, 3) · (2x)³.",
    "explanation": "10 × 8 = 80."
  },
  {
    "id": "m-hsc-2",
    "topic": "HSC Higher Math",
    "difficulty": "Very Hard",
    "question": "Find the constant term (term independent of x) in the expansion of (x + 2/x)⁶.",
    "acceptedAnswers": [
      "160"
    ],
    "numericAnswer": 160,
    "hint": "Match equal powers of x and 1/x, i.e., r = 3.",
    "explanation": "C(6, 3) · 2³ = 20 × 8 = 160."
  },
  {
    "id": "m-hsc-3",
    "topic": "HSC Higher Math",
    "difficulty": "Advanced",
    "question": "Find the dot product of vectors u = 3i − 2j + 5k and v = 2i + 4j − k.",
    "acceptedAnswers": [
      "-7"
    ],
    "numericAnswer": -7,
    "hint": "u · v = u₁v₁ + u₂v₂ + u₃v₃.",
    "explanation": "3(2) + (−2)(4) + 5(−1) = 6 − 8 − 5 = −7."
  },
  {
    "id": "m-hsc-4",
    "topic": "HSC Higher Math",
    "difficulty": "Very Hard",
    "question": "For what value of λ are vectors a = 2i + λj + k and b = 4i − 2j − 2k orthogonal?",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Orthogonal vectors satisfy a · b = 0.",
    "explanation": "8 − 2λ − 2 = 0 ⇒ 2λ = 6 ⇒ λ = 3."
  },
  {
    "id": "m-hsc-5",
    "topic": "HSC Higher Math",
    "difficulty": "Expert",
    "question": "Find the magnitude of the cross product |a × b| if a = 2i + j and b = i + 3k.",
    "acceptedAnswers": [
      "sqrt(46)",
      "√46",
      "6.782"
    ],
    "numericAnswer": 6.782329983125268,
    "numericTolerance": 0.01,
    "hint": "Compute determinant of [[i, j, k], [2, 1, 0], [1, 0, 3]].",
    "explanation": "a × b = 3i − 6j − k, so magnitude = √(9 + 36 + 1) = √46."
  },
  {
    "id": "m-hsc-6",
    "topic": "HSC Higher Math",
    "difficulty": "Very Hard",
    "question": "A particle is projected vertically upward with velocity 49 m/s (g = 9.8 m/s²). Find the maximum height reached (in meters).",
    "acceptedAnswers": [
      "122.5",
      "245/2"
    ],
    "numericAnswer": 122.5,
    "hint": "Use H = u² / (2g).",
    "explanation": "H = 49² / (2 × 9.8) = 2401 / 19.6 = 122.5 m."
  },
  {
    "id": "m-hsc-7",
    "topic": "HSC Higher Math",
    "difficulty": "Expert",
    "question": "Two forces of magnitude 6 N and 8 N act at a right angle. Find the magnitude of their resultant (in N).",
    "acceptedAnswers": [
      "10"
    ],
    "numericAnswer": 10,
    "hint": "R = √(P² + Q² + 2PQ cos 90°).",
    "explanation": "√(36 + 64) = 10 N."
  },
  {
    "id": "m-hsc-8",
    "topic": "HSC Higher Math",
    "difficulty": "Very Hard",
    "question": "Evaluate the sum of all binomial coefficients in (1 + x)⁸.",
    "acceptedAnswers": [
      "256"
    ],
    "numericAnswer": 256,
    "hint": "Substitute x = 1.",
    "explanation": "2⁸ = 256."
  },
  {
    "id": "m-hsc-9",
    "topic": "HSC Higher Math",
    "difficulty": "Expert",
    "question": "Solve the differential equation dy/dx = 2xy with y(0) = 3, and find y(1).",
    "acceptedAnswers": [
      "3e",
      "3*e",
      "8.155"
    ],
    "numericAnswer": 8.154845485377136,
    "numericTolerance": 0.02,
    "hint": "Separate variables: (1/y) dy = 2x dx.",
    "explanation": "ln y = x² + C ⇒ y = 3e^(x²). At x = 1: y(1) = 3e."
  },
  {
    "id": "m-hsc-10",
    "topic": "HSC Higher Math",
    "difficulty": "Advanced",
    "question": "Find the degree of the differential equation (d²y/dx²)³ + (dy/dx)⁴ + y = 0.",
    "acceptedAnswers": [
      "3"
    ],
    "numericAnswer": 3,
    "hint": "Degree is the power of the highest-order derivative.",
    "explanation": "Highest order is d²y/dx², which is raised to power 3."
  },
  {
    "id": "m-hsc-11",
    "topic": "Algebra",
    "difficulty": "Very Hard",
    "question": "If log₂(x) + log₄(x) + log₁₆(x) = 7, find x.",
    "acceptedAnswers": [
      "16"
    ],
    "numericAnswer": 16,
    "hint": "Convert all logs to base 2: log₄(x) = ½log₂(x) and log₁₆(x) = ¼log₂(x).",
    "explanation": "(1 + 1/2 + 1/4)log₂(x) = 7 ⇒ (7/4)log₂(x) = 7 ⇒ log₂(x) = 4 ⇒ x = 16."
  },
  {
    "id": "m-hsc-12",
    "topic": "Trigonometry",
    "difficulty": "Very Hard",
    "question": "Find the value of sin⁻¹(3/5) + cos⁻¹(3/5) in degrees.",
    "acceptedAnswers": [
      "90",
      "90°",
      "pi/2"
    ],
    "numericAnswer": 90,
    "hint": "Recall the identity sin⁻¹(x) + cos⁻¹(x) = π/2.",
    "explanation": "For any x ∈ [−1, 1], sin⁻¹(x) + cos⁻¹(x) = 90°."
  },
  {
    "id": "m-hsc-13",
    "topic": "Coordinate Geometry",
    "difficulty": "Expert",
    "question": "Find the length of the tangent drawn from (5, 1) to the circle x² + y² + 6x − 4y − 3 = 0.",
    "acceptedAnswers": [
      "7"
    ],
    "numericAnswer": 7,
    "hint": "Tangent length = √(x₁² + y₁² + 2gx₁ + 2fy₁ + c).",
    "explanation": "√(25 + 1 + 30 − 4 − 3) = √49 = 7."
  },
  {
    "id": "m-hsc-14",
    "topic": "Differentiation",
    "difficulty": "Very Hard",
    "question": "If y = sin(ln x), find x · (dy/dx) at x = 1.",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "dy/dx = cos(ln x) · (1/x).",
    "explanation": "x(dy/dx) = cos(ln x). At x = 1, ln(1) = 0, so cos(0) = 1."
  },
  {
    "id": "m-hsc-15",
    "topic": "Integration",
    "difficulty": "Expert",
    "question": "Evaluate: ∫₀^π x · sin(x) dx.",
    "acceptedAnswers": [
      "pi",
      "π"
    ],
    "numericAnswer": 3.141592653589793,
    "hint": "Integrate by parts: u = x, dv = sin x dx.",
    "explanation": "[−x cos x + sin x]₀^π = (−π(−1) + 0) − 0 = π."
  },
  {
    "id": "m-hsc-16",
    "topic": "Algebra",
    "difficulty": "Expert",
    "question": "If x² + y² = 25 and xy = 12, find |x − y|.",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "(x − y)² = x² + y² − 2xy.",
    "explanation": "(x − y)² = 25 − 24 = 1 ⇒ |x − y| = 1."
  },
  {
    "id": "m-hsc-17",
    "topic": "Logarithms",
    "difficulty": "Very Hard",
    "question": "Find the value of 2^(log₂ 5 + log₄ 9).",
    "acceptedAnswers": [
      "15"
    ],
    "numericAnswer": 15,
    "hint": "log₄(9) = log₂(3).",
    "explanation": "2^(log₂ 5 + log₂ 3) = 2^(log₂ 15) = 15."
  },
  {
    "id": "m-hsc-18",
    "topic": "Probability",
    "difficulty": "Expert",
    "question": "A fair die is rolled until a 6 appears. What is the expected number of rolls?",
    "acceptedAnswers": [
      "6"
    ],
    "numericAnswer": 6,
    "hint": "For a geometric distribution with success probability p, E[X] = 1/p.",
    "explanation": "With p = 1/6, expected rolls = 1 / (1/6) = 6."
  },
  {
    "id": "m-hsc-19",
    "topic": "HSC Higher Math",
    "difficulty": "Very Hard",
    "question": "Find the area of the parallelogram whose adjacent sides are vectors a = 3i + j and b = i + 4j.",
    "acceptedAnswers": [
      "11"
    ],
    "numericAnswer": 11,
    "hint": "Area = |a × b| = |a₁b₂ − a₂b₁|.",
    "explanation": "|3(4) − 1(1)| = 11."
  },
  {
    "id": "m-hsc-20",
    "topic": "HSC Higher Math",
    "difficulty": "Expert",
    "question": "In the hyperbola x²/16 − y²/9 = 1, find the distance between its two foci.",
    "acceptedAnswers": [
      "10"
    ],
    "numericAnswer": 10,
    "hint": "For hyperbola, c² = a² + b², and distance between foci is 2c.",
    "explanation": "c = √(16 + 9) = 5, so distance = 2c = 10."
  },
  {
    "id": "m-hsc-21",
    "topic": "Complex Numbers",
    "difficulty": "Expert",
    "question": "Find the minimum value of |z − 3| + |z − 7| for any complex number z.",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Apply the triangle inequality: |a| + |b| ≥ |a − b|.",
    "explanation": "|z − 3| + |7 − z| ≥ |(z − 3) + (7 − z)| = 4."
  },
  {
    "id": "m-hsc-22",
    "topic": "Sequences & Series",
    "difficulty": "Expert",
    "question": "Find the sum: 1/(1·3) + 1/(3·5) + 1/(5·7) + ... + 1/(19·21).",
    "acceptedAnswers": [
      "10/21"
    ],
    "numericAnswer": 0.47619047619047616,
    "numericTolerance": 0.002,
    "hint": "Write 1/[(2k−1)(2k+1)] = ½[1/(2k−1) − 1/(2k+1)].",
    "explanation": "½(1 − 1/21) = ½(20/21) = 10/21."
  },
  {
    "id": "m-hsc-23",
    "topic": "Permutation & Combination",
    "difficulty": "Very Hard",
    "question": "How many 4-letter strings (repetition allowed) can be formed from {A, B, C, D, E} that contain at least one A?",
    "acceptedAnswers": [
      "369"
    ],
    "numericAnswer": 369,
    "hint": "Total strings minus strings with no A: 5⁴ − 4⁴.",
    "explanation": "625 − 256 = 369."
  },
  {
    "id": "m-hsc-24",
    "topic": "Limits",
    "difficulty": "Expert",
    "question": "Evaluate: lim(x→0) [(a^x − 1) / x] when a = e².",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "Recall lim(x→0) (a^x − 1)/x = ln(a).",
    "explanation": "ln(e²) = 2."
  },
  {
    "id": "m-hsc-25",
    "topic": "HSC Higher Math",
    "difficulty": "Very Hard",
    "question": "A projectile is launched at 30° above the horizontal with speed 20 m/s (use g = 10 m/s²). Find its time of flight (in seconds).",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "T = 2u·sin(θ) / g.",
    "explanation": "T = 2(20)(sin 30°) / 10 = 40(0.5)/10 = 2 s."
  },
  {
    "id": "m-hsc-26",
    "topic": "Differentiation",
    "difficulty": "Expert",
    "question": "Find the maximum possible area of a rectangle with perimeter 40 cm.",
    "acceptedAnswers": [
      "100"
    ],
    "numericAnswer": 100,
    "hint": "Write A(x) = x(20 − x) and maximize.",
    "explanation": "A'(x) = 20 − 2x = 0 ⇒ x = 10 cm, giving area 10 × 10 = 100 cm²."
  },
  {
    "id": "m-hsc-27",
    "topic": "Integration",
    "difficulty": "Very Hard",
    "question": "Evaluate: ∫₀^4 |x − 2| dx.",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Split at x = 2 into two triangles of base 2 and height 2.",
    "explanation": "2 × (½ × 2 × 2) = 4."
  },
  {
    "id": "m-hsc-28",
    "topic": "Coordinate Geometry",
    "difficulty": "Very Hard",
    "question": "Find the slope of the normal to the curve y = x³ − 2x + 1 at x = 1.",
    "acceptedAnswers": [
      "-1"
    ],
    "numericAnswer": -1,
    "hint": "Slope of normal = −1 / (dy/dx).",
    "explanation": "dy/dx = 3x² − 2 = 1 at x = 1. Normal slope = −1/1 = −1."
  },
  {
    "id": "m-hsc-29",
    "topic": "Trigonometry",
    "difficulty": "Expert",
    "question": "Find the value of sin²(10°) + sin²(20°) + sin²(70°) + sin²(80°).",
    "acceptedAnswers": [
      "2"
    ],
    "numericAnswer": 2,
    "hint": "Use sin(90° − θ) = cos θ.",
    "explanation": "(sin²10° + cos²10°) + (sin²20° + cos²20°) = 1 + 1 = 2."
  },
  {
    "id": "m-hsc-30",
    "topic": "Matrices & Determinants",
    "difficulty": "Very Hard",
    "question": "If A = [[1, 1], [0, 1]], find the top-right entry of A⁵⁰.",
    "acceptedAnswers": [
      "50"
    ],
    "numericAnswer": 50,
    "hint": "Compute A², A³ to spot the pattern for Aⁿ.",
    "explanation": "Aⁿ = [[1, n], [0, 1]], so top-right entry of A⁵⁰ is 50."
  },
  {
    "id": "m-hsc-31",
    "topic": "Algebra",
    "difficulty": "Very Hard",
    "question": "If x = 2 + √3, find the value of x + 1/x.",
    "acceptedAnswers": [
      "4"
    ],
    "numericAnswer": 4,
    "hint": "Rationalize 1/(2 + √3) by multiplying by (2 − √3).",
    "explanation": "1/x = 2 − √3, so x + 1/x = (2 + √3) + (2 − √3) = 4."
  },
  {
    "id": "m-hsc-32",
    "topic": "HSC Higher Math",
    "difficulty": "Expert",
    "question": "How many real roots does the equation x⁵ + 3x − 1 = 0 have?",
    "acceptedAnswers": [
      "1"
    ],
    "numericAnswer": 1,
    "hint": "Check monotonicity using f'(x) = 5x⁴ + 3.",
    "explanation": "f'(x) = 5x⁴ + 3 > 0 everywhere, so f is strictly increasing and crosses the x-axis exactly once."
  }
];

export const ENGLISH_CHALLENGES: EnglishChallenge[] = [
  {
    "id": "e-b2e-1",
    "category": "Bengali to English",
    "difficulty": "Advanced",
    "question": "Translate into English: \"যে ব্যক্তি সময়ের মূল্য বোঝে, সে জীবনে অনেক দূর এগিয়ে যায়।\"",
    "acceptedAnswers": [
      "One who understands the value of time goes far in life.",
      "He who realizes the value of time advances far in life.",
      "A person who values time goes a long way in life."
    ],
    "keywordGroups": [
      [
        "value of time",
        "values time",
        "worth of time",
        "importance of time"
      ],
      [
        "goes far",
        "go far",
        "long way",
        "advances",
        "succeeds",
        "progresses"
      ],
      [
        "life"
      ]
    ],
    "minWords": 7,
    "hint": "Start with \"One who...\" or \"A person who...\".",
    "explanation": "Standard translation: \"One who understands the value of time goes far in life.\""
  },
  {
    "id": "e-b2e-2",
    "category": "Bengali to English",
    "difficulty": "Advanced",
    "question": "Translate into English: \"নিয়মিত অনুশীলন ছাড়া কোনো দক্ষতাই নিখুঁতভাবে অর্জন করা যায় না।\"",
    "acceptedAnswers": [
      "No skill can be acquired perfectly without regular practice.",
      "Without regular practice, no skill can be mastered."
    ],
    "keywordGroups": [
      [
        "regular practice",
        "consistent practice",
        "practicing regularly"
      ],
      [
        "skill",
        "proficiency",
        "ability"
      ],
      [
        "cannot",
        "no skill",
        "without"
      ]
    ],
    "minWords": 6,
    "hint": "Use passive voice: \"No skill can be acquired...\" or \"Without regular practice...\"",
    "explanation": "Accurate translation: \"No skill can be acquired perfectly without regular practice.\""
  },
  {
    "id": "e-b2e-3",
    "category": "Bengali to English",
    "difficulty": "Very Hard",
    "question": "Translate into English: \"যতক্ষণ না আমরা নিজেদের অভ্যাস পরিবর্তন করি, ততক্ষণ আমাদের ভাগ্য পরিবর্তন হবে না।\"",
    "acceptedAnswers": [
      "Our fate will not change until we change our habits.",
      "Until we change our habits, our destiny will not change."
    ],
    "keywordGroups": [
      [
        "until",
        "unless"
      ],
      [
        "change",
        "alter",
        "transform"
      ],
      [
        "habits",
        "habit"
      ],
      [
        "fate",
        "destiny",
        "fortune",
        "condition"
      ]
    ],
    "minWords": 7,
    "hint": "Use \"Until we change...\" or \"Unless we change...\"",
    "explanation": "\"Until\" handles time/condition naturally: \"Our fate will not change until we change our habits.\""
  },
  {
    "id": "e-b2e-4",
    "category": "Bengali to English",
    "difficulty": "Very Hard",
    "question": "Translate into English: \"কঠিন পরিশ্রমের কোনো বিকল্প নেই; কেবল অধ্যবসায়ই সাফল্যের দুয়ার খুলে দেয়।\"",
    "acceptedAnswers": [
      "There is no alternative to hard work; only perseverance opens the door to success.",
      "Hard work has no substitute; perseverance alone unlocks success."
    ],
    "keywordGroups": [
      [
        "alternative to",
        "substitute for",
        "replacement for"
      ],
      [
        "hard work",
        "diligence",
        "working hard"
      ],
      [
        "perseverance",
        "persistence",
        "determination"
      ],
      [
        "success"
      ]
    ],
    "minWords": 8,
    "hint": "Remember: \"alternative\" takes the preposition \"to\".",
    "explanation": "Correct collocation: \"There is no alternative to hard work; only perseverance opens the door to success.\""
  },
  {
    "id": "e-b2e-5",
    "category": "Bengali to English",
    "difficulty": "Expert",
    "question": "Translate into English: \"সে কেবল একজন মেধাবী ছাত্রই নয়, বরং অত্যন্ত বিনয়ী ও শৃঙ্খলাবদ্ধও বটে।\"",
    "acceptedAnswers": [
      "He is not only a brilliant student but also very humble and disciplined.",
      "He is not only a meritorious student, but also extremely modest and disciplined."
    ],
    "keywordGroups": [
      [
        "not only"
      ],
      [
        "but also"
      ],
      [
        "student"
      ],
      [
        "humble",
        "modest",
        "polite"
      ],
      [
        "disciplined"
      ]
    ],
    "minWords": 9,
    "hint": "Use the correlative conjunction \"not only ... but also ...\".",
    "explanation": "Parallel structure: \"He is not only a brilliant student but also very humble and disciplined.\""
  },
  {
    "id": "e-b2e-6",
    "category": "Bengali to English",
    "difficulty": "Very Hard",
    "question": "Translate into English: \"তুমি যদি সময়ের সদ্ব্যবহার না করো, তবে ভবিষ্যতে অনুশোচনা করতে হবে।\"",
    "acceptedAnswers": [
      "If you do not make proper use of time, you will have to regret it in the future.",
      "Unless you use time wisely, you will regret it in the future."
    ],
    "keywordGroups": [
      [
        "if you do not",
        "unless you",
        "if you fail"
      ],
      [
        "time"
      ],
      [
        "regret",
        "repent"
      ],
      [
        "future"
      ]
    ],
    "minWords": 8,
    "hint": "Use First Conditional with \"make proper use of time\" or \"use time wisely\".",
    "explanation": "\"If you do not make proper use of time, you will have to regret it in the future.\""
  },
  {
    "id": "e-b2e-7",
    "category": "Bengali to English",
    "difficulty": "Expert",
    "question": "Translate into English: \"যদিও কাজটি আপাতদৃষ্টিতে অসম্ভব মনে হয়েছিল, তবুও তারা অটল ধৈর্যের মাধ্যমে তা সম্পন্ন করেছিল।\"",
    "acceptedAnswers": [
      "Although the task seemed impossible at first glance, they accomplished it through unwavering patience.",
      "Though the work appeared impossible, they completed it with steadfast patience."
    ],
    "keywordGroups": [
      [
        "although",
        "though",
        "even though"
      ],
      [
        "impossible"
      ],
      [
        "patience",
        "perseverance"
      ],
      [
        "accomplished",
        "completed",
        "achieved",
        "finished"
      ]
    ],
    "minWords": 9,
    "hint": "Begin with \"Although\" or \"Even though\" (never use \"but\" after \"although\").",
    "explanation": "\"Although the task seemed impossible, they accomplished it through unwavering patience.\""
  },
  {
    "id": "e-b2e-8",
    "category": "Bengali to English",
    "difficulty": "Advanced",
    "question": "Translate into English: \"ধৈর্য মানুষকে মানসিকভাবে শক্তিশালী ও স্থির করে তোলে।\"",
    "acceptedAnswers": [
      "Patience makes a person mentally strong and calm.",
      "Patience makes human beings mentally resilient and composed."
    ],
    "keywordGroups": [
      [
        "patience"
      ],
      [
        "mentally"
      ],
      [
        "strong",
        "resilient",
        "powerful"
      ],
      [
        "calm",
        "steady",
        "composed",
        "stable"
      ]
    ],
    "minWords": 6,
    "hint": "Use \"Patience makes...\" with adjectives \"mentally strong and calm/steady\".",
    "explanation": "\"Patience makes a person mentally strong and steady.\""
  },
  {
    "id": "e-b2e-9",
    "category": "Bengali to English",
    "difficulty": "Expert",
    "question": "Translate into English: \"সে এমনভাবে কথা বলছিল যেন সে সবকিছু জানত।\"",
    "acceptedAnswers": [
      "He was speaking as if he knew everything.",
      "He talked as though he knew everything."
    ],
    "keywordGroups": [
      [
        "as if",
        "as though"
      ],
      [
        "knew",
        "had known"
      ],
      [
        "everything",
        "all"
      ]
    ],
    "minWords": 6,
    "hint": "After past tense + \"as if / as though\", use past simple or past perfect.",
    "explanation": "\"He was speaking as if he knew everything.\" (or \"had known everything\")."
  },
  {
    "id": "e-b2e-10",
    "category": "Bengali to English",
    "difficulty": "Very Hard",
    "question": "Translate into English: \"প্রকৃত জ্ঞান কেবল পরীক্ষায় ভালো নম্বর পাওয়ার মধ্যে সীমাবদ্ধ নয়।\"",
    "acceptedAnswers": [
      "True knowledge is not confined only to getting good marks in exams.",
      "Real knowledge is not limited to scoring high marks in examinations."
    ],
    "keywordGroups": [
      [
        "knowledge"
      ],
      [
        "confined",
        "limited",
        "restricted"
      ],
      [
        "marks",
        "grades",
        "scores"
      ],
      [
        "exam",
        "exams",
        "examination",
        "examinations"
      ]
    ],
    "minWords": 8,
    "hint": "Use \"confined to\" or \"limited to\" followed by a gerund (getting/scoring).",
    "explanation": "\"True knowledge is not confined to getting good marks in examinations.\""
  },
  {
    "id": "e-e2b-1",
    "category": "English to Bengali",
    "difficulty": "Advanced",
    "question": "Translate into Bengali: \"Discipline is the bridge between goals and accomplishment.\"",
    "acceptedAnswers": [
      "শৃঙ্খলা হলো লক্ষ্য এবং সাফল্যের মধ্যকার সেতু।",
      "শৃঙ্খলা লক্ষ্য ও অর্জনের মধ্যে সেতুবন্ধন তৈরি করে।"
    ],
    "keywordGroups": [
      [
        "শৃঙ্খলা",
        "নিয়মানুবর্তিতা"
      ],
      [
        "লক্ষ্য",
        "উদ্দেশ্য"
      ],
      [
        "সাফল্য",
        "অর্জন",
        "সফলতা"
      ],
      [
        "সেতু",
        "সেতুবন্ধন"
      ]
    ],
    "minWords": 5,
    "hint": "\"Bridge\" = সেতু/সেতুবন্ধন, \"accomplishment\" = অর্জন/সাফল্য।",
    "explanation": "সঠিক অনুবাদ: \"শৃঙ্খলা হলো লক্ষ্য ও অর্জনের মধ্যকার সেতু।\""
  },
  {
    "id": "e-e2b-2",
    "category": "English to Bengali",
    "difficulty": "Advanced",
    "question": "Translate into Bengali: \"Failure is simply the opportunity to begin again, this time more intelligently.\"",
    "acceptedAnswers": [
      "ব্যর্থতা হলো আরও বুদ্ধিমত্তার সাথে নতুন করে শুরু করার একটি সুযোগ।"
    ],
    "keywordGroups": [
      [
        "ব্যর্থতা"
      ],
      [
        "সুযোগ"
      ],
      [
        "শুরু",
        "আরম্ভ"
      ],
      [
        "বুদ্ধিমত্তা",
        "বুদ্ধি",
        "বিচক্ষণতা"
      ]
    ],
    "minWords": 6,
    "hint": "\"Intelligently\" = বুদ্ধিমত্তার সাথে / বিচক্ষণতার সাথে।",
    "explanation": "ব্যর্থতা হলো আরও বুদ্ধিমত্তার সাথে পুনরায় শুরু করার সুযোগ।"
  },
  {
    "id": "e-e2b-3",
    "category": "English to Bengali",
    "difficulty": "Very Hard",
    "question": "Translate into Bengali: \"Procrastination is the thief of time and the quiet enemy of potential.\"",
    "acceptedAnswers": [
      "দীর্ঘসূত্রতা সময়ের চোর এবং সম্ভাবনার নীরব শত্রু।"
    ],
    "keywordGroups": [
      [
        "দীর্ঘসূত্রতা",
        "গড়িমসি",
        "বিলম্ব"
      ],
      [
        "সময়",
        "সময়ের"
      ],
      [
        "শত্রু"
      ],
      [
        "সম্ভাবনা",
        "সম্ভাবনার"
      ]
    ],
    "minWords": 5,
    "hint": "\"Procrastination\" = দীর্ঘসূত্রতা / গড়িমসি, \"potential\" = সম্ভাবনা।",
    "explanation": "দীর্ঘসূত্রতা সময়ের চোর এবং সুপ্ত সম্ভাবনার নীরব শত্রু।"
  },
  {
    "id": "e-e2b-4",
    "category": "English to Bengali",
    "difficulty": "Very Hard",
    "question": "Translate into Bengali: \"True education illuminates the mind and refines human character.\"",
    "acceptedAnswers": [
      "প্রকৃত শিক্ষা মনকে আলোকিত করে এবং মানুষের চরিত্রকে পরিশীলিত করে।"
    ],
    "keywordGroups": [
      [
        "শিক্ষা"
      ],
      [
        "মন",
        "মনকে",
        "হৃদয়"
      ],
      [
        "আলোকিত"
      ],
      [
        "চরিত্র",
        "চরিত্রকে"
      ]
    ],
    "minWords": 6,
    "hint": "\"Illuminates\" = আলোকিত করে, \"refines\" = পরিশীলিত/মার্জিত করে।",
    "explanation": "প্রকৃত শিক্ষা মনকে আলোকিত করে এবং মানুষের চরিত্রকে পরিশীলিত করে।"
  },
  {
    "id": "e-e2b-5",
    "category": "English to Bengali",
    "difficulty": "Expert",
    "question": "Translate into Bengali: \"He who conquers himself is mightier than he who conquers a fortress.\"",
    "acceptedAnswers": [
      "যে নিজেকে জয় করে, সে দুর্গ জয়কারীর চেয়েও শক্তিশালী।"
    ],
    "keywordGroups": [
      [
        "নিজেকে"
      ],
      [
        "জয়"
      ],
      [
        "দুর্গ",
        "কেল্লা"
      ],
      [
        "শক্তিশালী",
        "বড়",
        "শ্রেষ্ঠ",
        "মহান"
      ]
    ],
    "minWords": 5,
    "hint": "\"Fortress\" = দুর্গ।",
    "explanation": "যে নিজেকে জয় করে, সে একটি দুর্গ জয়কারীর চেয়েও অধিক শক্তিশালী।"
  },
  {
    "id": "e-e2b-6",
    "category": "English to Bengali",
    "difficulty": "Very Hard",
    "question": "Translate into Bengali: \"Consistent effort gradually turns complex subjects into familiar territory.\"",
    "acceptedAnswers": [
      "নিরবচ্ছিন্ন প্রচেষ্টা ধীরে ধীরে জটিল বিষয়গুলোকে সহজ ও পরিচিত করে তোলে।"
    ],
    "keywordGroups": [
      [
        "প্রচেষ্টা",
        "চেষ্টা",
        "পরিশ্রম"
      ],
      [
        "জটিল",
        "কঠিন"
      ],
      [
        "পরিচিত",
        "সহজ"
      ]
    ],
    "minWords": 5,
    "hint": "\"Consistent effort\" = ধারাবাহিক/নিরবচ্ছিন্ন প্রচেষ্টা।",
    "explanation": "ধারাবাহিক প্রচেষ্টা ধীরে ধীরে জটিল বিষয়কে পরিচিত ক্ষেত্রে পরিণত করে।"
  },
  {
    "id": "e-e2b-7",
    "category": "English to Bengali",
    "difficulty": "Expert",
    "question": "Translate into Bengali: \"Ambition without execution remains merely an eloquent daydream.\"",
    "acceptedAnswers": [
      "বাস্তবায়ন ছাড়া উচ্চাকাঙ্ক্ষা কেবল একটি সুন্দর দিবাস্বপ্ন হয়েই থাকে।"
    ],
    "keywordGroups": [
      [
        "উচ্চাকাঙ্ক্ষা",
        "আকাঙ্ক্ষা",
        "স্বপ্ন"
      ],
      [
        "বাস্তবায়ন",
        "কাজ",
        "প্রয়োগ"
      ],
      [
        "দিবাস্বপ্ন",
        "কল্পনা"
      ]
    ],
    "minWords": 5,
    "hint": "\"Execution\" = বাস্তবায়ন/কাজে পরিণত করা, \"daydream\" = দিবাস্বপ্ন।",
    "explanation": "বাস্তবায়ন ছাড়া উচ্চাকাঙ্ক্ষা কেবল একটি অলংকৃত দিবাস্বপ্ন হয়েই থাকে।"
  },
  {
    "id": "e-e2b-8",
    "category": "English to Bengali",
    "difficulty": "Advanced",
    "question": "Translate into Bengali: \"Knowledge is power, but character is what guides its use.\"",
    "acceptedAnswers": [
      "জ্ঞানই শক্তি, তবে চরিত্রই এর ব্যবহারকে সঠিক পথে পরিচালিত করে।"
    ],
    "keywordGroups": [
      [
        "জ্ঞান"
      ],
      [
        "শক্তি"
      ],
      [
        "চরিত্র"
      ],
      [
        "ব্যবহার",
        "পরিচালিত",
        "নির্দেশ"
      ]
    ],
    "minWords": 6,
    "hint": "\"Guides its use\" = এর ব্যবহারকে পরিচালিত করে।",
    "explanation": "জ্ঞানই শক্তি, কিন্তু চরিত্রই তার ব্যবহারকে পরিচালিত করে।"
  },
  {
    "id": "e-e2b-9",
    "category": "English to Bengali",
    "difficulty": "Expert",
    "question": "Translate into Bengali: \"Calmness in crisis is the unmistakable hallmark of a mature intellect.\"",
    "acceptedAnswers": [
      "সংকটের মুহূর্তে শান্ত থাকা একটি পরিণত বুদ্ধিমত্তার স্পষ্ট পরিচয়।"
    ],
    "keywordGroups": [
      [
        "সংকট",
        "বিপদ",
        "দুর্যোগ"
      ],
      [
        "শান্ত",
        "ধীরস্থির"
      ],
      [
        "বুদ্ধিমত্তা",
        "বুদ্ধি",
        "মেধা",
        "প্রজ্ঞা"
      ]
    ],
    "minWords": 5,
    "hint": "\"Hallmark\" = স্পষ্ট পরিচয়/বৈশিষ্ট্য, \"mature intellect\" = পরিণত বুদ্ধিমত্তা।",
    "explanation": "সংকটকালে শান্ত থাকা একটি পরিণত মেধা বা প্রজ্ঞার অব্যর্থ পরিচয়।"
  },
  {
    "id": "e-e2b-10",
    "category": "English to Bengali",
    "difficulty": "Advanced",
    "question": "Translate into Bengali: \"Every hour invested in deep reading strengthens your future.\"",
    "acceptedAnswers": [
      "গভীর অধ্যয়নে ব্যয় করা প্রতিটি ঘণ্টা তোমার ভবিষ্যৎকে শক্তিশালী করে।"
    ],
    "keywordGroups": [
      [
        "ঘণ্টা"
      ],
      [
        "পড়া",
        "অধ্যয়ন",
        "পাঠ"
      ],
      [
        "ভবিষ্যৎ",
        "ভবিষ্যত"
      ],
      [
        "শক্তিশালী",
        "মজবুত",
        "দৃঢ়"
      ]
    ],
    "minWords": 5,
    "hint": "\"Invested in deep reading\" = গভীর অধ্যয়নে বিনিয়োগকৃত/ব্যয়কৃত।",
    "explanation": "গভীর পাঠে ব্যয় করা প্রতিটি ঘণ্টা তোমার ভবিষ্যৎকে দৃঢ় করে।"
  },
  {
    "id": "e-gram-1",
    "category": "Advanced Grammar",
    "difficulty": "Advanced",
    "question": "Fill in the blank with the exact word: \"Scarcely had the teacher entered the room ___ the students stood up.\"",
    "acceptedAnswers": [
      "when",
      "before"
    ],
    "hint": "What correlative conjunction pairs with \"Scarcely ...\"?",
    "explanation": "\"Scarcely / Hardly ... when\" (or \"before\"); \"No sooner ... than\"."
  },
  {
    "id": "e-gram-2",
    "category": "Advanced Grammar",
    "difficulty": "Very Hard",
    "question": "Fill in the blank: \"Neither the captain nor the players ___ responsible for the delay.\" (was / were)",
    "acceptedAnswers": [
      "were"
    ],
    "hint": "With \"neither ... nor\", the verb agrees with the nearer subject (\"players\").",
    "explanation": "Rule of proximity: \"players\" is plural, so \"were\" is required."
  },
  {
    "id": "e-gram-3",
    "category": "Advanced Grammar",
    "difficulty": "Very Hard",
    "question": "Complete using inversion: \"Not only ___ the exam, but she also won a scholarship.\" (did she pass / she passed)",
    "acceptedAnswers": [
      "did she pass"
    ],
    "hint": "Negative adverbials at the beginning of a sentence trigger auxiliary-subject inversion.",
    "explanation": "\"Not only did she pass the exam...\" uses subject-auxiliary inversion."
  },
  {
    "id": "e-gram-4",
    "category": "Advanced Grammar",
    "difficulty": "Expert",
    "question": "Fill in the blank (Subjunctive): \"The committee insisted that the applicant ___ present in person.\" (be / is)",
    "acceptedAnswers": [
      "be"
    ],
    "hint": "Mandative subjunctive after \"insist that\" uses the bare infinitive.",
    "explanation": "After verbs of demand/recommendation (\"insisted that\"), use the base form \"be\"."
  },
  {
    "id": "e-gram-5",
    "category": "Advanced Grammar",
    "difficulty": "Very Hard",
    "question": "Fill in the blank: \"It is high time we ___ our wasteful habits.\" (abandon / abandoned)",
    "acceptedAnswers": [
      "abandoned"
    ],
    "hint": "\"It is high time + subject\" takes the past subjunctive form.",
    "explanation": "After \"It is high time + subject\", use the simple past form (\"abandoned\")."
  },
  {
    "id": "e-gram-6",
    "category": "Advanced Grammar",
    "difficulty": "Expert",
    "question": "Choose the grammatically correct pronoun: \"Between you and ___, this formula is flawed.\" (I / me)",
    "acceptedAnswers": [
      "me"
    ],
    "hint": "Prepositions (\"between\") always take object pronouns.",
    "explanation": "\"Between\" is a preposition, so the object form \"me\" is required."
  },
  {
    "id": "e-gram-7",
    "category": "Advanced Grammar",
    "difficulty": "Advanced",
    "question": "Fill in the blank: \"The number of applicants this year ___ remarkably high.\" (is / are)",
    "acceptedAnswers": [
      "is"
    ],
    "hint": "\"The number of...\" takes a singular verb; \"A number of...\" takes plural.",
    "explanation": "\"The number of\" refers to a single numerical figure, so it takes \"is\"."
  },
  {
    "id": "e-gram-8",
    "category": "Advanced Grammar",
    "difficulty": "Expert",
    "question": "Fill in the blank: \"Had I known about the deadline earlier, I ___ the report on time.\" (would have submitted / would submit)",
    "acceptedAnswers": [
      "would have submitted"
    ],
    "hint": "Third Conditional inverted form (\"Had I known...\" = \"If I had known...\").",
    "explanation": "Third Conditional requires \"would have + past participle\"."
  },
  {
    "id": "e-voice-1",
    "category": "Voice Change",
    "difficulty": "Advanced",
    "question": "Change into Passive Voice: \"Who broke the glass?\"",
    "acceptedAnswers": [
      "By whom was the glass broken?",
      "By whom was the glass broken"
    ],
    "hint": "\"Who\" becomes \"By whom\" in passive questions.",
    "explanation": "Passive: \"By whom was the glass broken?\""
  },
  {
    "id": "e-voice-2",
    "category": "Voice Change",
    "difficulty": "Advanced",
    "question": "Change into Passive Voice: \"Open the door at once.\"",
    "acceptedAnswers": [
      "Let the door be opened at once.",
      "Let the door be opened at once"
    ],
    "hint": "Imperative passive starts with \"Let + object + be + V3\".",
    "explanation": "\"Let the door be opened at once.\""
  },
  {
    "id": "e-voice-3",
    "category": "Voice Change",
    "difficulty": "Very Hard",
    "question": "Change into Passive Voice: \"Panic seized the entire crowd.\"",
    "acceptedAnswers": [
      "The entire crowd was seized with panic.",
      "The entire crowd was seized with panic"
    ],
    "hint": "The verb \"seize\" takes \"with\" instead of \"by\" in passive voice.",
    "explanation": "\"Seize\" uses the preposition \"with\": \"The entire crowd was seized with panic.\""
  },
  {
    "id": "e-voice-4",
    "category": "Voice Change",
    "difficulty": "Very Hard",
    "question": "Change into Passive Voice: \"Honey tastes sweet.\"",
    "acceptedAnswers": [
      "Honey is sweet when it is tasted.",
      "Honey is sweet when tasted."
    ],
    "hint": "Quasi-passive verb pattern: Subject + be + adjective + when (it is) + V3.",
    "explanation": "Quasi-passive: \"Honey is sweet when it is tasted.\""
  },
  {
    "id": "e-voice-5",
    "category": "Voice Change",
    "difficulty": "Expert",
    "question": "Change into Passive Voice: \"One should keep one's promises.\"",
    "acceptedAnswers": [
      "Promises should be kept.",
      "Promises should be kept"
    ],
    "hint": "Indefinite subject \"one\" is omitted in the passive form.",
    "explanation": "Indefinite agent is dropped: \"Promises should be kept.\""
  },
  {
    "id": "e-voice-6",
    "category": "Voice Change",
    "difficulty": "Very Hard",
    "question": "Change into Active Voice: \"My watch has been stolen.\"",
    "acceptedAnswers": [
      "Someone has stolen my watch.",
      "Somebody has stolen my watch."
    ],
    "hint": "Supply an appropriate indefinite subject such as \"Someone\".",
    "explanation": "Passive without \"by...\" requires an indefinite subject: \"Someone has stolen my watch.\""
  },
  {
    "id": "e-voice-7",
    "category": "Voice Change",
    "difficulty": "Expert",
    "question": "Change into Passive Voice: \"They made him confess the truth.\"",
    "acceptedAnswers": [
      "He was made to confess the truth.",
      "He was made to confess the truth by them."
    ],
    "hint": "Bare infinitive after \"make\" becomes a full to-infinitive in passive voice.",
    "explanation": "Causative \"make\" takes \"to\" in passive: \"He was made to confess the truth.\""
  },
  {
    "id": "e-voice-8",
    "category": "Voice Change",
    "difficulty": "Advanced",
    "question": "Change into Passive Voice: \"His behavior shocked me.\"",
    "acceptedAnswers": [
      "I was shocked at his behavior.",
      "I was shocked by his behavior."
    ],
    "hint": "\"Shocked\" normally takes the preposition \"at\".",
    "explanation": "\"I was shocked at his behavior.\""
  },
  {
    "id": "e-nar-1",
    "category": "Narration",
    "difficulty": "Advanced",
    "question": "Convert to Indirect Speech: He said to me, \"Do you know where the library is?\"",
    "acceptedAnswers": [
      "He asked me if I knew where the library was.",
      "He asked me whether I knew where the library was."
    ],
    "hint": "Yes/no question uses \"asked + if/whether\" and shifts tense to past.",
    "explanation": "Indirect: \"He asked me if I knew where the library was.\""
  },
  {
    "id": "e-nar-2",
    "category": "Narration",
    "difficulty": "Advanced",
    "question": "Convert to Indirect Speech: The teacher said, \"The earth revolves around the sun.\"",
    "acceptedAnswers": [
      "The teacher said that the earth revolves around the sun."
    ],
    "hint": "Universal truths do not undergo backshift of tense.",
    "explanation": "Universal truth retains present tense: \"The teacher said that the earth revolves around the sun.\""
  },
  {
    "id": "e-nar-3",
    "category": "Narration",
    "difficulty": "Very Hard",
    "question": "Convert to Indirect Speech: She said, \"Let us go for a walk.\"",
    "acceptedAnswers": [
      "She proposed that they should go for a walk.",
      "She suggested that they should go for a walk.",
      "She proposed going for a walk.",
      "She suggested going for a walk."
    ],
    "hint": "\"Let us\" expresses a proposal or suggestion.",
    "explanation": "\"She proposed/suggested that they should go for a walk.\""
  },
  {
    "id": "e-nar-4",
    "category": "Narration",
    "difficulty": "Very Hard",
    "question": "Convert to Indirect Speech: He said, \"Alas! I am undone.\"",
    "acceptedAnswers": [
      "He exclaimed with sorrow that he was undone.",
      "He exclaimed in grief that he was undone."
    ],
    "hint": "\"Alas!\" shifts to \"exclaimed with sorrow/grief\".",
    "explanation": "\"He exclaimed with sorrow that he was undone.\""
  },
  {
    "id": "e-nar-5",
    "category": "Narration",
    "difficulty": "Expert",
    "question": "Convert to Indirect Speech: Mother said to me, \"May you succeed in life.\"",
    "acceptedAnswers": [
      "Mother prayed that I might succeed in life.",
      "Mother wished that I might succeed in life."
    ],
    "hint": "Optative sentence with \"May\" uses \"prayed/wished that ... might\".",
    "explanation": "\"Mother prayed that I might succeed in life.\""
  },
  {
    "id": "e-nar-6",
    "category": "Narration",
    "difficulty": "Very Hard",
    "question": "Convert to Indirect Speech: The officer said to the soldiers, \"March forward.\"",
    "acceptedAnswers": [
      "The officer ordered the soldiers to march forward.",
      "The officer commanded the soldiers to march forward."
    ],
    "hint": "Imperative command uses \"ordered/commanded + object + to + verb\".",
    "explanation": "\"The officer ordered the soldiers to march forward.\""
  },
  {
    "id": "e-nar-7",
    "category": "Narration",
    "difficulty": "Expert",
    "question": "Convert to Indirect Speech: \"Don't waste your time,\" the mentor advised him.",
    "acceptedAnswers": [
      "The mentor advised him not to waste his time.",
      "The mentor forbade him to waste his time."
    ],
    "hint": "Negative imperative becomes \"advised + object + not to + verb\".",
    "explanation": "\"The mentor advised him not to waste his time.\""
  },
  {
    "id": "e-nar-8",
    "category": "Narration",
    "difficulty": "Expert",
    "question": "Convert to Indirect Speech: He said to his friend, \"Good morning! How are you?\"",
    "acceptedAnswers": [
      "He wished his friend good morning and asked how he was.",
      "He bade his friend good morning and asked how he was."
    ],
    "hint": "Greetings use \"wished/bade\" followed by \"and asked...\".",
    "explanation": "\"He wished his friend good morning and asked how he was.\""
  },
  {
    "id": "e-trans-1",
    "category": "Transformation",
    "difficulty": "Advanced",
    "question": "Transform into Negative (without changing meaning): \"Only a disciplined student can achieve this.\"",
    "acceptedAnswers": [
      "None but a disciplined student can achieve this."
    ],
    "hint": "Replace \"Only\" referring to a person with \"None but\".",
    "explanation": "\"Only\" (for persons) becomes \"None but\" in affirmative-to-negative transformation."
  },
  {
    "id": "e-trans-2",
    "category": "Transformation",
    "difficulty": "Advanced",
    "question": "Transform into Complex: \"In spite of his poverty, he is honest.\"",
    "acceptedAnswers": [
      "Though he is poor, he is honest.",
      "Although he is poor, he is honest."
    ],
    "hint": "Replace \"In spite of\" with \"Though/Although + subject + verb\".",
    "explanation": "\"Though he is poor, he is honest.\""
  },
  {
    "id": "e-trans-3",
    "category": "Transformation",
    "difficulty": "Very Hard",
    "question": "Transform into Simple: \"He worked hard so that he could pass the exam.\"",
    "acceptedAnswers": [
      "He worked hard to pass the exam.",
      "He worked hard in order to pass the exam."
    ],
    "hint": "Replace \"so that + subject + could + verb\" with an infinitive phrase.",
    "explanation": "\"He worked hard to pass the exam.\""
  },
  {
    "id": "e-trans-4",
    "category": "Transformation",
    "difficulty": "Very Hard",
    "question": "Transform into Compound: \"If you do not study regularly, you will fall behind.\"",
    "acceptedAnswers": [
      "Study regularly or you will fall behind.",
      "Study regularly, or you will fall behind."
    ],
    "hint": "Use imperative + \"or\" + result clause.",
    "explanation": "\"Study regularly, or you will fall behind.\""
  },
  {
    "id": "e-trans-5",
    "category": "Transformation",
    "difficulty": "Expert",
    "question": "Transform into Positive Degree: \"Dhaka is the largest city in Bangladesh.\"",
    "acceptedAnswers": [
      "No other city in Bangladesh is as large as Dhaka."
    ],
    "hint": "Superlative with \"the + est\" converts to \"No other ... is as + positive + as ...\".",
    "explanation": "\"No other city in Bangladesh is as large as Dhaka.\""
  },
  {
    "id": "e-trans-6",
    "category": "Transformation",
    "difficulty": "Very Hard",
    "question": "Transform into Assertive: \"Had I the wings of a bird!\"",
    "acceptedAnswers": [
      "I wish I had the wings of a bird."
    ],
    "hint": "Exclamatory wish starting with \"Had I...\" converts to \"I wish I had...\".",
    "explanation": "\"I wish I had the wings of a bird.\""
  },
  {
    "id": "e-trans-7",
    "category": "Transformation",
    "difficulty": "Expert",
    "question": "Transform into Complex using \"too ... to\" -> \"so ... that\": \"He is too weak to walk.\"",
    "acceptedAnswers": [
      "He is so weak that he cannot walk."
    ],
    "hint": "Use \"so + adjective + that + subject + cannot/could not + verb\".",
    "explanation": "\"He is so weak that he cannot walk.\""
  },
  {
    "id": "e-trans-8",
    "category": "Transformation",
    "difficulty": "Advanced",
    "question": "Transform into Interrogative (preserving meaning): \"Everybody wishes to be happy.\"",
    "acceptedAnswers": [
      "Who does not wish to be happy?"
    ],
    "hint": "\"Everybody + verb\" becomes \"Who does not + base verb?\".",
    "explanation": "\"Who does not wish to be happy?\""
  },
  {
    "id": "e-comp-1",
    "category": "Completing Sentences",
    "difficulty": "Advanced",
    "question": "Complete the sentence meaningfully: \"Walk fast lest ___.\"",
    "acceptedAnswers": [
      "you should miss the train",
      "you might miss the train",
      "you miss the bus",
      "you should be late"
    ],
    "keywordGroups": [
      [
        "you"
      ],
      [
        "should",
        "might",
        "miss",
        "late",
        "fail",
        "lose"
      ]
    ],
    "minWords": 3,
    "hint": "\"Lest\" is followed by \"subject + should/might + base verb\" (never \"not\").",
    "explanation": "After \"lest\", use \"should/might + base verb\" without negation (e.g. \"you should miss the train\")."
  },
  {
    "id": "e-comp-2",
    "category": "Completing Sentences",
    "difficulty": "Very Hard",
    "question": "Complete the sentence: \"No sooner had we reached the station than ___.\"",
    "acceptedAnswers": [
      "the train left",
      "the train departed",
      "it started raining"
    ],
    "keywordGroups": [
      [
        "train",
        "bus",
        "it",
        "bell",
        "rain",
        "program",
        "exam"
      ],
      [
        "left",
        "departed",
        "started",
        "arrived",
        "began",
        "rang"
      ]
    ],
    "minWords": 3,
    "hint": "Use a simple past tense clause after \"than\".",
    "explanation": "\"No sooner had ... than + past simple clause\" (e.g., \"the train left\")."
  },
  {
    "id": "e-comp-3",
    "category": "Completing Sentences",
    "difficulty": "Very Hard",
    "question": "Complete the sentence: \"Had I possessed enough resources, ___.\"",
    "acceptedAnswers": [
      "I would have established a library",
      "I would have helped the poor"
    ],
    "keywordGroups": [
      [
        "would have",
        "could have",
        "might have"
      ]
    ],
    "minWords": 4,
    "hint": "Third conditional requires \"I would have + past participle...\".",
    "explanation": "Requires a past conditional main clause: \"I would have + V3...\"."
  },
  {
    "id": "e-comp-4",
    "category": "Completing Sentences",
    "difficulty": "Advanced",
    "question": "Complete the proverb: \"United we stand, ___.\"",
    "acceptedAnswers": [
      "divided we fall"
    ],
    "hint": "Classic antithesis of \"United we stand\".",
    "explanation": "\"United we stand, divided we fall.\""
  },
  {
    "id": "e-comp-5",
    "category": "Completing Sentences",
    "difficulty": "Expert",
    "question": "Complete the sentence: \"He talks as though ___.\"",
    "acceptedAnswers": [
      "he knew everything",
      "he were a scholar",
      "he had seen everything"
    ],
    "keywordGroups": [
      [
        "he",
        "she"
      ],
      [
        "knew",
        "were",
        "had",
        "owned"
      ]
    ],
    "minWords": 3,
    "hint": "Present tense + \"as though\" takes past simple (\"knew\" / \"were\").",
    "explanation": "After present tense + \"as though\", use past unreal form (e.g., \"he knew everything\" or \"he were a king\")."
  },
  {
    "id": "e-comp-6",
    "category": "Completing Sentences",
    "difficulty": "Very Hard",
    "question": "Complete the sentence: \"Five years have passed since ___.\"",
    "acceptedAnswers": [
      "we last met",
      "I saw him",
      "he left the country"
    ],
    "keywordGroups": [
      [
        "met",
        "saw",
        "left",
        "visited",
        "came",
        "graduated",
        "moved"
      ]
    ],
    "minWords": 3,
    "hint": "Present perfect + \"since\" is followed by a simple past clause.",
    "explanation": "Structure: \"Present Perfect + since + Simple Past\" (e.g., \"we last met\")."
  },
  {
    "id": "e-comp-7",
    "category": "Completing Sentences",
    "difficulty": "Expert",
    "question": "Complete the sentence: \"Would you mind ___?\"",
    "acceptedAnswers": [
      "opening the window",
      "closing the door",
      "helping me with this problem"
    ],
    "keywordGroups": [
      [
        "opening",
        "closing",
        "helping",
        "lending",
        "giving",
        "waiting",
        "turning",
        "explaining",
        "passing"
      ]
    ],
    "minWords": 2,
    "hint": "\"Would you mind\" is always followed by a gerund (V-ing).",
    "explanation": "\"Would you mind + gerund (V-ing)\" e.g., \"opening the window\"."
  },
  {
    "id": "e-comp-8",
    "category": "Completing Sentences",
    "difficulty": "Advanced",
    "question": "Complete the sentence: \"Read attentively so that ___.\"",
    "acceptedAnswers": [
      "you can pass the exam",
      "you may score well",
      "you can understand the lesson"
    ],
    "keywordGroups": [
      [
        "you"
      ],
      [
        "can",
        "may",
        "will"
      ]
    ],
    "minWords": 4,
    "hint": "Present imperative + \"so that\" takes \"subject + can/may + base verb\".",
    "explanation": "Purpose clause with present main verb uses \"can/may\": \"you can pass the exam\"."
  },
  {
    "id": "e-prep-1",
    "category": "Prepositions",
    "difficulty": "Advanced",
    "question": "Fill in the blank with the appropriate preposition: \"He is devoid ___ common sense.\"",
    "acceptedAnswers": [
      "of"
    ],
    "hint": "Think of the fixed collocation \"devoid ___\".",
    "explanation": "\"Devoid\" always takes the preposition \"of\"."
  },
  {
    "id": "e-prep-2",
    "category": "Prepositions",
    "difficulty": "Advanced",
    "question": "Fill in the blank: \"She has a strong antipathy ___ dishonesty.\"",
    "acceptedAnswers": [
      "to",
      "towards",
      "against"
    ],
    "hint": "Dislike/aversion uses \"to\" or \"towards\".",
    "explanation": "\"Antipathy to/towards/against\" means a deep-seated feeling of dislike."
  },
  {
    "id": "e-prep-3",
    "category": "Prepositions",
    "difficulty": "Very Hard",
    "question": "Fill in the blank: \"One must abide ___ the rules of the institution.\"",
    "acceptedAnswers": [
      "by"
    ],
    "hint": "Obey / adhere to = \"abide ___\".",
    "explanation": "\"Abide by\" means to accept and follow a rule or decision."
  },
  {
    "id": "e-prep-4",
    "category": "Prepositions",
    "difficulty": "Very Hard",
    "question": "Fill in the blank: \"True happiness consists ___ contentment.\"",
    "acceptedAnswers": [
      "in"
    ],
    "hint": "\"Consist of\" = made up of; \"consist ___\" = lies in.",
    "explanation": "\"Consist in\" means to have something as its essential feature."
  },
  {
    "id": "e-prep-5",
    "category": "Prepositions",
    "difficulty": "Expert",
    "question": "Fill in the blank: \"The witness was acquitted ___ all charges.\"",
    "acceptedAnswers": [
      "of"
    ],
    "hint": "Declared not guilty of = \"acquitted ___\".",
    "explanation": "\"Acquitted of\" is the standard legal collocation."
  },
  {
    "id": "e-prep-6",
    "category": "Prepositions",
    "difficulty": "Very Hard",
    "question": "Fill in the blank: \"Success depends entirely ___ consistent effort.\"",
    "acceptedAnswers": [
      "on",
      "upon"
    ],
    "hint": "Standard preposition after \"depend\".",
    "explanation": "\"Depend on/upon\" is the required preposition."
  },
  {
    "id": "e-prep-7",
    "category": "Prepositions",
    "difficulty": "Expert",
    "question": "Fill in the blank: \"He is impervious ___ criticism.\"",
    "acceptedAnswers": [
      "to"
    ],
    "hint": "Unaffected by = \"impervious ___\".",
    "explanation": "\"Impervious to\" means unable to be affected by."
  },
  {
    "id": "e-prep-8",
    "category": "Prepositions",
    "difficulty": "Advanced",
    "question": "Fill in the blank: \"Do not hanker ___ fleeting fame.\"",
    "acceptedAnswers": [
      "after",
      "for"
    ],
    "hint": "Crave greedily = \"hanker ___\".",
    "explanation": "\"Hanker after\" (or \"for\") means to have a strong longing."
  },
  {
    "id": "e-verb-1",
    "category": "Right Form of Verbs",
    "difficulty": "Advanced",
    "question": "Write the right form of the verb in brackets: \"I look forward to (hear) from you soon.\"",
    "acceptedAnswers": [
      "hearing"
    ],
    "hint": "\"Look forward to\" ends with the preposition \"to\", so it takes a gerund.",
    "explanation": "Phrases ending in prepositional \"to\" (\"look forward to\", \"used to\", \"with a view to\") take V-ing."
  },
  {
    "id": "e-verb-2",
    "category": "Right Form of Verbs",
    "difficulty": "Advanced",
    "question": "Write the right form of the verb: \"Slow and steady (win) the race.\"",
    "acceptedAnswers": [
      "wins"
    ],
    "hint": "When two nouns express a single unified idea, the verb is singular.",
    "explanation": "\"Slow and steady\" represents one combined quality, taking singular \"wins\"."
  },
  {
    "id": "e-verb-3",
    "category": "Right Form of Verbs",
    "difficulty": "Very Hard",
    "question": "Write the right form of the verb: \"The patient (die) before the doctor arrived.\"",
    "acceptedAnswers": [
      "had died"
    ],
    "hint": "Earlier of two past actions uses Past Perfect.",
    "explanation": "\"Had died\" occurred prior to \"arrived\"."
  },
  {
    "id": "e-verb-4",
    "category": "Right Form of Verbs",
    "difficulty": "Very Hard",
    "question": "Write the right form of the verb: \"It is no use (cry) over spilt milk.\"",
    "acceptedAnswers": [
      "crying"
    ],
    "hint": "\"It is no use\" / \"It is no good\" takes a gerund.",
    "explanation": "\"It is no use crying...\" uses V-ing."
  },
  {
    "id": "e-verb-5",
    "category": "Right Form of Verbs",
    "difficulty": "Expert",
    "question": "Write the right form of the verb: \"Having (finish) the assignment, she went to sleep.\"",
    "acceptedAnswers": [
      "finished"
    ],
    "hint": "Perfect participle structure: \"Having + V3\".",
    "explanation": "\"Having finished\" shows an action completed before the next one."
  },
  {
    "id": "e-verb-6",
    "category": "Right Form of Verbs",
    "difficulty": "Very Hard",
    "question": "Write the right form of the verb: \"He could not help (laugh) at the remark.\"",
    "acceptedAnswers": [
      "laughing"
    ],
    "hint": "\"Cannot/could not help\" takes a gerund.",
    "explanation": "\"Could not help laughing\" is the idiomatic form."
  },
  {
    "id": "e-verb-7",
    "category": "Right Form of Verbs",
    "difficulty": "Expert",
    "question": "Write the right form of the verb: \"I had my laptop (repair) yesterday.\"",
    "acceptedAnswers": [
      "repaired"
    ],
    "hint": "Causative \"have + object + V3\" when the object receives the action.",
    "explanation": "Passive causative uses past participle: \"repaired\"."
  },
  {
    "id": "e-verb-8",
    "category": "Right Form of Verbs",
    "difficulty": "Advanced",
    "question": "Write the right form of the verb: \"Ten miles (be) a long distance to walk.\"",
    "acceptedAnswers": [
      "is"
    ],
    "hint": "Plural quantities of distance, time, or money treated as a unit take a singular verb.",
    "explanation": "Ten miles as a single distance takes \"is\"."
  },
  {
    "id": "e-err-1",
    "category": "Error Correction",
    "difficulty": "Advanced",
    "question": "Correct the sentence: \"He is senior than me by two years.\"",
    "acceptedAnswers": [
      "He is senior to me by two years.",
      "to"
    ],
    "hint": "Latin comparatives (senior, junior, superior, inferior) do not use \"than\".",
    "explanation": "Use \"to\" instead of \"than\": \"He is senior to me by two years.\""
  },
  {
    "id": "e-err-2",
    "category": "Error Correction",
    "difficulty": "Advanced",
    "question": "Correct the sentence: \"She prefers tea than coffee.\"",
    "acceptedAnswers": [
      "She prefers tea to coffee.",
      "to"
    ],
    "hint": "\"Prefer\" takes \"to\" when comparing two nouns.",
    "explanation": "\"She prefers tea to coffee.\""
  },
  {
    "id": "e-err-3",
    "category": "Error Correction",
    "difficulty": "Very Hard",
    "question": "Correct the sentence: \"One of my friend live in Dhaka.\"",
    "acceptedAnswers": [
      "One of my friends lives in Dhaka."
    ],
    "hint": "Check both noun number after \"one of\" and verb agreement with \"One\".",
    "explanation": "\"One of + plural noun + singular verb\": \"One of my friends lives in Dhaka.\""
  },
  {
    "id": "e-err-4",
    "category": "Error Correction",
    "difficulty": "Very Hard",
    "question": "Correct the sentence: \"We discussed about the problem thoroughly.\"",
    "acceptedAnswers": [
      "We discussed the problem thoroughly."
    ],
    "hint": "\"Discuss\" is transitive and does not take \"about\".",
    "explanation": "Drop the redundant \"about\": \"We discussed the problem thoroughly.\""
  },
  {
    "id": "e-err-5",
    "category": "Error Correction",
    "difficulty": "Expert",
    "question": "Correct the sentence: \"Scarcely he had left when the storm began.\"",
    "acceptedAnswers": [
      "Scarcely had he left when the storm began."
    ],
    "hint": "Negative adverbial at the start requires inversion.",
    "explanation": "Invert auxiliary and subject: \"Scarcely had he left when the storm began.\""
  },
  {
    "id": "e-err-6",
    "category": "Error Correction",
    "difficulty": "Very Hard",
    "question": "Correct the sentence: \"He gave me a useful advice.\"",
    "acceptedAnswers": [
      "He gave me useful advice.",
      "He gave me a piece of useful advice."
    ],
    "hint": "\"Advice\" is an uncountable noun.",
    "explanation": "Uncountable nouns cannot take \"a\": \"He gave me useful advice\" or \"a piece of useful advice\"."
  },
  {
    "id": "e-err-7",
    "category": "Error Correction",
    "difficulty": "Expert",
    "question": "Correct the sentence: \"Each of the boys have submitted their notebook.\" (Use formal singular agreement)",
    "acceptedAnswers": [
      "Each of the boys has submitted his notebook."
    ],
    "hint": "\"Each\" is grammatically singular.",
    "explanation": "Formal agreement: \"Each of the boys has submitted his notebook.\""
  },
  {
    "id": "e-err-8",
    "category": "Error Correction",
    "difficulty": "Advanced",
    "question": "Correct the sentence: \"I am knowing the answer.\"",
    "acceptedAnswers": [
      "I know the answer."
    ],
    "hint": "\"Know\" is a stative verb not normally used in continuous tenses.",
    "explanation": "Stative verb: \"I know the answer.\""
  },
  {
    "id": "e-voc-1",
    "category": "Vocabulary",
    "difficulty": "Advanced",
    "question": "Give the single-word noun meaning \"extreme diligence and persistence in achieving something despite difficulties\" (starts with P).",
    "acceptedAnswers": [
      "perseverance",
      "persistence"
    ],
    "hint": "Starts with \"persev...\".",
    "explanation": "\"Perseverance\" means continued effort to do or achieve something despite difficulties."
  },
  {
    "id": "e-voc-2",
    "category": "Vocabulary",
    "difficulty": "Very Hard",
    "question": "Which word means \"present everywhere at the same time\"? (starts with U)",
    "acceptedAnswers": [
      "ubiquitous"
    ],
    "hint": "From Latin ubique (\"everywhere\").",
    "explanation": "\"Ubiquitous\" means seeming to be everywhere at once."
  },
  {
    "id": "e-voc-3",
    "category": "Vocabulary",
    "difficulty": "Very Hard",
    "question": "Give the single word for \"lasting for a very short time\" (starts with E).",
    "acceptedAnswers": [
      "ephemeral"
    ],
    "hint": "Opposite of permanent / enduring; starts with \"eph...\".",
    "explanation": "\"Ephemeral\" means short-lived or transitory."
  },
  {
    "id": "e-voc-4",
    "category": "Vocabulary",
    "difficulty": "Expert",
    "question": "What adjective means \"fluent, persuasive, and expressive in speaking or writing\"? (starts with E)",
    "acceptedAnswers": [
      "eloquent"
    ],
    "hint": "Starts with \"eloq...\".",
    "explanation": "\"Eloquent\" describes forceful, fluent, and persuasive expression."
  },
  {
    "id": "e-voc-5",
    "category": "Vocabulary",
    "difficulty": "Expert",
    "question": "Give the word meaning \"to make a bad situation worse\" (starts with E or A).",
    "acceptedAnswers": [
      "exacerbate",
      "aggravate"
    ],
    "hint": "Starts with \"exac...\" or \"aggr...\".",
    "explanation": "\"Exacerbate\" (or \"aggravate\") means to make a problem or negative feeling worse."
  },
  {
    "id": "e-voc-6",
    "category": "Vocabulary",
    "difficulty": "Advanced",
    "question": "Which noun means \"the ability to recover quickly from difficulties\"? (starts with R)",
    "acceptedAnswers": [
      "resilience"
    ],
    "hint": "Mental toughness = \"resil...\".",
    "explanation": "\"Resilience\" is the capacity to withstand or recover quickly from difficulties."
  },
  {
    "id": "e-voc-7",
    "category": "Vocabulary",
    "difficulty": "Very Hard",
    "question": "Give the adjective meaning \"showing great care, attention, and precision in detail\" (starts with M).",
    "acceptedAnswers": [
      "meticulous"
    ],
    "hint": "Starts with \"metic...\".",
    "explanation": "\"Meticulous\" means showing great attention to detail; very careful and precise."
  },
  {
    "id": "e-voc-8",
    "category": "Vocabulary",
    "difficulty": "Expert",
    "question": "Give the adjective meaning \"impossible to overcome or conquer\" (starts with I).",
    "acceptedAnswers": [
      "insurmountable",
      "invincible"
    ],
    "hint": "Starts with \"insur...\".",
    "explanation": "\"Insurmountable\" means too great to be overcome."
  },
  {
    "id": "e-syn-1",
    "category": "Synonyms & Antonyms",
    "difficulty": "Advanced",
    "question": "Give a strong synonym for \"diligent\" (hardworking and careful).",
    "acceptedAnswers": [
      "industrious",
      "assiduous",
      "persevering",
      "conscientious",
      "hardworking"
    ],
    "hint": "Starts with \"ind...\" or \"assid...\".",
    "explanation": "Synonyms of \"diligent\" include industrious, assiduous, and conscientious."
  },
  {
    "id": "e-syn-2",
    "category": "Synonyms & Antonyms",
    "difficulty": "Advanced",
    "question": "Give an exact antonym of \"benevolent\".",
    "acceptedAnswers": [
      "malevolent",
      "cruel",
      "malicious",
      "unkind"
    ],
    "hint": "Replace the Latin prefix \"bene-\" (good) with \"male-\" (bad).",
    "explanation": "\"Malevolent\" is the direct antonym of \"benevolent\"."
  },
  {
    "id": "e-syn-3",
    "category": "Synonyms & Antonyms",
    "difficulty": "Very Hard",
    "question": "Give an exact synonym of \"mitigate\" (to make less severe).",
    "acceptedAnswers": [
      "alleviate",
      "lessen",
      "reduce",
      "ease",
      "assuage"
    ],
    "hint": "Starts with \"alle...\" or \"assu...\".",
    "explanation": "\"Alleviate\", \"assuage\", and \"lessen\" are direct synonyms of \"mitigate\"."
  },
  {
    "id": "e-syn-4",
    "category": "Synonyms & Antonyms",
    "difficulty": "Very Hard",
    "question": "Give an antonym of \"lucid\" (clear and easy to understand).",
    "acceptedAnswers": [
      "obscure",
      "ambiguous",
      "vague",
      "confusing",
      "muddy"
    ],
    "hint": "Unclear / hard to understand; starts with \"obs...\" or \"amb...\".",
    "explanation": "\"Obscure\" and \"ambiguous\" are direct antonyms of \"lucid\"."
  },
  {
    "id": "e-syn-5",
    "category": "Synonyms & Antonyms",
    "difficulty": "Expert",
    "question": "Give a synonym of \"taciturn\" (habitually reserved in speech).",
    "acceptedAnswers": [
      "reticent",
      "reserved",
      "quiet",
      "silent",
      "uncommunicative"
    ],
    "hint": "Starts with \"ret...\" or \"res...\".",
    "explanation": "\"Reticent\" and \"reserved\" are accurate synonyms for \"taciturn\"."
  },
  {
    "id": "e-syn-6",
    "category": "Synonyms & Antonyms",
    "difficulty": "Expert",
    "question": "Give an antonym of \"frugal\" (sparing or economical).",
    "acceptedAnswers": [
      "extravagant",
      "lavish",
      "prodigal",
      "wasteful",
      "spendthrift"
    ],
    "hint": "Spending excessively; starts with \"extra...\" or \"prod...\".",
    "explanation": "\"Extravagant\", \"prodigal\", and \"lavish\" are antonyms of \"frugal\"."
  },
  {
    "id": "e-syn-7",
    "category": "Synonyms & Antonyms",
    "difficulty": "Very Hard",
    "question": "Give a synonym of \"pragmatic\" (dealing with things sensibly and realistically).",
    "acceptedAnswers": [
      "practical",
      "realistic",
      "sensible",
      "matter-of-fact"
    ],
    "hint": "Think of \"practical\".",
    "explanation": "\"Practical\" and \"realistic\" are core synonyms of \"pragmatic\"."
  },
  {
    "id": "e-syn-8",
    "category": "Synonyms & Antonyms",
    "difficulty": "Advanced",
    "question": "Give an antonym of \"optimistic\".",
    "acceptedAnswers": [
      "pessimistic",
      "cynical",
      "hopeless"
    ],
    "hint": "Expecting the worst.",
    "explanation": "\"Pessimistic\" is the direct antonym of \"optimistic\"."
  },
  {
    "id": "e-sc-1",
    "category": "Sentence Construction",
    "difficulty": "Advanced",
    "question": "Construct a grammatically sound sentence using the phrase \"in spite of\" and the word \"obstacles\".",
    "acceptedAnswers": [
      "In spite of many obstacles, she achieved her goal."
    ],
    "keywordGroups": [
      [
        "in spite of"
      ],
      [
        "obstacles"
      ]
    ],
    "minWords": 6,
    "hint": "Remember: \"In spite of\" is followed by a noun/gerund phrase, never \"of that\".",
    "explanation": "Example: \"In spite of numerous obstacles, he persisted until he succeeded.\""
  },
  {
    "id": "e-sc-2",
    "category": "Sentence Construction",
    "difficulty": "Very Hard",
    "question": "Construct a sentence using \"not only ... but also\" about studying and character.",
    "acceptedAnswers": [
      "Education not only broadens our knowledge but also builds our character."
    ],
    "keywordGroups": [
      [
        "not only"
      ],
      [
        "but also"
      ],
      [
        "character"
      ]
    ],
    "minWords": 7,
    "hint": "Keep both parts grammatically parallel.",
    "explanation": "Example: \"True study not only sharpens the intellect but also strengthens character.\""
  },
  {
    "id": "e-sc-3",
    "category": "Sentence Construction",
    "difficulty": "Expert",
    "question": "Construct a Third Conditional sentence beginning with \"Had I...\" (about time or preparation).",
    "acceptedAnswers": [
      "Had I prepared earlier, I would have solved the problem easily."
    ],
    "keywordGroups": [
      [
        "had i"
      ],
      [
        "would have",
        "could have",
        "might have"
      ]
    ],
    "minWords": 7,
    "hint": "Pattern: \"Had I + V3..., I would have + V3...\".",
    "explanation": "Example: \"Had I managed my time better, I would have completed the syllabus earlier.\""
  },
  {
    "id": "e-sc-4",
    "category": "Sentence Construction",
    "difficulty": "Very Hard",
    "question": "Construct a sentence using \"with a view to\" correctly.",
    "acceptedAnswers": [
      "He is studying hard with a view to securing a scholarship."
    ],
    "keywordGroups": [
      [
        "with a view to"
      ],
      [
        "ing"
      ]
    ],
    "minWords": 6,
    "hint": "Follow \"with a view to\" with a gerund (verb+ing).",
    "explanation": "Example: \"She joined the study group with a view to mastering calculus.\""
  },
  {
    "id": "e-sc-5",
    "category": "Sentence Construction",
    "difficulty": "Expert",
    "question": "Construct a sentence beginning with \"Seldom\" using proper negative inversion.",
    "acceptedAnswers": [
      "Seldom have I seen such remarkable dedication."
    ],
    "keywordGroups": [
      [
        "seldom"
      ],
      [
        "have",
        "do",
        "does",
        "did",
        "has",
        "is",
        "can"
      ]
    ],
    "minWords": 6,
    "hint": "Start with \"Seldom + auxiliary verb + subject + main verb...\".",
    "explanation": "Example: \"Seldom do we witness such unwavering discipline.\""
  },
  {
    "id": "e-sc-6",
    "category": "Prepositions",
    "difficulty": "Very Hard",
    "question": "Fill in the blank: \"The principal was indignant ___ the student's rude behavior.\"",
    "acceptedAnswers": [
      "at"
    ],
    "hint": "Indignant \"at\" something (a behavior/action); indignant \"with\" someone.",
    "explanation": "\"Indignant at\" is used for actions or things; \"indignant with\" for persons."
  },
  {
    "id": "e-sc-7",
    "category": "Voice Change",
    "difficulty": "Expert",
    "question": "Change into Passive Voice: \"People say that honesty is the best policy.\"",
    "acceptedAnswers": [
      "It is said that honesty is the best policy.",
      "Honesty is said to be the best policy."
    ],
    "hint": "Use impersonal passive: \"It is said that...\".",
    "explanation": "Either \"It is said that honesty is the best policy.\" or \"Honesty is said to be the best policy.\""
  },
  {
    "id": "e-sc-8",
    "category": "Narration",
    "difficulty": "Expert",
    "question": "Convert to Indirect Speech: He said, \"What a brilliant idea it is!\"",
    "acceptedAnswers": [
      "He exclaimed that it was a very brilliant idea.",
      "He exclaimed with wonder that it was a very brilliant idea.",
      "He exclaimed in wonder that it was a very brilliant idea."
    ],
    "hint": "Exclamatory \"What a...\" turns into \"a very...\" in indirect speech.",
    "explanation": "\"He exclaimed that it was a very brilliant idea.\""
  },
  {
    "id": "e-sc-9",
    "category": "Error Correction",
    "difficulty": "Very Hard",
    "question": "Correct the sentence: \"No sooner he saw the police than he fled.\"",
    "acceptedAnswers": [
      "No sooner had he seen the police than he fled.",
      "No sooner did he see the police than he fled."
    ],
    "hint": "\"No sooner\" requires inversion (\"had he seen\" or \"did he see\").",
    "explanation": "Inverted form: \"No sooner had he seen the police than he fled.\""
  },
  {
    "id": "e-sc-10",
    "category": "Right Form of Verbs",
    "difficulty": "Expert",
    "question": "Write the right form of the verb: \"Neither of the two candidates (be) selected yesterday.\"",
    "acceptedAnswers": [
      "was"
    ],
    "hint": "\"Neither of + plural noun\" takes a singular verb, and \"yesterday\" indicates past tense.",
    "explanation": "Singular subject \"Neither\" + past time \"yesterday\" requires \"was\"."
  },
  {
    "id": "e-sc-11",
    "category": "Transformation",
    "difficulty": "Expert",
    "question": "Transform into Simple Sentence: \"Because he was ill, he could not attend the lecture.\"",
    "acceptedAnswers": [
      "Because of his illness, he could not attend the lecture.",
      "Being ill, he could not attend the lecture.",
      "On account of his illness, he could not attend the lecture."
    ],
    "hint": "Use \"Because of his illness...\" or \"Being ill...\".",
    "explanation": "\"Because of his illness, he could not attend the lecture.\""
  },
  {
    "id": "e-sc-12",
    "category": "Vocabulary",
    "difficulty": "Expert",
    "question": "What noun means \"a tendency to delay or postpone doing something important\"? (starts with P)",
    "acceptedAnswers": [
      "procrastination"
    ],
    "hint": "Every student's familiar enemy; starts with \"procrast...\".",
    "explanation": "\"Procrastination\" is the action of delaying or postponing something."
  },
  {
    "id": "e-sc-13",
    "category": "Advanced Grammar",
    "difficulty": "Expert",
    "question": "Fill in the blank: \"The more you practice, ___ confident you become.\"",
    "acceptedAnswers": [
      "the more"
    ],
    "hint": "Double comparative structure: \"The more..., ___...\".",
    "explanation": "Parallel double comparative: \"The more you practice, the more confident you become.\""
  }
];

export const LOCKOUT_QUOTES: string[] = [
  "তুমি পরপর তিনটি চেষ্টায় সঠিক উত্তর দিতে পারোনি। এটাই প্রমাণ করে যে তোমার মনোযোগ এখন অস্থির, আর এই মুহূর্তে সেশন ছেড়ে দিলে কেবল সাময়িক আরামই মিলবে। শ্বাস নাও, মাথা ঠান্ডা করো এবং বাকি সময়টুকু দৃঢ়তার সাথে কাজে ফিরে যাও।",
  "Three incorrect attempts mean your focus gate remains locked. Do not trade your long-term discipline for five minutes of distraction. Return to your desk, read the next paragraph slowly, and finish what you started.",
  "একজন দৃঢ়প্রতিজ্ঞ শিক্ষার্থী সহজ পথ খোঁজে না—কঠিন মুহূর্তে নিজেকে সামলে নেওয়াই তার আসল শক্তি। ফোকাস সেশন শেষ না করে বের হওয়া যাবে না; ফিরে যাও এবং এই ব্লকটি পূর্ণ মর্যাদায় শেষ করো।"
];
