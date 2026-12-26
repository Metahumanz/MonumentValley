// Walk graph with dynamic (illusion) connections and A* pathfinding.

export class WalkGraph {
  constructor() {
    this.revision = 0;
    this.nodes = new Map();   // id -> { id, position, neighbors:Set, stairDir:string|null, act:number }
    this.rules = [];          // { ids:[...], when:()=>bool, bidirectional:bool }
    this._ruledPairs = new Set();
    this._active = new Set(); // rule indices currently applied
    this._staticEdges = [];   // [a, b, bidirectional]
    this._autoEdges = [];     // [a, b]
    this._portals = new Set();// `${a}|${b}`
    this.portalMeta = new Map(); // id -> { intoArch, door }
    this.occupants = new Map();
    this.blocked = new Set(); // blocked node IDs (e.g. Crow-occupied or folded drawbridge)
    this.activeAct = 0;       // 0 = no act filter; >0 = restrict to act 0 or matching act
    this.autoLink = true;
  }

  setActiveAct(act) {
    this.activeAct = act || 0;
    this.refresh();
  }

  block(id) {
    this.blocked.add(id);
    this.refresh();
  }

  unblock(id) {
    this.blocked.delete(id);
    this.refresh();
  }

  isNodeStructural(node) {
    if (!node || node.owner?.inTransit) return false;
    if (this.blocked.has(node.id)) return false;
    if (this.activeAct && node.act && node.act !== this.activeAct) return false;
    return true;
  }

  isNodeActive(node) {
    return this.isNodeStructural(node) && !this.occupants.has(node.id);
  }

  // Use the live structural edges even when the starting tile is held
  // by this actor. Never treat a different occupant as a walkable tile.
  routeTo(start, accepts, canEnter) {
    const queue=[start], via=new Map([[start,null]]);
    for(let i=0;i<queue.length;i++){
      const id=queue[i];
      if(accepts(id)){
        const path=[];
        for(let n=id;n!=null;n=via.get(n)) path.push(n);
        return path.reverse();
      }
      for(const next of this.nodes.get(id)?.neighbors || []){
        if(via.has(next) || !canEnter(next,id)) continue;
        queue.push(next);
        via.set(next,id);
      }
    }
    return null;
  }

  /** Register a two-way portal doorway connection between two distant nodes. */
  portal(a, b, when = null) {
    this._portals.add(`${a}|${b}`);
    this._portals.add(`${b}|${a}`);
    if (when) {
      this.rule([a, b], when, true);
    } else {
      this.link(a, b, true);
    }
  }

  isPortal(a, b) {
    return this._portals.has(`${a}|${b}`);
  }

  setPortalMeta(id, meta) {
    if (id) this.portalMeta.set(id, meta);
  }

  getPortalMeta(id) {
    return this.portalMeta.get(id) || null;
  }

  /** Return the active paired portal destination node ID for `nodeId`, or null. */
  getPortalTarget(nodeId) {
    const na = this.nodes.get(nodeId);
    if (!this.isNodeActive(na)) return null;
    for (const nb of na.neighbors) {
      if (this.isPortal(nodeId, nb) && this.isLinked(nodeId, nb)) {
        return nb;
      }
    }
    return null;
  }

  addNode(id, position, opts = {}) {
    let node = this.nodes.get(id);
    const norm = opts.normal ? opts.normal.clone().normalize() : null;
    if (!node) {
      node = {
        id,
        position: position.clone(),
        normal: norm || new THREE.Vector3(0, 1, 0),
        neighbors: new Set(),
        stairDir: opts.stairDir || null,
        act: opts.act || 0
      };
      this.nodes.set(id, node);
    } else {
      node.position.copy(position);
      if (norm) node.normal.copy(norm);
      if (opts.stairDir !== undefined) node.stairDir = opts.stairDir;
      if (opts.act !== undefined) node.act = opts.act;
    }
    return node;
  }

  has(id) { return this.nodes.has(id); }
  pos(id) { const n = this.nodes.get(id); return n ? n.position : null; }

  isLinked(a, b) {
    const na = this.nodes.get(a), nb = this.nodes.get(b);
    if (!this.isNodeActive(na) || !this.isNodeActive(nb)) return false;
    return !!(na && na.neighbors.has(b));
  }

  _rawLink(a, b, bidirectional = true) {
    const na = this.nodes.get(a), nb = this.nodes.get(b);
    if (!na || !nb || a === b || na.isolated || nb.isolated) return;
    na.neighbors.add(b);
    if (bidirectional) nb.neighbors.add(a);
  }

  link(a, b, bidirectional = true) {
    this._staticEdges.push([a, b, bidirectional]);
    this._rawLink(a, b, bidirectional);
  }

  unlink(a, b, bidirectional = true) {
    const na = this.nodes.get(a), nb = this.nodes.get(b);
    if (na) na.neighbors.delete(b);
    if (bidirectional && nb) nb.neighbors.delete(a);
  }

  /** Connect a sequence of node ids. */
  chain(ids, bidirectional = true) {
    for (let i = 0; i < ids.length - 1; i++) this.link(ids[i], ids[i + 1], bidirectional);
  }

