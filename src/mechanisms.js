import { reducedMotion } from './systems/Motion.js';
// Interactive mechanisms: the player grabs and manipulates these directly.
//   Rotator  – a pivot arm / turntable / gimbal wheel rotated in discrete steps
//   Elevator – a platform or sluice gate slid along an axis
//   Ferry    – a sliding pillar / Totem / barge that carries Ida across a channel
// Every mechanism keeps its walk-graph nodes in sync with its world transform.

import { sound } from './audio.js';
import { girder, dial, sliderHandle } from './core/props.js';

const ISO_DIR = new THREE.Vector3(1, 1, 1).normalize();

export function faceCamera(object, position) {
  object.position.copy(position);
  object.lookAt(position.clone().add(ISO_DIR));
}

/* ------------------------------------------------------------------ base */

class MechanismBase {
  constructor({ builder, id, position, act = 0, noRiderMove = false }) {
    this.b = builder;
    this.id = id;
    this.act = act || 0;
    this.noRiderMove = !!noRiderMove;
    this.coupledPartners = []; // { partner, isEnabled }
    this._shaking = false;
    this.group = new THREE.Group();
    this.group.name = id;
    this.group.position.copy(position);
    this.tiles = [];          // { id, object, local, gimbal }
    this.isBusy = false;
    this._locked = false;
    this._riderBlocked = false;
    this._handleHidden = false;
    this._capShown = false;
    this._lockTween = null;
    this._capTween = null;
    this._lockCap = null;
    this.handle = null;
    this.onChange = null;
  }

  get locked() { return this._locked; }
  set locked(v) {
    this.setLocked(v, { animate: !!(this.b && this.b._live) });
  }

  /**
   * Seal or unseal this mechanism with clear diegetic handle retract/deploy motion.
   */
  setLocked(locked, { animate = false, silent = false } = {}) {
    const next = !!locked;
    const wasLocked = this._locked;
    this._locked = next;
    this._applyHandleVisibility({
      animate,
      cueUnlock: !silent && wasLocked && !next
    });
  }

  /**
   * Retract the circular handle/base when Ida stands on a non-rideable mechanism.
   */
  setRiderBlocked(blocked, { animate = true } = {}) {
    const next = !!blocked;
    if (next === this._riderBlocked) return;
    this._riderBlocked = next;
    this._applyHandleVisibility({ animate, cueUnlock: false });
  }

  _applyHandleVisibility({ animate = false, cueUnlock = false } = {}) {
    const shouldHide = this._locked || this._riderBlocked;
    const showLockCap = this._locked;
    const handleChanged = shouldHide !== this._handleHidden;
    const capChanged = showLockCap !== this._capShown;
    this._handleHidden = shouldHide;
    this._capShown = showLockCap;

    if (!this.handle) return;
    if (animate && !handleChanged && !capChanged) return;

    if (!animate) {
      if (this._lockTween) {
        this._lockTween.stop();
        this._lockTween = null;
      }
      if (this._capTween) {
        this._capTween.stop();
        this._capTween = null;
      }
      this.handle.visible = !shouldHide;
      this.handle.scale.setScalar(shouldHide ? 0.001 : 1);
      if (this._lockCap) {
        this._lockCap.visible = showLockCap;
        this._lockCap.scale.setScalar(showLockCap ? 1 : 0.001);
      }
      return;
    }

    if (this._lockCap && capChanged) {
      if (this._capTween) {
        this._capTween.stop();
        this._capTween = null;
      }
      const cap = this._lockCap;
      if (showLockCap) {
        cap.visible = true;
        const capObj = { s: cap.scale.x };
        this._capTween = new TWEEN.Tween(capObj)
          .to({ s: 1 }, 280)
          .easing(TWEEN.Easing.Cubic.Out)
          .onUpdate(() => { cap.scale.setScalar(Math.max(0.001, capObj.s)); })
          .onComplete(() => { this._capTween = null; })
          .start();
      } else if (cap.visible) {
        const capObj = { s: cap.scale.x };
        this._capTween = new TWEEN.Tween(capObj)
          .to({ s: 0.001 }, 200)
          .easing(TWEEN.Easing.Quadratic.In)
          .onUpdate(() => { cap.scale.setScalar(Math.max(0.001, capObj.s)); })
          .onComplete(() => {
            cap.visible = false;
            this._capTween = null;
          })
          .start();
      }
    }

    if (handleChanged) {
      if (this._lockTween) {
        this._lockTween.stop();
        this._lockTween = null;
      }
      const h = this.handle;
      if (!shouldHide) {
        h.visible = true;
        const startScale = Math.max(0.001, h.scale.x || 0.001);
        const hObj = { s: startScale };
        this._lockTween = new TWEEN.Tween(hObj)
          .to({ s: 1 }, 360)
          .easing(TWEEN.Easing.Back.Out)
          .onUpdate(() => { h.scale.setScalar(Math.max(0.001, hObj.s)); })
          .onComplete(() => {
            h.scale.setScalar(1);
            this._lockTween = null;
          })
          .start();
        if (cueUnlock && this.b && this.b.onUnlockCue) {
          this.group.updateMatrixWorld(true);
          const wp = new THREE.Vector3();
          h.getWorldPosition(wp);
          this.b.onUnlockCue(wp);
        }
      } else {
        const hObj = { s: Math.max(0.001, h.scale.x || 1) };
        this._lockTween = new TWEEN.Tween(hObj)
          .to({ s: 0.001 }, 210)
          .easing(TWEEN.Easing.Quadratic.In)
          .onUpdate(() => { h.scale.setScalar(Math.max(0.001, hObj.s)); })
          .onComplete(() => {
            h.visible = false;
            h.scale.setScalar(0.001);
            this._lockTween = null;
          })
          .start();
      }
    }
  }

