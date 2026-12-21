// Level lifecycle, walking orchestration, orbit viewpoint sync, victory, and subtree disposal.

import { prepareAlbum } from '../ui/Album.js';
import { Builder, prepareRigidParts } from '../core/builder.js';
import { setAtmosphere } from '../core/materials.js';
import { buildScenicVista } from '../core/vista.js';
import { getLevelById, levels } from '../levels/registry.js';
import { ActDirector } from './ActDirector.js';
import { FRUSTUM } from './CameraRig.js';
import { TransientEffects, disposeSubtree } from './Effects.js';

export { disposeSubtree };

/**
 * Narrow, frozen LevelContext exposed to level modules.
 */
export function createLevelContext({ effects, cameraRig, acts, occupies }) {
  return Object.freeze({
    occupies,
    spawnPulse: effects.spawnPulse,
    reframe: cameraRig.reframe,
    shiftAtmosphere: cameraRig.shiftAtmosphere,
    transitionAct: acts.transition,
    getViewIndex: cameraRig.getViewIndex
  });
}

export class LevelFlow {
  constructor({ scene, ida, cameraRig, picker, input, runStats, effects = {}, callbacks = {}, sound } = {}) {
    Object.assign(this, { scene, ida, cameraRig, picker, input, runStats, effects, callbacks, sound });
    this._fx = new TransientEffects({ scene });
    this.transients = this._fx.group;
    this.builder = null;
    this.currentLevel = null;
    this.currentLevelIndex = 0;
    this.levelRuntime = null;
    this.activeAct = 0;
    this.clipReport = [];
    this._levelGen = 0;
    this.victoryFired = false;
    this.victoryTimer = null;
    this.actDirector = new ActDirector({ flow: this, ida, cameraRig, picker, input, effects, callbacks, sound });
  }

  clearAnnounceTimers() {
    this._fx.clearTimers();
  }

  spawnPulse(worldPos, color = 0xffd54f, opts = {}) {
    this._fx.spawnPulse(worldPos, color, { ...opts, camDir: this.cameraRig.getCamDir() });
  }

  announceIda({ rings = 3, pillar = true } = {}) {
    if (!this.ida || !this.ida.group.visible || this.callbacks.isOnTitleScreen() || !this.scene) return;
    const gen = this._levelGen;
    const pos = this.ida.group.position.clone();
    const accent = (this.currentLevel && this.currentLevel.theme && this.currentLevel.theme.accent) || 0xffd54f;

    this.ida.greet();

    for (let i = 0; i < rings; i++) {
      this._fx.schedule(() => {
        if (gen !== this._levelGen || this.callbacks.isOnTitleScreen()) return;
        const p = this.ida ? this.ida.group.position : pos;
        this.spawnPulse(p, i === 0 ? 0xfff4d6 : accent, { radius: 0.58, duration: 900 });
      }, i * 280);
    }

    if (pillar) this._fx.spawnArrivalPillar(pos);
  }

  scheduleAnnounce(delayMs) {
    const gen = this._levelGen;
    this._fx.schedule(() => {
      if (gen === this._levelGen && !this.callbacks.isOnTitleScreen() && !this.callbacks.isCurtainActive()) {
        this.announceIda();
      }
    }, delayMs);
  }

