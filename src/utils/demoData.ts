import { Language, WorkspaceData } from '../types/morakma';

export function createDemoWorkspace(): WorkspaceData {
  // Aligns with Nov 30, 2026 Stitch screens (Monday Nov 30 -> Dec 20 deadline)
  const subjects = [
    { id: 'subj_prog', name: 'برمجة', order: 0 },
    { id: 'subj_eng', name: 'إنجليزي', order: 1 },
    { id: 'subj_ar', name: 'عربي', order: 2 },
    { id: 'subj_hist', name: 'تاريخ', order: 3 },
  ];

  // 59 lessons total, 38 completed = 64%, remaining ~142 hrs
  const lessons: WorkspaceData['lessons'] = [];

  // Programming: 15 lessons, 12 completed, 3 remaining (~18 hrs)
  for (let i = 1; i <= 12; i++) {
    lessons.push({
      id: `l_prog_${i}`,
      subjectId: 'subj_prog',
      title: i === 1 ? 'مقدمة الخوارزميات' : `وحدة البرمجة ${i}`,
      difficulty: 'medium',
      size: 'medium',
      estimatedHours: 3.0,
      completedHours: 3.0,
      understanding: 'understood',
      completed: true,
      revisionStage: 2,
      nextRevisionDate: null,
    });
  }
  lessons.push(
    {
      id: 'l_prog_13',
      subjectId: 'subj_prog',
      title: 'الأشجار والعودية',
      difficulty: 'very_hard',
      size: 'long',
      estimatedHours: 4.5,
      completedHours: 0,
      understanding: 'needs_revision',
      completed: false,
      revisionStage: 1,
      nextRevisionDate: '2026-12-01',
    },
    {
      id: 'l_prog_14',
      subjectId: 'subj_prog',
      title: 'اجتياز المخططات (BFS/DFS)',
      difficulty: 'einstein',
      size: 'huge',
      estimatedHours: 6.0,
      completedHours: 0,
      understanding: 'unrated',
      completed: false,
      revisionStage: 0,
      nextRevisionDate: '2026-12-02',
    },
    {
      id: 'l_prog_15',
      subjectId: 'subj_prog',
      title: 'البرمجة الديناميكية المتقدمة',
      difficulty: 'einstein',
      size: 'huge',
      estimatedHours: 7.5,
      completedHours: 0,
      understanding: 'unrated',
      completed: false,
      revisionStage: 0,
      nextRevisionDate: null,
    }
  );

  // English: 20 lessons, 13 completed, 7 remaining (~35 hrs)
  for (let i = 1; i <= 13; i++) {
    lessons.push({
      id: `l_eng_${i}`,
      subjectId: 'subj_eng',
      title: i === 13 ? 'بنية المقال وأدوات الربط' : `English Unit ${i}`,
      difficulty: 'medium',
      size: 'medium',
      estimatedHours: 3.5,
      completedHours: 3.5,
      understanding: i === 13 ? 'needs_revision' : 'understood',
      completed: true,
      revisionStage: 1,
      nextRevisionDate: i === 13 ? '2026-12-01' : null,
    });
  }
  for (let i = 14; i <= 20; i++) {
    lessons.push({
      id: `l_eng_${i}`,
      subjectId: 'subj_eng',
      title: i === 14 ? 'تحليل النصوص الأدبية' : `English Module ${i}`,
      difficulty: i % 2 === 0 ? 'hard' : 'medium',
      size: 'long',
      estimatedHours: 5.0,
      completedHours: 0,
      understanding: 'unrated',
      completed: false,
      revisionStage: 0,
      nextRevisionDate: null,
    });
  }

  // Arabic: 12 lessons, 7 completed, 5 remaining (~41 hrs)
  for (let i = 1; i <= 7; i++) {
    lessons.push({
      id: `l_ar_${i}`,
      subjectId: 'subj_ar',
      title: i === 7 ? 'أسلوب الشرط' : `النحو والبلاغة ${i}`,
      difficulty: i === 7 ? 'easy' : 'medium',
      size: i === 7 ? 'small' : 'medium',
      estimatedHours: i === 7 ? 2.5 : 4.0,
      completedHours: i === 7 ? 2.5 : 4.0,
      understanding: i === 7 ? 'needs_revision' : 'understood',
      completed: true,
      revisionStage: 1,
      nextRevisionDate: '2026-11-30',
    });
  }
  for (let i = 8; i <= 12; i++) {
    lessons.push({
      id: `l_ar_${i}`,
      subjectId: 'subj_ar',
      title: i === 8 ? 'الاستعارة المكنية والتصريحية' : `الأدب والنصوص ${i}`,
      difficulty: 'hard',
      size: 'huge',
      estimatedHours: 8.2,
      completedHours: 0,
      understanding: 'unrated',
      completed: false,
      revisionStage: 0,
      nextRevisionDate: null,
    });
  }

  // History: 12 lessons, 6 completed, 6 remaining (~48 hrs)
  for (let i = 1; i <= 6; i++) {
    lessons.push({
      id: `l_hist_${i}`,
      subjectId: 'subj_hist',
      title: `الحقبة التاريخية ${i}`,
      difficulty: 'medium',
      size: 'medium',
      estimatedHours: 5.0,
      completedHours: 5.0,
      understanding: 'understood',
      completed: true,
      revisionStage: 2,
      nextRevisionDate: null,
    });
  }
  for (let i = 7; i <= 12; i++) {
    lessons.push({
      id: `l_hist_${i}`,
      subjectId: 'subj_hist',
      title: i === 7 ? 'تدريبات معاهدة 1945' : `الفصل التاريخي ${i}`,
      difficulty: 'hard',
      size: 'huge',
      estimatedHours: 8.0,
      completedHours: 0,
      understanding: 'unrated',
      completed: false,
      revisionStage: 0,
      nextRevisionDate: null,
    });
  }

  return {
    profile: {
      id: 'demo_youssef',
      name: 'محمد أحمد',
      email: 'mohamed@student.edu',
      academicStage: 'baccalaureate',
      streakCount: 12,
      lastStreakCompletedDate: '2026-11-29',
      backlogDaysCount: 0,
      onboardingCompleted: true,
    },
    subjects,
    lessons,
    availability: {
      dailyStudyHours: 5.0,
      preferredSlots: [
        { id: 'slot_morn', labelAr: 'الصباح (8 ص – 12 م)', labelEn: 'Morning (8 AM – 12 PM)', startTime: '08:00', endTime: '12:00', enabled: true },
        { id: 'slot_aft', labelAr: 'الظهيرة (2 م – 5 م)', labelEn: 'Afternoon (2 PM – 5 PM)', startTime: '14:00', endTime: '17:00', enabled: false },
        { id: 'slot_eve', labelAr: 'المساء (7 م – 10 م)', labelEn: 'Evening (7 PM – 10 PM)', startTime: '19:00', endTime: '22:00', enabled: true },
      ],
      studyDays: [0, 1, 2, 3, 4, 6],
      restDay: 5, // Friday
      planStartDate: '2026-11-30',
      planEndDate: '2026-12-20',
    },
    externalClasses: [
      { id: 'cls_eng_mon', subjectName: 'إنجليزي', dayOfWeek: 1, startTime: '16:00', endTime: '20:00' },
      { id: 'cls_eng_sun', subjectName: 'إنجليزي', dayOfWeek: 0, startTime: '16:00', endTime: '20:00' },
      { id: 'cls_prog_tue', subjectName: 'برمجة', dayOfWeek: 2, startTime: '17:00', endTime: '19:00' },
      { id: 'cls_ar_thu', subjectName: 'عربي', dayOfWeek: 4, startTime: '15:00', endTime: '18:00' },
    ],
    sessions: [
      {
        id: 'sess_1',
        date: '2026-11-30',
        startTime: '08:00',
        endTime: '08:45',
        durationMinutes: 45,
        subjectId: 'subj_eng',
        subjectName: 'إنجليزي',
        lessonId: 'l_eng_13',
        lessonTitle: 'أدوات ربط المقال',
        type: 'revision',
        completed: true,
        source: 'spaced_revision',
      },
      {
        id: 'sess_2',
        date: '2026-11-30',
        startTime: '09:30',
        endTime: '10:15',
        durationMinutes: 45,
        subjectId: 'subj_ar',
        subjectName: 'عربي',
        lessonId: 'l_ar_7',
        lessonTitle: 'أسلوب الشرط',
        type: 'revision',
        completed: false,
        source: 'spaced_revision',
      },
      {
        id: 'sess_3',
        date: '2026-11-30',
        startTime: '11:00',
        endTime: '12:30',
        durationMinutes: 90,
        subjectId: 'subj_prog',
        subjectName: 'برمجة',
        lessonId: 'l_prog_13',
        lessonTitle: 'الأشجار والعودية',
        type: 'study',
        completed: false,
        source: 'plan',
      },
      {
        id: 'sess_4',
        date: '2026-11-30',
        startTime: '14:00',
        endTime: '15:00',
        durationMinutes: 60,
        subjectId: 'subj_hist',
        subjectName: 'تاريخ',
        lessonId: 'l_hist_7',
        lessonTitle: 'تدريبات معاهدة 1945',
        type: 'practice',
        completed: false,
        source: 'plan',
      },
      {
        id: 'sess_5',
        date: '2026-12-01',
        startTime: '08:30',
        endTime: '10:00',
        durationMinutes: 90,
        subjectId: 'subj_prog',
        subjectName: 'برمجة',
        lessonId: 'l_prog_14',
        lessonTitle: 'اجتياز المخططات (BFS/DFS)',
        type: 'study',
        completed: false,
        source: 'plan',
      },
      {
        id: 'sess_6',
        date: '2026-12-01',
        startTime: '10:30',
        endTime: '11:30',
        durationMinutes: 60,
        subjectId: 'subj_eng',
        subjectName: 'إنجليزي',
        lessonId: 'l_eng_14',
        lessonTitle: 'تحليل النصوص الأدبية',
        type: 'study',
        completed: false,
        source: 'plan',
      },
      {
        id: 'sess_7',
        date: '2026-12-02',
        startTime: '09:00',
        endTime: '10:30',
        durationMinutes: 90,
        subjectId: 'subj_ar',
        subjectName: 'عربي',
        lessonId: 'l_ar_8',
        lessonTitle: 'الاستعارة المكنية والتصريحية',
        type: 'study',
        completed: false,
        source: 'plan',
      },
      {
        id: 'sess_8',
        date: '2026-12-03',
        startTime: '09:00',
        endTime: '10:30',
        durationMinutes: 90,
        subjectId: 'subj_hist',
        subjectName: 'تاريخ',
        lessonId: 'l_hist_8',
        lessonTitle: 'الفصل التاريخي 8',
        type: 'study',
        completed: false,
        source: 'plan',
      },
      {
        id: 'sess_9',
        date: '2026-12-05',
        startTime: '09:30',
        endTime: '11:00',
        durationMinutes: 90,
        subjectId: 'subj_prog',
        subjectName: 'برمجة',
        lessonId: 'l_prog_15',
        lessonTitle: 'البرمجة الديناميكية المتقدمة',
        type: 'study',
        completed: false,
        source: 'plan',
      },
    ],
    personalTasks: [
      { id: 'pt_1', title: 'الصلوات الخمس', time: 'طوال اليوم', date: '2026-11-30', completed: true },
      { id: 'pt_2', title: 'قراءة جزء من القرآن', time: '20:30', date: '2026-11-30', completed: false },
    ],
    exams: [
      {
        id: 'ex_1',
        subjectId: 'subj_ar',
        subjectName: 'عربي',
        date: '2026-11-28',
        score: 36,
        maxScore: 50,
        lessonIds: ['l_ar_7'],
        lessonNames: ['أسلوب الشرط', 'القراءة', 'الأدب'],
        aiAnalysis:
          'حصلت على 36 من 50 (72%). لأن درس أسلوب الشرط كان مُقيّمًا «أحتاج إلى مراجعة»، يقترح مُراكمة جلسة مراجعة 45 دقيقة غدًا ومراجعة ثانية بعد أسبوع.',
        suggestedRevisionLesson: 'أسلوب الشرط',
      },
      {
        id: 'ex_2',
        subjectId: 'subj_prog',
        subjectName: 'برمجة',
        date: '2026-11-21',
        score: 45,
        maxScore: 50,
        lessonIds: ['l_prog_13'],
        lessonNames: ['الأشجار والعودية', 'التعقيد'],
        aiAnalysis: 'أداء ممتاز (90%)! احتفظ بمراجعة متباعدة خفيفة بعد أسبوعين لترسيخ الأشجار والعودية.',
      },
      {
        id: 'ex_3',
        subjectId: 'subj_eng',
        subjectName: 'إنجليزي',
        date: '2026-11-14',
        score: 42,
        maxScore: 50,
        lessonIds: ['l_eng_13'],
        lessonNames: ['بنية المقال'],
      },
      {
        id: 'ex_4',
        subjectId: 'subj_hist',
        subjectName: 'تاريخ',
        date: '2026-11-07',
        score: 34,
        maxScore: 50,
        lessonIds: ['l_hist_6'],
        lessonNames: ['الحقبة المعاصرة'],
      },
    ],
    chatHistory: [
      {
        id: 'msg_1',
        role: 'user',
        text: 'جبت 36 من 50 في امتحان العربي، هل نعدّل جدول الأسبوع؟',
        timestamp: '10:05',
      },
      {
        id: 'msg_2',
        role: 'assistant',
        text: 'متبقي لديك 142 ساعة خلال 20 يومًا (~4.8 ساعات يوميًا). وبما أن درس النحو يحتاج مراجعة، أقترح نقل 45 دقيقة من تدريبات البرمجة صباح الثلاثاء إلى مراجعة النحو، مع الحفاظ على حصة الخميس ويوم الراحة الجمعة.',
        timestamp: '10:05',
        proposal: {
          id: 'prop_initial',
          titleAr: 'تعديل مقترح على الجدول',
          titleEn: 'Proposed Schedule Adjustment',
          descriptionAr: 'إضافة جلسة مراجعة للنحو (45 دقيقة) صباح الثلاثاء مع الحفاظ على يوم الراحة الجمعة.',
          descriptionEn: 'Add a 45-minute Arabic Grammar revision block on Tuesday morning while keeping Friday free.',
          actionType: 'add_revision',
          payload: {
            subjectName: 'عربي',
            lessonTitle: 'مراجعة النحو وأسلوب الشرط',
            durationMinutes: 45,
            targetDate: '2026-12-01',
            startTime: '07:30',
            endTime: '08:15',
          },
          status: 'pending',
        },
      },
    ],
    dismissedBannerIds: [],
    readNotificationIds: [],
    settings: {
      language: 'ar',
      theme: 'light',
      fontFamily: 'Cairo',
      fontSizePct: 100,
      showQuranVerse: true,
      notifications: {
        studyAndRevision: true,
        backlogAndAi: true,
        examsAndMilestones: true,
        reminderTime: '08:00',
      },
    },
    lastAiPlanSummary: {
      ar: 'لديك درس إنجليزي خارجي اليوم من 4 إلى 8 مساءً—خففنا مهام الصباح بمراجعة عربي خفيفة حتى لا يزدحم يومك.',
      en: 'You have an English class from 4:00 PM to 8:00 PM today—your morning is kept light for Arabic revision.',
    },
  };
}

