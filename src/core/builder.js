// Grid terrain builder with a built-in interpenetration, support & clearance validator.

import { makePalette } from './materials.js';
import { WalkGraph } from './graph.js';

const EPS = 0.035;
const PICK_MATERIAL = new THREE.MeshBasicMaterial({ visible: false });
PICK_MATERIAL.userData.shared = true;

export class Builder {
  constructor(theme = {}) {
    this.theme = theme;
    this.group = new THREE.Group();
    this.group.name = 'LevelRoot';
    this.graph = new WalkGraph();
    this.palettes = {};
    this.terrains = [];
    this.solids = [];      // { name, min, max, soft, isFlatDecal, isTrigger }
    this.mechanisms = [];
    this.tiles = [];       // objects that answer to a tap (walk targets)
    this.pickers = [];     // { object, kind, ref, mechanism }
    this.animators = [];   // (t) => void
    this.waterMeshes = [];
    this.compassRings = [];
    this.portalDoors = []; // { object, x, y, z, parent, act, tileId }
    this.acts = new Map(); // actId -> { id, group, hiddenY, terrains, mechanisms }
    this.env = { baseY: -6 };
  }

  createAct(actId, { visible = true, hiddenY = -12, frame = null } = {}) {
    const group = new THREE.Group();
    group.name = `Act_${actId}`;
    group.userData.act = actId;
    group.visible = visible;
    group.userData.noFrame = !visible;
    group.userData.pickDisabled = !visible;
    group.position.set(0, 0, 0);
    this.group.add(group);
    const act = { id: actId, group, hiddenY, frame, terrains: [], mechanisms: [] };
    this.acts.set(actId, act);
    return act;
  }

  pal(name, baseHex, opts) {
    this.palettes[name] = makePalette(baseHex, { masonry: this.theme.masonry, ...opts });
    if (this.theme.shadow !== undefined && !opts?.plain) {
      const tint = new THREE.Color(this.theme.shadow);
      const stone = this.palettes[name];
      stone.shade.lerp(tint, 0.18);
      stone.core.lerp(tint, 0.24);
    }
    return this.palettes[name];
  }

  get(name) { return this.palettes[name]; }

  terrain(opts = {}) {
    const act = opts.act !== undefined
      ? opts.act
      : (opts.parent && opts.parent.userData && opts.parent.userData.act) || 0;
    const resolvedOpts = { ...opts, act };
    if (act && !resolvedOpts.parent && this.acts.has(act)) {
      resolvedOpts.parent = this.acts.get(act).group;
    }
    const t = new Terrain(this, resolvedOpts);
    this.terrains.push(t);
    if (act && this.acts.has(act)) {
      this.acts.get(act).terrains.push(t);
    }
    return t;
  }

