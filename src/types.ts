export type NavSection =
  | 'dashboard'
  | 'community'
  | 'focus'
  | 'salah'
  | 'planner'
  | 'exam'
  | 'library'
  | 'vocabulary'
  | 'life'
  | 'ai'
  | 'insights'
  | 'challenges'
  | 'entertain'
  | 'profile'
  | 'engine'
  | 'settings';

export type PerformanceMode = 'auto' | 'high' | 'balanced' | 'low';
export type ResolvedPerformanceTier = 'high' | 'balanced' | 'low';

export type ThemeId =
  | 'midnight-blue'
  | 'aurora-dreams'
  | 'winter-atmosphere'
  | 'cosmic-universe'
  | 'cyber-matrix'
  | 'enchanted-forest'
  | 'neural-network'
  | 'doodle-cream'
  | 'doodle-charcoal'
  | 'apple-light'
  | 'royal-madinah'
  | 'obsidian-graphite'
  | 'ocean-glass';

export type BackgroundEffectType =
  | 'auto'
  | 'none'
  | 'snowfall'
  | 'aurora'
  | 'cosmic'
  | 'neural'
  | 'geometric'
  | 'rain'
  | 'fireflies'
  | 'shooting-stars'
  | 'cursor-glow';

export type AnimationIntensity = 'low' | 'medium' | 'high';

export type ChallengeCategory = 'Random' | 'Mathematics' | 'English' | 'IQ';
export type ChallengeDifficulty = 'Easy' | 'Medium' | 'Advanced' | 'Very Hard' | 'Expert';
export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type AmbientSoundType = 'off' | 'rain' | 'brown' | 'drone';
export type Language = 'bn' | 'en';
export type SalahName = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
export type SalahMethod = 'Karachi' | 'MWL' | 'ISNA' | 'Makkah';
export type AsrJuristic = 'Hanafi' | 'Shafi' | 'Salafi';
export type SkyPhase = 'auto' | 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type FocusModeType = 'pomodoro' | 'deep-work' | 'online-class';
export type AcademicLevel = 'junior' | 'ssc' | 'hsc' | 'admission';
export type AcademicMode = 'hsc' | 'medical' | 'junior' | 'ssc' | 'admission';
export type UserRole = 'admin' | 'user';
export type DistractionReason = 'phone' | 'fatigue' | 'noise' | 'social' | 'other';

export interface DayStats {
  focusMinutes: number;
  breakMinutes: number;
  sessions: number;
  cycles: number;
  longestSession: number;
  subjects: Record<string, number>;
}

export interface SessionHistoryItem {
  id: string;
  date: string;
  timestamp: number;
  subject: string;
  task: string;
  mode: FocusModeType;
  focusMinutes: number;
  breakMinutes: number;
  cycleCompleted: boolean;
  tabLeaveCount?: number;
  totalAwaySeconds?: number;
  distractionReason?: DistractionReason;
}

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  priority: PriorityLevel;
  date: string;
  done: boolean;
  createdAt: number;
  recurring?: 'none' | 'daily' | 'weekly';
}

export interface QuickNote {
  id: string;
  text: string;
  subject: string;
  createdAt: number;
  convertedToTask?: boolean;
}

export interface ExamCountdown {
  id: string;
  title: string;
  subject: string;
  examDate: string;
  createdAt: number;
}

export type ChapterStatus = 'not-started' | 'in-progress' | 'mastered';

export interface ChapterTopic {
  id: string;
  subject: string;
  chapterName: string;
  progressPercent: number;
  status: ChapterStatus;
  updatedAt: number;
  lecturesTotal?: number;
  lecturesCompleted?: number;
  lectureAvgMinutes?: number;
  bookmarked?: boolean;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  subject: string;
  topic: string;
  stageDays: 1 | 3 | 7 | 15 | 30;
  nextReviewDate: string;
  reviewCount: number;
  createdAt: number;
}

export interface DigitalNote {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  content: string;
  bookmarked: boolean;
  updatedAt: number;
}