export function createEmptyWorkspace(
  name: string,
  email: string,
  userId: string,
  language: Language = 'ar'
): WorkspaceData {
  return {
    profile: {
      id: userId,
      name,
      email,
      academicStage: 'baccalaureate',
      streakCount: 0,
      lastStreakCompletedDate: null,
      backlogDaysCount: 0,
      onboardingCompleted: false,
    },
    subjects:
      language === 'en'
        ? [
            { id: 'subj_1', name: 'Programming', order: 0 },
            { id: 'subj_2', name: 'English', order: 1 },
            { id: 'subj_3', name: 'Arabic', order: 2 },
            { id: 'subj_4', name: 'History', order: 3 },
          ]
        : [
            { id: 'subj_1', name: 'برمجة', order: 0 },
            { id: 'subj_2', name: 'إنجليزي', order: 1 },
            { id: 'subj_3', name: 'عربي', order: 2 },
            { id: 'subj_4', name: 'تاريخ', order: 3 },
          ],
    lessons: [],
    availability: {
      dailyStudyHours: 4.5,
      preferredSlots: [
        { id: 'slot_morn', labelAr: 'الصباح (8 ص – 12 م)', labelEn: 'Morning (8 AM – 12 PM)', startTime: '08:00', endTime: '12:00', enabled: true },
        { id: 'slot_aft', labelAr: 'الظهيرة (2 م – 5 م)', labelEn: 'Afternoon (2 PM – 5 PM)', startTime: '14:00', endTime: '17:00', enabled: false },
        { id: 'slot_eve', labelAr: 'المساء (7 م – 10 م)', labelEn: 'Evening (7 PM – 10 PM)', startTime: '19:00', endTime: '22:00', enabled: true },
      ],
      studyDays: [0, 1, 2, 3, 4, 6],
      restDay: 5,
      planStartDate: '2026-11-30',
      planEndDate: '2026-12-20',
    },
    externalClasses: [],
    sessions: [],
    personalTasks: [],
    exams: [],
    chatHistory: [],
    dismissedBannerIds: [],
    readNotificationIds: [],
    settings: {
      language,
      theme: 'light',
      fontFamily: 'Cairo',
      fontSizePct: 100,
      showQuranVerse: true,
      notifications: {
        studyAndRevision: true,
        backlogAndAi: true,
        examsAndMilestones: true,
        reminderTime: '08:00',
      },
    },
  };
}
