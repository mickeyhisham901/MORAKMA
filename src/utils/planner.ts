import {
  AvailabilityConfig,
  DifficultyLevel,
  ExternalClass,
  Language,
  Lesson,
  LessonSize,
  NotificationItem,
  SessionType,
  StudySession,
  Subject,
  UnderstandingLevel,
  WorkspaceData,
} from '../types/morakma';
import { localizeDisplayText } from './i18n';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const d = new Date(isoDate + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function diffDaysISO(startISO: string, endISO: string): number {
  const s = new Date(startISO + 'T00:00:00').getTime();
  const e = new Date(endISO + 'T00:00:00').getTime();
  return Math.max(0, Math.round((e - s) / 86400000));
}

export function getDayOfWeek(isoDate: string): number {
  return new Date(isoDate + 'T00:00:00').getDay();
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function estimateLessonHours(difficulty: DifficultyLevel, size: LessonSize): number {
  const diffBase: Record<DifficultyLevel, number> = {
    easy: 1.5,
    medium: 2.5,
    hard: 3.5,
    very_hard: 4.5,
    einstein: 6.0,
  };
  const sizeMult: Record<LessonSize, number> = {
    small: 0.75,
    medium: 1.0,
    long: 1.25,
    huge: 1.5,
  };
  const raw = diffBase[difficulty] * sizeMult[size];
  return Math.round(raw * 2) / 2; // round to nearest 0.5 hr
}

export function splitLessonHours(lesson: Lesson): {
  studyHours: number;
  practiceHours: number;
  revisionHours: number;
} {
  const total = Math.max(0.5, lesson.estimatedHours);
  const studyHours = Math.round(total * 0.45 * 2) / 2;
  const practiceHours = Math.round(total * 0.35 * 2) / 2;
  const revisionHours = Math.max(0.5, Math.round((total - studyHours - practiceHours) * 2) / 2);
  return { studyHours, practiceHours, revisionHours };
}

export interface PlanFeasibility {
  totalLessons: number;
  completedLessons: number;
  completionPct: number;
  totalRemainingHours: number;
  studyHoursNeeded: number;
  practiceHoursNeeded: number;
  revisionHoursNeeded: number;
  daysLeft: number;
  availableStudyDays: number;
  totalAvailableHours: number;
  recommendedDailyHours: number;
  deficitHours: number;
  isFeasible: boolean;
}

export function calculatePlanFeasibility(
  lessons: Lesson[],
  availability: AvailabilityConfig,
  externalClasses: ExternalClass[],
  referenceDate?: string
): PlanFeasibility {
  const today = referenceDate || getTodayISO();
  const start = today > availability.planStartDate ? today : availability.planStartDate;
  const end = availability.planEndDate >= start ? availability.planEndDate : addDaysISO(start, 14);
  const daysLeft = Math.max(1, diffDaysISO(start, end));

  let studyHoursNeeded = 0;
  let practiceHoursNeeded = 0;
  let revisionHoursNeeded = 0;
  let totalRemainingHours = 0;

  for (const lesson of lessons) {
    if (lesson.completed) {
      if (lesson.understanding === 'needs_revision' || lesson.understanding === 'not_understood') {
        revisionHoursNeeded += 0.75;
        totalRemainingHours += 0.75;
      }
      continue;
    }
    const rem = Math.max(0.5, lesson.estimatedHours - lesson.completedHours);
    const ratio = rem / Math.max(0.5, lesson.estimatedHours);
    const split = splitLessonHours(lesson);
    studyHoursNeeded += split.studyHours * ratio;
    practiceHoursNeeded += split.practiceHours * ratio;
    revisionHoursNeeded += split.revisionHours * ratio;
    totalRemainingHours += rem;
  }

  let availableStudyDays = 0;
  let totalAvailableHours = 0;

  for (let i = 0; i <= daysLeft; i++) {
    const dateStr = addDaysISO(start, i);
    const dow = getDayOfWeek(dateStr);
    if (dow === availability.restDay) continue;
    if (!availability.studyDays.includes(dow)) continue;
    availableStudyDays++;

    const classMinutes = externalClasses
      .filter((c) => c.dayOfWeek === dow)
      .reduce((acc, c) => acc + Math.max(0, timeToMinutes(c.endTime) - timeToMinutes(c.startTime)), 0);

    // If a day has heavy external classes (>= 3 hrs), lighten daily self-study cap realistically
    const dayCapacity = classMinutes >= 180
      ? Math.max(1.5, availability.dailyStudyHours - 2.0)
      : classMinutes > 0
      ? Math.max(2.0, availability.dailyStudyHours - 1.0)
      : availability.dailyStudyHours;

    totalAvailableHours += dayCapacity;
  }

  const completedLessons = lessons.filter((l) => l.completed).length;
  const totalLessons = lessons.length;
  const completionPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  const roundedRemaining = Math.round(totalRemainingHours);
  const roundedAvailable = Math.round(totalAvailableHours);
  const recommendedDailyHours = availableStudyDays > 0
    ? Math.round((totalRemainingHours / availableStudyDays) * 10) / 10
    : availability.dailyStudyHours;
  const deficitHours = Math.max(0, Math.round(totalRemainingHours - totalAvailableHours));

  return {
    totalLessons,
    completedLessons,
    completionPct,
    totalRemainingHours: roundedRemaining,
    studyHoursNeeded: Math.round(studyHoursNeeded),
    practiceHoursNeeded: Math.round(practiceHoursNeeded),
    revisionHoursNeeded: Math.round(revisionHoursNeeded),
    daysLeft,
    availableStudyDays,
    totalAvailableHours: roundedAvailable,
    recommendedDailyHours,
    deficitHours,
    isFeasible: deficitHours === 0,
  };
}

function getAvailableWindowsForDay(
  dow: number,
  availability: AvailabilityConfig,
  externalClasses: ExternalClass[]
): Array<{ start: number; end: number }> {
  const enabledSlots = availability.preferredSlots
    .filter((s) => s.enabled)
    .map((s) => ({ start: timeToMinutes(s.startTime), end: timeToMinutes(s.endTime) }));

  const baseWindows = enabledSlots.length > 0
    ? enabledSlots
    : [{ start: 8 * 60, end: 12 * 60 }, { start: 19 * 60, end: 22 * 60 }];

  const blocked = externalClasses
    .filter((c) => c.dayOfWeek === dow)
    .map((c) => ({ start: timeToMinutes(c.startTime), end: timeToMinutes(c.endTime) }));

  const freeWindows: Array<{ start: number; end: number }> = [];
  for (const win of baseWindows) {
    let segments = [{ start: win.start, end: win.end }];
    for (const blk of blocked) {
      const nextSegments: Array<{ start: number; end: number }> = [];
      for (const seg of segments) {
        if (blk.end <= seg.start || blk.start >= seg.end) {
          nextSegments.push(seg);
        } else {
          if (blk.start > seg.start) nextSegments.push({ start: seg.start, end: blk.start });
          if (blk.end < seg.end) nextSegments.push({ start: blk.end, end: seg.end });
        }
      }
      segments = nextSegments;
    }
    for (const seg of segments) {
      if (seg.end - seg.start >= 30) freeWindows.push(seg);
    }
  }
  return freeWindows.sort((a, b) => a.start - b.start);
}

const DIFFICULTY_WEIGHT: Record<DifficultyLevel, number> = {
  einstein: 5,
  very_hard: 4,
  hard: 3,
  medium: 2,
  easy: 1,
};

export function generateSmartSchedule(
  subjects: Subject[],
  lessons: Lesson[],
  availability: AvailabilityConfig,
  externalClasses: ExternalClass[],
  existingSessions: StudySession[],
  startDate?: string,
  daysToGenerate = 14
): StudySession[] {
  const anchor = startDate || getTodayISO();
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // Keep already-completed sessions and future exam/ai-added sessions intact
  const preservedCompleted = existingSessions.filter((s) => s.completed);
  const preservedIds = new Set(preservedCompleted.map((s) => s.id));

  // Build prioritized queue of work units (study, practice, revision) across subjects
  interface WorkUnit {
    subjectId: string;
    subjectName: string;
    lessonId: string;
    lessonTitle: string;
    type: SessionType;
    durationMinutes: number;
    priority: number;
  }

  const perSubjectQueues = new Map<string, WorkUnit[]>();

  // First add due spaced revisions
  const dueRevisions: WorkUnit[] = [];
  for (const lesson of lessons) {
    const subj = subjectMap.get(lesson.subjectId);
    if (!subj) continue;
    if (lesson.understanding === 'needs_revision' || lesson.understanding === 'not_understood' || lesson.nextRevisionDate) {
      dueRevisions.push({
        subjectId: subj.id,
        subjectName: subj.name,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        type: 'revision',
        durationMinutes: lesson.understanding === 'not_understood' ? 60 : 45,
        priority: 100 + DIFFICULTY_WEIGHT[lesson.difficulty],
      });
    }
  }

  // Next add study & practice units for incomplete lessons
  for (const subj of subjects) {
    const subjLessons = lessons
      .filter((l) => l.subjectId === subj.id && !l.completed)
      .sort((a, b) => DIFFICULTY_WEIGHT[b.difficulty] - DIFFICULTY_WEIGHT[a.difficulty]);

    const queue: WorkUnit[] = [];
    for (const lesson of subjLessons) {
      const remMins = Math.max(45, Math.round((lesson.estimatedHours - lesson.completedHours) * 60));
      const studyMins = Math.min(90, Math.max(45, Math.round(remMins * 0.55 / 15) * 15));
      const practiceMins = Math.min(60, Math.max(30, Math.round(remMins * 0.45 / 15) * 15));

      queue.push({
        subjectId: subj.id,
        subjectName: subj.name,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        type: 'study',
        durationMinutes: studyMins,
        priority: DIFFICULTY_WEIGHT[lesson.difficulty],
      });
      queue.push({
        subjectId: subj.id,
        subjectName: subj.name,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        type: 'practice',
        durationMinutes: practiceMins,
        priority: DIFFICULTY_WEIGHT[lesson.difficulty] - 0.5,
      });
    }
    if (queue.length > 0) perSubjectQueues.set(subj.id, queue);
  }

  // Interleave round-robin across subjects so the student never studies one subject all day
  const interleavedQueue: WorkUnit[] = [...dueRevisions];
  const subjectIds = Array.from(perSubjectQueues.keys());
  let added = true;
  while (added) {
    added = false;
    for (const sid of subjectIds) {
      const q = perSubjectQueues.get(sid);
      if (q && q.length > 0) {
        interleavedQueue.push(q.shift()!);
        added = true;
      }
    }
  }

  const generated: StudySession[] = [...preservedCompleted];
  let qIdx = 0;

  for (let d = 0; d < daysToGenerate && qIdx < interleavedQueue.length; d++) {
    const dateStr = addDaysISO(anchor, d);
    const dow = getDayOfWeek(dateStr);
    if (dow === availability.restDay || !availability.studyDays.includes(dow)) {
      continue;
    }

    const classMinutes = externalClasses
      .filter((c) => c.dayOfWeek === dow)
      .reduce((acc, c) => acc + Math.max(0, timeToMinutes(c.endTime) - timeToMinutes(c.startTime)), 0);

    // If heavy external class day, keep self-study light (avoid cramming)
    const maxDayMinutes = classMinutes >= 180
      ? Math.min(150, Math.round(availability.dailyStudyHours * 60 * 0.5))
      : Math.round(availability.dailyStudyHours * 60);

    const windows = getAvailableWindowsForDay(dow, availability, externalClasses);
    let usedMinutes = 0;
    const daySubjectsUsed = new Set<string>();

    for (const win of windows) {
      let cursor = win.start;
      while (cursor + 30 <= win.end && usedMinutes < maxDayMinutes && qIdx < interleavedQueue.length) {
        // Prefer a subject not yet repeated today if available nearby in queue
        let pickIdx = qIdx;
        if (daySubjectsUsed.size > 0) {
          for (let look = qIdx; look < Math.min(qIdx + 4, interleavedQueue.length); look++) {
            if (!daySubjectsUsed.has(interleavedQueue[look].subjectId)) {
              pickIdx = look;
              break;
            }
          }
        }
        const [unit] = interleavedQueue.splice(pickIdx, 1);
        if (!unit) break;

        const dur = Math.min(unit.durationMinutes, win.end - cursor, maxDayMinutes - usedMinutes);
        if (dur < 30) break;

        const id = `sess_${dateStr}_${cursor}_${unit.lessonId}_${unit.type}`;
        if (!preservedIds.has(id)) {
          generated.push({
            id,
            date: dateStr,
            startTime: minutesToTime(cursor),
            endTime: minutesToTime(cursor + dur),
            durationMinutes: dur,
            subjectId: unit.subjectId,
            subjectName: unit.subjectName,
            lessonId: unit.lessonId,
            lessonTitle: unit.lessonTitle,
            type: unit.type,
            completed: false,
            source: unit.type === 'revision' ? 'spaced_revision' : 'plan',
          });
        }
        daySubjectsUsed.add(unit.subjectId);
        cursor += dur + 15; // 15-min breathing break
        usedMinutes += dur;
      }
    }
  }

  return generated.sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)));
}