export interface MistakeEntry {
  id: string;
  subject: string;
  topic: string;
  source: string;
  questionSummary: string;
  mistakeReason: string;
  correction: string;
  resolved: boolean;
  createdAt: number;
}

export interface MockTestResult {
  id: string;
  title: string;
  mode: 'hsc' | 'medical' | 'junior' | 'ssc' | 'admission' | 'arena' | 'creator';
  subject: string;
  score: number;
  total: number;
  durationSeconds: number;
  date: string;
  weakTopics: string[];
  packId?: string;
  resultPublished?: boolean;
  creatorComment?: string;
}

export interface StudyResource {
  id: string;
  title: string;
  subject: string;
  kind: 'pdf' | 'link' | 'note';
  urlOrFilename: string;
  fileSizeKb?: number;
  idbKey?: string;
  addedAt: number;
}

export type CreatorContentType = 'mcq' | 'cq' | 'sq' | 'note';

export interface CreatorQuestionItem {
  id: string;
  type: CreatorContentType;
  question: string;
  options?: string[];
  correctIndex?: number;
  answer: string;
  subQuestions?: string[];
  explanation?: string;
  audioNoteId?: string;
}

export interface CreatorExamSettings {
  durationMinutes?: number;
  marksPerQuestion?: number;
  negativeMarks?: number;
  shuffleOptions?: boolean;
  scheduledAt?: number;
  closesAt?: number;
  allowAnytime?: boolean;
}

export interface CreatorContentPack {
  id: string;
  title: string;
  subject: string;
  level: AcademicLevel;
  batchTag: string;
  contentType: CreatorContentType;
  packMode?: 'study' | 'exam';
  items: CreatorQuestionItem[];
  rawSourceName?: string;
  examSettings?: CreatorExamSettings;
  status?: 'published' | 'draft';
  createdAt: number;
  updatedAt: number;
}

export interface ExamLeaderboardEntry {
  id: string;
  packId: string;
  examTitle: string;
  subject: string;
  batchTag: string;
  uid: string;
  studentName: string;
  score: number;
  maxScore: number;
  percentage: number;
  durationSeconds: number;
  contentType: 'mcq' | 'cq';
  resultPublished: boolean;
  submittedAt: number;
}

export interface ScholarLeaderboardEntry {
  uid: string;
  displayName: string;
  batchTag: string;
  academicLevel: AcademicLevel;
  weeklyFocusMinutes: number;
  weeklyExamScore: number;
  totalExamsTaken: number;
  xp: number;
  isStudyingNow?: boolean;
  studySubject?: string;
  studyHeartbeatAt?: number;
  updatedAt: number;
}

export interface DistractionLog {
  id: string;
  timestamp: number;
  date: string;
  subject: string;
  reason: DistractionReason;
  awaySeconds: number;
}

export interface SpacedRepetitionItem {
  id: string;
  kind: 'Mathematics' | 'English' | 'IQ';
  challengeId: string;
  stageDays: 1 | 3 | 7 | 15 | 30;
  nextReviewDate: string;
  wrongCount: number;
  lastReviewedAt: number;
}

export interface ReviewEntry {
  nextWeekGoal: string;
  weeklyReflection: string;
  monthlyGoal?: string;
  monthlyReflection?: string;
  updatedAt: number;
}

export interface StrictScheduleSlot {
  id: string;
  title: string;
  subject: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  strictAntiSwitch: boolean;
  autoFullscreen: boolean;
  enabled: boolean;
  daysOfWeek: number[];
  isAutoFajr?: boolean;
}

export interface SalahDayLog {
  Fajr: boolean;
  Dhuhr: boolean;
  Asr: boolean;
  Maghrib: boolean;
  Isha: boolean;
  jamaahCount: number;
}

export interface HifzRevisionEntry {
  id: string;
  surah: string;
  ayahRange: string;
  lastRevised: string;
}

export interface QuranHifzState {
  juzCompleted: number[];
  lastSurahRead: number;
  hifzRevisions: HifzRevisionEntry[];
  ramadanDaysDone: number[];
  naflToday: {
    dateKey: string;
    tahajjud: boolean;
    duha: boolean;
    witr: boolean;
    charity: boolean;
    dhikrCount: number;
  };
}

