import React, { useState } from 'react';
import { Language, StudySession, WorkspaceData } from '../types/morakma';
import { formatShortDate, getSessionTypeLabel, getWeekdayName, localizeDisplayText, T } from '../utils/i18n';
import { addDaysISO, formatDurationText, getDayOfWeek, getTodayISO, minutesToTime, timeToMinutes } from '../utils/planner';
import { MaterialIcon } from './MaterialIcon';

interface ScheduleViewProps {
  workspace: WorkspaceData;
  onToggleSession: (sessionId: string) => void;
  onUpdateSession: (sessionId: string, patch: Partial<StudySession>) => void;
  onUpdateDailyHours: (hours: number) => void;
  onUpdateDeadline: (endDate: string) => void;
  onReorganizeWeek: () => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  workspace,
  onToggleSession,
  onUpdateSession,
  onUpdateDailyHours,
  onUpdateDeadline,
  onReorganizeWeek,
}) => {
  const lang: Language = workspace.settings.language;
  const todayISO = getTodayISO();

  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(todayISO);

  // Inline editors
  const [editingHours, setEditingHours] = useState(false);
  const [tempHours, setTempHours] = useState(workspace.availability.dailyStudyHours);
  const [editingDeadline, setEditingDeadline] = useState(false);
  const [tempDeadline, setTempDeadline] = useState(workspace.availability.planEndDate);

  // Session reschedule / move state
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [tempStartTime, setTempStartTime] = useState('10:00');
  const [movingId, setMovingId] = useState<string | null>(null);
  const [tempMoveDate, setTempMoveDate] = useState(todayISO);
  const [feedback, setFeedback] = useState<string | null>(null);

  const weekStart = addDaysISO(todayISO, weekOffset * 7);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));

  const selectedDow = getDayOfWeek(selectedDate);
  const isRestDay = selectedDow === workspace.availability.restDay;

  const daySessions = workspace.sessions
    .filter((s) => s.date === selectedDate)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const dayExternalClasses = workspace.externalClasses.filter((c) => c.dayOfWeek === selectedDow);
  const totalPlannedMinutes = daySessions.reduce((acc, s) => acc + s.durationMinutes, 0);

  const chipColors = (type: 'study' | 'practice' | 'revision') => {
    if (type === 'revision') return 'bg-warning-container text-on-warning-container';
    if (type === 'practice') return 'bg-success-container text-on-success-container';
    return 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container';
  };

  const handleSaveTime = (session: StudySession) => {
    const startMins = timeToMinutes(tempStartTime);
    const endTime = minutesToTime(startMins + session.durationMinutes);
    onUpdateSession(session.id, { startTime: tempStartTime, endTime });
    setReschedulingId(null);
  };

  const handleMoveDay = (session: StudySession) => {
    if (!tempMoveDate) return;
    onUpdateSession(session.id, { date: tempMoveDate, movedFromDate: session.date });
    setMovingId(null);
    setSelectedDate(tempMoveDate);
  };

  const handleReorganize = () => {
    onReorganizeWeek();
    setFeedback(
      lang === 'ar'
        ? 'تمت إعادة توزيع جلسات الأسبوع وفق الساعات المتاحة وحصصك الخارجية.'
        : 'Week reorganized around your daily hours and external classes.'
    );
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Week Switcher */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {T.mySchedule[lang]}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatShortDate(weekDays[0], lang)} – {formatShortDate(weekDays[6], lang)}
          </p>
        </div>

        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => {
              const nextOffset = weekOffset - 1;
              setWeekOffset(nextOffset);
              setSelectedDate(addDaysISO(todayISO, nextOffset * 7));
            }}
            aria-label={lang === 'ar' ? 'الأسبوع السابق' : 'Previous week'}
            className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 flex items-center justify-center text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <MaterialIcon name={lang === 'ar' ? 'chevron_right' : 'chevron_left'} className="text-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => {
              const nextOffset = weekOffset + 1;
              setWeekOffset(nextOffset);
              setSelectedDate(addDaysISO(todayISO, nextOffset * 7));
            }}
            aria-label={lang === 'ar' ? 'الأسبوع التالي' : 'Next week'}
            className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 flex items-center justify-center text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <MaterialIcon name={lang === 'ar' ? 'chevron_left' : 'chevron_right'} className="text-[18px]" />
          </button>
        </div>
      </div>

      {/* 7-Day Strip */}
      <div className="grid grid-cols-7 gap-gutter-xs" role="tablist" aria-label={lang === 'ar' ? 'أيام الأسبوع' : 'Week days'}>
        {weekDays.map((dateStr) => {
          const dow = getDayOfWeek(dateStr);
          const dayNum = Number(dateStr.split('-')[2]);
          const isSelected = dateStr === selectedDate;
          const rest = dow === workspace.availability.restDay;
          return (
            <button
              key={dateStr}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedDate(dateStr)}
              title={rest ? (lang === 'ar' ? 'يوم الراحة الأسبوعي' : 'Weekly Rest Day') : undefined}
              className={`py-gutter-sm rounded-md flex flex-col items-center gap-gutter-xs cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : rest
                  ? 'bg-streak-container text-on-streak-container'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              <span className="font-label text-label-md">{getWeekdayName(dow, lang, true)}</span>
              <span className="font-mono text-mono-md tabular-nums">{dayNum}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Day Header & Edit Hours */}
      <section className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {getWeekdayName(selectedDow, lang, false)} · {formatDurationText(totalPlannedMinutes, lang)}{' '}
            {lang === 'ar' ? 'مخططة' : 'planned'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setTempHours(workspace.availability.dailyStudyHours);
              setEditingHours((v) => !v);
            }}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer shrink-0"
          >
            {lang === 'ar' ? 'تعديل الساعات' : 'Edit Hours'}
          </button>
        </div>

        {editingHours && (
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 rounded-lg p-gutter-md flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'ساعات اليوم:' : 'Daily hours:'}
              </span>
              <input
                type="number"
                min={1}
                max={14}
                step={0.5}
                value={tempHours}
                onChange={(e) => setTempHours(Number(e.target.value))}
                className="w-20 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-mono text-mono-md"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateDailyHours(Math.max(1, Math.min(14, tempHours)));
                setEditingHours(false);
              }}
              className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
            >
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </button>
          </div>
        )}

        {/* Rest Day Calm State */}
        {isRestDay && daySessions.length === 0 && (
          <div className="bg-streak-container/60 text-on-streak-container rounded-lg p-gutter-lg flex items-start gap-gutter-md">
            <MaterialIcon name="spa" className="text-[24px] text-streak shrink-0 mt-0.5" />
            <div>
              <h3 className="font-headline text-headline-sm">
                {lang === 'ar' ? 'يوم الراحة الأسبوعي' : 'Weekly Rest Day'}
              </h3>
              <p className="font-body text-body-sm">
                {lang === 'ar'
                  ? 'هذا اليوم محفوظ لاستعادة طاقتك. إذا أردت يمكنك نقل جلسة إليه من أي يوم آخر.'
                  : 'This day is protected for recovery. You can still move a session here if needed.'}
              </p>
            </div>
          </div>
        )}

        {/* Sessions List */}
        <div className="flex flex-col gap-gutter-sm">
          {daySessions.map((session) => (
            <article
              key={session.id}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={session.completed}
                    onClick={() => onToggleSession(session.id)}
                    aria-label={localizeDisplayText(session.lessonTitle, lang)}
                    className={`w-5 h-5 rounded-sm border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                      session.completed
                        ? 'bg-light-primary dark:bg-dark-primary border-light-primary dark:border-dark-primary'
                        : 'border-light-outline dark:border-dark-outline'
                    }`}
                  >
                    {session.completed && (
                      <MaterialIcon name="check" className="text-[14px] text-light-on-primary dark:text-dark-on-primary" />
                    )}
                  </button>
                  <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {session.startTime} – {session.endTime} · {formatDurationText(session.durationMinutes, lang)}
                  </span>
                </div>
                <span className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${chipColors(session.type)}`}>
                  {getSessionTypeLabel(session.type, lang)}
                </span>
              </div>

              <div>
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary block">
                  {localizeDisplayText(session.subjectName, lang)}
                </span>
                <h3
                  className={`font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface ${
                    session.completed ? 'line-through opacity-70' : ''
                  }`}
                >
                  {localizeDisplayText(session.lessonTitle, lang)}
                </h3>
              </div>

              <div className="flex items-center gap-gutter-md pt-gutter-xs border-t border-light-outline-variant/30 dark:border-dark-outline-variant/30">
                <button
                  type="button"
                  onClick={() => {
                    setMovingId(null);
                    setTempStartTime(session.startTime);
                    setReschedulingId(reschedulingId === session.id ? null : session.id);
                  }}
                  className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary cursor-pointer"
                >
                  {lang === 'ar' ? 'تغيير الموعد' : 'Reschedule Time'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReschedulingId(null);
                    setTempMoveDate(session.date);
                    setMovingId(movingId === session.id ? null : session.id);
                  }}
                  className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary cursor-pointer"
                >
                  {lang === 'ar' ? 'نقل ليوم آخر' : 'Move to Day'}
                </button>
              </div>

              {reschedulingId === session.id && (
                <div className="flex items-center gap-gutter-sm pt-gutter-xs">
                  <input
                    type="time"
                    value={tempStartTime}
                    onChange={(e) => setTempStartTime(e.target.value)}
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-mono text-mono-md"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveTime(session)}
                    className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                  >
                    {lang === 'ar' ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
              )}

              {movingId === session.id && (
                <div className="flex items-center gap-gutter-sm pt-gutter-xs">
                  <input
                    type="date"
                    value={tempMoveDate}
                    onChange={(e) => setTempMoveDate(e.target.value)}
                    className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-mono text-mono-md"
                  />
                  <button
                    type="button"
                    onClick={() => handleMoveDay(session)}
                    className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                  >
                    {lang === 'ar' ? 'نقل' : 'Move'}
                  </button>
                </div>
              )}
            </article>
          ))}

          {/* Reserved External Classes for Selected Day */}
          {dayExternalClasses.map((cls) => (
            <div
              key={cls.id}
              className="bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex items-center justify-between gap-gutter-sm"
            >
              <div>
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                  {lang === 'ar' ? 'درس خارجي (محجوز)' : 'External Class (Reserved)'}
                </span>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {localizeDisplayText(cls.subjectName, lang)}
                </span>
              </div>
              <span className="font-mono text-mono-md tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                {cls.startTime} – {cls.endTime}
              </span>
            </div>
          ))}

          {!isRestDay && daySessions.length === 0 && dayExternalClasses.length === 0 && (
            <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-md text-center">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar'
                  ? 'لا توجد جلسات مجدولة في هذا اليوم بعد. اضغط "إعادة تنظيم الأسبوع" لملء الفجوات.'
                  : 'No sessions scheduled for this day. Tap "Reorganize Week" below to rebalance.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Reorganize / Edit Deadline Card */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <header>
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {lang === 'ar' ? 'تحتاج لتعديل هذا الأسبوع؟' : 'Need to adjust this week?'}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {lang === 'ar'
              ? `يوم ${getWeekdayName(workspace.availability.restDay, 'ar')} محفوظ كيوم راحة أسبوعي.`
              : `${getWeekdayName(workspace.availability.restDay, 'en')} is protected as your weekly rest day.`}
          </p>
        </header>

        {editingDeadline && (
          <div className="flex items-center gap-gutter-sm bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm rounded-md">
            <input
              type="date"
              value={tempDeadline}
              onChange={(e) => setTempDeadline(e.target.value)}
              className="flex-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-mono text-mono-md"
            />
            <button
              type="button"
              onClick={() => {
                onUpdateDeadline(tempDeadline);
                setEditingDeadline(false);
              }}
              className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
            >
              {lang === 'ar' ? 'حفظ الموعد' : 'Save'}
            </button>
          </div>
        )}

        {feedback && (
          <p className="font-body text-body-sm text-success bg-success-container/60 text-on-success-container px-gutter-md py-gutter-sm rounded-md">
            {feedback}
          </p>
        )}

        <footer className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleReorganize}
            className="flex-1 px-gutter-md py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
          >
            {lang === 'ar' ? 'إعادة تنظيم الأسبوع' : 'Reorganize Week'}
          </button>
          <button
            type="button"
            onClick={() => {
              setTempDeadline(workspace.availability.planEndDate);
              setEditingDeadline((v) => !v);
            }}
            className="px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md cursor-pointer"
          >
            {T.targetDeadline[lang]}
          </button>
        </footer>
      </article>
    </div>
  );
};
