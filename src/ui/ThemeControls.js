// Theme mode persistence/toggle and mute button synchronization.

const THEME_MODES = ['system', 'light', 'dark'];

const ICON_AUDIO_ON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M18.36 5.64a9 9 0 0 1 0 12.73"/></svg>';
const ICON_AUDIO_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';

const THEME_META = {
  system: {
    icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/></svg>',
    label: '外观：跟随系统'
  },
  light: {
    icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    label: '外观：浅色模式'
  },
  dark: {
    icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
    label: '外观：深色模式'
  }
};

export class ThemeControls {
  constructor({ sound, doc = globalThis.document, win = globalThis.window, themeButtons = [], muteButtons = [] } = {}) {
    this.sound = sound;
    this.doc = doc;
    this.win = win;
    this.themeButtons = themeButtons.filter(Boolean);
    this.muteButtons = muteButtons.filter(Boolean);
    this._themeMode = this._loadThemeMode();
    this.applyTheme(this._themeMode);
  }

  _loadThemeMode() {
    try {
      const saved = this.win && this.win.localStorage && this.win.localStorage.getItem('mv_theme');
      if (THEME_MODES.includes(saved)) return saved;
    } catch {}
    return 'system';
  }

  applyTheme(mode) {
    this._themeMode = THEME_MODES.includes(mode) ? mode : 'system';
    const rootEl = this.doc && this.doc.documentElement;
    if (rootEl) {
      if (this._themeMode === 'system') rootEl.removeAttribute('data-theme');
      else rootEl.setAttribute('data-theme', this._themeMode);
    }
    try {
      if (this.win && this.win.localStorage) {
        this.win.localStorage.setItem('mv_theme', this._themeMode);
      }
    } catch {}
    const meta = THEME_META[this._themeMode];
    for (const b of this.themeButtons) {
      b.innerHTML = meta.icon;
      b.title = meta.label;
    }
  }

  cycleTheme() {
    const idx = THEME_MODES.indexOf(this._themeMode);
    this.applyTheme(THEME_MODES[(idx + 1) % THEME_MODES.length]);
  }

  syncMuteButtons(isMuted) {
    for (const b of this.muteButtons) {
      b.innerHTML = isMuted ? ICON_AUDIO_OFF : ICON_AUDIO_ON;
      b.classList.toggle('muted', isMuted);
    }
  }

  toggleMute() {
    if (!this.sound) return;
    this.syncMuteButtons(this.sound.toggleMute());
  }

  bind() {
    for (const b of this.muteButtons) {
      b.addEventListener('click', () => this.toggleMute());
    }
    for (const b of this.themeButtons) {
      b.addEventListener('click', () => this.cycleTheme());
    }
  }
}
