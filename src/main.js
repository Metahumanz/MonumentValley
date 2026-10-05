// Bootstrap + UI controller.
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
  const victoryModal = document.getElementById('victory-modal');
  const btnNextLevel = document.getElementById('btn-next-level');

  levelGrid.innerHTML = '';
  levels.forEach(lvl => {
    const card = document.createElement('div');
    card.className = 'level-card';
    card.style.setProperty('--accent', lvl.theme.accent);
    card.innerHTML = `
      <div class="level-badge">${String(lvl.id).padStart(2, '0')}</div>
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

  btnOpenMenu.addEventListener('click', () => levelSelectModal.classList.add('active'));
  btnCloseMenu.addEventListener('click', () => levelSelectModal.classList.remove('active'));

  btnRestart.addEventListener('click', () => game.restartLevel());

  btnMute.addEventListener('click', () => {
    const isMuted = sound.toggleMute();
    btnMute.innerHTML = isMuted ? '🔇' : '🎵';
    btnMute.classList.toggle('muted', isMuted);
  });

  sound.setupUnlockListeners();

  // Number keys jump straight to a chapter (game.js owns the action keys).
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '9') game.loadLevel(parseInt(e.key, 10));
    else if (e.key === '0') game.loadLevel(10);
  });

  // Closing helper for both modals
  document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) backdrop.classList.remove('active');
    });
  });

  window.addEventListener('levelComplete', () => {
    victoryModal.classList.add('active');
  });

  btnNextLevel.addEventListener('click', () => {
    victoryModal.classList.remove('active');
    game.nextLevel();
  });

  window.addEventListener('levelChanged', (e) => {
    const { levelId } = e.detail;
    document.querySelectorAll('.level-card').forEach((card, index) => {
      card.classList.toggle('current', index + 1 === levelId);
    });
  });
}
