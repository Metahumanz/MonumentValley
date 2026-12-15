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
    this._handleStateScale = 1;
    this._handleTargetScale = 1;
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

  setHandleState(state = 'idle') {
    this._handleTargetScale = state === 'drag' ? 1.12 : (state === 'hover' ? 1.07 : 1.0);
  }

  _updateHandleScale() {
    if (!this.handle) return;
    if (this._handleHidden || this._lockTween || !this.handle.visible) {
      this._handleStateScale = 1;
      return;
    }
    const diff = this._handleTargetScale - this._handleStateScale;
    if (Math.abs(diff) < 0.002) {
      this._handleStateScale = this._handleTargetScale;
    } else {
      this._handleStateScale += diff * 0.25;
    }
    this.handle.scale.setScalar(this._handleStateScale);
  }

  // A moving deck and its engaged counterweight are both unavailable to walkers.
  get inTransit() {
    return this.isBusy || this.moving || this.dragging || this.coupledPartners.some(
      ({ partner, isEnabled }) => isEnabled() && (partner.isBusy || partner.moving || partner.dragging)
    );
  }

  /** True if Ida is standing on or stepping onto this mechanism (or a coupled partner) when disallowed. */
  isBlockedByRider(idaTileId, idaIsMoving = false, idaNextTileId = null) {
    if (this.supportsTile?.(idaTileId) || this.supportsTile?.(idaNextTileId)) return true;
    const touches = (m) => !!(
      (idaTileId && m.tiles.some(t => t.id === idaTileId)) ||
      (idaNextTileId && m.tiles.some(t => t.id === idaNextTileId))
    );
    if (touches(this) && (this.noRiderMove || idaIsMoving)) {
      return true;
    }
    for (const cp of this.coupledPartners) {
      if (cp.isEnabled && !cp.isEnabled()) continue;
      if (cp.partner && touches(cp.partner) &&
          (cp.partner.noRiderMove || idaIsMoving)) {
        return true;
      }
    }
    return false;
  }

  /** Tactile denied jiggle when the player tries to move a mechanism Ida is blocking. */
  shakeDenied() {
    sound.playDenied();
    if (this.inTransit || this._shaking || !this.axis) return;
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

  /** Add a walkable girder (or invisible hitbox for Totem tops) as a child of the moving group. */
  addTile(x, y, z, nodeId, pal, opts = {}) {
    const rideable = opts.rideable !== undefined ? opts.rideable : !this.noRiderMove;
    let object;
    if (opts.hitboxOnly) {
      const geom = new THREE.BoxGeometry(opts.w || 0.86, 0.12, opts.d || 0.86);
      geom.translate(0, -0.06, 0);
      object = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ visible: false }));
      object.userData.rideable = rideable;
      object.userData.walkable = true;
    } else {
      object = girder({
        pal,
        thickness: opts.thickness || 0.7,
        w: opts.w || 0.86,
        d: opts.d || 0.86,
        inlay: opts.inlay !== false,
        rideable
      });
    }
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
    // Rebuild walk edges only when the mechanism settles at a detent.
    const arrived = this._movingLastFrame && !this.inTransit;
    this._movingLastFrame = this.inTransit;
    if (!this.inTransit) this.b.graph.refresh();
    if (this.onChange) this.onChange(this);
    if (arrived && !this.inTransit && this.b._live) {
      const graph = this.b.graph;
      for (const tile of this.tiles) {
        const node = graph.nodes.get(tile.id);
        if (!node) continue;
        for (const id of node.neighbors) {
          const nb = graph.nodes.get(id);
          if (nb && !nb.owner && graph.isLinked(tile.id, id)) {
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
      this._baseDialPos = dialPos.clone();

      const root = new THREE.Group();
      faceCamera(root, dialPos);
      spin.add(root);
      this._dialRoot = root;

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
      capRing.position.z = 0.052;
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
    if (this.inTransit || this.locked || this.dragging) return;
    this.dragging = true;
    this.dragAnchor = this.angle;
    this.dragDelta = 0;
    this._lastNotch = Math.round(this.dragAnchor / this.snapAngle);
    this.isBusy = true;
    this.b.graph.refresh();
    sound.playRotate();
  }

  /** `radians` is the total rotation requested since the drag started. */
  dragBy(radians) {
    if (this.locked || !this.dragging) return;
    this.dragDelta = radians;
    const nextAngle = this.dragAnchor + this.dragDelta;
    this.group.rotation[this.axis] = nextAngle;

    const notch = Math.round(nextAngle / this.snapAngle);
    if (notch !== this._lastNotch) {
      this._lastNotch = notch;
      sound.playRotate();
    }
    this.notify();
  }

  endDrag(velocity = 0) {
    if (!this.dragging) return;
    this.dragging = false;
    const current = this.dragAnchor + this.dragDelta;
    const anchorIdx = Math.round(this.dragAnchor / this.snapAngle);
    const velBoost = THREE.MathUtils.clamp(velocity * 0.075, -this.snapAngle * 0.32, this.snapAngle * 0.32);
    const effDelta = this.dragDelta + velBoost;
    let rawIdx;
    if (Math.abs(effDelta) >= this.snapAngle * 0.25 && Math.abs(effDelta) < this.snapAngle * 0.5) {
      rawIdx = anchorIdx + Math.sign(effDelta);
    } else {
      rawIdx = Math.round((this.dragAnchor + effDelta) / this.snapAngle);
    }
    const targetAngle = rawIdx * this.snapAngle;
    const idx = ((rawIdx % this.steps) + this.steps) % this.steps;

    this.stepIndex = idx;
    const dur = THREE.MathUtils.clamp((Math.abs(targetAngle - current) / this.snapAngle) * 220, 110, 230);
    this._tweenTo(targetAngle, dur, () => {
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
      .to({ a: targetAngle }, duration)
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

  update(viewInfo = null) {
    this._updateHandleScale();
    const orbitAngle = viewInfo && viewInfo.orbitAngle !== undefined ? viewInfo.orbitAngle : 0;
    const camDir = (viewInfo && viewInfo.camDir) ? viewInfo.camDir : ISO_DIR;

    if (this.spin && this.axis === 'y') {
      this.spin.rotation.y = -this.group.rotation.y - orbitAngle;
      if (this.dialFace) {
        this.dialFace.rotation.z = this.group.rotation.y;
      }
    } else if (this.spin && this.axis === 'z') {
      this.spin.rotation.z = -this.group.rotation.z;
      const signZ = camDir.z >= 0 ? 1 : -1;
      if (this._dialRoot && this._baseDialPos) {
        const magZ = Math.abs(this._baseDialPos.z);
        this._dialRoot.position.set(
          this._baseDialPos.x,
          this._baseDialPos.y,
          signZ > 0 ? magZ : -(magZ + 0.43)
        );
        this._dialRoot.lookAt(this._dialRoot.position.clone().add(camDir));
      }
      if (this.dialFace) {
        this.dialFace.rotation.z = signZ * this.group.rotation.z;
      }
    } else if (this.spin && this.axis === 'x') {
      this.spin.rotation.x = -this.group.rotation.x;
      const signX = camDir.x >= 0 ? 1 : -1;
      if (this._dialRoot && this._baseDialPos) {
        const magX = Math.abs(this._baseDialPos.x);
        this._dialRoot.position.set(
          signX > 0 ? magX : -(magX + 0.43),
          this._baseDialPos.y,
          this._baseDialPos.z
        );
        this._dialRoot.lookAt(this._dialRoot.position.clone().add(camDir));
      }
      if (this.dialFace) {
        this.dialFace.rotation.z = signX * this.group.rotation.x;
      }
    } else if (this.dialFace) {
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
      const ox = off.x !== undefined ? off.x : 0;
      const oy = off.y !== undefined ? off.y : 0;
      const oz = off.z !== undefined ? off.z : 0.52;
      h.position.set(ox, oy, oz);
      if (off.rotY) h.rotation.y = off.rotY;
      this._handleBaseOffset = { x: ox, y: oy, z: oz, rotY: off.rotY || 0 };
      const radXZ = Math.hypot(ox, oz);
      this._compactHandle = this.axis === 'y' && radXZ > 0.1 && radXZ < 0.8;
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
    if (this.inTransit || this.locked) return;
    this.dragging = true;
    this.isBusy = true;
    this.dragDelta = 0;
    this.dragAnchor = this.group.position[this.axis];
    this._lastStopTick = this.index;
    this.b.graph.refresh();
    sound.playRotate();
  }

  dragBy(delta) {
    if (this.locked || !this.dragging) return;
    const lo = Math.min(...this.positions), hi = Math.max(...this.positions);
    let next = this.dragAnchor + delta;
    if (next < lo) next = lo - ((lo - next) / (1 + (lo - next) * 3.2)) * 0.35;
    else if (next > hi) next = hi + ((next - hi) / (1 + (next - hi) * 3.2)) * 0.35;
    this.group.position[this.axis] = next;

    let nearIdx = 0, nearD = Infinity;
    this.positions.forEach((p, i) => {
      const d = Math.abs(p - next);
      if (d < nearD) { nearD = d; nearIdx = i; }
    });
    if (nearIdx !== this._lastStopTick) {
      this._lastStopTick = nearIdx;
      sound.playRotate();
    }
    this.notify();
  }

  endDrag(velocity = 0) {
    if (!this.dragging) return;
    this.dragging = false;
    const cur = this.group.position[this.axis];
    // A release at a detent must stay there even on closely spaced rails.
    const proj = cur + THREE.MathUtils.clamp(velocity * 0.08, -0.35, 0.35);
    let best = 0, bestD = Infinity;
    this.positions.forEach((p, i) => {
      const d = Math.abs(p - proj);
      if (d < bestD) { bestD = d; best = i; }
    });
    let anchorIdx = 0, anchorD = Infinity;
    this.positions.forEach((p, i) => {
      const d = Math.abs(p - this.dragAnchor);
      if (d < anchorD) { anchorD = d; anchorIdx = i; }
    });
    if (best === anchorIdx) {
      const effDelta = (cur - this.dragAnchor) + THREE.MathUtils.clamp(velocity * 0.08, -0.45, 0.45);
      for (const cand of [anchorIdx - 1, anchorIdx + 1]) {
        if (cand < 0 || cand >= this.positions.length) continue;
        const seg = this.positions[cand] - this.positions[anchorIdx];
        if (Math.abs(seg) > 1e-4 && effDelta * seg > 0 && Math.abs(effDelta) >= Math.abs(seg) * 0.32) {
          best = cand;
          break;
        }
      }
    }
    this.index = best;
    const span = Math.max(Math.abs(this.positions[best] - cur), 0.01);
    const dur = THREE.MathUtils.clamp(span * 150, 110, 230);
    this._moveTo(this.positions[best], dur, TWEEN.Easing.Cubic.Out);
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

  _moveTo(target, duration, easing = TWEEN.Easing.Cubic.InOut) {
    this.moving = true;
    const from = this.group.position[this.axis];
    const obj = { v: from };
    const axis = this.axis;
    sound.playRotate();
    new TWEEN.Tween(obj)
      .to({ v: target }, duration)
      .easing(easing)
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

  update(viewInfo = null) {
    this._updateHandleScale();
    if (this._compactHandle && this.handle && viewInfo && viewInfo.camDir) {
      const base = this._handleBaseOffset;
      const r = Math.hypot(base.x, base.z);
      const gx = this.group.position.x;
      const gy = this.group.position.y;
      const gz = this.group.position.z;
      const baseNx = Math.abs(base.x) >= Math.abs(base.z) ? Math.sign(base.x) : 0;
      const baseNz = baseNx === 0 ? Math.sign(base.z) : 0;
      const faces = [
        { nx: 1, nz: 0, rotY: Math.PI / 2 },
        { nx: 0, nz: 1, rotY: 0 },
        { nx: -1, nz: 0, rotY: -Math.PI / 2 },
        { nx: 0, nz: -1, rotY: Math.PI }
      ];
      let bestFace = null;
      let bestScore = -Infinity;
      for (const f of faces) {
        const tx = gx + f.nx;
        const ty = gy - 0.18;
        const tz = gz + f.nz;
        let blocked = false;
        if (this.b && this.b.solids) {
          for (const s of this.b.solids) {
            if (s.soft || s.isFlatDecal || s.isTrigger) continue;
            if (this.act && s.act && s.act !== this.act) continue;
            if (tx > s.min.x + 0.05 && tx < s.max.x - 0.05 &&
                tz > s.min.z + 0.05 && tz < s.max.z - 0.05 &&
                ty > s.min.y + 0.05 && ty < s.max.y - 0.05) {
              blocked = true;
              break;
            }
          }
        }
        if (blocked) continue;
        const isBase = f.nx === baseNx && f.nz === baseNz;
        const score = f.nx * viewInfo.camDir.x + f.nz * viewInfo.camDir.z + (isBase ? 0.05 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestFace = f;
        }
      }
      if (bestFace) {
        this.handle.position.set(bestFace.nx * r, base.y, bestFace.nz * r);
        this.handle.rotation.y = bestFace.rotY;
        if (this._lockCap) {
          this._lockCap.position.copy(this.handle.position);
          this._lockCap.rotation.y = bestFace.rotY;
        }
      }
    }
  }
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
    if (this.inTransit || this.locked) return;
    this.dragging = true;
    this.isBusy = true;
    this.dragAnchor = this.group.position.clone();
    this._arcPos = this._cumLens[this.index] || 0;
    this._lastStationTick = this.index;
    this.b.graph.refresh();
    sound.playTotemMove();
  }

  _checkStationTick(u) {
    let nearIdx = 0, nearD = Infinity;
    for (let i = 0; i < this._cumLens.length; i++) {
      const d = Math.abs(this._cumLens[i] - u);
      if (d < nearD) { nearD = d; nearIdx = i; }
    }
    if (nearIdx !== this._lastStationTick) {
      this._lastStationTick = nearIdx;
      sound.playRotate();
    }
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
    this._checkStationTick(this._arcPos);
    this.notify();
  }

  dragByScreen(stepDx, stepDy, worldToScreen) {
    if (this.locked || !this.dragging || this.stations.length < 2) return 0;
    let remDx = stepDx;
    let remDy = stepDy;
    let totalMoved = 0;

    for (let iter = 0; iter < 2; iter++) {
      if (Math.hypot(remDx, remDy) < 0.05) break;
      const u = THREE.MathUtils.clamp(this._arcPos, 0, this._totalLen);
      let segIdx = 0;
      for (let i = 0; i < this._segLens.length; i++) {
        if (u <= this._cumLens[i + 1] + 1e-5) { segIdx = i; break; }
      }

      const candidates = [segIdx];
      if (Math.abs(u - this._cumLens[segIdx]) < 0.38 && segIdx > 0) candidates.push(segIdx - 1);
      if (Math.abs(u - this._cumLens[segIdx + 1]) < 0.38 && segIdx + 1 < this._segLens.length) candidates.push(segIdx + 1);

      let bestSeg = -1, bestDelta = 0, bestScore = 0, bestSx = 0, bestSy = 0;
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
        const worldDelta = (remDx * sx + remDy * sy) / slSq;
        if ((worldDelta > 0 && u >= this._cumLens[s + 1] - 1e-4) ||
            (worldDelta < 0 && u <= this._cumLens[s] + 1e-4)) {
          continue;
        }
        const score = Math.abs(remDx * sx + remDy * sy) / Math.sqrt(slSq);
        if (score > bestScore) {
          bestScore = score;
          bestDelta = worldDelta;
          bestSeg = s;
          bestSx = sx;
          bestSy = sy;
        }
      }

      if (bestSeg < 0 || Math.abs(bestDelta) <= 1e-5) break;
      const segStart = this._cumLens[bestSeg];
      const segEnd = this._cumLens[bestSeg + 1];
      const clampedNext = THREE.MathUtils.clamp(u + bestDelta, segStart, segEnd);
      const consumed = clampedNext - u;
      this._arcPos = clampedNext;
      totalMoved += consumed;

      if (Math.abs(consumed) < Math.abs(bestDelta) - 1e-4) {
        remDx -= consumed * bestSx;
        remDy -= consumed * bestSy;
      } else {
        break;
      }
    }

    if (Math.abs(totalMoved) > 1e-5) {
      this.group.position.copy(this._posAtArc(this._arcPos));
      this._checkStationTick(this._arcPos);
      this.notify();
    }
    return totalMoved;
  }

  endDrag(velocity = 0) {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    const projArc = THREE.MathUtils.clamp(
      this._arcPos + THREE.MathUtils.clamp(velocity * 0.08, -0.35, 0.35),
      0,
      this._totalLen
    );
    const projPos = this._posAtArc(projArc);
    let best = 0, bestD = Infinity;
    this.stations.forEach((s, i) => {
      const d = s.distanceToSquared(projPos);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best === this.index) {
      const anchorArc = this._cumLens[this.index] || 0;
      const effArc = (this._arcPos - anchorArc) + THREE.MathUtils.clamp(velocity * 0.08, -0.55, 0.55);
      for (const cand of [this.index - 1, this.index + 1]) {
        if (cand < 0 || cand >= this.stations.length) continue;
        const seg = (this._cumLens[cand] || 0) - anchorArc;
        if (Math.abs(seg) > 1e-4 && effArc * seg > 0 && Math.abs(effArc) >= Math.abs(seg) * 0.32) {
          best = cand;
          break;
        }
      }
    }
    const dist = this.stations[best].distanceTo(this.group.position);
    const dur = THREE.MathUtils.clamp(dist * 150, 120, 260);
    this.goTo(best, dur, null, true, TWEEN.Easing.Cubic.Out);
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

  goTo(i, duration = 640, done, force = false, easing = TWEEN.Easing.Cubic.InOut) {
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
        .easing(easing)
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
      .easing(easing)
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
  update(viewInfo = null) {
    this._updateHandleScale();
    if (this._compactHandle && this.handle && viewInfo && viewInfo.camDir) {
      const base = this._handleBaseOffset;
      const r = Math.hypot(base.x, base.z);
      const gx = this.group.position.x;
      const gy = this.group.position.y;
      const gz = this.group.position.z;
      const baseNx = Math.abs(base.x) >= Math.abs(base.z) ? Math.sign(base.x) : 0;
      const baseNz = baseNx === 0 ? Math.sign(base.z) : 0;
      const faces = [
        { nx: 1, nz: 0, rotY: Math.PI / 2 },
        { nx: 0, nz: 1, rotY: 0 },
        { nx: -1, nz: 0, rotY: -Math.PI / 2 },
        { nx: 0, nz: -1, rotY: Math.PI }
      ];
      let bestFace = null;
      let bestScore = -Infinity;
      for (const f of faces) {
        const tx = gx + f.nx;
        const ty = gy - 0.18;
        const tz = gz + f.nz;
        let blocked = false;
        if (this.b && this.b.solids) {
          for (const s of this.b.solids) {
            if (s.soft || s.isFlatDecal || s.isTrigger) continue;
            if (this.act && s.act && s.act !== this.act) continue;
            if (tx > s.min.x + 0.05 && tx < s.max.x - 0.05 &&
                tz > s.min.z + 0.05 && tz < s.max.z - 0.05 &&
                ty > s.min.y + 0.05 && ty < s.max.y - 0.05) {
              blocked = true;
              break;
            }
          }
        }
        if (blocked) continue;
        const isBase = f.nx === baseNx && f.nz === baseNz;
        const score = f.nx * viewInfo.camDir.x + f.nz * viewInfo.camDir.z + (isBase ? 0.05 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestFace = f;
        }
      }
      if (bestFace) {
        this.handle.position.set(bestFace.nx * r, base.y, bestFace.nz * r);
        this.handle.rotation.y = bestFace.rotY;
        if (this._lockCap) {
          this._lockCap.position.copy(this.handle.position);
          this._lockCap.rotation.y = bestFace.rotY;
        }
      }
    }
  }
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
    this.landing = this.group.position.clone();
    this.setAngle(this.isOpen ? this.openAngle : this.closedAngle);
  }

  // The 0.86 × 0.40 deck rotates around its centre, keeping its swept radius
  // below half a cell. The group's origin still denotes the walking surface.
  setAngle(angle) {
    this.group.rotation[this.axis] = angle;
    this.group.position.set(0, 0.2, 0).applyQuaternion(this.group.quaternion).add(this.landing);
    this.group.position.y -= 0.2;
  }

  addTile(x, y, z, nodeId, pal, opts = {}) {
    const obj = super.addTile(x, y, z, nodeId, pal, { rideable: false, thickness: 0.4, ...opts });
    if (!this.isOpen) this.b.graph.block(nodeId);
    return obj;
  }

  setOpen(open, duration = 680, done = null) {
    const next = !!open;
    if (next === this.isOpen && !this.isBusy) {
      if (done) done();
      return;
    }
    this._hingeTween?.stop();
    this.isOpen = next;
    this.isBusy = true;
    const from = this.group.rotation[this.axis];
    const target = next ? this.openAngle : this.closedAngle;
    const obj = { a: from };

    if (!next) {
      for (const t of this.tiles) this.b.graph.block(t.id);
    }
    sound.playRotate();

    this._hingeTween = new TWEEN.Tween(obj)
      .to({ a: target }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        this.setAngle(obj.a);
        this.updateNodes();
      })
      .onComplete(() => {
        this.setAngle(target);
        this._hingeTween = null;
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
