import { reducedMotion } from '../systems/Motion.js';
// Isometric camera framing, smooth camera transitions, and atmosphere/sky coordination.

import { setAtmosphere, updateCameraPosition } from '../core/materials.js';
import { dustMotes } from '../core/props.js';

export const FRUSTUM = 14;
export const CAM_DIR = new THREE.Vector3(1, 1, 1).normalize();
export const CAM_RIGHT = new THREE.Vector3(1, 0, -1).normalize();

/**
 * Pure framing calculation: compute ideal isometric target & zoom from a level group.
 */
export function computeFrame(rootGroup, { activeAct = 0, aspect = 1, opts = {} } = {}) {
  if (!rootGroup) return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };

  const dir = CAM_DIR.clone();
  const right = new THREE.Vector3(1, 0, -1).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();

  const landed = Array.isArray(opts.landed) ? opts.landed.filter(Boolean) : [];
  const savedY = landed.map(g => g.position.y);
  for (const g of landed) {
    g.position.y = 0;
    g.updateMatrixWorld(true);
  }

  let minR = Infinity, maxR = -Infinity, minU = Infinity, maxU = -Infinity;
  const v = new THREE.Vector3();
  const floorY = opts.floorY !== undefined ? opts.floorY : -Infinity;

  try {
    const walk = (o) => {
      if (o.visible === false || (o.userData && o.userData.noFrame)) return;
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
            const r = v.dot(right), u = v.dot(up);
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (u < minU) minU = u;
            if (u > maxU) maxU = u;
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

  const basePad = opts.padding || 1.4;
  const safeAspect = aspect > 0 ? aspect : 1;
  const pad = safeAspect < 0.85 ? Math.min(basePad, 1.14) : basePad;
  const w = Math.max((maxR - minR) * pad, 6);
  const h = Math.max((maxU - minU) * pad, 4.6);
  const zoom = Math.min((FRUSTUM * safeAspect) / w, FRUSTUM / h);

  const cR = (minR + maxR) / 2;
  const cU = (minU + maxU) / 2;
  const target = right.clone().multiplyScalar(cR).addScaledVector(up, cU);
  return { target, zoom: zoom <= 0 ? FRUSTUM : FRUSTUM / zoom };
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

    this.camera.position.copy(CAM_DIR).multiplyScalar(80);
    this.camera.lookAt(0, 0, 0);

    // Depth cue motes & night-sky starfield shared across levels
    this.motes = dustMotes(84, 64, 16, 0xffffff);
    this.motes.position.y = 1;
    this.scene.add(this.motes);

    this.starfield = dustMotes(110, 84, 20, 0xfff3d6);
    this.starfield.position.y = 3;
    this.starfield.visible = false;
    this.scene.add(this.starfield);
  }

  setAspect(aspect) {
    if (aspect > 0) this.aspect = aspect;
  }

  getAspect() {
    return this.aspect;
  }

  computeFrame(builder, activeAct = 0, opts = {}) {
    if (!builder || !builder.group) {
      return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };
    }
    return computeFrame(builder.group, { activeAct, aspect: this.aspect, opts });
  }

  frameLevel(builder, activeAct = 0, opts = {}) {
    if (!builder) return null;
    const { target, zoom } = this.computeFrame(builder, activeAct, opts);
    this.cameraTarget.copy(target);
    this.cameraZoom = zoom;
    return { target, zoom };
  }

  stopTween() {
    if (this._camTween) {
      this._camTween.stop();
      this._camTween = null;
    }
  }

  saveTitleBaseTarget() {
    this._titleBaseTarget.copy(this.cameraTarget);
  }

  flyCameraTo(target, zoom, duration = 650) {
    this.stopTween();

    const fromTarget = this.cameraTarget.clone();
    const fromZoom = this.camera.zoom;
    const toTarget = target.clone();
    const toZoom = FRUSTUM / (zoom || FRUSTUM);

    if (reducedMotion() || duration <= 0) {
      this.cameraTarget.copy(toTarget);
      this.camera.position.copy(toTarget).addScaledVector(CAM_DIR, 80);
      this.camera.lookAt(toTarget);
      this.camera.zoom = toZoom;
      this.camera.updateProjectionMatrix();
      updateCameraPosition(this.camera);
      return;
    }

    const o = { t: 0 };
    const curTarget = new THREE.Vector3();
    this._camTween = new TWEEN.Tween(o)
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        curTarget.lerpVectors(fromTarget, toTarget, o.t);
        this.cameraTarget.copy(curTarget);
        this.camera.position.copy(curTarget).addScaledVector(CAM_DIR, 80);
        this.camera.lookAt(curTarget);
        this.camera.zoom = THREE.MathUtils.lerp(fromZoom, toZoom, o.t);
        this.camera.updateProjectionMatrix();
      })
      .onComplete(() => {
        this._camTween = null;
        this.cameraTarget.copy(toTarget);
        this.camera.position.copy(toTarget).addScaledVector(CAM_DIR, 80);
        this.camera.lookAt(toTarget);
        this.camera.zoom = toZoom;
        this.camera.updateProjectionMatrix();
        updateCameraPosition(this.camera);
      })
      .start();
  }

  reframe(builder, activeAct = 0, opts = {}, duration = 850) {
    if (!builder) return;
    const { target, zoom } = this.computeFrame(builder, activeAct, opts);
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
      const frameOpts = levelRuntime.frame || {};
      this.frameLevel(builder, activeAct, frameOpts);
      this.flyCameraTo(this.cameraTarget, this.cameraZoom, 0);
      this.saveTitleBaseTarget();
    }
  }

  applySkyAndMotes({ skyTop, skyBottom, accent, ambientMode } = {}, currentLevel = null) {
    const topHex = skyTop || '#ffe9c9';
    const botHex = skyBottom || '#ffd9a8';
    if (this.onSkyChange) {
      this.onSkyChange(topHex, botHex);
    }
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
      setAtmosphere({
        color: haze || skyBottom,
        amount: hazeAmount
      });
    }
    if ((ambientFreq !== undefined || ambientMode !== undefined) && this.sound) {
      this.sound.startAmbient(
        ambientFreq !== undefined ? ambientFreq : (currentLevel && currentLevel.ambientFreq) || 146.83,
        ambientMode || (currentLevel && currentLevel.ambientMode) || 'lydian'
      );
    }
  }

  update(t, { isOnTitleScreen = false } = {}) {
    if (this.motes && this.motes.userData.motes) {
      this.motes.userData.motes.uniforms.uTime.value = t;
    }
    if (this.starfield && this.starfield.visible && this.starfield.userData.motes) {
      this.starfield.userData.motes.uniforms.uTime.value = t * 0.6;
    }
    if (isOnTitleScreen && !this._camTween) {
      const drift = CAM_RIGHT.clone().multiplyScalar(Math.sin(t * 0.35) * 0.28);
      this.cameraTarget.copy(this._titleBaseTarget).add(drift);
      this.camera.position.copy(this.cameraTarget).addScaledVector(CAM_DIR, 80);
      this.camera.lookAt(this.cameraTarget);
    }
    updateCameraPosition(this.camera);
  }
}