  /** Register a decoration with its world-space bounding box. */
  decor(object3D, { x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, name = 'decor', soft = false, parent = null, noFrame = false, act = undefined, tileId = null } = {}) {
    const resolvedAct = act !== undefined
      ? act
      : (parent && parent.userData && parent.userData.act) || 0;
    const resolvedParent = parent || (resolvedAct && this.acts.has(resolvedAct) ? this.acts.get(resolvedAct).group : this.group);
    object3D.position.set(x, y, z);
    if (noFrame) object3D.userData.noFrame = true;
    if (resolvedAct) object3D.userData.act = resolvedAct;
    resolvedParent.add(object3D);
    if (object3D.userData && object3D.userData.isPortal) {
      this.portalDoors.push({
        object: object3D, x, y, z,
        parent: resolvedParent,
        act: resolvedAct,
        tileId
      });
    }

    // Auto-register ambient prop animations
    if (object3D.userData) {
      if (object3D.userData.artifact) {
        const art = object3D.userData.artifact;
        const baseY = art.position.y;
        this.animators.push(t => {
          art.rotation.y = t * 0.65;
          art.position.y = baseY + Math.sin(t * 1.6) * 0.08;
        });
      }
      if (object3D.userData.glow) {
        const glow = object3D.userData.glow;
        const baseY = object3D.userData.baseY || glow.position.y;
        const phase = (x * 1.7 + z * 2.3);
        this.animators.push(t => {
          glow.rotation.y = t * 0.8 + phase;
          glow.position.y = baseY + Math.sin(t * 2.2 + phase) * 0.025;
        });
      }
      if (object3D.userData.cloth) {
        const cloth = object3D.userData.cloth;
        const phase = (x * 1.3 + z * 1.9);
        this.animators.push(t => {
          cloth.rotation.y = Math.sin(t * 1.8 + phase) * 0.14;
        });
      }
      if (object3D.userData.portalRing) {
        const ring = object3D.userData.portalRing;
        this.animators.push(t => {
          if (object3D.userData.portalActive === false) return;
          ring.rotation.z = t * 0.7;
          const s = 1 + Math.sin(t * 2.4) * 0.04;
          ring.scale.set(s, s, 1);
        });
      }
      if (object3D.userData.toggleCrystal) {
        const crystal = object3D.userData.toggleCrystal;
        const baseY = object3D.userData.baseY || crystal.position.y;
        this.animators.push(t => {
          crystal.rotation.y = t * 1.1;
          crystal.position.y = baseY + Math.sin(t * 2.4) * 0.04;
        });
      }
      if (object3D.userData.prismCore) {
        const core = object3D.userData.prismCore;
        this.animators.push(t => {
          core.rotation.y = -t * 0.9;
        });
      }
      if (object3D.userData.treeSway) {
        const foliage = object3D.userData.treeSway;
        const phase = (x * 1.1 + z * 1.7);
        this.animators.push(t => {
          foliage.rotation.z = Math.sin(t * 1.15 + phase) * 0.028;
          foliage.rotation.x = Math.cos(t * 0.9 + phase) * 0.022;
        });
      }
      if (object3D.userData.beamPulse) {
        const beam = object3D.userData.beamPulse;
        const baseOp = beam.material.opacity;
        this.animators.push(t => {
          beam.material.opacity = baseOp * (0.72 + 0.28 * Math.sin(t * 2.1));
        });
      }
      if (object3D.userData.bob) {
        const target = object3D.userData.bob;
        const baseY = y;
        const phase = x * 1.4 + z * 1.9;
        this.animators.push(t => {
          target.position.y = baseY + Math.sin(t * 1.5 + phase) * 0.045;
          target.rotation.y = Math.sin(t * 0.6 + phase) * 0.25;
        });
      }
      if (object3D.userData.armillary) {
        const { r1, r2, r3, star } = object3D.userData.armillary;
        this.animators.push(t => {
          r1.rotation.y = t * 0.22;
          r2.rotation.x = -0.6 + t * 0.31;
          r3.rotation.z = 0.5 - t * 0.42;
          star.rotation.y = -t * 0.7;
        });
      }
      if (object3D.userData.waterfall) {
        const { bands, ripple, height: wh, bandHeight } = object3D.userData.waterfall;
        const bh = bandHeight || Math.min(wh * 0.14, 0.72);
        const topY = -0.10 - bh * 0.5;
        const botY = Math.min(topY, -wh + 0.10 + bh * 0.5);
        this.animators.push(t => {
          for (const b of bands) {
            const p = (t * 0.55 + b.phase) % 1;
            b.mesh.position.y = topY + p * (botY - topY);
            b.mesh.material.opacity = Math.sin(p * Math.PI) * 0.6;
          }
          const rs = 0.82 + 0.28 * ((t * 1.4) % 1);
          ripple.scale.set(rs, rs, 1);
          ripple.material.opacity = 0.65 * (1 - ((t * 1.4) % 1) * 0.7);
        });
      }
      if (object3D.userData.spinWheel) {
        const wheel = object3D.userData.spinWheel;
        this.animators.push(t => {
          wheel.rotation.z = -t * 0.55;
        });
      }
      if (object3D.userData.levitate) {
        const { body, halo } = object3D.userData.levitate;
        const baseY = y;
        const phase = x * 0.9 + z * 1.3;
        this.animators.push(t => {
          body.position.y = baseY + Math.sin(t * 1.2 + phase) * 0.14;
          halo.rotation.z = t * 0.6 + phase;
        });
      }
    }

    const parentOffset = (resolvedParent && resolvedParent !== this.group && !(resolvedParent.userData && resolvedParent.userData.act))
      ? resolvedParent.position
      : new THREE.Vector3();
    const wx = x + parentOffset.x;
    const wy = y + parentOffset.y;
    const wz = z + parentOffset.z;

    const isTrigger = !!(object3D.userData && (object3D.userData.isGoal || object3D.userData.isButton || object3D.userData.isPortal));
    const isFlatDecal = h <= 0.05;

    // For masonry arches, register the two side jambs + upper crown so the
    // open doorway in the middle is accurately represented.
    if (object3D.userData && object3D.userData.archSize) {
      const as = object3D.userData.archSize;
      const rotY = Math.abs(object3D.rotation.y || 0);
      const alongZ = Math.abs(rotY - Math.PI / 2) < 0.2;
      const legOffset = (as.R + as.ri) / 2;
      const legThick = as.R - as.ri;
      const spring = as.spring;
      if (!alongZ) {
        // Legs at x ± legOffset, crown from y + spring to y + height
        this.solids.push({
          name: `${name}:legL`,
          min: new THREE.Vector3(wx - legOffset - legThick / 2, wy, wz - d / 2),
          max: new THREE.Vector3(wx - legOffset + legThick / 2, wy + spring, wz + d / 2),
          soft, isArchPart: true, act: resolvedAct
        });
        this.solids.push({
          name: `${name}:legR`,
          min: new THREE.Vector3(wx + legOffset - legThick / 2, wy, wz - d / 2),
          max: new THREE.Vector3(wx + legOffset + legThick / 2, wy + spring, wz + d / 2),
          soft, isArchPart: true, act: resolvedAct
        });
        this.solids.push({
          name: `${name}:crown`,
          min: new THREE.Vector3(wx - w / 2, wy + spring, wz - d / 2),
          max: new THREE.Vector3(wx + w / 2, wy + h, wz + d / 2),
          soft, isArchPart: true, isArchCrown: true, act: resolvedAct
        });
      } else {
        this.solids.push({
          name: `${name}:legL`,
          min: new THREE.Vector3(wx - w / 2, wy, wz - legOffset - legThick / 2),
          max: new THREE.Vector3(wx + w / 2, wy + spring, wz - legOffset + legThick / 2),
          soft, isArchPart: true, act: resolvedAct
        });
        this.solids.push({
          name: `${name}:legR`,
          min: new THREE.Vector3(wx - w / 2, wy, wz + legOffset - legThick / 2),
          max: new THREE.Vector3(wx + w / 2, wy + spring, wz + legOffset + legThick / 2),
          soft, isArchPart: true, act: resolvedAct
        });
        this.solids.push({
          name: `${name}:crown`,
          min: new THREE.Vector3(wx - w / 2, wy + spring, wz - d / 2),
          max: new THREE.Vector3(wx + w / 2, wy + h, wz + d / 2),
          soft, isArchPart: true, isArchCrown: true, act: resolvedAct
        });
      }
      return object3D;
    }

    this.solids.push({
      name,
      min: new THREE.Vector3(wx - w / 2, wy, wz - d / 2),
      max: new THREE.Vector3(wx + w / 2, wy + h, wz + d / 2),
      soft,
      isTrigger,
      isFlatDecal,
      act: resolvedAct
    });
    return object3D;
  }