  // A moving deck and its engaged counterweight are both unavailable to walkers.
  get inTransit() {
    return this.isBusy || this.moving || this.dragging || this.coupledPartners.some(
      ({ partner, isEnabled }) => isEnabled() && (partner.isBusy || partner.moving || partner.dragging)
    );
  }

  /** True if Ida is standing on this mechanism (or a coupled partner) when disallowed. */
  isBlockedByRider(idaTileId, idaIsMoving = false) {
    if (!idaTileId) return false;
    if (this.tiles.some(t => t.id === idaTileId) && (this.noRiderMove || idaIsMoving)) {
      return true;
    }
    for (const cp of this.coupledPartners) {
      if (cp.isEnabled && !cp.isEnabled()) continue;
      if (cp.partner && cp.partner.tiles.some(t => t.id === idaTileId) &&
          (cp.partner.noRiderMove || idaIsMoving)) {
        return true;
      }
    }
    return false;
  }

  /** Tactile denied jiggle when the player tries to move a mechanism Ida is blocking. */
  shakeDenied() {
    sound.playDenied();
    if (reducedMotion() || this.inTransit || this._shaking || !this.axis) return;
    this._shaking = true;
    const axis = this.axis;
    if (this.dragMode === 'rotate') {
      const base = this.group.rotation[axis];
      const delta = 0.055;
      const obj = { a: base };
      new TWEEN.Tween(obj)
        .to({ a: base + delta }, 55)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onUpdate(() => { this.group.rotation[axis] = obj.a; })
        .onComplete(() => {
          new TWEEN.Tween(obj)
            .to({ a: base - delta * 0.7 }, 75)
            .easing(TWEEN.Easing.Quadratic.InOut)
            .onUpdate(() => { this.group.rotation[axis] = obj.a; })
            .onComplete(() => {
              new TWEEN.Tween(obj)
                .to({ a: base }, 65)
                .easing(TWEEN.Easing.Quadratic.Out)
                .onUpdate(() => { this.group.rotation[axis] = obj.a; })
                .onComplete(() => {
                  this.group.rotation[axis] = base;
                  this._shaking = false;
                })
                .start();
            })
            .start();
        })
        .start();
    } else {
      const base = this.group.position[axis];
      const delta = 0.06;
      const obj = { v: base };
      new TWEEN.Tween(obj)
        .to({ v: base + delta }, 55)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onUpdate(() => { this.group.position[axis] = obj.v; })
        .onComplete(() => {
          new TWEEN.Tween(obj)
            .to({ v: base - delta * 0.7 }, 75)
            .easing(TWEEN.Easing.Quadratic.InOut)
            .onUpdate(() => { this.group.position[axis] = obj.v; })
            .onComplete(() => {
              new TWEEN.Tween(obj)
                .to({ v: base }, 65)
                .easing(TWEEN.Easing.Quadratic.Out)
                .onUpdate(() => { this.group.position[axis] = obj.v; })
                .onComplete(() => {
                  this.group.position[axis] = base;
                  this._shaking = false;
                })
                .start();
            })
            .start();
        })
        .start();
    }
  }

