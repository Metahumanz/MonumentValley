// Transient diegetic pulses, arrival beams, and Three.js subtree disposal.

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

export class TransientEffects {
  constructor({ scene } = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    if (this.scene) this.scene.add(this.group);
    this._timers = [];
  }

  clearTimers() {
    if (this._timers.length) {
      this._timers.forEach(t => clearTimeout(t));
      this._timers = [];
    }
  }

  clearAll() {
    this.clearTimers();
    disposeSubtree(this.group);
    this.group.clear();
  }

  schedule(fn, delayMs) {
    const t = setTimeout(fn, delayMs);
    this._timers.push(t);
    return t;
  }

  spawnPulse(worldPos, color = 0xffd54f, { radius = 0.52, faceCam = false, duration = 640, camDir = null } = {}) {
    if (!worldPos || !this.scene) return;
    const geom = new THREE.RingGeometry(radius * 0.68, radius, 28);
    if (!faceCam) geom.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.copy(worldPos);
    if (!faceCam) mesh.position.y += 0.03;
    else mesh.lookAt(worldPos.clone().add(camDir || new THREE.Vector3(1, 1, 1).normalize()));
    mesh.renderOrder = 4;
    this.group.add(mesh);

    const obj = { s: 0.38, op: 0.88 };
    new TWEEN.Tween(obj)
      .to({ s: 2.25, op: 0 }, duration)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        mesh.scale.setScalar(obj.s);
        mat.opacity = obj.op;
      })
      .onComplete(() => {
        this.group.remove(mesh);
        geom.dispose();
        mat.dispose();
      })
      .start();
  }

  spawnArrivalPillar(pos) {
    if (!pos || !this.scene) return;
    const geom = new THREE.CylinderGeometry(0.32, 0.16, 2.2, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide
    });
    const beam = new THREE.Mesh(geom, mat);
    beam.position.copy(pos);
    beam.position.y += 1.1;
    beam.renderOrder = 4;
    this.group.add(beam);

    const obj = { op: mat.opacity, s: 1.0 };
    new TWEEN.Tween(obj)
      .to({ op: 0, s: 1.35 }, 1400)
      .easing(TWEEN.Easing.Cubic.Out)
      .onUpdate(() => {
        mat.opacity = obj.op;
        beam.scale.set(obj.s, 1, obj.s);
      })
      .onComplete(() => {
        this.group.remove(beam);
        geom.dispose();
        mat.dispose();
      })
      .start();
  }
}
