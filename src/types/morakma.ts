export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';
export type FontChoice = 'Cairo' | 'Tajawal' | 'Noto Sans Arabic' | 'System';
export type AcademicStage = 'preparatory' | 'baccalaureate' | 'highschool' | 'university';

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'very_hard' | 'einstein';
export type LessonSize = 'small' | 'medium' | 'long' | 'huge';
export type UnderstandingLevel = 'unrated' | 'understood' | 'needs_revision' | 'not_understood';
export type SessionType = 'study' | 'practice' | 'revision';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  academicStage: AcademicStage;
  streakCount: number;
  lastStreakCompletedDate: string | null;
  backlogDaysCount: number;
  onboardingCompleted: boolean;
}

export interface Subject {
  id: string;
  name: string;
  order: number;
}

export interface Lesson {
  id: string;
  subjectId: string;
  title: string;
  difficulty: DifficultyLevel;
  size: LessonSize;
  estimatedHours: number;
  completedHours: number;
  understanding: UnderstandingLevel;
  completed: boolean;
  revisionStage: number; // 0 = none, 1 = +2d, 2 = +7d, 3 = +14d, 4 = +30d
  nextRevisionDate: string | null;
}

export interface TimeSlot {
  id: string;
  labelAr: string;
  labelEn: string;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  enabled: boolean;
}

export interface ExternalClass {
  id: string;
  subjectName: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
}

export interface AvailabilityConfig {
  dailyStudyHours: number;
  preferredSlots: TimeSlot[];
  studyDays: number[]; // 0..6
  restDay: number;     // 0..6 (default 5 = Friday)
  planStartDate: string; // YYYY-MM-DD
  planEndDate: string;   // YYYY-MM-DD
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  durationMinutes: number;
  subjectId: string;
  subjectName: string;
  lessonId: string;
  lessonTitle: string;
  type: SessionType;
  completed: boolean;
  movedFromDate?: string;
  source?: 'plan' | 'exam_analysis' | 'spaced_revision' | 'ai_proposal';
}

export interface PersonalTask {
  id: string;
  title: string;
  time: string;
  date: string;
  completed: boolean;
}

export interface ExamRecord {
  id: string;
  subjectId: string;
  subjectName: string;
  date: string;
  score: number;
  maxScore: number;
  lessonIds: string[];
  lessonNames: string[];
  lessonScores?: Record<string, { score: number; maxScore: number }>;
  aiAnalysis?: string;
  suggestedRevisionLesson?: string;
}

export interface ScheduleProposal {
  id: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  actionType: 'add_revision' | 'reorganize_week' | 'adjust_hours' | 'move_session';
  payload?: {
    subjectName?: string;
    lessonTitle?: string;
    durationMinutes?: number;
    targetDate?: string;
    startTime?: string;
    endTime?: string;
    newDailyHours?: number;
  };
  status: 'pending' | 'approved' | 'rejected';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  proposal?: ScheduleProposal;
}

export interface NotificationItem {
  id: string;
  category: 'study' | 'backlog' | 'revision' | 'exam' | 'achievement' | 'ai' | 'schedule' | 'general';
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  createdAt: string;
  read: boolean;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  fontFamily: FontChoice;
  fontSizePct: number;
  showQuranVerse: boolean;
  notifications: {
    studyAndRevision: boolean;
    backlogAndAi: boolean;
    examsAndMilestones: boolean;
    reminderTime: string;
  };
}

export interface WorkspaceData {
  profile: UserProfile;
  subjects: Subject[];
  lessons: Lesson[];
  availability: AvailabilityConfig;
  externalClasses: ExternalClass[];
  sessions: StudySession[];
  personalTasks: PersonalTask[];
  exams: ExamRecord[];
  chatHistory: ChatMessage[];
  dismissedBannerIds: string[];
  readNotificationIds: string[];
  settings: AppSettings;
  lastAiPlanSummary?: { ar: string; en: string };
}