  attach(parent) {
    if (!this.act && parent && parent.userData && parent.userData.act) {
      this.act = parent.userData.act;
    }
    const targetParent = parent || (this.act && this.b.acts && this.b.acts.has(this.act) ? this.b.acts.get(this.act).group : this.b.group);
    targetParent.add(this.group);
    this.b.mechanisms.push(this);
    if (this.act && this.b.acts && this.b.acts.has(this.act)) {
      this.b.acts.get(this.act).mechanisms.push(this);
    }
    if (this.act) {
      for (const t of this.tiles) {
        const node = this.b.graph.nodes.get(t.id);
        if (node) node.act = this.act;
      }
      for (const p of this.b.pickers) {
        if (p.mechanism === this) p.act = this.act;
      }
    }
    this.updateNodes();
    return this;
  }

  /** Add a walkable girder as a child of the moving group. */
  addTile(x, y, z, nodeId, pal, opts = {}) {
    const rideable = opts.rideable !== undefined ? opts.rideable : !this.noRiderMove;
    const object = girder({
      pal,
      thickness: opts.thickness || 0.7,
      w: opts.w || 0.86,
      d: opts.d || 0.86,
      inlay: opts.inlay !== false,
      rideable
    });
    object.position.set(x, y, z);
    object.userData.isTile = true;
    object.userData.tileId = nodeId;
    this.group.add(object);
    this.tiles.push({
      id: nodeId,
      object,
      local: new THREE.Vector3(x, y, z),
      gimbal: !!opts.gimbal
    });
    this.b.graph.addNode(nodeId, new THREE.Vector3(x, y, z).add(this.group.position), { act: this.act }).owner = this;
    // 'both' = tap to walk onto it, drag to work the mechanism
    this.b.pickers.push({ object, kind: 'both', ref: object, mechanism: this, act: this.act });
    return object;
  }

  updateNodes() {
    for (const t of this.tiles) {
      if (t.gimbal && this.axis) {
        t.object.rotation[this.axis] = -this.group.rotation[this.axis];
      }
    }
    this.group.updateWorldMatrix(true, false);
    for (const t of this.tiles) {
      const world = t.local.clone().applyMatrix4(this.group.matrixWorld);
      this.b.graph.moveNode(t.id, world, false);
    }
  }

  notify() {
    this.updateNodes();
    // Rider transforms are continuous. Rebuild links only at a detent.
    const arrived = this._movingLastFrame && !this.inTransit;
    this._movingLastFrame = this.inTransit;
    if (!this.inTransit) this.b.graph.refresh();
    if (this.onChange) this.onChange(this);
    if (arrived && !this.inTransit && this.b._live) {
      // Pulse the fixed end of a newly docked crossing, never the rotating hub.
      const graph = this.b.graph;
      for (const tile of this.tiles) {
        for (const id of graph.nodes.get(tile.id).neighbors) {
          if (!graph.nodes.get(id).owner && graph.isLinked(tile.id, id)) {
            this.b.onDock?.(graph.pos(id));
            return;
          }
        }
      }
    }
  }

  beginDrag() {
    if (this.inTransit) return;
    if (this.locked) return;
    this.dragging = true;
    this.isBusy = true;
  }
  dragBy() {}
  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.notify();
  }
  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.notify();
  }

  destroy() {}
}

/* --------------------------------------------------------------- rotator */

