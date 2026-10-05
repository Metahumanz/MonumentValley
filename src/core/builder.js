// Grid terrain builder with a built-in interpenetration validator.
//
// Design rule that makes clipping impossible by construction:
//   • A level's walkable architecture lives on an integer grid.
//   • Each terrain owns a cell map keyed by (x, z); a column may hold several
//     stacked cells, but a cell can never be authored twice.
//   • Decorations declare an explicit world-space AABB and are validated
//     against every cell and every other decoration.
//
// `validate()` reports any overlap, so authoring mistakes surface in the
// console (and in the automated screenshot sweep) instead of on screen.

import { makePalette } from './materials.js';
import { WalkGraph } from './graph.js';

let uid = 0;
const EPS = 0.035;
const PICK_MATERIAL = new THREE.MeshBasicMaterial({ visible: false });

export class Builder {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'LevelRoot';
    this.graph = new WalkGraph();
    this.palettes = {};
    this.terrains = [];
    this.solids = [];      // { name, min, max, soft }
    this.mechanisms = [];
    this.tiles = [];       // objects that answer to a tap (walk targets)
    this.pickers = [];     // { object, kind, ref }
    this.animators = [];
    this.env = { baseY: -6 };
  }

  pal(name, baseHex, opts) {
    this.palettes[name] = makePalette(baseHex, opts);
    return this.palettes[name];
  }

  get(name) { return this.palettes[name]; }

  terrain(opts = {}) {
    const t = new Terrain(this, opts);
    this.terrains.push(t);
    return t;
  }

  /** Register a decoration with its world-space bounding box. */
  decor(object3D, { x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, name = 'decor', soft = false, parent = null, noFrame = false } = {}) {
    object3D.position.set(x, y, z);
    if (noFrame) object3D.userData.noFrame = true;
    (parent || this.group).add(object3D);
    this.solids.push({
      name,
      min: new THREE.Vector3(x - w / 2, y, z - d / 2),
      max: new THREE.Vector3(x + w / 2, y + h, z + d / 2),
      soft
    });
    return object3D;
  }

  /** Register an arbitrary pre-positioned object for validation only. */
  reserve(name, min, max, soft = false) {
    this.solids.push({ name, min: min.clone(), max: max.clone(), soft });
  }

  /** A tappable walk target (the invisible click volume of a tile). */
  picker(object, kind, ref) {
    this.pickers.push({ object, kind, ref });
  }

  validate() {
    const problems = [];
    const list = this.solids;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.soft || b.soft) continue;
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

export class Terrain {
  /**
   * @param {Builder} builder
   * @param {object} opts
   *   palette    – palette name
   *   baseY      – Y of the rock base (grounding fill)
   *   grounded   – extend the lowest cell down to baseY (default true)
   *   name       – debug name
   *   parent     – optional Object3D to attach to (defaults to builder root)
   */
  constructor(builder, opts = {}) {
    this.b = builder;
    this.name = opts.name || 'terrain';
    this.group = new THREE.Group();
    this.group.name = this.name;
    (opts.parent || builder.group).add(this.group);
    this.palette = builder.get(opts.palette) || builder.get('stone');
    this.baseY = opts.baseY !== undefined ? opts.baseY : -6;
    this.grounded = opts.grounded !== false;
    this.cells = new Map();   // `${x}|${z}` -> Map(y -> cell)
    this.extra = [];          // chiselled stair meshes { x, y, z, dir, steps, palette }
    this.cellSolids = [];     // for validation, filled during build()
  }

  _col(x, z) {
    const k = x + '|' + z;
    let c = this.cells.get(k);
    if (!c) { c = new Map(); this.cells.set(k, c); }
    return c;
  }

