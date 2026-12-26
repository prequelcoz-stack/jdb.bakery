import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAdminAppButtonProps {
  compact?: boolean;
}

export function InstallAdminAppButton({ compact = false }: InstallAdminAppButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide once launched inside the installed standalone Admin App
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
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? 'inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C89020]/60 bg-[#FFF8EB] px-3 py-1.5 text-xs font-semibold text-[#2C1A12] transition-colors hover:bg-[#2C1A12] hover:text-[#FAF6F0] whitespace-nowrap'
            : 'inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[#C89020]/70 bg-[#FFF8EB] px-4 py-2 text-xs font-semibold text-[#2C1A12] transition-colors hover:bg-[#2C1A12] hover:text-[#FAF6F0]'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0 text-[#9A6E1C]" aria-hidden="true" />
        <span>{compact ? 'Install App' : 'Install JDB Admin App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install JDB Admin App"
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#180E0A]/75 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-[#E2D3BC] bg-[#FAF6F0] p-6 text-[#2C1A12] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2C1A12] text-[#E2AD3B]">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold leading-snug">
                    Install JDB Admin App
                  </h3>
                  <p className="text-xs text-[#6B4E3D]">Opens straight into your Admin Portal</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2D3BC] text-[#2C1A12] hover:bg-[#F1E8DA]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#43291D]">
                <li>
                  <span className="font-semibold text-[#2C1A12]">1.</span> Open this Admin Portal
                  in <span className="font-semibold text-[#2C1A12]">Safari</span>.
                </li>
                <li>
                  <span className="font-semibold text-[#2C1A12]">2.</span> Tap the{' '}
                  <span className="font-semibold text-[#2C1A12]">Share</span> button at the bottom
                  of the screen.
                </li>
                <li>
                  <span className="font-semibold text-[#2C1A12]">3.</span> Scroll down and tap{' '}
                  <span className="font-semibold text-[#2C1A12]">Add to Home Screen</span>, then{' '}
                  <span className="font-semibold text-[#2C1A12]">Add</span>.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#43291D]">
                <li>
                  <span className="font-semibold text-[#2C1A12]">1.</span> Open this site in{' '}
                  <span className="font-semibold text-[#2C1A12]">Chrome</span> or{' '}
                  <span className="font-semibold text-[#2C1A12]">Edge</span> directly (outside any
                  preview frame).
                </li>
                <li>
                  <span className="font-semibold text-[#2C1A12]">2.</span> Tap the browser menu{' '}
                  <span className="font-semibold text-[#2C1A12]">(&#8942;)</span> or the install
                  icon in the address bar.
                </li>
                <li>
                  <span className="font-semibold text-[#2C1A12]">3.</span> Choose{' '}
                  <span className="font-semibold text-[#2C1A12]">Install JDB Admin Portal</span> or{' '}
                  <span className="font-semibold text-[#2C1A12]">Add to Home Screen</span>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[#2C1A12] px-4 py-2 text-sm font-semibold text-[#FAF6F0] hover:bg-[#43291D]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