export class Rotator extends MechanismBase {
  /**
   * @param {object} opts
   *   axis        'y' | 'z' | 'x'   (default 'y')
   *   steps       number of snap positions (default 4 → 90°)
   *   initialStep starting snap index
   *   dial        false to hide the capstan wheel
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
    this._lastNotch = this.stepIndex;

    if (opts.dial !== false) {
      const radius = opts.dialRadius || 0.38;
      const spin = new THREE.Group();
      this.spin = spin;
      this.group.add(spin);

      const dialPos = opts.dialPos
        ? opts.dialPos.clone()
        : new THREE.Vector3(
            opts.dialOffset !== undefined ? opts.dialOffset : 0.45,
            opts.dialY !== undefined ? opts.dialY : -0.45,
            opts.dialZ !== undefined ? opts.dialZ : 0.45
          );

      const root = new THREE.Group();
      faceCamera(root, dialPos);
      spin.add(root);

      const face = new THREE.Group();
      root.add(face);
      this.dialFace = face;

      const d = dial({
        radius,
        dialColor: opts.dialColor !== undefined ? opts.dialColor : 0x8d5b42,
        trimColor: opts.trimColor !== undefined ? opts.trimColor : 0xffd54f,
        spokes: opts.spokes || 4,
        rideable: !this.noRiderMove
      });
      face.add(d);
      this.handle = d;

      // Dormant lock cap shown when mechanism is sealed
      const lockCap = new THREE.Group();
      const capDrum = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.42, radius * 0.46, 0.09, 8),
        new THREE.MeshBasicMaterial({ color: 0x3b4454 })
      );
      capDrum.rotation.x = Math.PI / 2;
      lockCap.add(capDrum);
      const capRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.24, radius * 0.34, 8),
        new THREE.MeshBasicMaterial({ color: 0x6f7f94, side: THREE.DoubleSide })
      );
      capRing.position.z = 0.05;
      lockCap.add(capRing);
      lockCap.visible = false;
      lockCap.scale.setScalar(0.001);
      face.add(lockCap);
      this._lockCap = lockCap;

      this.b.pickers.push({ object: d, kind: 'handle', ref: d, mechanism: this, act: this.act });
    }
  }

  get snapAngle() { return (Math.PI * 2) / this.steps; }

  beginDrag() {
    if (this.inTransit) return;
    if (this.locked || this.dragging) return;
    this.dragging = true;
    this.dragAnchor = this.angle;
    this.dragDelta = 0;
    this._lastNotch = Math.round(this.dragAnchor / this.snapAngle);
    this.isBusy = true;
    sound.playRotate();
  }

  /** `radians` is the total rotation requested since the drag started. */
  dragBy(radians) {
    if (this.locked || !this.dragging) return;
    this.dragDelta = radians;
    const nextAngle = this.dragAnchor + this.dragDelta;
    this.group.rotation[this.axis] = nextAngle;

    const notch = Math.round(nextAngle / (this.snapAngle * 0.5));
    if (notch !== this._lastNotch) {
      this._lastNotch = notch;
      sound.playRotate();
    }
    this.notify();
  }

  endDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    const current = this.dragAnchor + this.dragDelta;
    const rawIdx = Math.round(current / this.snapAngle);
    const targetAngle = rawIdx * this.snapAngle;
    const idx = ((rawIdx % this.steps) + this.steps) % this.steps;

