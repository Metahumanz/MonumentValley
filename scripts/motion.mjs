// Sample the actual route tweens at a fixed cadence, including chained switches.
export function virtualClock() {
  let now = 0;
  const start = TWEEN.Tween.prototype.start;
  TWEEN.Tween.prototype.start = function (time = now, ...args) {
    return start.call(this, time, ...args);
  };
  return () => {
    now += 20;
    TWEEN.update(now);
  };
}

// Separating-axis test for two oriented boxes. A broad phase rejects distant pairs.
function box(mesh, name, owner) {
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const local = mesh.geometry.boundingBox;
  const world = mesh.matrixWorld;
  const axes = [0, 1, 2].map(i => new THREE.Vector3().setFromMatrixColumn(world, i));
  const half = local.getSize(new THREE.Vector3()).multiplyScalar(0.5).toArray();
  axes.forEach((axis, i) => { half[i] *= axis.length(); axis.normalize(); });
  return { name, owner, axes, half, center: local.getCenter(new THREE.Vector3()).applyMatrix4(world),
    bounds: local.clone().applyMatrix4(world) };
}

function overlap(a, b) {
  if (!a.bounds.intersectsBox(b.bounds)) return 0;
  const delta = b.center.clone().sub(a.center);
  let depth = Infinity;
  const radius = (o, n) => o.axes.reduce((s, v, i) => s + Math.abs(v.dot(n)) * o.half[i], 0);
  const axes = [...a.axes, ...b.axes];
  for (const x of a.axes) for (const y of b.axes) axes.push(new THREE.Vector3().crossVectors(x, y));
  for (const axis of axes) {
    if (axis.lengthSq() < 1e-9) continue;
    axis.normalize();
    depth = Math.min(depth, radius(a, axis) + radius(b, axis) - Math.abs(delta.dot(axis)));
    if (depth <= 0) return 0;
  }
  return depth;
}

// Keep the individual boxes for inspection before the renderer batches them.
export function trackStone(Terrain) {
  const build = Terrain.prototype.build;
  Terrain.prototype.build = function () {
    this.inspected = [];
    const add = this.group.add;
    this.group.add = mesh => {
      if (mesh.isMesh && mesh.visible && (mesh.geometry.type === 'BoxGeometry' || mesh.userData.bridgeSupport)) this.inspected.push(mesh);
      return add.call(this.group, mesh);
    };
    try { return build.call(this); } finally { this.group.add = add; }
  };
}

// The clutch animation continues after the last bridge has stopped.
// Measure actual vertices, since rotating the square bounds of a gear
// would report collisions in the empty corners.
function inspectVault(builder) {
  const train = builder.group.getObjectByName('vaultDrive');
  const hinge = train.getObjectByName('clutchHinge');
  const cogs = [0,1,2,3].map(i=>train.getObjectByName('cog'+i));
  const [a,b] = ['gear_a','gear_b'].map(id=>builder.mechanisms.find(m=>m.id===id));
  const stats = {frames:0, folding:0, above:Infinity, below:Infinity};
  const point = new THREE.Vector3();
  return { stats, sample() {
    const root = train.parent;
    root.updateWorldMatrix(true,true);
    const [left,first,last,right] = cogs.map(o=>o.rotation.x);
    if (Math.abs(left-a.group.rotation.y)>1e-6 || Math.abs(right-b.group.rotation.y-Math.PI/10)>1e-6)
      throw Error('Bridge shaft slipped');
    // Ten teeth. The sum of adjacent angles must stay half a pitch
    // out of phase, even while a reverse drag passes through zero.
    if (b.locked && [left+first,first+last,last+right].some(angle=>Math.abs(Math.cos(5*angle))>1e-5))
      throw Error('Adjacent teeth out of phase');
    if (hinge.rotation.z) {
      if (hinge.position.x<=cogs[0].geometry.parameters.options.depth) throw Error('Idlers still engaged');
      if (Math.abs(hinge.rotation.z)<Math.PI/2) stats.folding++;
    }
    const top = Math.min(...[a,b].map(m=>new THREE.Box3().setFromObject(m.tiles[0].object).min.y));
    const down = new THREE.Raycaster(root.getWorldPosition(point).add(new THREE.Vector3(3.75,0,0)),new THREE.Vector3(0,-1,0));
    const floor = down.intersectObject(builder.compassRings[1],true)[0].point.y;
    train.traverseVisible(mesh=>{
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position;
      for (let i=0; i<pos.count; i++) {
        const y = point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld).y;
        stats.above=Math.min(stats.above,top-y);
        stats.below=Math.min(stats.below,y-floor);
      }
    });
    if (Math.min(stats.above,stats.below)<=0) throw Error('Clipped drive '+JSON.stringify(stats));
    stats.frames++;
  }};
}

