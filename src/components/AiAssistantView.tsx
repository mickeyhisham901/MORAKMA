import React, { useEffect, useRef, useState } from 'react';
import { ChatMessage, Language, ScheduleProposal, WorkspaceData } from '../types/morakma';
import { api } from '../utils/api';
import { localizeDisplayText, T } from '../utils/i18n';
import { MaterialIcon } from './MaterialIcon';

interface AiAssistantViewProps {
  workspace: WorkspaceData;
  onAppendMessages: (msgs: ChatMessage[]) => void;
  onHandleProposal: (messageId: string, proposal: ScheduleProposal, approved: boolean) => void;
}

export const AiAssistantView: React.FC<AiAssistantViewProps> = ({
  workspace,
  onAppendMessages,
  onHandleProposal,
}) => {
  const lang: Language = workspace.settings.language;
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [workspace.chatHistory.length, loading]);

  const quickPrompts =
    lang === 'ar'
      ? [
          { label: 'امتحان بعد أسبوع', prompt: 'عندي امتحان بعد أسبوع، كيف أستعد؟' },
          { label: 'هل الوقت يكفي؟', prompt: 'هل الوقت المتبقي يكفي لإنهاء المنهج؟' },
          { label: 'إعادة تنظيم الأسبوع', prompt: 'أنا متأخر عن الجدول، أعد تنظيم الأسبوع.' },
        ]
      : [
          { label: 'Exam in 1 week', prompt: 'I have an exam in one week, how should I prepare?' },
          { label: 'Is time enough?', prompt: 'Is my remaining time enough to finish the syllabus?' },
          { label: 'Reorganize week', prompt: 'I am behind schedule, please reorganize my week.' },
        ];

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    onAppendMessages([userMsg]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await api.chat(trimmed, {
        ...workspace,
        chatHistory: [...workspace.chatHistory, userMsg],
      });

      const proposal: ScheduleProposal | undefined = res.hasProposal
        ? {
            id: `prop_${Date.now()}`,
            titleAr: lang === 'ar' ? res.proposalTitle || 'تعديل مقترح على الجدول' : 'تعديل مقترح على الجدول',
            titleEn: lang === 'en' ? res.proposalTitle || 'Suggested Schedule Adjustment' : 'Suggested Schedule Adjustment',
            descriptionAr: lang === 'ar' ? res.proposalDescription || 'يتطلب موافقتك قبل التنفيذ' : 'يتطلب موافقتك قبل التنفيذ',
            descriptionEn: lang === 'en' ? res.proposalDescription || 'Requires your approval before applying' : 'Requires your approval before applying',
            actionType: res.actionType || 'reorganize_week',
            payload: {
              subjectName: res.subjectName,
              lessonTitle: res.lessonTitle,
              durationMinutes: res.durationMinutes,
              newDailyHours: res.newDailyHours,
            },
            status: 'pending',
          }
        : undefined;

      const assistantMsg: ChatMessage = {
        id: `msg_a_${Date.now() + 1}`,
        role: 'assistant',
        text: res.reply,
        timestamp: new Date().toISOString(),
        proposal,
      };
      onAppendMessages([assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'ar'
          ? 'تعذر الاتصال بمساعد مُراكمة الذكي حاليًا.'
          : 'Could not reach MORAKMA AI Assistant right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="flex flex-col gap-gutter-lg min-h-[calc(100vh-170px)]">
      {/* Header */}
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          {T.aiAssistantTitle[lang]}
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {T.aiAssistantSub[lang]}
        </p>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-gutter-xs">
        {quickPrompts.map((qp) => (
          <button
            key={qp.label}
            type="button"
            disabled={loading}
            onClick={() => void sendMessage(qp.prompt)}
            className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container cursor-pointer disabled:opacity-50"
          >
            {qp.label}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="flex-1 flex flex-col gap-gutter-md">
        {workspace.chatHistory.length === 0 && (
          <div className="bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs text-light-primary dark:text-dark-primary">
              <MaterialIcon name="auto_awesome" className="text-[18px]" />
              <span className="font-label text-label-md">
                {lang === 'ar' ? 'مساعد مُراكمة' : 'MORAKMA AI'}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
              {lang === 'ar'
                ? 'مرحبًا! يمكنك سؤالي عن ضغط الأسبوع، تجهيز خطة امتحان، أو تقييم كفاية ساعاتك للمنهج.'
                : 'Hi! Ask me about your weekly workload, exam preparation, or whether your remaining study time fits your deadline.'}
            </p>
          </div>
        )}

        {workspace.chatHistory.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div
                key={msg.id}
                className="self-end max-w-[85%] bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary rounded-lg rounded-bl-sm px-gutter-md py-gutter-sm"
              >
                <p className="font-body text-body-md text-pretty">{localizeDisplayText(msg.text, lang)}</p>
              </div>
            );
          }

          return (
            <div key={msg.id} className="self-start max-w-[92%] flex flex-col gap-gutter-sm">
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg rounded-br-sm p-gutter-md flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-gutter-xs text-light-primary dark:text-dark-primary">
                  <MaterialIcon name="auto_awesome" className="text-[16px]" />
                  <span className="font-label text-label-md">
                    {lang === 'ar' ? 'مساعد مُراكمة' : 'MORAKMA AI'}
                  </span>
                </div>
                <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty whitespace-pre-line">
                  {localizeDisplayText(msg.text, lang)}
                </p>
              </div>

              {msg.proposal && (
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-primary/40 rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
                  {msg.proposal.status === 'pending' ? (
                    <>
                      <header>
                        <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                          {lang === 'ar' ? msg.proposal.titleAr : msg.proposal.titleEn}
                        </h2>
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {lang === 'ar' ? msg.proposal.descriptionAr : msg.proposal.descriptionEn}
                        </p>
                      </header>
                      <footer className="flex items-center gap-gutter-sm pt-gutter-xs">
                        <button
                          type="button"
                          onClick={() => onHandleProposal(msg.id, msg.proposal!, true)}
                          className="flex-1 px-gutter-md py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
                        >
                          {lang === 'ar' ? 'موافقة وتطبيق' : 'Approve & Apply'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onHandleProposal(msg.id, msg.proposal!, false)}
                          className="px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-md cursor-pointer"
                        >
                          {lang === 'ar' ? 'الإبقاء كما هو' : 'Keep as Is'}
                        </button>
                      </footer>
                    </>
                  ) : msg.proposal.status === 'approved' ? (
                    <p className="font-body text-body-md text-success">
                      {lang === 'ar'
                        ? '✓ تم تطبيق التعديل المقترح على جدولك الدراسي.'
                        : '✓ Approved! Your study schedule has been updated.'}
                    </p>
                  ) : (
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {lang === 'ar'
                        ? 'تم الإبقاء على جدولك الحالي كما هو.'
                        : 'Kept your current schedule unchanged.'}
                    </p>
                  )}
                </article>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="self-start bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 rounded-lg px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
            <MaterialIcon name="auto_awesome" className="text-[16px] text-light-primary dark:text-dark-primary animate-pulse" />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar' ? 'يفكر مُراكمة في خطتك...' : 'MORAKMA AI is analyzing your plan...'}
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="p-gutter-md rounded-lg bg-light-error-container text-light-on-error-container font-body text-body-sm">
            {error}
          </div>
        )}

        <div ref={threadEndRef} />
      </div>

      {/* Chat Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-gutter-sm pt-gutter-sm sticky bottom-16 bg-light-surface dark:bg-dark-surface pb-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder={
            lang === 'ar'
              ? 'اسأل عن جدولك أو امتحاناتك أو سرعتك...'
              : 'Ask about your schedule, exams, or pace...'
          }
          className="flex-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-lg py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
          className="w-10 h-10 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
        >
          <MaterialIcon name="send" className="text-[20px]" />
        </button>
      </form>
    </div>
  );
};