  /**
   * Register a conditional connection. `when()` is polled whenever
   * refresh() runs (mechanism moves, level state changes…).
   */
  rule(ids, when, bidirectional = true) {
    for (let i = 1; i < ids.length; i++) {
      this._ruledPairs.add(`${ids[i - 1]}|${ids[i]}`);
      this._ruledPairs.add(`${ids[i]}|${ids[i - 1]}`);
    }
    this.rules.push({ ids: ids.slice(), when, bidirectional });
    this.refresh();
  }

  refresh() {
    this.revision++;
    // 1. Remove previous auto-linked physical edges
    for (const [a, b] of this._autoEdges) {
      this.unlink(a, b, true);
    }
    this._autoEdges.length = 0;

    // 2. Remove inactive conditional rules
    this.rules.forEach((rule, i) => {
      const on = !!rule.when();
      const was = this._active.has(i);
      if (!on && was) {
        this._active.delete(i);
        for (let k = 0; k < rule.ids.length - 1; k++) {
          this.unlink(rule.ids[k], rule.ids[k + 1], rule.bidirectional);
        }
      }
    });

    // 3. Re-assert all static edges
    for (const [a, b, bi] of this._staticEdges) {
      this._rawLink(a, b, bi);
    }

    // 4. Apply all active conditional rules
    this.rules.forEach((rule, i) => {
      const on = !!rule.when();
      if (on) {
        this._active.add(i);
        for (let k = 0; k < rule.ids.length - 1; k++) {
          this._rawLink(rule.ids[k], rule.ids[k + 1], rule.bidirectional);
        }
      }
    });

    // 5. Automatically link any two walkable nodes that are physically flush & cardinally adjacent in 3D,
    // except pairs governed by explicit conditional rules.
    if (this.autoLink) {
      const list = [...this.nodes.values()];
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!this.isNodeStructural(a)) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (!this.isNodeStructural(b)) continue;
          if (a.act && b.act && a.act !== b.act) continue;
          if (a.neighbors.has(b.id)) continue;
          const dx = Math.abs(a.position.x - b.position.x);
          const dz = Math.abs(a.position.z - b.position.z);
          const dy = Math.abs(a.position.y - b.position.y);
          if (Math.abs(dx + dz - 1) > 0.06 || (dx > 0.06 && dz > 0.06)) continue;

          if (this._ruledPairs.has(`${a.id}|${b.id}`)) continue;
          const na = a.normal;
          const nb = b.normal;
          if (na && nb && na.dot(nb) <= 0.99) continue;

          if (!na || na.y > 0.99) {
            if (!a.stairDir && !b.stairDir) {
              if (dy < 0.12) {
                this._rawLink(a.id, b.id, true);
                this._autoEdges.push([a.id, b.id]);
              }
            } else {
              // Stair node only links along its stair axis
              const dir = a.stairDir || b.stairDir;
              const alongX = dir === 'x+' || dir === 'x-';
              if ((alongX && dx > 0.9 && dz < 0.06) || (!alongX && dz > 0.9 && dx < 0.06)) {
                if (dy <= 0.58) {
                  this._rawLink(a.id, b.id, true);
                  this._autoEdges.push([a.id, b.id]);
                }
              }
            }
          } else {
            // Non-horizontal surface (wall/ceiling) with matching surface normal
            const delta = b.position.clone().sub(a.position);
            const normDist = delta.dot(na);
            if (Math.abs(normDist) > 0.12) continue;
            delta.addScaledVector(na, -normDist);
            const ax = Math.abs(delta.x), ay = Math.abs(delta.y), az = Math.abs(delta.z);
            const sum = ax + ay + az;
            const maxAxis = Math.max(ax, ay, az);
            if (Math.abs(sum - 1) <= 0.06 && Math.abs(maxAxis - 1) <= 0.06) {
              this._rawLink(a.id, b.id, true);
              this._autoEdges.push([a.id, b.id]);
            }
          }
        }
      }
    }
  }

  /** Move a node (used by moving mechanisms) then refresh the rules. */
  moveNode(id, position, refresh = true, normal = null) {
    const n = this.nodes.get(id);
    if (n) {
      n.position.copy(position);
      if (normal) n.normal.copy(normal).normalize();
    }
    if (refresh) this.refresh();
  }

  findPath(startId, goalId) {
    const startNode = this.nodes.get(startId);
    const goal = this.nodes.get(goalId);
    if (!this.isNodeActive(startNode) || !this.isNodeActive(goal)) return null;
    if (startId === goalId) return [startId];

    const open = new Set([startId]);
    const cameFrom = new Map();
    const g = new Map([[startId, 0]]);

    while (open.size) {
      let current = null, best = Infinity;
      for (const id of open) {
        const f = (g.get(id) ?? Infinity) + this.nodes.get(id).position.distanceTo(goal.position) * 0.001;
        if (f < best) { best = f; current = id; }
      }
      if (current === goalId) {
        const path = [];
        let cur = goalId;
        while (cur !== undefined) { path.unshift(cur); cur = cameFrom.get(cur); }
        return path;
      }
      open.delete(current);
      const node = this.nodes.get(current);
      for (const nb of node.neighbors) {
        const nn = this.nodes.get(nb);
        if (!this.isNodeActive(nn)) continue;
        const t = (g.get(current) ?? Infinity) + 1 + Math.abs(nn.position.y - node.position.y) * 0.1;
        if (t < (g.get(nb) ?? Infinity)) {
          cameFrom.set(nb, current);
          g.set(nb, t);
          open.add(nb);
        }
      }
    }
    return null;
  }
}