    this.stepIndex = idx;
    this._tweenTo(targetAngle, 220, () => {
      this.dragDelta = 0;
    });
  }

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
    if (this.locked || this.isBusy || this.dragging) return;
    this.isBusy = true;
    this.stepIndex = ((this.stepIndex + direction) % this.steps + this.steps) % this.steps;
    const current = this.group.rotation[this.axis];
    const target = this.stepIndex * this.snapAngle;
    let delta = (target - current) % (Math.PI * 2);
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    if (Math.abs(delta) < 1e-4) delta = direction * this.snapAngle;
    this._tweenTo(current + delta, 340);
  }

  _tweenTo(targetAngle, duration, done) {
    const from = this.group.rotation[this.axis];
    const obj = { a: from };
    sound.playRotate();
    new TWEEN.Tween(obj)
      .to({ a: targetAngle }, reducedMotion() ? 70 : duration)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        this.group.rotation[this.axis] = obj.a;
        this.notify();
      })
      .onComplete(() => {
        // Normalize angle to [0, 2π)
        const norm = ((targetAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        this.angle = norm;
        this.group.rotation[this.axis] = norm;
        this.isBusy = false;
        sound.playRotateSnap();
        this.notify();
        if (done) done();
      })
      .start();
  }

  update() {
    if (this.spin && this.axis === 'y') {
      this.spin.rotation.y = -this.group.rotation.y;
    }
    if (this.dialFace) {
      this.dialFace.rotation.z = this.group.rotation[this.axis];
    }
  }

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
      const h = sliderHandle({
        pal: this.b.get(opts.handlePalette || 'gold') || this.b.get('brass'),
        color: opts.handleColor || 0xffd54f,
        rideable: !this.noRiderMove
      });
      const off = opts.handleOffset || {};
      h.position.set(
        off.x !== undefined ? off.x : 0,
        off.y !== undefined ? off.y : 0,
        off.z !== undefined ? off.z : 0.52
      );
      if (off.rotY) h.rotation.y = off.rotY;
      this.group.add(h);
      this.handle = h;

      // Dormant lock seal bezel shown when lift is locked
      const lockCap = new THREE.Group();
      const sealPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.20, 0.10),
        new THREE.MeshBasicMaterial({ color: 0x3b4454 })
      );
      sealPlate.position.y = -0.18;
      lockCap.add(sealPlate);
      const sealSlot = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.05, 0.12),
        new THREE.MeshBasicMaterial({ color: 0x6f7f94 })
      );
      sealSlot.position.y = -0.18;
      lockCap.add(sealSlot);
      lockCap.position.copy(h.position);
      if (off.rotY) lockCap.rotation.y = off.rotY;
      lockCap.visible = false;
      lockCap.scale.setScalar(0.001);
      this.group.add(lockCap);
      this._lockCap = lockCap;

      this.b.pickers.push({ object: h, kind: 'handle', ref: h, mechanism: this, act: this.act });
    }
  }

  get worldAxis() {
    if (this.axis === 'x') return new THREE.Vector3(1, 0, 0);
    if (this.axis === 'z') return new THREE.Vector3(0, 0, 1);
    return new THREE.Vector3(0, 1, 0);
  }

  beginDrag() {
    if (this.inTransit) return;
    if (this.locked) return;
    this.dragging = true;
    this.isBusy = true;
    this.dragDelta = 0;
    this.dragAnchor = this.group.position[this.axis];
    sound.playRotate();
  }

  dragBy(delta) {
    if (this.locked || !this.dragging) return;
    const lo = Math.min(...this.positions), hi = Math.max(...this.positions);
    const over = (hi - lo) * 0.12;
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
    this._moveTo(this.positions[best], 200);
  }

  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.group.position[this.axis] = this.dragAnchor;
    this.notify();
  }

  step(direction = 1) {
    if (this.locked || this.moving || this.dragging) return;
    let nextIdx = this.index + direction;
    if (nextIdx >= this.positions.length) nextIdx = 0;
    else if (nextIdx < 0) nextIdx = this.positions.length - 1;
    this.index = nextIdx;
    this._moveTo(this.positions[this.index], 380);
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
      .onUpdate(() => {
        this.group.position[axis] = obj.v;
        this.notify();
      })
      .onComplete(() => {
        this.value = target;
        this.group.position[axis] = target;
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

/** A pillar / Totem / barge that slides between stations along a linear or L-shaped track. */
export class Ferry extends MechanismBase {
  constructor(opts) {
    super(opts);
    this.dragMode = 'translate';
    this.stations = opts.stations || [new THREE.Vector3()];
    this.index = opts.initialIndex || 0;
    this.moving = false;
    this.group.position.copy(this.stations[this.index]);

    // Precompute polyline arc lengths for piecewise (L-shaped) tracks
    this._segLens = [];
    this._cumLens = [0];
    this._totalLen = 0;
    this.piecewise = false;
    for (let i = 0; i < this.stations.length - 1; i++) {
      const l = this.stations[i].distanceTo(this.stations[i + 1]);
      this._segLens.push(l);
      this._totalLen += l;
      this._cumLens.push(this._totalLen);
    }
    this._arcPos = this._cumLens[this.index] || 0;

    if (this.stations.length >= 3) {
      const a = this.stations[0], b = this.stations[this.stations.length - 1];
      const ab = b.clone().sub(a);
      const abLen = Math.max(ab.length(), 1e-4);
      const dir = ab.divideScalar(abLen);
      for (let i = 1; i < this.stations.length - 1; i++) {
        const ap = this.stations[i].clone().sub(a);
        const perp = ap.clone().addScaledVector(dir, -ap.dot(dir)).length();
        if (perp > 0.05) {
          this.piecewise = true;
          break;
        }
      }
    }
  }

  _posAtArc(u) {
    const clamped = THREE.MathUtils.clamp(u, 0, this._totalLen);
    for (let i = 0; i < this._segLens.length; i++) {
      const start = this._cumLens[i];
      const end = this._cumLens[i + 1];
      if (clamped <= end + 1e-6 || i === this._segLens.length - 1) {
        const len = Math.max(this._segLens[i], 1e-5);
        const t = THREE.MathUtils.clamp((clamped - start) / len, 0, 1);
        return new THREE.Vector3().lerpVectors(this.stations[i], this.stations[i + 1], t);
      }
    }
    return this.stations[0].clone();
  }

  get worldAxis() {
    if (this.stations.length < 2) return new THREE.Vector3(1, 0, 0);
    return this.stations[this.stations.length - 1].clone().sub(this.stations[0]).normalize();
  }

  beginDrag() {
    if (this.inTransit) return;
    if (this.locked) return;
    this.dragging = true;
    this.isBusy = true;
    this.dragAnchor = this.group.position.clone();
    this._arcPos = this._cumLens[this.index] || 0;
    sound.playTotemMove();
  }

  dragBy(delta) {
    if (this.locked || !this.dragging || this.stations.length < 2) return;
    const a = this.stations[0], b = this.stations[this.stations.length - 1];
    const spanVec = b.clone().sub(a);
    const totalLen = Math.max(spanVec.length(), 1e-4);
    const dir = spanVec.clone().divideScalar(totalLen);
    const anchorProj = this.dragAnchor.clone().sub(a).dot(dir);
    const t = THREE.MathUtils.clamp((anchorProj + delta) / totalLen, 0, 1);

    this._arcPos = t * this._totalLen;
    this.group.position.copy(this._posAtArc(this._arcPos));
    this.notify();
  }

  dragByScreen(stepDx, stepDy, worldToScreen) {
    if (this.locked || !this.dragging || this.stations.length < 2) return;
    const u = THREE.MathUtils.clamp(this._arcPos, 0, this._totalLen);
    let segIdx = 0;
    for (let i = 0; i < this._segLens.length; i++) {
      if (u <= this._cumLens[i + 1] + 1e-5) { segIdx = i; break; }
    }

    const candidates = [segIdx];
    if (Math.abs(u - this._cumLens[segIdx]) < 0.15 && segIdx > 0) candidates.push(segIdx - 1);
    if (Math.abs(u - this._cumLens[segIdx + 1]) < 0.15 && segIdx + 1 < this._segLens.length) candidates.push(segIdx + 1);

    let bestDelta = 0, bestScore = 0;
    const curWorld = this._posAtArc(u);
    const p0 = worldToScreen(curWorld);
    for (const s of candidates) {
      const dir = this.stations[s + 1].clone().sub(this.stations[s]);
      const len = dir.length();
      if (len < 1e-4) continue;
      dir.divideScalar(len);
      const p1 = worldToScreen(curWorld.clone().add(dir));
      const sx = p1.x - p0.x, sy = p1.y - p0.y;
      const slSq = sx * sx + sy * sy;
      if (slSq < 1) continue;
      const worldDelta = (stepDx * sx + stepDy * sy) / slSq;
      const nextU = u + worldDelta;
      if ((worldDelta > 0 && u >= this._cumLens[s + 1] - 1e-4) ||
          (worldDelta < 0 && u <= this._cumLens[s] + 1e-4)) {
        continue;
      }
      const score = Math.abs(stepDx * sx + stepDy * sy) / Math.sqrt(slSq);
      if (score > bestScore && nextU >= -0.05 && nextU <= this._totalLen + 0.05) {
        bestScore = score;
        bestDelta = worldDelta;
      }
    }

    if (Math.abs(bestDelta) > 1e-5) {
      this._arcPos = THREE.MathUtils.clamp(u + bestDelta, 0, this._totalLen);
      this.group.position.copy(this._posAtArc(this._arcPos));
      this.notify();
    }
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
    this.goTo(best, 240, null, true);
  }

  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.group.position.copy(this.dragAnchor);
    this._arcPos = this._cumLens[this.index] || 0;
    this.notify();
  }

  step(direction = 1) {
    if (this.locked || this.moving || this.dragging) return;
    const next = ((this.index + direction) % this.stations.length + this.stations.length) % this.stations.length;
    this.goTo(next, 560);
  }

  goTo(i, duration = 640, done, force = false) {
    if (this.moving || (!force && i === this.index)) {
      if (done) done();
      return;
    }
    this.moving = true;
    this.isBusy = true;
    const target = this.stations[i];
    sound.playTotemMove();

    if (this.piecewise) {
      const obj = { u: this._arcPos };
      const targetArc = this._cumLens[i];
      new TWEEN.Tween(obj)
        .to({ u: targetArc }, duration)
        .easing(TWEEN.Easing.Cubic.InOut)
        .onUpdate(() => {
          this._arcPos = obj.u;
          this.group.position.copy(this._posAtArc(obj.u));
          this.notify();
        })
        .onComplete(() => {
          this.index = i;
          this._arcPos = targetArc;
          this.group.position.copy(target);
          this.moving = false;
          this.isBusy = false;
          sound.playRotateSnap();
          this.notify();
          if (done) done();
        })
        .start();
      return;
    }

    const from = this.group.position.clone();
    const obj = { t: 0 };
    new TWEEN.Tween(obj)
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        this.group.position.lerpVectors(from, target, obj.t);
        this._arcPos = THREE.MathUtils.lerp(this._cumLens[this.index] || 0, this._cumLens[i] || 0, obj.t);
        this.notify();
      })
      .onComplete(() => {
        this.index = i;
        this._arcPos = this._cumLens[i] || 0;
        this.group.position.copy(target);
        this.moving = false;
        this.isBusy = false;
        sound.playRotateSnap();
        this.notify();
        if (done) done();
      })
      .start();
  }

  toggle(done) { this.goTo((this.index + 1) % this.stations.length, 640, done); }
  update() {}
}

