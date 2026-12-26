// Composition root: constructs core systems, manages lifecycle, and exposes the public Game API.

import { sound } from '../audio.js';
import { Ida } from '../entities.js';
import { levels } from '../levels/registry.js';
import { CameraRig } from '../systems/CameraRig.js';
import { InputController, PointerState } from '../systems/Input.js';
import { LevelFlow } from '../systems/LevelFlow.js';
import { Picker } from '../systems/Picker.js';
import { RunStats } from '../ui/RunStats.js';
import { GameLoop } from './GameLoop.js';

export class GameApp {
  constructor({ freeSelect = false, storage, container = null, screens = null, startOnTitle = false, viewport = globalThis, events = globalThis } = {}) {
    this.container = container;
    this.screens = screens;
    this._viewport = viewport;
    this._events = events;

    this.isOnTitleScreen = !!startOnTitle;
    this.inputLocked = false;
    this._fallbackCurtainActive = false;

    this.stats = new RunStats({ levels, freeSelect, storage });

    this._initStage();
    this.ida = new Ida();
    this.scene.add(this.ida.group);

    const width = (this._viewport && this._viewport.innerWidth) || 1280;
    const height = (this._viewport && this._viewport.innerHeight) || 800;
    this.cameraRig = new CameraRig({
      scene: this.scene,
      aspect: width / height,
      onSkyChange: (topHex, botHex, immediate) => {
        if (this.screens) this.screens.applySkyGradient(topHex, botHex, immediate);
      },
      sound
    });

    this.picker = new Picker({
      camera: this.cameraRig.camera,
      domElement: this.renderer.domElement
    });

    this.input = new InputController({
      domElement: this.renderer.domElement,
      picker: this.picker,
      getContext: () => ({
        builder: this.levelFlow ? this.levelFlow.builder : null,
        activeAct: this.levelFlow ? this.levelFlow.activeAct : 0,
        ida: this.ida,
        currentLevel: this.levelFlow ? this.levelFlow.currentLevel : null,
        inputLocked: this.inputLocked,
        modalOpen: !!this.screens?.levelSelectModal?.classList.contains('active'),
        rotatable: this.levelFlow ? this.levelFlow.isRotatable() : false,
        isOrbiting: this.cameraRig ? this.cameraRig.isOrbiting : false,
        camDir: this.cameraRig ? this.cameraRig.getCamDir() : null,
        isOnTitleScreen: this.isOnTitleScreen,
        curtainActive: this.curtainActive
      }),
      callbacks: {
        onTapTile: (nodeId) => this.tapTile(nodeId),
        onInteraction: () => this.stats.recordInteraction(),
        onHighlightTile: (pos, accent, nodeId) => this._showHighlight(pos, accent, nodeId),
        onClearHighlight: () => this._clearHighlight(),
        onBeginOrbit: () => {
          this.cameraRig.beginOrbit(this.builder, this.activeAct);
          this.builder?.graph?.refresh();
        },
        onDragOrbit: (deltaRad, scale) => this.cameraRig.dragOrbitBy(deltaRad, scale),
        onEndOrbit: stop => this.cameraRig.endOrbit({
          stop,
          builder: this.builder,
          activeAct: this.activeAct,
          frameOpts: (this.levelRuntime && this.levelRuntime.frame) || {},
          onSettled: (changed) => this.levelFlow.onOrbitSettled(changed)
        }),
        onCancelOrbit: () => this.cameraRig.cancelOrbit({
          builder: this.builder,
          activeAct: this.activeAct,
          frameOpts: (this.levelRuntime && this.levelRuntime.frame) || {},
          onSettled: () => this.builder?.graph?.refresh()
        }),
        onResize: (w, h) => this._handleResize(w, h),
        onRestart: () => this.restartLevel(),
        onToggleMute: () => { if (this.screens) this.screens.toggleMute(); },
        onEscape: () => { if (this.screens) this.screens.handleEscape({ isOnTitleScreen: this.isOnTitleScreen, curtainActive: this.curtainActive }); },
        onConfirm: () => { if (this.screens) this.screens.handleConfirm({ isOnTitleScreen: this.isOnTitleScreen, curtainActive: this.curtainActive }); },
        onJumpLevel: (id) => { if (this.isLevelUnlocked(id)) this.loadLevel(id); }
      },
      sound,
      win: this._viewport
    });

    this.levelFlow = new LevelFlow({
      scene: this.scene,
      ida: this.ida,
      cameraRig: this.cameraRig,
      picker: this.picker,
      input: this.input,
      runStats: this.stats,
      effects: {
        resetFeedback: () => {
          this.tapRipple.visible = false;
          this.highlight.scale.setScalar(1);
        },
        spawnTapRipple: (nodeId) => this._spawnTapRipple(nodeId),
        pulseHighlight: (nodeId) => this._spawnTapRipple(nodeId, true),
        clearHighlight: () => this._clearHighlight()
      },
      callbacks: {
        isOnTitleScreen: () => this.isOnTitleScreen,
        setOnTitleScreen: (v) => { this.isOnTitleScreen = !!v; },
        isInputLocked: () => this.inputLocked,
        setInputLocked: (v) => { this.inputLocked = !!v; },
        isCurtainActive: () => this.curtainActive,
        hasCurtainDom: () => !!(this.screens && this.screens.hasCurtainDom()),
        showCurtain: (data, opts) => this.showChapterCurtain(data, opts),
        dismissCurtain: (opts) => this.dismissCurtain(opts),
        closeResultModals: () => { if (this.screens) this.screens.closeResultModals(); },
        syncOverlay: () => this._syncOverlayState(),
        emit: (name, detail) => this._emit(name, detail)
      },
      sound
    });

    this.input.bind();
    if (this.isOnTitleScreen) {
      this.showTitleScreen({ loadBackdrop: true });
    } else {
      this.loadLevel(1);
    }

    this.loop = new GameLoop({
      onFrame: (t, dt) => this._onFrame(t, dt)
    });
    this.loop.start();
  }

