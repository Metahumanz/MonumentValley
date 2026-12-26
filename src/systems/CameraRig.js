// Isometric camera framing, 90-degree scene orbit, smooth transitions, and atmosphere/sky coordination.

import { getSharedAtmosphere, setAtmosphere, updateCameraBasis, updateCameraPosition } from '../core/materials.js';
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

  return measureViews(rootGroup, activeAct, aspect, opts, [orbitAngle])[0];
}

// Traverse once per framing request. All eight orbit samples see the same
// world transforms, including any temporarily landed groups.
function measureViews(rootGroup, activeAct, aspect, opts, angles) {
  const views = angles.map(angle => {
    const dir = getCamDir(angle);
    const right = getCamRight(angle);
    const up = new THREE.Vector3().crossVectors(dir, right).normalize();
    return { dir, right, up, minR:Infinity, maxR:-Infinity, minU:Infinity,
      maxU:-Infinity, minD:Infinity, maxD:-Infinity };
  });

  const landed = Array.isArray(opts.landed) ? opts.landed.filter(Boolean) : [];
  const savedY = landed.map(g => g.position.y);
  for (const g of landed) {
    g.position.y = 0;
    g.updateMatrixWorld(true);
  }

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
            for (const view of views) {
              const r = v.dot(view.right), u = v.dot(view.up);
              view.minR = Math.min(view.minR, r - 1.15);
              view.maxR = Math.max(view.maxR, r + 1.15);
              view.minU = Math.min(view.minU, u - 1.15);
              view.maxU = Math.max(view.maxU, u + 1.15);
            }
          }
          return;
        }
        o.getWorldPosition(v);
        const radius = compass.baseRadius;
        const drop = compass.lowY == null ? 0 : Math.max(0, o.position.y - compass.lowY);
        for (const view of views) {
          const r = v.dot(view.right), u = v.dot(view.up);
          view.minR = Math.min(view.minR, r - radius - .38);
          view.maxR = Math.max(view.maxR, r + radius + .38);
          view.minU = Math.min(view.minU, u - drop * view.up.y - radius * view.dir.y - 1.1);
          view.maxU = Math.max(view.maxU, u + radius * view.dir.y + .85);
        }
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
            for (let k=0; k<views.length; k++) {
              const view = views[k];
              const r = v.dot(view.right), u = v.dot(view.up), d = v.dot(view.dir);
              if (r < view.minR) view.minR = r;
              if (r > view.maxR) view.maxR = r;
              if (u < view.minU) view.minU = u;
              if (u > view.maxU) view.maxU = u;
              if (d < view.minD) view.minD = d;
              if (d > view.maxD) view.maxD = d;
            }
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

  return views.map(view => finishFrame(view, aspect, opts));
}

