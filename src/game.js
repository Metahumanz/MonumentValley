// Monument Valley — game engine.
//
// Interaction model (the heart of the fix):
//   • Tap a walkable tile  → Ida path-finds there and walks.
//   • Drag a mechanism's dial / arm → it turns with your finger and snaps.
//   • Click a mechanism    → single 90° step.
//   • A / D turn the mechanism under the cursor (or the one Ida can touch);
//     they never rotate the world.

import { sound } from './audio.js';
import { Builder } from './core/builder.js';
import { Ida } from './entities.js';
import { updateSharedTime, updateCameraPosition, setAtmosphere } from './core/materials.js';
import { dustMotes } from './core/props.js';
import { getLevelById, levels } from './levels/registry.js';

const FRUSTUM = 14;
const CAM_DIR = new THREE.Vector3(1, 1, 1).normalize();

export class Game {
  constructor() {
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
    this.inputLocked = false;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.initStage();
    this.initIda();
    this.bindEvents();
    this.loadLevel(1);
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

    // Depth cue motes shared by every level
    this.motes = dustMotes(54, 22, 12, 0xffffff);
    this.motes.position.y = 1;
    this.scene.add(this.motes);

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
  }

  initIda() {
    this.ida = new Ida();
    this.scene.add(this.ida.group);
  }

  /* -------------------------------------------------------- level load */

  loadLevel(levelId) {
    this.teardownLevel();

    this.builder = new Builder();
    const data = getLevelById(levelId);
    this.currentLevel = data;
    this.currentLevelIndex = levels.findIndex(l => l.id === levelId);

    const theme = data.theme || {};
    const bg = document.getElementById('bg-gradient');
    if (bg) {
      bg.style.background = `linear-gradient(170deg, ${theme.skyTop || '#ffe9c9'} 0%, ${theme.skyBottom || '#ffd9a8'} 100%)`;
    }
    setAtmosphere({
      color: theme.haze || theme.skyBottom || '#ffd9a8',
      near: 66,
      far: 108,
      amount: theme.hazeAmount !== undefined ? theme.hazeAmount : 0.18
    });

    this.levelRuntime = data.build(this.builder) || {};
    this.builder.terrains.forEach(t => t.build());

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
      this.ida.setPosition(startPos.x, startPos.y, startPos.z);
      this.ida.currentTileId = this.levelRuntime.startNodeId;
      this.ida.isMoving = false;
      this.ida.group.rotation.set(0, 0, 0);
      this._wasRiding = false;
      this.ida.hatRig.position.y = 0.75;
    }

    this.cameraTarget.copy(this.levelRuntime.cameraTarget || new THREE.Vector3(0, 1, 0));
    this.cameraZoom = this.levelRuntime.cameraZoom || FRUSTUM;
    this.frameLevel(this.levelRuntime.frame || {});
    this.flyCameraTo(this.cameraTarget, this.cameraZoom, 0);

    sound.startAmbient(data.ambientFreq || 130.81);

