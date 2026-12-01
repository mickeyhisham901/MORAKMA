import { DifficultyLevel, Language, LessonSize, SessionType, UnderstandingLevel, AcademicStage } from '../types/morakma';

// Exact 7 Quranic verses from specification — preserved verbatim without modification
export const QURAN_VERSES: readonly string[] = [
  '﴿وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ * وَأَنَّ سَعْيَهُ سَوْفَ يُرَىٰ﴾',
  '﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾',
  '﴿يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ﴾',
  '﴿لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ﴾',
  '﴿فَإِنَّ مَعَ الْعُسْرِ يُسْرًا * إِنَّ مَعَ الْعُسْرِ يُسْرًا﴾',
  '﴿لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا﴾',
  '﴿وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ﴾',
];

export function getSessionQuranVerse(): string {
  try {
    const sessionKey = 'morakma_session_verse_idx';
    const lastKey = 'morakma_last_verse_idx';
    const existing = sessionStorage.getItem(sessionKey);
    if (existing !== null) {
      const idx = Number(existing);
      if (!Number.isNaN(idx) && QURAN_VERSES[idx]) {
        return QURAN_VERSES[idx];
      }
    }
    const lastIdx = Number(localStorage.getItem(lastKey) ?? -1);
    let nextIdx = Math.floor(Math.random() * QURAN_VERSES.length);
    if (nextIdx === lastIdx) {
      nextIdx = (nextIdx + 1) % QURAN_VERSES.length;
    }
    sessionStorage.setItem(sessionKey, String(nextIdx));
    localStorage.setItem(lastKey, String(nextIdx));
    return QURAN_VERSES[nextIdx];
  } catch {
    return QURAN_VERSES[0];
  }
}

export const STAGE_LIMITS: Record<AcademicStage, { min: number; max: number }> = {
  preparatory: { min: 1, max: 5 },
  baccalaureate: { min: 1, max: 5 },
  highschool: { min: 1, max: 10 },
  university: { min: 1, max: 12 },
};

export function getStageLabel(stage: AcademicStage, lang: Language): string {
  const map: Record<AcademicStage, { ar: string; en: string }> = {
    preparatory: { ar: 'إعدادي', en: 'Preparatory' },
    baccalaureate: { ar: 'بكالوريا', en: 'Baccalaureate' },
    highschool: { ar: 'ثانوي عام', en: 'General Secondary' },
    university: { ar: 'جامعي', en: 'University' },
  };
  return map[stage][lang];
}

export function getDifficultyLabel(level: DifficultyLevel, lang: Language): string {
  const map: Record<DifficultyLevel, { ar: string; en: string }> = {
    easy: { ar: 'سهل', en: 'Easy' },
    medium: { ar: 'متوسط', en: 'Medium' },
    hard: { ar: 'صعب', en: 'Hard' },
    very_hard: { ar: 'صعب جدًا', en: 'Very Hard' },
    einstein: { ar: 'مستوى أينشتاين', en: 'Einstein Level' },
  };
  return map[level][lang];
}

export function getSizeLabel(size: LessonSize, lang: Language): string {
  const map: Record<LessonSize, { ar: string; en: string }> = {
    small: { ar: 'صغير', en: 'Small' },
    medium: { ar: 'متوسط', en: 'Medium' },
    long: { ar: 'طويل', en: 'Long' },
    huge: { ar: 'عملاق', en: 'Huge' },
  };
  return map[size][lang];
}

export function getUnderstandingLabel(u: UnderstandingLevel, lang: Language): string {
  const map: Record<UnderstandingLevel, { ar: string; en: string }> = {
    unrated: { ar: 'لم يُقيّم بعد', en: 'Not rated yet' },
    understood: { ar: 'فهمت الدرس تمامًا', en: 'Understood completely' },
    needs_revision: { ar: 'فهمت لكن أحتاج مراجعة', en: 'Needs revision' },
    not_understood: { ar: 'لم أفهم جيدًا', en: 'Need more review' },
  };
  return map[u][lang];
}

export function getSessionTypeLabel(t: SessionType, lang: Language): string {
  const map: Record<SessionType, { ar: string; en: string }> = {
    study: { ar: 'دراسة', en: 'Study' },
    practice: { ar: 'حل', en: 'Practice' },
    revision: { ar: 'مراجعة', en: 'Revision' },
  };
  return map[t][lang];
}