  /** Register an arbitrary pre-positioned object for validation only. */
  reserve(name, min, max, soft = false, act = 0) {
    this.solids.push({ name, min: min.clone(), max: max.clone(), soft, act });
  }

  /** A tappable walk target or mechanism handle. */
  picker(object, kind, ref, mechanism = null, act = 0) {
    this.pickers.push({ object, kind, ref, mechanism, act });
  }

  /** Bind every registered portalDoor mesh to its underlying walkable threshold node. */
  bindPortalPickers() {
    for (const entry of this.portalDoors) {
      let tileId = entry.tileId;
      if (!tileId) {
        const off = new THREE.Vector3();
        let cur = entry.parent;
        while (cur && cur !== this.group) {
          off.add(cur.position);
          cur = cur.parent;
        }
        const doorPos = new THREE.Vector3(entry.x + off.x, entry.y + off.y, entry.z + off.z);
        let bestId = null, bestDist = 0.55;
        for (const [id, node] of this.graph.nodes) {
          if ((node.act || 0) !== (entry.act || 0)) continue;
          const d = node.position.distanceTo(doorPos);
          if (d < bestDist) {
            bestDist = d;
            bestId = id;
          }
        }
        tileId = bestId;
      }
      if (tileId) {
        entry.tileId = tileId;
        entry.back = entry.object.userData.back || 'z-';
        entry.intoArch = entry.object.userData.intoArch ? entry.object.userData.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
        entry.object.userData.tileId = tileId;
        entry.object.userData.isPortalDoor = true;
        this.graph.setPortalMeta(tileId, {
          intoArch: entry.intoArch,
          door: entry.object
        });
        this.pickers.push({ object: entry.object, kind: 'portal', ref: entry.object, act: entry.act });
      }
    }
  }

