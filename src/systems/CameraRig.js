// Isometric camera framing, 90-degree scene orbit, smooth transitions, and atmosphere/sky coordination.

import { setAtmosphere, updateCameraBasis, updateCameraPosition } from '../core/materials.js';
import { turnDrag, rebound } from './Detents.js';
import { dustMotes } from '../core/props.js';

// The framing target can be off-centre. Rotate that offset with the view
// so the compass stays under the pointer throughout a drag.
function compassCenter(builder, activeAct, fallback) {
  const ring = builder?.compassRings?.find(o => (o.parent.userData.act || 0) === activeAct);
  return ring ? ring.getWorldPosition(new THREE.Vector3()) : fallback.clone();
}

const vertical = new THREE.Vector3(0, 1, 0);

export const FRUSTUM = 14;
export const CAM_DIR = new THREE.Vector3(1, 1, 1).normalize();
export const CAM_RIGHT = new THREE.Vector3(1, 0, -1).normalize();
export const VIEW_SIGNS = Object.freeze([
  Object.freeze({ sx: 1, sz: 1 }),
  Object.freeze({ sx: -1, sz: 1 }),
  Object.freeze({ sx: -1, sz: -1 }),
  Object.freeze({ sx: 1, sz: -1 })
]);

export function getViewDirXZ(orbitAngle = 0) {
  const az = Math.PI / 4 + orbitAngle;
  return { sx: Math.SQRT2 * Math.cos(az), sz: Math.SQRT2 * Math.sin(az) };
}

export function getCamDir(orbitAngle = 0) {
  const { sx, sz } = getViewDirXZ(orbitAngle);
  return new THREE.Vector3(sx, 1, sz).normalize();
}

export function getCamRight(orbitAngle = 0) {
  const { sx, sz } = getViewDirXZ(orbitAngle);
  return new THREE.Vector3(sz, 0, -sx).normalize();
}

/**
 * Pure framing calculation: compute ideal isometric target & zoom from a level group.
 */
export function computeFrame(rootGroup, { activeAct = 0, aspect = 1, orbitAngle = 0, opts = {} } = {}) {
  if (!rootGroup) return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };

  const dir = getCamDir(orbitAngle);
  const right = getCamRight(orbitAngle);
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();

  const landed = Array.isArray(opts.landed) ? opts.landed.filter(Boolean) : [];
  const savedY = landed.map(g => g.position.y);
  for (const g of landed) {
    g.position.y = 0;
    g.updateMatrixWorld(true);
  }

  let minR = Infinity, maxR = -Infinity, minU = Infinity, maxU = -Infinity, minD = Infinity, maxD = -Infinity;
  const v = new THREE.Vector3();
  const floorY = opts.floorY !== undefined ? opts.floorY : -Infinity;

  try {
    const walk = (o) => {
      if (!o.visible) return;
      // Keep visible foreground/side orbit grips inside the viewport without
      // inflating the bounding box around hidden rear-hemisphere segments.
      const compass = o.userData.compassRing;
      if (compass) {
        if (compass.isEmbedded || o.userData.isOrbitControl) {
          for (const det of compass.detents) {
            det.group.getWorldPosition(v);
            const r = v.dot(right), u = v.dot(up);
            minR = Math.min(minR, r - 1.15);
            maxR = Math.max(maxR, r + 1.15);
            minU = Math.min(minU, u - 1.15);
            maxU = Math.max(maxU, u + 1.15);
          }
          return;
        }
        o.getWorldPosition(v);
        const r = v.dot(right), u = v.dot(up), radius = compass.baseRadius;
        const drop = compass.lowY == null ? 0 : Math.max(0, o.position.y - compass.lowY);
        minR = Math.min(minR, r - radius - .76);
        maxR = Math.max(maxR, r + radius + .76);
        minU = Math.min(minU, u - drop * up.y - radius * dir.y - 1.1);
        maxU = Math.max(maxU, u + radius * dir.y + .85);
        return;
      }
      if (o.userData.noFrame) return;
      if (activeAct && o.userData && o.userData.act && o.userData.act !== activeAct) return;
      if (o.isMesh && o.geometry) {
        o.updateWorldMatrix(true, false);
        const pos = o.geometry.attributes && o.geometry.attributes.position;
        if (pos) {
          const step = o.userData.stonework ? 1 : Math.max(1, Math.floor(pos.count / 64));
          for (let i = 0; i < pos.count; i += step) {
            v.fromBufferAttribute(pos, i);
            v.applyMatrix4(o.matrixWorld);
            if (v.y < floorY) continue;
            const r = v.dot(right), u = v.dot(up), d = v.dot(dir);
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (u < minU) minU = u;
            if (u > maxU) maxU = u;
            if (d < minD) minD = d;
            if (d > maxD) maxD = d;
          }
        }
        return;
      }
      for (const c of o.children) walk(c);
    };
    walk(rootGroup);
  } finally {
    for (let i = 0; i < landed.length; i++) {
      landed[i].position.y = savedY[i];
      landed[i].updateMatrixWorld(true);
    }
  }

  if (!isFinite(minR) || maxR - minR < 0.5) {
    return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };
  }

  const basePad = opts.padding || 1.22;
  const safeAspect = aspect > 0 ? aspect : 1;
  const pad = safeAspect < 0.85 ? Math.min(basePad, 1.12) : basePad;
  const w = Math.max((maxR - minR) * pad, 7.2);
  const h = Math.max((maxU - minU) * pad, 5.8);
  const zoom = Math.min((FRUSTUM * safeAspect) / w, FRUSTUM / h);

  const cR = (minR + maxR) / 2;
  const cU = (minU + maxU) / 2;
  const cD = isFinite(minD) ? (minD + maxD) / 2 : 0;
  const target = right.clone().multiplyScalar(cR).addScaledVector(up, cU).addScaledVector(dir, cD);
  return { target, zoom: zoom <= 0 ? FRUSTUM : FRUSTUM / zoom, width: w / safeAspect, height: h };
}