export function getWeekdayName(day: number, lang: Language, short = false): string {
  const arFull = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const arShort = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
  const enFull = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const enShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const idx = ((day % 7) + 7) % 7;
  if (lang === 'ar') return short ? arShort[idx] : arFull[idx];
  return short ? enShort[idx] : enFull[idx];
}

export function formatShortDate(isoDate: string, lang: Language): string {
  const d = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(isoDate: string, lang: Language): string {
  const d = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

export const T = {
  appName: { ar: 'مُراكمة', en: 'MORAKMA' },
  welcomeTitle: { ar: 'مرحبًا بك في مُراكمة', en: 'Welcome to MORAKMA.' },
  slogan: { ar: 'رتّب وقتك.. وخلّي الباقي علينا.', en: "Organize Your Time. We'll Handle the Plan." },
  loginTab: { ar: 'تسجيل الدخول', en: 'Log In' },
  signupTab: { ar: 'إنشاء حساب', en: 'Create Account' },
  fullName: { ar: 'الاسم الكامل', en: 'Full Name' },
  emailAddress: { ar: 'البريد الإلكتروني', en: 'Email Address' },
  password: { ar: 'كلمة المرور', en: 'Password' },
  forgotPassword: { ar: 'نسيت كلمة المرور؟', en: 'Forgot password?' },
  loginBtn: { ar: 'دخول إلى مُراكمة', en: 'Log In to MORAKMA' },
  signupBtn: { ar: 'إنشاء الحساب', en: 'Create Account' },
  resetTitle: { ar: 'استعادة كلمة المرور', en: 'Reset Password' },
  resetDesc: {
    ar: 'أدخل بريدك الإلكتروني وكلمة مرور جديدة آمنة لاستعادة حسابك.',
    en: 'Enter your email and a new secure password to recover your account.',
  },
  newPassword: { ar: 'كلمة المرور الجديدة', en: 'New Password' },
  sendReset: { ar: 'تحديث كلمة المرور', en: 'Update Password' },
  backToLogin: { ar: 'العودة لتسجيل الدخول', en: 'Back to Log In' },
  demoBtn: { ar: 'تجربة حساب الطالب (محمد)', en: 'Try Demo Student Account (Mohamed)' },
  authFooter: {
    ar: 'بيانات منهجك وجدولك وتقدمك محفوظة ومتزامنة بأمان عبر جميع أجهزتك.',
    en: 'Your syllabus, schedule, and progress stay synced securely across devices.',
  },
  navHome: { ar: 'الرئيسية', en: 'Home' },
  navTasks: { ar: 'مهامي', en: 'Tasks' },
  navSchedule: { ar: 'جدولي', en: 'Schedule' },
  navExams: { ar: 'امتحاناتي', en: 'Exams' },
  navAssistant: { ar: 'المساعد', en: 'MORAKMA' },
  hiPrefix: { ar: 'أهلًا، ', en: 'Hi, ' },
  activeSubjects: { ar: 'مواد نشطة', en: 'subjects active' },
  streakDay: { ar: 'يوم', en: 'd' },
  syllabusProgress: { ar: 'إنجاز المنهج', en: 'Syllabus Progress' },
  targetDeadline: { ar: 'الموعد النهائي', en: 'Target Deadline' },
  remainingStudy: { ar: 'الساعات المتبقية', en: 'Remaining Study' },
  aiPlanNote: { ar: 'ملاحظة خطة مُراكمة', en: 'MORAKMA AI Plan Note' },
  upcomingTasks: { ar: 'المهام القادمة', en: 'Upcoming Tasks' },
  viewDailyTasks: { ar: 'عرض مهامي', en: 'View Daily Tasks' },
  upcomingRevisions: { ar: 'المراجعات القادمة', en: 'Upcoming Revisions' },
  spacedRepetition: { ar: 'مراجعة متباعدة', en: 'Spaced repetition' },
  subjectProgress: { ar: 'تقدم المواد', en: 'Subject Progress' },
  manageSyllabus: { ar: 'إدارة المنهج', en: 'Manage Syllabus' },
  dailyTasksTitle: { ar: 'المهام اليومية', en: 'Daily Tasks' },
  personalTaskBtn: { ar: 'مهمة جانبية', en: 'Personal Task' },
  dailyCompletion: { ar: 'نسبة إنجاز اليوم', en: 'Daily Completion' },
  assigned: { ar: 'المطلوبة', en: 'Assigned' },
  completed: { ar: 'المكتملة', en: 'Completed' },
  remaining: { ar: 'المتبقية', en: 'Remaining' },
  academicPlan: { ar: 'الخطة الدراسية', en: 'Academic Plan' },
  backlogHint: {
    ar: 'لم تنهِ كل مهام اليوم؟ حرّك المتبقي دون إرباك خطتك:',
    en: 'Short on time today? Move unfinished tasks without breaking your plan:',
  },
  moveToTomorrow: { ar: 'إضافة إلى الغد', en: 'Move to Tomorrow' },
  reorganizeWeek: { ar: 'إعادة تنظيم الجدول', en: 'Reorganize Week' },
  personalSideTasks: { ar: 'المهام الجانبية', en: 'Personal Side Tasks' },
  separateFromStreak: { ar: 'مستقلة عن الستريك', en: 'Separate from streak' },
  mySchedule: { ar: 'جدولي', en: 'My Schedule' },
  myExams: { ar: 'امتحاناتي', en: 'My Exams' },
  examsSubtitle: { ar: 'النتائج وتحليل المراجعة الذكي', en: 'Results & Smart Revision Analysis' },
  addExam: { ar: 'إضافة امتحان', en: 'Add Exam' },
  allSubjects: { ar: 'كل المواد', en: 'All Subjects' },
  scoreProgression: { ar: 'تطور الدرجات', en: 'Score Progression' },
  examHistory: { ar: 'سجل الامتحانات', en: 'Exam History' },
  aiAssistantTitle: { ar: 'مساعد مُراكمة الذكي', en: 'MORAKMA AI Assistant' },
  aiAssistantSub: {
    ar: 'يعتمد على منهجك وجدولك ونتائج امتحاناتك الفعلية',
    en: 'Powered by your actual syllabus, schedule, and exam results',
  },
  settingsTitle: { ar: 'الإعدادات', en: 'Settings' },
};

const BILINGUAL_PAIRS: ReadonlyArray<readonly [string, string]> = [
  // Demo & common student names
  ['محمد أحمد', 'Mohamed Ahmed'],
  ['محمد', 'Mohamed'],
  ['يوسف أحمد', 'Youssef Ahmed'],
  ['يوسف', 'Youssef'],
  // Subjects
  ['برمجة', 'Programming'],
  ['إنجليزي', 'English'],
  ['عربي', 'Arabic'],
  ['تاريخ', 'History'],
  ['رياضيات', 'Mathematics'],
  ['فيزياء', 'Physics'],
  ['كيمياء', 'Chemistry'],
  ['أحياء', 'Biology'],
  ['فلسفة', 'Philosophy'],
  ['اقتصاد', 'Economics'],
  ['علوم', 'Science'],
  ['جغرافيا', 'Geography'],
  ['فرنساوي', 'French'],
  ['فرنسي', 'French'],
  ['ألماني', 'German'],
  ['حاسب آلي', 'Computer Science'],
  ['قرآن', 'Quran'],
  ['تربية إسلامية', 'Islamic Studies'],
  ['اللغة العربية', 'Arabic'],
  ['اللغة الإنجليزية', 'English'],
  // Demo lessons & exam topics
  ['مقدمة الخوارزميات', 'Intro to Algorithms'],
  ['الأشجار والعودية', 'Recursion & Trees'],
  ['اجتياز المخططات (BFS/DFS)', 'Graph Traversal (BFS/DFS)'],
  ['البرمجة الديناميكية المتقدمة', 'Advanced Dynamic Programming'],
  ['بنية المقال وأدوات الربط', 'Essay Structure & Transitions'],
  ['أدوات ربط المقال', 'Essay Transitions'],
  ['بنية المقال', 'Essay Structure'],
  ['تحليل النصوص الأدبية', 'Literary Text Analysis'],
  ['مهارات القراءة الفاهمة', 'Reading Comprehension Skills'],
  ['أسلوب الشرط', 'Conditional Clauses'],
  ['الاستعارة المكنية والتصريحية', 'Metaphor & Figurative Language'],
  ['المقال الأدبي', 'Literary Essay'],
  ['تدريبات معاهدة 1945', '1945 Treaty Practice'],
  ['معاهدة 1945 والتحالفات', '1945 Treaty & Alliances'],
  ['الحقبة المعاصرة', 'Contemporary Era'],
  ['التعقيد', 'Complexity'],
  ['القراءة', 'Reading'],
  ['الأدب', 'Literature'],
  ['مراجعة النحو وأسلوب الشرط', 'Grammar & Conditional Clauses Revision'],
  ['مراجعة مركزة', 'Focused Revision'],
  ['حصة الإنجليزي', 'English Class'],
  // Personal tasks
  ['الصلوات الخمس', 'Five Daily Prayers'],
  ['قراءة جزء من القرآن', 'Read Portion of Quran'],
  ['طوال اليوم', 'All day'],
  ['أي وقت', 'Anytime'],
  // Exam analyses
  [
    'حصلت على 36 من 50 (72%). لأن درس أسلوب الشرط كان مُقيّمًا «أحتاج إلى مراجعة»، يقترح مُراكمة جلسة مراجعة 45 دقيقة غدًا ومراجعة ثانية بعد أسبوع.',
    'You scored 36/50 (72%). Because Conditional Clauses was rated "Needs revision", MORAKMA suggests a 45-minute revision session tomorrow and a follow-up in 7 days.',
  ],
  [
    'أداء ممتاز (90%)! احتفظ بمراجعة متباعدة خفيفة بعد أسبوعين لترسيخ الأشجار والعودية.',
    'Great score (90%)! Keep a light spaced review in two weeks to lock in Recursion & Trees.',
  ],
  // Initial demo chat messages
  [
    'جبت 36 من 50 في امتحان العربي، هل نعدّل جدول الأسبوع؟',
    'I scored 36/50 on my Arabic exam, should we adjust this week’s schedule?',
  ],
  [
    'متبقي لديك 142 ساعة خلال 20 يومًا (~4.8 ساعات يوميًا). وبما أن درس النحو يحتاج مراجعة، أقترح نقل 45 دقيقة من تدريبات البرمجة صباح الثلاثاء إلى مراجعة النحو، مع الحفاظ على حصة الخميس ويوم الراحة الجمعة.',
    'You have 142 hours remaining across 20 days (~4.8 hrs/day). Since Conditional Clauses needs revision, I suggest adding a 45-minute Grammar revision on Tuesday morning while keeping your Thursday class and Friday rest day.',
  ],
];

const AR_TO_EN = new Map<string, string>(BILINGUAL_PAIRS.map(([ar, en]) => [ar, en]));
const EN_TO_AR = new Map<string, string>(BILINGUAL_PAIRS.map(([ar, en]) => [en.toLowerCase(), ar]));

export function localizeDisplayText(text: string, lang: Language): string {
  if (!text) return text;
  const trimmed = text.trim();

  if (lang === 'en') {
    const exact = AR_TO_EN.get(trimmed);
    if (exact) return exact;

    let m = trimmed.match(/^وحدة البرمجة (\d+)$/);
    if (m) return `Programming Unit ${m[1]}`;

    m = trimmed.match(/^النحو والبلاغة (\d+)$/);
    if (m) return `Grammar & Rhetoric ${m[1]}`;

    m = trimmed.match(/^الأدب والنصوص (\d+)$/);
    if (m) return `Literature & Texts ${m[1]}`;

    m = trimmed.match(/^الحقبة التاريخية (\d+)$/);
    if (m) return `Historical Era ${m[1]}`;

    m = trimmed.match(/^الفصل التاريخي (\d+)$/);
    if (m) return `History Chapter ${m[1]}`;

    m = trimmed.match(/^مادة (\d+)$/);
    if (m) return `Subject ${m[1]}`;

    return text;
  }

  // Arabic mode: preserve Arabic untouched, translate known English seeds back to Arabic
  const exactAr = EN_TO_AR.get(trimmed.toLowerCase());
  if (exactAr) return exactAr;

  let m = trimmed.match(/^English Unit (\d+)$/i);
  if (m) return `وحدة الإنجليزي ${m[1]}`;

  m = trimmed.match(/^English Module (\d+)$/i);
  if (m) return `درس الإنجليزي ${m[1]}`;

  m = trimmed.match(/^Programming Unit (\d+)$/i);
  if (m) return `وحدة البرمجة ${m[1]}`;

  m = trimmed.match(/^Grammar & Rhetoric (\d+)$/i);
  if (m) return `النحو والبلاغة ${m[1]}`;

  m = trimmed.match(/^Literature & Texts (\d+)$/i);
  if (m) return `الأدب والنصوص ${m[1]}`;

  m = trimmed.match(/^Historical Era (\d+)$/i);
  if (m) return `الحقبة التاريخية ${m[1]}`;

  m = trimmed.match(/^History Chapter (\d+)$/i);
  if (m) return `الفصل التاريخي ${m[1]}`;

  m = trimmed.match(/^Subject (\d+)$/i);
  if (m) return `مادة ${m[1]}`;

  return text;
}

