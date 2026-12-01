import React from 'react';
import { Language } from '../types/morakma';
import { T } from '../utils/i18n';
import { MaterialIcon } from './MaterialIcon';

export type MainTab = 'home' | 'tasks' | 'schedule' | 'exams' | 'assistant';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  lang: Language;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab, lang }) => {
  const items: Array<{ id: MainTab; icon: string; label: string }> = [
    { id: 'home', icon: 'home', label: T.navHome[lang] },
    { id: 'tasks', icon: 'check_circle', label: T.navTasks[lang] },
    { id: 'schedule', icon: 'calendar_month', label: T.navSchedule[lang] },
    { id: 'exams', icon: 'quiz', label: T.navExams[lang] },
    { id: 'assistant', icon: 'smart_toy', label: T.navAssistant[lang] },
  ];

  return (
    <nav
      aria-label={lang === 'ar' ? 'التنقل الرئيسي' : 'Main Navigation'}
      className="sticky bottom-0 z-20 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-gutter-sm py-gutter-sm"
    >
      <ul className="grid grid-cols-5 items-center">
        {items.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[44px] flex flex-col items-center justify-center gap-gutter-xs py-gutter-xs rounded-md transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                <MaterialIcon name={item.icon} filled={isActive} className="text-[22px]" />
                <span className="font-label text-label-md whitespace-nowrap">{item.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