/* ---------------------------------------------------------- hinged bridge */

/**
 * Hinged drawbridge that folds cleanly 90° upright when closed (blocking its
 * walkable nodes so autoLink never creates shortcuts) and unfolds flat when open.
 */
export class HingedBridge extends MechanismBase {
  constructor(opts) {
    super(opts);
    this.dragMode = 'rotate';
    this.axis = opts.axis || 'x';
    this.openAngle = opts.openAngle !== undefined ? opts.openAngle : 0;
    this.closedAngle = opts.closedAngle !== undefined ? opts.closedAngle : Math.PI / 2;
    this.isOpen = !!opts.initialOpen;
    this.locked = !opts.handle;
    this.group.rotation[this.axis] = this.isOpen ? this.openAngle : this.closedAngle;
  }

  addTile(x, y, z, nodeId, pal, opts = {}) {
    const obj = super.addTile(x, y, z, nodeId, pal, { rideable: false, ...opts });
    if (!this.isOpen) this.b.graph.block(nodeId);
    return obj;
  }

  setOpen(open, duration = 680, done = null) {
    const next = !!open;
    if (next === this.isOpen && !this.isBusy) {
      if (done) done();
      return;
    }
    this.isOpen = next;
    this.isBusy = true;
    const from = this.group.rotation[this.axis];
    const target = next ? this.openAngle : this.closedAngle;
    const obj = { a: from };

    if (!next) {
      for (const t of this.tiles) this.b.graph.block(t.id);
    }
    sound.playRotate();

    new TWEEN.Tween(obj)
      .to({ a: target }, duration)
      .easing(next && !reducedMotion() ? TWEEN.Easing.Back.Out : TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        this.group.rotation[this.axis] = obj.a;
        this.updateNodes();
      })
      .onComplete(() => {
        this.group.rotation[this.axis] = target;
        this.isBusy = false;
        if (next) {
          for (const t of this.tiles) this.b.graph.unblock(t.id);
        }
        sound.playRotateSnap();
        this.notify();
        if (done) done();
      })
      .start();
  }

  step() {
    if (this.locked || this.isBusy) return;
    this.setOpen(!this.isOpen);
  }

  update() {}
}

