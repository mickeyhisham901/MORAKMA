import React, { useMemo, useState } from 'react';
import { ExamRecord, Language, StudySession, WorkspaceData } from '../types/morakma';
import { api } from '../utils/api';
import { formatShortDate, localizeDisplayText, T } from '../utils/i18n';
import { addDaysISO, getTodayISO } from '../utils/planner';
import { MaterialIcon } from './MaterialIcon';

interface ExamsViewProps {
  workspace: WorkspaceData;
  onAddExam: (exam: ExamRecord) => void;
  onAddRevisionSession: (session: StudySession) => void;
}

export const ExamsView: React.FC<ExamsViewProps> = ({
  workspace,
  onAddExam,
  onAddRevisionSession,
}) => {
  const lang: Language = workspace.settings.language;
  const todayISO = getTodayISO();

  const [showForm, setShowForm] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedLessonIds, setSelectedLessonIds] = useState<string[]>([]);
  const [score, setScore] = useState<string>('');
  const [maxScore, setMaxScore] = useState<string>('');
  const [perLessonMode, setPerLessonMode] = useState(false);
  const [lessonScores, setLessonScores] = useState<Record<string, { score: string; maxScore: string }>>({});
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [filterSubjectId, setFilterSubjectId] = useState<string>('all');
  const [addedRevisionId, setAddedRevisionId] = useState<string | null>(null);

  const subjectLessons = useMemo(
    () => workspace.lessons.filter((l) => l.subjectId === selectedSubjectId),
    [workspace.lessons, selectedSubjectId]
  );

  const filteredExams = useMemo(() => {
    const list =
      filterSubjectId === 'all'
        ? workspace.exams
        : workspace.exams.filter((e) => e.subjectId === filterSubjectId);
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [workspace.exams, filterSubjectId]);

  const chartExams = useMemo(() => {
    return [...filteredExams].reverse().slice(-5);
  }, [filteredExams]);

  const chartStats = useMemo(() => {
    if (chartExams.length === 0) return { avg: 0, delta: 0 };
    const pcts = chartExams.map((e) => Math.round((e.score / Math.max(1, e.maxScore)) * 100));
    const avg = Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length);
    const delta = pcts.length >= 2 ? pcts[pcts.length - 1] - pcts[0] : 0;
    return { avg, delta };
  }, [chartExams]);

  const latestExam = filteredExams[0] || workspace.exams[0];

  const toggleLessonSelection = (id: string) => {
    setSelectedLessonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    const subj = workspace.subjects.find((s) => s.id === selectedSubjectId);
    if (!subj || score.trim() === '' || maxScore.trim() === '') return;

    const numericScore = Number(score);
    const numericMax = Number(maxScore);
    if (Number.isNaN(numericScore) || Number.isNaN(numericMax)) return;

    const chosenLessons =
      selectedLessonIds.length > 0
        ? workspace.lessons.filter((l) => selectedLessonIds.includes(l.id))
        : workspace.lessons.filter((l) => l.subjectId === subj.id).slice(0, 2);

    const parsedLessonScores: Record<string, { score: number; maxScore: number }> = {};
    if (perLessonMode) {
      for (const [lid, val] of Object.entries(lessonScores)) {
        if (val.score.trim() !== '' && val.maxScore.trim() !== '') {
          parsedLessonScores[lid] = {
            score: Math.max(0, Number(val.score)),
            maxScore: Math.max(1, Number(val.maxScore)),
          };
        }
      }
    }

    const newExam: ExamRecord = {
      id: `exam_${Date.now()}`,
      subjectId: subj.id,
      subjectName: subj.name,
      date: todayISO,
      score: Math.max(0, numericScore),
      maxScore: Math.max(1, numericMax),
      lessonIds: chosenLessons.map((l) => l.id),
      lessonNames: chosenLessons.map((l) => l.title),
      lessonScores: perLessonMode && Object.keys(parsedLessonScores).length > 0 ? parsedLessonScores : undefined,
    };

    setAnalyzing(true);
    setAiError(null);
    try {
      const res = await api.analyzeExam(newExam, workspace);
      newExam.aiAnalysis = res.analysis;
      if (res.needsExtraRevision) {
        newExam.suggestedRevisionLesson = res.suggestedLessonTitle;
      }
      onAddExam(newExam);
      setShowForm(false);
      setSelectedSubjectId('');
      setScore('');
      setMaxScore('');
      setSelectedLessonIds([]);
      setPerLessonMode(false);
      setLessonScores({});
    } catch (err) {
      // Still save the exam permanently, and transparently surface AI error
      onAddExam(newExam);
      setAiError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تم حفظ الدرجة، لكن تعذر تحليلها بالذكاء الاصطناعي حاليًا.'
          : 'Exam saved, but AI analysis is temporarily unavailable.'
      );
      setShowForm(false);
      setSelectedSubjectId('');
      setScore('');
      setMaxScore('');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleScheduleSuggestedRevision = (exam: ExamRecord) => {
    const lessonTitle = exam.suggestedRevisionLesson || exam.lessonNames[0] || exam.subjectName;
    const matchedLesson = workspace.lessons.find(
      (l) => l.subjectId === exam.subjectId && l.title === lessonTitle
    );
    const revDate = addDaysISO(todayISO, 1);
    const session: StudySession = {
      id: `sess_exam_rev_${Date.now()}`,
      date: revDate,
      startTime: '17:00',
      endTime: '17:45',
      durationMinutes: 45,
      subjectId: exam.subjectId,
      subjectName: exam.subjectName,
      lessonId: matchedLesson?.id || exam.lessonIds[0] || '',
      lessonTitle,
      type: 'revision',
      completed: false,
      source: 'exam_analysis',
    };
    onAddRevisionSession(session);
    setAddedRevisionId(exam.id);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header + Add Exam */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {T.myExams[lang]}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {T.examsSubtitle[lang]}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((prev) => {
              const next = !prev;
              if (next) {
                setSelectedSubjectId('');
                setScore('');
                setMaxScore('');
                setSelectedLessonIds([]);
                setPerLessonMode(false);
                setLessonScores({});
              }
              return next;
            });
          }}
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-opacity hover:opacity-90 cursor-pointer shrink-0"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          <span>{T.addExam[lang]}</span>
        </button>
      </div>

      {/* Add Exam Form */}
      {showForm && (
        <form
          onSubmit={handleSaveExam}
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {lang === 'ar' ? 'تسجيل نتيجة امتحان' : 'Record Exam Score'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer p-1"
            >
              <MaterialIcon name="close" className="text-[18px]" />
            </button>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar' ? 'المادة' : 'Subject'}
            </span>
            <select
              required
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setSelectedLessonIds([]);
              }}
              className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="" disabled>
                {lang === 'ar' ? 'اختر المادة...' : 'Select subject...'}
              </option>
              {workspace.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {localizeDisplayText(s.name, lang)}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar' ? 'الدرجة المحصلة' : 'Score Obtained'}
              </span>
              <input
                type="number"
                required
                min={0}
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder={lang === 'ar' ? 'أدخل الدرجة' : 'Enter score'}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar' ? 'الدرجة النهائية' : 'Max Score'}
              </span>
              <input
                type="number"
                required
                min={1}
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                placeholder={lang === 'ar' ? 'الدرجة الكاملة' : 'Total score'}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-mono text-mono-md tabular-nums"
              />
            </label>
          </div>

          {subjectLessons.length > 0 && (
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'الدروس المشمولة بالامتحان' : 'Covered Lessons'}
                </span>
                <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perLessonMode}
                    onChange={(e) => setPerLessonMode(e.target.checked)}
                    className="rounded text-light-primary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? 'درجة لكل درس' : 'Per-lesson score'}
                  </span>
                </label>
              </div>
              <div className="flex flex-wrap gap-gutter-xs">
                {subjectLessons.map((lesson) => {
                  const active = selectedLessonIds.includes(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => toggleLessonSelection(lesson.id)}
                      className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md border cursor-pointer ${
                        active
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant/50'
                      }`}
                    >
                      {localizeDisplayText(lesson.title, lang)}
                    </button>
                  );
                })}
              </div>

              {perLessonMode && selectedLessonIds.length > 0 && (
                <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
                  {selectedLessonIds.map((lid) => {
                    const l = subjectLessons.find((x) => x.id === lid);
                    if (!l) return null;
                    const entry = lessonScores[lid] || { score: '', maxScore: '' };
                    return (
                      <div key={lid} className="flex items-center justify-between gap-gutter-sm text-body-sm">
                        <span className="truncate flex-1">{localizeDisplayText(l.title, lang)}</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={entry.score}
                            placeholder="-"
                            onChange={(e) =>
                              setLessonScores({
                                ...lessonScores,
                                [lid]: { ...entry, score: e.target.value },
                              })
                            }
                            className="w-14 rounded border border-light-outline-variant px-1.5 py-0.5 font-mono text-mono-md"
                          />
                          <span>/</span>
                          <input
                            type="number"
                            min={1}
                            value={entry.maxScore}
                            placeholder="-"
                            onChange={(e) =>
                              setLessonScores({
                                ...lessonScores,
                                [lid]: { ...entry, maxScore: e.target.value },
                              })
                            }
                            className="w-14 rounded border border-light-outline-variant px-1.5 py-0.5 font-mono text-mono-md"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={analyzing}
            className="w-full py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer disabled:opacity-60"
          >
            {analyzing
              ? lang === 'ar'
                ? 'جاري تحليل النتيجة بالذكاء الاصطناعي...'
                : 'Analyzing with MORAKMA AI...'
              : lang === 'ar'
              ? 'حفظ وتحليل النتيجة'
              : 'Save & Analyze Score'}
          </button>
        </form>
      )}

      {aiError && (
        <div role="alert" className="p-gutter-md rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm">
          {aiError}
        </div>
      )}

      {/* Subject Filter Chips */}
      <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
        <button
          type="button"
          onClick={() => setFilterSubjectId('all')}
          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md shrink-0 cursor-pointer ${
            filterSubjectId === 'all'
              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
              : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          {T.allSubjects[lang]}
        </button>
        {workspace.subjects.map((subj) => (
          <button
            key={subj.id}
            type="button"
            onClick={() => setFilterSubjectId(subj.id)}
            className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-md shrink-0 cursor-pointer ${
              filterSubjectId === subj.id
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {localizeDisplayText(subj.name, lang)}
          </button>
        ))}
      </div>

      {/* Score Progression SVG Chart */}
      <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {T.scoreProgression[lang]}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {chartExams.length > 0
                ? lang === 'ar'
                  ? `آخر ${chartExams.length} امتحانات · ${chartStats.delta >= 0 ? `تحسن +${chartStats.delta}%` : `تغير ${chartStats.delta}%`}`
                  : `Last ${chartExams.length} exams · ${chartStats.delta >= 0 ? `+${chartStats.delta}% improvement` : `${chartStats.delta}% change`}`
                : lang === 'ar'
                ? 'أضف امتحانًا لعرض المنحنى'
                : 'Add an exam to track progress'}
            </p>
          </div>
          {chartExams.length > 0 && (
            <span className="font-mono text-mono-lg tabular-nums text-success">
              {chartStats.avg}% {lang === 'ar' ? 'متوسط' : 'avg'}
            </span>
          )}
        </header>

        {chartExams.length > 0 && (
          <svg viewBox="0 0 320 110" className="w-full h-28" role="img" aria-label={T.scoreProgression[lang]}>
            <line x1="20" y1="20" x2="300" y2="20" stroke="#DAE5E2" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="20" y1="55" x2="300" y2="55" stroke="#DAE5E2" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="20" y1="90" x2="300" y2="90" stroke="#DAE5E2" strokeWidth="1" />
            {(() => {
              const pts = chartExams.map((ex, idx) => {
                const pct = Math.min(100, Math.max(0, Math.round((ex.score / Math.max(1, ex.maxScore)) * 100)));
                const x =
                  chartExams.length === 1
                    ? 160
                    : Math.round(35 + (idx * 250) / (chartExams.length - 1));
                const y = Math.round(90 - (pct / 100) * 68);
                return { x, y, pct };
              });
              const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
              return (
                <>
                  {pts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#00524B"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={poly}
                    />
                  )}
                  {pts.map((p, i) => (
                    <g key={i}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="5"
                        fill={i === pts.length - 1 ? '#15803D' : '#00524B'}
                      />
                      <text
                        x={p.x}
                        y="105"
                        textAnchor="middle"
                        fill={i === pts.length - 1 ? '#15803D' : '#6F7977'}
                        fontSize="11"
                        fontWeight={i === pts.length - 1 ? '600' : '400'}
                        fontFamily="Red Hat Mono, monospace"
                      >
                        {p.pct}%
                      </text>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>
        )}
      </article>

      {/* AI Exam Analysis Alert */}
      {latestExam?.aiAnalysis && (
        <div
          role="alert"
          className="flex flex-col gap-gutter-sm p-gutter-lg rounded-lg bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 text-light-on-secondary-container dark:text-dark-on-secondary-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40"
        >
          <div className="flex items-start gap-gutter-md">
            <MaterialIcon name="auto_awesome" className="text-[20px] shrink-0 mt-0.5 text-light-primary dark:text-dark-primary" />
            <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                {lang === 'ar'
                  ? `تحليل النتيجة · ${localizeDisplayText(latestExam.subjectName, 'ar')}`
                  : `Score Analysis · ${localizeDisplayText(latestExam.subjectName, 'en')}`}
              </span>
              <p className="font-body text-body-md text-pretty">
                {localizeDisplayText(latestExam.aiAnalysis, lang)}
              </p>
            </div>
          </div>

          {latestExam.suggestedRevisionLesson && (
            <div className="flex justify-end">
              {addedRevisionId === latestExam.id ? (
                <span className="font-label text-label-md text-success">
                  {lang === 'ar' ? '✓ أُضيفت جلسة المراجعة إلى جدول الغد' : '✓ Added to tomorrow’s schedule'}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleScheduleSuggestedRevision(latestExam)}
                  className="px-gutter-md py-gutter-xs rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                >
                  {lang === 'ar'
                    ? `جدولة مراجعة: ${localizeDisplayText(latestExam.suggestedRevisionLesson, 'ar')}`
                    : `Schedule Revision: ${localizeDisplayText(latestExam.suggestedRevisionLesson, 'en')}`}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Exam History */}
      <section className="flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
          {T.examHistory[lang]}
        </h2>
        <div className="flex flex-col gap-gutter-sm">
          {filteredExams.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant bg-light-surface-container-low dark:bg-dark-surface-container rounded-lg p-gutter-md">
              {lang === 'ar' ? 'لا توجد امتحانات مسجلة في هذا التصنيف.' : 'No exams recorded yet.'}
            </p>
          ) : (
            filteredExams.map((ex) => {
              const pct = Math.round((ex.score / Math.max(1, ex.maxScore)) * 100);
              const badgeColor = pct >= 85 ? 'text-success' : pct >= 70 ? 'text-warning' : 'text-light-error dark:text-dark-error';
              const displaySubj = localizeDisplayText(ex.subjectName, lang);
              const displayLessons = ex.lessonNames.map((n) => localizeDisplayText(n, lang)).join(lang === 'ar' ? '، ' : ', ');
              return (
                <article
                  key={ex.id}
                  className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                      {lang === 'ar' ? `امتحان ${displaySubj}` : `${displaySubj} Exam`}
                    </h3>
                    <span className={`font-mono text-mono-lg tabular-nums ${badgeColor}`}>
                      {ex.score}/{ex.maxScore} · {pct}%
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {displayLessons} · {formatShortDate(ex.date, lang)}
                  </p>
                </article>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
