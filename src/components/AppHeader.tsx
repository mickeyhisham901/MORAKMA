import React from 'react';
import { Language, UserProfile } from '../types/morakma';
import { getStageLabel, localizeDisplayText, T } from '../utils/i18n';
import { MaterialIcon } from './MaterialIcon';

interface AppHeaderProps {
  profile: UserProfile;
  activeSubjectsCount: number;
  lang: Language;
  unreadNotifications: number;
  onOpenNotifications: () => void;
  onOpenSettings: () => void;
  onOpenStreak: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  profile,
  activeSubjectsCount,
  lang,
  unreadNotifications,
  onOpenNotifications,
  onOpenSettings,
  onOpenStreak,
}) => {
  const displayName = localizeDisplayText(profile.name, lang);
  const firstName = displayName.split(' ')[0] || displayName;
  const stageLabel = getStageLabel(profile.academicStage, lang);

  return (
    <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-page-margin py-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              {T.hiPrefix[lang]}
              {firstName}
            </span>
            <button
              type="button"
              onClick={onOpenStreak}
              aria-label={
                lang === 'ar'
                  ? `سلسلة التزام ${profile.streakCount} يومًا`
                  : `${profile.streakCount} day study streak`
              }
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-streak-container text-on-streak-container font-label text-label-md transition-colors duration-150 shrink-0 min-h-[32px] cursor-pointer hover:opacity-90"
            >
              <MaterialIcon name="local_fire_department" filled className="text-[15px] text-streak" />
              <span className="tabular-nums">
                {profile.streakCount}
                {lang === 'ar' ? ' يوم' : 'd'}
              </span>
            </button>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            {stageLabel} · {activeSubjectsCount} {T.activeSubjects[lang]}
          </p>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={lang === 'ar' ? 'الإشعارات' : 'Open notifications'}
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/40 dark:border-dark-outline-variant/40 transition-colors duration-150 hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
          >
            <MaterialIcon name="notifications" className="text-[20px]" />
            {unreadNotifications > 0 && (
              <span
                className={`absolute top-2.5 ${lang === 'ar' ? 'left-2.5' : 'right-2.5'} w-2 h-2 rounded-full bg-streak`}
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={lang === 'ar' ? 'الإعدادات' : 'Open settings'}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/40 dark:border-dark-outline-variant/40 transition-colors duration-150 hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer"
          >
            <MaterialIcon name="settings" className="text-[20px]" />
          </button>
        </div>
      </div>
    </header>
  );
};
