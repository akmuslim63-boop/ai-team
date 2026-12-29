import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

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
        onClick={handleClick}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isInstallable ? (
          <Download className="h-4 w-4 shrink-0" />
        ) : (
          <Smartphone className="h-4 w-4 shrink-0" />
        )}
        অ্যাপ ইনস্টল করুন
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ফোনে অ্যাপ ইনস্টল করার নির্দেশনা"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-semibold text-slate-900">
                ফোনে ইনস্টল করুন
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm leading-relaxed text-slate-700 list-decimal list-inside">
                <li>Safari ব্রাউজারে নিচের <strong>Share</strong> বাটনে চাপ দিন।</li>
                <li>নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করুন।</li>
                <li>উপরের <strong>Add</strong> বাটনে চাপ দিলেই অ্যাপটি হোম স্ক্রিনে চলে আসবে।</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm leading-relaxed text-slate-700 list-decimal list-inside">
                <li>ফোনের Chrome ব্রাউজারে এই অ্যাপটির লিংক খুলুন।</li>
                <li>উপরের ডানদিকের <strong>⋮ (মেনু)</strong> বাটনে চাপ দিন।</li>
                <li><strong>Install app</strong> অথবা <strong>Add to Home screen</strong> নির্বাচন করুন।</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg border border-slate-300 bg-slate-50 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
}