export interface SalahSettings {
  cityId: string;
  cityName: string;
  latitude: number;
  longitude: number;
  timezoneOffset: number;
  method: SalahMethod;
  asrJuristic: AsrJuristic;
  adhanEnabled: boolean;
  adhanVolume: number;
  reminderMinutesBefore: number;
  autoPrayerPause: boolean;
}

export interface HabitDefinition {
  id: string;
  name: string;
  nameBn: string;
  targetPerWeek: number;
  createdAt: number;
}

export type MoodLevel = 'great' | 'good' | 'okay' | 'low';

export interface WellnessDayLog {
  sleepHours: number;
  waterGlasses: number;
  mood: MoodLevel;
  workoutMinutes: number;
  workoutType: string;
}

export interface PersonalGoal {
  id: string;
  title: string;
  category: 'Academic' | 'Health' | 'Faith' | 'Skill';
  deadline: string;
  progressPercent: number;
  done: boolean;
  createdAt: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  mood: MoodLevel;
  highlight: string;
  gratitude: string;
  notes: string;
  updatedAt: number;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  category: string;
  totalPages: number;
  currentPage: number;
  status: 'reading' | 'completed' | 'wishlist';
  updatedAt: number;
}

export type LibraryClassGrade = '6' | '7' | '8' | '9' | '10' | '11' | '12';

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  classGrade: LibraryClassGrade;
  subject: string;
  category: string;
  coverAccent: string;
  fileUrl: string;
  fileDataUrl?: string;
  chapterNotes?: string;
  summary: string;
  pagesCount?: number;
  authorUid?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ExpenseEntry {
  id: string;
  title: string;
  category: 'Books' | 'Food' | 'Transport' | 'Course' | 'Other';
  amount: number;
  date: string;
  kind: 'expense' | 'allowance';
}

export interface DashboardWidgetPrefs {
  targetProgress: boolean;
  reflection: boolean;
  nextSalah: boolean;
  weeklyTrend: boolean;
  todayTasks: boolean;
  topSubjects: boolean;
  habitSnapshot: boolean;
}

export interface StudentProfile {
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string;
  nationality: string;
  religion: string;
  presentAddress: string;
  permanentAddress: string;
  targetExam: string;
  motto: string;
  avatarDataUrl: string | null;
  joinedAt: string;
  academicLevel?: AcademicLevel;

  sscBoard: string;
  sscGroup: string;
  sscYear: string;
  sscRoll: string;
  sscReg: string;
  sscGpa: string;
  sscSchool: string;

  hscBoard: string;
  hscGroup: string;
  hscYear: string;
  hscRoll: string;
  hscReg: string;
  hscGpa: string;
  hscCollege: string;

  fatherName: string;
  fatherOccupation: string;
  fatherPhone: string;
  motherName: string;
  motherOccupation: string;
  motherPhone: string;
  guardianName: string;
  emergencyContact: string;
  homeDistrict: string;
}

export interface LocalAccount {
  id: string;
  username: string;
  contact: string;
  fullName: string;
  passwordHash: string;
  createdAt: number;
  avatarDataUrl: string | null;
  role?: UserRole;
  authProvider?: 'local' | 'google' | 'apple';
  email?: string;
}

export interface EntertainStats {
  memoryBestLevel: number;
  stroopBestScore: number;
  triviaCorrect: number;
  breathingSessions: number;
}

export interface ActiveSession {
  id: string;
  mode: FocusModeType;
  phase: 'focus' | 'break';
  subject: string;
  task: string;
  focusDurationMinutes: number;
  breakDurationMinutes: number;
  totalSeconds: number;
  startedAt: number;
  endsAt: number;
  strictScheduleMode?: boolean;
  tabLeaveCount: number;
  totalAwaySeconds: number;
  awayStartedAt: number | null;
  pausedAt: number | null;
  pausedReason: string | null;
  activeChallengeKind?: 'Mathematics' | 'English' | 'IQ';
  activeChallengeId?: string;
  exitAttemptsLeft?: number;
  exitLockUntil?: number | null;
}