  orientIdaToStart(nodeId) {
    if (!this.ida || !this.builder || !nodeId) return;
    const node = this.builder.graph.nodes.get(nodeId);
    if (!node) { this.ida.group.rotation.set(0, Math.PI / 4, 0); return; }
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

  isRotatable() {
    return !!this.levelRuntime?.rotatable && !this.levelRuntime.fixedViews?.includes(this.activeAct);
  }

  onOrbitSettled(changed) {
    if (!this.builder) return;
    this.builder.graph.refresh();
    this.sound?.playDetent(changed);
    for (const ring of this.builder.compassRings) {
      ring.userData.compassRing.lockTime = 0;
    }
    if (!changed) return;

    const graph = this.builder.graph;
    const pulsed = new Set();
    let count = 0;
    for (const [id, node] of graph.nodes) {
      if (!graph.isNodeActive(node)) continue;
      for (const nbId of node.neighbors) {
        if (graph.isPortal(id, nbId) || !graph.isLinked(id, nbId)) continue;
        const nb = graph.nodes.get(nbId);
        if (!nb || Math.abs(node.position.y - nb.position.y) < 0.9) continue;
        const key = id < nbId ? `${id}|${nbId}` : `${nbId}|${id}`;
        if (pulsed.has(key)) continue;
        pulsed.add(key);
        this.spawnPulse(node.position, 0xffd54f, { radius: 0.56, duration: 680 });
        this.spawnPulse(nb.position, 0xffd54f, { radius: 0.56, duration: 680 });
        if (++count >= 3) break;
      }
      if (count >= 3) break;
    }

    if (count > 0) {
      this.sound?.playPrismShift();
    } else {
      this.sound?.playRotateSnap();
    }
  }

  setActImmediate(actId) { this.actDirector.setActImmediate(actId); }
  transitionAct(opts) { this.actDirector.transitionAct(opts); }

  loadLevel(levelId, { showCurtain = undefined, isTitleShowcase = false, autoCloseMs = 0 } = {}) {
    if (!levels.some(l => l.id === levelId)) return;
    this.teardownLevel();
    this.input.setCanvasCursor('default');
    const gen = ++this._levelGen;
    if (!isTitleShowcase) this.callbacks.setOnTitleScreen(false);
    this.callbacks.closeResultModals();
    this.cameraRig.resetOrbit();

    const data = getLevelById(levelId);
    this.builder = new Builder(data.theme);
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
      occupies: id => this.ida.currentTileId === id || this.ida.nextTileId === id,
      effects: {
        spawnPulse: (pos, color, opts) => this.spawnPulse(pos, color, opts)
      },
      cameraRig: {
        reframe: (opts, duration) => this.cameraRig.reframe(this.builder, this.activeAct, opts, duration),
        shiftAtmosphere: (opts) => this.cameraRig.shiftAtmosphere(opts, this.currentLevel),
        getViewIndex: () => this.cameraRig.getSettledViewIndex()
      },
      acts: {
        transition: (opts) => this.transitionAct(opts)
      }
    });

    this.builder._live = false;
    this.builder.onDock = pos => this.spawnPulse(pos, 0xffeba0, { radius: 0.32, duration: 380 });
    this.builder.onUnlockCue = (worldPos) => this.spawnPulse(worldPos, 0xffd54f, { radius: 0.44, faceCam: true });
    this.levelRuntime = data.build(this.builder, ctx) || {};
    this.builder.terrains.forEach(t => t.build());
    this.builder.bindPortalPickers();
    if (this.levelRuntime.initialAct) this.setActImmediate(this.levelRuntime.initialAct);
    this.builder.graph.refresh();
    const initView = { camDir: this.cameraRig.getCamDir(), orbitAngle: this.cameraRig.orbitAngle };
    for (const m of this.builder.mechanisms) {
      if (m.update) m.update(initView);
    }
    this.builder._live = true;

    this.builder.group.traverse(o => {
      const water = o.userData?.waterMat;
      if (water) {
        if (o.userData.isSea) {
          water.uniforms.uSeaStyle.value = theme.masonry === 'star' ? 2 : theme.masonry === 'tide' ? 1 : 0;
        }
        this.builder.waterMeshes.push(water);
      }
      if (o.userData && o.userData.compassRing) this.builder.compassRings.push(o);
    });

    if(this.levelRuntime.withdraw)this.album=prepareAlbum(levels);
    const rotatable = this.isRotatable();
    this.cameraRig.setRotatable(rotatable);
    const vistaOpts = {
      theme,
      chapter: data.id,
      ambientMode: data.ambientMode,
      rotatable,
      getCamDir: () => this.cameraRig.getCamDir()
    };
    if (this.builder.acts.size > 0) {
      for (const [actId, act] of this.builder.acts) {
        const sea = act.group.children.find(c => c.userData && c.userData.isSea);
        buildScenicVista(this.builder, {
          ...vistaOpts,
          act: actId,
          parent: act.group,
          waterY: sea ? sea.position.y : -3.5
        });
      }
    } else {
      const sea = this.builder.group.children.find(c => c.userData && c.userData.isSea);
      buildScenicVista(this.builder, {
        ...vistaOpts,
        act: 0,
        parent: this.builder.group,
        waterY: sea ? sea.position.y : -3.5
      });
    }

    prepareRigidParts(this.builder.group);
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
    if (gen === this._levelGen) this.cameraRig.flyCameraTo(settleTarget, settleZoom, 520);

    this.sound?.startAmbient(data.ambientFreq || 146.83, data.ambientMode || 'lydian');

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

