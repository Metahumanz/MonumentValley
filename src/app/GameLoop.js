// Fixed-order animation loop: clock, tweens, shared uniforms, and frame callback.

import { reducedMotion } from '../systems/Motion.js';
import { updateSharedTime } from '../core/materials.js';

export class GameLoop {
  constructor({ onFrame } = {}) {
    this.onFrame = onFrame;
    this.clock = new THREE.Clock();
    this._rafId = null;
    this._running = false;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _tick() {
    if (!this._running) return;
    this._rafId = requestAnimationFrame(this._tick);
    const dt = this.clock.getDelta();
    const t = this.clock.elapsedTime;
    TWEEN.update();
    updateSharedTime(reducedMotion() ? 0 : t);
    if (this.onFrame) {
      this.onFrame(t, dt);
    }
  }
}