export interface Settings {
  theme: ThemeId;
  language: Language;
  dailyTarget: number;
  defaultFocusMinutes: number;
  defaultFocusMode: FocusModeType;
  breakMode: 'auto' | 'custom';
  customBreakMinutes: number;
  soundEnabled: boolean;
  soundVolume: number;
  focusStartSound: boolean;
  breakStartSound: boolean;
  sessionAlarm: boolean;
  breakAlarm: boolean;
  ambientSound: AmbientSoundType;
  ambientVolume: number;
  notificationsEnabled: boolean;
  fullscreenOnFocus: boolean;
  exitChallengeEnabled: boolean;
  challengeCategory: ChallengeCategory;
  challengeDifficulty: ChallengeDifficulty;
  ownerName: string;
  onlyMeLockEnabled: boolean;
  passcodeHash: string | null;
  lockOnOpen: boolean;
  autoLockMinutes?: number;
  customCursorEnabled: boolean;
  animationsEnabled: boolean;
  selectedSurahNumber: number;
  academicMode: AcademicMode;
  academicLevel: AcademicLevel;
  userRole: UserRole;
  unlockedBatches: string[];
  customAppName: string;
  customAccentHex: string | null;
  reducedMotion: boolean;
  performanceMode?: PerformanceMode;
  highContrast: boolean;
  fontScale: 'normal' | 'large';
  autoSalahSky: boolean;
  skyPhaseOverride: SkyPhase;
  doodlePattern?: boolean;
  doodleOpacity?: number;
  bgAnimationEnabled?: boolean;
  bgAnimationEffect?: BackgroundEffectType;
  bgAnimationIntensity?: AnimationIntensity;
  bgParticleDensity?: number;
  bgAnimationSpeed?: number;
  snowAccumulationEnabled?: boolean;
  snowCursorInteraction?: boolean;
  snowThickness?: AnimationIntensity;
  snowIntensity?: AnimationIntensity;
  dashboardWidgets: DashboardWidgetPrefs;
}

export interface VocabularyProgressState {
  savedIds: string[];
  favouriteIds: string[];
  difficultIds: string[];
  learnedIds: string[];
  recentIds: string[];
  dailyTarget: number;
  dailyCompletedDates: Record<string, string[]>;
  practiceTotalAttempted: number;
  practiceTotalCorrect: number;
  lastPracticedDate: string;
  streakDays: number;
}

export interface FocusmateState {
  days: Record<string, DayStats>;
  history: SessionHistoryItem[];
  tasks: StudyTask[];
  notes: QuickNote[];
  exams: ExamCountdown[];
  chapters: ChapterTopic[];
  flashcards: FlashcardItem[];
  digitalNotes: DigitalNote[];
  mistakes: MistakeEntry[];
  mockTests: MockTestResult[];
  resources: StudyResource[];
  creatorPacks: CreatorContentPack[];
  contentVersion: number;
  distractionLogs: DistractionLog[];
  spacedRepetition: SpacedRepetitionItem[];
  review: ReviewEntry;
  customSubjects: string[];
  schedules: StrictScheduleSlot[];
  salahLogs: Record<string, SalahDayLog>;
  adhkarLogs: Record<string, string[]>;
  quranHifz: QuranHifzState;
  salahSettings: SalahSettings;
  habits: HabitDefinition[];
  habitLogs: Record<string, string[]>;
  wellnessLogs: Record<string, WellnessDayLog>;
  goals: PersonalGoal[];
  journals: JournalEntry[];
  books: BookItem[];
  expenses: ExpenseEntry[];
  studentProfile: StudentProfile;
  entertainStats: EntertainStats;
  settings: Settings;
  activeSession: ActiveSession | null;
  lastBackupAt: number | null;
  longestStreakEver: number;
  streakFreezeDates?: string[];
  xp: number;
  unlockedAchievements: string[];
  bookmarkedReflections: string[];
  vocabularyProgress?: VocabularyProgressState;
}

