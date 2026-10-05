// Interactive mechanisms: the player grabs these directly.
//   Rotator  – a pivot arm the player spins in 90° steps
//   Elevator – a platform the player slides along an axis
//   Ferry    – a raft/pillar that carries Ida across a gap
// Every mechanism keeps its walk-graph nodes in sync with its transform.

import { sound } from './audio.js';
import { girder, dial, sliderHandle } from './core/props.js';

const ISO_DIR = new THREE.Vector3(1, 1, 1).normalize();

export function faceCamera(object, position) {
  object.position.copy(position);
  object.lookAt(position.clone().add(ISO_DIR));
}

/* ------------------------------------------------------------------ base */

class MechanismBase {
  constructor({ builder, id, position }) {
    this.b = builder;
    this.id = id;
    this.group = new THREE.Group();
    this.group.name = id;
    this.group.position.copy(position);
    this.tiles = [];          // { id, object, local }
    this.isBusy = false;
    this.onChange = null;
  }

  attach(parent) {
    (parent || this.b.group).add(this.group);
    this.b.mechanisms.push(this);
    return this;
  }

  /** Add a walkable girder as a child of the moving group. */
  addTile(x, y, z, nodeId, pal, opts = {}) {
    const object = girder({ pal, thickness: opts.thickness || 0.7, w: opts.w || 1, d: opts.d || 1 });
    object.position.set(x, y, z);
    object.userData.isTile = true;
    object.userData.tileId = nodeId;
    this.group.add(object);
    this.tiles.push({ id: nodeId, object, local: new THREE.Vector3(x, y, z) });
    this.b.graph.addNode(nodeId, new THREE.Vector3(x, y, z).add(this.group.position));
    // 'both' = tap to walk onto it, drag to work the mechanism
    this.b.pickers.push({ object, kind: 'both', ref: object, mechanism: this });
    return object;
  }

  updateNodes() {
    this.group.updateMatrixWorld(true);
    for (const t of this.tiles) {
      const world = t.local.clone().applyMatrix4(this.group.matrixWorld);
      this.b.graph.moveNode(t.id, world);
    }
  }

  notify() {
    this.updateNodes();
    this.b.graph.refresh();
    if (this.onChange) this.onChange(this);
  }

  // Default no-op drag hooks: a mechanism whose tiles are tappable must also
  // survive a drag gesture without throwing.
  beginDrag() { this.dragging = true; this.isBusy = true; }
  dragBy() {}
  endDrag() { this.dragging = false; this.isBusy = false; this.notify(); }
  cancelDrag() { this.dragging = false; this.isBusy = false; this.notify(); }

  destroy() {}
}

/* --------------------------------------------------------------- rotator */

export class Rotator extends MechanismBase {
  /**
   * @param {object} opts
   *   axis        'y' | 'z' | 'x'   (default 'y')
   *   steps       number of snap positions (default 4 → 90°)
   *   initialStep starting snap index
   *   dial        false to hide the brass dial
   */
  constructor(opts) {
    super(opts);
    this.dragMode = 'rotate';
    this.axis = opts.axis || 'y';
    this.steps = opts.steps || 4;
    this.stepIndex = opts.initialStep || 0;
    this.angle = (this.stepIndex / this.steps) * Math.PI * 2;
    this.group.rotation[this.axis] = this.angle;

    this.dragging = false;
    this.dragAnchor = 0;
    this.dragDelta = 0;

    if (opts.dial !== false) {
      const radius = opts.dialRadius || 0.4;
      const spin = new THREE.Group();       // keeps the dial facing the camera
      this.spin = spin;
      this.group.add(spin);

      const root = new THREE.Group();
      faceCamera(root, new THREE.Vector3(opts.dialOffset || 0, opts.dialY !== undefined ? opts.dialY : 0, 0));
      spin.add(root);

      const face = new THREE.Group();
      root.add(face);
      this.dialFace = face;

      const d = dial({
        radius,
        dialColor: opts.dialColor !== undefined ? opts.dialColor : 0xa1664b,
        trimColor: opts.trimColor !== undefined ? opts.trimColor : 0xffd54f
      });
      face.add(d);
      this.handle = d;
      this.b.pickers.push({ object: d, kind: 'handle', ref: d, mechanism: this });
    }
  }