export function moveUnfinishedToTomorrow(sessions: StudySession[], todayISO: string, restDay: number): StudySession[] {
  let tomorrow = addDaysISO(todayISO, 1);
  if (getDayOfWeek(tomorrow) === restDay) {
    tomorrow = addDaysISO(tomorrow, 1);
  }
  return sessions.map((s) => {
    if (s.date === todayISO && !s.completed) {
      return {
        ...s,
        movedFromDate: s.date,
        date: tomorrow,
      };
    }
    return s;
  });
}

export function reorganizeCurrentWeek(
  sessions: StudySession[],
  availability: AvailabilityConfig,
  externalClasses: ExternalClass[],
  todayISO: string
): StudySession[] {
  const weekEnd = addDaysISO(todayISO, 6);
  const unfinishedInWeek = sessions.filter((s) => !s.completed && s.date >= todayISO && s.date <= weekEnd);
  const untouched = sessions.filter((s) => s.completed || s.date < todayISO || s.date > weekEnd);

  const redistributed: StudySession[] = [...untouched];
  const queue = [...unfinishedInWeek];

  for (let d = 0; d <= 7 && queue.length > 0; d++) {
    const dateStr = addDaysISO(todayISO, d);
    const dow = getDayOfWeek(dateStr);
    if (dow === availability.restDay || !availability.studyDays.includes(dow)) continue;

    const windows = getAvailableWindowsForDay(dow, availability, externalClasses);
    const maxMins = Math.round(availability.dailyStudyHours * 60);
    let dayMins = 0;

    for (const win of windows) {
      let cursor = win.start;
      while (cursor + 30 <= win.end && dayMins < maxMins && queue.length > 0) {
        const next = queue.shift()!;
        const dur = Math.min(next.durationMinutes, win.end - cursor);
        redistributed.push({
          ...next,
          date: dateStr,
          startTime: minutesToTime(cursor),
          endTime: minutesToTime(cursor + dur),
          durationMinutes: dur,
        });
        cursor += dur + 15;
        dayMins += dur;
      }
    }
  }

  // Any overflow placed gently into next week
  let extraDay = 8;
  while (queue.length > 0) {
    const dateStr = addDaysISO(todayISO, extraDay++);
    if (getDayOfWeek(dateStr) === availability.restDay) continue;
    const next = queue.shift()!;
    redistributed.push({ ...next, date: dateStr });
  }

  return redistributed.sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)));
}

