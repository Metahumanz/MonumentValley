import { reducedMotion } from '../systems/Motion.js';
// Level lifecycle, walking orchestration, victory, and subtree disposal.

import { Builder } from '../core/builder.js';
import { setAtmosphere } from '../core/materials.js';
import { getLevelById, levels } from '../levels/registry.js';
import { ActDirector } from './ActDirector.js';
import { CAM_DIR, FRUSTUM } from './CameraRig.js';

/**
 * Dispose all geometries, non-shared materials, and attached textures under a Three.js root.
 */
export function disposeSubtree(root, { keep = new Set() } = {}) {
  if (!root) return;
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();

  root.traverse((o) => {
    if (o.geometry) geos.add(o.geometry);
    const list = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of list) {
      if (!m || keep.has(m) || (m.userData && m.userData.shared)) continue;
      mats.add(m);
      for (const k of ['map', 'normalMap', 'alphaMap']) {
        if (m[k]) texs.add(m[k]);
      }
    }
  });

  geos.forEach(g => g.dispose());
  mats.forEach(m => m.dispose());
  texs.forEach(t => t.dispose());
}

/**
 * Narrow, frozen LevelContext exposed to level modules.
 */
export function createLevelContext({ effects, cameraRig, acts }) {
  return Object.freeze({
    spawnPulse: effects.spawnPulse,
    reframe: cameraRig.reframe,
    shiftAtmosphere: cameraRig.shiftAtmosphere,
    transitionAct: acts.transition
  });
}

export class LevelFlow {
  constructor({ scene, ida, cameraRig, picker, input, runStats, effects = {}, callbacks = {}, sound } = {}) {
    Object.assign(this, { scene, ida, cameraRig, picker, input, runStats, effects, callbacks, sound });
    this.transients = new THREE.Group();
    this.scene.add(this.transients);
    this.builder = null;
    this.currentLevel = null;
    this.currentLevelIndex = 0;
    this.levelRuntime = null;
    this.activeAct = 0;
    this.clipReport = [];
    this._levelGen = 0;
    this._announceTimers = [];
    this.victoryFired = false;
    this.victoryTimer = null;
    this.actDirector = new ActDirector({ flow: this, ida, cameraRig, picker, input, effects, callbacks, sound });
  }

  clearAnnounceTimers() {
    if (this._announceTimers.length) {
      this._announceTimers.forEach(t => clearTimeout(t));
      this._announceTimers = [];
    }
  }

