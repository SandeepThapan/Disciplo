'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaContextValue {
  canInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  triggerInstall: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  canInstall: false,
  isStandalone: false,
  isIos: false,
  triggerInstall: async () => {},
});

const DISMISS_KEY = 'disciplo_pwa_banner_dismissed';

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Ignore service worker registration errors in unsupported contexts
      });
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua);
    setIsIos(ios);

    const wasDismissed = window.localStorage.getItem(DISMISS_KEY) === '1';
    setDismissed(wasDismissed);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function triggerInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  }

  function dismissBanner() {
    setDismissed(true);
    window.localStorage.setItem(DISMISS_KEY, '1');
  }

  const showInstallBanner =
    !isStandalone && !dismissed && (Boolean(deferredPrompt) || isIos);

  return (
    <PwaContext.Provider
      value={{
        canInstall: Boolean(deferredPrompt),
        isStandalone,
        isIos,
        triggerInstall,
      }}
    >
      {children}
      {showInstallBanner ? (
        <div className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-md animate-fade-in-up lg:bottom-5 lg:left-auto lg:right-5">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 p-3.5 shadow-lg shadow-black/10 backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent-hover text-sm font-bold text-accent-foreground shadow-sm">
                D
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  Add Disciplo Shortcut
                </p>
                {deferredPrompt ? (
                  <p className="truncate text-xs text-foreground-secondary">
                    Install to home screen for instant app launch
                  </p>
                ) : (
                  <p className="flex items-center gap-1 text-xs text-foreground-secondary">
                    <span>Tap</span>
                    <Share className="inline h-3.5 w-3.5 text-accent" />
                    <span>then &ldquo;Add to Home Screen&rdquo;</span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {deferredPrompt ? (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover active:scale-95"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Install</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="Dismiss install prompt"
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
