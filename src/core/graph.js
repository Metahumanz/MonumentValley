// Walk graph with dynamic (illusion) connections and A* pathfinding.

export class WalkGraph {
  constructor() {
    this.nodes = new Map();   // id -> { id, position, neighbors:Set }
    this.rules = [];          // { ids:[...], when:()=>bool, chain:bool }
    this._active = new Set(); // rule indices currently applied
  }

  addNode(id, position) {
    let node = this.nodes.get(id);
    if (!node) {
      node = { id, position: position.clone(), neighbors: new Set() };
      this.nodes.set(id, node);
    } else {
      node.position.copy(position);
    }
    return node;
  }

  has(id) { return this.nodes.has(id); }
  pos(id) { const n = this.nodes.get(id); return n ? n.position : null; }

  link(a, b, bidirectional = true) {
    const na = this.nodes.get(a), nb = this.nodes.get(b);
    if (!na || !nb || a === b) return;
    na.neighbors.add(b);
    if (bidirectional) nb.neighbors.add(a);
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
    this.rules.push({ ids: ids.slice(), when, bidirectional });
    this.refresh();
  }

  refresh() {
    this.rules.forEach((rule, i) => {
      const on = !!rule.when();
      const was = this._active.has(i);
      if (on && !was) {
        this._active.add(i);
        this.chain(rule.ids, rule.bidirectional);
      } else if (!on && was) {
        this._active.delete(i);
        for (let k = 0; k < rule.ids.length - 1; k++) {
          this.unlink(rule.ids[k], rule.ids[k + 1], rule.bidirectional);
        }
      }
    });
  }

  /** Move a node (used by sliding mechanisms) then refresh the rules. */
  moveNode(id, position) {
    const n = this.nodes.get(id);
    if (n) n.position.copy(position);
    this.refresh();
  }

  findPath(startId, goalId) {
    if (!this.nodes.has(startId) || !this.nodes.has(goalId)) return null;
    if (startId === goalId) return [startId];

    const open = new Set([startId]);
    const cameFrom = new Map();
    const g = new Map([[startId, 0]]);
    const goal = this.nodes.get(goalId);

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
        if (!nn) continue;
        const t = (g.get(current) ?? Infinity) + 1 + Math.abs(nn.position.y - node.position.y) * 0.2;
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