function finishFrame({dir, right, up, minR, maxR, minU, maxU, minD, maxD}, aspect, opts) {
  if (!isFinite(minR) || maxR - minR < 0.5) {
    return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };
  }

  const basePad = opts.padding || 1.22;
  // Reserve space above a high landmark, keeping the full orbit grip
  // clearance in the lower half of the measured frame.
  maxU += opts.headroom || 0;
  const safeAspect = aspect > 0 ? aspect : 1;
  const pad = Math.min(basePad, safeAspect < 0.85 ? 1.06 : 1.075);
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
    const angles = Array.from({length:8}, (_,i) => i * Math.PI / 4);
    const index = Math.round(orbitAngle * 4 / Math.PI);
    const aligned = Math.abs(orbitAngle - index * Math.PI / 4) < 1e-8;
    if (!aligned) angles.push(orbitAngle);
    const samples = measureViews(builder.group, activeAct, this.aspect, stableOpts, angles);
    const cur = aligned ? samples[THREE.MathUtils.euclideanModulo(index,8)] : samples.pop();
    const unifiedZoom = Math.max(...samples.map(f => f.zoom));
    // Frame the actual sweep once. Opposite views never need to fit
    // simultaneously: move the target with the turn, keep scale fixed.
    this._sweep = samples.map(f => f.target);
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
    this.crossing = null;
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
    this._dragSweep = this._sweep;
    this._dragStart = this.cameraTarget.clone();
    this.turn = turnDrag(0, Math.PI / 2, 4);
  }

  dragOrbitBy(deltaRadians, pixelsPerRadian) {
    if (!this.isOrbiting) return;
    this.turn = turnDrag(deltaRadians, Math.PI / 2, 4, this.turn.notch, pixelsPerRadian);
    this.orbitAngle = this._orbitAnchor + this.turn.angle;
    this.cameraTarget.copy(this._dragOffset).applyAxisAngle(vertical, -this.turn.angle).add(this._pivot);
    if (this._dragSweep) {
      const phase = THREE.MathUtils.euclideanModulo(this.orbitAngle * 4 / Math.PI, 8);
      const i = Math.floor(phase);
      const blend = Math.min(1, Math.abs(this.turn.angle) * 4 / Math.PI);
      this.cameraTarget.lerpVectors(this._dragSweep[i], this._dragSweep[(i+1)%8], phase-i)
        .addScaledVector(this._dragStart, 1-blend)
        .addScaledVector(this._dragSweep[THREE.MathUtils.euclideanModulo(Math.round(this._orbitAnchor*4/Math.PI),8)], blend-1);
    }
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

  flyCameraTo(target, zoom, duration = 650, screenSpace = false) {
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
      .easing(t => t*t*(3-2*t))
      .onUpdate(() => {
        this.camera.zoom = THREE.MathUtils.lerp(fromZoom, toZoom, o.t);
        // Keep a point's path straight on screen during a close-up. A
        // simultaneous linear pan and zoom can push the crown off the edge.
        const weight = screenSpace ? o.t * toZoom / this.camera.zoom : o.t;
        this.cameraTarget.lerpVectors(fromTarget, toTarget, weight);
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

  frameVictory({target,width,height}, duration = 1120) {
    const aspect = (this.camera.right-this.camera.left)/FRUSTUM;
    this.cameraZoom = Math.max(height,width/aspect);
    this.flyCameraTo(target,this.cameraZoom,duration,true);
  }

  // The incoming court moves several screen widths during a crossing.
  // Measure its landing, never the transient offset of either court.
  beginCrossing(builder, next, opts, ride = null) {
    this.stopTween();
    const from = this.cameraTarget.clone();
    let fromZoom = this.camera.zoom;
    let frame = this.computeStableFrame(builder,next.id,opts,0);
    let toZoom = FRUSTUM / frame.zoom;
    // Interpolate the rider's screen position, not just the camera's
    // world target. Turning the camera must not swing the rider back.
    const left = ride && ride.start.clone().sub(from).dot(this.getCamRight());
    const path = this.crossing = {
      get target() { return frame.target; },
      width: () => FRUSTUM * this.aspect / Math.min(fromZoom,toZoom),
      resize: () => {
        const offset = next.group.position.clone();
        const reef=ride?.breakwater, depth=reef?.position.y;
        if(reef)reef.position.y=0;
        try {
          next.group.position.set(0,0,0);
          next.group.updateMatrixWorld(true);
          frame = this.computeStableFrame(builder,next.id,opts,0);
          const zoom = FRUSTUM / frame.zoom;
          fromZoom *= zoom/toZoom;
          toZoom = zoom;
        } finally {
          if(reef)reef.position.y=depth;
          next.group.position.copy(offset);
          next.group.updateMatrixWorld(true);
        }
      },
      sample: (p, focus = null) => {
        this.cameraTarget.lerpVectors(from,frame.target,p);
        this.camera.zoom = THREE.MathUtils.lerp(fromZoom,toZoom,p);
        if (ride && focus) {
          const right = this.getCamRight();
          const endX = ride.end.clone().sub(frame.target).dot(getCamRight(0));
          const x = THREE.MathUtils.lerp(left*fromZoom,endX*toZoom,p)/this.camera.zoom;
          this.cameraTarget.addScaledVector(right,focus.clone().sub(this.cameraTarget).dot(right)-x);
        }
        this.camera.updateProjectionMatrix();
        this._syncCameraPose();
      },
      finish: () => {
        this.cameraZoom = frame.zoom;
        this.crossing = null;
      }
    };
    return path;
  }

  resize(width, height, { builder = null, activeAct = 0, levelRuntime = null, victoryFired = false } = {}) {
    if (!width || !height) return;
    const aspect = width / height;
    this.setAspect(aspect);
    this.camera.left = (-FRUSTUM * aspect) / 2;
    this.camera.right = (FRUSTUM * aspect) / 2;
    this.camera.top = FRUSTUM / 2;
    this.camera.bottom = -FRUSTUM / 2;
    this.camera.updateProjectionMatrix();
    if (this.crossing) {
      this.crossing.resize();
      return;
    }
    // A snap owns both the settled view and graph refresh. Stopping
    // its tween before the callback leaves input locked in mid-orbit.
    if (this._orbitTween) {
      // Tween.end() alone stays in the group and can auto-start again
      // on the next frame if its original duration hasn't expired.
      TWEEN.remove(this._orbitTween);
      this._orbitTween.end();
    }
    if ((victoryFired || levelRuntime?.withdrawn) && levelRuntime?.victoryFrame) {
      this.frameVictory(levelRuntime.victoryFrame,0);
      return;
    }
    if (builder && levelRuntime) {
      this.frameLevel(builder, activeAct, levelRuntime.frame || {});
      this.flyCameraTo(this.cameraTarget, this.cameraZoom, 0);
      this.saveTitleBaseTarget();
    }
  }

  applySkyAndMotes({ skyTop, skyBottom, accent, ambientMode } = {}, currentLevel = null) {
    const topHex = skyTop || '#ffe9c9';
    const botHex = skyBottom || '#ffd9a8';
    this.skyPair=[topHex,botHex];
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

  blendPassage(options, level) {
    const fog=getSharedAtmosphere(), start=fog.uFogColor.value.clone(), amount=fog.uFogAmount.value;
    const end=new THREE.Color(options.haze ?? options.skyBottom ?? start);
    const from=this.skyPair?.map(c=>new THREE.Color(c));
    const target=[options.skyTop ?? level.theme?.skyTop,options.skyBottom ?? level.theme?.skyBottom];
    const change=from && (options.skyTop || options.skyBottom || options.ambientMode);
    let switched=false;
    return p=>{
      if(!switched && p>=.5){
        switched=true;
        this.shiftAtmosphere(options,level);
      }
      fog.uFogColor.value.copy(start).lerp(end,p);
      fog.uFogAmount.value=THREE.MathUtils.lerp(amount,options.hazeAmount ?? amount,p);
      if(change) this.onSkyChange?.(...from.map((c,i)=>'#'+c.clone().lerp(new THREE.Color(target[i]),p).getHexString()),true);
    };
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