  spawnPulse(worldPos, color = 0xffd54f, { radius = 0.52, faceCam = false, duration = 640 } = {}) {
    if (!worldPos || !this.scene || reducedMotion()) return;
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
    this.transients.add(mesh);

    const obj = { s: 0.38, op: 0.88 };
    new TWEEN.Tween(obj)
      .to({ s: 2.25, op: 0 }, duration)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        mesh.scale.setScalar(obj.s);
        mat.opacity = obj.op;
      })
      .onComplete(() => {
        this.transients.remove(mesh);
        geom.dispose();
        mat.dispose();
      })
      .start();
  }

  announceIda({ rings = 3, pillar = true } = {}) {
    if (!this.ida || !this.ida.group.visible || this.callbacks.isOnTitleScreen() || !this.scene) return;
    const gen = this._levelGen;
    const pos = this.ida.group.position.clone();
    const accent = (this.currentLevel && this.currentLevel.theme && this.currentLevel.theme.accent) || 0xffd54f;

    if (reducedMotion()) return;
    this.ida.greet();

    for (let i = 0; i < rings; i++) {
      const t = setTimeout(() => {
        if (gen !== this._levelGen || this.callbacks.isOnTitleScreen()) return;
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
      this.transients.add(beam);

      const obj = { op: 0.28, s: 1.0 };
      new TWEEN.Tween(obj)
        .to({ op: 0, s: 1.35 }, 1400)
        .easing(TWEEN.Easing.Cubic.Out)
        .onUpdate(() => {
          mat.opacity = obj.op;
          beam.scale.set(obj.s, 1, obj.s);
        })
        .onComplete(() => {
          this.transients.remove(beam);
          geom.dispose();
          mat.dispose();
        })
        .start();
    }
  }

  scheduleAnnounce(delayMs) {
    const gen = this._levelGen;
    const t = setTimeout(() => {
      if (gen === this._levelGen && !this.callbacks.isOnTitleScreen() && !this.callbacks.isCurtainActive()) {
        this.announceIda();
      }
    }, delayMs);
    this._announceTimers.push(t);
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

  setActImmediate(actId) {
    this.actDirector.setActImmediate(actId);
  }

  transitionAct(opts) {
    this.actDirector.transitionAct(opts);
  }

  loadLevel(levelId, { showCurtain = undefined, isTitleShowcase = false, autoCloseMs = 0 } = {}) {
    if (!levels.some(l => l.id === levelId)) return;
    this.teardownLevel();
    this.input.setCanvasCursor('default');
    const gen = ++this._levelGen;
    if (!isTitleShowcase) this.callbacks.setOnTitleScreen(false);
    this.callbacks.closeResultModals();

    this.builder = new Builder();
    const data = getLevelById(levelId);
    this.currentLevel = data;
    this.currentLevelIndex = levels.findIndex(l => l.id === levelId);
    this.runStats.resetLevelCounters();

    const theme = data.theme || {};
    this.cameraRig.applySkyAndMotes({
      skyTop: theme.skyTop || '#ffe9c9',
      skyBottom: theme.skyBottom || '#ffd9a8',
      accent: theme.accent,
      ambientMode: data.ambientMode
    }, data);
    setAtmosphere({
      color: theme.haze || theme.skyBottom || '#ffd9a8',
      near: 66,
      far: 108,
      amount: theme.hazeAmount !== undefined ? theme.hazeAmount : 0.18
    });

    const ctx = createLevelContext({
      effects: {
        spawnPulse: (pos, color, opts) => this.spawnPulse(pos, color, opts)
      },
      cameraRig: {
        reframe: (opts, duration) => this.cameraRig.reframe(this.builder, this.activeAct, opts, duration),
        shiftAtmosphere: (opts) => this.cameraRig.shiftAtmosphere(opts, this.currentLevel)
      },
      acts: {
        transition: (opts) => this.transitionAct(opts)
      }
    });

    this.builder._live = false;
    this.builder.onDock = pos => this.spawnPulse(pos, 0xffeba0, { radius: .32, duration: 380 });
    this.builder.onUnlockCue = (worldPos) => this.spawnPulse(worldPos, 0xffd54f, { radius: 0.44, faceCam: true });
    this.levelRuntime = data.build(this.builder, ctx) || {};
    this.builder.terrains.forEach(t => t.build());
    this.builder.bindPortalPickers();
    if (this.levelRuntime.initialAct) {
      this.setActImmediate(this.levelRuntime.initialAct);
    }
    this.builder.graph.refresh();
    this.builder._live = true;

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

    this.picker.invalidateCache();
    this.scene.add(this.builder.group);

    const startPos = this.builder.graph.pos(this.levelRuntime.startNodeId);
    if (startPos) {
      this.ida.group.visible = true;
      this.ida.group.scale.setScalar(0.84);
      this.ida.setPosition(startPos.x, startPos.y, startPos.z);
      this.ida.currentTileId = this.levelRuntime.startNodeId;
      this.orientIdaToStart(this.levelRuntime.startNodeId);
      this.input.syncMechanismHandles(false);
      this.input.resetRider();
    }

    this.cameraRig.cameraTarget.copy(this.levelRuntime.cameraTarget || new THREE.Vector3(0, 1, 0));
    this.cameraRig.cameraZoom = this.levelRuntime.cameraZoom || FRUSTUM;
    this.cameraRig.frameLevel(this.builder, this.activeAct, this.levelRuntime.frame || {});
    this.cameraRig.saveTitleBaseTarget();
    const settleTarget = this.cameraRig.cameraTarget.clone();
    const settleZoom = this.cameraRig.cameraZoom;
    this.cameraRig.flyCameraTo(settleTarget, settleZoom * 1.05, 0);
    if (gen === this._levelGen) {
      this.cameraRig.flyCameraTo(settleTarget, settleZoom, 520);
    }

    if (this.sound) {
      this.sound.startAmbient(data.ambientFreq || 146.83, data.ambientMode || 'lydian');
    }

    const hasCurtainDom = this.callbacks.hasCurtainDom();
    const shouldShowCurtain = showCurtain !== undefined
      ? (!!showCurtain && hasCurtainDom)
      : (!isTitleShowcase && !this.callbacks.isOnTitleScreen() && hasCurtainDom);

    if (isTitleShowcase) {
      this.callbacks.setInputLocked(true);
      this.callbacks.syncOverlay();
    } else if (shouldShowCurtain) {
      this.callbacks.showCurtain(data, { autoCloseMs });
    } else {
      this.callbacks.setInputLocked(false);
      this.runStats.startTimer();
      this.callbacks.syncOverlay();
      this.scheduleAnnounce(140);
    }

    this.callbacks.emit('levelChanged', { levelId, total: levels.length });
  }

  teardownLevel() {
    this._levelGen++;
    this.activeAct = 0;
    this.callbacks.dismissCurtain({ silent: true });
    this.clearAnnounceTimers();
    if (this.victoryTimer) {
      clearTimeout(this.victoryTimer);
      this.victoryTimer = null;
    }
    this.victoryFired = false;
    this.callbacks.setInputLocked(false);

    this.cameraRig.stopTween();
    if (this.ida) this.ida.stopImmediate();
    TWEEN.removeAll();
    disposeSubtree(this.transients);
    this.transients.clear();
    this.effects.resetFeedback?.();

    if (this.levelRuntime && this.levelRuntime.destroy) this.levelRuntime.destroy();
    if (this.builder) {
      this.scene.remove(this.builder.group);
      disposeSubtree(this.builder.group);
      for (const name of Object.keys(this.builder.palettes)) {
        const pal = this.builder.palettes[name];
        if (pal && pal.material) pal.material.dispose();
      }
    }

    this.builder = null;
    this.picker.invalidateCache();
    this.levelRuntime = null;
    this.input.resetPointerState();
    if (this.effects.clearHighlight) this.effects.clearHighlight();
  }

  tapTile(nodeId) {
    if (!nodeId || !this.builder) return;
    if (this.victoryFired || this.callbacks.isInputLocked()) return;

    const graph = this.builder.graph;
    if (!graph.has(nodeId)) {
      if (this.sound) this.sound.playDenied();
      return;
    }

    const fromId = this.ida.currentTileId;
    const portalTarget = graph.getPortalTarget(nodeId);

    const runWalk = (pathIds) => {
      if (this.effects.spawnTapRipple) this.effects.spawnTapRipple(nodeId);
      const steps = pathIds.map(id => ({ id, position: graph.pos(id).clone() }));
      this.ida.walkPath(
        steps,
        (step, prevId) => {
          this.ida.currentTileId = step.id;
          if (prevId && prevId !== step.id) {
            this.runStats.recordStep();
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
    };

    if (!this.ida.isMoving && fromId === nodeId) {
      if (portalTarget) runWalk([fromId, portalTarget]);
      return;
    }

    let path = graph.findPath(fromId, nodeId);
    if (!path || path.length < 2) {
      if (this.sound) this.sound.playDenied();
      if (this.effects.pulseHighlight) this.effects.pulseHighlight(nodeId);
      return;
    }

    if (portalTarget && !graph.isPortal(path[path.length - 2], nodeId)) {
      path = [...path, portalTarget];
    }

    runWalk(path);
  }

  get allCleared() {
    return this.runStats.getSummary().clearedCount === levels.length;
  }

  triggerVictory() {
    if (this.victoryFired) return;
    this.victoryFired = true;
    this.callbacks.setInputLocked(true);
    const elapsedMs = this.runStats.getElapsedMs();
    this.runStats.pauseTimer();
    const levelId = this.currentLevel.id;
    this.runStats.recordCompletion(levelId, elapsedMs);
    const summary = this.runStats.getSummary();
    const isFinale = this.allCleared;
    if (reducedMotion()) {
      this.sound?.playWin();
    } else {
      this.ida.celebrate();
      this.spawnPulse(this.builder.graph.pos(this.levelRuntime.goalNodeId), 0xffed99);
    }
    this.victoryTimer = setTimeout(() => {
      this.victoryTimer = null;
      this.callbacks.emit('levelComplete', {
        levelId,
        title: this.currentLevel.title,
        subtitle: this.currentLevel.subtitle,
        elapsedMs,
        steps: this.runStats.steps,
        interactions: this.runStats.interactions,
        hasNext: this.currentLevelIndex < levels.length - 1,
        isFinale,
        summary
      });
      this.callbacks.setInputLocked(false);
    }, reducedMotion() ? 200 : 1450);
  }

  nextLevel() {
    if (this.currentLevelIndex + 1 < levels.length) {
      this.loadLevel(levels[this.currentLevelIndex + 1].id);
    } else {
      const next = this.runStats.getSummary().levels.find(l => !l.cleared);
      this.loadLevel(next?.id ?? 1);
    }
  }

  restartLevel() {
    if (this.currentLevel) this.loadLevel(this.currentLevel.id);
  }
}