  /* ------------------------------------------------- backwards-compat getters */

  get camera() { return this.cameraRig.camera; }
  get cameraTarget() { return this.cameraRig.cameraTarget; }
  get cameraZoom() { return this.cameraRig.cameraZoom; }
  set cameraZoom(v) { this.cameraRig.cameraZoom = v; }
  get currentLevel() { return this.levelFlow.currentLevel; }
  get currentLevelIndex() { return this.levelFlow.currentLevelIndex; }
  get builder() { return this.levelFlow.builder; }
  get levelRuntime() { return this.levelFlow.levelRuntime; }
  get activeAct() { return this.levelFlow.activeAct; }
  get clipReport() { return this.levelFlow.clipReport; }
  get curtainActive() { return this.screens ? this.screens.curtainActive : this._fallbackCurtainActive; }
  get runStats() { return this.stats.stats; }
  get _levelSteps() { return this.stats.steps; }
  get _levelInteractions() { return this.stats.interactions; }
  get _levelGen() { return this.levelFlow._levelGen; }

  /* --------------------------------------------------------------- stage */

  _initStage() {
    this.scene = new THREE.Scene();
    // Identity roots must not force a full hidden-act update every frame.
    this.scene.matrixAutoUpdate = false;

    const width = (this._viewport && this._viewport.innerWidth) || 1280;
    const height = (this._viewport && this._viewport.innerHeight) || 800;
    const dpr = (this._viewport && this._viewport.devicePixelRatio) || 1;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true, stencil: true, alpha: true, powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(dpr, 2));
    this.renderer.setClearColor(0x000000, 0);
    if (this.container) {
      this.container.appendChild(this.renderer.domElement);
    }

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

  _handleResize(width, height) {
    if (!width || !height) return;
    // Coordinates captured in the previous viewport cannot be reused.
    if (this.input.gesture) this.input.cancel();
    this.renderer.setSize(width, height);
    this.cameraRig.resize(width, height, {
      builder: this.levelFlow.builder,
      activeAct: this.levelFlow.activeAct,
      victoryFired: this.levelFlow.victoryFired,
      levelRuntime: this.levelFlow.levelRuntime
    });
  }

  _emit(name, detail) {
    if (this._events && this._events.dispatchEvent) {
      this._events.dispatchEvent(new CustomEvent(name, { detail }));
    }
  }

  _syncOverlayState() {
    if (this.screens) {
      this.screens.syncOverlay({
        isOnTitleScreen: this.isOnTitleScreen,
        curtainActive: this.curtainActive
      });
    }
  }

