// Graph structure, dynamic illusion connections, and A* pathfinding

export class WalkGraph {
  constructor() {
    this.nodes = new Map(); // id -> { id, position: THREE.Vector3, staticNeighbors: Set, dynamicNeighbors: Set }
    this.dynamicRules = []; // list of conditional connection rules: { conditionFn, fromId, toId }
  }

  addNode(id, position, metadata = {}) {
    if (!this.nodes.has(id)) {
      this.nodes.set(id, {
        id,
        position: position.clone(),
        neighbors: new Set(),
        metadata: { ...metadata }
      });
    }
    return this.nodes.get(id);
  }

  addEdge(fromId, toId, bidirectional = true) {
    const nFrom = this.nodes.get(fromId);
    const nTo = this.nodes.get(toId);
    if (nFrom && nTo) {
      nFrom.neighbors.add(toId);
      if (bidirectional) {
        nTo.neighbors.add(fromId);
      }
    }
  }

  removeEdge(fromId, toId, bidirectional = true) {
    const nFrom = this.nodes.get(fromId);
    const nTo = this.nodes.get(toId);
    if (nFrom) nFrom.neighbors.delete(toId);
    if (bidirectional && nTo) nTo.neighbors.delete(fromId);
  }

  // Register a dynamic link that is active when a condition is met (e.g. rotator angle == 90)
  addConditionalEdge(fromId, toId, conditionFn, bidirectional = true) {
    this.dynamicRules.push({
      fromId,
      toId,
      conditionFn,
      bidirectional
    });
  }

  // Re-evaluate all conditional edges
  updateDynamicEdges() {
    for (const rule of this.dynamicRules) {
      const active = rule.conditionFn();
      if (active) {
        this.addEdge(rule.fromId, rule.toId, rule.bidirectional);
      } else {
        this.removeEdge(rule.fromId, rule.toId, rule.bidirectional);
      }
    }
  }

  // Find shortest path using A*
  findPath(startId, goalId) {
    if (!this.nodes.has(startId) || !this.nodes.has(goalId)) {
      return null;
    }

    if (startId === goalId) {
      return [this.nodes.get(startId).position.clone()];
    }

    const startNode = this.nodes.get(startId);
    const goalNode = this.nodes.get(goalId);

    const openSet = new Set([startId]);
    const cameFrom = new Map();

    const gScore = new Map();
    gScore.set(startId, 0);

    const fScore = new Map();
    fScore.set(startId, startNode.position.distanceTo(goalNode.position));

    while (openSet.size > 0) {
      // Find node in openSet with lowest fScore
      let currentId = null;
      let lowestF = Infinity;
      for (const id of openSet) {
        const score = fScore.get(id) ?? Infinity;
        if (score < lowestF) {
          lowestF = score;
          currentId = id;
        }
      }

      if (currentId === goalId) {
        // Reconstruct path
        const pathPoints = [];
        let curr = goalId;
        while (curr) {
          pathPoints.unshift(this.nodes.get(curr).position.clone());
          curr = cameFrom.get(curr);
        }
        return pathPoints;
      }

      openSet.delete(currentId);
      const currentNode = this.nodes.get(currentId);

      for (const neighborId of currentNode.neighbors) {
        const neighborNode = this.nodes.get(neighborId);
        if (!neighborNode) continue;

        // Weight can be physical distance or uniform 1 for illusion edges
        const tentativeG = (gScore.get(currentId) ?? Infinity) + 1;

        if (tentativeG < (gScore.get(neighborId) ?? Infinity)) {
          cameFrom.set(neighborId, currentId);
          gScore.set(neighborId, tentativeG);
          fScore.set(neighborId, tentativeG + neighborNode.position.distanceTo(goalNode.position));
          openSet.add(neighborId);
        }
      }
    }

    return null; // No path found
  }
}