export function inspector(g) {
  const tracked = g.builder;
  const vault = g.currentLevel.id===5 ? inspectVault(tracked) : null;
  const cargo = tracked.group.getObjectByName('lockFloat');
  const hits = new Map(), seen = new Set(), hidden = new Map();
  const docks = new Set(), gaps = new Map();
  let frames = 0, elapsed = 0;
  const checkDock = () => {
    const { graph } = g.builder;
    const { sx, sz } = g.cameraRig.getViewSigns();
    for (const a of graph.nodes.values()) {
      if (!a.owner || !graph.isNodeActive(a)) continue;
      for (const id of a.neighbors) {
        const b = graph.nodes.get(id);
        if (!graph.isLinked(a.id, id) || b.owner === a.owner || graph.isPortal(a.id, id)) continue;
        const key = [a.id, id].sort().join('/');
        docks.add(key);
        const delta = a.position.clone().sub(b.position);
        const na = a.normal, nb = b.normal;
        if (na && nb && Math.abs(na.dot(nb)) < 0.2) {
          const da = Math.abs(Math.abs(delta.dot(na)) - 0.5);
          const db = Math.abs(Math.abs(delta.dot(nb)) - 0.5);
          const perp = delta.clone().addScaledVector(na, -delta.dot(na)).addScaledVector(nb, -delta.dot(nb)).length();
          if (da > 0.03 || db > 0.03 || perp > 0.03) gaps.set(key, delta.toArray());
          continue;
        }
        if (na && na.y < 0.99) {
          const nd = Math.abs(delta.dot(na));
          delta.addScaledVector(na, -delta.dot(na));
          const man = Math.abs(delta.x) + Math.abs(delta.y) + Math.abs(delta.z);
          if (nd > 0.03 || Math.abs(man - 1) > 0.03) gaps.set(key, delta.toArray());
          continue;
        }
        const k = Math.abs(delta.y) > 0.9 ? delta.y : 0;
        const x = Math.abs(delta.x - k * sx), z = Math.abs(delta.z - k * sz);
        if (Math.min(x,z) > 0.02 || Math.abs(Math.max(x,z) - 1) > 0.02 ||
          (!k && !b.stairDir && Math.abs(delta.y) > 0.02)) gaps.set(key, delta.toArray());
      }
    }
  };
  const foundations = [];
  g.builder.group.traverse(group => {
    if (!group.userData.fixedMasonry) return;
    group.traverse(mesh => {
      if (mesh.isMesh) foundations.push({ mesh, group });
    });
  });
  const sample = () => {
    const { builder, activeAct } = g;
    if (builder !== tracked) throw Error('Motion inspector cannot span different chapters');
    elapsed += 0.02;
    for (const animator of builder.animators) animator(elapsed);
    if (vault && activeAct===2) vault.sample();
    const active = o => !o.act || !activeAct || o.act === activeAct;
    const mechanisms = builder.mechanisms.filter(active);
    if (!mechanisms.some(m => m.inTransit)) return;
    frames++;
    builder.group.updateMatrixWorld(true);
    const stone = [];
    for (const { mesh, group } of foundations) {
      if (active(group.userData)) stone.push(box(mesh, group.name, group));
    }
    for (const t of builder.terrains.filter(active)) {
      for (const mesh of t.inspected) {
        mesh.updateMatrix();
        mesh.matrixWorld.multiplyMatrices(t.group.matrixWorld, mesh.matrix);
        stone.push(box(mesh, t.name + '/' + (mesh.name || 'stair'), t));
      }
    }
    const decks = [];
    if (cargo && activeAct===2) {
      const mover = mechanisms.find(m => m.id==='sluice' && m.inTransit) ||
        mechanisms.find(m => m.id==='float_barge');
      cargo.traverseVisible(mesh => {
        if (mesh.isMesh) decks.push(box(mesh,'lockFloat',mover));
      });
    }
    for (const m of mechanisms) {
      if (m.handle?.userData.pullGrip && m.handle.visible) {
        if (m.inTransit) seen.add(m.id);
        decks.push(box(m.handle.children[0], m.id + '/grip', m));
      }
      for (const part of m.group.children) {
        if (!part.userData.archFragment) continue;
        if (m.inTransit) seen.add(m.id);
        decks.push(box(part, m.id + '/arch', m));
      }
      const totem = m.group.children.find(o => o.userData.isTotem);
      if (totem) {
        for (const block of totem.children) {
          if (block.isMesh && !block.material.transparent) decks.push(box(block, m.id + '/body', m));
        }
      }
      for (const tile of m.tiles) {
        const mesh = tile.object.children[0] || tile.object;
        decks.push(box(mesh, tile.id, m));
        const trim = tile.object.children[1];
        if (trim?.isMesh) decks.push(box(trim, tile.id + '/trim', m));
        for (const part of tile.object.children) {
          if (part.userData.ridingTongue) decks.push(box(part,tile.id+'/tongue',m));
        }
        if (m.inTransit) {
          seen.add(m.id);
          if (builder.graph.isNodeActive(builder.graph.nodes.get(tile.id))) throw Error('Live moving node ' + tile.id);
        }
      }
    }
    for (const a of decks) {
      if (!a.owner.inTransit) continue;
      for (const b of [...stone, ...decks]) {
        if (a.owner === b.owner) continue;
        const depth = overlap(a, b);
        const key = a.name + ' / ' + b.name;
        if (depth > 0.005 && depth > (hits.get(key) || 0)) hits.set(key, +depth.toFixed(4));
      }
    }
    const direction = g.cameraRig.getCamDir();
    // A handle may still be pickable through a solid wall. Check the
    // sightline to the grip during travel, including the last drag sample.
    for (const m of mechanisms) {
      if (!m.inTransit || !m.handle?.userData.pullGrip || !m.handle.visible) continue;
      const grip = m.handle.children[0].getWorldPosition(new THREE.Vector3());
      const sightline = new THREE.Ray(grip, direction);
      const cover = stone.find(item => sightline.intersectsBox(item.bounds));
      if (cover) hidden.set(m.id + '/grip', cover.name);
    }
    const up = new THREE.Vector3(0, 1, 0);
    const head = g.ida.group.position.clone().addScaledVector(g.ida.surfaceNormal || up, 0.59);
    const ray = new THREE.Ray(head, direction);
    const target = new THREE.Vector3();
    for (const item of [...stone, ...decks]) {
      if (ray.intersectBox(item.bounds, target) && head.distanceTo(target) > 0.15) {
        hidden.set(g.ida.currentTileId, item.name);
        break;
      }
    }
  };
  return { sample, checkDock, report: () => ({frames, vault:vault?.stats, foundations:foundations.length, docks:docks.size, gaps:Object.fromEntries(gaps), moving:[...seen], hits:Object.fromEntries(hits), hidden:Object.fromEntries(hidden)}) };
}
