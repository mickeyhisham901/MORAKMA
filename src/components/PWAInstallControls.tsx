import React, { useState } from 'react';
import { Language } from '../types/morakma';
import { useOnlineStatus, usePWAInstall } from '../utils/usePWAInstall';
import { MaterialIcon } from './MaterialIcon';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'row' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'row' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`w-full p-gutter-md flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer ${
            lang === 'ar' ? 'text-right' : 'text-left'
          }`}
        >
          <div>
            <span className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface block">
              {lang === 'ar' ? 'تثبيت التطبيق على الهاتف' : 'Install App on Phone'}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {lang === 'ar'
                ? 'تشغيل مُراكمة بأيقونة مستقلة على Android و iOS'
                : 'Add MORAKMA icon to your Android or iOS home screen'}
            </span>
          </div>
          <MaterialIcon name="install_mobile" className="text-[20px] text-light-primary dark:text-dark-primary shrink-0" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant/40 dark:border-dark-outline-variant/40 font-label text-label-md text-light-on-surface dark:text-dark-on-surface min-h-[40px] cursor-pointer"
        >
          <MaterialIcon name="install_mobile" className="text-[16px] text-light-primary dark:text-dark-primary" />
          <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-gutter-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-xl border border-light-outline-variant/50 p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <img
                src="/pwa-192x192.png"
                alt="MORAKMA"
                className="w-12 h-12 rounded-xl object-cover shrink-0"
              />
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {lang === 'ar' ? 'تثبيت تطبيق مُراكمة' : 'Install MORAKMA App'}
                </h2>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {isIOS ? 'iPhone / iPad (Safari)' : 'Android (Chrome)'}
                </span>
              </div>
            </div>

            {isInIframe && (
              <p className="p-gutter-sm rounded-md bg-warning-container text-on-warning-container font-body text-body-sm">
                {lang === 'ar'
                  ? 'التثبيت المباشر لا يعمل من داخل نافذة المعاينة؛ افتح رابط التطبيق مباشرة في متصفح Chrome على هاتفك.'
                  : 'Direct install is blocked inside preview frames. Open the app URL directly in Chrome on your phone.'}
              </p>
            )}

            {isIOS ? (
              <ol className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface list-decimal list-inside flex flex-col gap-1.5">
                <li>
                  {lang === 'ar'
                    ? 'افتح التطبيق في متصفح Safari واضغط زر المشاركة.'
                    : 'Open in Safari and tap the Share button.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).'
                    : 'Tap "Add to Home Screen".'}
                </li>
              </ol>
            ) : (
              <ol className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface list-decimal list-inside flex flex-col gap-1.5">
                <li>
                  {lang === 'ar'
                    ? 'افتح قائمة المتصفح (⋮) في Chrome على الأندرويد.'
                    : 'Open the Chrome browser menu (⋮) on Android.'}
                </li>
                <li>
                  {lang === 'ar'
                    ? 'اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».'
                    : 'Tap "Add to Home screen" or "Install app".'}
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
            >
              {lang === 'ar' ? 'حسناً' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-gutter-md py-gutter-xs rounded-md bg-warning-container text-on-warning-container border border-warning/30 font-label text-label-md flex items-center gap-gutter-xs shadow-sm">
      <MaterialIcon name="wifi_off" className="text-[16px]" />
      <span>
        {lang === 'ar' ? 'وضع عدم الاتصال — يتم استخدام البيانات المحفوظة' : 'Offline — Using cached data'}
      </span>
    </div>
  );
};