  _placeFeedback(mark, pos, node, offset) {
    const up = new THREE.Vector3(0, 1, 0);
    let normal = node?.normal || up;
    // A raised leaf may show its underside instead of its walking surface.
    if (node?.leafThickness && normal.dot(this.cameraRig.getCamDir()) < 0) {
      normal = normal.clone().negate();
      offset += node.leafThickness;
    } else if (this.builder?.tapSurfaces.length) {
      const anchor = new THREE.Vector3();
      for (const prop of this.builder.tapSurfaces) {
        if (prop.userData.act && prop.userData.act !== this.activeAct) continue;
        if (prop.getWorldPosition(anchor).distanceToSquared(pos) > .001) continue;
        const {pad,tapSurface} = prop.userData;
        // The enamel on the pad travels with it as it is pressed.
        offset += pad ? pad.position.y + .041 : tapSurface.position.y;
        break;
      }
    }
    mark.position.copy(pos).addScaledVector(normal, offset);
    mark.quaternion.setFromUnitVectors(up, normal);
  }

  _showHighlight(pos, accent, nodeId = null) {
    if (!this.highlight) return;
    this._placeFeedback(this.highlight, pos, this.builder?.graph.nodes.get(nodeId), .02);
    this.highlight.visible = true;
    const c = new THREE.Color(accent || 0xffffff);
    this.highlightDisc.material.color.copy(c);
    this.highlightRing.material.color.copy(c);
  }

  _clearHighlight() {
    if (this.highlight) this.highlight.visible = false;
  }

