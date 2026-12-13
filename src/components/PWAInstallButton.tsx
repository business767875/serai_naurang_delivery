import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types';

interface PWAInstallButtonProps {
  lang: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const label = lang === 'ur' ? 'ایپ انسٹال' : 'Install App';

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-1 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
          compact
            ? 'bg-white/20 hover:bg-white/30 text-white px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs min-h-[34px]'
            : 'bg-white text-emerald-700 hover:bg-emerald-50 px-3 py-2 text-xs shadow-sm'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>{label}</span>
        {compact && (
          <span className="sm:hidden">{lang === 'ur' ? 'انسٹال' : 'Install'}</span>
        )}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                  <Smartphone className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {lang === 'ur' ? 'موبائل پر ایپ انسٹال کریں' : 'Install SERAI NAURANG DELIVERY'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-sm text-slate-600 leading-relaxed">
              {isIOS ? (
                lang === 'ur' ? (
                  <>
                    <p>1. سفاری براؤزر کے نیچے <strong>Share</strong> بٹن دبائیں۔</p>
                    <p>2. نیچے اسکرول کریں اور <strong>Add to Home Screen</strong> پر کلک کریں۔</p>
                  </>
                ) : (
                  <>
                    <p>1. Tap the <strong>Share</strong> button in Safari toolbar.</p>
                    <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                  </>
                )
              ) : lang === 'ur' ? (
                <>
                  <p>1. اپنے براؤزر کے مینو (تین نقطے ⋮) کو کھولیں۔</p>
                  <p>2. <strong>Install App</strong> یا <strong>Add to Home Screen</strong> منتخب کریں۔</p>
                </>
              ) : (
                <>
                  <p>1. Open your browser menu (⋮ or address bar install icon).</p>
                  <p>2. Select <strong>Install App</strong> or <strong>Add to Home Screen</strong> for instant mobile access.</p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition cursor-pointer"
            >
              {lang === 'ur' ? 'سمجھ آ گیا' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
