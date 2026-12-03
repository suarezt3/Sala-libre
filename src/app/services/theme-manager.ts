import {DOCUMENT, isPlatformBrowser} from '@angular/common';
import {Injectable, PLATFORM_ID, inject, signal} from '@angular/core';

const THEME_STORAGE_KEY = 'salalibre_theme';

@Injectable({providedIn: 'root'})
export class ThemeManager {
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);

  // Dark mode enabled by default as requested
  private readonly _isDark = signal<boolean>(true);
  readonly isDark = this._isDark.asReadonly();

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const shouldUseDark = saved ? saved === 'dark' : true;
      this.applyTheme(shouldUseDark, false);
    }
  }

  toggleTheme(): void {
    this.applyTheme(!this._isDark(), true);
  }

  private applyTheme(isDark: boolean, persist: boolean): void {
    this._isDark.set(isDark);
    const root = this.document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    if (isPlatformBrowser(this.platformId)) {
      const metaTheme = this.document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#0B1117' : '#F6F8FA');
      }
      if (persist) {
        window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
      }
    }
  }
}