export interface MathChallenge {
  id: string;
  topic: string;
  difficulty: ChallengeDifficulty;
  question: string;
  questionBn?: string;
  acceptedAnswers: string[];
  numericAnswer?: number;
  numericTolerance?: number;
  hint: string;
  hintBn?: string;
  explanation: string;
  explanationBn?: string;
  steps?: string[];
  stepsBn?: string[];
}

export interface EnglishChallenge {
  id: string;
  category: string;
  difficulty: ChallengeDifficulty;
  question: string;
  questionBn?: string;
  acceptedAnswers: string[];
  keywordGroups?: string[][];
  minWords?: number;
  hint: string;
  hintBn?: string;
  explanation: string;
  explanationBn?: string;
  steps?: string[];
  stepsBn?: string[];
}

export interface IQChallenge {
  id: string;
  category: string;
  difficulty: ChallengeDifficulty;
  question: string;
  questionBn?: string;
  options?: string[];
  acceptedAnswers: string[];
  numericAnswer?: number;
  numericTolerance?: number;
  hint: string;
  hintBn?: string;
  explanation: string;
  explanationBn?: string;
  steps?: string[];
  stepsBn?: string[];
}

export interface DailyReflection {
  id: string;
  type: string;
  arabic?: string;
  primaryText: string;
  secondaryText: string;
  reference: string;
}

export interface EvaluationResult {
  correct: boolean;
  feedback: string;
}

export type CommunitySectionTab =
  | 'home'
  | 'feed'
  | 'reels'
  | 'live'
  | 'nasheed'
  | 'friends'
  | 'messenger'
  | 'groups'
  | 'explore'
  | 'qa'
  | 'challenges'
  | 'leaderboard'
  | 'notifications'
  | 'profile'
  | 'moderation';

export type CommunityPostCategory =
  | 'Academic Discussion'
  | 'Study Motivation'
  | 'Daily Achievement'
  | 'Questions'
  | 'Study Resources'
  | 'Productivity Tips';

export type CommunitySubjectGroupId =
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'higher-math'
  | 'english'
  | 'bangla'
  | 'ict'
  | 'general';

export type CommunityChallengeId =
  | 'challenge-7d-study'
  | 'challenge-30d-consistency'
  | 'challenge-daily-focus'
  | 'challenge-weekly-revision'
  | 'challenge-no-procrastination';

export type CommunityBadgeId =
  | 'first-contribution'
  | 'consistency-master'
  | 'helpful-learner'
  | 'knowledge-sharer'
  | 'challenge-champion';

export type CommunityModerationStatus = 'active' | 'hidden' | 'removed';

export type SocialPostAudience = 'public' | 'friends' | 'followers' | 'only_me';

export type SocialPostType = 'text' | 'photo' | 'photos' | 'video' | 'reel' | 'link' | 'poll' | 'shared';

export type SocialReactionKind = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';

export interface SocialMediaAttachment {
  id: string;
  kind: 'image' | 'video';
  url: string;
  thumbUrl?: string;
  mimeType?: string;
  name?: string;
}

export interface SocialPollOption {
  id: string;
  text: string;
}

export interface CommunityChallengeProgress {
  joined: boolean;
  daysCompleted: number;
  lastCheckInDate: string;
  completed: boolean;
  joinedAt: number;
}

export interface CommunityPrivacySettings {
  showProfilePublicly: boolean;
  showAcademicLevel: boolean;
  showJoinedGroups: boolean;
  showStudyStats: boolean;
}

export interface CommunityNotificationPrefs {
  comments: boolean;
  replies: boolean;
  helpfulAnswers: boolean;
  groupActivities: boolean;
  challengeUpdates: boolean;
  achievements: boolean;
  friendRequests?: boolean;
  reactions?: boolean;
  mentions?: boolean;
  shares?: boolean;
  messages?: boolean;
  quietMode: boolean;
  blockDuringFocus: boolean;
}

