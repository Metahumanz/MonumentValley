// Sole DOM owner for title screen, HUD, chapter curtains, modals, hint dock, and sky backdrop.

import { LevelSelect, formatDuration } from './LevelSelect.js';
import { ThemeControls } from './ThemeControls.js';

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export class Screens {
  constructor({ levels = [], sound, doc = globalThis.document, win = globalThis.window } = {}) {
    this.levels = levels;
    this.sound = sound;
    this.doc = doc;
    this.win = win;
    this.game = null;

    this.levelSelect = new LevelSelect({ levels, doc });
    this.curtainActive = false;
    this._curtainTimer = null;
    this._curtainOnDone = null;
    this._bgSwapTimer = null;
    this._hasSkyApplied = false;
    this._attached = false;

    this._cacheElements();
    this.themeControls = new ThemeControls({
      sound,
      doc,
      win,
      themeButtons: [this.btnTheme, this.btnTitleTheme],
      muteButtons: [this.btnMute, this.btnTitleMute]
    });
  }

  _cacheElements() {
    const d = this.doc;
    if (!d) return;
    const byId = id => d.getElementById(id);
    this.titleScreen = byId('title-screen');
    this.hud = byId('ui-overlay');
    this.curtain = byId('chapter-curtain');
    this.curtainNum = byId('curtain-num');
    this.curtainTitle = byId('curtain-title');
    this.curtainSub = byId('curtain-sub');
    this.curtainDesc = byId('curtain-desc');
    this.bgGradient = byId('bg-gradient');
    this.bgGradientFade = byId('bg-gradient-fade');

    this.levelSelectModal = byId('level-modal');
    this.victoryModal = byId('victory-modal');
    this.finaleModal = byId('finale-modal');

    this.btnHome = byId('btn-home');
    this.btnTools = byId('btn-tools');
    this.btnOpenMenu = byId('btn-menu');
    this.btnCloseMenu = byId('btn-close-modal');
    this.btnRestart = byId('btn-restart');
    this.btnTheme = byId('btn-theme');
    this.btnTitleTheme = byId('btn-title-theme');
    this.btnMute = byId('btn-mute');
    this.btnTitleMute = byId('btn-title-mute');

    this.btnStartJourney = byId('btn-start-journey');
    this.btnContinueJourney = byId('btn-continue-journey');
    this.btnTitleChapters = byId('btn-title-chapters');
    this.btnTitleSummary = byId('btn-title-summary');

    this.btnNextLevel = byId('btn-next-level');
    this.btnReplayLevel = byId('btn-replay-level');
    this.btnFinaleHome = byId('btn-finale-home');
    this.btnFinaleChapters = byId('btn-finale-chapters');
    this.btnFinaleRestart = byId('btn-finale-restart');

    this.hintDock = byId('hint-dock');
    this.btnHintToggle = byId('btn-hint-toggle');
    this.hintPanel = byId('hint-panel');
  }

  toggleMute() {
    this.themeControls.toggleMute();
  }

  setHintExpanded(expanded) {
    if (!this.hintDock) return;
    const on = !!expanded;
    this.hintDock.classList.toggle('expanded', on);
    if (this.btnHintToggle) this.btnHintToggle.setAttribute('aria-expanded', on ? 'true' : 'false');
  }

  applySkyGradient(topHex, botHex, immediate=false) {
    const bg = this.bgGradient;
    const bgFade = this.bgGradientFade;
    if (!bg) return;
    let midCss = botHex;
    let glowCss = 'rgba(255, 255, 255, 0.22)';
    if (typeof THREE !== 'undefined' && THREE.Color) {
      const cTop = new THREE.Color(topHex);
      const cBot = new THREE.Color(botHex);
      midCss = `#${cTop.clone().lerp(cBot, 0.52).getHexString()}`;
      const lum = cTop.r * 0.299 + cTop.g * 0.587 + cTop.b * 0.114;
      glowCss = lum < 0.48 ? 'rgba(215, 198, 255, 0.16)' : 'rgba(255, 255, 255, 0.22)';
    }
    const grad = `radial-gradient(ellipse 68% 52% at 50% 24%, ${glowCss}, transparent 70%), linear-gradient(172deg, ${topHex} 0%, ${midCss} 54%, ${botHex} 100%)`;
    if (this._bgSwapTimer) {
      clearTimeout(this._bgSwapTimer);
      this._bgSwapTimer = null;
    }
    if(bgFade) bgFade.style.transition=immediate?'none':'';
    if (immediate || !this._hasSkyApplied || !bgFade) {
      bg.style.background = grad;
      if (bgFade) bgFade.style.opacity = '0';
      this._hasSkyApplied = true;
    } else {
      bgFade.style.background = grad;
      bgFade.style.opacity = '1';
      this._bgSwapTimer = setTimeout(() => {
        bg.style.background = grad;
        bgFade.style.opacity = '0';
        this._bgSwapTimer = null;
      }, 980);
    }
  }

  syncOverlay({ isOnTitleScreen, curtainActive } = {}) {
    if (this.hud) {
      this.hud.classList.toggle('hidden-hud', !!isOnTitleScreen || !!curtainActive);
      if (isOnTitleScreen || curtainActive) this.btnTools?.setAttribute('aria-expanded','false');
    }
    if (this.titleScreen) {
      this.titleScreen.classList.toggle('active', !!isOnTitleScreen);
    }
  }

  closeResultModals() {
    if (this.victoryModal) this.victoryModal.classList.remove('active');
    if (this.finaleModal) this.finaleModal.classList.remove('active');
  }

  hasCurtainDom() {
    return !!this.curtain;
  }

  showCurtain(levelData, { autoCloseMs = 0, onDone = null } = {}) {
    this.dismissCurtain({ silent: true });
    if (!this.curtain) {
      if (onDone) onDone({ skipped: true });
      return false;
    }
    const roman = ROMAN_NUMERALS[(levelData.id || 1) - 1] || String(levelData.id || 1);
    if (this.curtainNum) this.curtainNum.textContent = `CHAPTER ${roman}`;
    if (this.curtainTitle) this.curtainTitle.textContent = levelData.title || '';
    if (this.curtainSub) this.curtainSub.textContent = levelData.subtitle || '';
    if (this.curtainDesc) this.curtainDesc.textContent = levelData.description || '';
    const accent = (levelData.theme && levelData.theme.accent) || '#ffd54f';
    if (this.curtain.style && this.curtain.style.setProperty) {
      this.curtain.style.setProperty('--curtain-accent', accent);
    }

    this.curtainActive = true;
    this._curtainOnDone = onDone;
    this.syncOverlay({ isOnTitleScreen: false, curtainActive: true });
    this.curtain.classList.add('visible');

    if (autoCloseMs > 0) {
      this._curtainTimer = setTimeout(() => {
        this.dismissCurtain();
      }, autoCloseMs);
    }
    return true;
  }

  dismissCurtain({ silent = false } = {}) {
    if (this._curtainTimer) {
      clearTimeout(this._curtainTimer);
      this._curtainTimer = null;
    }
    if (this.curtain) this.curtain.classList.remove('visible');
    const wasActive = this.curtainActive;
    this.curtainActive = false;
    const cb = this._curtainOnDone;
    this._curtainOnDone = null;
    if (!silent && wasActive && cb) {
      cb({ skipped: false });
    }
  }

  renderLevelGrid() {
    if (!this.game) return;
    const summary = this.game.getRunSummary();
    const curId = this.game.currentLevel ? this.game.currentLevel.id : 1;
    this.levelSelect.renderGrid({
      summary,
      currentLevelId: curId,
      isOnTitleScreen: this.game.isOnTitleScreen,
      onSelectLevel: (levelId) => {
        if (this.levelSelectModal) this.levelSelectModal.classList.remove('active');
        if (this.finaleModal) this.finaleModal.classList.remove('active');
        this.game.startJourney({ reset: false, levelId });
      }
    });
  }

  refreshTitleControls() {
    if (!this.game) return;
    const summary = this.game.getRunSummary();
    if (this.btnContinueJourney) {
      const nextCleared = summary.levels.find(x => !x.cleared);
      if (summary.clearedCount > 0 && summary.clearedCount < this.levels.length && nextCleared) {
        this.btnContinueJourney.style.display = '';
        this.btnContinueJourney.textContent = `继续第 ${nextCleared.id} 章`;
        this.btnContinueJourney.dataset.levelId = String(nextCleared.id);
      } else {
        this.btnContinueJourney.style.display = 'none';
      }
    }
    if (this.btnTitleSummary) {
      this.btnTitleSummary.style.display = summary.clearedCount > 0 ? '' : 'none';
    }
  }

  handleEscape({ isOnTitleScreen, curtainActive } = {}) {
    if (curtainActive) {
      if (this.game) this.game.dismissCurtain();
      return;
    }
    if (isOnTitleScreen) {
      if (this.levelSelectModal) this.levelSelectModal.classList.remove('active');
      if (this.finaleModal) this.finaleModal.classList.remove('active');
      return;
    }
    if (this.levelSelectModal && this.game) {
      const willOpen = !this.levelSelectModal.classList.contains('active');
      this.levelSelectModal.classList.toggle('active');
      if (willOpen) this.game.pauseTimer();
      else this.game.resumeTimer();
    }
  }

  handleConfirm({ isOnTitleScreen, curtainActive } = {}) {
    if (curtainActive) {
      if (this.game) this.game.dismissCurtain();
      return;
    }
    if (isOnTitleScreen && this.game) {
      const levelOpen = this.levelSelectModal && this.levelSelectModal.classList.contains('active');
      const finaleOpen = this.finaleModal && this.finaleModal.classList.contains('active');
      if (!levelOpen && !finaleOpen) {
        this.game.startJourney({ reset: false, levelId: 1 });
      }
    }
  }

  _bindEvents() {
    const on = (el, fn) => { if (el) el.addEventListener('click', fn); };

    // A browser can swallow the next compatibility click after a fast swipe
    // on the canvas. Complete a single stationary touch on the same button,
    // suppressing its synthetic mouse events. Mouse and keyboard use click.
    let tap = null;
    this.hud?.addEventListener('touchstart', e => {
      const button = e.target.closest('button');
      tap = button && e.touches.length === 1 ? {button,start:e.touches[0]} : null;
    }, {passive:true});
    const moved = (start,p) => !p || start.identifier !== p.identifier ||
      Math.hypot(p.clientX-start.clientX,p.clientY-start.clientY)>10;
    this.hud?.addEventListener('touchmove', e => {
      if (tap && moved(tap.start,e.touches[0])) tap.cancelled = true;
    }, {passive:true});
    this.hud?.addEventListener('touchcancel', () => { tap = null; });
    this.hud?.addEventListener('touchend', e => {
      const pending = tap;
      tap = null;
      if (!pending || !e.cancelable || e.touches.length) return;
      e.preventDefault();
      const {button,start,cancelled} = pending;
      const p = e.changedTouches[0];
      if (cancelled || moved(start,p)) return;
      if (button.contains(this.doc.elementFromPoint(p.clientX,p.clientY))) button.click();
    }, {passive:false});

    on(this.btnTools, () => {
      const expanded = this.btnTools.getAttribute('aria-expanded') === 'true';
      this.btnTools.setAttribute('aria-expanded',String(!expanded));
    });
    on(this.doc?.getElementById('game-tools'), () => this.btnTools?.setAttribute('aria-expanded','false'));

    on(this.btnHintToggle, (e) => {
      e.stopPropagation();
      if (this.hintDock) this.setHintExpanded(!this.hintDock.classList.contains('expanded'));
    });
    on(this.hintPanel, (e) => {
      e.stopPropagation();
      if (this.hintDock && this.hintDock.classList.contains('expanded')) this.setHintExpanded(false);
    });
    if (this.win) {
      this.win.addEventListener('pointerdown', (e) => {
        if (this.btnTools?.getAttribute('aria-expanded')==='true' && !this.btnTools.parentElement.contains(e.target)) {
          this.btnTools.setAttribute('aria-expanded','false');
        }
        if (this.hintDock && this.hintDock.classList.contains('expanded') && !this.hintDock.contains(e.target)) {
          this.setHintExpanded(false);
        }
      });
    }

    on(this.btnStartJourney, () => this.game.startJourney({ reset: false, levelId: 1 }));
    on(this.btnContinueJourney, () => {
      const targetId = parseInt(this.btnContinueJourney.dataset.levelId || '1', 10);
      this.game.startJourney({ reset: false, levelId: targetId });
    });
    on(this.btnTitleChapters, () => {
      this.renderLevelGrid();
      if (this.levelSelectModal) this.levelSelectModal.classList.add('active');
    });
    on(this.btnTitleSummary, () => {
      this.levelSelect.populateFinale(this.game.getRunSummary());
      if (this.finaleModal) this.finaleModal.classList.add('active');
    });
    on(this.curtain, () => this.game.dismissCurtain());
    on(this.btnHome, () => {
      this.refreshTitleControls();
      this.game.showTitleScreen({ loadBackdrop: false });
    });
    on(this.btnOpenMenu, () => {
      this.renderLevelGrid();
      this.game.pauseTimer();
      if (this.levelSelectModal) this.levelSelectModal.classList.add('active');
    });
    on(this.btnCloseMenu, () => {
      if (this.levelSelectModal) this.levelSelectModal.classList.remove('active');
      if (!this.game.isOnTitleScreen && !this.game.curtainActive) this.game.resumeTimer();
    });
    on(this.btnRestart, () => this.game.restartLevel());

    this.themeControls.bind();

    if (this.doc) {
      this.doc.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', (e) => {
          if (e.target === backdrop) {
            backdrop.classList.remove('active');
            if (backdrop === this.levelSelectModal && !this.game.isOnTitleScreen && !this.game.curtainActive) {
              this.game.resumeTimer();
            }
          }
        });
      });
    }

    if (this.win) {
      this.win.addEventListener('levelComplete', (e) => this._onLevelComplete(e.detail || {}));
      this.win.addEventListener('levelChanged', (e) => {
        this.setHintExpanded(false);
        this.renderLevelGrid();
        if (this.hintPanel) {
          this.hintPanel.dataset.rotatable = e.detail && e.detail.rotatable ? 'true' : 'false';
        }
      });
      this.win.addEventListener('titleScreenShown', () => {
        this.setHintExpanded(false);
        this.refreshTitleControls();
      });
    }

    on(this.btnNextLevel, () => {
      if (this.victoryModal) this.victoryModal.classList.remove('active');
      this.game.nextLevel();
    });
    on(this.btnReplayLevel, () => {
      if (this.victoryModal) this.victoryModal.classList.remove('active');
      this.game.restartLevel();
    });
    on(this.btnFinaleHome, () => {
      if (this.finaleModal) this.finaleModal.classList.remove('active');
      this.refreshTitleControls();
      this.game.showTitleScreen({ loadBackdrop: true });
    });
    on(this.btnFinaleChapters, () => {
      if (this.finaleModal) this.finaleModal.classList.remove('active');
      this.renderLevelGrid();
      if (this.levelSelectModal) this.levelSelectModal.classList.add('active');
    });
    on(this.btnFinaleRestart, () => {
      if (this.finaleModal) this.finaleModal.classList.remove('active');
      this.game.startJourney({ reset: true, levelId: 1 });
    });
  }

  _onLevelComplete(d) {
    this.renderLevelGrid();
    this.refreshTitleControls();
    if (this.btnNextLevel) this.btnNextLevel.textContent = d.hasNext ? '下一章' : '继续未完成章节';
    if (d.isFinale && d.summary) {
      this.levelSelect.populateFinale(d.summary);
      if (this.finaleModal) this.finaleModal.classList.add('active');
      return;
    }
    if (this.doc) {
      const chEl = this.doc.getElementById('victory-chapter-name');
      const timeEl = this.doc.getElementById('victory-time');
      const stepsEl = this.doc.getElementById('victory-steps');
      const opsEl = this.doc.getElementById('victory-ops');
      if (chEl) chEl.textContent = d.title || '';
      if (timeEl) timeEl.textContent = formatDuration(d.elapsedMs || 0);
      if (stepsEl) stepsEl.textContent = String(d.steps || 0);
      if (opsEl) opsEl.textContent = String(d.interactions || 0);
    }
    if (this.victoryModal) this.victoryModal.classList.add('active');
  }

  attach(game) {
    this.game = game;
    if (!this._attached) {
      this._attached = true;
      this._bindEvents();
    }
    this.renderLevelGrid();
    this.refreshTitleControls();
  }
}
