// Application Entry Point & UI Controller
import { Game } from './game.js';
import { sound } from './audio.js';
import { levels } from './levels/registry.js';
import { initHeartbeat } from './heartbeat.js';

let game = null;

window.addEventListener('DOMContentLoaded', () => {
  game = new Game();
  window.gameInstance = game;

  initHeartbeat();
  initUI();
});

function initUI() {
  const levelSelectModal = document.getElementById('level-modal');
  const levelGrid = document.getElementById('level-grid');
  const btnOpenMenu = document.getElementById('btn-menu');
  const btnCloseMenu = document.getElementById('btn-close-modal');
  const btnRestart = document.getElementById('btn-restart');
  const btnMute = document.getElementById('btn-mute');
  const btnRotateCW = document.getElementById('btn-rotate-cw');
  const btnRotateCCW = document.getElementById('btn-rotate-ccw');

  const victoryModal = document.getElementById('victory-modal');
  const btnNextLevel = document.getElementById('btn-next-level');

  // Build Level Grid in Modal
  levelGrid.innerHTML = '';
  levels.forEach(lvl => {
    const card = document.createElement('div');
    card.className = 'level-card';
    card.style.borderColor = lvl.theme.accent;
    card.innerHTML = `
      <div class="level-badge" style="background: ${lvl.theme.accent}">${lvl.id}</div>
      <div class="level-card-info">
        <h4>${lvl.title}</h4>
        <p>${lvl.subtitle}</p>
      </div>
    `;
    card.addEventListener('click', () => {
      game.loadLevel(lvl.id);
      levelSelectModal.classList.remove('active');
    });
    levelGrid.appendChild(card);
  });

  // Modal Open/Close
  btnOpenMenu.addEventListener('click', () => {
    levelSelectModal.classList.add('active');
  });

  btnCloseMenu.addEventListener('click', () => {
    levelSelectModal.classList.remove('active');
  });

  // Restart Current Level
  btnRestart.addEventListener('click', () => {
    game.restartLevel();
  });

  // Audio Toggle
  btnMute.addEventListener('click', () => {
    const isMuted = sound.toggleMute();
    btnMute.innerHTML = isMuted ? '🔇' : '🎵';
    btnMute.classList.toggle('muted', isMuted);
  });

  // Setup macOS Safari audio unlock
  sound.setupUnlockListeners();

  // Quick Rotate mechanism (rotate active level's rotator if available)
  const triggerLevelRotator = (dir) => {
    if (game.interactables && game.interactables.length > 0) {
      for (const item of game.interactables) {
        if (item.rotateStep) {
          item.rotateStep(dir);
          break;
        } else if (item.step) {
          item.step(dir);
          break;
        } else if (item.toggleTrack) {
          item.toggleTrack();
          break;
        }
      }
    }
  };

  // Helper: Trigger active slider / elevator
  const triggerLevelSlider = (dir) => {
    if (game.interactables && game.interactables.length > 0) {
      for (const item of game.interactables) {
        if (item.step) {
          item.step(dir);
          break;
        } else if (item.toggleTrack) {
          item.toggleTrack();
          break;
        }
      }
    }
  };

  btnRotateCW.addEventListener('click', () => triggerLevelRotator(1));
  btnRotateCCW.addEventListener('click', () => triggerLevelRotator(-1));

  // Mac Magic Trackpad 2-Finger Horizontal Swipe Gesture
  let trackpadDeltaX = 0;
  let trackpadCooldown = false;
  window.addEventListener('wheel', (e) => {
    // Prevent Mac Safari pinch zoom distortion
    if (e.ctrlKey) {
      e.preventDefault();
      return;
    }

    if (trackpadCooldown) return;
    trackpadDeltaX += e.deltaX;

    if (Math.abs(trackpadDeltaX) > 50) {
      const dir = trackpadDeltaX > 0 ? 1 : -1;
      triggerLevelRotator(dir);
      trackpadDeltaX = 0;
      trackpadCooldown = true;
      setTimeout(() => { trackpadCooldown = false; }, 360);
    }
  }, { passive: false });

  // macOS Full Keyboard Navigation Shortcuts
  window.addEventListener('keydown', (e) => {
    // Esc key: toggle/close modal
    if (e.key === 'Escape') {
      if (levelSelectModal.classList.contains('active')) {
        levelSelectModal.classList.remove('active');
      } else if (victoryModal.classList.contains('active')) {
        victoryModal.classList.remove('active');
        game.nextLevel();
      } else {
        levelSelectModal.classList.add('active');
      }
      return;
    }

    // Preserve system shortcuts (Cmd+R, Cmd+W, Cmd+Q)
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        triggerLevelRotator(-1);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        triggerLevelRotator(1);
        break;
      case 'ArrowUp':
      case 'w':
      case 'W':
        triggerLevelSlider(1);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        triggerLevelSlider(-1);
        break;
      case 'm':
      case 'M':
        btnMute.click();
        break;
      case 'r':
      case 'R':
        game.restartLevel();
        break;
      case ' ':
      case 'Enter':
        if (victoryModal.classList.contains('active')) {
          victoryModal.classList.remove('active');
          game.nextLevel();
        } else {
          triggerLevelRotator(1);
        }
        break;
      default:
        // Number keys 1-9 and 0 for quick level jump
        if (e.key >= '1' && e.key <= '9') {
          game.loadLevel(parseInt(e.key, 10));
        } else if (e.key === '0') {
          game.loadLevel(10);
        }
        break;
    }
  });

  // Victory Dialog Handlers
  window.addEventListener('levelComplete', (e) => {
    const { hasNext } = e.detail;
    victoryModal.classList.add('active');
    btnNextLevel.textContent = hasNext ? '启程下一章' : '重游圣境';
  });

  btnNextLevel.addEventListener('click', () => {
    victoryModal.classList.remove('active');
    game.nextLevel();
  });

  // Update active state in level grid
  window.addEventListener('levelChanged', (e) => {
    const { levelId } = e.detail;
    document.querySelectorAll('.level-card').forEach((card, index) => {
      if (index + 1 === levelId) {
        card.classList.add('current');
      } else {
        card.classList.remove('current');
      }
    });
  });
}