    this.callbacks.emit('levelChanged', {
      levelId,
      total: levels.length,
      rotatable: this.isRotatable()
    });
  }

  teardownLevel() {
    this.album?.dispose();
    this.album=null;
    this._levelGen++;
    this.activeAct = 0;
    this.callbacks.dismissCurtain({ silent: true });
    this._fx.clearTimers();
    if (this.victoryTimer) {
      clearTimeout(this.victoryTimer);
      this.victoryTimer = null;
    }
    this.victoryFired = false;
    this.callbacks.setInputLocked(false);

    this.cameraRig.stopTween();
    if (this.ida) this.ida.stopImmediate();
    TWEEN.removeAll();
    this._fx.clearAll();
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
    this.effects.clearHighlight?.();
  }

  tapTile(nodeId) {
    if (!nodeId || !this.builder) return;
    if (this.victoryFired || this.callbacks.isInputLocked() || this.cameraRig.isOrbiting) return;

    const graph = this.builder.graph;
    if (!graph.has(nodeId)) {
      this.sound?.playDenied();
      return;
    }

    const fromId = this.ida.currentTileId;
    if(this.levelRuntime.withdrawn && nodeId!==this.levelRuntime.goalNodeId)return;
    const portalTarget = graph.getPortalTarget(nodeId);

    const runWalk = (pathIds) => {
      this.sound?.playPathTap(pathIds.length - 1);
      this.effects.spawnTapRipple?.(nodeId);
      const steps = pathIds.map(id => ({ id, position: graph.pos(id).clone() }));
      this.ida.walkPath(
        steps,
        (step, prevId) => {
          this.ida.currentTileId = step.id;
          if (prevId && prevId !== step.id) {
            this.runStats.recordStep();
            this.levelRuntime.onLeaveNode?.(prevId, step.id);
          }
          this.levelRuntime.onEnterNode?.(step.id, prevId);
          const owner = graph.nodes.get(step.id)?.owner;
          if (owner?.autoStepOnBoard && graph.nodes.get(prevId)?.owner !== owner &&
              owner.tiles.some(tile => tile.id === step.id && tile.gimbal)) {
            owner.step();
          }
        },
        () => {
          if (this.ida.currentTileId === this.levelRuntime.goalNodeId) {
            this.triggerVictory();
          } else if(!this.levelRuntime.withdrawn && this.levelRuntime.lastStep?.(this.ida.currentTileId)){
            const runtime=this.levelRuntime;
            runtime.withdrawn=true;
            runtime.rotatable=false;
            this.cameraRig.setRotatable(false);
            this.callbacks.setInputLocked(true);
            this.cameraRig.frameVictory(runtime.victoryFrame,2150);
            runtime.withdraw(this.ida.currentTileId,()=>{
              if(runtime!==this.levelRuntime)return;
              this.picker.invalidateCache();
              this.callbacks.setInputLocked(false);
              this.spawnPulse(graph.pos(runtime.goalNodeId),0xffed99);
            });
          }
        },
        graph,
        () => this.cameraRig.getViewSigns()
      );
    };

    if (!this.ida.isMoving && fromId === nodeId) {
      if (portalTarget) runWalk([fromId, portalTarget]);
      return;
    }

    let path = graph.findPath(fromId, nodeId);
    if (!path || path.length < 2) {
      if(this.levelRuntime.challenge?.(fromId,nodeId,this.ida)) return;
      this.sound?.playDenied();
      this.effects.pulseHighlight?.(nodeId);
      return;
    }

    if (portalTarget && !graph.isPortal(path[path.length - 2], nodeId)) {
      path = [...path, portalTarget];
    }
    // A long tap to the altar stops one step short. The last step is intentional.
    if(!this.levelRuntime.withdrawn && nodeId===this.levelRuntime.goalNodeId &&
        path.length>2 && this.levelRuntime.lastStep?.(path.at(-2)))path.pop();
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
    const isFinale = this.allCleared;
    const summary = this.runStats.getSummary();
    const rig = this.cameraRig;
    if (this.levelRuntime.victoryFrame) {
      rig.frameVictory(this.levelRuntime.victoryFrame);
    } else if (this.builder.goalArtifact) {
      // Follow the rising crown only when its top would cross the safe edge.
      const top = this.ida.group.position.clone();
      top.y += 3.35;
      const excess = top.project(rig.camera).y - .91;
      if (excess > 0) {
        const height = FRUSTUM / rig.camera.zoom;
        const up = new THREE.Vector3().setFromMatrixColumn(rig.camera.matrixWorld, 1);
        const target = rig.cameraTarget.clone().addScaledVector(up, excess * height / 2);
        rig.flyCameraTo(target, height, 810);
      }
    }
    this.ida.celebrate(this.builder.goalArtifact);
    this.spawnPulse(this.builder.graph.pos(this.levelRuntime.goalNodeId), 0xffed99);
    const finish = () => {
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
    };
    if(this.album){
      new TWEEN.Tween({}).to({},1450).onComplete(()=>this.album?.play(finish)).start();
    }else this.victoryTimer=setTimeout(finish,1450);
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
