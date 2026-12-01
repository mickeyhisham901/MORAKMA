import React, { useState } from 'react';
import { AppSettings, FontChoice, Language, ThemeMode, WorkspaceData } from '../types/morakma';
import { api } from '../utils/api';
import { localizeDisplayText, T } from '../utils/i18n';
import { MaterialIcon } from './MaterialIcon';
import { PWAInstallButton } from './PWAInstallControls';

interface SettingsViewProps {
  workspace: WorkspaceData;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onManageSyllabus: () => void;
  onBack: () => void;
  onLogout: () => void;
  onDeleteAccount: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  workspace,
  onUpdateSettings,
  onManageSyllabus,
  onBack,
  onLogout,
  onDeleteAccount,
}) => {
  const { settings, profile } = workspace;
  const lang: Language = settings.language;

  const [showChangePassword, setShowChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdStatus, setPwdStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  const [showDeleteWarning, setShowDeleteWarning] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdStatus(null);
    setSavingPwd(true);
    try {
      await api.changePassword(currentPassword, newPassword);
      setPwdStatus({
        type: 'ok',
        text: lang === 'ar' ? 'تم تحديث كلمة المرور بنجاح.' : 'Password updated successfully.',
      });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setPwdStatus({
        type: 'err',
        text: err instanceof Error ? err.message : lang === 'ar' ? 'تعذر تغيير كلمة المرور.' : 'Failed to update password.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col max-w-md mx-auto bg-light-surface dark:bg-dark-surface">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40 px-page-margin py-gutter-md flex items-center gap-gutter-md">
        <button
          type="button"
          onClick={onBack}
          aria-label={lang === 'ar' ? 'العودة للرئيسية' : 'Back'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface cursor-pointer"
        >
          <MaterialIcon name={lang === 'ar' ? 'arrow_forward' : 'arrow_back'} className="text-[20px]" />
        </button>
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          {T.settingsTitle[lang]}
        </h1>
      </header>

      <main className="flex-1 px-page-margin py-gutter-lg flex flex-col gap-gutter-xl">
        {/* 1. Language & Theme */}
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {lang === 'ar' ? 'اللغة والمظهر' : 'Language & Appearance'}
          </h2>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
            <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                  {lang === 'ar' ? 'اللغة' : 'Language'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'العربية (RTL) أو الإنجليزية (LTR)' : 'Arabic (RTL) or English (LTR)'}
                </span>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <select
                  value={settings.language}
                  onChange={(e) => onUpdateSettings({ language: e.target.value as Language })}
                  aria-label={lang === 'ar' ? 'لغة التطبيق' : 'App Language'}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="ar">العربية (RTL)</option>
                  <option value="en">
                    {lang === 'ar' ? 'English (LTR) — تحت التحديث' : 'English (LTR) — Under update'}
                  </option>
                </select>
                <span className="font-body text-body-sm text-warning dark:text-amber-300">
                  {lang === 'ar' ? 'English: تحت التحديث' : 'English: Under update'}
                </span>
              </div>
            </div>

            <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'المظهر' : 'Theme'}
              </span>
              <select
                value={settings.theme}
                onChange={(e) => onUpdateSettings({ theme: e.target.value as ThemeMode })}
                aria-label={lang === 'ar' ? 'وضع المظهر' : 'Theme mode'}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="light">{lang === 'ar' ? 'الوضع النهاري' : 'Light Mode'}</option>
                <option value="dark">{lang === 'ar' ? 'الوضع الليلي' : 'Dark Mode'}</option>
                <option value="system">{lang === 'ar' ? 'تلقائي حسب الجهاز' : 'System Default'}</option>
              </select>
            </div>
          </div>
        </section>

        {/* 2. Font Family & Size with Live Preview */}
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {lang === 'ar' ? 'الخط وحجم النص' : 'Typography & Text Size'}
          </h2>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'نوع الخط' : 'Font Family'}
              </span>
              <select
                value={settings.fontFamily}
                onChange={(e) => onUpdateSettings({ fontFamily: e.target.value as FontChoice })}
                aria-label={lang === 'ar' ? 'اختيار الخط' : 'Font family'}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="Cairo">Cairo</option>
                <option value="Tajawal">Tajawal</option>
                <option value="Noto Sans Arabic">Noto Sans Arabic</option>
                <option value="System">{lang === 'ar' ? 'خط الجهاز الافتراضي' : 'System Default'}</option>
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {lang === 'ar' ? 'حجم الخط' : 'Font Size'}
                </span>
                <span className="font-mono text-mono-md tabular-nums text-light-primary dark:text-dark-primary">
                  {settings.fontSizePct}%
                </span>
              </div>
              <input
                type="range"
                min={85}
                max={130}
                step={5}
                value={settings.fontSizePct}
                onChange={(e) => onUpdateSettings({ fontSizePct: Number(e.target.value) })}
                aria-label={lang === 'ar' ? 'تغيير حجم الخط' : 'Font size'}
                className="w-full accent-light-primary dark:accent-dark-primary cursor-pointer"
              />
            </div>

            <div className="bg-light-surface-container-low dark:bg-dark-surface-container rounded-md p-gutter-md">
              <p
                className="font-body text-light-on-surface dark:text-dark-on-surface"
                style={{ fontSize: `${(14 * settings.fontSizePct) / 100}px` }}
              >
                {lang === 'ar'
                  ? 'معاينة فورية: رتّب وقتك.. وخلّي الباقي علينا.'
                  : "Live preview: Organize Your Time. We'll Handle the Plan."}
              </p>
            </div>
          </div>
        </section>

        {/* 3. Quranic Verse & Notifications */}
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {lang === 'ar' ? 'الآيات والإشعارات' : 'Verses & Notifications'}
          </h2>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
            <label className="p-gutter-md flex items-center justify-between gap-gutter-sm cursor-pointer">
              <div>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                  {lang === 'ar' ? 'مربع الآيات القرآنية' : 'Quranic Verse Box'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'يظهر أسفل صفحة المهام اليومية فقط' : 'Shown at the bottom of Daily Tasks only'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.showQuranVerse}
                onChange={(e) => onUpdateSettings({ showQuranVerse: e.target.checked })}
                className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
              />
            </label>

            <label className="p-gutter-md flex items-center justify-between gap-gutter-sm cursor-pointer">
              <div>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                  {lang === 'ar' ? 'تنبيهات المذاكرة والمراجعة' : 'Study & Revision Reminders'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'مواعيد الجلسات والمراجعات المتباعدة' : 'Sessions and spaced repetition alerts'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications.studyAndRevision}
                onChange={(e) =>
                  onUpdateSettings({
                    notifications: { ...settings.notifications, studyAndRevision: e.target.checked },
                  })
                }
                className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
              />
            </label>

            <label className="p-gutter-md flex items-center justify-between gap-gutter-sm cursor-pointer">
              <div>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                  {lang === 'ar' ? 'تنبيهات التراكم والذكاء الاصطناعي' : 'Backlog & AI Alerts'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'تذكير لطيف عند تأخر المهام أو عجز الوقت' : 'Gentle nudges when tasks fall behind'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications.backlogAndAi}
                onChange={(e) =>
                  onUpdateSettings({
                    notifications: { ...settings.notifications, backlogAndAi: e.target.checked },
                  })
                }
                className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
              />
            </label>

            <label className="p-gutter-md flex items-center justify-between gap-gutter-sm cursor-pointer">
              <div>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                  {lang === 'ar' ? 'الامتحانات والإنجازات' : 'Exams & Milestones'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar' ? 'سلسلة الالتزام وتحليل الامتحانات' : 'Streak milestones & exam summaries'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.notifications.examsAndMilestones}
                onChange={(e) =>
                  onUpdateSettings({
                    notifications: { ...settings.notifications, examsAndMilestones: e.target.checked },
                  })
                }
                className="w-5 h-5 rounded text-light-primary focus:ring-light-primary"
              />
            </label>
          </div>
        </section>

        {/* 4. Syllabus & Account */}
        <section className="flex flex-col gap-gutter-sm pb-gutter-lg">
          <h2 className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {lang === 'ar' ? 'الحساب والمنهج' : 'Account & Syllabus'}
          </h2>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg divide-y divide-light-outline-variant/30 dark:divide-dark-outline-variant/30">
            <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div>
                <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
                  {localizeDisplayText(profile.name, lang)}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.email}
                </span>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md">
                {lang === 'ar' ? 'متزامن' : 'Synced'}
              </span>
            </div>

            <PWAInstallButton lang={lang} variant="row" />

            <button
              type="button"
              onClick={onManageSyllabus}
              className={`w-full p-gutter-md flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer ${
                lang === 'ar' ? 'text-right' : 'text-left'
              }`}
            >
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'تعديل المنهج والدروس والأوقات' : 'Edit Syllabus, Lessons & Schedule'}
              </span>
              <MaterialIcon
                name={lang === 'ar' ? 'chevron_left' : 'chevron_right'}
                className="text-[18px] text-light-on-surface-variant"
              />
            </button>

            <button
              type="button"
              onClick={() => setShowChangePassword((v) => !v)}
              className={`w-full p-gutter-md flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer ${
                lang === 'ar' ? 'text-right' : 'text-left'
              }`}
            >
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'تغيير كلمة المرور' : 'Change Password'}
              </span>
              <MaterialIcon
                name={lang === 'ar' ? 'chevron_left' : 'chevron_right'}
                className="text-[18px] text-light-on-surface-variant"
              />
            </button>

            {showChangePassword && (
              <form onSubmit={handlePasswordSubmit} className="p-gutter-md flex flex-col gap-gutter-sm bg-light-surface-container-low/50 dark:bg-dark-surface-container/50">
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={lang === 'ar' ? 'كلمة المرور الحالية' : 'Current password'}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={lang === 'ar' ? 'كلمة المرور الجديدة (6 أحرف+)' : 'New password (6+ chars)'}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                />
                {pwdStatus && (
                  <p
                    className={`font-body text-body-sm ${
                      pwdStatus.type === 'ok' ? 'text-success' : 'text-light-error dark:text-dark-error'
                    }`}
                  >
                    {pwdStatus.text}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer disabled:opacity-60"
                >
                  {savingPwd
                    ? lang === 'ar'
                      ? 'جاري التحديث...'
                      : 'Updating...'
                    : lang === 'ar'
                    ? 'حفظ كلمة المرور'
                    : 'Save Password'}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={onLogout}
              className={`w-full p-gutter-md flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer ${
                lang === 'ar' ? 'text-right' : 'text-left'
              }`}
            >
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'تسجيل الخروج' : 'Log Out'}
              </span>
              <MaterialIcon name="logout" className="text-[18px] text-light-on-surface-variant" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setShowDeleteWarning(true);
              }}
              className={`w-full p-gutter-md flex items-center justify-between hover:bg-light-error-container/30 cursor-pointer ${
                lang === 'ar' ? 'text-right' : 'text-left'
              }`}
            >
              <div>
                <span className="font-headline text-headline-sm text-light-error dark:text-dark-error block">
                  {lang === 'ar' ? 'مسح الحساب والبيانات' : 'Delete Account & Data'}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {lang === 'ar'
                    ? 'حذف الحساب نهائيًا وإمكانية التسجيل من جديد بنفس البريد'
                    : 'Erase all data permanently and start fresh if you re-register'}
                </span>
              </div>
              <MaterialIcon name="delete_forever" className="text-[20px] text-light-error dark:text-dark-error shrink-0" />
            </button>
          </div>
        </section>
      </main>

      {showDeleteWarning && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-account-warning-title"
        >
          <div className="w-full max-w-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-xl border border-light-error/40 p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm text-light-error dark:text-dark-error">
              <div className="w-10 h-10 rounded-full bg-light-error-container dark:bg-dark-error-container flex items-center justify-center shrink-0">
                <MaterialIcon name="warning" className="text-[22px]" />
              </div>
              <h2 id="delete-account-warning-title" className="font-headline text-headline-md">
                {lang === 'ar' ? 'تحذير قبل مسح البيانات' : 'Warning: Delete All Data'}
              </h2>
            </div>

            <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
              {lang === 'ar'
                ? 'هل أنت متأكد من مسح الحساب وجميع بياناتك نهائيًا؟ سيتم حذف المواد والدروس والجدول وسجل الامتحانات والمحادثات ولن يمكن استرجاعها. وعند التسجيل مجددًا بنفس البريد الإلكتروني سيتم إنشاء حساب جديد تمامًا.'
                : 'Are you sure you want to permanently delete your account and all data? Your subjects, lessons, schedule, exam history, and AI chats will be erased and cannot be recovered. Re-registering with the same email will create a brand-new account.'}
            </p>

            {deleteError && (
              <p className="p-gutter-sm rounded-md bg-light-error-container text-light-on-error-container font-body text-body-sm">
                {deleteError}
              </p>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={async () => {
                  setDeletingAccount(true);
                  setDeleteError(null);
                  try {
                    await onDeleteAccount();
                  } catch (err) {
                    setDeleteError(
                      err instanceof Error
                        ? err.message
                        : lang === 'ar'
                        ? 'تعذر مسح الحساب حاليًا.'
                        : 'Could not delete account right now.'
                    );
                    setDeletingAccount(false);
                  }
                }}
                className="flex-1 py-gutter-sm px-gutter-md rounded-md bg-light-error text-light-on-error font-label text-label-md cursor-pointer disabled:opacity-60"
              >
                {deletingAccount
                  ? lang === 'ar'
                    ? 'جاري المسح...'
                    : 'Deleting...'
                  : lang === 'ar'
                  ? 'نعم، امسح نهائيًا'
                  : 'Yes, Delete Permanently'}
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteWarning(false)}
                className="px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-md cursor-pointer disabled:opacity-60"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