export interface CommunityProfile {
  uid: string;
  username: string;
  handle?: string;
  bio: string;
  location?: string;
  avatarUrl: string;
  coverUrl?: string;
  academicLevel: AcademicLevel;
  favouriteSubjects: string[];
  joinedGroups: CommunitySubjectGroupId[];
  earnedBadges: CommunityBadgeId[];
  postsCount: number;
  answersCount: number;
  helpfulCount: number;
  completedChallengesCount: number;
  contributionScore: number;
  challengeProgress: Record<string, CommunityChallengeProgress>;
  showProfilePublicly: boolean;
  showAcademicLevel: boolean;
  showJoinedGroups: boolean;
  showStudyStats: boolean;
  lastSeenAt?: number;
  suspended?: boolean;
  updatedAt: number;
}

export interface CommunityPrivatePrefs {
  uid: string;
  bookmarkedPostIds: string[];
  blockedUserIds: string[];
  mutedUserIds?: string[];
  notificationPrefs: CommunityNotificationPrefs;
  updatedAt: number;
}

export interface CommunityPost {
  id: string;
  authorUid: string;
  authorName: string;
  authorHandle?: string;
  authorAvatar: string;
  authorLevel: AcademicLevel;
  category: CommunityPostCategory;
  subject: string;
  groupId: string;
  postType?: SocialPostType;
  audience?: SocialPostAudience;
  feeling?: string;
  title: string;
  content: string;
  mediaItems?: SocialMediaAttachment[];
  audioTrack?: SocialAudioAttachment;
  linkUrl?: string;
  linkTitle?: string;
  pollOptions?: SocialPollOption[];
  hashtags?: string[];
  mentions?: string[];
  sharedPostId?: string;
  achievementSummary?: string;
  likesCount: number;
  commentsCount: number;
  sharesCount?: number;
  pinned: boolean;
  moderationStatus: CommunityModerationStatus;
  createdAt: number;
  updatedAt: number;
}

export interface CommunityComment {
  id: string;
  targetType: 'post' | 'answer';
  targetId: string;
  parentCommentId: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  body: string;
  edited?: boolean;
  moderationStatus: CommunityModerationStatus;
  createdAt: number;
  updatedAt: number;
}

export interface CommunityQuestion {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  authorLevel: AcademicLevel;
  subject: CommunitySubjectGroupId;
  title: string;
  body: string;
  acceptedAnswerId: string;
  answersCount: number;
  solved: boolean;
  moderationStatus: CommunityModerationStatus;
  createdAt: number;
  updatedAt: number;
}

export interface CommunityAnswer {
  id: string;
  questionId: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  authorLevel: AcademicLevel;
  body: string;
  helpfulVotesCount: number;
  isMostHelpful: boolean;
  moderationStatus: CommunityModerationStatus;
  createdAt: number;
  updatedAt: number;
}

export interface CommunityReaction {
  id: string;
  targetType: 'post' | 'comment' | 'answer' | 'story';
  targetId: string;
  uid: string;
  reactionType?: SocialReactionKind;
  createdAt: number;
}

export type CommunityNotificationKind =
  | 'comment'
  | 'reply'
  | 'helpful'
  | 'group'
  | 'challenge'
  | 'achievement'
  | 'friend_request'
  | 'friend_accepted'
  | 'follow'
  | 'like'
  | 'reaction'
  | 'mention'
  | 'share'
  | 'message';

export interface CommunityNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  kind: CommunityNotificationKind;
  title: string;
  body: string;
  targetSection: CommunitySectionTab;
  targetId: string;
  read: boolean;
  createdAt: number;
}

export interface CommunityReport {
  id: string;
  reporterUid: string;
  reporterName: string;
  targetType: 'post' | 'comment' | 'question' | 'answer' | 'profile' | 'story' | 'group';
  targetId: string;
  targetAuthorUid: string;
  targetExcerpt: string;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: number;
  updatedAt: number;
}

export interface SocialFriendRequest {
  id: string;
  fromUid: string;
  toUid: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
  updatedAt: number;
}

