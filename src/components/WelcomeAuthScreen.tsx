import React, { useState } from 'react';
import { Language, ThemeMode, WorkspaceData } from '../types/morakma';
import { api } from '../utils/api';
import { T } from '../utils/i18n';
import { MaterialIcon } from './MaterialIcon';
import { PWAInstallButton } from './PWAInstallControls';

interface WelcomeAuthScreenProps {
  lang: Language;
  theme: ThemeMode;
  onChangeLang: (lang: Language) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onAuthenticated: (workspace: WorkspaceData) => void;
}

type AuthMode = 'login' | 'signup' | 'reset';

export const WelcomeAuthScreen: React.FC<WelcomeAuthScreenProps> = ({
  lang,
  theme,
  onChangeLang,
  onChangeTheme,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showUsageGuide, setShowUsageGuide] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(email, password);
        onAuthenticated(res.workspace);
      } else if (mode === 'signup') {
        const res = await api.register(name, email, password, lang);
        onAuthenticated(res.workspace);
      } else {
        await api.resetPassword(email, password);
        setSuccessMsg(
          lang === 'ar'
            ? 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.'
            : 'Password updated successfully. You can log in now.'
        );
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication error');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginDemo();
      onAuthenticated(res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load demo account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col justify-between max-w-md mx-auto px-page-margin py-gutter-lg bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface">
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex flex-col items-start gap-1">
          <button
            type="button"
            onClick={() => onChangeLang(lang === 'ar' ? 'en' : 'ar')}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-label text-label-md text-light-on-surface dark:text-dark-on-surface min-h-[40px] cursor-pointer"
          >
            <MaterialIcon name="translate" className="text-[16px]" />
            <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
          </button>
          <span className="font-body text-body-sm text-warning dark:text-amber-300 px-1">
            {lang === 'ar' ? 'English: تحت التحديث' : 'English: Under update'}
          </span>
        </div>

        <div className="flex items-center gap-gutter-xs">
          <PWAInstallButton lang={lang} variant="compact" />
          <button
            type="button"
            onClick={() => onChangeTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={lang === 'ar' ? 'تبديل المظهر' : 'Toggle theme'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <MaterialIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-[20px]" />
          </button>
        </div>
      </div>

      <header className="flex flex-col items-center text-center gap-gutter-md pt-gutter-lg">
        <img
          src="/pwa-192x192.png"
          alt="MORAKMA"
          className="w-16 h-16 rounded-2xl object-cover shadow-sm"
        />
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface text-balance">
            {T.welcomeTitle[lang]}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            {T.slogan[lang]}
          </p>
        </div>
      </header>

      <main className="my-auto py-gutter-xl flex flex-col gap-gutter-md">
        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-lg flex flex-col gap-gutter-lg">
          {mode !== 'reset' && (
            <div
              role="tablist"
              aria-label={lang === 'ar' ? 'وضع الحساب' : 'Account mode'}
              className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container"
            >
              <button
                role="tab"
                aria-selected={mode === 'login'}
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-150 min-h-[40px] cursor-pointer ${
                  mode === 'login'
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {T.loginTab[lang]}
              </button>
              <button
                role="tab"
                aria-selected={mode === 'signup'}
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-150 min-h-[40px] cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {T.signupTab[lang]}
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-gutter-md rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-sm"
            >
              {error}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-gutter-md rounded-md bg-success-container text-on-success-container font-body text-body-sm"
            >
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            {mode === 'reset' && (
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                  {T.resetTitle[lang]}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {T.resetDesc[lang]}
                </p>
              </div>
            )}

            {mode === 'signup' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {T.fullName[lang]}
                </span>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'ar' ? 'يوسف أحمد' : 'Youssef Ahmed'}
                  className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
                />
              </label>
            )}

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {T.emailAddress[lang]}
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                dir="ltr"
                className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {mode === 'reset' ? T.newPassword[lang] : T.password[lang]}
              </span>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? mode === 'signup'
                        ? '6 أحرف على الأقل'
                        : 'أدخل كلمة المرور'
                      : mode === 'signup'
                      ? 'At least 6 characters'
                      : 'Enter your password'
                  }
                  className={`w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm ${
                    lang === 'ar' ? 'pl-10' : 'pr-10'
                  } font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary dark:focus:border-dark-primary`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={lang === 'ar' ? 'إظهار كلمة المرور' : 'Toggle password visibility'}
                  className={`absolute ${
                    lang === 'ar' ? 'left-2.5' : 'right-2.5'
                  } top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer p-1`}
                >
                  <MaterialIcon name={showPass ? 'visibility_off' : 'visibility'} className="text-[20px]" />
                </button>
              </div>
            </label>

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                  }}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                >
                  {T.forgotPassword[lang]}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-opacity duration-150 hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <span>
                {loading
                  ? lang === 'ar'
                    ? 'جاري المعالجة...'
                    : 'Please wait...'
                  : mode === 'login'
                  ? T.loginBtn[lang]
                  : mode === 'signup'
                  ? T.signupBtn[lang]
                  : T.sendReset[lang]}
              </span>
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="w-full py-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                {T.backToLogin[lang]}
              </button>
            )}
          </form>
        </div>

        <div className="flex flex-col items-center gap-gutter-xs">
          <button
            type="button"
            onClick={handleDemo}
            disabled={loading}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-lg bg-light-secondary-container/70 dark:bg-dark-secondary-container/70 text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-md border border-light-outline-variant/40 dark:border-dark-outline-variant/40 hover:opacity-90 cursor-pointer"
          >
            <MaterialIcon name="school" className="text-[18px]" />
            <span>{T.demoBtn[lang]}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowUsageGuide((v) => !v)}
            className="inline-flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary cursor-pointer py-0.5"
          >
            <span>
              {lang === 'ar' ? 'لمعرفة كيفية الاستخدام' : 'To learn how to use the app'}
            </span>
            <MaterialIcon
              name={showUsageGuide ? 'expand_less' : 'help_outline'}
              className="text-[15px]"
            />
          </button>

          {showUsageGuide && (
            <div className="w-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 dark:border-dark-outline-variant/40 rounded-lg p-gutter-md flex flex-col gap-gutter-xs text-pretty">
              <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {lang === 'ar' ? 'كيف تستخدم مُراكمة؟' : 'How to use MORAKMA'}
              </span>
              <ol className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant list-decimal list-inside flex flex-col gap-1">
                <li>
                  {lang === 'ar'
                    ? 'سجّل حسابًا جديدًا أو اضغط «تجربة حساب الطالب (محمد)» لاستكشاف نموذج جاهز.'
                    : 'Create an account or tap "Try Demo Student Account (Mohamed)" to explore a sample plan.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'اختر مرحلتك الدراسية وأضف موادك ودروسك مع تحديد الصعوبة والحجم.'
                    : 'Choose your stage, add your subjects & lessons, and rate difficulty and size.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'حدّد ساعات مذاكرتك اليومية ومواعيد الدروس الخارجية ويوم الراحة ليُنشئ الذكاء الاصطناعي جدولك.'
                    : 'Set your daily study hours, external classes, and rest day to generate your smart schedule.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'تابع مهامك اليومية، وسجّل نتائج امتحاناتك ليضبط المساعد الذكي مراجعاتك تلقائيًا.'
                    : 'Complete daily tasks, log exam scores, and let MORAKMA AI adjust your revisions.'}
                </li>
              </ol>
            </div>
          )}
        </div>
      </main>

      <footer className="text-center pb-gutter-sm">
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
          {T.authFooter[lang]}
        </p>
      </footer>
    </div>
  );
};
