import React, { useMemo, useState } from 'react';
import { Language, WorkspaceData } from '../types/morakma';
import { formatFullDate, getSessionQuranVerse, getSessionTypeLabel, localizeDisplayText, T } from '../utils/i18n';
import { getDayOfWeek, getTodayISO } from '../utils/planner';
import { MaterialIcon } from './MaterialIcon';

interface DailyTasksViewProps {
  workspace: WorkspaceData;
  onToggleSession: (sessionId: string) => void;
  onMoveToTomorrow: () => void;
  onReorganizeWeek: () => void;
  onAddPersonalTask: (title: string, time: string) => void;
  onTogglePersonalTask: (taskId: string) => void;
  onDeletePersonalTask: (taskId: string) => void;
}

export const DailyTasksView: React.FC<DailyTasksViewProps> = ({
  workspace,
  onToggleSession,
  onMoveToTomorrow,
  onReorganizeWeek,
  onAddPersonalTask,
  onTogglePersonalTask,
  onDeletePersonalTask,
}) => {
  const lang: Language = workspace.settings.language;
  const todayISO = getTodayISO();
  const isRestDay = getDayOfWeek(todayISO) === workspace.availability.restDay;

  const [showPersonalForm, setShowPersonalForm] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTime, setTaskTime] = useState('20:30');
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const quranVerse = useMemo(() => getSessionQuranVerse(), []);

  const todaySessions = workspace.sessions.filter((s) => s.date === todayISO);
  const totalCount = todaySessions.length;
  const doneCount = todaySessions.filter((s) => s.completed).length;
  const leftCount = totalCount - doneCount;
  const dailyPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const todayPersonal = workspace.personalTasks.filter((t) => t.date === todayISO || t.date === '');
  const backlogDays = workspace.profile.backlogDaysCount;

  const chipColors = (type: 'study' | 'practice' | 'revision') => {
    if (type === 'revision') return 'bg-warning-container text-on-warning-container';
    if (type === 'practice') return 'bg-success-container text-on-success-container';
    return 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';
  };

  const handlePersonalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = taskTitle.trim();
    if (!trimmed) return;
    onAddPersonalTask(trimmed, taskTime.trim() || (lang === 'ar' ? 'أي وقت' : 'Anytime'));
    setTaskTitle('');
    setShowPersonalForm(false);
  };

  const triggerMoveTomorrow = () => {
    onMoveToTomorrow();
    setActionFeedback(
      lang === 'ar'
        ? 'تم ترحيل المهام غير المكتملة إلى الغد بنجاح.'
        : 'Unfinished sessions moved to tomorrow.'
    );
    setTimeout(() => setActionFeedback(null), 3500);
  };

  const triggerReorg = () => {
    onReorganizeWeek();
    setActionFeedback(
      lang === 'ar'
        ? 'تمت إعادة توزيع جلسات الأسبوع بهدوء دون تكديس.'
        : 'Week reorganized smoothly without cramming.'
    );
    setTimeout(() => setActionFeedback(null), 3500);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header + Add Personal Task Button */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {T.dailyTasksTitle[lang]}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatFullDate(todayISO, lang)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPersonalForm((v) => !v)}
          aria-expanded={showPersonalForm}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-opacity hover:opacity-90 cursor-pointer shrink-0"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          <span>{T.personalTaskBtn[lang]}</span>
        </button>
      </div>

      {/* Inline Personal Task Form */}
      {showPersonalForm && (
        <form
          onSubmit={handlePersonalSubmit}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/50 rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {lang === 'ar' ? 'مهمة شخصية جديدة' : 'New Personal Task'}
            </h2>
            <button
              type="button"
              onClick={() => setShowPersonalForm(false)}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface cursor-pointer p-1"
            >
              <MaterialIcon name="close" className="text-[18px]" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar' ? 'اسم المهمة' : 'Task Title'}
              </span>
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: أذكار المساء أو قراءة ورد القرآن' : 'e.g., Evening prayers or daily reading'}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar' ? 'الموعد' : 'Time'}
              </span>
              <input
                type="text"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:outline-none"
              />
            </label>
          </div>
          <button
            type="submit"
            className="w-full py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
          >
            {lang === 'ar' ? 'إضافة المهمة' : 'Add Task'}
          </button>
        </form>
      )}

      {/* Daily Completion Summary */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {T.dailyCompletion[lang]}
          </span>
          <span className="font-mono text-mono-lg tabular-nums text-light-primary dark:text-dark-primary">
            {dailyPct}%
          </span>
        </div>

        <div
          className="w-full h-2.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden"
          role="progressbar"
          aria-valuenow={dailyPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-200"
            style={{ width: `${dailyPct}%` }}
          />
        </div>

        <div className="grid grid-cols-3 gap-gutter-sm text-center pt-gutter-xs">
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-sm flex flex-col">
            <span className="font-mono text-mono-lg tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {totalCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {T.assigned[lang]}
            </span>
          </div>
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-sm flex flex-col">
            <span className="font-mono text-mono-lg tabular-nums text-success">
              {doneCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {T.completed[lang]}
            </span>
          </div>
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-sm flex flex-col">
            <span className="font-mono text-mono-lg tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {leftCount}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {T.remaining[lang]}
            </span>
          </div>
        </div>
      </article>

      {/* Backlog Warning (2-3 days gentle or 5+ days reorganization prompt) */}
      {backlogDays >= 2 && (
        <div
          role="alert"
          className={`rounded-lg p-gutter-md border flex items-start gap-gutter-sm ${
            backlogDays >= 5
              ? 'bg-warning-container/70 text-on-warning-container border-warning/40'
              : 'bg-streak-container/70 text-on-streak-container border-streak/40'
          }`}
        >
          <MaterialIcon name="notifications_active" className="text-[20px] shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md">
              {backlogDays >= 5
                ? lang === 'ar'
                  ? `تنبيه تراكم ${backlogDays} أيام`
                  : `${backlogDays}-Day Backlog Alert`
                : lang === 'ar'
                ? `مهام متراكمة منذ ${backlogDays} أيام`
                : `${backlogDays} Days of Unfinished Tasks`}
            </span>
            <p className="font-body text-body-sm text-pretty">
              {backlogDays >= 5
                ? lang === 'ar'
                  ? 'الخطة تحتاج لإعادة تنظيم مرنة الآن حتى تعود للمسار دون ضغط.'
                  : 'Your schedule needs a gentle weekly rebalance so pressure does not stack up.'
                : lang === 'ar'
                ? 'يمكنك ترحيل المهام المتبقية أو إعادة توزيعها على بقية الأسبوع.'
                : 'You can move remaining tasks forward or rebalance your week cleanly.'}
            </p>
          </div>
        </div>
      )}

      {/* Academic Plan Tasks */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
          {T.academicPlan[lang]}
        </h2>

        {isRestDay && todaySessions.length === 0 ? (
          <div className="bg-streak-container/60 text-on-streak-container rounded-lg p-gutter-lg flex items-center gap-gutter-md">
            <MaterialIcon name="spa" className="text-[24px] text-streak shrink-0" />
            <div>
              <h3 className="font-headline text-headline-sm">
                {lang === 'ar' ? 'اليوم يوم راحتك الأسبوعي' : 'Today is Your Weekly Rest Day'}
              </h3>
              <p className="font-body text-body-sm">
                {lang === 'ar'
                  ? 'استمتع بيومك واستعد نشاطك — لا توجد جلسات دراسية مجدولة اليوم.'
                  : 'Take a calm break to recharge—no study sessions are scheduled today.'}
              </p>
            </div>
          </div>
        ) : todaySessions.length === 0 ? (
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-lg text-center flex flex-col gap-gutter-xs">
            <p className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {lang === 'ar' ? 'لا توجد جلسات مجدولة لليوم' : 'No academic sessions scheduled today'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar'
                ? 'يمكنك إضافة مهام جانبية شخصية أو مراجعة جدول الأسبوع.'
                : 'You can add personal tasks below or review your weekly schedule.'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {todaySessions.map((session) => (
              <div
                key={session.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center gap-gutter-md"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={session.completed}
                  aria-label={localizeDisplayText(session.lessonTitle, lang)}
                  onClick={() => onToggleSession(session.id)}
                  className={`w-6 h-6 rounded-sm border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    session.completed
                      ? 'bg-light-primary dark:bg-dark-primary border-light-primary dark:border-dark-primary'
                      : 'border-light-outline dark:border-dark-outline hover:border-light-primary'
                  }`}
                >
                  {session.completed && (
                    <MaterialIcon name="check" className="text-[16px] text-light-on-primary dark:text-dark-on-primary" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {localizeDisplayText(session.subjectName, lang)}
                    </span>
                    <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                      {session.startTime} – {session.endTime}
                    </span>
                  </div>
                  <p
                    className={`font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate ${
                      session.completed ? 'line-through opacity-70' : ''
                    }`}
                  >
                    {localizeDisplayText(session.lessonTitle, lang)}
                  </p>
                </div>

                <span className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-md shrink-0 ${chipColors(session.type)}`}>
                  {getSessionTypeLabel(session.type, lang)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Backlog & Flexible Rescheduling Options */}
        {leftCount > 0 && (
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {T.backlogHint[lang]}
            </span>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={triggerMoveTomorrow}
                className="px-gutter-sm py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container cursor-pointer"
              >
                {T.moveToTomorrow[lang]}
              </button>
              <button
                type="button"
                onClick={triggerReorg}
                className="px-gutter-sm py-gutter-sm rounded-md bg-light-secondary-container dark:bg-dark-secondary-container font-label text-label-md text-light-on-secondary-container dark:text-dark-on-secondary-container hover:opacity-90 cursor-pointer"
              >
                {T.reorganizeWeek[lang]}
              </button>
            </div>
          </div>
        )}

        {actionFeedback && (
          <p className="font-body text-body-sm text-success bg-success-container/60 text-on-success-container px-gutter-md py-gutter-sm rounded-md">
            {actionFeedback}
          </p>
        )}
      </section>

      {/* Personal Side Tasks (Independent of Streak) */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {T.personalSideTasks[lang]}
          </h2>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {T.separateFromStreak[lang]}
          </span>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {todayPersonal.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-md">
              {lang === 'ar'
                ? 'لا توجد مهام جانبية اليوم. أضف أذكارًا أو مهامًا شخصية عبر زر (+).'
                : 'No personal tasks yet. Tap + Personal Task above to add one.'}
            </p>
          ) : (
            todayPersonal.map((pt) => (
              <div
                key={pt.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center gap-gutter-md"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={pt.completed}
                  aria-label={localizeDisplayText(pt.title, lang)}
                  onClick={() => onTogglePersonalTask(pt.id)}
                  className={`w-6 h-6 rounded-sm border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                    pt.completed
                      ? 'bg-light-secondary dark:bg-dark-secondary border-light-secondary dark:border-dark-secondary'
                      : 'border-light-outline dark:border-dark-outline hover:border-light-primary'
                  }`}
                >
                  {pt.completed && (
                    <MaterialIcon name="check" className="text-[16px] text-light-on-secondary dark:text-dark-on-secondary" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate ${
                      pt.completed ? 'line-through opacity-70' : ''
                    }`}
                  >
                    {localizeDisplayText(pt.title, lang)}
                  </p>
                  <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {localizeDisplayText(pt.time, lang)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePersonalTask(pt.id)}
                  aria-label={lang === 'ar' ? 'حذف المهمة' : 'Delete task'}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error p-1 cursor-pointer"
                >
                  <MaterialIcon name="delete_outline" className="text-[18px]" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Daily-Tasks-Only Quranic Verse Box */}
      {workspace.settings.showQuranVerse && (
        <aside
          aria-label={lang === 'ar' ? 'آية قرآنية' : 'Quranic Verse'}
          className="bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50 rounded-lg p-gutter-lg text-center flex flex-col gap-gutter-xs"
        >
          <p
            dir="rtl"
            lang="ar"
            className="font-quran text-headline-md text-light-primary dark:text-dark-primary leading-relaxed"
          >
            {quranVerse}
          </p>
        </aside>
      )}
    </div>
  );
};