export interface SocialFollow {
  id: string;
  followerUid: string;
  followingUid: string;
  createdAt: number;
}

export interface SocialPollVote {
  id: string;
  postId: string;
  optionId: string;
  uid: string;
  createdAt: number;
}

export interface SocialStory {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  mediaKind: 'image' | 'video' | 'text';
  mediaUrl: string;
  audioTrack?: SocialAudioAttachment;
  caption: string;
  bgGradient: string;
  audience: 'public' | 'friends' | 'only_me';
  moderationStatus: CommunityModerationStatus;
  expiresAt: number;
  createdAt: number;
}

export interface SocialStoryView {
  uid: string;
  viewerName: string;
  viewerAvatar: string;
  reaction?: SocialReactionKind | '';
  replyText?: string;
  viewedAt: number;
}

export interface SocialGroup {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  subjectTag: string;
  privacy: 'public' | 'private';
  creatorUid: string;
  memberCount: number;
  moderationStatus: CommunityModerationStatus;
  createdAt: number;
  updatedAt: number;
}

export interface SocialGroupMember {
  uid: string;
  groupId: string;
  displayName: string;
  avatarUrl: string;
  role: 'admin' | 'moderator' | 'member';
  status: 'active' | 'pending';
  joinedAt: number;
}

export interface SocialChatThread {
  id: string;
  type: 'direct' | 'group';
  title: string;
  participantUids: string[];
  lastMessageText: string;
  lastMessageAt: number;
  lastSenderUid: string;
  typingBy: Record<string, number>;
  readBy: Record<string, number>;
  createdAt: number;
}

export interface SocialChatMessage {
  id: string;
  chatId: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  mediaKind: 'none' | 'image' | 'video' | 'audio';
  mediaUrl: string;
  createdAt: number;
}

export type SocialLiveMode = 'camera' | 'audio' | 'screen';
export type SocialLiveRoomType = 'coaching' | 'group' | 'solo_qa';

export interface SocialLiveSession {
  id: string;
  hostUid: string;
  hostName: string;
  hostAvatar: string;
  title: string;
  description: string;
  topic: string;
  mode: SocialLiveMode;
  roomType?: SocialLiveRoomType;
  visibility?: 'public' | 'private';
  approvalRequired?: boolean;
  hasPasscode?: boolean;
  coachInfo?: string;
  maxParticipants?: number;
  status: 'live' | 'ended';
  reactionsCount: number;
  peakViewers: number;
  moderationStatus: CommunityModerationStatus;
  recordingUrl?: string;
  recordingThumbUrl?: string;
  endedPostId?: string;
  startedAt: number;
  endedAt: number;
  updatedAt: number;
}

export interface SocialLiveMessage {
  id: string;
  liveId: string;
  senderUid: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  reactionEmoji?: string;
  createdAt: number;
}

export interface SocialLiveViewer {
  uid: string;
  displayName: string;
  avatarUrl: string;
  lastHeartbeatAt: number;
}

export interface SocialLiveStageParticipant {
  uid: string;
  displayName: string;
  avatarUrl: string;
  mode: SocialLiveMode;
  micEnabled: boolean;
  camEnabled: boolean;
  sessionEpoch: number;
  joinedAt: number;
  lastHeartbeatAt: number;
}

export interface SocialLiveSignal {
  id: string;
  liveId: string;
  fromUid: string;
  toUid: string;
  sessionEpoch: number;
  kind: 'offer' | 'answer' | 'candidate';
  payload: string;
  createdAt: number;
}

export type NasheedCategory = 'bangla' | 'arabic' | 'tilawat' | 'community';

export interface SocialAudioAttachment {
  id: string;
  title: string;
  artist: string;
  audioUrl: string;
  startSec: number;
  audioVolume: number;
  videoVolume: number;
}

export interface NasheedTrack {
  id: string;
  title: string;
  artist: string;
  category: NasheedCategory;
  durationSec?: number;
  audioUrl: string;
  description?: string;
  addedByUid?: string;
  addedByName?: string;
  isBuiltIn?: boolean;
  createdAt: number;
}
