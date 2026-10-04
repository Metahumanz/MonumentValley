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

  // Quick Rotate buttons (rotate the active level's rotator if available)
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

  btnRotateCW.addEventListener('click', () => triggerLevelRotator(1));
  btnRotateCCW.addEventListener('click', () => triggerLevelRotator(-1));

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