  get snapAngle() { return (Math.PI * 2) / this.steps; }

  /** Radius (in grid units) of the swept area, used for authoring checks. */
  sweepRadius() {
    return this.tiles.reduce((m, t) => Math.max(m, Math.hypot(t.local.x, t.local.z)), 0) + 0.5;
  }

  beginDrag() {
    if (this.dragging) return;
    this.dragging = true;
    this.dragAnchor = this.angle;
    this.dragDelta = 0;
    this.isBusy = true;
    sound.playRotate();
  }

  /** `radians` is the TOTAL rotation requested since the drag started. */
  dragBy(radians) {
    if (!this.dragging) return;
    const max = this.snapAngle * 1.45;
    this.dragDelta = THREE.MathUtils.clamp(radians, -max, max);
    this.group.rotation[this.axis] = this.dragAnchor + this.dragDelta;
    this.notify();
  }

  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    const target = this.dragAnchor + this.dragDelta;
    let idx = Math.round(target / this.snapAngle);
    idx = ((idx % this.steps) + this.steps) % this.steps;
    const targetAngle = idx * this.snapAngle;
    // Choose the shortest way round from the current free angle.
    let delta = targetAngle - this.dragAnchor;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;

    this.stepIndex = idx;
    this._tweenTo(this.dragAnchor + delta, 260, () => {
      this.dragDelta = 0;
    });
  }

  /** Abort a drag without snapping (used for a plain click on the handle). */
  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.dragDelta = 0;
    this.isBusy = false;
    this.group.rotation[this.axis] = this.dragAnchor;
    this.notify();
  }

  /** Discrete step (click / keyboard). */
  step(direction = 1) {
    if (this.isBusy || this.dragging) return;
    this.isBusy = true;
    this.stepIndex = ((this.stepIndex + direction) % this.steps + this.steps) % this.steps;
    const current = this.group.rotation[this.axis];
    const target = this.stepIndex * this.snapAngle;
    let delta = target - current;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    this._tweenTo(current + delta, 380);
  }

  _tweenTo(targetAngle, duration, done) {
    const from = this.group.rotation[this.axis];
    const obj = { a: from };
    sound.playRotate();
    new TWEEN.Tween(obj)
      .to({ a: targetAngle }, duration)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        this.group.rotation[this.axis] = obj.a;
        this.notify();
      })
      .onComplete(() => {
        this.angle = targetAngle;
        this.group.rotation[this.axis] = targetAngle;
        this.isBusy = false;
        sound.playRotateSnap();
        this.notify();
        if (done) done();
      })
      .start();
  }

  /** Called every frame by the game loop. */
  update() {
    if (this.spin) this.spin.rotation.y = -this.group.rotation.y;
    if (this.dialFace) this.dialFace.rotation.z = this.group.rotation.y;
  }

  /** Current snapped step index (used by illusion rules). */
  get step_() { return this.stepIndex; }
}

/* -------------------------------------------------------------- elevator */

export class Elevator extends MechanismBase {
  /**
   * @param opts.axis      'y' | 'x' | 'z'
   * @param opts.positions discrete coordinates along the axis
   */
  constructor(opts) {
    super(opts);
    this.dragMode = 'translate';
    this.axis = opts.axis || 'y';
    this.positions = opts.positions || [0, 1];
    this.index = opts.initialIndex || 0;
    this.value = this.positions[this.index];
    this.group.position[this.axis] = this.value;
    this.moving = false;
    this.dragging = false;
    this.dragDelta = 0;

    if (opts.handle !== false) {
      const h = sliderHandle({ pal: this.b.get(opts.handlePalette || 'brass'), color: opts.handleColor || 0xffd54f });
      const off = opts.handleOffset || {};
      h.position.set(off.x || 0, off.y || 0, off.z || 0);
      this.group.add(h);
      this.handle = h;
      this.b.pickers.push({ object: h, kind: 'handle', ref: h, mechanism: this });
    }
  }

