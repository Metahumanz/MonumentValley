// Monument Valley — Core Game Engine
//
// Interaction model:
//   • Tap a walkable tile or portal  → Ida path-finds there and walks (or traverses portals).
//   • Drag a mechanism's wheel/grip  → turns or slides 1:1 with the pointer and snaps to the nearest notch.
//   • Click a mechanism handle       → advances one discrete step.

import { sound } from './audio.js';
import { Builder } from './core/builder.js';
import { Ida } from './entities.js';
import { updateSharedTime, updateCameraPosition, setAtmosphere } from './core/materials.js';
import { dustMotes } from './core/props.js';
import { getLevelById, levels } from './levels/registry.js';

const FRUSTUM = 14;
const CAM_DIR = new THREE.Vector3(1, 1, 1).normalize();
const CAM_RIGHT = new THREE.Vector3(1, 0, -1).normalize();
const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const RUN_STATS_KEY = 'mv_run_stats_v1';

export class Game {
  constructor({ startOnTitle = false } = {}) {
    this.container = document.getElementById('canvas-container');
    this.currentLevel = null;
    this.currentLevelIndex = 0;
    this.builder = null;
    this._pickerMap = null;
    this._pickerList = null;
    this.levelRuntime = null;
    this.ida = null;
    this.hoveredPicker = null;
    this.activeMechanism = null;
    this.drag = null;
    this.pendingTap = null;
    this.highlight = null;
    this.motes = null;
    this.clock = new THREE.Clock();
    this.cameraTarget = new THREE.Vector3(0, 1, 0);
    this._titleBaseTarget = new THREE.Vector3(0, 1, 0);
    this._camTween = null;
    this.inputLocked = false;
    this.victoryFired = false;
    this.victoryTimer = null;
    this._riderLastAngle = null;
    this._riderOwner = null;
    this.activeAct = 0;
    this._levelGen = 0;
    this._actBannerTimer = null;
    this._bgSwapTimer = null;
    this._hasSkyApplied = false;
    this._announceTimers = [];

    this.isOnTitleScreen = !!startOnTitle;
    this.curtainActive = false;
    this._curtainTimer = null;
    this._curtainOnDone = null;

    this.runStats = this._loadRunStats();
    this._levelTimerStart = null;
    this._levelPausedAccum = 0;
    this._pauseStartedAt = null;
    this._levelSteps = 0;
    this._levelInteractions = 0;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.initStage();
    this.initIda();
    this.bindEvents();
    if (this.isOnTitleScreen) {
      this.showTitleScreen({ loadBackdrop: true });
    } else {
      this.loadLevel(1);
    }
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  /* ------------------------------------------------------------- stage */

  initStage() {
    this.scene = new THREE.Scene();

    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-FRUSTUM * aspect) / 2, (FRUSTUM * aspect) / 2,
      FRUSTUM / 2, -FRUSTUM / 2,
      0.1, 400
    );
    this.cameraZoom = FRUSTUM;
    this.camera.position.copy(CAM_DIR).multiplyScalar(80);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true, alpha: true, powerPreference: 'high-performance'
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.container.appendChild(this.renderer.domElement);

    // Depth cue motes & night-sky starfield shared by every level
    this.motes = dustMotes(84, 64, 16, 0xffffff);
    this.motes.position.y = 1;
    this.scene.add(this.motes);

    this.starfield = dustMotes(110, 84, 20, 0xfff3d6);
    this.starfield.position.y = 3;
    this.starfield.visible = false;
    this.scene.add(this.starfield);

    // Hover / tap marker
    const hl = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.46, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.position.y = 0.002;
    hl.add(disc, ring);
    hl.visible = false;
    hl.renderOrder = 2;
    this.highlight = hl;
    this.highlightDisc = disc;
    this.highlightRing = ring;
    this.scene.add(hl);