  validate() {
    const problems = [];
    const list = this.solids;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.act && b.act && a.act !== b.act) continue;
        if (a.isFlatDecal || b.isFlatDecal) continue;
        // Skip sibling parts of the same arch
        if (a.isArchPart && b.isArchPart && a.name.split(':')[0] === b.name.split(':')[0]) continue;
        if (a.soft && b.soft && (a.isTrigger || b.isTrigger)) continue;
        const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
        const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
        const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
        if (ox > EPS && oy > EPS && oz > EPS) {
          problems.push(`[clip] ${a.name} ∩ ${b.name}  (${ox.toFixed(2)} × ${oy.toFixed(2)} × ${oz.toFixed(2)})`);
        }
      }
    }
    return problems;
  }
}

// The arch, recessed jambs and stone sill share a single face. No overlapping
// caps or coplanar trim, and one material batch per palette across all sides.
function windowMaterial(palette) {
  return new THREE.ShaderMaterial({
    uniforms: {
      stone: { value: palette.lit },
      recess: { value: palette.core.clone().multiplyScalar(0.72) }
    },
    vertexShader: `
      varying vec2 local;
      void main() {
        local = (uv - 0.5) * vec2(0.34, 0.66);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 stone, recess;
      varying vec2 local;
      void main() {
        vec2 p = local - vec2(0., 0.17);
        float r = length(vec2(p.x, max(p.y, 0.)));
        if (local.y < -0.24) {
          if (local.y < -0.305 || abs(p.x) > 0.156) discard;
          gl_FragColor = vec4(stone * (local.y > -0.26 ? 1.18 : 0.88), 1.);
        } else {
          if (r > 0.135) discard;
          float bevel = smoothstep(0.082, 0.101, r);
          vec3 frame = stone * (0.97 + 0.14 * p.x / 0.135);
          gl_FragColor = vec4(mix(recess, frame, bevel), 1.);
        }
      }`
  });
}

export class Terrain {
  constructor(builder, opts = {}) {
    this.b = builder;
    this.name = opts.name || 'terrain';
    this.act = opts.act || 0;
    this.group = new THREE.Group();
    this.group.name = this.name;
    this.parentGroup = opts.parent || builder.group;
    this.parentGroup.add(this.group);
    this.palette = builder.get(opts.palette) || builder.get('stone');
    this.baseY = opts.baseY !== undefined ? opts.baseY : -6;
    this.grounded = opts.grounded !== false;
    this.cells = new Map();   // `${x}|${z}` -> Map(y -> cell)
  }

  _col(x, z) {
    const k = x + '|' + z;
    let c = this.cells.get(k);
    if (!c) { c = new Map(); this.cells.set(k, c); }
    return c;
  }

  _parentOffset() {
    const off = new THREE.Vector3();
    let cur = this.parentGroup;
    while (cur && cur !== this.b.group) {
      off.add(cur.position);
      cur = cur.parent;
    }
    return off;
  }

  _localActOffset() {
    const off = new THREE.Vector3();
    let cur = this.parentGroup;
    while (cur && cur !== this.b.group && !(cur.userData && cur.userData.act)) {
      off.add(cur.position);
      cur = cur.parent;
    }
    return off;
  }

  /** Synchronize walkable node positions after the parent group moves. */
  syncNodes(overrideOffset = null) {
    const off = overrideOffset || this._parentOffset();
    for (const col of this.cells.values()) {
      for (const cell of col.values()) {
        if (cell.walkable) {
          this.b.graph.moveNode(cell.id, new THREE.Vector3(cell.x + off.x, cell.nodeY + off.y, cell.z + off.z), false);
        }
      }
    }
    this.b.graph.refresh();
  }

