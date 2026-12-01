import React, { useMemo, useState } from 'react';
import {
  AcademicStage,
  DifficultyLevel,
  ExternalClass,
  Language,
  Lesson,
  LessonSize,
  UnderstandingLevel,
  WorkspaceData,
} from '../types/morakma';
import { api } from '../utils/api';
import {
  getDifficultyLabel,
  getSizeLabel,
  getStageLabel,
  getUnderstandingLabel,
  getWeekdayName,
  localizeDisplayText,
  STAGE_LIMITS,
} from '../utils/i18n';
import {
  calculatePlanFeasibility,
  estimateLessonHours,
  generateSmartSchedule,
  getTodayISO,
} from '../utils/planner';
import { MaterialIcon } from './MaterialIcon';

interface OnboardingWizardProps {
  workspace: WorkspaceData;
  initialStep?: 1 | 2 | 3;
  onUpdateWorkspace: (next: WorkspaceData) => void;
  onFinish: () => void;
  onCancel?: () => void;
}

const DEFAULT_AR = ['برمجة', 'إنجليزي', 'عربي', 'تاريخ', 'رياضيات', 'فيزياء', 'كيمياء', 'أحياء', 'فلسفة', 'اقتصاد', 'جغرافيا', 'علوم'];
const DEFAULT_EN = ['Programming', 'English', 'Arabic', 'History', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Philosophy', 'Economics', 'Geography', 'Science'];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  workspace,
  initialStep = 1,
  onUpdateWorkspace,
  onFinish,
  onCancel,
}) => {
  const lang: Language = workspace.settings.language;
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);

  // Step 2: Lesson inline form state
  const [openLessonSubjectId, setOpenLessonSubjectId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonDiff, setLessonDiff] = useState<DifficultyLevel>('hard');
  const [lessonSize, setLessonSize] = useState<LessonSize>('medium');
  const [lessonHours, setLessonHours] = useState<number>(3.5);
  const [lessonUnder, setLessonUnder] = useState<UnderstandingLevel>('unrated');

  // Step 3: External class form & AI analysis state
  const [showAddClass, setShowAddClass] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [classSubject, setClassSubject] = useState(workspace.subjects[0]?.name || '');
  const [classDay, setClassDay] = useState<number>(0);
  const [classStart, setClassStart] = useState('16:00');
  const [classEnd, setClassEnd] = useState('20:00');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const stage = workspace.profile.academicStage;
  const stageLimit = STAGE_LIMITS[stage];

  const feasibility = useMemo(
    () =>
      calculatePlanFeasibility(
        workspace.lessons,
        workspace.availability,
        workspace.externalClasses,
        getTodayISO()
      ),
    [workspace.lessons, workspace.availability, workspace.externalClasses]
  );

  // --- Step 1 handlers ---
  const handleSelectStage = (nextStage: AcademicStage) => {
    const lim = STAGE_LIMITS[nextStage];
    const trimmedSubjects = workspace.subjects.slice(0, lim.max);
    onUpdateWorkspace({
      ...workspace,
      profile: { ...workspace.profile, academicStage: nextStage },
      subjects: trimmedSubjects,
    });
  };

  const handleChangeSubjectCount = (delta: number) => {
    const nextCount = Math.min(stageLimit.max, Math.max(stageLimit.min, workspace.subjects.length + delta));
    if (nextCount === workspace.subjects.length) return;
    let nextSubjects = [...workspace.subjects];
    if (nextCount > nextSubjects.length) {
      for (let i = nextSubjects.length; i < nextCount; i++) {
        nextSubjects.push({
          id: `subj_${Date.now()}_${i}`,
          name: lang === 'ar' ? DEFAULT_AR[i] || `مادة ${i + 1}` : DEFAULT_EN[i] || `Subject ${i + 1}`,
          order: i,
        });
      }
    } else {
      nextSubjects = nextSubjects.slice(0, nextCount);
    }
    onUpdateWorkspace({ ...workspace, subjects: nextSubjects });
  };

  const handleRenameSubject = (id: string, name: string) => {
    onUpdateWorkspace({
      ...workspace,
      subjects: workspace.subjects.map((s) => (s.id === id ? { ...s, name } : s)),
    });
  };

  // --- Step 2 handlers ---
  const openNewLessonForm = (subjectId: string) => {
    setOpenLessonSubjectId(subjectId);
    setEditingLessonId(null);
    setLessonTitle('');
    setLessonDiff('hard');
    setLessonSize('medium');
    setLessonHours(estimateLessonHours('hard', 'medium'));
    setLessonUnder('unrated');
  };

  const openEditLessonForm = (lesson: Lesson) => {
    setOpenLessonSubjectId(lesson.subjectId);
    setEditingLessonId(lesson.id);
    setLessonTitle(lesson.title);
    setLessonDiff(lesson.difficulty);
    setLessonSize(lesson.size);
    setLessonHours(lesson.estimatedHours);
    setLessonUnder(lesson.understanding);
  };

  const handleSaveLesson = (e: React.FormEvent, subjectId: string) => {
    e.preventDefault();
    if (!lessonTitle.trim()) return;
    const subjLessons = workspace.lessons.filter((l) => l.subjectId === subjectId);
    if (!editingLessonId && subjLessons.length >= 50) return;

    if (editingLessonId) {
      onUpdateWorkspace({
        ...workspace,
        lessons: workspace.lessons.map((l) =>
          l.id === editingLessonId
            ? {
                ...l,
                title: lessonTitle.trim(),
                difficulty: lessonDiff,
                size: lessonSize,
                estimatedHours: Math.max(0.5, lessonHours),
                understanding: lessonUnder,
              }
            : l
        ),
      });
    } else {
      const newLesson: Lesson = {
        id: `lesson_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        subjectId,
        title: lessonTitle.trim(),
        difficulty: lessonDiff,
        size: lessonSize,
        estimatedHours: Math.max(0.5, lessonHours),
        completedHours: 0,
        understanding: lessonUnder,
        completed: false,
        revisionStage: 0,
        nextRevisionDate: null,
      };
      onUpdateWorkspace({
        ...workspace,
        lessons: [...workspace.lessons, newLesson],
      });
    }
    setOpenLessonSubjectId(null);
    setEditingLessonId(null);
  };

  const handleDeleteLesson = (lessonId: string) => {
    onUpdateWorkspace({
      ...workspace,
      lessons: workspace.lessons.filter((l) => l.id !== lessonId),
      sessions: workspace.sessions.filter((s) => s.lessonId !== lessonId),
    });
  };

  // --- Step 3 handlers ---
  const handleToggleSlot = (slotId: string) => {
    onUpdateWorkspace({
      ...workspace,
      availability: {
        ...workspace.availability,
        preferredSlots: workspace.availability.preferredSlots.map((s) =>
          s.id === slotId ? { ...s, enabled: !s.enabled } : s
        ),
      },
    });
  };

  const handleSelectRestDay = (dow: number) => {
    onUpdateWorkspace({
      ...workspace,
      availability: {
        ...workspace.availability,
        restDay: dow,
        studyDays: [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== dow),
      },
    });
  };

  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!classSubject.trim()) return;
    if (editingClassId) {
      onUpdateWorkspace({
        ...workspace,
        externalClasses: workspace.externalClasses.map((c) =>
          c.id === editingClassId
            ? { ...c, subjectName: classSubject.trim(), dayOfWeek: classDay, startTime: classStart, endTime: classEnd }
            : c
        ),
      });
    } else {
      const newCls: ExternalClass = {
        id: `cls_${Date.now()}`,
        subjectName: classSubject.trim(),
        dayOfWeek: classDay,
        startTime: classStart,
        endTime: classEnd,
      };
      onUpdateWorkspace({
        ...workspace,
        externalClasses: [...workspace.externalClasses, newCls],
      });
    }
    setShowAddClass(false);
    setEditingClassId(null);
  };

  const handleDeleteClass = (id: string) => {
    onUpdateWorkspace({
      ...workspace,
      externalClasses: workspace.externalClasses.filter((c) => c.id !== id),
    });
  };

  const handleRunAiEstimate = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.analyzePlan(workspace);
      setAiAdvice(res.planAnalysis);
      onUpdateWorkspace({
        ...workspace,
        lastAiPlanSummary: {
          ar: lang === 'ar' ? res.dailyNote : workspace.lastAiPlanSummary?.ar || '',
          en: lang === 'en' ? res.dailyNote : workspace.lastAiPlanSummary?.en || '',
        },
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI analysis failed');
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerateSchedule = () => {
    const newSessions = generateSmartSchedule(
      workspace.subjects,
      workspace.lessons,
      workspace.availability,
      workspace.externalClasses,
      workspace.sessions,
      workspace.availability.planStartDate || getTodayISO(),
      14
    );
    onUpdateWorkspace({
      ...workspace,
      profile: { ...workspace.profile, onboardingCompleted: true },
      sessions: newSessions,
    });
    onFinish();
  };

  const stepTitles: Record<1 | 2 | 3, string> = {
    1: lang === 'ar' ? 'إعداد المنهج لأول مرة' : 'Initial Syllabus Setup',
    2: lang === 'ar' ? 'الدروس والتقييم' : 'Lessons & Evaluation',
    3: lang === 'ar' ? 'أوقات المذاكرة والدروس' : 'Study Time & Classes',
  };

  const diffBadgeClass = (d: DifficultyLevel) => {
    if (d === 'easy') return 'bg-success-container text-on-success-container';
    if (d === 'very_hard') return 'bg-warning-container text-on-warning-container';
    if (d === 'einstein') return 'bg-light-error-container text-light-on-error-container';
    return 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';
  };

  return (
    <div className="min-h-screen w-full flex flex-col max-w-md mx-auto overflow-x-hidden bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-page-margin py-gutter-md flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3);
              else if (onCancel) onCancel();
            }}
            aria-label={lang === 'ar' ? 'رجوع' : 'Go back'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <MaterialIcon name={lang === 'ar' ? 'arrow_forward' : 'arrow_back'} className="text-[20px]" />
          </button>
          <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate">
            {stepTitles[step]}
          </span>
          <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary shrink-0">
            {step} / 3
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
          <div
            className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-200"
            style={{ width: `${Math.round((step / 3) * 100)}%` }}
          />
        </div>
      </header>

      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-xl">
        {step === 1 && (
          <>
            <section className="flex flex-col gap-gutter-md">
              <div>
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {lang === 'ar' ? '1. المرحلة الدراسية' : '1. Academic Stage'}
                </h1>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar'
                    ? 'تحدد الحد الأقصى لعدد المواد وإعدادات التخطيط.'
                    : 'Determines your subject limit and planning defaults.'}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-gutter-sm" role="radiogroup">
                {(['preparatory', 'baccalaureate', 'highschool', 'university'] as AcademicStage[]).map((st) => {
                  const selected = stage === st;
                  const lim = STAGE_LIMITS[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectStage(st)}
                      className={`rounded-lg p-gutter-md flex items-center justify-between cursor-pointer transition-colors ${
                        lang === 'ar' ? 'text-right' : 'text-left'
                      } ${
                        selected
                          ? 'bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 border-2 border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/50'
                      }`}
                    >
                      <div>
                        <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                          {getStageLabel(st, lang)}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {lang === 'ar'
                            ? `من مادة واحدة إلى ${lim.max} ${lim.max > 10 ? 'مادة' : 'مواد'}`
                            : `1–${lim.max} subjects`}
                        </span>
                      </div>
                      <MaterialIcon
                        name={selected ? 'check_circle' : 'radio_button_unchecked'}
                        filled={selected}
                        className={`text-[20px] ${
                          selected
                            ? 'text-light-primary dark:text-dark-primary'
                            : 'text-light-outline-variant dark:text-dark-outline-variant'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {lang === 'ar' ? '2. عدد المواد' : '2. Number of Subjects'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar'
                    ? `${getStageLabel(stage, 'ar')} تسمح من 1 إلى ${stageLimit.max} ${stageLimit.max > 10 ? 'مادة' : 'مواد'}`
                    : `${getStageLabel(stage, 'en')} allows 1 to ${stageLimit.max} subjects`}
                </p>
              </div>
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleChangeSubjectCount(-1)}
                  aria-label={lang === 'ar' ? 'تقليل عدد المواد' : 'Decrease subjects'}
                  className="w-11 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer"
                >
                  <MaterialIcon name="remove" className="text-[20px]" />
                </button>
                <div className="flex flex-col items-center">
                  <span className="font-mono text-mono-lg tabular-nums text-light-primary dark:text-dark-primary">
                    {workspace.subjects.length}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'مواد' : 'Subjects'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleChangeSubjectCount(1)}
                  aria-label={lang === 'ar' ? 'زيادة عدد المواد' : 'Increase subjects'}
                  className="w-11 h-11 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface flex items-center justify-center cursor-pointer"
                >
                  <MaterialIcon name="add" className="text-[20px]" />
                </button>
              </div>
            </section>

            <section className="flex flex-col gap-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {lang === 'ar' ? '3. أسماء المواد' : '3. Name Your Subjects'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar'
                    ? 'اكتب اسم كل مادة بنفسك—ستضيف الدروس في الخطوة التالية.'
                    : 'Enter each subject name—you will add lessons in the next step.'}
                </p>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                {workspace.subjects.map((subj, idx) => (
                  <label key={subj.id} className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {lang === 'ar' ? `المادة ${idx + 1}` : `Subject ${idx + 1}`}
                    </span>
                    <input
                      type="text"
                      value={localizeDisplayText(subj.name, lang)}
                      onChange={(e) => handleRenameSubject(subj.id, e.target.value)}
                      placeholder={lang === 'ar' ? 'اكتب اسم المادة' : 'Subject name'}
                      className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary"
                    />
                  </label>
                ))}
              </div>
            </section>
          </>
        )}

        {step === 2 && (
          <>
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'قيّم دروسك بنفسك' : 'Rate Your Lessons'}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {lang === 'ar'
                  ? 'الصعوبة والحجم تقييم شخصي بالكامل—يعتمد عليه الذكاء الاصطناعي لحساب الوقت والأولويات.'
                  : 'Difficulty and size are your personal ratings—MORAKMA uses them to estimate study time and priorities.'}
              </p>
            </div>

            {workspace.subjects.map((subj) => {
              const subjLessons = workspace.lessons.filter((l) => l.subjectId === subj.id);
              const isFormOpen = openLessonSubjectId === subj.id;
              return (
                <section key={subj.id} className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div>
                      <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                        {localizeDisplayText(subj.name, lang)}
                      </h2>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {lang === 'ar'
                          ? `${subjLessons.length} من 50 درسًا مضافًا`
                          : `${subjLessons.length} of 50 lessons added`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openNewLessonForm(subj.id)}
                      disabled={subjLessons.length >= 50}
                      className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-md min-h-[40px] cursor-pointer"
                    >
                      <MaterialIcon name="add" className="text-[16px]" />
                      <span>{lang === 'ar' ? 'إضافة درس' : 'Add Lesson'}</span>
                    </button>
                  </div>

                  {isFormOpen && (
                    <form
                      onSubmit={(e) => handleSaveLesson(e, subj.id)}
                      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <input
                        type="text"
                        required
                        value={lessonTitle}
                        onChange={(e) => setLessonTitle(e.target.value)}
                        placeholder={lang === 'ar' ? 'اسم الدرس (مثال: البرمجة الديناميكية)' : 'Lesson title'}
                        className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                      />
                      <div className="grid grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {lang === 'ar' ? 'الصعوبة' : 'Difficulty'}
                          </span>
                          <select
                            value={lessonDiff}
                            onChange={(e) => {
                              const d = e.target.value as DifficultyLevel;
                              setLessonDiff(d);
                              setLessonHours(estimateLessonHours(d, lessonSize));
                            }}
                            className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          >
                            {(['easy', 'medium', 'hard', 'very_hard', 'einstein'] as DifficultyLevel[]).map((d) => (
                              <option key={d} value={d}>
                                {getDifficultyLabel(d, lang)}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {lang === 'ar' ? 'الحجم' : 'Size'}
                          </span>
                          <select
                            value={lessonSize}
                            onChange={(e) => {
                              const sz = e.target.value as LessonSize;
                              setLessonSize(sz);
                              setLessonHours(estimateLessonHours(lessonDiff, sz));
                            }}
                            className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          >
                            {(['small', 'medium', 'long', 'huge'] as LessonSize[]).map((sz) => (
                              <option key={sz} value={sz}>
                                {getSizeLabel(sz, lang)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-gutter-sm">
                        <label className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {lang === 'ar' ? 'الوقت التقديري (ساعة)' : 'Est. Hours'}
                          </span>
                          <input
                            type="number"
                            step="0.5"
                            min="0.5"
                            max="40"
                            value={lessonHours}
                            onChange={(e) => setLessonHours(Number(e.target.value) || 1)}
                            className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface"
                          />
                        </label>
                        <label className="flex flex-col gap-gutter-xs">
                          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {lang === 'ar' ? 'مستوى الفهم' : 'Understanding'}
                          </span>
                          <select
                            value={lessonUnder}
                            onChange={(e) => setLessonUnder(e.target.value as UnderstandingLevel)}
                            className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                          >
                            {(['unrated', 'understood', 'needs_revision', 'not_understood'] as UnderstandingLevel[]).map(
                              (u) => (
                                <option key={u} value={u}>
                                  {getUnderstandingLabel(u, lang)}
                                </option>
                              )
                            )}
                          </select>
                        </label>
                      </div>

                      <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
                        <button
                          type="button"
                          onClick={() => setOpenLessonSubjectId(null)}
                          className="px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="submit"
                          className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                        >
                          {lang === 'ar' ? 'حفظ الدرس' : 'Save Lesson'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex flex-col gap-gutter-sm">
                    {subjLessons.length === 0 ? (
                      <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-md text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {lang === 'ar'
                          ? 'لم تُضف دروسًا بعد في هذه المادة.'
                          : 'No lessons added for this subject yet.'}
                      </div>
                    ) : (
                      subjLessons.map((lesson) => (
                        <article
                          key={lesson.id}
                          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
                        >
                          <div className="flex items-start justify-between gap-gutter-sm">
                            <div className="min-w-0">
                              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                                {localizeDisplayText(lesson.title, lang)}
                              </h3>
                              <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {lang === 'ar' ? `تقدير: ${lesson.estimatedHours} ساعة` : `Est. ${lesson.estimatedHours} hrs`}
                              </span>
                            </div>
                            <div className="flex items-center gap-gutter-xs shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditLessonForm(lesson)}
                                aria-label={lang === 'ar' ? 'تعديل الدرس' : 'Edit lesson'}
                                className="p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary cursor-pointer"
                              >
                                <MaterialIcon name="edit" className="text-[18px]" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLesson(lesson.id)}
                                aria-label={lang === 'ar' ? 'حذف الدرس' : 'Delete lesson'}
                                className="p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error cursor-pointer"
                              >
                                <MaterialIcon name="delete" className="text-[18px]" />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            <span className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${diffBadgeClass(lesson.difficulty)}`}>
                              {getDifficultyLabel(lesson.difficulty, lang)}
                            </span>
                            <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md">
                              {getSizeLabel(lesson.size, lang)}
                            </span>
                            {lesson.understanding !== 'unrated' && (
                              <span
                                className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${
                                  lesson.understanding === 'understood'
                                    ? 'bg-success-container text-on-success-container'
                                    : 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                                }`}
                              >
                                {getUnderstandingLabel(lesson.understanding, lang)}
                              </span>
                            )}
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </>
        )}

        {step === 3 && (
          <>
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'حدد وقتك المتاح' : 'Set Your Availability'}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                {lang === 'ar'
                  ? 'مُراكمة يوزع المهام داخل فتراتك المتاحة ويحمي يوم راحتك الأسبوعي.'
                  : 'MORAKMA schedules around your external classes and protects your weekly rest day.'}
              </p>
            </div>

            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {lang === 'ar' ? 'ساعات المذاكرة يوميًا' : 'Daily Study Hours'}
                </h2>
                <span className="font-mono text-mono-lg tabular-nums text-light-primary dark:text-dark-primary">
                  {workspace.availability.dailyStudyHours} {lang === 'ar' ? 'س' : 'hrs'}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-gutter-xs">
                {[3.0, 4.5, 5.0, 6.5].map((h) => {
                  const active = workspace.availability.dailyStudyHours === h;
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() =>
                        onUpdateWorkspace({
                          ...workspace,
                          availability: { ...workspace.availability, dailyStudyHours: h },
                        })
                      }
                      className={`py-gutter-sm rounded-md font-mono text-mono-md tabular-nums min-h-[40px] cursor-pointer ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {h}h
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'الفترات المتاحة خلال اليوم' : 'Preferred Time Slots'}
                </span>
                <div className="flex flex-wrap gap-gutter-xs">
                  {workspace.availability.preferredSlots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => handleToggleSlot(slot.id)}
                      className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md min-h-[36px] cursor-pointer ${
                        slot.enabled
                          ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {lang === 'ar' ? slot.labelAr : slot.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {lang === 'ar' ? 'يوم الراحة الأسبوعي' : 'Weekly Rest Day'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'لا تُجدول مهام دراسية في هذا اليوم' : 'No study blocks are scheduled on this day'}
                  </p>
                </div>
                <MaterialIcon name="self_improvement" className="text-[20px] text-light-primary dark:text-dark-primary" />
              </div>
              <div className="grid grid-cols-7 gap-gutter-xs">
                {[0, 1, 2, 3, 4, 5, 6].map((dow) => {
                  const active = workspace.availability.restDay === dow;
                  return (
                    <button
                      key={dow}
                      type="button"
                      onClick={() => handleSelectRestDay(dow)}
                      className={`py-gutter-xs rounded-md font-label text-label-md min-h-[40px] cursor-pointer ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {getWeekdayName(dow, lang, true)}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {lang === 'ar' ? 'مواعيد دروسي' : 'My Classes'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'تُستبعد تلقائيًا من المذاكرة الذاتية' : 'Automatically blocked from self-study'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingClassId(null);
                    setClassSubject(workspace.subjects[0]?.name || '');
                    setShowAddClass((v) => !v);
                  }}
                  className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-md min-h-[40px] cursor-pointer"
                >
                  <MaterialIcon name="add" className="text-[16px]" />
                  <span>{lang === 'ar' ? 'إضافة موعد' : 'Add Class'}</span>
                </button>
              </div>

              {showAddClass && (
                <form
                  onSubmit={handleSaveClass}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
                >
                  <input
                    type="text"
                    required
                    value={classSubject}
                    onChange={(e) => setClassSubject(e.target.value)}
                    placeholder={lang === 'ar' ? 'المادة أو الدرس' : 'Subject or class name'}
                    className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                  />
                  <div className="grid grid-cols-3 gap-gutter-xs">
                    <select
                      value={classDay}
                      onChange={(e) => setClassDay(Number(e.target.value))}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-body text-body-sm"
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                        <option key={d} value={d}>
                          {getWeekdayName(d, lang)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      value={classStart}
                      onChange={(e) => setClassStart(e.target.value)}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-xs py-gutter-sm font-mono text-mono-md"
                    />
                    <input
                      type="time"
                      value={classEnd}
                      onChange={(e) => setClassEnd(e.target.value)}
                      className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-xs py-gutter-sm font-mono text-mono-md"
                    />
                  </div>
                  <div className="flex justify-end gap-gutter-sm">
                    <button
                      type="button"
                      onClick={() => setShowAddClass(false)}
                      className="px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface-variant cursor-pointer"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                    >
                      {lang === 'ar' ? 'حفظ' : 'Save'}
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-col gap-gutter-sm">
                {workspace.externalClasses.map((cls) => (
                  <div
                    key={cls.id}
                    className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center justify-between gap-gutter-md"
                  >
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <div className="w-10 h-10 rounded-md bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container flex items-center justify-center shrink-0">
                        <MaterialIcon name="school" className="text-[20px]" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {localizeDisplayText(cls.subjectName, lang)}
                        </h3>
                        <p className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {getWeekdayName(cls.dayOfWeek, lang)} · {cls.startTime} – {cls.endTime}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClassId(cls.id);
                          setClassSubject(cls.subjectName);
                          setClassDay(cls.dayOfWeek);
                          setClassStart(cls.startTime);
                          setClassEnd(cls.endTime);
                          setShowAddClass(true);
                        }}
                        aria-label={lang === 'ar' ? 'تعديل الموعد' : 'Edit class'}
                        className="p-gutter-xs text-light-on-surface-variant hover:text-light-primary cursor-pointer"
                      >
                        <MaterialIcon name="edit" className="text-[18px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClass(cls.id)}
                        aria-label={lang === 'ar' ? 'حذف الموعد' : 'Delete class'}
                        className="p-gutter-xs text-light-on-surface-variant hover:text-light-error cursor-pointer"
                      >
                        <MaterialIcon name="delete" className="text-[18px]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'الموعد النهائي للمنهج' : 'Target Completion Date'}
              </h2>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'بداية الخطة' : 'Start Date'}
                  </span>
                  <input
                    type="date"
                    value={workspace.availability.planStartDate}
                    onChange={(e) =>
                      onUpdateWorkspace({
                        ...workspace,
                        availability: { ...workspace.availability, planStartDate: e.target.value },
                      })
                    }
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-mono text-mono-md"
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'النهاية المستهدفة' : 'Target End'}
                  </span>
                  <input
                    type="date"
                    value={workspace.availability.planEndDate}
                    onChange={(e) =>
                      onUpdateWorkspace({
                        ...workspace,
                        availability: { ...workspace.availability, planEndDate: e.target.value },
                      })
                    }
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-mono text-mono-md"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-gutter-xs text-center">
                <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-sm">
                  <span className="font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface block">
                    {feasibility.studyHoursNeeded}h
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'فهم وشرح' : 'Study'}
                  </span>
                </div>
                <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-sm">
                  <span className="font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface block">
                    {feasibility.practiceHoursNeeded}h
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'حل وتدريب' : 'Practice'}
                  </span>
                </div>
                <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-sm">
                  <span className="font-mono text-mono-md tabular-nums text-light-on-surface dark:text-dark-on-surface block">
                    {feasibility.revisionHoursNeeded}h
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'مراجعة' : 'Revision'}
                  </span>
                </div>
              </div>

              <div
                role="alert"
                className={`flex items-start gap-gutter-sm p-gutter-md rounded-lg ${
                  feasibility.isFeasible
                    ? 'bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 text-light-on-secondary-container dark:text-dark-on-secondary-container'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                <MaterialIcon name="auto_awesome" className="text-[18px] shrink-0 mt-0.5 text-light-primary dark:text-dark-primary" />
                <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                  <p className="font-body text-body-sm text-pretty">
                    {aiAdvice
                      ? aiAdvice
                      : feasibility.isFeasible
                      ? lang === 'ar'
                        ? `تقدير المنهج: ${feasibility.totalRemainingHours} ساعة متبقية خلال ${feasibility.daysLeft} يومًا (معدل موصى به ~${feasibility.recommendedDailyHours} س/يوم). تقدير قابل للتغيير حسب سرعتك الفعلية.`
                        : `Estimate: ${feasibility.totalRemainingHours} study hours needed across ${feasibility.totalLessons} lessons (~${feasibility.recommendedDailyHours} hrs/day keeps your rest day free).`
                      : lang === 'ar'
                      ? `تنبيه واقعي: الوقت المطلوب (${feasibility.totalRemainingHours} ساعة) يتجاوز الوقت المتاح (${feasibility.totalAvailableHours} ساعة) بعجز ${feasibility.deficitHours} ساعة. يُنصح برفع ساعات اليوم إلى ${feasibility.recommendedDailyHours} س أو تمديد الموعد النهائي.`
                      : `Honest Deficit Check: Remaining study (${feasibility.totalRemainingHours}h) exceeds available capacity (${feasibility.totalAvailableHours}h) by ${feasibility.deficitHours}h. Increase pace to ${feasibility.recommendedDailyHours}h/day or extend deadline.`}
                  </p>
                  {aiError && <p className="font-body text-body-sm text-light-error">{aiError}</p>}
                  <button
                    type="button"
                    onClick={handleRunAiEstimate}
                    disabled={aiLoading}
                    className="self-start font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                  >
                    {aiLoading
                      ? lang === 'ar'
                        ? 'جاري التحليل بالذكاء الاصطناعي...'
                        : 'Analyzing with MORAKMA AI...'
                      : lang === 'ar'
                      ? 'تحليل ذكي مفصّل بالذكاء الاصطناعي'
                      : 'Get Deep AI Plan Analysis'}
                  </button>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="mt-auto bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-page-margin py-gutter-md">
        {step < 3 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
          >
            <span>
              {step === 1
                ? lang === 'ar'
                  ? 'تم — إضافة الدروس'
                  : 'Done — Add Lessons'
                : lang === 'ar'
                ? 'التالي: أوقات المذاكرة والدروس'
                : 'Next: Study Time & Classes'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleGenerateSchedule}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
          >
            <MaterialIcon name="auto_awesome" className="text-[18px]" />
            <span>
              {lang === 'ar' ? 'اعتماد الخطة وإنشاء الجدول' : 'Generate My Smart Schedule'}
            </span>
          </button>
        )}
      </footer>
    </div>
  );
};
