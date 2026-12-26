// Interactive mechanisms: the player grabs and manipulates these directly.
//   Rotator  – a pivot arm / turntable / gimbal wheel rotated in discrete steps
//   Elevator – a platform or sluice gate slid along an axis
//   Ferry    – a sliding pillar / Totem / barge that carries Ida across a channel
// Every mechanism keeps its walk-graph nodes in sync with its world transform.

import { nearestStop, railPosition, turnDrag, rebound } from './systems/Detents.js';
import { sound } from './audio.js';
import { girder, dial, sliderHandle, dotRailGrip } from './core/props.js';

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

  // A rear view hides the fitting only. The exposed moving stone can
  // still be dragged and a second crank can have its own mounting face.
  updateHandleView(view) {
    if (!this.handle || !this.handleViews) return;
    const hidden = !this.handleViews.includes(view);
    this.handle.userData.pickDisabled = hidden;
    if (hidden || this._viewHidden) {
      this.handle.visible = !hidden && !this._handleHidden;
      if (this._lockCap) this._lockCap.visible = !hidden && this._capShown;
    }
    this._viewHidden = hidden;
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
    this.handle?.userData?.setState?.(state);
  }

  _placeGrip(dir) {
    if (!dir || !this._compactHandle || this.dragging) return;
    const pos = this.group.position;
    if (this._gripDir?.equals(dir) && this._gripPos.equals(pos)) return;
    this._gripDir = dir.clone();
    this._gripPos = pos.clone();
    const base = this._handleBaseOffset;
    const r = Math.hypot(base.x, base.z);
    const front = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const right = new THREE.Vector3(front.z, 0, -front.x);
    const ray = new THREE.Ray(new THREE.Vector3(), dir);
    const blocked = solid => !solid.soft && !solid.isFlatDecal && !solid.isTrigger &&
      (!this.act || !solid.act || solid.act === this.act) && ray.intersectsBox(solid);
    // Prefer a clear side face. In a shaft, mount the grip above the parapet.
    const faces = [new THREE.Vector3(Math.sign(dir.x), 0, 0), new THREE.Vector3(0, 0, Math.sign(dir.z))];
    const score = n => n.dot(dir) + .05 * (n.x * base.x + n.z * base.z);
    faces.sort((a, b) => score(b) - score(a));
    for (const face of [...faces, front.clone().add(right).normalize(), front.clone().sub(right).normalize(), front]) {
      const raised = !faces.includes(face);
      const offset = face.clone().multiplyScalar(raised ? .61 : r);
      offset.y = raised ? .41 : base.y;
      const normal = raised ? front : face;
      this.handle.position.copy(offset);
      this.handle.rotation.y = Math.atan2(normal.x, normal.z);
      const clear = [0, -.13, .13].every(side => {
        ray.origin.copy(pos).add(offset).addScaledVector(normal, .11).addScaledVector(right, side);
        ray.origin.y -= .18;
        return !this.b.solids.some(blocked);
      });
      if (clear) break;
    }
    this._mountGrip();
    if (this._lockCap) {
      this._lockCap.position.copy(this.handle.position);
      this._lockCap.rotation.y = this.handle.rotation.y;
    }
  }

  _mountGrip() {
    const y = this.handle.position.y;
    if (y > .31 && !this._bracket) {
      this._bracket = new THREE.Mesh(new THREE.BoxGeometry(.16, 1, .12),
        new THREE.MeshBasicMaterial({ color: 0x215965 }));
      this.handle.add(this._bracket);
    }
    if (!this._bracket) return;
    this._bracket.visible = y > .31;
    this._bracket.scale.y = Math.max(.01, y - .22);
    this._bracket.position.set(0, -.26 - this._bracket.scale.y / 2, -.04);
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
    const rotTarget = this.leaf || this.group;
    if (this.dragMode === 'rotate') {
      const base = rotTarget.rotation[axis];
      const delta = 0.055;
      const obj = { a: base };
      new TWEEN.Tween(obj)
        .to({ a: base + delta }, 55)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onUpdate(() => { rotTarget.rotation[axis] = obj.a; })
        .onComplete(() => {
          new TWEEN.Tween(obj)
            .to({ a: base - delta * 0.7 }, 75)
            .easing(TWEEN.Easing.Quadratic.InOut)
            .onUpdate(() => { rotTarget.rotation[axis] = obj.a; })
            .onComplete(() => {
              new TWEEN.Tween(obj)
                .to({ a: base }, 65)
                .easing(TWEEN.Easing.Quadratic.Out)
                .onUpdate(() => { rotTarget.rotation[axis] = obj.a; })
                .onComplete(() => {
                  rotTarget.rotation[axis] = base;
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
    const localNormal = opts.normal ? opts.normal.clone().normalize() : new THREE.Vector3(0, 1, 0);
    let object;
    if (opts.hitboxOnly) {
      // A reversible deck can be grabbed on its narrow edge as well as its paving.
      const height = opts.flipDeck ? 2 * y : .12;
      const geom = new THREE.BoxGeometry(opts.w || 0.86, height, opts.d || 0.86);
      geom.translate(0, -height / 2 - (opts.hitDrop || 0), 0);
      // A ray exactly on the shared diagonal of the front triangles can
      // miss both. As on static paving, test the exit face of the same
      // invisible volume before passing through to a lower floor.
      object = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ visible: false, side:THREE.DoubleSide }));
      object.userData.rideable = rideable;
      if (opts.flipDeck) object.userData.flipDeck = true;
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
    if (localNormal.y < 0.99) {
      object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), localNormal);
    }
    object.userData.isTile = true;
    object.userData.tileId = nodeId;
    const tileParent = opts.parent || this.leaf || this.group;
    tileParent.add(object);
    this.tiles.push({
      id: nodeId,
      object,
      local: new THREE.Vector3(x, y, z),
      localNormal,
      halfDeck: opts.flipDeck ? y : 0,
      gimbal: !!opts.gimbal
    });
    const worldPos = new THREE.Vector3(x, y, z).add(this.group.position);
    this.b.graph.addNode(nodeId, worldPos, { act: this.act, normal: localNormal }).owner = this;
    // 'both' = tap to walk onto it, drag to work the mechanism
    if (opts.gimbal || this.automatic) {
      this.b.pickers.push({ object, kind: 'tile', ref: object, act: this.act });
    } else {
      this.b.pickers.push({ object, kind: 'both', ref: object, mechanism: this, act: this.act });
    }
    return object;
  }

  updateNodes() {
    for (const t of this.tiles) {
      if (t.halfDeck) {
        // Publish the upper face and its outward normal together, before graph refresh.
        const sign = Math.cos(this.group.rotation[this.axis]) >= 0 ? 1 : -1;
        t.local.y = t.object.position.y = sign * t.halfDeck;
        t.localNormal.set(0, sign, 0);
        t.object.rotation[this.axis] = sign < 0 ? Math.PI : 0;
      }
      if (t.gimbal && this.axis) {
        t.object.rotation[this.axis] = -this.group.rotation[this.axis];
      }
    }
    // Graph positions depend only on the pivot and (for a wing) its leaf.
    // Updating every decorative descendant here duplicates the render pass.
    const pose = this._nodePose ??= {
      q: new THREE.Quaternion(), point: new THREE.Vector3(), normal: new THREE.Vector3()
    };
    let previous = null;
    for (const t of this.tiles) {
      const parent = t.object.parent || this.group;
      if (previous !== parent) {
        parent.updateWorldMatrix(true, false);
        pose.q.setFromRotationMatrix(parent.matrixWorld);
        previous = parent;
      }
      pose.point.copy(t.local).applyMatrix4(parent.matrixWorld);
      if (t.gimbal) pose.normal.set(0,1,0);
      else pose.normal.copy(t.localNormal).applyQuaternion(pose.q);
      this.b.graph.moveNode(t.id, pose.point, false, pose.normal);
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
    this.automatic = !!opts.automatic;
    this.carryGravity = !!opts.carryGravity;
    this.steps = opts.steps || 4;
    this.stepIndex = opts.initialStep || 0;
    this.angle = (this.stepIndex / this.steps) * Math.PI * 2;
    this.group.rotation[this.axis] = this.angle;

    this.dragging = false;
    this.dragAnchor = 0;
    this.dragDelta = 0;
    this._lastNotch = this.stepIndex;

    if (!this.automatic && opts.dial !== false) {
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
        radius, grip: opts.builder.theme.grip,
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
        new THREE.MeshBasicMaterial({ color: opts.lockColor ?? 0x3b4454 })
      );
      capDrum.rotation.x = Math.PI / 2;
      lockCap.add(capDrum);
      const capRing = new THREE.Mesh(
        new THREE.RingGeometry(radius * 0.24, radius * 0.34, 8),
        new THREE.MeshBasicMaterial({ color: opts.lockTrim ?? 0x6f7f94, side: THREE.DoubleSide })
      );
      capRing.position.z = 0.052;
      lockCap.add(capRing);
      lockCap.visible = false;
      lockCap.scale.setScalar(0.001);
      face.add(lockCap);
      this._lockCap = lockCap;

      this.b.pickers.push({ object: d, kind: 'handle', ref: d, mechanism: this, act: this.act });
      if (opts.faceRadius) this.addFacePicker(this.group,opts.faceRadius,d);
    }
  }

  // A front-facing surface follows its own axle. Two discs can drive
  // the same detents while measuring a rim drag around different centres.
  addFacePicker(parent, radius, grip) {
    // A ray on a radial triangle edge can miss both neighbours. Test the
    // plane directly so the exact spokes also use angular drag, not a swipe
    // on the nearby hub. Only the front side of the wheel may take a drag.
    const disc = new THREE.Object3D();
    const inverse = new THREE.Matrix4(), ray = new THREE.Ray();
    disc.raycast = (caster, hits) => {
      ray.copy(caster.ray).applyMatrix4(inverse.copy(disc.matrixWorld).invert());
      if (ray.direction.z >= 0 || ray.origin.z < 0) return;
      const point = ray.at(-ray.origin.z/ray.direction.z, new THREE.Vector3());
      if (point.lengthSq() > radius*radius) return;
      point.applyMatrix4(disc.matrixWorld);
      const distance = caster.ray.origin.distanceTo(point);
      if (distance >= caster.near && distance <= caster.far) hits.push({distance, point, object:disc});
    };
    if (this.axis === 'x') disc.rotation.y = Math.PI / 2;
    disc.position[this.axis] = .012;
    disc.userData.noFrame = true;
    parent.add(disc);
    this.b.pickers.push({object:disc, kind:'handle', ref:grip, mechanism:this, act:this.act, faceOnly:true});
  }

  get snapAngle() { return (Math.PI * 2) / this.steps; }

  beginDrag() {
    if (this.automatic || this.inTransit || this.locked || this.dragging) return;
    this.dragging = true;
    this.dragAnchor = this.angle;
    this.turn = turnDrag(0, this.snapAngle, this.steps);
    this.dragDelta = 0;
    this._lastNotch = Math.round(this.dragAnchor / this.snapAngle);
    this.isBusy = true;
    this.b.graph.refresh();
    sound.playRotate();
  }

  /** `radians` is the total rotation requested since the drag started. */
  dragBy(radians, pixelsPerRadian) {
    if (this.locked || !this.dragging) return;
    this.turn = turnDrag(radians, this.snapAngle, this.steps, this.turn.notch, pixelsPerRadian);
    this.dragDelta = this.turn.angle;
    const nextAngle = this.dragAnchor + this.dragDelta;
    this.group.rotation[this.axis] = nextAngle;

    const notch = Math.round(this.dragAnchor / this.snapAngle) + this.turn.notch;
    if (notch !== this._lastNotch) {
      this._lastNotch = notch;
      sound.playRotate();
    }
    this.notify();
  }

  endDrag({ stop } = {}) {
    if (!this.dragging) return;
    this.dragging = false;
    const current = this.dragAnchor + this.dragDelta;
    const anchorIdx = Math.round(this.dragAnchor / this.snapAngle);
    const rawIdx = anchorIdx + (stop ?? this.turn.notch);
    const targetAngle = rawIdx * this.snapAngle;
    const idx = ((rawIdx % this.steps) + this.steps) % this.steps;

    this.stepIndex = idx;
    const dur = THREE.MathUtils.clamp((Math.abs(targetAngle - current) / this.snapAngle) * 220, 110, 230);
    const over = this.turn.over && Math.abs(current - targetAngle) < .06;
    this._tweenTo(targetAngle, over ? 240 : dur, () => {
      this.dragDelta = 0;
    }, over ? rebound : undefined);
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

  _tweenTo(targetAngle, duration, done, easing = TWEEN.Easing.Cubic.Out) {
    const from = this.group.rotation[this.axis];
    const obj = { a: from };
    sound.playRotate();
    new TWEEN.Tween(obj)
      .to({ a: targetAngle }, duration)
      .easing(easing)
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
        this._dialRoot.rotation.set(-Math.asin(camDir.y), Math.atan2(camDir.x, camDir.z), 0, 'YXZ');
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
        this._dialRoot.rotation.set(-Math.asin(camDir.y), Math.atan2(camDir.x, camDir.z), 0, 'YXZ');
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
      const pal = this.b.get(opts.handlePalette || 'gold') || this.b.get('brass');
      const h = opts.gripStyle === 'dots'
        ? dotRailGrip({
            count: opts.gripDots || 4,
            axis: opts.gripAxis || this.axis,
            pal,
            color: opts.handleColor || 0xffd54f,
            rideable: !this.noRiderMove
          })
        : sliderHandle({
            pal,
            color: opts.handleColor || 0xffd54f,
            insetRing: opts.insetRing,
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
      this._compactHandle = (opts.orientGrip || opts.gripStyle !== 'dots') && !off.fixed && this.axis === 'y' && radXZ > 0.1 && radXZ < 0.8;
      this.group.add(h);
      this.handle = h;
      if (opts.gripStyle !== 'dots') this._mountGrip();

      // Dormant lock seal bezel shown when lift is locked
      const sealY = opts.gripStyle === 'dots' ? 0 : -0.18;
      const lockCap = new THREE.Group();
      const sealPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.20, 0.10),
        new THREE.MeshBasicMaterial({ color: opts.lockColor ?? 0x3b4454 })
      );
      sealPlate.position.y = sealY;
      lockCap.add(sealPlate);
      const sealSlot = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.05, 0.12),
        new THREE.MeshBasicMaterial({ color: opts.lockTrim ?? 0x6f7f94 })
      );
      sealSlot.position.y = sealY;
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
    this.dragStop = this.index;
    this.b.graph.refresh();
    sound.playRotate();
  }

  dragBy(delta, pixelsPerUnit = 0) {
    if (this.locked || !this.dragging) return;
    const next = this.dragAnchor + delta;
    const nearIdx = nearestStop(this.positions, next, this.dragStop, this.index, pixelsPerUnit);
    this.group.position[this.axis] = railPosition(this.positions, next, nearIdx, this.index);
    if (nearIdx !== this.dragStop) {
      this.dragStop = nearIdx;
      sound.playRotate();
    }
    this.notify();
  }

  endDrag({ stop } = {}) {
    if (!this.dragging) return;
    this.dragging = false;
    const cur = this.group.position[this.axis];
    const best = stop == null ? this.dragStop : this.index + stop;
    this.index = best;
    const span = Math.max(Math.abs(this.positions[best] - cur), 0.01);
    const dur = THREE.MathUtils.clamp(span * 150, 110, 230);
    const over = span < .08 && (cur < Math.min(...this.positions) || cur > Math.max(...this.positions));
    this._moveTo(this.positions[best], over ? 240 : dur, over ? rebound : TWEEN.Easing.Cubic.Out);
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
    this._placeGrip(viewInfo?.camDir);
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
    this.edges = opts.edges || null;

    if (this.edges) {
      this.piecewise = true;
      this.adj = Array.from({ length: this.stations.length }, () => []);
      for (const [a, b] of this.edges) {
        this.adj[a].push(b);
        this.adj[b].push(a);
      }
      this._atStation = this.index;
      this._curEdge = null;
      this._overDist = 0;
    } else {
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
  }

  _bfsPath(fromIdx, toIdx) {
    if (fromIdx === toIdx) return [fromIdx];
    const q = [[fromIdx]];
    const seen = new Set([fromIdx]);
    while (q.length) {
      const path = q.shift();
      const tail = path[path.length - 1];
      for (const nb of this.adj[tail] || []) {
        if (nb === toIdx) return [...path, nb];
        if (!seen.has(nb)) {
          seen.add(nb);
          q.push([...path, nb]);
        }
      }
    }
    return [fromIdx, toIdx];
  }

  // The display coordinate may extend slightly beyond the first or last
  // station under tension. Logical stops always stay on the polyline.
  _posAtArc(u) {
    for (let i = 0; i < this._segLens.length; i++) {
      const start = this._cumLens[i];
      const end = this._cumLens[i + 1];
      if (u <= end + 1e-6 || i === this._segLens.length - 1) {
        const len = Math.max(this._segLens[i], 1e-5);
        const t = (u - start) / len;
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
    this._atStation = this.index;
    this._curEdge = null;
    this._overDist = 0;
    this._arcPos = this.edges ? 0 : (this._cumLens[this.index] || 0);
    this._displayArc = this._arcPos;
    this._extraArc = 0;
    this.dragStop = this.index;
    this.b.graph.refresh();
    sound.playTotemMove();
  }

  _dragByScreenGraph(stepDx, stepDy, worldToScreen) {
    let remDx = stepDx;
    let remDy = stepDy;
    let totalMoved = 0;

    for (let iter = 0; iter < 2; iter++) {
      const strokeLen = Math.hypot(remDx, remDy);
      if (strokeLen < 0.05) break;

      if (!this._curEdge || this._curEdge.dist < 0.28 || (this._curEdge.len - this._curEdge.dist) < 0.28) {
        const nearEnd = !this._curEdge ? this._atStation : (this._curEdge.dist < 0.28 ? this._curEdge.a : this._curEdge.b);
        const p0 = worldToScreen(this.stations[nearEnd]);
        let bestNb = -1, bestCos = 0.25, bestLen = 1;

        for (const nb of this.adj[nearEnd] || []) {
          const dir = this.stations[nb].clone().sub(this.stations[nearEnd]);
          const len = dir.length();
          if (len < 1e-4) continue;
          dir.divideScalar(len);
          const p1 = worldToScreen(this.stations[nearEnd].clone().add(dir));
          const sx = p1.x - p0.x, sy = p1.y - p0.y;
          const slSq = sx * sx + sy * sy;
          if (slSq < 1) continue;
          const delta = (remDx * sx + remDy * sy) / slSq;
          const cos = (remDx * sx + remDy * sy) / (strokeLen * Math.sqrt(slSq));
          if (delta > 0 && cos > bestCos) {
            bestCos = cos;
            bestNb = nb;
            bestLen = len;
          }
        }

        if (bestNb >= 0) {
          // Let a turn pick up a new branch close to the junction. On a
          // straight run consume the remaining distance before changing edges.
          const edge = this._curEdge;
          const turning = edge && bestNb !== edge.a && bestNb !== edge.b &&
            this.stations[bestNb].distanceTo(this.stations[nearEnd === edge.a ? edge.b : edge.a]) <
              edge.len + bestLen - 1e-5;
          if (!edge || turning) {
            this._curEdge = { a: nearEnd, b: bestNb, len: bestLen, dist: 0 };
            this._atStation = nearEnd;
            this._overDist = 0;
          }
        }
      }

      if (!this._curEdge) {
        this._overDist = THREE.MathUtils.clamp(this._overDist + strokeLen * 0.004, 0, 0.08);
        break;
      }

      const { a, b, len } = this._curEdge;
      const curPos = this.stations[a].clone().lerp(this.stations[b], this._curEdge.dist / len);
      const dir = this.stations[b].clone().sub(this.stations[a]).divideScalar(len);
      const p0 = worldToScreen(curPos);
      const p1 = worldToScreen(curPos.clone().add(dir));
      const sx = p1.x - p0.x, sy = p1.y - p0.y;
      const slSq = sx * sx + sy * sy;
      if (slSq < 1) break;

      const worldDelta = (remDx * sx + remDy * sy) / slSq;
      const nextDist = THREE.MathUtils.clamp(this._curEdge.dist + worldDelta, 0, len);
      const consumed = nextDist - this._curEdge.dist;
      this._curEdge.dist = nextDist;
      totalMoved += Math.abs(consumed);

      const u = nextDist / len;
      // Keep the first pickup at halfway. On a through stroke use the
      // same hysteresis as straight rails when leaving an intermediate stop.
      const threshold = this.dragStop === b ? .32 : a === this.index ? .5 : .68;
      const nearStopIdx = u > threshold ? b : a;
      if (nearStopIdx !== this.dragStop) {
        this.dragStop = nearStopIdx;
        sound.playRotate();
      }
      const disp = railPosition([0, len], nextDist, nearStopIdx === b ? 1 : 0, a === this.index ? 0 : 1);
      this.group.position.lerpVectors(this.stations[a], this.stations[b], disp / len);

      if (nextDist >= len - 1e-5) {
        this._atStation = b;
        this._curEdge = null;
        remDx -= consumed * sx;
        remDy -= consumed * sy;
      } else if (nextDist <= 1e-5) {
        this._atStation = a;
        this._curEdge = null;
        remDx -= consumed * sx;
        remDy -= consumed * sy;
      } else {
        break;
      }
    }

    if (totalMoved > 1e-5) this.notify();
    return totalMoved;
  }

  _showStationDrag(pixelsPerUnit, extra = 0) {
    const u = this._arcPos + extra;
    const nearIdx = nearestStop(this._cumLens, u, this.dragStop, this.index, pixelsPerUnit);
    this._displayArc = railPosition(this._cumLens, u, nearIdx, this.index);
    this.group.position.copy(this._posAtArc(this._displayArc));
    if (nearIdx !== this.dragStop) {
      this.dragStop = nearIdx;
      sound.playRotate();
    }
  }

  dragBy(delta, pixelsPerUnit = 0) {
    if (this.locked || !this.dragging || this.stations.length < 2) return;
    if (this.edges) return;
    const a = this.stations[0], b = this.stations[this.stations.length - 1];
    const spanVec = b.clone().sub(a);
    const totalLen = Math.max(spanVec.length(), 1e-4);
    const dir = spanVec.clone().divideScalar(totalLen);
    const anchorProj = this.dragAnchor.clone().sub(a).dot(dir);
    const t = (anchorProj + delta) / totalLen;

    this._arcPos = t * this._totalLen;
    this._showStationDrag(pixelsPerUnit);
    this.notify();
  }

  dragByScreen(stepDx, stepDy, worldToScreen) {
    if (this.locked || !this.dragging || this.stations.length < 2) return 0;
    if (this.edges) return this._dragByScreenGraph(stepDx, stepDy, worldToScreen);
    let remDx = stepDx;
    let remDy = stepDy;
    let totalMoved = 0, pixelsPerUnit = 0, extra = 0;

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
        if ((worldDelta > 0 && u >= this._cumLens[s + 1] - 1e-4 && s < this._segLens.length - 1) ||
            (worldDelta < 0 && u <= this._cumLens[s] + 1e-4 && s > 0)) {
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
      pixelsPerUnit = Math.hypot(bestSx, bestSy);
      const consumed = clampedNext - u;
      this._arcPos = clampedNext;
      totalMoved += consumed;
      if (clampedNext === 0 || clampedNext === this._totalLen) {
        const carry = Math.sign(bestDelta) === Math.sign(this._extraArc) ? this._extraArc : 0;
        extra = THREE.MathUtils.clamp(carry + bestDelta - consumed, -.75, .75);
        break;
      }

      if (Math.abs(consumed) < Math.abs(bestDelta) - 1e-4) {
        remDx -= consumed * bestSx;
        remDy -= consumed * bestSy;
      } else {
        break;
      }
    }

    if (Math.abs(totalMoved) > 1e-5 || extra) {
      this._extraArc = extra;
      this._showStationDrag(pixelsPerUnit, extra);
      this.notify();
    }
    return totalMoved;
  }

  endDrag({ stop, targetIndex } = {}) {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    if (this.edges) {
      const best = targetIndex !== undefined ? targetIndex : (stop !== undefined ? THREE.MathUtils.clamp(this.index + stop, 0, this.stations.length - 1) : this.dragStop);
      const dist = this.stations[best].distanceTo(this.group.position);
      const dur = THREE.MathUtils.clamp(dist * 150, 120, 260);
      this.goTo(best, dur, null, true, TWEEN.Easing.Cubic.Out);
      return;
    }
    this._arcPos = this._displayArc;
    const best = stop == null ? this.dragStop : this.index + stop;
    const dist = this.stations[best].distanceTo(this.group.position);
    const dur = THREE.MathUtils.clamp(dist * 150, 120, 260);
    const over = dist < .08 && (this._displayArc < 0 || this._displayArc > this._totalLen);
    this.goTo(best, over ? 240 : dur, null, true, over ? rebound : TWEEN.Easing.Cubic.Out);
  }

  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.group.position.copy(this.dragAnchor);
    this._curEdge = null;
    this._atStation = this.index;
    if (!this.edges) this._arcPos = this._cumLens[this.index] || 0;
    this.notify();
  }

  step(direction = 1) {
    if (this.locked || this.moving || this.dragging) return;
    const next = typeof direction === 'number' && this.edges
      ? ((this.index + direction) % this.stations.length + this.stations.length) % this.stations.length
      : ((this.index + direction) % this.stations.length + this.stations.length) % this.stations.length;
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

    if (this.edges) {
      const startPt = this.group.position.clone();
      let waypoints;
      if (this._curEdge && (i === this._curEdge.a || i === this._curEdge.b)) {
        waypoints = [startPt, target.clone()];
      } else {
        // A continuous drag can finish two edges from its initial stop.
        // Route the snap from the physical berth, without retracing the hub.
        const anchor = this._curEdge
          ? (this._curEdge.dist < this._curEdge.len * 0.5 ? this._curEdge.a : this._curEdge.b)
          : this._atStation;
        const pathIdx = this._bfsPath(anchor, i);
        waypoints = [startPt, ...pathIdx.slice(this._curEdge ? 0 : 1).map(idx => this.stations[idx].clone())];
      }
      const segs = [];
      const cum = [0];
      let total = 0;
      for (let k = 0; k < waypoints.length - 1; k++) {
        const l = waypoints[k].distanceTo(waypoints[k + 1]);
        if (l > 1e-4) {
          segs.push([waypoints[k], waypoints[k + 1], l]);
          total += l;
          cum.push(total);
        }
      }
      if (total < 1e-4) {
        this.index = i;
        this._atStation = i;
        this._curEdge = null;
        this.group.position.copy(target);
        this.moving = false;
        this.isBusy = false;
        sound.playRotateSnap();
        this.notify();
        if (done) done();
        return;
      }
      const obj = { u: 0 };
      new TWEEN.Tween(obj)
        .to({ u: total }, duration)
        .easing(easing)
        .onUpdate(() => {
          for (let k = 0; k < segs.length; k++) {
            if (obj.u <= cum[k + 1] + 1e-5 || k === segs.length - 1) {
              const t = (obj.u - cum[k]) / segs[k][2];
              this.group.position.lerpVectors(segs[k][0], segs[k][1], THREE.MathUtils.clamp(t, 0, 1));
              break;
            }
          }
          this.notify();
        })
        .onComplete(() => {
          this.index = i;
          this._atStation = i;
          this._curEdge = null;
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
    this._placeGrip(viewInfo?.camDir);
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
    if (opts.bearing) {
      // Mount on the centre of the rotating slab, clear of the walking face.
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(.105, .105, .96, 8), opts.bearing.material);
      axle.position.y = -.2;
      if (this.axis === 'x') axle.rotation.z = Math.PI / 2;
      else axle.rotation.x = Math.PI / 2;
      this.group.add(axle);
    }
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
    const thickness = opts.thickness ?? .4;
    const obj = super.addTile(x, y, z, nodeId, pal, { rideable: false, ...opts, thickness });
    // The closed leaf also has a solid back face which can receive a tap.
    this.b.graph.nodes.get(nodeId).leafThickness = obj.userData.undersideDepth ?? thickness;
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

/* ---------------------------------------------------------- folding wing */

/**
 * Origami Unfolding Wall/Box Wing:
 *   Hinged monumental stone panel rotated smoothly 90° by dragging its
 *   stationary brass fold-wheel (`handle`) between upright wall (`stepIndex 0`)
 *   and flat bridge (`stepIndex 1`).
 */
export class FoldingWing extends MechanismBase {
  constructor(opts) {
    super({ ...opts, noRiderMove: opts.noRiderMove !== false });
    this.dragMode = 'rotate';
    this.axis = opts.axis || 'x';
    this.steps = 2;
    this.closedAngle = opts.closedAngle !== undefined ? opts.closedAngle : 0;
    this.openAngle = opts.openAngle !== undefined ? opts.openAngle : -Math.PI / 2;
    this.angles = [this.closedAngle, this.openAngle];
    this.snapAngle = Math.abs(this.openAngle - this.closedAngle);
    this.stepIndex = opts.initialOpen ? 1 : 0;
    this.isOpen = !!opts.initialOpen;
    this.walkOnClosed = !!opts.walkOnClosed;
    this.handleFace = opts.handleFace || 'auto';

    this.leaf = new THREE.Group();
    this.leaf.name = `${this.id}_leaf`;
    this.leaf.rotation[this.axis] = this.angles[this.stepIndex];
    this.group.add(this.leaf);

    // Brass hinge barrel along the fold axis (unless suppressed cleanly by facade plinth)
    const trimHex = opts.trimColor !== undefined ? opts.trimColor : 0xffd54f;
    if (!opts.hideBarrel) {
      const hingePal = this.b.get(opts.hingePalette || 'gold') || this.b.get('jade');
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.94, 12),
        hingePal ? hingePal.material : new THREE.MeshBasicMaterial({ color: trimHex })
      );
      if (this.axis === 'x') barrel.rotation.z = Math.PI / 2;
      else if (this.axis === 'z') barrel.rotation.x = Math.PI / 2;
      this.group.add(barrel);
    }

    // Stationary camera-facing dial on hinge pier (stays clear & un-occluded across views)
    const radius = opts.dialRadius || 0.36;
    const dialPos = opts.handlePos
      ? opts.handlePos.clone()
      : new THREE.Vector3(this.axis === 'x' ? 0.54 : 0, 0, this.axis === 'z' ? 0.54 : 0);
    this._baseDialPos = dialPos.clone();

    const root = new THREE.Group();
    faceCamera(root, dialPos);
    this.group.add(root);
    this._dialRoot = root;

    const face = new THREE.Group();
    root.add(face);
    this.dialFace = face;

    const d = dial({
      radius,
      dialColor: opts.dialColor !== undefined ? opts.dialColor : 0x254f49,
      trimColor: trimHex,
      spokes: 4,
      rideable: !this.noRiderMove
    });
    face.add(d);
    this.handle = d;

    const lockCap = new THREE.Group();
    const capDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.42, radius * 0.46, 0.09, 8),
      new THREE.MeshBasicMaterial({ color: 0x3b4454 })
    );
    capDrum.rotation.x = Math.PI / 2;
    lockCap.add(capDrum);
    const capRing = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.24, radius * 0.34, 8),
      new THREE.MeshBasicMaterial({
        color: opts.lockRingColor !== undefined ? opts.lockRingColor : 0x6f7f94,
        side: THREE.DoubleSide
      })
    );
    capRing.position.z = 0.052;
    lockCap.add(capRing);
    lockCap.visible = false;
    lockCap.scale.setScalar(0.001);
    face.add(lockCap);
    this._lockCap = lockCap;

    this.b.pickers.push({ object: d, kind: 'handle', ref: d, mechanism: this, act: this.act });
  }

  addTile(x, y, z, nodeId, pal, opts = {}) {
    const obj = super.addTile(x, y, z, nodeId, pal, { parent: this.leaf, ...opts });
    const entry = this.tiles[this.tiles.length - 1];
    if (entry) entry.activeWhen = opts.activeWhen || 'open';
    this._syncTileBlocking();
    return obj;
  }

  _syncTileBlocking() {
    const busy = this.dragging || this.isBusy;
    for (const t of this.tiles) {
      if (this.walkOnClosed) {
        this.b.graph.unblock(t.id);
        continue;
      }
      if (busy) {
        this.b.graph.block(t.id);
        continue;
      }
      const wantOpen = (t.activeWhen || 'open') === 'open';
      if (wantOpen === this.isOpen) this.b.graph.unblock(t.id);
      else this.b.graph.block(t.id);
    }
  }

  _applyAngle(a) {
    this.leaf.rotation[this.axis] = a;
    this.notify();
  }

  beginDrag() {
    if (this.inTransit || this.locked || this.dragging) return;
    this.dragging = true;
    this.isBusy = true;
    this.dragAnchor = this.angles[this.stepIndex];
    this.dragStop = this.stepIndex;
    this._lastNotch = this.stepIndex;
    this._syncTileBlocking();
    this.b.graph.refresh();
    sound.playRotate();
  }

  dragBy(radians, pixelsPerRadian = 0) {
    if (this.locked || !this.dragging) return;
    const rawNext = this.dragAnchor + radians;
    const nearIdx = nearestStop(this.angles, rawNext, this.dragStop, this.stepIndex, pixelsPerRadian);
    const dispAngle = railPosition(this.angles, rawNext, nearIdx, this.stepIndex);
    this._applyAngle(dispAngle);
    if (nearIdx !== this._lastNotch) {
      this._lastNotch = nearIdx;
      this.dragStop = nearIdx;
      sound.playRotate();
    }
  }

  endDrag({ stop } = {}) {
    if (!this.dragging) return;
    this.dragging = false;
    const cur = this.leaf.rotation[this.axis];
    const targetIdx = stop != null
      ? THREE.MathUtils.clamp(this.stepIndex + stop, 0, 1)
      : (this.dragStop !== undefined ? this.dragStop : (Math.abs(cur - this.angles[1]) < Math.abs(cur - this.angles[0]) ? 1 : 0));
    const targetAngle = this.angles[targetIdx];
    const lo = Math.min(...this.angles), hi = Math.max(...this.angles);
    const over = Math.abs(targetAngle - cur) < 0.08 && (cur < lo || cur > hi);
    const dur = THREE.MathUtils.clamp((Math.abs(targetAngle - cur) / this.snapAngle) * 240, 120, 260);
    this.stepIndex = targetIdx;
    this.isOpen = targetIdx === 1;
    this._tweenWingTo(targetAngle, targetIdx, over ? 240 : dur, over ? rebound : TWEEN.Easing.Cubic.Out);
  }

  cancelDrag() {
    if (!this.dragging) return;
    this.dragging = false;
    this.isBusy = false;
    this.leaf.rotation[this.axis] = this.dragAnchor;
    this._syncTileBlocking();
    this.notify();
  }

  step() {
    if (this.locked || this.isBusy || this.dragging) return;
    const nextIdx = 1 - this.stepIndex;
    this.isBusy = true;
    this.stepIndex = nextIdx;
    this.isOpen = nextIdx === 1;
    this._syncTileBlocking();
    this._tweenWingTo(this.angles[nextIdx], nextIdx, 420, TWEEN.Easing.Cubic.InOut);
  }

  _tweenWingTo(targetAngle, targetIdx, duration, easing) {
    const from = this.leaf.rotation[this.axis];
    const obj = { a: from };
    sound.playRotate();
    new TWEEN.Tween(obj)
      .to({ a: targetAngle }, duration)
      .easing(easing)
      .onUpdate(() => { this._applyAngle(obj.a); })
      .onComplete(() => {
        this.leaf.rotation[this.axis] = targetAngle;
        this.stepIndex = targetIdx;
        this.isOpen = targetIdx === 1;
        this.isBusy = false;
        this._syncTileBlocking();
        sound.playRotateSnap();
        this.notify();
      })
      .start();
  }

  update(viewInfo = null) {
    this._updateHandleScale();
    const camDir = (viewInfo && viewInfo.camDir) ? viewInfo.camDir : ISO_DIR;
    if (this._dialRoot && this._baseDialPos) {
      if (this.handleFace === 'fixed') {
        this._dialRoot.position.copy(this._baseDialPos);
        const angle = this.leaf.rotation[this.axis];
        if (this.dialFace) this.dialFace.rotation.z = angle;
      } else if (this.axis === 'x') {
        const signX = camDir.x >= 0 ? 1 : -1;
        const magX = Math.abs(this._baseDialPos.x);
        this._dialRoot.position.set(signX > 0 ? magX : -magX, this._baseDialPos.y, this._baseDialPos.z);
        if (this.dialFace) this.dialFace.rotation.z = signX * this.leaf.rotation.x;
      } else if (this.axis === 'z') {
        const signZ = camDir.z >= 0 ? 1 : -1;
        const magZ = Math.abs(this._baseDialPos.z);
        this._dialRoot.position.set(this._baseDialPos.x, this._baseDialPos.y, signZ > 0 ? magZ : -magZ);
        if (this.dialFace) this.dialFace.rotation.z = signZ * this.leaf.rotation.z;
      }
      this._dialRoot.rotation.set(-Math.asin(camDir.y), Math.atan2(camDir.x, camDir.z), 0, 'YXZ');
    }
    if (this._lockCap) {
      this._lockCap.position.set(0, 0, 0);
    }
  }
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
