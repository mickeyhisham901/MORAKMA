import React from 'react';
import { Language, NotificationItem, UnderstandingLevel } from '../types/morakma';
import { localizeDisplayText } from '../utils/i18n';
import { MaterialIcon } from './MaterialIcon';

interface NotificationsModalProps {
  open: boolean;
  lang: Language;
  notifications: NotificationItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  open,
  lang,
  notifications,
  onClose,
  onMarkAllRead,
}) => {
  if (!open) return null;

  const iconForCategory = (cat: NotificationItem['category']) => {
    switch (cat) {
      case 'backlog':
        return 'warning';
      case 'exam':
        return 'quiz';
      case 'achievement':
        return 'local_fire_department';
      case 'ai':
        return 'auto_awesome';
      case 'schedule':
        return 'calendar_month';
      default:
        return 'notifications';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
    >
      <div className="w-full max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50 p-gutter-lg flex flex-col gap-gutter-md max-h-[80vh]">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {lang === 'ar' ? 'الإشعارات والتنبيهات' : 'Notifications'}
          </h2>
          <div className="flex items-center gap-gutter-sm">
            {notifications.some((n) => !n.read) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="close" className="text-[18px]" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex flex-col gap-gutter-sm">
          {notifications.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-lg text-center">
              {lang === 'ar' ? 'لا توجد إشعارات جديدة حاليًا.' : 'No notifications right now.'}
            </p>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`rounded-lg p-gutter-md border flex items-start gap-gutter-sm ${
                  item.read
                    ? 'bg-light-surface dark:bg-dark-surface border-light-outline-variant/30 opacity-80'
                    : 'bg-light-secondary-container/40 dark:bg-dark-secondary-container/40 border-light-primary/30'
                }`}
              >
                <MaterialIcon
                  name={iconForCategory(item.category)}
                  className="text-[20px] text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                    {lang === 'ar' ? item.titleAr : item.titleEn}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {lang === 'ar' ? item.bodyAr : item.bodyEn}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface StreakModalProps {
  open: boolean;
  lang: Language;
  streakCount: number;
  onClose: () => void;
}

export const StreakModal: React.FC<StreakModalProps> = ({ open, lang, streakCount, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-xl border border-light-outline-variant/50 p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <div className="w-14 h-14 rounded-full bg-streak-container text-streak flex items-center justify-center">
          <MaterialIcon name="local_fire_department" filled className="text-[32px]" />
        </div>
        <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          {lang === 'ar' ? `سلسلة التزام ${streakCount} يومًا` : `${streakCount}-Day Study Streak`}
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
          {lang === 'ar'
            ? 'تحافظ على سلسلتك بإتمام مهام خطتك الدراسية اليومية. المهام الجانبية لا تؤثر على الستريك، ويوم الراحة الأسبوعي لا يكسرها.'
            : 'Your streak grows when you finish your daily academic study sessions. Personal tasks stay separate, and your weekly rest day never breaks it.'}
        </p>
        <button
          type="button"
          onClick={onClose}
          className="w-full py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
        >
          {lang === 'ar' ? 'متابعة المذاكرة' : 'Keep Going'}
        </button>
      </div>
    </div>
  );
};

interface UnderstandingPromptModalProps {
  lessonTitle: string | null;
  subjectName: string;
  lang: Language;
  onSelect: (level: UnderstandingLevel) => void;
  onSkip: () => void;
}

export const UnderstandingPromptModal: React.FC<UnderstandingPromptModalProps> = ({
  lessonTitle,
  subjectName,
  lang,
  onSelect,
  onSkip,
}) => {
  if (!lessonTitle) return null;
  const choices: Array<{ level: UnderstandingLevel; ar: string; en: string; descAr: string; descEn: string }> = [
    {
      level: 'understood',
      ar: 'فهمت الدرس تمامًا',
      en: 'Understood completely',
      descAr: 'مراجعة متباعدة بعد عدة أيام لتثبيت الحفظ',
      descEn: 'Spaced review scheduled in a few days',
    },
    {
      level: 'needs_revision',
      ar: 'فهمت لكن أحتاج مراجعة',
      en: 'Understood, need revision',
      descAr: 'جدولة مراجعة قريبة خلال يومين',
      descEn: 'Quick review scheduled in 2 days',
    },
    {
      level: 'not_understood',
      ar: 'لم أفهم جيدًا',
      en: 'Did not understand well',
      descAr: 'إعادة تركيز ومراجعة سريعة غدًا',
      descEn: 'Focused recovery review scheduled tomorrow',
    },
  ];

  const displaySubject = localizeDisplayText(subjectName, lang);
  const displayLesson = localizeDisplayText(lessonTitle, lang);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-xl border border-light-outline-variant/50 p-gutter-lg flex flex-col gap-gutter-md">
        <div>
          <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
            {displaySubject}
          </span>
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {lang === 'ar' ? `كيف كان فهمك لـ «${displayLesson}»؟` : `How well did you understand "${displayLesson}"?`}
          </h2>
        </div>

        <div className="flex flex-col gap-gutter-sm">
          {choices.map((c) => (
            <button
              key={c.level}
              type="button"
              onClick={() => onSelect(c.level)}
              className={`p-gutter-md rounded-lg border border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-low dark:bg-dark-surface-container hover:border-light-primary transition-colors cursor-pointer ${
                lang === 'ar' ? 'text-right' : 'text-left'
              }`}
            >
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                {lang === 'ar' ? c.ar : c.en}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {lang === 'ar' ? c.descAr : c.descEn}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer self-center"
        >
          {lang === 'ar' ? 'تخطي الآن' : 'Skip for now'}
        </button>
      </div>
    </div>
  );
};