export function getNextSpacedRevisionDate(
  fromDateISO: string,
  understanding: UnderstandingLevel,
  currentStage: number
): { nextDate: string; nextStage: number; intervalLabelAr: string; intervalLabelEn: string } {
  // Base intervals: 2d, 7d, 14d, 30d; shortened if struggling, extended if mastered
  const baseDays = [2, 7, 14, 30];
  let days = baseDays[Math.min(currentStage, baseDays.length - 1)];

  if (understanding === 'not_understood') {
    days = 1;
  } else if (understanding === 'needs_revision') {
    days = Math.max(2, Math.round(days * 0.7));
  } else if (understanding === 'understood' && currentStage > 0) {
    days = Math.round(days * 1.25);
  }

  const nextDate = addDaysISO(fromDateISO, days);
  const nextStage = Math.min(4, currentStage + 1);
  const intervalLabelAr = days === 1 ? 'غدًا' : days === 2 ? 'بعد يومين' : days <= 7 ? `خلال ${days} أيام` : `بعد ${days} يومًا`;
  const intervalLabelEn = days === 1 ? 'Tomorrow' : `In ${days} days`;

  return { nextDate, nextStage, intervalLabelAr, intervalLabelEn };
}

export function generateNotifications(data: WorkspaceData, todayISO: string): NotificationItem[] {
  const list: NotificationItem[] = [];
  const feas = calculatePlanFeasibility(data.lessons, data.availability, data.externalClasses, todayISO);
  const todaySessions = data.sessions.filter((s) => s.date === todayISO);
  const incompleteToday = todaySessions.filter((s) => !s.completed);
    const dow = getDayOfWeek(todayISO);

  if (data.settings.notifications.studyAndRevision) {
    if (dow === data.availability.restDay) {
      list.push({
        id: `notif_rest_${todayISO}`,
        category: 'schedule',
        titleAr: 'يوم راحتك الأسبوعي',
        titleEn: 'Your Weekly Rest Day',
        bodyAr: 'اليوم مخصص للراحة واستعادة النشاط — لا توجد مهام دراسية مجدولة.',
        bodyEn: 'Today is protected for rest and recovery—no study blocks are scheduled.',
        createdAt: todayISO,
        read: data.readNotificationIds.includes(`notif_rest_${todayISO}`),
      });
    } else if (incompleteToday.length > 0) {
      const nextTask = incompleteToday[0];
      const subjAr = localizeDisplayText(nextTask.subjectName, 'ar');
      const subjEn = localizeDisplayText(nextTask.subjectName, 'en');
      const lessonAr = localizeDisplayText(nextTask.lessonTitle, 'ar');
      const lessonEn = localizeDisplayText(nextTask.lessonTitle, 'en');
      list.push({
        id: `notif_next_${nextTask.id}`,
        category: 'study',
        titleAr: `جلسة قادمة: ${subjAr}`,
        titleEn: `Upcoming Session: ${subjEn}`,
        bodyAr: `موعدك مع «${lessonAr}» الساعة ${nextTask.startTime}. خطوة هادئة وتُنجزها.`,
        bodyEn: `"${lessonEn}" starts at ${nextTask.startTime}. Take it one step at a time.`,
        createdAt: todayISO,
        read: data.readNotificationIds.includes(`notif_next_${nextTask.id}`),
      });
    } else if (todaySessions.length > 0) {
      list.push({
        id: `notif_done_${todayISO}`,
        category: 'achievement',
        titleAr: 'أحسنت! أنهيت مهام اليوم',
        titleEn: 'Great job! All today’s tasks done',
        bodyAr: `أتممت جميع المهام الدراسية لليوم وحافظت على سلسلة ${data.profile.streakCount} يومًا.`,
        bodyEn: `You completed every academic session today and kept your ${data.profile.streakCount}-day streak alive.`,
        createdAt: todayISO,
        read: data.readNotificationIds.includes(`notif_done_${todayISO}`),
      });
    }

    const todayClasses = data.externalClasses.filter((c) => c.dayOfWeek === dow);
    if (todayClasses.length > 0) {
      const cls = todayClasses[0];
      const clsAr = localizeDisplayText(cls.subjectName, 'ar');
      const clsEn = localizeDisplayText(cls.subjectName, 'en');
      list.push({
        id: `notif_class_${cls.id}_${todayISO}`,
        category: 'schedule',
        titleAr: `تذكير درس خارجي: ${clsAr}`,
        titleEn: `External Class Today: ${clsEn}`,
        bodyAr: `لديك حصة ${clsAr} من ${cls.startTime} إلى ${cls.endTime} — تم تفريغ هذا الوقت في جدولك.`,
        bodyEn: `${clsEn} class from ${cls.startTime} to ${cls.endTime} is blocked off in your schedule.`,
        createdAt: todayISO,
        read: data.readNotificationIds.includes(`notif_class_${cls.id}_${todayISO}`),
      });
    }
  }

  if (data.settings.notifications.backlogAndAi) {
    if (data.profile.backlogDaysCount >= 5) {
      list.push({
        id: 'notif_backlog_5d',
        category: 'backlog',
        titleAr: 'تنبيه تراكم 5 أيام',
        titleEn: '5-Day Backlog Alert',
        bodyAr: 'تراكمت المهام لمدة 5 أيام؛ الخطة الحالية تحتاج لإعادة تنظيم مرنة حتى لا يتضاعف الضغط.',
        bodyEn: 'Tasks have accumulated for 5 days. Let MORAKMA AI reorganize your week smoothly.',
        createdAt: todayISO,
        read: data.readNotificationIds.includes('notif_backlog_5d'),
      });
    } else if (data.profile.backlogDaysCount >= 2) {
      list.push({
        id: 'notif_backlog_2d',
        category: 'backlog',
        titleAr: 'مهام متبقية من الأيام السابقة',
        titleEn: 'Unfinished Tasks Carrying Over',
        bodyAr: `لديك مهام متأخرة منذ ${data.profile.backlogDaysCount} أيام. يمكنك نقلها أو إعادة توزيع الأسبوع بهدوء.`,
        bodyEn: `You have unfinished tasks from the last ${data.profile.backlogDaysCount} days. Rebalance your week anytime.`,
        createdAt: todayISO,
        read: data.readNotificationIds.includes('notif_backlog_2d'),
      });
    }

    if (!feas.isFeasible) {
      list.push({
        id: 'notif_deficit',
        category: 'ai',
        titleAr: 'عجز في الوقت المتاح',
        titleEn: 'Schedule Time Deficit Detected',
        bodyAr: `الوقت المتاح (${feas.totalAvailableHours} س) أقل من المطلوب (${feas.totalRemainingHours} س) بمقدار ${feas.deficitHours} ساعة.`,
        bodyEn: `Available time (${feas.totalAvailableHours}h) is ${feas.deficitHours}h short of remaining study (${feas.totalRemainingHours}h).`,
        createdAt: todayISO,
        read: data.readNotificationIds.includes('notif_deficit'),
      });
    }
  }

  if (data.settings.notifications.examsAndMilestones) {
    if (data.profile.streakCount >= 7) {
      list.push({
        id: `notif_streak_${data.profile.streakCount}`,
        category: 'achievement',
        titleAr: `سلسلة التزام رائعة: ${data.profile.streakCount} يومًا`,
        titleEn: `Streak Milestone: ${data.profile.streakCount} Days`,
        bodyAr: 'استمرارك اليومي يبني فارقًا حقيقيًا. واصل بنفس الوتيرة الهادئة.',
        bodyEn: 'Your daily consistency is paying off. Keep up the steady momentum.',
        createdAt: todayISO,
        read: data.readNotificationIds.includes(`notif_streak_${data.profile.streakCount}`),
      });
    }

    if (data.exams.length > 0) {
      const latest = data.exams[0];
      const pct = Math.round((latest.score / latest.maxScore) * 100);
      const exSubjAr = localizeDisplayText(latest.subjectName, 'ar');
      const exSubjEn = localizeDisplayText(latest.subjectName, 'en');
      list.push({
        id: `notif_exam_${latest.id}`,
        category: 'exam',
        titleAr: `تحليل امتحان ${exSubjAr} (${pct}%)`,
        titleEn: `${exSubjEn} Exam Analyzed (${pct}%)`,
        bodyAr: latest.aiAnalysis ? localizeDisplayText(latest.aiAnalysis, 'ar') : `تم حفظ نتيجتك (${latest.score}/${latest.maxScore}) وتحديث أولويات المراجعة.`,
        bodyEn: latest.aiAnalysis ? localizeDisplayText(latest.aiAnalysis, 'en') : `Saved score (${latest.score}/${latest.maxScore}) and updated revision priorities.`,
        createdAt: latest.date,
        read: data.readNotificationIds.includes(`notif_exam_${latest.id}`),
      });
    }
  }

  return list;
}

export function formatDurationText(mins: number, lang: Language): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (lang === 'ar') {
    if (h > 0 && m > 0) return `${h}س ${m}د`;
    if (h > 0) return `${h} ساعة`;
    return `${m} د`;
  }
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h} hr`;
  return `${m}m`;
}