/* ------------------------------------------------------- coupling helpers */

/**
 * Gear-couple two Rotators with optional clutch predicate `isEnabled()`.
 * Existing `onChange` callbacks on either rotator are preserved.
 */
export function coupleRotators(rotA, rotB, { ratio = -1, isEnabled = () => true } = {}) {
  let syncing = false;
  let lastA = rotA.group.rotation[rotA.axis];
  let lastB = rotB.group.rotation[rotB.axis];
  const prevA = rotA.onChange;
  const prevB = rotB.onChange;
  rotA.coupledPartners.push({ partner: rotB, isEnabled });
  rotB.coupledPartners.push({ partner: rotA, isEnabled });

  const syncFrom = (src, dst, r, getLast, setLast, setOtherLast) => {
    const cur = src.group.rotation[src.axis];
    const delta = cur - getLast();
    setLast(cur);
    if (syncing || Math.abs(delta) < 1e-6) return;
    if (!isEnabled()) {
      setOtherLast(dst.group.rotation[dst.axis]);
      return;
    }
    syncing = true;
    const nextAngle = dst.group.rotation[dst.axis] + delta * r;
    dst.group.rotation[dst.axis] = nextAngle;
    const norm = ((nextAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    dst.angle = norm;
    const rawIdx = Math.round(norm / dst.snapAngle);
    dst.stepIndex = ((rawIdx % dst.steps) + dst.steps) % dst.steps;
    setOtherLast(nextAngle);
    dst.updateNodes();
    if (!src.inTransit) dst.b.graph.refresh();
    syncing = false;
  };

  rotA.onChange = (self) => {
    syncFrom(rotA, rotB, ratio, () => lastA, v => { lastA = v; }, v => { lastB = v; });
    if (prevA) prevA(self);
  };
  rotB.onChange = (self) => {
    syncFrom(rotB, rotA, 1 / ratio, () => lastB, v => { lastB = v; }, v => { lastA = v; });
    if (prevB) prevB(self);
  };
}

/**
 * Counterweight-couple two Elevators with optional clutch predicate `isEnabled()`.
 * Existing `onChange` callbacks on either elevator are preserved.
 */
export function coupleElevators(elA, elB, { inverse = true, isEnabled = () => true } = {}) {
  let syncing = false;
  const prevA = elA.onChange;
  const prevB = elB.onChange;
  elA.coupledPartners.push({ partner: elB, isEnabled });
  elB.coupledPartners.push({ partner: elA, isEnabled });

  const spanOf = (el) => {
    const lo = Math.min(...el.positions);
    const hi = Math.max(...el.positions);
    return { lo, hi, span: Math.max(hi - lo, 1e-5) };
  };

  const syncFrom = (src, dst) => {
    if (syncing || !isEnabled()) return;
    syncing = true;
    const sa = spanOf(src);
    const sb = spanOf(dst);
    const t = THREE.MathUtils.clamp((src.group.position[src.axis] - sa.lo) / sa.span, 0, 1);
    const mapped = inverse ? (1 - t) : t;
    const targetVal = sb.lo + mapped * sb.span;
    dst.group.position[dst.axis] = targetVal;
    let best = 0, bestD = Infinity;
    dst.positions.forEach((p, idx) => {
      const d = Math.abs(p - targetVal);
      if (d < bestD) { bestD = d; best = idx; }
    });
    dst.index = best;
    dst.value = dst.positions[best];
    dst.updateNodes();
    if (!src.inTransit) dst.b.graph.refresh();
    syncing = false;
  };

  elA.onChange = (self) => {
    syncFrom(elA, elB);
    if (prevA) prevA(self);
  };
  elB.onChange = (self) => {
    syncFrom(elB, elA);
    if (prevB) prevB(self);
  };
}
