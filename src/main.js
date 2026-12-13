// Bootstrap: wires heartbeat, audio unlock, DOM screens, and GameApp.
import { Game } from './game.js';
import { sound } from './audio.js';
import { levels } from './levels/registry.js';
import { initHeartbeat } from './heartbeat.js';
import { Screens } from './ui/Screens.js';

let game = null;

function bootstrap() {
  if (game) return;
  initHeartbeat();
  sound.setupUnlockListeners();

  const screens = new Screens({ levels, sound });
  game = new Game({
    container: document.getElementById('canvas-container'),
    screens,
    startOnTitle: true
  });
  screens.attach(game);
  window.gameInstance = game;
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
