import { Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * PWA glue: service-worker registration and the install prompt.
 * On native Capacitor this is a no-op — the app is already installed and
 * storage runs on SQLite. In the browser it registers public/sw.js
 * (scope derived from the document base, so /nexus/ subpath works) and
 * captures beforeinstallprompt for the Home install button.
 */
@Injectable({ providedIn: 'root' })
export class PwaService {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  /** True when Chrome offers installation and the button should show. */
  readonly canInstall = signal(false);
  /** True when already running as the installed app. */
  readonly installed = signal(false);

  constructor() {
    if (Capacitor.isNativePlatform() || typeof window === 'undefined') return;

    this.installed.set(window.matchMedia('(display-mode: standalone)').matches);

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.canInstall.set(true);
    });
    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.canInstall.set(false);
      this.installed.set(true);
    });

    if ('serviceWorker' in navigator) {
      const swUrl = new URL('sw.js', document.baseURI);
      navigator.serviceWorker.register(swUrl).catch(() => {
        // Offline support is best-effort; the app works without it.
      });
    }
  }

  async install(): Promise<void> {
    if (!this.deferredPrompt) return;
    await this.deferredPrompt.prompt();
    const choice = await this.deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      this.deferredPrompt = null;
      this.canInstall.set(false);
    }
  }
}
