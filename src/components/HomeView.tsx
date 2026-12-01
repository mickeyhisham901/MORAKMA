import React from 'react';
import { Language, WorkspaceData } from '../types/morakma';
import { formatShortDate, getSessionTypeLabel, localizeDisplayText, T } from '../utils/i18n';
import { calculatePlanFeasibility, formatDurationText, getTodayISO } from '../utils/planner';
import { MaterialIcon } from './MaterialIcon';

interface HomeViewProps {
  workspace: WorkspaceData;
  onToggleSession: (sessionId: string) => void;
  onDismissBanner: (bannerId: string) => void;
  onNavigateTasks: () => void;
  onNavigateSetup: (step: 1 | 2 | 3) => void;
  onNavigateSchedule: () => void;
  onCompleteRevisionLesson: (lessonId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  workspace,
  onToggleSession,
  onDismissBanner,
  onNavigateTasks,
  onNavigateSetup,
  onNavigateSchedule,
  onCompleteRevisionLesson,
}) => {
  const lang: Language = workspace.settings.language;
  const todayISO = getTodayISO();
  const feas = calculatePlanFeasibility(workspace.lessons, workspace.availability, workspace.externalClasses, todayISO);

  const upcomingTasks = workspace.sessions
    .filter((s) => s.date >= todayISO && !s.completed)
    .slice(0, 3);

  const upcomingRevisions = workspace.lessons
    .filter((l) => l.nextRevisionDate || l.understanding === 'needs_revision' || l.understanding === 'not_understood')
    .slice(0, 3);

  const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));

  const rawAiEn = workspace.lastAiPlanSummary?.en;
  const rawAiAr = workspace.lastAiPlanSummary?.ar;
  const hasArabicScript = (s?: string) => Boolean(s && /[\u0600-\u06FF]/.test(s));
  const aiNote =
    lang === 'ar'
      ? rawAiAr || 'خطة مُراكمة متوازنة حسب مواعيد دروسك الخارجية وساعاتك المتاحة.'
      : rawAiEn && !hasArabicScript(rawAiEn)
      ? rawAiEn
      : 'Your MORAKMA schedule is balanced around your external classes and daily availability.';

  const showBanner = !workspace.dismissedBannerIds.includes('home_ai_note');

  const chipColors = (type: 'study' | 'practice' | 'revision') => {
    if (type === 'revision') return 'bg-warning-container text-on-warning-container';
    if (type === 'practice') return 'bg-success-container text-on-success-container';
    return 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* 1. Syllabus Progress Card */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-start justify-between gap-gutter-sm">
          <div>
            <h1 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {T.syllabusProgress[lang]}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar'
                ? `تم إنجاز ${feas.completedLessons} من أصل ${feas.totalLessons} درسًا`
                : `${feas.completedLessons} of ${feas.totalLessons} lessons completed`}
            </p>
          </div>
          <span className="font-mono text-mono-lg tabular-nums text-light-primary dark:text-dark-primary">
            {feas.completionPct}%
          </span>
        </header>

        <div
          className="w-full h-2.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden"
          role="progressbar"
          aria-valuenow={feas.completionPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-200"
            style={{ width: `${feas.completionPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-gutter-md pt-gutter-xs">
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-md flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <MaterialIcon name="event" className="text-[16px]" />
              <span className="font-label text-label-md">{T.targetDeadline[lang]}</span>
            </div>
            <span className="font-mono text-mono-lg tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {feas.daysLeft} {lang === 'ar' ? 'يوم' : 'days'}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar'
                ? `ينتهي ${formatShortDate(workspace.availability.planEndDate, 'ar')}`
                : `Ends ${formatShortDate(workspace.availability.planEndDate, 'en')}`}
            </span>
          </div>

          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-md flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <MaterialIcon name="hourglass_top" className="text-[16px]" />
              <span className="font-label text-label-md">{T.remainingStudy[lang]}</span>
            </div>
            <span className="font-mono text-mono-lg tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {feas.totalRemainingHours} {lang === 'ar' ? 'ساعة' : 'hrs'}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar'
                ? `معدل ~${feas.recommendedDailyHours} س/يوم`
                : `~${feas.recommendedDailyHours} hrs/day pace`}
            </span>
          </div>
        </div>
      </article>

      {/* 2. MORAKMA AI Alert Banner */}
      {showBanner && (
        <div
          role="alert"
          className="flex items-start gap-gutter-md p-gutter-lg rounded-lg bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40"
        >
          <MaterialIcon name="auto_awesome" className="text-[20px] shrink-0 mt-0.5 text-light-primary dark:text-dark-primary" />
          <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
              {T.aiPlanNote[lang]}
            </span>
            <p className="font-body text-body-md text-pretty">{aiNote}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismissBanner('home_ai_note')}
            aria-label={lang === 'ar' ? 'إخفاء التنبيه' : 'Dismiss alert'}
            className="shrink-0 text-light-on-secondary-container/70 dark:text-dark-on-secondary-container/70 hover:text-light-on-surface p-1 cursor-pointer"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>
      )}

      {/* 3. Upcoming Tasks */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {T.upcomingTasks[lang]}
          </h2>
          <button
            type="button"
            onClick={onNavigateTasks}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
          >
            {T.viewDailyTasks[lang]}
          </button>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {upcomingTasks.length === 0 ? (
            <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-md flex items-center justify-between">
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar' ? 'أنجزت مهامك القادمة! استعرض الجدول الأسبوعي.' : 'All upcoming tasks done! Check your weekly schedule.'}
              </span>
              <button
                type="button"
                onClick={onNavigateSchedule}
                className="font-label text-label-md text-light-primary dark:text-dark-primary cursor-pointer"
              >
                {T.navSchedule[lang]}
              </button>
            </div>
          ) : (
            upcomingTasks.map((task) => (
              <div
                key={task.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center gap-gutter-md"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.completed}
                  onClick={() => onToggleSession(task.id)}
                  aria-label={localizeDisplayText(task.lessonTitle, lang)}
                  className={`w-6 h-6 rounded-sm border-2 flex items-center justify-center shrink-0 transition-colors duration-150 cursor-pointer ${
                    task.completed
                      ? 'bg-light-primary dark:bg-dark-primary border-light-primary dark:border-dark-primary'
                      : 'border-light-outline dark:border-dark-outline hover:border-light-primary'
                  }`}
                >
                  {task.completed && (
                    <MaterialIcon name="check" className="text-[16px] text-light-on-primary dark:text-dark-on-primary" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {localizeDisplayText(task.subjectName, lang)}
                    </span>
                    <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {task.startTime} – {task.endTime}
                    </span>
                  </div>
                  <p
                    className={`font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate ${
                      task.completed ? 'line-through opacity-70' : ''
                    }`}
                  >
                    {localizeDisplayText(task.lessonTitle, lang)}
                  </p>
                </div>
                <span className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-md shrink-0 ${chipColors(task.type)}`}>
                  {getSessionTypeLabel(task.type, lang)}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 4. Upcoming Revisions */}
      {upcomingRevisions.length > 0 && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {T.upcomingRevisions[lang]}
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {T.spacedRepetition[lang]}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-gutter-sm">
            {upcomingRevisions.map((rev) => {
              const subjName = localizeDisplayText(subjectMap.get(rev.subjectId)?.name || '', lang);
              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => onCompleteRevisionLesson(rev.id)}
                  className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors cursor-pointer ${
                    lang === 'ar' ? 'text-right' : 'text-left'
                  }`}
                >
                  <div className="min-w-0">
                    <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {subjName} · {localizeDisplayText(rev.title, lang)}
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {rev.nextRevisionDate
                        ? `${lang === 'ar' ? 'موعد المراجعة:' : 'Scheduled:'} ${formatShortDate(rev.nextRevisionDate, lang)}`
                        : lang === 'ar'
                        ? 'اضغط لتأكيد المراجعة وجدولة التالية'
                        : 'Tap to mark reviewed & schedule next'}
                    </p>
                  </div>
                  <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary shrink-0">
                    {formatDurationText(45, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Subject Progress */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {T.subjectProgress[lang]}
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSetup(1)}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
          >
            {T.manageSyllabus[lang]}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-gutter-sm">
          {workspace.subjects.map((subj) => {
            const subjLessons = workspace.lessons.filter((l) => l.subjectId === subj.id);
            const doneCount = subjLessons.filter((l) => l.completed).length;
            const totalCount = subjLessons.length;
            const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
            const remHrs = Math.round(
              subjLessons
                .filter((l) => !l.completed)
                .reduce((acc, l) => acc + Math.max(0, l.estimatedHours - l.completedHours), 0)
            );
            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => onNavigateSetup(2)}
                className={`bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex flex-col gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors cursor-pointer ${
                  lang === 'ar' ? 'text-right' : 'text-left'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-gutter-sm">
                  <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {localizeDisplayText(subj.name, lang)}
                  </h3>
                  <div className="flex items-center gap-gutter-xs">
                    <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary">
                      {pct}%
                    </span>
                    <MaterialIcon
                      name={lang === 'ar' ? 'chevron_left' : 'chevron_right'}
                      className="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                  <div
                    className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar'
                    ? `${doneCount} من ${totalCount} درسًا · متبقي ${remHrs} ساعة`
                    : `${doneCount} of ${totalCount} lessons · ${remHrs} hrs remaining`}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