    // Expanding tap ripple ring on destination tile
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
    });
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.30, 0.40, 28).rotateX(-Math.PI / 2),
      rippleMat
    );
    ripple.visible = false;
    ripple.renderOrder = 3;
    this.tapRipple = ripple;
    this.tapRippleMat = rippleMat;
    this.scene.add(ripple);
  }

  initIda() {
    this.ida = new Ida();
    this.scene.add(this.ida.group);
  }

  /* --------------------------------------------------- act director */

  showActBanner(title, subtitle = '', duration = 2400) {
    const banner = document.getElementById('act-banner');
    const titleEl = document.getElementById('act-banner-title');
    const subEl = document.getElementById('act-banner-sub');
    if (!banner || !titleEl || !subEl) return;
    if (this._actBannerTimer) {
      clearTimeout(this._actBannerTimer);
      this._actBannerTimer = null;
    }
    if (this._announceTimers && this._announceTimers.length) {
      this._announceTimers.forEach(t => clearTimeout(t));
      this._announceTimers = [];
    }
    titleEl.textContent = title || '';
    subEl.textContent = subtitle || '';
    subEl.style.display = subtitle ? 'block' : 'none';
    banner.classList.add('visible');
    this._actBannerTimer = setTimeout(() => {
      banner.classList.remove('visible');
      this._actBannerTimer = null;
    }, duration);
  }

  /**
   * Diegetic expanding light-ring pulse at a world position (plate trigger, door open, mechanism unlock).
   */
  spawnPulse(worldPos, color = 0xffd54f, { radius = 0.52, faceCam = false, duration = 640 } = {}) {
    if (!worldPos || !this.scene) return;
    const geom = new THREE.RingGeometry(radius * 0.68, radius, 28);
    if (!faceCam) geom.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(worldPos);
    if (!faceCam) mesh.position.y += 0.03;
    else mesh.lookAt(worldPos.clone().add(CAM_DIR));
    mesh.renderOrder = 4;
    this.scene.add(mesh);

    const obj = { s: 0.38, op: 0.88 };
    new TWEEN.Tween(obj)
      .to({ s: 2.25, op: 0 }, duration)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        mesh.scale.setScalar(obj.s);
        mat.opacity = obj.op;
      })
      .onComplete(() => {
        this.scene.remove(mesh);
        geom.dispose();
        mat.dispose();
      })
      .start();
  }

  _applySkyAndMotes({ skyTop, skyBottom, accent, ambientMode } = {}) {
    const topHex = skyTop || '#ffe9c9';
    const botHex = skyBottom || '#ffd9a8';
    const bg = document.getElementById('bg-gradient');
    const bgFade = document.getElementById('bg-gradient-fade');
    if (bg) {
      const cTop = new THREE.Color(topHex);
      const cBot = new THREE.Color(botHex);
      const cMid = cTop.clone().lerp(cBot, 0.52);
      const midCss = `#${cMid.getHexString()}`;
      const grad = `linear-gradient(172deg, ${topHex} 0%, ${midCss} 54%, ${botHex} 100%)`;
      if (this._bgSwapTimer) {
        clearTimeout(this._bgSwapTimer);
        this._bgSwapTimer = null;
      }
      if (!this._hasSkyApplied || !bgFade) {
        bg.style.background = grad;
        if (bgFade) bgFade.style.opacity = '0';
        this._hasSkyApplied = true;
      } else {
        bgFade.style.background = grad;
        bgFade.style.opacity = '1';
        this._bgSwapTimer = setTimeout(() => {
          bg.style.background = grad;
          bgFade.style.opacity = '0';
          this._bgSwapTimer = null;
        }, 980);
      }
    }
    if (this.motes && this.motes.userData.motes) {
      const moteTint = new THREE.Color(0xffffff).lerp(new THREE.Color(accent || botHex), 0.28);
      this.motes.userData.motes.uniforms.uColor.value.copy(moteTint);
    }
    if (this.starfield) {
      const cTop = new THREE.Color(topHex);
      const lum = cTop.r * 0.299 + cTop.g * 0.587 + cTop.b * 0.114;
      const mode = ambientMode || (this.currentLevel && this.currentLevel.ambientMode);
      this.starfield.visible = lum < 0.48 || mode === 'celestial' || mode === 'mystic';
    }
  }

  shiftAtmosphere({ skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode } = {}) {
    if (skyTop || skyBottom || ambientMode) {
      const theme = (this.currentLevel && this.currentLevel.theme) || {};
      this._applySkyAndMotes({
        skyTop: skyTop || theme.skyTop,
        skyBottom: skyBottom || theme.skyBottom,
        accent: theme.accent,
        ambientMode
      });
    }
    if (haze !== undefined || skyBottom !== undefined || hazeAmount !== undefined) {
      setAtmosphere({
        color: haze || skyBottom,
        amount: hazeAmount
      });
    }
    if (ambientFreq !== undefined || ambientMode !== undefined) {
      sound.startAmbient(
        ambientFreq !== undefined ? ambientFreq : (this.currentLevel && this.currentLevel.ambientFreq) || 146.83,
        ambientMode || (this.currentLevel && this.currentLevel.ambientMode) || 'lydian'
      );
    }
  }

  reframe(opts = {}, duration = 850) {
    if (!this.builder) return;
    const { target, zoom } = this.computeFrame(opts);
    this.cameraZoom = zoom;
    this.flyCameraTo(target, zoom, duration);
  }

  setActImmediate(actId) {
    if (!this.builder || !this.builder.acts) return;
    this.activeAct = actId || 0;
    for (const [id, act] of this.builder.acts) {
      const active = !this.activeAct || id === this.activeAct;
      act.group.visible = active;
      act.group.userData.noFrame = !active;
      act.group.userData.pickDisabled = !active;
      act.group.position.set(0, 0, 0);
      act.group.traverse(o => {
        if (o.userData && o.userData.isSea) o.visible = true;
      });
      if (active) {
        act.group.updateMatrixWorld(true);
        for (const t of act.terrains) t.syncNodes();
        for (const m of act.mechanisms) m.updateNodes();
      }
    }
    this.builder.graph.setActiveAct(this.activeAct);
    this._pickerMap = null;
    this._pickerList = null;
    this.activeMechanism = null;
    this.hoveredPicker = null;
    if (this.highlight) this.highlight.visible = false;
  }

  transitionAct({
    fromAct, toAct, entryNodeId,
    title = '', subtitle = '',
    skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode,
    frameOpts = {}, onComplete = null
  }) {
    if (!this.builder || !this.builder.acts) return;
    const prev = fromAct ? this.builder.acts.get(fromAct) : null;
    const next = this.builder.acts.get(toAct);
    if (!next) return;

    const gen = this._levelGen;
    this.inputLocked = true;
    this.hoveredPicker = null;
    if (this.highlight) this.highlight.visible = false;
    this.ida.stopImmediate();
    sound.playActTransition();

    const exitDoor = this.builder.portalDoors.find(
      d => d.tileId === this.ida.currentTileId && (!fromAct || !d.act || d.act === fromAct)
    );
    const entryDoor = this.builder.portalDoors.find(
      d => d.tileId === entryNodeId && (!toAct || !d.act || d.act === toAct)
    );
    const exitInto = exitDoor && exitDoor.intoArch ? exitDoor.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
    const entryInto = entryDoor && entryDoor.intoArch ? entryDoor.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
    if (entryDoor && entryDoor.object && entryDoor.object.userData && entryDoor.object.userData.setActive) {
      entryDoor.object.userData.setActive(true, false);
    }

    const startSlide = () => {
      if (gen !== this._levelGen || !this.builder) return;

      this.ida.group.visible = false;
      if (prev) prev.group.userData.noFrame = true;
      next.group.visible = true;
      next.group.userData.noFrame = false;
      next.group.userData.pickDisabled = false;
      next.group.position.set(0, 0, 0);
      next.group.updateMatrixWorld(true);

      this.activeAct = toAct;
      this.builder.graph.setActiveAct(toAct);
      this._pickerMap = null;
      this._pickerList = null;
      this.activeMechanism = null;

      for (const t of next.terrains) t.syncNodes();
      for (const m of next.mechanisms) m.updateNodes();
      this.builder.graph.refresh();

      const { target: targetCam, zoom: targetZoom } = this.computeFrame(frameOpts);
      this.cameraZoom = targetZoom;

      const aspect = window.innerWidth / window.innerHeight;
      const curZoom = this.camera.zoom || 1;
      const destZoom = FRUSTUM / (targetZoom || FRUSTUM);
      const viewW = Math.max((FRUSTUM * aspect) / curZoom, (FRUSTUM * aspect) / destZoom);
      const slideDist = Math.max(26, viewW * 1.18);

      const prevSea = prev ? prev.group.children.find(c => c.userData && c.userData.isSea) : null;
      const nextSea = next.group.children.find(c => c.userData && c.userData.isSea);
      const prevSeaSaved = prevSea ? {
        x: prevSea.position.x,
        y: prevSea.position.y,
        z: prevSea.position.z,
        deep: prevSea.userData.waterMat.uniforms.uDeep.value.clone(),
        shallow: prevSea.userData.waterMat.uniforms.uShallow.value.clone()
      } : null;
      const nextSeaTarget = nextSea ? {
        y: nextSea.position.y,
        deep: nextSea.userData.waterMat.uniforms.uDeep.value.clone(),
        shallow: nextSea.userData.waterMat.uniforms.uShallow.value.clone()
      } : null;

      if (prevSea && nextSea) nextSea.visible = false;

      next.group.position.copy(CAM_RIGHT).multiplyScalar(slideDist);
      next.group.updateMatrixWorld(true);

      const entryPos = this.builder.graph.pos(entryNodeId);
      if (entryPos) {
        this.ida.setPosition(
          entryPos.x + next.group.position.x,
          entryPos.y + next.group.position.y,
          entryPos.z + next.group.position.z
        );
        this.ida.currentTileId = entryNodeId;
        this.syncMechanismHandles(false);
      }

      this.shiftAtmosphere({ skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode });
      this.flyCameraTo(targetCam, targetZoom, 1020);

      const slideObj = { p: 0 };
      new TWEEN.Tween(slideObj)
        .to({ p: 1 }, 1020)
        .easing(TWEEN.Easing.Cubic.InOut)
        .onUpdate(() => {
          if (gen !== this._levelGen) return;
          if (prev) {
            prev.group.position.copy(CAM_RIGHT).multiplyScalar(-slideDist * slideObj.p);
          }
          next.group.position.copy(CAM_RIGHT).multiplyScalar(slideDist * (1 - slideObj.p));

          if (prevSea && prevSeaSaved) {
            prevSea.position.x = prevSeaSaved.x - (prev ? prev.group.position.x : 0);
            prevSea.position.z = prevSeaSaved.z - (prev ? prev.group.position.z : 0);
            if (nextSeaTarget) {
              prevSea.position.y = THREE.MathUtils.lerp(prevSeaSaved.y, nextSeaTarget.y, slideObj.p);
              prevSea.userData.waterMat.uniforms.uDeep.value.copy(prevSeaSaved.deep).lerp(nextSeaTarget.deep, slideObj.p);
              prevSea.userData.waterMat.uniforms.uShallow.value.copy(prevSeaSaved.shallow).lerp(nextSeaTarget.shallow, slideObj.p);
            }
          }
        })
        .onComplete(() => {
          if (gen !== this._levelGen || !this.builder) return;
          if (prevSea && prevSeaSaved) {
            prevSea.position.set(prevSeaSaved.x, prevSeaSaved.y, prevSeaSaved.z);
            prevSea.userData.waterMat.uniforms.uDeep.value.copy(prevSeaSaved.deep);
            prevSea.userData.waterMat.uniforms.uShallow.value.copy(prevSeaSaved.shallow);
          }
          if (nextSea) nextSea.visible = true;
          if (prev) {
            prev.group.visible = false;
            prev.group.userData.noFrame = true;
            prev.group.userData.pickDisabled = true;
            prev.group.position.set(0, 0, 0);
          }
          next.group.position.set(0, 0, 0);
          next.group.updateMatrixWorld(true);
          for (const t of next.terrains) t.syncNodes();
          for (const m of next.mechanisms) m.updateNodes();
          this.builder.graph.refresh();

          const finalPos = this.builder.graph.pos(entryNodeId);
          if (finalPos) {
            const emergeStart = finalPos.clone().addScaledVector(entryInto, 0.92);
            const doorColor = (entryDoor && entryDoor.object && entryDoor.object.userData && entryDoor.object.userData.doorColor) || 0xffd54f;
            this.ida.setPosition(emergeStart.x, emergeStart.y, emergeStart.z);
            this.ida.currentTileId = entryNodeId;
            this.ida.group.rotation.set(0, Math.atan2(-entryInto.x, -entryInto.z), 0);
            this.ida.group.scale.setScalar(0.18);
            this.ida.group.visible = true;
            this.spawnPulse(finalPos, doorColor);

            const emergeObj = { t: 0 };
            new TWEEN.Tween(emergeObj)
              .to({ t: 1 }, 360)
              .easing(TWEEN.Easing.Cubic.Out)
              .onUpdate(() => {
                if (gen !== this._levelGen) return;
                this.ida.group.position.lerpVectors(emergeStart, finalPos, emergeObj.t);
                this.ida.group.position.y += Math.sin(emergeObj.t * Math.PI) * 0.04;
                this.ida.group.scale.setScalar(THREE.MathUtils.lerp(0.18, 0.84, emergeObj.t));
              })
              .onComplete(() => {
                if (gen !== this._levelGen) return;
                this.ida.setPosition(finalPos.x, finalPos.y, finalPos.z);
                this.ida.group.scale.setScalar(0.84);
                if (entryDoor && entryDoor.object && entryDoor.object.userData && entryDoor.object.userData.setActive) {
                  entryDoor.object.userData.setActive(false, true);
                }
                this.inputLocked = false;
                this.syncMechanismHandles(false);
                this.announceIda({ rings: 2, pillar: false });
                sound.playRotateSnap();
                if (onComplete) onComplete();
              })
              .start();
          } else {
            this.ida.group.visible = true;
            this.ida.group.scale.setScalar(0.84);
            this.inputLocked = false;
            if (onComplete) onComplete();
          }
        })
        .start();
    };

    const exitPos = this.ida.group.position.clone();
    const enterPt = exitPos.clone().addScaledVector(exitInto, 0.90);
    this.ida.group.rotation.y = Math.atan2(exitInto.x, exitInto.z);
    const enterObj = { t: 0 };
    new TWEEN.Tween(enterObj)
      .to({ t: 1 }, 240)
      .easing(TWEEN.Easing.Quadratic.In)
      .onUpdate(() => {
        if (gen !== this._levelGen) return;
        this.ida.group.position.lerpVectors(exitPos, enterPt, enterObj.t);
        this.ida.group.scale.setScalar(THREE.MathUtils.lerp(0.84, 0.14, enterObj.t));
      })
      .onComplete(startSlide)
      .start();
  }

  /* -------------------------------------------------------- level load */

  /* --------------------------------------------------- run stats & UI */

  _loadRunStats() {
    try {
      const raw = globalThis.localStorage && globalThis.localStorage.getItem(RUN_STATS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
    return {};
  }

  _saveRunStats() {
    try {
      if (globalThis.localStorage) {
        globalThis.localStorage.setItem(RUN_STATS_KEY, JSON.stringify(this.runStats));
      }
    } catch {}
  }

  resetRunStats() {
    this.runStats = {};
    this._saveRunStats();
  }

  _startLevelTimer() {
    this._levelTimerStart = performance.now();
    this._levelPausedAccum = 0;
    this._pauseStartedAt = null;
  }

  pauseTimer() {
    if (this._levelTimerStart !== null && this._pauseStartedAt === null) {
      this._pauseStartedAt = performance.now();
    }
  }

  resumeTimer() {
    if (this._pauseStartedAt !== null) {
      this._levelPausedAccum += performance.now() - this._pauseStartedAt;
      this._pauseStartedAt = null;
    }
  }

  getCurrentLevelElapsedMs() {
    if (this._levelTimerStart === null) return 0;
    const end = this._pauseStartedAt !== null ? this._pauseStartedAt : performance.now();
    return Math.max(0, Math.round(end - this._levelTimerStart - this._levelPausedAccum));
  }

  _recordLevelCompletion(levelId, elapsedMs) {
    const prev = this.runStats[levelId] || {};
    const bestTimeMs = prev.bestTimeMs !== undefined ? Math.min(prev.bestTimeMs, elapsedMs) : elapsedMs;
    this.runStats[levelId] = {
      levelId,
      timeMs: elapsedMs,
      bestTimeMs,
      steps: this._levelSteps,
      interactions: this._levelInteractions,
      cleared: true
    };
    this._saveRunStats();
  }

  getRunSummary() {
    let totalTimeMs = 0;
    let totalSteps = 0;
    let totalInteractions = 0;
    let clearedCount = 0;
    let fastest = null;

    const list = levels.map(lvl => {
      const rec = this.runStats[lvl.id];
      const timeMs = rec && rec.timeMs !== undefined ? rec.timeMs : 0;
      const cleared = !!(rec && rec.cleared);
      if (cleared) {
        clearedCount++;
        totalTimeMs += timeMs;
        totalSteps += rec.steps || 0;
        totalInteractions += rec.interactions || 0;
        if (!fastest || timeMs < fastest.timeMs) {
          fastest = { id: lvl.id, title: lvl.title, timeMs };
        }
      }
      return {
        id: lvl.id,
        title: lvl.title,
        subtitle: lvl.subtitle,
        accent: (lvl.theme && lvl.theme.accent) || '#ffa726',
        timeMs,
        bestTimeMs: rec && rec.bestTimeMs !== undefined ? rec.bestTimeMs : timeMs,
        steps: rec ? (rec.steps || 0) : 0,
        interactions: rec ? (rec.interactions || 0) : 0,
        cleared
      };
    });

    return {
      levels: list,
      clearedCount,
      totalTimeMs,
      totalSteps,
      totalInteractions,
      fastest
    };
  }

  _syncOverlayState() {
    const hud = document.getElementById('ui-overlay');
    if (hud) {
      hud.classList.toggle('hidden-hud', this.isOnTitleScreen || this.curtainActive);
    }
    const titleEl = document.getElementById('title-screen');
    if (titleEl) {
      titleEl.classList.toggle('active', this.isOnTitleScreen);
    }
  }

  showTitleScreen({ loadBackdrop = false } = {}) {
    this.dismissCurtain({ silent: true });
    this.isOnTitleScreen = true;
    this.inputLocked = true;
    this.pauseTimer();
    const victoryModal = document.getElementById('victory-modal');
    const finaleModal = document.getElementById('finale-modal');
    if (victoryModal) victoryModal.classList.remove('active');
    if (finaleModal) finaleModal.classList.remove('active');
    if (loadBackdrop || !this.builder) {
      this.loadLevel(1, { showCurtain: false, isTitleShowcase: true });
    } else {
      this._titleBaseTarget.copy(this.cameraTarget);
    }
    this._syncOverlayState();
    window.dispatchEvent(new CustomEvent('titleScreenShown', { detail: { summary: this.getRunSummary() } }));
  }

  startJourney({ reset = true, levelId = 1, autoCloseMs = 0 } = {}) {
    if (reset) this.resetRunStats();
    this.isOnTitleScreen = false;
    this.loadLevel(levelId, { showCurtain: true, autoCloseMs });
  }

  showChapterCurtain(levelData, { autoCloseMs = 0, onDone = null } = {}) {
    this.dismissCurtain({ silent: true });
    const curtain = document.getElementById('chapter-curtain');
    if (!curtain) {
      this._startLevelTimer();
      if (onDone) onDone();
      return;
    }
    const numEl = document.getElementById('curtain-num');
    const titleEl = document.getElementById('curtain-title');
    const subEl = document.getElementById('curtain-sub');
    const descEl = document.getElementById('curtain-desc');
    const roman = ROMAN_NUMERALS[(levelData.id || 1) - 1] || String(levelData.id || 1);
    if (numEl) numEl.textContent = `CHAPTER ${roman}`;
    if (titleEl) titleEl.textContent = levelData.title || '';
    if (subEl) subEl.textContent = levelData.subtitle || '';
    if (descEl) descEl.textContent = levelData.description || '';
    const accent = (levelData.theme && levelData.theme.accent) || '#ffd54f';
    if (curtain.style && curtain.style.setProperty) {
      curtain.style.setProperty('--curtain-accent', accent);
    }

    this.curtainActive = true;
    this.inputLocked = true;
    this._curtainOnDone = onDone;
    this._syncOverlayState();
    curtain.classList.add('visible');

    if (autoCloseMs > 0) {
      this._curtainTimer = setTimeout(() => {
        this.dismissCurtain();
      }, autoCloseMs);
    }
  }

  dismissCurtain({ silent = false } = {}) {
    if (this._curtainTimer) {
      clearTimeout(this._curtainTimer);
      this._curtainTimer = null;
    }
    const curtain = document.getElementById('chapter-curtain');
    if (curtain) curtain.classList.remove('visible');
    const wasActive = this.curtainActive;
    this.curtainActive = false;
    const cb = this._curtainOnDone;
    this._curtainOnDone = null;
    if (!silent && wasActive) {
      if (!this.isOnTitleScreen) {
        this.inputLocked = false;
        this._startLevelTimer();
        const gen = this._levelGen;
        const t = setTimeout(() => {
          if (gen === this._levelGen && !this.isOnTitleScreen && !this.curtainActive) {
            this.announceIda();
          }
        }, 120);
        this._announceTimers.push(t);
      }
      this._syncOverlayState();
      if (cb) cb();
    }
  }

  loadLevel(levelId, { showCurtain = undefined, isTitleShowcase = false, autoCloseMs = 0 } = {}) {
    this.teardownLevel();
    this.setCanvasCursor('default');
    const gen = ++this._levelGen;
    if (!isTitleShowcase) this.isOnTitleScreen = false;

    const victoryModal = document.getElementById('victory-modal');
    const finaleModal = document.getElementById('finale-modal');
    if (victoryModal) victoryModal.classList.remove('active');
    if (finaleModal) finaleModal.classList.remove('active');

    this.builder = new Builder();
    const data = getLevelById(levelId);
    this.currentLevel = data;
    this.currentLevelIndex = levels.findIndex(l => l.id === levelId);
    this._levelSteps = 0;
    this._levelInteractions = 0;
    this._levelTimerStart = null;
    this._levelPausedAccum = 0;
    this._pauseStartedAt = null;

    const theme = data.theme || {};
    this._applySkyAndMotes({
      skyTop: theme.skyTop || '#ffe9c9',
      skyBottom: theme.skyBottom || '#ffd9a8',
      accent: theme.accent,
      ambientMode: data.ambientMode
    });
    setAtmosphere({
      color: theme.haze || theme.skyBottom || '#ffd9a8',
      near: 66,
      far: 108,
      amount: theme.hazeAmount !== undefined ? theme.hazeAmount : 0.18
    });

    const ctx = {
      game: this,
      showActBanner: () => {},
      spawnPulse: (pos, color, opts) => this.spawnPulse(pos, color, opts),
      shiftAtmosphere: (opts) => this.shiftAtmosphere(opts),
      reframe: (opts, duration) => this.reframe(opts, duration),
      focusCamera: (target, zoom, duration) => this.flyCameraTo(target, zoom, duration),
      setActImmediate: (actId) => this.setActImmediate(actId),
      transitionAct: (opts) => this.transitionAct(opts)
    };

    this.builder._live = false;
    this.builder.onUnlockCue = (worldPos) => this.spawnPulse(worldPos, 0xffd54f, { radius: 0.44, faceCam: true });
    this.levelRuntime = data.build(this.builder, ctx) || {};
    this.builder.terrains.forEach(t => t.build());
    this.builder.bindPortalPickers();
    if (this.levelRuntime.initialAct) {
      this.setActImmediate(this.levelRuntime.initialAct);
    }
    this.builder.graph.refresh();
    this.builder._live = true;

    // Collect any water shaders for automatic time updates
    this.builder.group.traverse(o => {
      if (o.userData && o.userData.waterMat) {
        this.builder.waterMeshes.push(o.userData.waterMat);
      }
    });

    const problems = this.builder.validate();
    if (problems.length) {
      console.warn(`[level ${levelId}] ${problems.length} interpenetration issue(s):`);
      problems.slice(0, 24).forEach(p => console.warn('  ' + p));
    }
    this.clipReport = problems;

    this._pickerMap = null;
    this._pickerList = null;
    this.scene.add(this.builder.group);

    // Ida starts on the start node
    const startPos = this.builder.graph.pos(this.levelRuntime.startNodeId);
    if (startPos) {
      this.ida.group.visible = true;
      this.ida.group.scale.setScalar(0.84);
      this.ida.setPosition(startPos.x, startPos.y, startPos.z);
      this.ida.currentTileId = this.levelRuntime.startNodeId;
      this.orientIdaToStart(this.levelRuntime.startNodeId);
      this.syncMechanismHandles(false);
      this._wasRiding = false;
      this._riderOwner = null;
      this._riderLastAngle = null;
    }

    this.cameraTarget.copy(this.levelRuntime.cameraTarget || new THREE.Vector3(0, 1, 0));
    this.cameraZoom = this.levelRuntime.cameraZoom || FRUSTUM;
    this.frameLevel(this.levelRuntime.frame || {});
    this._titleBaseTarget.copy(this.cameraTarget);
    const settleTarget = this.cameraTarget.clone();
    const settleZoom = this.cameraZoom;
    this.flyCameraTo(settleTarget, settleZoom * 1.05, 0);
    if (gen === this._levelGen) {
      this.flyCameraTo(settleTarget, settleZoom, 520);
    }

    sound.startAmbient(data.ambientFreq || 146.83, data.ambientMode || 'lydian');

    const hasCurtainDom = !!document.getElementById('chapter-curtain');
    const shouldShowCurtain = showCurtain !== undefined
      ? (!!showCurtain && hasCurtainDom)
      : (!isTitleShowcase && !this.isOnTitleScreen && hasCurtainDom);

    if (isTitleShowcase) {
      this.inputLocked = true;
      this._syncOverlayState();
    } else if (shouldShowCurtain) {
      this.showChapterCurtain(data, { autoCloseMs });
    } else {
      this.inputLocked = false;
      this._startLevelTimer();
      this._syncOverlayState();
      const t = setTimeout(() => {
        if (gen === this._levelGen && !this.isOnTitleScreen && !this.curtainActive) {
          this.announceIda();
        }
      }, 140);
      this._announceTimers.push(t);
    }

    window.dispatchEvent(new CustomEvent('levelChanged', { detail: { levelId, total: levels.length } }));
  }

  teardownLevel() {
    this._levelGen++;
    this.activeAct = 0;
    this.dismissCurtain({ silent: true });
    if (this._actBannerTimer) {
      clearTimeout(this._actBannerTimer);
      this._actBannerTimer = null;
    }
    if (this._announceTimers && this._announceTimers.length) {
      this._announceTimers.forEach(t => clearTimeout(t));
      this._announceTimers = [];
    }
    if (this.victoryTimer) {
      clearTimeout(this.victoryTimer);
      this.victoryTimer = null;
    }
    this.victoryFired = false;
    this.inputLocked = false;

    if (this._camTween) {
      this._camTween.stop();
      this._camTween = null;
    }
    if (this.ida) this.ida.stopImmediate();
    TWEEN.removeAll();

    if (this.levelRuntime && this.levelRuntime.destroy) this.levelRuntime.destroy();
    if (this.builder) {
      this.scene.remove(this.builder.group);
      this.builder.group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      for (const name of Object.keys(this.builder.palettes)) {
        const pal = this.builder.palettes[name];
        if (pal && pal.material) pal.material.dispose();
      }
    }
    this.builder = null;
    this._pickerMap = null;
    this._pickerList = null;
    this.levelRuntime = null;
    this.hoveredPicker = null;
    this.activeMechanism = null;
    this.drag = null;
    this.pendingTap = null;
    if (this.highlight) this.highlight.visible = false;
  }

  /**
   * Compute ideal isometric framing target & zoom without mutating live camera state.
   */
  computeFrame(opts = {}) {
    if (!this.builder) return { target: new THREE.Vector3(0, 0, 0), zoom: FRUSTUM };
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
        if (this.activeAct && o.userData && o.userData.act && o.userData.act !== this.activeAct) return;
        if (o.isMesh && o.geometry) {
          o.updateWorldMatrix(true, false);
          const pos = o.geometry.attributes && o.geometry.attributes.position;
          if (pos) {
            const step = Math.max(1, Math.floor(pos.count / 64));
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
      walk(this.builder.group);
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
    const aspect = window.innerWidth / window.innerHeight;
    const pad = aspect < 0.85 ? Math.min(basePad, 1.14) : basePad;
    const w = Math.max((maxR - minR) * pad, 6);
    const h = Math.max((maxU - minU) * pad, 4.6);
    const zoom = Math.min((FRUSTUM * aspect) / w, FRUSTUM / h);

    const cR = (minR + maxR) / 2;
    const cU = (minU + maxU) / 2;
    const target = right.clone().multiplyScalar(cR).addScaledVector(up, cU);
    return { target, zoom: zoom <= 0 ? FRUSTUM : FRUSTUM / zoom };
  }

  frameLevel(opts = {}) {
    if (!this.builder) return;
    const { target, zoom } = this.computeFrame(opts);
    this.cameraTarget.copy(target);
    this.cameraZoom = zoom;
    return { target, zoom };
  }

  flyCameraTo(target, zoom, duration = 650) {
    if (this._camTween) {
      this._camTween.stop();
      this._camTween = null;
    }

    const fromTarget = this.cameraTarget.clone();
    const fromZoom = this.camera.zoom;
    const toTarget = target.clone();
    const toZoom = FRUSTUM / (zoom || FRUSTUM);

    if (duration <= 0) {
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

  /* ------------------------------------------------------------ input */

  bindEvents() {
    const el = this.renderer.domElement;

    const handleResize = () => {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.left = (-FRUSTUM * aspect) / 2;
      this.camera.right = (FRUSTUM * aspect) / 2;
      this.camera.top = FRUSTUM / 2;
      this.camera.bottom = -FRUSTUM / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      if (this.builder && this.levelRuntime) {
        const frameOpts = this.levelRuntime.frame || {};
        this.frameLevel(frameOpts);
        this.flyCameraTo(this.cameraTarget, this.cameraZoom, 0);
        this._titleBaseTarget.copy(this.cameraTarget);
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));

    el.addEventListener('pointerdown', e => this.onPointerDown(e));
    el.addEventListener('pointermove', e => this.onPointerMove(e));
    el.addEventListener('pointerup', e => this.onPointerUp(e));
    el.addEventListener('pointercancel', e => this.onPointerCancel(e));
    el.addEventListener('pointerleave', () => {
      this.highlight.visible = false;
      this.setCanvasCursor('default');
    });
    el.addEventListener('touchmove', e => { e.preventDefault(); }, { passive: false });
    el.addEventListener('gesturestart', e => { e.preventDefault(); });

    window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', e => this.onKeyDown(e));
  }

  updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  setCanvasCursor(mode) {
    const el = this.renderer && this.renderer.domElement;
    if (!el) return;
    el.dataset.cursor = mode || 'default';
    if (el.style.cursor) el.style.cursor = '';
  }

  worldToScreen(vec3) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const p = vec3.clone().project(this.camera);
    return {
      x: ((p.x + 1) * 0.5) * rect.width + rect.left,
      y: ((-p.y + 1) * 0.5) * rect.height + rect.top
    };
  }

  _isPickerActive(p) {
    if (!p || !p.object) return false;
    if (this.activeAct && p.act && p.act !== this.activeAct) return false;
    if (p.object.userData && p.object.userData.pickDisabled) return false;
    if (p.kind === 'handle' && (p.object.visible === false || (p.mechanism && p.mechanism._handleHidden))) {
      return false;
    }
    // Traverse ancestors only: invisible tile hitboxes (hit.visible === false) remain pickable
    // unless their parent Terrain / Act group is hidden or pickDisabled.
    let cur = p.object.parent;
    while (cur) {
      if (cur.visible === false || (cur.userData && cur.userData.pickDisabled)) return false;
      cur = cur.parent;
    }
    return true;
  }

  _findNearbyHandle(clientX, clientY, maxDist) {
    if (!this.builder || clientX === null || clientY === null) return null;
    const wp = new THREE.Vector3();
    let best = null, bestDist = maxDist;
    for (const p of this.builder.pickers) {
      if (!this._isPickerActive(p) || p.kind !== 'handle') continue;
      if (!p.mechanism || p.mechanism.locked || p.mechanism._handleHidden) continue;
      p.object.getWorldPosition(wp);
      const sc = this.worldToScreen(wp);
      const d = Math.hypot(clientX - sc.x, clientY - sc.y);
      if (d < bestDist) {
        bestDist = d;
        best = { picker: p, distance: 0, point: wp.clone() };
      }
    }
    return best;
  }

  pickAtPointer(clientX = null, clientY = null, isTouch = false) {
    if (!this.builder) return null;
    if (!this._pickerMap) {
      this._pickerMap = new Map();
      this._pickerList = [];
      for (const p of this.builder.pickers) {
        if (!p || !p.object) continue;
        if (this.activeAct && p.act && p.act !== this.activeAct) continue;
        this._pickerMap.set(p.object, p);
        this._pickerList.push(p);
      }
    }
    const activeObjects = [];
    for (const p of this._pickerList) {
      if (this._isPickerActive(p)) activeObjects.push(p.object);
    }
    const hits = this.raycaster.intersectObjects(activeObjects, true);

    if (hits.length) {
      const topDist = hits[0].distance;
      // 1. Prefer handles only if the handle is at or near the frontmost hit (not occluded behind terrain)
      for (const h of hits) {
        if (h.distance > topDist + 0.65) break;
        let o = h.object;
        while (o && !this._pickerMap.has(o)) o = o.parent;
        const p = o ? this._pickerMap.get(o) : null;
        if (p && p.kind === 'handle') {
          return { picker: p, distance: h.distance, point: h.point };
        }
      }

      // 2. Collect unique candidate pickers along the ray in depth order
      const candidates = [];
      const seen = new Set();
      for (const h of hits) {
        let o = h.object;
        while (o && !this._pickerMap.has(o)) o = o.parent;
        const p = o ? this._pickerMap.get(o) : null;
        if (p && !seen.has(p)) {
          seen.add(p);
          candidates.push({ picker: p, distance: h.distance, point: h.point });
        }
      }

      if (candidates.length) {
        const fromId = this.ida ? this.ida.currentTileId : null;
        // Prefer a candidate tile/portal along the ray that is currently reachable (or is an interactive mechanism tile)
        for (const c of candidates) {
          const tileId = c.picker.ref && c.picker.ref.userData && c.picker.ref.userData.tileId;
          if (c.picker.kind === 'both' && tileId === fromId) return c;
          if (c.picker.kind === 'portal' && tileId === fromId && this.builder.graph.getPortalTarget(tileId)) return c;
          if (tileId && fromId && tileId !== fromId) {
            const path = this.builder.graph.findPath(fromId, tileId);
            if (path && path.length >= 2) return c;
          }
        }
        // On touch devices, if the ray hit a non-reachable static tile, check for an adjacent active handle
        if (isTouch) {
          const nearHandle = this._findNearbyHandle(clientX, clientY, 34);
          if (nearHandle) return nearHandle;
        }
        return candidates[0];
      }
    }

    // 3. Screen-space proximity assist (expanded for touch) so tapping near handles, tiles, or stairs works reliably
    if (clientX !== null && clientY !== null) {
      const nearHandle = this._findNearbyHandle(clientX, clientY, isTouch ? 46 : 26);
      if (nearHandle) return nearHandle;

      const fromId = this.ida ? this.ida.currentTileId : null;
      let bestReachable = null, bestReachDist = isTouch ? 42 : 26;
      let bestAny = null, bestAnyDist = isTouch ? 36 : 22;
      for (const p of this.builder.pickers) {
        if (!this._isPickerActive(p)) continue;
        if (p.kind !== 'tile' && p.kind !== 'both' && p.kind !== 'portal') continue;
        const tileId = p.ref && p.ref.userData && p.ref.userData.tileId;
        if (!tileId) continue;
        const pos = this.builder.graph.pos(tileId);
        if (!pos) continue;
        const sc = this.worldToScreen(pos);
        const d = Math.hypot(clientX - sc.x, clientY - sc.y);
        const portalReady = p.kind === 'portal' && tileId === fromId && !!this.builder.graph.getPortalTarget(tileId);
        if ((portalReady || (fromId && tileId !== fromId)) && d < bestReachDist) {
          const path = portalReady ? [fromId] : this.builder.graph.findPath(fromId, tileId);
          if (portalReady || (path && path.length >= 2)) {
            bestReachDist = d;
            bestReachable = { picker: p, distance: 0, point: pos };
          }
        }
        if (d < bestAnyDist) {
          bestAnyDist = d;
          bestAny = { picker: p, distance: 0, point: pos };
        }
      }
      if (bestReachable) return bestReachable;
      if (bestAny) return bestAny;
    }

    return null;
  }

  canOperateMechanism(mech) {
    if (!mech || mech.locked) return false;
    if (mech.isBlockedByRider && mech.isBlockedByRider(
      this.ida && this.ida.currentTileId,
      this.ida && this.ida.isMoving
    )) {
      return false;
    }
    return true;
  }

  onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.inputLocked) return;
    if (this.drag && this.drag.pointerId !== e.pointerId) return;
    sound.init();
    this.updatePointer(e);
    const isTouch = e.pointerType === 'touch';
    const hit = this.pickAtPointer(e.clientX, e.clientY, isTouch);

    this.drag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType || 'mouse',
      isTouch,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      picker: hit ? hit.picker : null,
      mechanism: null,
      blockedMechanism: null,
      centerScreen: null,
      accumAngle: 0,
      prevPointerAngle: null
    };

    const kind = hit ? hit.picker.kind : null;
    if (hit && (kind === 'handle' || kind === 'both')) {
      const mech = hit.picker.mechanism;
      if (mech && !mech.locked) {
        if (!this.canOperateMechanism(mech)) {
          this.drag.blockedMechanism = mech;
        } else {
          this.setActiveMechanism(mech);
          this.drag.mechanism = mech;
          const wp = new THREE.Vector3();
          mech.group.getWorldPosition(wp);
          const sc = this.worldToScreen(wp);
          this.drag.centerScreen = sc;
          const distFromCenter = Math.hypot(e.clientX - sc.x, e.clientY - sc.y);
          if (distFromCenter > (isTouch ? 14 : 18)) {
            this.drag.prevPointerAngle = Math.atan2(e.clientY - sc.y, e.clientX - sc.x);
          }
          e.preventDefault();
        }
      }
      this.pendingTap = kind === 'both' ? hit.picker.ref : null;
    } else if (hit && (kind === 'tile' || kind === 'portal')) {
      this.pendingTap = hit.picker.ref;
    } else {
      this.pendingTap = null;
    }
    if (this.renderer.domElement.setPointerCapture) {
      try { this.renderer.domElement.setPointerCapture(e.pointerId); } catch (_) {}
    }
  }

  onPointerMove(e) {
    if (this.drag && e.pointerId !== undefined && e.pointerId !== this.drag.pointerId) return;
    this.updatePointer(e);

    const dragThreshold = (this.drag && this.drag.isTouch) ? 13 : 5;

    if (this.drag && this.drag.blockedMechanism) {
      const dx = e.clientX - this.drag.startX;
      const dy = e.clientY - this.drag.startY;
      if (Math.hypot(dx, dy) > dragThreshold) {
        this.drag.moved = true;
        this.drag.blockedMechanism.shakeDenied();
        this.drag.blockedMechanism = null;
      }
      return;
    }

    if (this.drag && this.drag.mechanism) {
      const dx = e.clientX - this.drag.startX;
      const dy = e.clientY - this.drag.startY;
      const mech = this.drag.mechanism;

      if (!this.drag.moved && Math.hypot(dx, dy) > dragThreshold) {
        this.drag.moved = true;
        if (mech.beginDrag) mech.beginDrag();
      }

      if (this.drag.moved) {
        if (mech.dragMode === 'rotate') {
          const sc = this.drag.centerScreen;
          const dist = sc ? Math.hypot(e.clientX - sc.x, e.clientY - sc.y) : 0;
          const minRadius = this.drag.isTouch ? 14 : 26;
          if (sc && dist > minRadius) {
            const curAngle = Math.atan2(e.clientY - sc.y, e.clientX - sc.x);
            if (this.drag.prevPointerAngle === null) {
              this.drag.prevPointerAngle = curAngle;
            } else {
              let dAngle = curAngle - this.drag.prevPointerAngle;
              while (dAngle > Math.PI) dAngle -= Math.PI * 2;
              while (dAngle < -Math.PI) dAngle += Math.PI * 2;
              this.drag.prevPointerAngle = curAngle;
              // In isometric view (+1,+1,+1), clockwise screen rotation corresponds to -Y world rotation
              const sign = mech.axis === 'y' ? -1 : -1;
              this.drag.accumAngle += dAngle * sign;
              mech.dragBy(this.drag.accumAngle);
            }
          } else {
            mech.dragBy((dx - dy * 0.5) * (Math.PI / 135));
          }
        } else if (mech.piecewise && mech.dragByScreen) {
          const stepDx = e.clientX - this.drag.lastX;
          const stepDy = e.clientY - this.drag.lastY;
          this.drag.lastX = e.clientX;
          this.drag.lastY = e.clientY;
          mech.dragByScreen(stepDx, stepDy, v => this.worldToScreen(v));
        } else {
          // Project the mechanism's 3D translation axis onto screen pixels for 1:1 tracking
          const axis = mech.worldAxis || new THREE.Vector3(0, 1, 0);
          const wp = new THREE.Vector3();
          mech.group.getWorldPosition(wp);
          const p0 = this.worldToScreen(wp);
          const p1 = this.worldToScreen(wp.clone().add(axis));
          const sx = p1.x - p0.x, sy = p1.y - p0.y;
          const screenLenSq = sx * sx + sy * sy;
          if (screenLenSq > 1) {
            const worldDelta = (dx * sx + dy * sy) / screenLenSq;
            mech.dragBy(worldDelta);
          } else {
            mech.dragBy(-dy * 0.015);
          }
        }
        this.setCanvasCursor('grabbing');
      }
      return;
    }

    if (e.pointerType === 'touch') return;

    if (this.inputLocked) {
      if (this.highlight) this.highlight.visible = false;
      this.setCanvasCursor('default');
      return;
    }

    const hit = this.pickAtPointer(e.clientX, e.clientY, false);
    this.hoveredPicker = hit ? hit.picker : null;

    if (hit && hit.picker.mechanism) {
      this.setActiveMechanism(hit.picker.mechanism);
    }

    // Cursor + tile highlight
    let hoveringTile = false;
    if (hit && (hit.picker.kind === 'tile' || hit.picker.kind === 'both' || hit.picker.kind === 'portal')) {
      const nodeId = hit.picker.ref.userData.tileId;
      const pos = this.builder.graph.pos(nodeId);
      if (pos) {
        hoveringTile = true;
        this.highlight.position.set(pos.x, pos.y + 0.02, pos.z);
        this.highlight.visible = true;
        const accent = new THREE.Color((this.currentLevel.theme && this.currentLevel.theme.accent) || 0xffffff);
        this.highlightDisc.material.color.copy(accent);
        this.highlightRing.material.color.copy(accent);
      } else {
        this.highlight.visible = false;
      }
    } else {
      this.highlight.visible = false;
    }
    if (hit && (hit.picker.kind === 'handle' || hit.picker.kind === 'both') && hit.picker.mechanism && !hit.picker.mechanism.locked) {
      if (!this.canOperateMechanism(hit.picker.mechanism)) {
        this.setCanvasCursor(hit.picker.kind === 'handle' ? 'not-allowed' : (hoveringTile ? 'pointer' : 'not-allowed'));
      } else {
        this.setCanvasCursor('grab');
      }
    } else if (hoveringTile) {
      this.setCanvasCursor('pointer');
    } else {
      this.setCanvasCursor('default');
    }
  }

  onPointerUp(e) {
    if (!this.drag) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this.drag.pointerId) return;
    const d = this.drag;
    this.drag = null;

    if (e && e.pointerId !== undefined && this.renderer.domElement.releasePointerCapture) {
      try { this.renderer.domElement.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    this.setCanvasCursor('default');
    if (d.isTouch && this.highlight) {
      this.highlight.visible = false;
    }

    if (d.blockedMechanism) {
      const isHandle = d.picker && d.picker.kind === 'handle';
      if (!d.moved) {
        const tapId = this.pendingTap && this.pendingTap.userData && this.pendingTap.userData.tileId;
        if (isHandle || !tapId || tapId === (this.ida && this.ida.currentTileId)) {
          d.blockedMechanism.shakeDenied();
          this.pendingTap = null;
          return;
        }
        this.tapTile(tapId);
      }
      this.pendingTap = null;
      return;
    }

    if (d.mechanism) {
      const isHandle = d.picker && d.picker.kind === 'handle';
      if (!d.moved) {
        if (isHandle) {
          if (d.mechanism.step) {
            this._levelInteractions++;
            d.mechanism.step(1);
          }
        } else if (this.pendingTap) {
          const tileId = this.pendingTap.userData && this.pendingTap.userData.tileId;
          if (tileId) {
            if (tileId === this.ida.currentTileId && d.mechanism.step) {
              // Tapping the platform Ida is already standing on steps the mechanism
              this._levelInteractions++;
              d.mechanism.step(1);
            } else {
              const path = this.builder.graph.findPath(this.ida.currentTileId, tileId);
              if (path && path.length >= 2) {
                this.tapTile(tileId);
              } else if (!d.mechanism.handle && d.mechanism.step) {
                // Tapping a handleless mechanism (e.g. distant Totem or Barge) advances it
                this._levelInteractions++;
                d.mechanism.step(1);
              } else {
                this.tapTile(tileId);
              }
            }
          }
        }
      } else {
        if (d.mechanism.endDrag) {
          this._levelInteractions++;
          d.mechanism.endDrag();
        }
      }
      this.pendingTap = null;
      return;
    }

    if (d.moved) {
      this.pendingTap = null;
      return;
    }

    if (d.picker && d.picker.kind === 'handle' && d.picker.ref && d.picker.ref.step) {
      this._levelInteractions++;
      d.picker.ref.step(1);
      this.pendingTap = null;
      return;
    }

    if (this.pendingTap) {
      const nodeId = this.pendingTap.userData.tileId;
      this.tapTile(nodeId);
    }
    this.pendingTap = null;
  }

  onPointerCancel(e) {
    if (!this.drag) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this.drag.pointerId) return;
    const d = this.drag;
    this.drag = null;
    this.pendingTap = null;

    if (e && e.pointerId !== undefined && this.renderer.domElement.releasePointerCapture) {
      try { this.renderer.domElement.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    this.setCanvasCursor('default');
    if (d.isTouch && this.highlight) {
      this.highlight.visible = false;
    }
    if (d.moved && d.mechanism && d.mechanism.endDrag) {
      this._levelInteractions++;
      d.mechanism.endDrag();
    }
  }

  onKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && e.target.tagName === 'INPUT') return;

    if (this.curtainActive) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        this.dismissCurtain();
      }
      return;
    }

    if (this.isOnTitleScreen) {
      const levelModal = document.getElementById('level-modal');
      const finaleModal = document.getElementById('finale-modal');
      if (e.key === 'Escape') {
        if (levelModal && levelModal.classList.contains('active')) levelModal.classList.remove('active');
        if (finaleModal && finaleModal.classList.contains('active')) finaleModal.classList.remove('active');
      } else if ((e.key === ' ' || e.key === 'Enter') &&
          (!levelModal || !levelModal.classList.contains('active')) &&
          (!finaleModal || !finaleModal.classList.contains('active'))) {
        this.startJourney({ reset: false, levelId: 1 });
      }
      return;
    }

    switch (e.key) {
      case 'r': case 'R': this.restartLevel(); break;
      case 'm': case 'M': {
        const btn = document.getElementById('btn-mute');
        if (btn) btn.click();
        break;
      }
      case 'Escape': {
        const modal = document.getElementById('level-modal');
        if (modal) {
          const willOpen = !modal.classList.contains('active');
          modal.classList.toggle('active');
          if (willOpen) this.pauseTimer();
          else this.resumeTimer();
        }
        break;
      }
      default: break;
    }
  }

  setActiveMechanism(m) {
    if (m && !m.locked) this.activeMechanism = m;
  }

  /* ----------------------------------------------------------- walking */

  tapTile(nodeId) {
    if (!nodeId || !this.builder) return;
    if (this.inputLocked) return;

    const graph = this.builder.graph;
    if (!graph.has(nodeId)) {
      sound.playDenied();
      return;
    }

    const fromId = this.ida.currentTileId;
    const portalTarget = graph.getPortalTarget(nodeId);

    if (!this.ida.isMoving && fromId === nodeId) {
      if (portalTarget) {
        this.spawnTapRipple(nodeId);
        const steps = [fromId, portalTarget].map(id => ({ id, position: graph.pos(id).clone() }));
        let prevStepId = fromId;
        this.ida.walkPath(
          steps,
          step => {
            const prevId = prevStepId;
            prevStepId = step.id;
            this.ida.currentTileId = step.id;
            if (prevId && prevId !== step.id) {
              this._levelSteps++;
              if (this.levelRuntime.onLeaveNode) this.levelRuntime.onLeaveNode(prevId, step.id);
            }
            if (this.levelRuntime.onEnterNode) this.levelRuntime.onEnterNode(step.id, prevId);
          },
          () => {
            if (this.ida.currentTileId === this.levelRuntime.goalNodeId) {
              this.triggerVictory();
            }
          },
          graph
        );
      }
      return;
    }

    let path = graph.findPath(fromId, nodeId);
    if (!path || path.length < 2) {
      sound.playDenied();
      this.pulseHighlight(nodeId);
      return;
    }

    if (portalTarget && !graph.isPortal(path[path.length - 2], nodeId)) {
      path = [...path, portalTarget];
    }

    this.spawnTapRipple(nodeId);
    const steps = path.map(id => ({ id, position: graph.pos(id).clone() }));
    let prevStepId = fromId;
    this.ida.walkPath(
      steps,
      step => {
        const prevId = prevStepId;
        prevStepId = step.id;
        this.ida.currentTileId = step.id;
        if (prevId && prevId !== step.id) {
          this._levelSteps++;
          if (this.levelRuntime.onLeaveNode) this.levelRuntime.onLeaveNode(prevId, step.id);
        }
        if (this.levelRuntime.onEnterNode) this.levelRuntime.onEnterNode(step.id, prevId);
      },
      () => {
        if (this.ida.currentTileId === this.levelRuntime.goalNodeId) {
          this.triggerVictory();
        }
      },
      graph
    );
  }

  spawnTapRipple(nodeId) {
    if (!this.tapRipple || !this.builder) return;
    const pos = this.builder.graph.pos(nodeId);
    if (!pos) return;
    const accent = new THREE.Color((this.currentLevel && this.currentLevel.theme && this.currentLevel.theme.accent) || 0xffffff);
    this.tapRippleMat.color.copy(accent);
    this.tapRippleMat.opacity = 0.9;
    this.tapRipple.position.set(pos.x, pos.y + 0.025, pos.z);
    this.tapRipple.scale.set(0.45, 0.45, 0.45);
    this.tapRipple.visible = true;
    const obj = { s: 0.45, o: 0.9 };
    new TWEEN.Tween(obj)
      .to({ s: 1.55, o: 0 }, 420)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        this.tapRipple.scale.set(obj.s, obj.s, obj.s);
        this.tapRippleMat.opacity = obj.o;
      })
      .onComplete(() => {
        this.tapRipple.visible = false;
      })
      .start();
  }

  pulseHighlight(nodeId) {
    const pos = this.builder.graph.pos(nodeId);
    if (!pos) return;
    this.highlight.position.set(pos.x, pos.y + 0.02, pos.z);
    this.highlight.visible = true;
    new TWEEN.Tween(this.highlight.scale)
      .to({ x: 1.5, y: 1.5, z: 1.5 }, 260)
      .yoyo(true).repeat(1)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onComplete(() => { this.highlight.scale.set(1, 1, 1); })
      .start();
  }

  triggerVictory() {
    if (this.victoryFired) return;
    this.victoryFired = true;
    this.inputLocked = true;
    const elapsedMs = this.getCurrentLevelElapsedMs();
    this.pauseTimer();
    const levelId = this.currentLevel.id;
    this._recordLevelCompletion(levelId, elapsedMs);
    const isFinale = this.currentLevelIndex >= levels.length - 1;
    const summary = this.getRunSummary();
    this.ida.celebrate();
    this.victoryTimer = setTimeout(() => {
      this.victoryTimer = null;
      window.dispatchEvent(new CustomEvent('levelComplete', {
        detail: {
          levelId,
          title: this.currentLevel.title,
          subtitle: this.currentLevel.subtitle,
          elapsedMs,
          steps: this._levelSteps,
          interactions: this._levelInteractions,
          hasNext: !isFinale,
          isFinale,
          summary
        }
      }));
      this.inputLocked = false;
    }, 1450);
  }

  nextLevel() {
    if (this.currentLevelIndex + 1 < levels.length) {
      this.loadLevel(levels[this.currentLevelIndex + 1].id);
    } else {
      this.loadLevel(1);
    }
  }

  restartLevel() {
    if (this.currentLevel) this.loadLevel(this.currentLevel.id);
  }

  /* -------------------------------------------------------------- loop */

  /**
   * Glue Ida to any moving mechanism tile she is currently standing on.
   */
  syncRider() {
    if (!this.builder || !this.ida || this.ida.isMoving) {
      this._riderOwner = null;
      this._riderLastAngle = null;
      return;
    }
    const id = this.ida.currentTileId;
    if (!id) return;

    let owner = null;
    let tileEntry = null;
    for (const m of this.builder.mechanisms) {
      if (m.tiles) {
        const found = m.tiles.find(t => t.id === id);
        if (found) {
          owner = m;
          tileEntry = found;
          break;
        }
      }
    }

    if (!owner) {
      this._riderOwner = null;
      this._riderLastAngle = null;
      if (this._wasRiding) {
        this._wasRiding = false;
        this.rightIda();
      }
      return;
    }

    const p = this.builder.graph.pos(id);
    if (p) this.ida.group.position.copy(p);

    if (owner.dragMode === 'rotate' && owner.axis === 'y') {
      const curAngle = owner.group.rotation.y;
      if (this._riderOwner === owner && this._riderLastAngle !== null) {
        this.ida.group.rotation.y += (curAngle - this._riderLastAngle);
      }
      this._riderOwner = owner;
      this._riderLastAngle = curAngle;
    } else if (owner.dragMode === 'rotate' && owner.axis !== 'y' && (!tileEntry || !tileEntry.gimbal)) {
      if (owner.isBusy || owner.dragging) {
        this.ida.group.rotation.z = owner.group.rotation[owner.axis];
        this._wasRiding = true;
      } else if (this._wasRiding) {
        this._wasRiding = false;
        this.rightIda();
      }
    }
  }

  orientIdaToStart(nodeId) {
    if (!this.ida || !this.builder || !nodeId) return;
    const node = this.builder.graph.nodes.get(nodeId);
    if (!node) {
      this.ida.group.rotation.set(0, Math.PI / 4, 0);
      return;
    }
    for (const nbId of node.neighbors) {
      if (this.builder.graph.isPortal(nodeId, nbId)) continue;
      const nb = this.builder.graph.nodes.get(nbId);
      if (!nb || !this.builder.graph.isNodeActive(nb)) continue;
      const dx = nb.position.x - node.position.x;
      const dz = nb.position.z - node.position.z;
      if (Math.hypot(dx, dz) > 0.01) {
        this.ida.group.rotation.set(0, Math.atan2(dx, dz), 0);
        return;
      }
    }
    this.ida.group.rotation.set(0, Math.PI / 4, 0);
  }

  announceIda({ rings = 3, pillar = true } = {}) {
    if (!this.ida || !this.ida.group.visible || this.isOnTitleScreen || !this.scene) return;
    const gen = this._levelGen;
    const pos = this.ida.group.position.clone();
    const accent = (this.currentLevel && this.currentLevel.theme && this.currentLevel.theme.accent) || 0xffd54f;

    this.ida.greet();

    for (let i = 0; i < rings; i++) {
      const t = setTimeout(() => {
        if (gen !== this._levelGen || this.isOnTitleScreen) return;
        const p = this.ida ? this.ida.group.position : pos;
        this.spawnPulse(p, i === 0 ? 0xfff4d6 : accent, { radius: 0.58, duration: 900 });
      }, i * 280);
      this._announceTimers.push(t);
    }

    if (pillar) {
      const geom = new THREE.CylinderGeometry(0.32, 0.16, 2.2, 16, 1, true);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff8e6,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const beam = new THREE.Mesh(geom, mat);
      beam.position.copy(pos);
      beam.position.y += 1.1;
      beam.renderOrder = 4;
      this.scene.add(beam);

      const obj = { op: 0.28, s: 1.0 };
      new TWEEN.Tween(obj)
        .to({ op: 0, s: 1.35 }, 1400)
        .easing(TWEEN.Easing.Cubic.Out)
        .onUpdate(() => {
          mat.opacity = obj.op;
          beam.scale.set(obj.s, 1, obj.s);
        })
        .onComplete(() => {
          this.scene.remove(beam);
          geom.dispose();
          mat.dispose();
        })
        .start();
    }
  }

  syncMechanismHandles(animate = true) {
    if (!this.builder || !this.ida) return;
    const tileId = this.ida.currentTileId;
    for (const m of this.builder.mechanisms) {
      if (!m || !m.setRiderBlocked) continue;
      const standingOnThis = !!(tileId && m.noRiderMove && m.tiles && m.tiles.some(t => t.id === tileId));
      m.setRiderBlocked(standingOnThis, { animate });
    }
  }

  rightIda(duration = 320) {
    const obj = { z: this.ida.group.rotation.z };
    if (Math.abs(obj.z) < 1e-3) { this.ida.group.rotation.z = 0; return; }
    new TWEEN.Tween(obj)
      .to({ z: 0 }, duration)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onUpdate(() => { this.ida.group.rotation.z = obj.z; })
      .start();
  }

  animate() {
    requestAnimationFrame(this.animate);
    const dt = this.clock.getDelta();
    const t = this.clock.elapsedTime;
    TWEEN.update();
    updateSharedTime(t);

    if (this.motes && this.motes.userData.motes) {
      this.motes.userData.motes.uniforms.uTime.value = t;
    }
    if (this.starfield && this.starfield.visible && this.starfield.userData.motes) {
      this.starfield.userData.motes.uniforms.uTime.value = t * 0.6;
    }
    if (this.builder) {
      for (const m of this.builder.mechanisms) {
        if (m.update) m.update();
      }
      for (const fn of this.builder.animators) {
        fn(t);
      }
      for (const wm of this.builder.waterMeshes) {
        wm.uniforms.uTime.value = t;
        if (wm.uniforms.uCenter) {
          wm.uniforms.uCenter.value.set(this.cameraTarget.x, this.cameraTarget.z);
        }
      }
    }
    if (this.levelRuntime && this.levelRuntime.update) {
      this.levelRuntime.update(t, dt);
    }
    this.syncRider();
    this.syncMechanismHandles(true);
    if (this.ida) {
      this.ida.update(t, dt);
    }

    if (this.inputLocked && this.highlight) {
      this.highlight.visible = false;
    }
    if (this.highlight && this.highlight.visible) {
      const s = 1 + Math.sin(t * 4) * 0.06;
      this.highlightRing.scale.set(s, 1, s);
    }

    if (this.isOnTitleScreen && !this._camTween) {
      const drift = CAM_RIGHT.clone().multiplyScalar(Math.sin(t * 0.35) * 0.28);
      this.cameraTarget.copy(this._titleBaseTarget).add(drift);
      this.camera.position.copy(this.cameraTarget).addScaledVector(CAM_DIR, 80);
      this.camera.lookAt(this.cameraTarget);
    }

    updateCameraPosition(this.camera);
    this.renderer.render(this.scene, this.camera);
  }
}