  _spawnTapRipple(nodeId, denied = false) {
    const node = this.builder?.graph.nodes.get(nodeId);
    if (!this.tapRipple || !node) return;
    // Touch release also sends pointerleave, clearing the hover marker.
    // Keep tap feedback independent: a refusal contracts, a walk expands.
    this._rippleTween?.stop();
    this._placeFeedback(this.tapRipple, node.position, node, .025);
    this.tapRippleMat.color.set(denied ? 0xcd4b32 : this.currentLevel?.theme?.accent || 0xffffff);
    const obj = { s: denied ? 1.06 : .45, o: .9 };
    this.tapRippleMat.opacity = obj.o;
    this.tapRipple.scale.setScalar(obj.s);
    this.tapRipple.visible = true;
    this._rippleTween = new TWEEN.Tween(obj)
      .to({ s: denied ? .18 : 1.55, o: 0 }, denied ? 340 : 420)
      .easing(denied ? TWEEN.Easing.Quadratic.In : TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        this.tapRipple.scale.setScalar(obj.s);
        this.tapRippleMat.opacity = obj.o;
      })
      .onComplete(() => {
        this.tapRipple.visible = false;
      })
      .start();
  }

  _onFrame(t, dt) {
    const builder = this.levelFlow.builder;
    const runtime = this.levelFlow.levelRuntime;
    const orbit = this.input.state === PointerState.ORBIT_SCENE ? this.cameraRig.turn : null;
    this.input.previewStop(orbit);
    let moving = this.cameraRig.isOrbiting || this.ida?.isMoving;
    if (builder) {
      const viewInfo = this.cameraRig
        ? { camDir: this.cameraRig.getCamDir(), orbitAngle: this.cameraRig.orbitAngle }
        : null;
      for (const m of builder.mechanisms) {
        moving ||= m.isBusy || m.moving || m._shaking;
        if (m.update && m.group.parent?.visible !== false) {
          m.update(viewInfo);
          m.updateHandleView?.(this.cameraRig.viewIndex);
        }
      }
      for (const fn of builder.animators) {
        fn(t);
      }
      for (const wm of builder.waterMeshes) {
        wm.uniforms.uTime.value = t * (builder.theme.breeze ?? 1);
        if (wm.uniforms.uCenter && !wm.userData.lockWaterCenter) {
          wm.uniforms.uCenter.value.set(this.cameraRig.cameraTarget.x, this.cameraRig.cameraTarget.z);
        }
      }
      if (builder.compassRings && builder.compassRings.length) {
        const orbiting = !!(this.cameraRig && this.cameraRig.isOrbiting);
        const held = this.input.gesture?.picker?.detent;
        const hovered = this.input.hoveredPicker?.detent;
        const pressingOrbit = !!(this.input.gesture && this.input.gesture.orbitScene);
        const hovering = !!(held || hovered);
        const active = orbiting || hovering || pressingOrbit;
        const alpha = 1 - Math.exp(-9.0 * Math.min(dt || 0.016, 0.05));
        const orbitAngle = this.cameraRig ? this.cameraRig.orbitAngle : 0;
        const lockedStop = orbit && this.input.gesture.snap;
        const view = orbit ? this.cameraRig.viewIndex + (lockedStop || 0) : Math.round(orbitAngle / (Math.PI / 2));
        const nearestView = ((view % 4) + 4) % 4;
        const breathe = 0.5 + 0.5 * Math.sin(t * 1.9);

        const accentColor = new THREE.Color(builder.theme.accent || 0xffd54f);
        const camDir = this.cameraRig ? this.cameraRig.getCamDir() : null;
        for (const cr of builder.compassRings) {
          if (!cr.visible || !cr.parent.visible) continue;
          const data = cr.userData.compassRing;
          if (!data) continue;
          const ready = !!lockedStop;
          if (data.updateView) {
            data.ready = ready;
            data.updateView({ camDir, active, ready, orbiting, held, hovered, pressingOrbit, nearestView, breathe, alpha, dt, accentColor, orbitAngle });
            continue;
          }
          if (ready !== !!data.ready) {
            data.ready = ready;
            data.baseTrackColor ??= data.trackMat.color.clone();
            data.baseHaloColor ??= data.haloMat.color.clone();
            if (ready) {
              data.trackMat.color.set(builder.theme.accent);
              data.haloMat.color.set(builder.theme.accent).lerp(new THREE.Color(0xffffff), .58);
            } else {
              data.trackMat.color.copy(data.baseTrackColor);
              data.haloMat.color.copy(data.baseHaloColor);
            }
          }
          const age = data.lockTime ?? 1;
          const recoil = age < 0.32 && !orbiting ? Math.exp(-14 * age) * Math.cos(36 * age) : 0;
          data.lockTime = orbiting ? 1 : Math.min(1, age + dt);
          const targetTrackOp = active ? 0.96 : 0.80;
          const targetArcOp = active ? 0.90 : (0.42 + breathe * 0.24);
          const targetHaloOp = ready ? .68 : age < 0.14 ? 0.75 : active ? 0.36 : (0.16 + breathe * 0.08);
          data.trackMat.opacity += (targetTrackOp - data.trackMat.opacity) * alpha;
          data.arcMat.opacity += (targetArcOp - data.arcMat.opacity) * alpha;
          data.haloMat.opacity += (targetHaloOp - data.haloMat.opacity) * alpha;
          if (data.innerMat) {
            const targetInnerOp = active ? 0.72 : 0.50;
            data.innerMat.opacity += (targetInnerOp - data.innerMat.opacity) * alpha;
          }
          for (let i = 0; i < data.detents.length; i++) {
            const det = data.detents[i];
            const pressed = det === held;
            const focus = pressed || det === hovered;
            const scale = focus ? 1.24 : i === nearestView ? 1.1 : 1;
            det.group.scale.setScalar(THREE.MathUtils.lerp(det.group.scale.x, scale, alpha));
            det.press = THREE.MathUtils.lerp(det.press || 0, pressed ? 0.09 : 0, alpha);
            det.grip.position.y = -Math.max(-0.04, Math.min(0.105, det.press + recoil * 0.103));
            det.capMat.color.setHex(pressed ? 0xffbb53 : focus ? 0xffffff : i === nearestView ? 0xffdd83 : 0xfff3d3);
          }
        }
      }
    }
    if (runtime && runtime.update) {
      runtime.update(t, dt, this.ida?.group.position);
    }
    this.input.syncRider();
    this.input.syncMechanismHandles(true);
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

    this.cameraRig.update(t, { isOnTitleScreen: this.isOnTitleScreen });
    this.renderer.render(this.scene, this.cameraRig.camera);
    this.input.syncHover(moving || this.inputLocked);
  }

  /* ------------------------------------------------------------ public API */

  showTitleScreen({ loadBackdrop = false } = {}) {
    // Never allow walking or delayed results to leak into the title scene.
    if (this.ida.isMoving || this.levelFlow.victoryFired || this.inputLocked) loadBackdrop = true;
    this.dismissCurtain({ silent: true });
    this.isOnTitleScreen = true;
    this.inputLocked = true;
    this.pauseTimer();
    if (this.screens) this.screens.closeResultModals();
    if (loadBackdrop || !this.builder) {
      this.loadLevel(1, { showCurtain: false, isTitleShowcase: true });
    } else {
      this.cameraRig.saveTitleBaseTarget();
    }
    this._syncOverlayState();
    this._emit('titleScreenShown', { summary: this.getRunSummary() });
  }

  startJourney({ reset = true, levelId = 1, autoCloseMs = 0 } = {}) {
    if (reset) this.resetRunStats();
    this.isOnTitleScreen = false;
    this.loadLevel(levelId, { showCurtain: true, autoCloseMs });
  }

  showChapterCurtain(levelData, { autoCloseMs = 0, onDone = null } = {}) {
    if (!this.screens || !this.screens.hasCurtainDom()) {
      this._fallbackCurtainActive = false;
      this.stats.startTimer();
      if (onDone) onDone();
      return;
    }
    this.inputLocked = true;
    this.screens.showCurtain(levelData, {
      autoCloseMs,
      onDone: () => {
        if (!this.isOnTitleScreen) {
          this.inputLocked = false;
          this.stats.startTimer();
          this.levelFlow.scheduleAnnounce(120);
        }
        this._syncOverlayState();
        if (onDone) onDone();
      }
    });
  }

  dismissCurtain({ silent = false } = {}) {
    this._fallbackCurtainActive = false;
    if (this.screens) {
      this.screens.dismissCurtain({ silent });
    }
  }

  pauseTimer() { this.stats.pauseTimer(); }
  resumeTimer() { this.stats.resumeTimer(); }
  getCurrentLevelElapsedMs() { return this.stats.getElapsedMs(); }
  resetRunStats() { this.stats.reset(); }
  getRunSummary() { return this.stats.getSummary(); }
  isLevelUnlocked(levelId) { return this.stats.isLevelUnlocked(levelId); }

  orbitScene(deltaSteps) {
    if (!this.levelFlow.isRotatable() || this.inputLocked || this.ida.isMoving || this.cameraRig.isOrbiting) return;
    this.cameraRig.stepOrbit(deltaSteps, {
      builder: this.builder,
      activeAct: this.activeAct,
      frameOpts: (this.levelRuntime && this.levelRuntime.frame) || {},
      onSettled: (changed) => this.levelFlow.onOrbitSettled(changed)
    });
  }

  loadLevel(levelId, opts = {}) { this.levelFlow.loadLevel(levelId, opts); }
  teardownLevel() { this.levelFlow.teardownLevel(); }
  restartLevel() { this.levelFlow.restartLevel(); }
  nextLevel() { this.levelFlow.nextLevel(); }
  tapTile(nodeId) { this.levelFlow.tapTile(nodeId); }
  spawnPulse(worldPos, color, opts) { this.levelFlow.spawnPulse(worldPos, color, opts); }
  transitionAct(opts) { this.levelFlow.transitionAct(opts); }
  setActImmediate(actId) { this.levelFlow.setActImmediate(actId); }
  announceIda(opts) { this.levelFlow.announceIda(opts); }

  worldToScreen(vec3) { return this.picker.worldToScreen(vec3); }
  pickAtPointer(clientX = null, clientY = null, isTouch = false) {
    return this.picker.pick({
      builder: this.builder,
      activeAct: this.activeAct,
      idaTileId: this.ida ? this.ida.currentTileId : null,
      clientX,
      clientY,
      isTouch
    });
  }

  computeFrame(opts = {}) { return this.cameraRig.computeFrame(this.builder, this.activeAct, opts); }
  reframe(opts = {}, duration = 850) { this.cameraRig.reframe(this.builder, this.activeAct, opts, duration); }
  flyCameraTo(target, zoom, duration = 650) { this.cameraRig.flyCameraTo(target, zoom, duration); }
  shiftAtmosphere(opts = {}) { this.cameraRig.shiftAtmosphere(opts, this.currentLevel); }

  syncRider() { this.input.syncRider(); }
  syncMechanismHandles(animate = true) { this.input.syncMechanismHandles(animate); }
}
