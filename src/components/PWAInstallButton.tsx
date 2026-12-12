import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#047857] text-[#047857] text-sm font-medium hover:bg-[#047857] hover:text-white transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Install Offline App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-heading"
          >
            <div className="w-full max-w-md rounded-xl bg-white border border-[#CBD5E1] p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-heading" className="font-serif text-xl font-semibold text-[#0F172A]">
                  Install for Offline Kitchen Use
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
                  aria-label="Close installation guide"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-base text-[#334155] list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong className="text-[#0F172A]">Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#0F172A]">Add to Home Screen</strong>.
                </li>
                <li>
                  Open <strong className="text-[#0F172A]">Hearth &amp; Pantry</strong> anytime—even in rural areas without cell service.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[44px] rounded-lg bg-[#047857] text-white font-medium hover:bg-[#065F46] transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#FEF3C7] border-b border-[#F59E0B]/40 text-[#78350F] px-4 py-2.5 text-sm font-medium"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2.5 text-center">
        <WifiOff className="w-4 h-4 shrink-0 text-[#B45309]" aria-hidden="true" />
        <span>
          Offline Mode Active — Recipes, pantry, grocery list, and meal plans are saved locally and will sync automatically when signal returns.
        </span>
      </div>
    </div>
  );
};