  /** Declare one solid cell whose top surface sits at (x, y, z). */
  cell(x, y, z, opts = {}) {
    const off = this._parentOffset();
    const col = this._col(x, z);
    if (col.has(y)) {
      const existing = col.get(y);
      const wasWalkable = existing.walkable;
      const oldId = existing.id;
      const renamed = !!(opts.id && opts.id !== oldId);
      if (renamed) {
        this.b.graph.nodes.delete(oldId);
        existing.id = opts.id;
      }
      if (opts.palette) existing.palette = this.b.get(opts.palette) || existing.palette;
      if (opts.nodeY !== undefined) existing.nodeY = opts.nodeY;
      if (opts.full !== undefined) existing.full = opts.full;
      if (opts.stairDir !== undefined) existing.stairDir = opts.stairDir;
      existing.walkable = opts.walkable !== false;
      if (existing.walkable) {
        if (!wasWalkable || renamed || opts.nodeY !== undefined || opts.stairDir !== undefined) {
          this.b.graph.addNode(
            existing.id,
            new THREE.Vector3(x + off.x, existing.nodeY + off.y, z + off.z),
            { stairDir: existing.stairDir, act: this.act }
          );
        }
      } else if (wasWalkable && opts.walkable === false) {
        this.b.graph.nodes.delete(existing.id);
      }
      return existing.id;
    }
    const id = opts.id || `c_${x}_${y}_${z}`;
    const nodeY = opts.nodeY !== undefined ? opts.nodeY : y;
    const cell = {
      x, y, z, id, nodeY,
      stairDir: opts.stairDir || null,
      full: opts.full !== false,
      walkable: opts.walkable !== false,
      palette: opts.palette ? (this.b.get(opts.palette) || this.palette) : this.palette,
      tag: opts.tag || null
    };
    col.set(y, cell);
    if (cell.walkable) {
      this.b.graph.addNode(
        id,
        new THREE.Vector3(x + off.x, nodeY + off.y, z + off.z),
        { stairDir: cell.stairDir, act: this.act }
      );
    }
    return id;
  }

