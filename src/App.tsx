import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiAssistantView } from './components/AiAssistantView';
import { AppHeader } from './components/AppHeader';
import { BottomNav, MainTab } from './components/BottomNav';
import { DailyTasksView } from './components/DailyTasksView';
import { ExamsView } from './components/ExamsView';
import { HomeView } from './components/HomeView';
import {
  NotificationsModal,
  StreakModal,
  UnderstandingPromptModal,
} from './components/Modals';
import { OnboardingWizard } from './components/OnboardingWizard';
import { OfflineIndicator } from './components/PWAInstallControls';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { WelcomeAuthScreen } from './components/WelcomeAuthScreen';
import {
  AppSettings,
  ChatMessage,
  ExamRecord,
  FontChoice,
  Language,
  ScheduleProposal,
  StudySession,
  ThemeMode,
  UnderstandingLevel,
  WorkspaceData,
} from './types/morakma';
import { api, setMemoryToken } from './utils/api';
import {
  addDaysISO,
  generateNotifications,
  getNextSpacedRevisionDate,
  getTodayISO,
  moveUnfinishedToTomorrow,
  reorganizeCurrentWeek,
} from './utils/planner';

function resolveFontStack(choice: FontChoice, lang: Language): string {
  switch (choice) {
    case 'Tajawal':
      return '"Tajawal", "Cairo", sans-serif';
    case 'Noto Sans Arabic':
      return '"Noto Sans Arabic", "Cairo", sans-serif';
    case 'System':
      return 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    case 'Cairo':
    default:
      return lang === 'ar' ? '"Cairo", sans-serif' : '"Cairo", system-ui, sans-serif';
  }
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);

  // Pre-auth preferences
  const [guestLang, setGuestLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('morakma_guest_lang');
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });
  const [guestTheme, setGuestTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('morakma_guest_theme');
      return saved === 'dark' || saved === 'system' ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  // Active navigation & overlays
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [showSettings, setShowSettings] = useState(false);
  const [setupEditStep, setSetupEditStep] = useState<1 | 2 | 3 | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [understandingTarget, setUnderstandingTarget] = useState<{
    lessonId: string;
    lessonTitle: string;
    subjectName: string;
  } | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  const activeLang: Language = workspace?.settings.language || guestLang;
  const activeTheme: ThemeMode = workspace?.settings.theme || guestTheme;
  const activeFont: FontChoice = workspace?.settings.fontFamily || 'Cairo';
  const activeScale: number = workspace?.settings.fontSizePct || 100;

  // Apply dir, lang, dark class, font family, and font scale globally
  useEffect(() => {
    const html = document.documentElement;
    html.lang = activeLang;
    html.dir = activeLang === 'ar' ? 'rtl' : 'ltr';
    document.title =
      activeLang === 'ar'
        ? 'مُراكمة — رتّب وقتك.. وخلّي الباقي علينا'
        : "MORAKMA — Organize Your Time. We'll Handle the Plan.";
    html.style.setProperty('--app-font-family', resolveFontStack(activeFont, activeLang));
    html.style.setProperty('--app-font-scale', String(activeScale / 100));

    const applyDarkClass = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark = activeTheme === 'dark' || (activeTheme === 'system' && prefersDark);
      html.classList.toggle('dark', shouldBeDark);
    };

    applyDarkClass();

    if (activeTheme === 'system' && typeof window !== 'undefined' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      mql.addEventListener('change', applyDarkClass);
      return () => mql.removeEventListener('change', applyDarkClass);
    }
  }, [activeLang, activeTheme, activeFont, activeScale]);

  // Restore session on initial mount
  useEffect(() => {
    let active = true;
    api
      .me()
      .then((res) => {
        if (active && res.workspace) {
          setWorkspace(res.workspace);
        }
      })
      .catch(() => {
        // Not logged in
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace mutations to backend
  const persistWorkspace = useCallback((next: WorkspaceData) => {
    setWorkspace(next);
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      api.saveWorkspace(next).catch(() => {
        // Ignore transient background save errors; next edit retries
      });
    }, 250);
  }, []);

  const updateWorkspace = useCallback(
    (updater: (prev: WorkspaceData) => WorkspaceData) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = window.setTimeout(() => {
          api.saveWorkspace(next).catch(() => {});
        }, 250);
        return next;
      });
    },
    []
  );

  const notifications = useMemo(() => {
    if (!workspace) return [];
    return generateNotifications(workspace, getTodayISO());
  }, [workspace]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleToggleSession = useCallback(
    (sessionId: string) => {
      let promptLesson: { lessonId: string; lessonTitle: string; subjectName: string } | null = null;
      const todayISO = getTodayISO();

      updateWorkspace((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target) return prev;

        const nextCompleted = !target.completed;
        const sessions = prev.sessions.map((s) =>
          s.id === sessionId ? { ...s, completed: nextCompleted } : s
        );

        let lessons = prev.lessons;
        const matchedLesson = prev.lessons.find((l) => l.id === target.lessonId);
        if (matchedLesson) {
          const deltaHours = (target.durationMinutes / 60) * (nextCompleted ? 1 : -1);
          lessons = prev.lessons.map((l) => {
            if (l.id !== matchedLesson.id) return l;
            const nextHours = Math.max(0, Math.round((l.completedHours + deltaHours) * 10) / 10);
            const isNowCompleted =
              nextCompleted && (target.type === 'practice' || nextHours >= l.estimatedHours)
                ? true
                : !nextCompleted && l.completed && target.type === 'study'
                ? false
                : l.completed;
            return {
              ...l,
              completedHours: nextHours,
              completed: isNowCompleted,
            };
          });

          if (nextCompleted && target.type === 'study' && matchedLesson.understanding === 'unrated') {
            promptLesson = {
              lessonId: matchedLesson.id,
              lessonTitle: matchedLesson.title,
              subjectName: target.subjectName,
            };
          }
        }

        // Update streak when all today's academic tasks are completed (personal side tasks stay separate)
        let profile = prev.profile;
        const todayAcademic = sessions.filter((s) => s.date === todayISO);
        if (
          todayAcademic.length > 0 &&
          todayAcademic.every((s) => s.completed) &&
          prev.profile.lastStreakCompletedDate !== todayISO
        ) {
          profile = {
            ...prev.profile,
            streakCount: prev.profile.streakCount + 1,
            lastStreakCompletedDate: todayISO,
            backlogDaysCount: 0,
          };
        }

        return { ...prev, sessions, lessons, profile };
      });

      if (promptLesson) {
        setUnderstandingTarget(promptLesson);
      }
    },
    [updateWorkspace]
  );

  const handleSelectUnderstanding = useCallback(
    (level: UnderstandingLevel) => {
      if (!understandingTarget) return;
      const todayISO = getTodayISO();

      updateWorkspace((prev) => {
        const lesson = prev.lessons.find((l) => l.id === understandingTarget.lessonId);
        if (!lesson) return prev;

        const { nextDate, nextStage } = getNextSpacedRevisionDate(
          todayISO,
          level,
          lesson.revisionStage
        );

        const lessons = prev.lessons.map((l) =>
          l.id === lesson.id
            ? {
                ...l,
                understanding: level,
                revisionStage: nextStage,
                nextRevisionDate: nextDate,
              }
            : l
        );

        // Add spaced revision block on nextDate if not already present
        const revExists = prev.sessions.some(
          (s) => s.lessonId === lesson.id && s.type === 'revision' && s.date === nextDate
        );
        const sessions = revExists
          ? prev.sessions
          : [
              ...prev.sessions,
              {
                id: `sess_spaced_${lesson.id}_${nextDate}`,
                date: nextDate,
                startTime: '18:00',
                endTime: level === 'not_understood' ? '19:00' : '18:45',
                durationMinutes: level === 'not_understood' ? 60 : 45,
                subjectId: lesson.subjectId,
                subjectName: understandingTarget.subjectName,
                lessonId: lesson.id,
                lessonTitle: lesson.title,
                type: 'revision' as const,
                completed: false,
                source: 'spaced_revision' as const,
              },
            ].sort((a, b) =>
              a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)
            );

        return { ...prev, lessons, sessions };
      });

      setUnderstandingTarget(null);
    },
    [understandingTarget, updateWorkspace]
  );

  const handleCompleteRevisionLesson = useCallback(
    (lessonId: string) => {
      const todayISO = getTodayISO();
      updateWorkspace((prev) => {
        const lessons = prev.lessons.map((l) => {
          if (l.id !== lessonId) return l;
          const next = getNextSpacedRevisionDate(
            todayISO,
            l.understanding === 'unrated' ? 'understood' : l.understanding,
            l.revisionStage
          );
          return {
            ...l,
            understanding: l.understanding === 'not_understood' ? ('needs_revision' as const) : ('understood' as const),
            revisionStage: next.nextStage,
            nextRevisionDate: next.nextDate,
          };
        });
        return { ...prev, lessons };
      });
    },
    [updateWorkspace]
  );

  const handleMoveToTomorrow = useCallback(() => {
    const todayISO = getTodayISO();
    updateWorkspace((prev) => ({
      ...prev,
      sessions: moveUnfinishedToTomorrow(prev.sessions, todayISO, prev.availability.restDay),
    }));
  }, [updateWorkspace]);

  const handleReorganizeWeek = useCallback(() => {
    const todayISO = getTodayISO();
    updateWorkspace((prev) => ({
      ...prev,
      sessions: reorganizeCurrentWeek(
        prev.sessions,
        prev.availability,
        prev.externalClasses,
        todayISO
      ),
      profile: {
        ...prev.profile,
        backlogDaysCount: 0,
      },
    }));
  }, [updateWorkspace]);

  const handleAddPersonalTask = useCallback(
    (title: string, time: string) => {
      const todayISO = getTodayISO();
      updateWorkspace((prev) => ({
        ...prev,
        personalTasks: [
          ...prev.personalTasks,
          {
            id: `pt_${Date.now()}`,
            title,
            time,
            date: todayISO,
            completed: false,
          },
        ],
      }));
    },
    [updateWorkspace]
  );

  const handleTogglePersonalTask = useCallback(
    (taskId: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        personalTasks: prev.personalTasks.map((t) =>
          t.id === taskId ? { ...t, completed: !t.completed } : t
        ),
      }));
    },
    [updateWorkspace]
  );

  const handleDeletePersonalTask = useCallback(
    (taskId: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        personalTasks: prev.personalTasks.filter((t) => t.id !== taskId),
      }));
    },
    [updateWorkspace]
  );

  const handleAddExam = useCallback(
    (exam: ExamRecord) => {
      updateWorkspace((prev) => ({
        ...prev,
        exams: [exam, ...prev.exams],
      }));
    },
    [updateWorkspace]
  );

  const handleAddSession = useCallback(
    (session: StudySession) => {
      updateWorkspace((prev) => ({
        ...prev,
        sessions: [...prev.sessions, session].sort((a, b) =>
          a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)
        ),
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateSession = useCallback(
    (sessionId: string, patch: Partial<StudySession>) => {
      updateWorkspace((prev) => ({
        ...prev,
        sessions: prev.sessions
          .map((s) => (s.id === sessionId ? { ...s, ...patch } : s))
          .sort((a, b) =>
            a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)
          ),
      }));
    },
    [updateWorkspace]
  );

  const handleProposalAction = useCallback(
    (messageId: string, proposal: ScheduleProposal, approved: boolean) => {
      const todayISO = getTodayISO();
      updateWorkspace((prev) => {
        let nextSessions = prev.sessions;
        let nextAvailability = prev.availability;

        if (approved) {
          if (proposal.actionType === 'reorganize_week') {
            nextSessions = reorganizeCurrentWeek(
              prev.sessions,
              prev.availability,
              prev.externalClasses,
              todayISO
            );
          } else if (proposal.actionType === 'adjust_hours' && proposal.payload?.newDailyHours) {
            nextAvailability = {
              ...prev.availability,
              dailyStudyHours: Math.max(1, Math.min(14, proposal.payload.newDailyHours)),
            };
            nextSessions = reorganizeCurrentWeek(
              prev.sessions,
              nextAvailability,
              prev.externalClasses,
              todayISO
            );
          } else if (proposal.actionType === 'add_revision') {
            const targetDate = addDaysISO(todayISO, 1);
            const dur = proposal.payload?.durationMinutes || 45;
            const subject =
              prev.subjects.find((s) => s.name === proposal.payload?.subjectName) || prev.subjects[0];
            if (subject) {
              nextSessions = [
                ...prev.sessions,
                {
                  id: `sess_ai_${Date.now()}`,
                  date: targetDate,
                  startTime: '17:30',
                  endTime: dur === 60 ? '18:30' : '18:15',
                  durationMinutes: dur,
                  subjectId: subject.id,
                  subjectName: subject.name,
                  lessonId: '',
                  lessonTitle:
                    proposal.payload?.lessonTitle ||
                    (prev.settings.language === 'ar' ? 'مراجعة مركزة' : 'Focused Revision'),
                  type: 'revision' as const,
                  completed: false,
                  source: 'ai_proposal' as const,
                },
              ].sort((a, b) =>
                a.date === b.date ? a.startTime.localeCompare(b.startTime) : a.date.localeCompare(b.date)
              );
            }
          }
        }

        const nextHistory = prev.chatHistory.map((m) =>
          m.id === messageId && m.proposal
            ? {
                ...m,
                proposal: {
                  ...m.proposal,
                  status: approved ? ('approved' as const) : ('rejected' as const),
                },
              }
            : m
        );

        return {
          ...prev,
          availability: nextAvailability,
          sessions: nextSessions,
          chatHistory: nextHistory,
        };
      });
    },
    [updateWorkspace]
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      updateWorkspace((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
          notifications: patch.notifications
            ? { ...prev.settings.notifications, ...patch.notifications }
            : prev.settings.notifications,
        },
      }));
    },
    [updateWorkspace]
  );

  const handleLogout = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    try {
      await api.logout();
    } catch {
      // Clear local session regardless
    }
    setMemoryToken(null);
    setWorkspace(null);
    setShowSettings(false);
    setSetupEditStep(null);
    setActiveTab('home');
  }, []);

  const handleDeleteAccount = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await api.deleteAccount();
    try {
      sessionStorage.removeItem('morakma_session_verse_idx');
    } catch {}
    setMemoryToken(null);
    setWorkspace(null);
    setShowSettings(false);
    setSetupEditStep(null);
    setActiveTab('home');
  }, []);

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface dark:bg-dark-surface text-light-primary dark:text-dark-primary">
        <div className="flex flex-col items-center gap-gutter-sm">
          <div className="w-12 h-12 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-headline text-headline-md">
            M
          </div>
          <span className="font-label text-label-md">
            {activeLang === 'ar' ? 'جاري التحميل...' : 'Loading MORAKMA...'}
          </span>
        </div>
      </div>
    );
  }

  // Unauthenticated -> Welcome & Auth
  if (!workspace) {
    return (
      <WelcomeAuthScreen
        lang={guestLang}
        theme={guestTheme}
        onChangeLang={(nextLang) => {
          setGuestLang(nextLang);
          try {
            localStorage.setItem('morakma_guest_lang', nextLang);
          } catch {}
        }}
        onChangeTheme={(nextTheme) => {
          setGuestTheme(nextTheme);
          try {
            localStorage.setItem('morakma_guest_theme', nextTheme);
          } catch {}
        }}
        onAuthenticated={(ws) => {
          setWorkspace(ws);
          setActiveTab('home');
        }}
      />
    );
  }

  // Onboarding Wizard (first-time setup OR editing syllabus)
  if (!workspace.profile.onboardingCompleted || setupEditStep !== null) {
    return (
      <OnboardingWizard
        workspace={workspace}
        initialStep={setupEditStep || 1}
        onUpdateWorkspace={persistWorkspace}
        onFinish={() => {
          setSetupEditStep(null);
          setShowSettings(false);
          setActiveTab('home');
        }}
        onCancel={
          workspace.profile.onboardingCompleted ? () => setSetupEditStep(null) : undefined
        }
      />
    );
  }

  // Settings View
  if (showSettings) {
    return (
      <SettingsView
        workspace={workspace}
        onUpdateSettings={handleUpdateSettings}
        onManageSyllabus={() => {
          setShowSettings(false);
          setSetupEditStep(1);
        }}
        onBack={() => setShowSettings(false)}
        onLogout={handleLogout}
        onDeleteAccount={handleDeleteAccount}
      />
    );
  }

  // Main 5-Tab Mobile Shell
  return (
    <div className="min-h-screen w-full flex flex-col max-w-md mx-auto bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface overflow-x-hidden">
      <AppHeader
        profile={workspace.profile}
        activeSubjectsCount={workspace.subjects.length}
        lang={workspace.settings.language}
        unreadNotifications={unreadNotifications}
        onOpenNotifications={() => setShowNotifications(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenStreak={() => setShowStreakModal(true)}
      />

      <main className="flex-1 px-page-margin py-gutter-lg">
        {activeTab === 'home' && (
          <HomeView
            workspace={workspace}
            onToggleSession={handleToggleSession}
            onDismissBanner={(id) =>
              updateWorkspace((prev) => ({
                ...prev,
                dismissedBannerIds: [...prev.dismissedBannerIds, id],
              }))
            }
            onNavigateTasks={() => setActiveTab('tasks')}
            onNavigateSetup={(step) => setSetupEditStep(step)}
            onNavigateSchedule={() => setActiveTab('schedule')}
            onCompleteRevisionLesson={handleCompleteRevisionLesson}
          />
        )}

        {activeTab === 'tasks' && (
          <DailyTasksView
            workspace={workspace}
            onToggleSession={handleToggleSession}
            onMoveToTomorrow={handleMoveToTomorrow}
            onReorganizeWeek={handleReorganizeWeek}
            onAddPersonalTask={handleAddPersonalTask}
            onTogglePersonalTask={handleTogglePersonalTask}
            onDeletePersonalTask={handleDeletePersonalTask}
          />
        )}

        {activeTab === 'schedule' && (
          <ScheduleView
            workspace={workspace}
            onToggleSession={handleToggleSession}
            onUpdateSession={handleUpdateSession}
            onUpdateDailyHours={(hours) =>
              updateWorkspace((prev) => ({
                ...prev,
                availability: { ...prev.availability, dailyStudyHours: hours },
              }))
            }
            onUpdateDeadline={(endDate) =>
              updateWorkspace((prev) => ({
                ...prev,
                availability: { ...prev.availability, planEndDate: endDate },
              }))
            }
            onReorganizeWeek={handleReorganizeWeek}
          />
        )}

        {activeTab === 'exams' && (
          <ExamsView
            workspace={workspace}
            onAddExam={handleAddExam}
            onAddRevisionSession={handleAddSession}
          />
        )}

        {activeTab === 'assistant' && (
          <AiAssistantView
            workspace={workspace}
            onAppendMessages={(msgs: ChatMessage[]) =>
              updateWorkspace((prev) => ({
                ...prev,
                chatHistory: [...prev.chatHistory, ...msgs],
              }))
            }
            onHandleProposal={handleProposalAction}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lang={workspace.settings.language}
      />

      <NotificationsModal
        open={showNotifications}
        lang={workspace.settings.language}
        notifications={notifications}
        onClose={() => setShowNotifications(false)}
        onMarkAllRead={() =>
          updateWorkspace((prev) => ({
            ...prev,
            readNotificationIds: Array.from(
              new Set([...prev.readNotificationIds, ...notifications.map((n) => n.id)])
            ),
          }))
        }
      />

      <StreakModal
        open={showStreakModal}
        lang={workspace.settings.language}
        streakCount={workspace.profile.streakCount}
        onClose={() => setShowStreakModal(false)}
      />

      <UnderstandingPromptModal
        lessonTitle={understandingTarget?.lessonTitle || null}
        subjectName={understandingTarget?.subjectName || ''}
        lang={workspace.settings.language}
        onSelect={handleSelectUnderstanding}
        onSkip={() => setUnderstandingTarget(null)}
      />

      <OfflineIndicator lang={workspace.settings.language} />
    </div>
  );
}