  /** Declare one solid cell whose top surface sits at (x, y, z). */
  cell(x, y, z, opts = {}) {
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
      if (opts.walkable !== false) {
        existing.walkable = true;
        if (!wasWalkable || renamed || opts.nodeY !== undefined) {
          this.b.graph.addNode(existing.id, new THREE.Vector3(x, opts.nodeY !== undefined ? opts.nodeY : y, z));
        }
      }
      return existing.id;
    }
    const id = opts.id || `c_${x}_${y}_${z}`;
    const cell = {
      x, y, z, id,
      full: opts.full !== false,
      walkable: opts.walkable !== false,
      palette: opts.palette ? (this.b.get(opts.palette) || this.palette) : this.palette,
      tag: opts.tag || null
    };
    col.set(y, cell);
    if (cell.walkable) {
      this.b.graph.addNode(id, new THREE.Vector3(x, opts.nodeY !== undefined ? opts.nodeY : y, z));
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
      const preexisting = this._col(cx, cz).has(cy);
      const id = this.cell(cx, cy, cz, { ...opts, full: false, nodeY: cy - 0.5 });
      if (!preexisting) {
        this.extra.push({
          x: cx, y: cy, z: cz, dir,
          steps: opts.steps || 4,
          palette: opts.palette ? (this.b.get(opts.palette) || this.palette) : this.palette
        });
      }
      ids.push(id);
    }
    return ids;
  }

  /** Cells that exist visually but are not walkable (mass filler / skirt). */
  fill(x, y, z, opts = {}) {
    return this.cell(x, y, z, { ...opts, walkable: false });
  }

  build() {
    for (const [key, col] of this.cells) {
      const [xs, zs] = key.split('|');
      const x = parseFloat(xs), z = parseFloat(zs);

      const ys = [...col.keys()].sort((a, b) => a - b);
      const runs = [];
      for (const y of ys) {
        const cell = col.get(y);
        if (cell.full) {
          const last = runs[runs.length - 1];
          if (last && Math.abs(last.top - (y - 1)) < 1e-6) last.top = y;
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
        // The tiny lateral expansion hides MSAA hairline seams between
        // neighbouring columns (coincident coplanar top faces cancel out).
        const g = new THREE.BoxGeometry(1.004, h, 1.004);
        g.translate(x, run.bottom + h / 2, z);
        const mesh = new THREE.Mesh(g, run.palette.material);
        mesh.name = `col_${x}_${run.bottom}_${z}`;
        this.group.add(mesh);
        this.b.reserve(`${this.name}:${mesh.name}`, 
          new THREE.Vector3(x - 0.5, run.bottom, z - 0.5),
          new THREE.Vector3(x + 0.5, run.top, z + 0.5));
      }

      // Invisible pick volume so the player can tap any visible surface.
      for (const y of ys) {
        const cell = col.get(y);
        const hit = new THREE.Mesh(
          new THREE.BoxGeometry(1, 1, 1),
          PICK_MATERIAL
        );
        hit.position.set(x, y - 0.5, z);
        hit.visible = false;
        hit.userData = {
          tileId: cell.id,
          walkable: cell.walkable,
          terrain: this
        };
        this.group.add(hit);
        this.b.pickers.push({ object: hit, kind: 'tile', ref: hit });
      }
    }

    for (const s of this.extra) {
      const mesh = buildStairMesh(s.dir, s.steps, s.palette);
      mesh.position.set(s.x, s.y - 1, s.z);
      this.group.add(mesh);
      this.b.reserve(`${this.name}:stair_${s.x}_${s.y}_${s.z}`,
        new THREE.Vector3(s.x - 0.5, s.y - 1, s.z - 0.5),
        new THREE.Vector3(s.x + 0.5, s.y, s.z + 0.5));
    }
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
    // Tread i occupies depth slice [i*stepD, (i+1)*stepD] measured from the
    // entry edge, and rises to the top surface minus i treads.
    const top = 1 - i * stepH;
    const geom = new THREE.BoxGeometry(
      dx !== 0 ? stepD : 1,
      top,
      dz !== 0 ? stepD : 1
    );
    // entry edge is the face opposite to the travel direction
    const along = (i + 0.5) * stepD - 0.5; // -0.5 .. +0.5 in local travel space
    const px = dx !== 0 ? dx * along : 0;
    const pz = dz !== 0 ? dz * along : 0;
    geom.translate(px, top / 2, pz);
    g.add(new THREE.Mesh(geom, palette.material));
  }
  return g;
}

/** Convenience: build a hollow arch ring (used by several prop helpers). */
export function archProfile(width, height, depth, palette) {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, height - r);
  shape.absarc(0, height - r, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.lineTo(r - 0.0001, 0);
  const hole = new THREE.Path();
  const ir = r - 0.28;
  hole.moveTo(-ir, 0.05);
  hole.lineTo(-ir, height - r);
  hole.absarc(0, height - r, ir, Math.PI, 0, true);
  hole.lineTo(ir, 0.05);
  hole.lineTo(ir - 0.0001, 0.05);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  geom.translate(0, 0, -depth / 2);
  const idx = geom.index ? geom.toNonIndexed() : geom;
  idx.computeVertexNormals();
  return new THREE.Mesh(idx, palette.material);
}