export class CameraRig {
  constructor({ scene, aspect = 1, onSkyChange = null, sound } = {}) {
    this.scene = scene;
    this.aspect = aspect > 0 ? aspect : 1;
    this.onSkyChange = onSkyChange;
    this.sound = sound;

    this.camera = new THREE.OrthographicCamera(
      (-FRUSTUM * this.aspect) / 2, (FRUSTUM * this.aspect) / 2,
      FRUSTUM / 2, -FRUSTUM / 2,
      0.1, 400
    );
    this.cameraZoom = FRUSTUM;
    this.cameraTarget = new THREE.Vector3(0, 1, 0);
    this._titleBaseTarget = new THREE.Vector3(0, 1, 0);
    this._camTween = null;

    this.orbitAngle = 0;
    this.viewIndex = 0;
    this.rotatable = false;
    this.isOrbiting = false;
    this._orbitTween = null;
    this._orbitAnchor = 0;

    this._syncCameraPose();

    this.motes = dustMotes(84, 64, 16, 0xffffff);
    this.motes.position.y = 1;
    this.scene.add(this.motes);

    this.starfield = dustMotes(110, 84, 20, 0xfff3d6);
    this.starfield.position.y = 3;
    this.starfield.visible = false;
    this.scene.add(this.starfield);
  }

  setAspect(aspect) { if (aspect > 0) this.aspect = aspect; }
  getAspect() { return this.aspect; }
  setRotatable(flag) { this.rotatable = !!flag; }
  getCamDir() { return getCamDir(this.orbitAngle); }
  getCamRight() { return getCamRight(this.orbitAngle); }
  getViewSigns() { return VIEW_SIGNS[this.viewIndex] || VIEW_SIGNS[0]; }
  getSettledViewIndex() { return this.isOrbiting ? -1 : this.viewIndex; }

  _syncCameraPose() {
    const dir = this.getCamDir();
    const { sx, sz } = getViewDirXZ(this.orbitAngle);
    this.camera.position.copy(this.cameraTarget).addScaledVector(dir, 80);
    this.camera.lookAt(this.cameraTarget);
    this.camera.updateMatrixWorld(true);
    updateCameraPosition(this.camera);
    updateCameraBasis(sx, sz, sz, -sx);
  }