  /** Fill a w×d rectangle of cells at height y. */
  slab(x0, z0, w, d, y, opts = {}) {
    const ids = [];
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < d; j++) {
        const id = opts.ids ? opts.ids[i * d + j] : undefined;
        ids.push(this.cell(x0 + i, y, z0 + j, { ...opts, id }));
      }
    }
    return ids;
  }

  /** Descending staircase: n cells dropping one unit each, 4 chiselled treads per cell. */
  stairs(x, y, z, dir, n, opts = {}) {
    const [dx, dz] = DIRS[dir] || DIRS['z+'];
    const ids = [];
    for (let i = 0; i < n; i++) {
      const cx = x + dx * i, cz = z + dz * i, cy = y - i;
      const cellId = opts.id && n === 1 ? opts.id : (opts.id ? `${opts.id}_${i}` : undefined);
      const id = this.cell(cx, cy, cz, { ...opts, id: cellId, full: false, nodeY: cy - 0.5, stairDir: dir });
      this._col(cx, cz).get(cy).steps = opts.steps || 4;
      const node = this.b.graph.nodes.get(id);
      if (node) node.treads = opts.steps || 4;
      ids.push(id);
    }
    this.b.graph.chain(ids);
    return ids;
  }

  /** Cells that exist visually but are not walkable (mass filler / skirt). */
  fill(x, y, z, opts = {}) {
    return this.cell(x, y, z, { ...opts, walkable: false });
  }

  build() {
    const parentOffset = this._localActOffset();
    const windowMaterials = new Map();

    for (const [key, col] of this.cells) {
      const [xs, zs] = key.split('|');
      const x = parseFloat(xs), z = parseFloat(zs);

      const ys = [...col.keys()].sort((a, b) => a - b);
      const runs = [];
      for (const y of ys) {
        const cell = col.get(y);
        if (cell.full) {
          const last = runs[runs.length - 1];
          if (last && last.palette === cell.palette && Math.abs(last.top - (y - 1)) < 1e-6) last.top = y;
          else runs.push({ bottom: y - 1, top: y, palette: cell.palette });
        } else if (!runs.length || runs[runs.length - 1].top < y - 1) {
          runs.push({ bottom: y - 1, top: y - 1, palette: cell.palette, hollow: true });
        }
      }
      if (this.grounded && runs.length) {
        runs[0].bottom = Math.min(runs[0].bottom, this.baseY);
      }

      for (const run of runs) {
        const h = run.top - run.bottom;
        if (h <= 1e-6) continue;
        const g = new THREE.BoxGeometry(1.0, h, 1.0);
        g.translate(x, run.bottom + h / 2, z);
        const mesh = new THREE.Mesh(g, run.palette.material);
        mesh.name = `col_${x}_${run.bottom}_${z}`;
        this.group.add(mesh);
        this.b.reserve(
          `${this.name}:${mesh.name}`,
          new THREE.Vector3(x - 0.5, run.bottom, z - 0.5).add(parentOffset),
          new THREE.Vector3(x + 0.5, run.top, z + 0.5).add(parentOffset),
          false,
          this.act
        );

        // Non-colliding carved stone cornice & blind arch slit windows on tall shafts
        if (h >= 3.0) {
          const hasNeighborAt = (nx, nz) => {
            const nc = this.cells.get(`${nx}|${nz}`);
            if (!nc) return false;
            for (const ny of nc.keys()) {
              if (ny >= run.top - 0.25) return true;
            }
            return false;
          };
          const openE = !hasNeighborAt(x + 1, z);
          const openW = !hasNeighborAt(x - 1, z);
          const openS = !hasNeighborAt(x, z + 1);
          const openN = !hasNeighborAt(x, z - 1);
          // A staircase already has an exposed riser. Trim on the backing
          // column otherwise cuts through the treads of the next stair cell.
          if (!run.hollow && (openE || openW || openS || openN)) {
            const xMin = -0.5 + (openW ? -0.018 : 0.002);
            const xMax = 0.5 + (openE ? 0.018 : -0.002);
            const zMin = -0.5 + (openN ? -0.018 : 0.002);
            const zMax = 0.5 + (openS ? 0.018 : -0.002);
            const cornice = new THREE.Mesh(
              new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 0.965, 0.105, 4, 1, false, Math.PI / 4)
                .scale(xMax - xMin, 1, zMax - zMin),
              run.palette.material
            );
            cornice.position.set(x + (xMin + xMax) * 0.5, run.top - 0.14, z + (zMin + zMax) * 0.5);
            this.group.add(cornice);

            if (!windowMaterials.has(run.palette)) {
              windowMaterials.set(run.palette, windowMaterial(run.palette));
            }
            const slitMat = windowMaterials.get(run.palette);
            const winY = run.top - 1.15;
            // A single continuous arch avoids a seam between the slit and its cap.
            const addWindow = (dx, dz) => {
              const neighbor = this.cells.get(`${x + dx}|${z + dz}`);
              // A lower adjoining roof can still cut across the window.
              if (neighbor) {
                for (const [y, adjacent] of neighbor) {
                  if (adjacent.stairDir && Math.abs(y - winY) < 1.5) return;
                  if (y > winY - 0.27 && (this.grounded || y - 1 < winY + 0.37)) return;
                }
              }
              const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.66), slitMat);
              slit.rotation.y = Math.atan2(dx, dz);
              slit.position.set(x + dx * 0.514, winY, z + dz * 0.514);
              this.group.add(slit);
            };
            if (openE) addWindow(1, 0);
            if (openW) addWindow(-1, 0);
            if (openS) addWindow(0, 1);
            if (openN) addWindow(0, -1);
          }
        }
      }

      // Invisible pick volume ONLY on walkable surfaces so non-walkable walls never block clicks.
      for (const y of ys) {
        const cell = col.get(y);
        if (!cell.full && cell.stairDir) {
          const stairs = buildStairMesh(cell.stairDir, cell.steps, cell.palette);
          // Keep each tread in terrain space so it joins the static material batch.
          for (const tread of [...stairs.children]) {
            tread.position.set(x, y - 1, z);
            this.group.add(tread);
          }
          this.b.reserve(
            `${this.name}:stair_${x}_${y}_${z}`,
            new THREE.Vector3(x - 0.5, y - 1, z - 0.5).add(parentOffset),
            new THREE.Vector3(x + 0.5, y, z + 0.5).add(parentOffset),
            false,
            this.act
          );
        }
        if (!cell.walkable) continue;
        const pickH = cell.full ? 0.22 : 0.56;
        const pickY = cell.full ? (y - pickH / 2) : (y - 0.5);
        const hit = new THREE.Mesh(
          new THREE.BoxGeometry(0.96, pickH, 0.96),
          PICK_MATERIAL
        );
        hit.position.set(x, pickY, z);
        hit.visible = false;
        hit.userData = {
          tileId: cell.id,
          walkable: true,
          terrain: this
        };
        this.group.add(hit);
        this.b.pickers.push({ object: hit, kind: 'tile', ref: hit, act: this.act });
      }
    }

    // Batch static stonework inside one terrain while keeping pick volumes, doors, and mechanisms separate.
    batchStonework(this.group);
  }
}