  get span() { return Math.abs(this.positions[this.positions.length - 1] - this.positions[0]) || 1; }

  beginDrag() {
    this.dragging = true;
    this.isBusy = true;
    this.dragDelta = 0;
    this.dragAnchor = this.group.position[this.axis];
    sound.playRotate();
  }

  /** `delta` is the TOTAL world-unit offset requested since the drag started. */
  dragBy(delta) {
    if (!this.dragging) return;
    const lo = Math.min(...this.positions), hi = Math.max(...this.positions);
    const over = (hi - lo) * 0.25;
    const next = THREE.MathUtils.clamp(this.dragAnchor + delta, lo - over, hi + over);
    this.group.position[this.axis] = next;
    this.notify();
  }

  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    const cur = this.group.position[this.axis];
    let best = 0, bestD = Infinity;
    this.positions.forEach((p, i) => {
      const d = Math.abs(p - cur);
      if (d < bestD) { bestD = d; best = i; }
    });
    this.index = best;
    this._moveTo(this.positions[best], 220);
  }

  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.group.position[this.axis] = this.dragAnchor;
    this.notify();
  }

  step(direction = 1) {
    if (this.moving || this.dragging) return;
    this.index = THREE.MathUtils.clamp(this.index + direction, 0, this.positions.length - 1);
    this._moveTo(this.positions[this.index], 420);
  }

  _moveTo(target, duration) {
    this.moving = true;
    const from = this.group.position[this.axis];
    const obj = { v: from };
    const axis = this.axis;
    sound.playRotate();
    new TWEEN.Tween(obj)
      .to({ v: target }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => { this.group.position[axis] = obj.v; this.notify(); })
      .onComplete(() => {
        this.value = target;
        this.moving = false;
        this.isBusy = false;
        sound.playRotateSnap();
        this.notify();
      })
      .start();
  }

  update() {}
}

/* ----------------------------------------------------------------- ferry */

/** A pillar/raft that ferries Ida between stations, driven by taps or a switch. */
export class Ferry extends MechanismBase {
  constructor(opts) {
    super(opts);
    this.stations = opts.stations || [new THREE.Vector3()];
    this.index = 0;
    this.moving = false;
    this.group.position.copy(this.stations[0]);
  }

  beginDrag() {
    this.dragging = true;
    this.isBusy = true;
    this.dragAnchor = this.group.position.clone();
    sound.playRotate();
  }

  dragBy(delta) {
    if (!this.dragging) return;
    const a = this.stations[0], b = this.stations[this.stations.length - 1];
    const axis = Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? 'x' : 'z';
    const lo = Math.min(a[axis], b[axis]), hi = Math.max(a[axis], b[axis]);
    const cur = this.dragAnchor[axis] + delta;
    const t = THREE.MathUtils.clamp((cur - lo) / Math.max(hi - lo, 1e-4), 0, 1);
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    this.group.position.copy(p);
    this.notify();
  }

  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    const cur = this.group.position;
    let best = 0, bestD = Infinity;
    this.stations.forEach((s, i) => {
      const d = s.distanceToSquared(cur);
      if (d < bestD) { bestD = d; best = i; }
    });
    this.index = best;
    this.goTo(best, 260);
  }

  goTo(i, duration = 720, done) {
    if (this.moving || i === this.index) { if (done) done(); return; }
    this.moving = true;
    const target = this.stations[i];
    const from = this.group.position.clone();
    const obj = { t: 0 };
    sound.playTotemMove();
    new TWEEN.Tween(obj)
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        this.group.position.lerpVectors(from, target, obj.t);
        this.notify();
      })
      .onComplete(() => {
        this.index = i;
        this.moving = false;
        this.notify();
        if (done) done();
      })
      .start();
  }

  toggle(done) { this.goTo((this.index + 1) % this.stations.length, 720, done); }
  update() {}
}