  computeFrame(builder, activeAct = 0, opts = {}, orbitAngle = this.orbitAngle) {
    if (!builder || !builder.group) return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };
    return computeFrame(builder.group, { activeAct, aspect: this.aspect, orbitAngle, opts });
  }

  computeStableFrame(builder, activeAct = 0, opts = {}, orbitAngle = this.orbitAngle) {
    if (!builder || !builder.group) return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };
    // A resize or orbit must keep the framing used when entering this act.
    const actFrame = builder.acts?.get(activeAct)?.frame;
    if (actFrame) opts = { ...opts, ...actFrame };
    if (!this.rotatable) {
      return this.computeFrame(builder, activeAct, opts, orbitAngle);
    }
    const rotPad = opts.padding ? Math.min(opts.padding, 1.18) : 1.16;
    const stableOpts = { ...opts, padding: rotPad };
    const cur = this.computeFrame(builder, activeAct, stableOpts, orbitAngle);
    const pivot = compassCenter(builder, activeAct, cur.target);
    const samples = [];
    for (let k = 0; k < 8; k++) {
      const ang = k * (Math.PI / 4);
      samples.push({ ang, f: this.computeFrame(builder, activeAct, stableOpts, ang) });
    }
    let unifiedZoom = 0;
    for (const { f } of samples) {
      if (f.zoom > unifiedZoom) unifiedZoom = f.zoom;
    }
    // Keep zoom identical across all 4 settled views while accounting for rigid drag offset around pivot
    for (let b = 0; b < 8; b += 2) {
      const base = samples[b];
      for (const { ang, f } of samples) {
        const dragTgt = base.f.target.clone().sub(pivot).applyAxisAngle(vertical, -(ang - base.ang)).add(pivot);
        const d = f.target.clone().sub(dragTgt);
        const dir = getCamDir(ang);
        const right = getCamRight(ang);
        const up = new THREE.Vector3().crossVectors(dir, right).normalize();
        const extraR = 2 * Math.abs(d.dot(right)) / Math.max(0.25, this.aspect);
        const extraU = 2 * Math.abs(d.dot(up));
        // Account for the drag margin only on the axis where it occurs.
        // A wide scene can still have unused space above and below it.
        unifiedZoom = Math.max(unifiedZoom, (f.width ?? f.zoom) + extraR, (f.height ?? f.zoom) + extraU);
      }
      // Free orbit has no fixed water-ring centre. Keep the projected sweep
      // of each handle inside the side edges between quarter-turn views.
      if (!builder.compassRings.length) {
        for (const m of builder.mechanisms) {
          if (!m.handle || (m.act && m.act !== activeAct)) continue;
          const pos = m.group.position;
          const radius = Math.hypot(pos.x - base.f.target.x, pos.z - base.f.target.z) + 1.25;
          unifiedZoom = Math.max(unifiedZoom, 2 * radius / this.aspect);
        }
      }
    }
    return { target: cur.target, zoom: unifiedZoom };
  }

  frameLevel(builder, activeAct = 0, opts = {}) {
    if (!builder) return null;
    const { target, zoom } = this.computeStableFrame(builder, activeAct, opts);
    this.cameraTarget.copy(target);
    this.cameraZoom = zoom;
    return { target, zoom };
  }

  stopTween() {
    if (this._camTween) { this._camTween.stop(); this._camTween = null; }
    if (this._orbitTween) { this._orbitTween.stop(); this._orbitTween = null; }
  }

  saveTitleBaseTarget() {
    this._titleBaseTarget.copy(this.cameraTarget);
  }

  resetOrbit() {
    if (this._orbitTween) { this._orbitTween.stop(); this._orbitTween = null; }
    this.orbitAngle = 0;
    this.viewIndex = 0;
    this.isOrbiting = false;
    this._orbitAnchor = 0;
    this._syncCameraPose();
  }

  beginOrbit(builder, activeAct = 0) {
    this.stopTween();
    this.isOrbiting = true;
    this._orbitAnchor = this.orbitAngle;
    this._pivot = compassCenter(builder, activeAct, this.cameraTarget);
    this._dragOffset = this.cameraTarget.clone().sub(this._pivot);
    this.turn = turnDrag(0, Math.PI / 2, 4);
  }

  dragOrbitBy(deltaRadians, pixelsPerRadian) {
    if (!this.isOrbiting) return;
    this.turn = turnDrag(deltaRadians, Math.PI / 2, 4, this.turn.notch, pixelsPerRadian);
    this.orbitAngle = this._orbitAnchor + this.turn.angle;
    this.cameraTarget.copy(this._dragOffset).applyAxisAngle(vertical, -this.turn.angle).add(this._pivot);
    this._syncCameraPose();
    return this.turn;
  }

  _tweenOrbitTo(targetAngle, { builder = null, activeAct = 0, frameOpts = {}, duration = 360, easing = TWEEN.Easing.Cubic.Out, onSettled = null } = {}) {
    if (this._orbitTween) { this._orbitTween.stop(); this._orbitTween = null; }
    const fromAngle = this.orbitAngle;
    const fromTarget = this.cameraTarget.clone();
    const fromZoom = this.camera.zoom;
    const nextView = ((Math.round(targetAngle / (Math.PI / 2)) % 4) + 4) % 4;
    const framed = builder ? this.computeStableFrame(builder, activeAct, frameOpts, targetAngle) : { target: fromTarget, zoom: this.cameraZoom };
    const toTarget = framed.target;
    const toZoom = FRUSTUM / (framed.zoom || FRUSTUM);
    const changed = nextView !== this.viewIndex;
    this.isOrbiting = true;

    const finish = () => {
      this._orbitTween = null;
      this.orbitAngle = nextView * (Math.PI / 2);
      this.viewIndex = nextView;
      this.cameraTarget.copy(toTarget);
      this.cameraZoom = framed.zoom || FRUSTUM;
      this.camera.zoom = toZoom;
      this.camera.updateProjectionMatrix();
      this.isOrbiting = false;
      this._syncCameraPose();
      onSettled?.(changed);
    };

    if (duration <= 0) { finish(); return; }
    const o = { t: 0 };
    // Interpolate the framing offsets in camera space, including on cancel.
    const pivot = compassCenter(builder, activeAct, fromTarget);
    const start = fromTarget.clone().sub(pivot).applyAxisAngle(vertical, fromAngle);
    const end = toTarget.clone().sub(pivot).applyAxisAngle(vertical, targetAngle);
    this._orbitTween = new TWEEN.Tween(o)
      .to({ t: 1 }, duration)
      .easing(easing)
      .onUpdate(() => {
        this.orbitAngle = THREE.MathUtils.lerp(fromAngle, targetAngle, o.t);
        this.cameraTarget.lerpVectors(start, end, o.t)
          .applyAxisAngle(vertical, -this.orbitAngle).add(pivot);
        this.camera.zoom = THREE.MathUtils.lerp(fromZoom, toZoom, o.t);
        this.camera.updateProjectionMatrix();
        this._syncCameraPose();
      })
      .onComplete(finish)
      .start();
  }

  endOrbit(opts = {}) {
    const quarter = Math.PI / 2;
    const targetAngle = this._orbitAnchor + (opts.stop ?? this.turn.notch) * quarter;
    this._tweenOrbitTo(targetAngle, { ...opts, duration: 280, easing: this.turn.over ? rebound : undefined });
  }

  cancelOrbit(opts = {}) {
    this._tweenOrbitTo(this._orbitAnchor, { ...opts, duration: 240, onSettled: () => opts.onSettled?.(false) });
  }

  stepOrbit(deltaSteps, opts = {}) {
    if (this.isOrbiting) return;
    const targetAngle = this.viewIndex * (Math.PI / 2) + deltaSteps * (Math.PI / 2);
    this._tweenOrbitTo(targetAngle, { ...opts, duration: 480 });
  }

  flyCameraTo(target, zoom, duration = 650) {
    this.stopTween();
    const fromTarget = this.cameraTarget.clone();
    const fromZoom = this.camera.zoom;
    const toTarget = target.clone();
    const toZoom = FRUSTUM / (zoom || FRUSTUM);

    if (duration <= 0) {
      this.cameraTarget.copy(toTarget);
      this.camera.zoom = toZoom;
      this.camera.updateProjectionMatrix();
      this._syncCameraPose();
      return;
    }

    const o = { t: 0 };
    this._camTween = new TWEEN.Tween(o)
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        this.cameraTarget.lerpVectors(fromTarget, toTarget, o.t);
        this.camera.zoom = THREE.MathUtils.lerp(fromZoom, toZoom, o.t);
        this.camera.updateProjectionMatrix();
        this._syncCameraPose();
      })
      .onComplete(() => {
        this._camTween = null;
        this.cameraTarget.copy(toTarget);
        this.camera.zoom = toZoom;
        this.camera.updateProjectionMatrix();
        this._syncCameraPose();
      })
      .start();
  }

  reframe(builder, activeAct = 0, opts = {}, duration = 850) {
    if (!builder) return;
    const { target, zoom } = this.computeStableFrame(builder, activeAct, opts);
    this.cameraZoom = zoom;
    this.flyCameraTo(target, zoom, duration);
  }

  resize(width, height, { builder = null, activeAct = 0, levelRuntime = null } = {}) {
    if (!width || !height) return;
    const aspect = width / height;
    this.setAspect(aspect);
    this.camera.left = (-FRUSTUM * aspect) / 2;
    this.camera.right = (FRUSTUM * aspect) / 2;
    this.camera.top = FRUSTUM / 2;
    this.camera.bottom = -FRUSTUM / 2;
    this.camera.updateProjectionMatrix();
    if (builder && levelRuntime) {
      this.frameLevel(builder, activeAct, levelRuntime.frame || {});
      this.flyCameraTo(this.cameraTarget, this.cameraZoom, 0);
      this.saveTitleBaseTarget();
    }
  }

  applySkyAndMotes({ skyTop, skyBottom, accent, ambientMode } = {}, currentLevel = null) {
    const topHex = skyTop || '#ffe9c9';
    const botHex = skyBottom || '#ffd9a8';
    if (this.onSkyChange) this.onSkyChange(topHex, botHex);
    if (this.motes && this.motes.userData.motes) {
      const moteTint = new THREE.Color(0xffffff).lerp(new THREE.Color(accent || botHex), 0.28);
      this.motes.userData.motes.uniforms.uColor.value.copy(moteTint);
    }
    if (this.starfield) {
      const cTop = new THREE.Color(topHex);
      const lum = cTop.r * 0.299 + cTop.g * 0.587 + cTop.b * 0.114;
      const mode = ambientMode || (currentLevel && currentLevel.ambientMode);
      this.starfield.visible = lum < 0.48 || mode === 'celestial' || mode === 'mystic';
    }
  }

  shiftAtmosphere({ skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode } = {}, currentLevel = null) {
    if (skyTop || skyBottom || ambientMode) {
      const theme = (currentLevel && currentLevel.theme) || {};
      this.applySkyAndMotes({
        skyTop: skyTop || theme.skyTop,
        skyBottom: skyBottom || theme.skyBottom,
        accent: theme.accent,
        ambientMode
      }, currentLevel);
    }
    if (haze !== undefined || skyBottom !== undefined || hazeAmount !== undefined) {
      setAtmosphere({ color: haze || skyBottom, amount: hazeAmount });
    }
    if ((ambientFreq !== undefined || ambientMode !== undefined) && this.sound) {
      this.sound.startAmbient(
        ambientFreq !== undefined ? ambientFreq : (currentLevel && currentLevel.ambientFreq) || 146.83,
        ambientMode || (currentLevel && currentLevel.ambientMode) || 'lydian'
      );
    }
  }

  update(t, { isOnTitleScreen = false } = {}) {
    if (this.motes && this.motes.userData.motes) this.motes.userData.motes.uniforms.uTime.value = t;
    if (this.starfield && this.starfield.visible && this.starfield.userData.motes) {
      this.starfield.userData.motes.uniforms.uTime.value = t * 0.6;
    }
    if (isOnTitleScreen && !this._camTween && !this._orbitTween) {
      const drift = this.getCamRight().multiplyScalar(Math.sin(t * 0.35) * 0.28);
      this.cameraTarget.copy(this._titleBaseTarget).add(drift);
      this._syncCameraPose();
    } else {
      updateCameraPosition(this.camera);
    }
  }
}