function batchStonework(group) {
  const batches = new Map();
  for (const mesh of group.children) {
    if (!mesh.isMesh || !mesh.visible || mesh.userData.walkable || !mesh.geometry || !mesh.geometry.index) continue;
    if (!batches.has(mesh.material)) batches.set(mesh.material, []);
    batches.get(mesh.material).push(mesh);
  }

  for (const [material, meshes] of batches) {
    if (meshes.length < 2) continue;
    const geometry = new THREE.BufferGeometry();
    const vertices = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0);
    const count = meshes.reduce((n, m) => n + m.geometry.index.count, 0);
    const positions = new Float32Array(vertices * 3);
    const normals = new Float32Array(vertices * 3);
    const uv = material.uniforms?.recess ? new Float32Array(vertices * 2) : null;
    const indices = vertices > 65535 ? new Uint32Array(count) : new Uint16Array(count);
    const v = new THREE.Vector3();
    const normalMatrix = new THREE.Matrix3();
    let base = 0, cursor = 0;
    for (const mesh of meshes) {
      mesh.updateMatrix();
      normalMatrix.getNormalMatrix(mesh.matrix);
      const { attributes, index } = mesh.geometry;
      for (let i = 0; i < attributes.position.count; i++) {
        const offset = (base + i) * 3;
        v.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrix).toArray(positions, offset);
        v.fromBufferAttribute(attributes.normal, i).applyNormalMatrix(normalMatrix).toArray(normals, offset);
      }
      if (uv) uv.set(attributes.uv.array, base * 2);
      for (const i of index.array) indices[cursor++] = base + i;
      base += attributes.position.count;
      group.remove(mesh);
      mesh.geometry.dispose();
    }
    if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    const batch = new THREE.Mesh(geometry, material);
    batch.userData.stonework = true;
    group.add(batch);
  }
}

export const DIRS = {
  'x+': [1, 0], 'x-': [-1, 0], 'z+': [0, 1], 'z-': [0, -1]
};

/**
 * Chiselled staircase that exactly fills one 1×1×1 cell:
 * the first tread is flush with the top face, the last is flush with the
 * bottom, so consecutive cells join seamlessly.
 */
export function buildStairMesh(dir, steps, palette, group = null) {
  const g = group || new THREE.Group();
  const [dx, dz] = DIRS[dir] || DIRS['z+'];
  const stepH = 1 / steps;
  const stepD = 1 / steps;

  for (let i = 0; i < steps; i++) {
    const top = 1 - i * stepH;
    const geom = new THREE.BoxGeometry(
      dx !== 0 ? stepD : 1,
      top,
      dz !== 0 ? stepD : 1
    );
    const along = (i + 0.5) * stepD - 0.5;
    const px = dx !== 0 ? dx * along : 0;
    const pz = dz !== 0 ? dz * along : 0;
    geom.translate(px, top / 2, pz);
    g.add(new THREE.Mesh(geom, palette.material));
  }
  return g;
}

/** Convenience: build a hollow arch ring without bottom hole artifacts. */
export function archProfile(width, height, depth, palette) {
  const r = width / 2;
  const ir = Math.max(0.08, r - 0.28);
  const spring = height - r;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, spring);
  shape.absarc(0, spring, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.lineTo(ir, 0);
  shape.lineTo(ir, spring);
  shape.absarc(0, spring, ir, 0, Math.PI, false);
  shape.lineTo(-ir, 0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  geom.translate(0, 0, -depth / 2);
  const idx = geom.index ? geom.toNonIndexed() : geom;
  idx.computeVertexNormals();
  return new THREE.Mesh(idx, palette.material);
}
