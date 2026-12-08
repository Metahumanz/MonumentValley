// Bootstrap + UI controller (Title Screen, Chapter Curtains, HUD, Finale Summary).
import { Game } from './game.js';
import { sound } from './audio.js';
import { levels } from './levels/registry.js';
import { initHeartbeat } from './heartbeat.js';

let game = null;

function formatDuration(ms) {
  const safe = Math.max(0, Math.round(ms || 0));
  const tenths = Math.floor((safe % 1000) / 100);
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function bootstrap() {
  if (game) return;
  initHeartbeat();
  game = new Game({ startOnTitle: true });
  window.gameInstance = game;
  initUI();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}

function initUI() {
  const levelSelectModal = document.getElementById('level-modal');
  const levelGrid = document.getElementById('level-grid');
  const btnHome = document.getElementById('btn-home');
  const btnOpenMenu = document.getElementById('btn-menu');
  const btnCloseMenu = document.getElementById('btn-close-modal');
  const btnRestart = document.getElementById('btn-restart');
  const btnTheme = document.getElementById('btn-theme');
  const btnTitleTheme = document.getElementById('btn-title-theme');
  const btnMute = document.getElementById('btn-mute');
  const btnTitleMute = document.getElementById('btn-title-mute');

  const btnStartJourney = document.getElementById('btn-start-journey');
  const btnContinueJourney = document.getElementById('btn-continue-journey');
  const btnTitleChapters = document.getElementById('btn-title-chapters');
  const btnTitleSummary = document.getElementById('btn-title-summary');
  const curtain = document.getElementById('chapter-curtain');

  const victoryModal = document.getElementById('victory-modal');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnReplayLevel = document.getElementById('btn-replay-level');

  const finaleModal = document.getElementById('finale-modal');
  const btnFinaleHome = document.getElementById('btn-finale-home');
  const btnFinaleChapters = document.getElementById('btn-finale-chapters');
  const btnFinaleRestart = document.getElementById('btn-finale-restart');

  const hintDock = document.getElementById('hint-dock');
  const btnHintToggle = document.getElementById('btn-hint-toggle');
  const hintPanel = document.getElementById('hint-panel');

  const setHintExpanded = (expanded) => {
    if (!hintDock) return;
    const on = !!expanded;
    hintDock.classList.toggle('expanded', on);
    if (btnHintToggle) btnHintToggle.setAttribute('aria-expanded', on ? 'true' : 'false');
  };

  if (btnHintToggle && hintDock) {
    btnHintToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      setHintExpanded(!hintDock.classList.contains('expanded'));
    });
  }
  if (hintPanel && hintDock) {
    hintPanel.addEventListener('click', (e) => {
      e.stopPropagation();
      if (hintDock.classList.contains('expanded')) {
        setHintExpanded(false);
      }
    });
  }
  window.addEventListener('pointerdown', (e) => {
    if (hintDock && hintDock.classList.contains('expanded') && !hintDock.contains(e.target)) {
      setHintExpanded(false);
    }
  });

  const ICON_AUDIO_ON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M18.36 5.64a9 9 0 0 1 0 12.73"/></svg>';
  const ICON_AUDIO_OFF = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>';

  const syncMuteButtons = (isMuted) => {
    [btnMute, btnTitleMute].forEach(b => {
      if (!b) return;
      b.innerHTML = isMuted ? ICON_AUDIO_OFF : ICON_AUDIO_ON;
      b.classList.toggle('muted', isMuted);
    });
  };

  const THEME_MODES = ['system', 'light', 'dark'];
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
  let themeMode = 'system';
  try {
    const savedTheme = window.localStorage && window.localStorage.getItem('mv_theme');
    if (THEME_MODES.includes(savedTheme)) themeMode = savedTheme;
  } catch {}

  const applyTheme = (mode) => {
    themeMode = THEME_MODES.includes(mode) ? mode : 'system';
    const rootEl = document.documentElement;
    if (themeMode === 'system') {
      rootEl.removeAttribute('data-theme');
    } else {
      rootEl.setAttribute('data-theme', themeMode);
    }
    try {
      if (window.localStorage) window.localStorage.setItem('mv_theme', themeMode);
    } catch {}
    const meta = THEME_META[themeMode];
    [btnTheme, btnTitleTheme].forEach(b => {
      if (!b) return;
      b.innerHTML = meta.icon;
      b.title = meta.label;
    });
  };
  applyTheme(themeMode);

  const renderLevelGrid = () => {
    const summary = game.getRunSummary();
    const curId = game.currentLevel ? game.currentLevel.id : 1;
    levelGrid.innerHTML = '';
    levels.forEach(lvl => {
      const stat = summary.levels.find(x => x.id === lvl.id);
      const timeBadge = stat && stat.cleared
        ? `<span class="level-card-time">${formatDuration(stat.timeMs)}</span>`
        : '';
      const card = document.createElement('div');
      card.className = 'level-card';
      if (!game.isOnTitleScreen && lvl.id === curId) card.classList.add('current');
      card.style.setProperty('--accent', lvl.theme.accent);
      card.innerHTML = `
        <div class="level-badge">${String(lvl.id).padStart(2, '0')}</div>
        <div class="level-card-info">
          <h4>${lvl.title}</h4>
          <p>${lvl.subtitle}</p>
        </div>
        ${timeBadge}
      `;
      card.addEventListener('click', () => {
        levelSelectModal.classList.remove('active');
        finaleModal.classList.remove('active');
        game.startJourney({ reset: false, levelId: lvl.id });
      });
      levelGrid.appendChild(card);
    });
  };

  const refreshTitleControls = () => {
    const summary = game.getRunSummary();
    if (btnContinueJourney) {
      const nextCleared = summary.levels.find(x => !x.cleared);
      if (summary.clearedCount > 0 && summary.clearedCount < levels.length && nextCleared) {
        btnContinueJourney.style.display = '';
        btnContinueJourney.textContent = `继续第 ${nextCleared.id} 章`;
        btnContinueJourney.dataset.levelId = String(nextCleared.id);
      } else {
        btnContinueJourney.style.display = 'none';
      }
    }
    if (btnTitleSummary) {
      btnTitleSummary.style.display = summary.clearedCount > 0 ? '' : 'none';
    }
  };

  const populateFinaleModal = (summary) => {
    const totalEl = document.getElementById('finale-total-time');
    const fastestEl = document.getElementById('finale-fastest');
    const opsEl = document.getElementById('finale-ops');
    const listEl = document.getElementById('finale-breakdown');

    if (totalEl) totalEl.textContent = formatDuration(summary.totalTimeMs);
    if (fastestEl) {
      fastestEl.textContent = summary.fastest
        ? `第${summary.fastest.id}章 · ${formatDuration(summary.fastest.timeMs)}`
        : '--';
    }
    if (opsEl) opsEl.textContent = `${summary.totalSteps} / ${summary.totalInteractions}`;

    if (listEl) {
      const maxMs = Math.max(1, ...summary.levels.map(x => x.timeMs || 0));
      listEl.innerHTML = summary.levels.map(item => {
        const pct = item.cleared ? Math.max(8, Math.round((item.timeMs / maxMs) * 100)) : 0;
        const timeStr = item.cleared ? formatDuration(item.timeMs) : '未完成';
        return `
          <div class="finale-row" style="--accent: ${item.accent}">
            <span class="finale-dot"></span>
            <span class="finale-name">${item.title}</span>
            <div class="finale-bar-wrap"><div class="finale-bar" style="width:${pct}%"></div></div>
            <span class="finale-time">${timeStr}</span>
          </div>
        `;
      }).join('');
    }
  };

  renderLevelGrid();
  refreshTitleControls();

  if (btnStartJourney) {
    btnStartJourney.addEventListener('click', () => {
      game.startJourney({ reset: false, levelId: 1 });
    });
  }
  if (btnContinueJourney) {
    btnContinueJourney.addEventListener('click', () => {
      const targetId = parseInt(btnContinueJourney.dataset.levelId || '1', 10);
      game.startJourney({ reset: false, levelId: targetId });
    });
  }
  if (btnTitleChapters) {
    btnTitleChapters.addEventListener('click', () => {
      renderLevelGrid();
      levelSelectModal.classList.add('active');
    });
  }
  if (btnTitleSummary) {
    btnTitleSummary.addEventListener('click', () => {
      populateFinaleModal(game.getRunSummary());
      finaleModal.classList.add('active');
    });
  }
  if (curtain) {
    curtain.addEventListener('click', () => game.dismissCurtain());
  }

  if (btnHome) {
    btnHome.addEventListener('click', () => {
      refreshTitleControls();
      game.showTitleScreen({ loadBackdrop: false });
    });
  }

  btnOpenMenu.addEventListener('click', () => {
    renderLevelGrid();
    game.pauseTimer();
    levelSelectModal.classList.add('active');
  });
  btnCloseMenu.addEventListener('click', () => {
    levelSelectModal.classList.remove('active');
    if (!game.isOnTitleScreen && !game.curtainActive) game.resumeTimer();
  });

  btnRestart.addEventListener('click', () => game.restartLevel());

  [btnMute, btnTitleMute].forEach(b => {
    if (!b) return;
    b.addEventListener('click', () => {
      syncMuteButtons(sound.toggleMute());
    });
  });

  [btnTheme, btnTitleTheme].forEach(b => {
    if (!b) return;
    b.addEventListener('click', () => {
      const idx = THEME_MODES.indexOf(themeMode);
      applyTheme(THEME_MODES[(idx + 1) % THEME_MODES.length]);
    });
  });

  sound.setupUnlockListeners();

  // Number keys jump straight to a chapter when inside gameplay
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (game.isOnTitleScreen) return;
    if (e.key >= '1' && e.key <= '9') game.loadLevel(parseInt(e.key, 10));
    else if (e.key === '0') game.loadLevel(10);
  });

  // Closing helper for backdrop clicks
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) {
        backdrop.classList.remove('active');
        if (backdrop === levelSelectModal && !game.isOnTitleScreen && !game.curtainActive) {
          game.resumeTimer();
        }
      }
    });
  });

  window.addEventListener('levelComplete', (e) => {
    const d = e.detail || {};
    renderLevelGrid();
    refreshTitleControls();
    if (d.isFinale && d.summary) {
      populateFinaleModal(d.summary);
      finaleModal.classList.add('active');
      return;
    }
    const chEl = document.getElementById('victory-chapter-name');
    const timeEl = document.getElementById('victory-time');
    const stepsEl = document.getElementById('victory-steps');
    const opsEl = document.getElementById('victory-ops');
    if (chEl) chEl.textContent = d.title || '';
    if (timeEl) timeEl.textContent = formatDuration(d.elapsedMs || 0);
    if (stepsEl) stepsEl.textContent = String(d.steps || 0);
    if (opsEl) opsEl.textContent = String(d.interactions || 0);
    victoryModal.classList.add('active');
  });

  btnNextLevel.addEventListener('click', () => {
    victoryModal.classList.remove('active');
    game.nextLevel();
  });
  if (btnReplayLevel) {
    btnReplayLevel.addEventListener('click', () => {
      victoryModal.classList.remove('active');
      game.restartLevel();
    });
  }

  if (btnFinaleHome) {
    btnFinaleHome.addEventListener('click', () => {
      finaleModal.classList.remove('active');
      refreshTitleControls();
      game.showTitleScreen({ loadBackdrop: true });
    });
  }
  if (btnFinaleChapters) {
    btnFinaleChapters.addEventListener('click', () => {
      finaleModal.classList.remove('active');
      renderLevelGrid();
      levelSelectModal.classList.add('active');
    });
  }
  if (btnFinaleRestart) {
    btnFinaleRestart.addEventListener('click', () => {
      finaleModal.classList.remove('active');
      game.startJourney({ reset: true, levelId: 1 });
    });
  }

  window.addEventListener('levelChanged', () => {
    setHintExpanded(false);
    renderLevelGrid();
  });
  window.addEventListener('titleScreenShown', () => {
    setHintExpanded(false);
    refreshTitleControls();
  });
}