    document.getElementById('level-title').textContent = data.title;
    document.getElementById('level-subtitle').textContent = data.subtitle;
    document.getElementById('level-hint').textContent = data.description;
    window.dispatchEvent(new CustomEvent('levelChanged', { detail: { levelId, total: levels.length } }));
  }

  teardownLevel() {
    if (this.levelRuntime && this.levelRuntime.destroy) this.levelRuntime.destroy();
    if (this.builder) {
      this.scene.remove(this.builder.group);
      this.builder.group.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      // Palettes are owned by the level, so their materials can go too.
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
    this.highlight.visible = false;
  }

  /**
   * Frame the level automatically: project every solid onto the isometric
   * screen axes and pick the zoom / target that fits it with padding.
   * `opts.floorY` crops the rock skirt out of the calculation so the
   * architecture stays large while the base bleeds off-screen.
   */
  frameLevel(opts = {}) {
    if (!this.builder) return;
    const dir = CAM_DIR.clone();
    const right = new THREE.Vector3(1, 0, -1).normalize();
    const up = new THREE.Vector3().crossVectors(dir, right).normalize();

    let minR = Infinity, maxR = -Infinity, minU = Infinity, maxU = -Infinity;
    const v = new THREE.Vector3();
    const floorY = opts.floorY !== undefined ? opts.floorY : -Infinity;

    // Sample real vertices (not just the world AABB corners) so tall pieces of
    // background scenery do not inflate the frame.
    const walk = (o) => {
      if (o.userData && o.userData.noFrame) return;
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

    if (!isFinite(minR) || maxR - minR < 0.5) {
      this.cameraTarget.set(0, 0, 0);
      this.cameraZoom = FRUSTUM;
      return;
    }

    const pad = opts.padding || 1.4;
    const aspect = window.innerWidth / window.innerHeight;
    const w = Math.max((maxR - minR) * pad, 6);
    const h = Math.max((maxU - minU) * pad, 4.6);
    const zoom = Math.min((FRUSTUM * aspect) / w, FRUSTUM / h);

    const cR = (minR + maxR) / 2;
    const cU = (minU + maxU) / 2;
    this.cameraTarget.copy(right).multiplyScalar(cR).addScaledVector(up, cU);
    this.cameraZoom = zoom <= 0 ? FRUSTUM : FRUSTUM / zoom;
  }

  flyCameraTo(target, zoom, duration = 650) {
    const fromPos = this.camera.position.clone();
    const fromTarget = this.cameraTarget.clone();
    const fromZoom = this.camera.zoom;
    const toZoom = FRUSTUM / (zoom || FRUSTUM);
    const toTarget = target.clone();
    const toPos = toTarget.clone().add(CAM_DIR.clone().multiplyScalar(80));

    if (duration <= 0) {
      this.camera.position.copy(toPos);
      this.camera.lookAt(toTarget);
      this.camera.zoom = toZoom;
      this.camera.updateProjectionMatrix();
      this.cameraTarget.copy(toTarget);
      updateCameraPosition(this.camera);
      return;
    }

    const o = { t: 0 };
    new TWEEN.Tween(o)
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onUpdate(() => {
        this.camera.position.lerpVectors(fromPos, toPos, o.t);
        const t = fromTarget.clone().lerp(toTarget, o.t);
        this.camera.lookAt(t);
        this.camera.zoom = THREE.MathUtils.lerp(fromZoom, toZoom, o.t);
        this.camera.updateProjectionMatrix();
      })
      .onComplete(() => {
        this.cameraTarget.copy(toTarget);
        updateCameraPosition(this.camera);
      })
      .start();
  }

  /* ------------------------------------------------------------ input */

  bindEvents() {
    const el = this.renderer.domElement;

    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / window.innerHeight;
      this.camera.left = (-FRUSTUM * aspect) / 2;
      this.camera.right = (FRUSTUM * aspect) / 2;
      this.camera.top = FRUSTUM / 2;
      this.camera.bottom = -FRUSTUM / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    el.addEventListener('pointerdown', e => this.onPointerDown(e));
    el.addEventListener('pointermove', e => this.onPointerMove(e));
    el.addEventListener('pointerup', e => this.onPointerUp(e));
    el.addEventListener('pointercancel', e => this.onPointerUp(e));
    el.addEventListener('pointerleave', () => { this.highlight.visible = false; });

    window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', e => this.onKeyDown(e));
  }

  updatePointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  pickAtPointer() {
    if (!this.builder) return null;
    if (!this._pickerMap) {
      this._pickerMap = new Map();
      this._pickerList = [];
      for (const p of this.builder.pickers) {
        this._pickerMap.set(p.object, p);
        this._pickerList.push(p.object);
      }
    }
    const hits = this.raycaster.intersectObjects(this._pickerList, true);
    if (!hits.length) return null;
    // Walk up from the hit mesh to the registered picker root.
    let o = hits[0].object;
    while (o && !this._pickerMap.has(o)) o = o.parent;
    const picker = o ? this._pickerMap.get(o) : null;
    return picker ? { picker, distance: hits[0].distance, point: hits[0].point } : null;
  }

  onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    sound.init();
    this.updatePointer(e);
    const hit = this.pickAtPointer();
    this.drag = {
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
      picker: hit ? hit.picker : null,
      mechanism: null
    };

    const kind = hit ? hit.picker.kind : null;
    if (hit && (kind === 'handle' || kind === 'both')) {
      const mech = hit.picker.mechanism;
      if (mech) {
        this.setActiveMechanism(mech);
        this.drag.mechanism = mech;
        if (mech.beginDrag) mech.beginDrag();
        e.preventDefault();
      }
      // 'both' keeps the tap so a click without drag still walks onto it.
      this.pendingTap = kind === 'both' ? hit.picker.ref : null;
    } else if (hit && kind === 'tile') {
      this.pendingTap = hit.picker.ref;
    } else {
      this.pendingTap = null;
    }
    if (this.renderer.domElement.setPointerCapture) {
      try { this.renderer.domElement.setPointerCapture(e.pointerId); } catch (_) {}
    }
  }

  onPointerMove(e) {
    this.updatePointer(e);

    if (this.drag && this.drag.mechanism) {
      const dx = e.clientX - this.drag.startX;
      const dy = e.clientY - this.drag.startY;
      if (Math.hypot(dx, dy) > 4) this.drag.moved = true;
      const mech = this.drag.mechanism;
      if (mech.dragMode === 'rotate') {
        // 190 px of travel ≈ 180° of rotation
        mech.dragBy(dx * (Math.PI / 190));
      } else {
        mech.dragBy(-dy * 0.011);
      }
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    const hit = this.pickAtPointer();
    const prev = this.hoveredPicker;
    this.hoveredPicker = hit ? hit.picker : null;

    if (hit && hit.picker.mechanism) {
      this.setActiveMechanism(hit.picker.mechanism);
    }

    // Cursor + tile highlight
    const el = this.renderer.domElement;
    let hoveringTile = false;
    if (hit && (hit.picker.kind === 'tile' || hit.picker.kind === 'both')) {
      hoveringTile = true;
      const nodeId = hit.picker.ref.userData.tileId;
      const pos = this.builder.graph.pos(nodeId);
      if (pos) {
        this.highlight.position.set(pos.x, pos.y + 0.02, pos.z);
        this.highlight.visible = true;
        const accent = new THREE.Color((this.currentLevel.theme && this.currentLevel.theme.accent) || 0xffffff);
        this.highlightDisc.material.color.copy(accent);
        this.highlightRing.material.color.copy(accent);
      }
    } else {
      this.highlight.visible = false;
    }
    if (hit && (hit.picker.kind === 'handle' || hit.picker.kind === 'both')) el.style.cursor = 'grab';
    else if (hoveringTile) el.style.cursor = 'pointer';
    else el.style.cursor = 'default';
    this._hoverChanged = prev !== this.hoveredPicker;
  }

  onPointerUp(e) {
    if (!this.drag) return;
    const d = this.drag;
    this.drag = null;

    if (d.mechanism) {
      const isHandle = d.picker && d.picker.kind === 'handle';
      if (!d.moved && isHandle) {
        // A plain click on a knob = one discrete step.
        if (d.mechanism.cancelDrag) d.mechanism.cancelDrag();
        if (d.mechanism.step) d.mechanism.step(1);
      } else {
        if (d.mechanism.endDrag) d.mechanism.endDrag();
        // A click (not a drag) on a walkable mechanism tile means "go there".
        if (!d.moved && this.pendingTap) {
          const tileId = this.pendingTap.userData && this.pendingTap.userData.tileId;
          if (tileId) this.tapTile(tileId);
        }
      }
      this.pendingTap = null;
      return;
    }

    if (d.moved) { this.pendingTap = null; return; }

    if (d.picker && d.picker.kind === 'handle') {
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

  onKeyDown(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && e.target.tagName === 'INPUT') return;

    switch (e.key) {
      case 'ArrowLeft': case 'a': case 'A': this.turnActive(-1); break;
      case 'ArrowRight': case 'd': case 'D': this.turnActive(1); break;
      case 'ArrowUp': case 'w': case 'W': this.slideActive(1); break;
      case 'ArrowDown': case 's': case 'S': this.slideActive(-1); break;
      case 'r': case 'R': this.restartLevel(); break;
      case 'm': case 'M': {
        const btn = document.getElementById('btn-mute');
        if (btn) btn.click();
        break;
      }
      case 'Escape': {
        const modal = document.getElementById('level-modal');
        if (modal) modal.classList.toggle('active');
        break;
      }
      default: break;
    }
  }

  /** Choose which mechanism the keyboard talks to. */
  resolveActiveMechanism() {
    if (this.activeMechanism && this.activeMechanism.group.parent) return this.activeMechanism;
    const mechs = (this.builder && this.builder.mechanisms) || [];
    if (!mechs.length) return null;
    const idaPos = this.ida.group.position;
    let best = null, bestD = Infinity;
    for (const m of mechs) {
      const d = m.group.position.distanceTo(idaPos);
      if (d < bestD) { bestD = d; best = m; }
    }
    return bestD < 8 ? best : null;
  }

  setActiveMechanism(m) { this.activeMechanism = m; }

  turnActive(dir) {
    const m = this.resolveActiveMechanism();
    if (m && m.step && !m.positions) m.step(dir);
  }

  slideActive(dir) {
    const mechs = (this.builder && this.builder.mechanisms) || [];
    const lifts = mechs.filter(m => Array.isArray(m.positions));
    if (!lifts.length) return;
    let target = lifts.find(m => m === this.activeMechanism);
    if (!target) {
      // Otherwise drive whichever lift Ida is closest to.
      let best = Infinity;
      for (const m of lifts) {
        const d = m.tiles.length
          ? Math.min(...m.tiles.map(t => t.local.clone().applyMatrix4(m.group.matrixWorld)
              .distanceToSquared(this.ida.group.position)))
          : m.group.position.distanceToSquared(this.ida.group.position);
        if (d < best) { best = d; target = m; }
      }
    }
    if (target) target.step(dir);
  }

  /* ----------------------------------------------------------- walking */

  tapTile(nodeId) {
    if (!nodeId || !this.builder) return;
    if (this.ida.isMoving) return;
    if (this.inputLocked) return;
    if (this.ida.currentTileId === nodeId) return;

    const graph = this.builder.graph;
    if (!graph.has(nodeId)) {
      // Solid stone, not a place to stand — acknowledge the tap softly.
      sound.playDenied();
      return;
    }

    const path = graph.findPath(this.ida.currentTileId, nodeId);
    if (!path || path.length < 2) {
      sound.playDenied();
      this.pulseHighlight(nodeId);
      return;
    }

    const steps = path.map(id => ({ id, position: graph.pos(id).clone() }));
    this.ida.walkPath(
      steps,
      step => {
        this.ida.currentTileId = step.id;
        if (this.levelRuntime.onEnterNode) this.levelRuntime.onEnterNode(step.id);
      },
      () => {
        this.ida.currentTileId = nodeId;
        if (nodeId === this.levelRuntime.goalNodeId) this.triggerVictory();
      }
    );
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
    this.ida.celebrate();
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('levelComplete', {
        detail: { levelId: this.currentLevel.id, hasNext: this.currentLevelIndex < levels.length - 1 }
      }));
      this.inputLocked = false;
    }, 1500);
  }

  nextLevel() {
    if (this.currentLevelIndex + 1 < levels.length) this.loadLevel(levels[this.currentLevelIndex + 1].id);
    else this.loadLevel(1);
  }

  restartLevel() { this.loadLevel(this.currentLevel.id); }

  /* -------------------------------------------------------------- loop */

  /**
   * If Ida is standing on a mechanism, glue her to its node so she rides it.
   * For non-vertical mechanisms she tumbles with the platform and then
   * rights herself once it settles.
   */
  syncRider() {
    if (!this.builder || !this.ida || this.ida.isMoving) return;
    const id = this.ida.currentTileId;
    if (!id) return;
    let owner = null;
    for (const m of this.builder.mechanisms) {
      if (m.tiles && m.tiles.some(t => t.id === id)) { owner = m; break; }
    }
    if (!owner) {
      if (this._wasRiding) {
        this._wasRiding = false;
        this.rightIda();
      }
      return;
    }
    const p = this.builder.graph.pos(id);
    if (p) this.ida.group.position.lerp(p, 0.7);

    if (owner.axis !== 'y') {
      if (owner.isBusy || owner.dragging) {
        this.ida.group.rotation.z = owner.group.rotation[owner.axis];
        this._wasRiding = true;
      } else if (this._wasRiding) {
        this._wasRiding = false;
        this.rightIda();
      }
    }
  }

  rightIda(duration = 360) {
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
    const t = this.clock.getElapsedTime();
    const dt = this.clock.getDelta();
    TWEEN.update();
    updateSharedTime(t);

    if (this.motes && this.motes.userData.motes) this.motes.userData.motes.uniforms.uTime.value = t;
    if (this.builder) {
      for (const m of this.builder.mechanisms) if (m.update) m.update();
    }
    if (this.levelRuntime && this.levelRuntime.update) this.levelRuntime.update(t, dt);
    this.syncRider();

    if (this.highlight.visible) {
      const s = 1 + Math.sin(t * 4) * 0.06;
      this.highlightRing.scale.set(s, 1, s);
    }

    updateCameraPosition(this.camera);
    this.renderer.render(this.scene, this.camera);
  }
}
