import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

runInThisContext(readFileSync('libs/three.min.js', 'utf8'));
const { Builder, DIRS } = await import('../src/core/builder.js');

test('detours only replace complete actions and cannot silently go stale', async () => {
  const { browserRoutes, reroute } = await import('./routes.mjs');
  assert.throws(()=>reroute('high_seal goal',['seal','clutch']), /Missing/);
  assert.throws(()=>reroute('key turn key',['key','landing']), /Ambiguous/);
  assert.throws(()=>reroute('key turn key',['turn','turn']), /Unchanged/);
  const standard = browserRoutes(false,false);
  for (const reverse of [false,true]) {
    const detours = browserRoutes(true,reverse);
    detours.forEach((route,k)=>assert.notEqual(route,standard[k]));
    assert.match(detours[3], /lift_a_top m3 lift_a_top m3 @0/);
    assert.ok(detours[7].includes(reverse ? '-core_arm' : '#core_arm'));
    if (reverse) assert.notEqual(browserRoutes(false,true)[7],standard[7]);
  }
});

test('winning walks keep repeated supports even after long detours that rejoin an old state', async () => {
  const { auditWalkOrder } = await import('./walk-order.mjs');
  const world = {surfaces: new Map()};
  function node(tile, support = tile) {
    world.surfaces.set(tile, support);
    return {world, tile, next: []};
  }
  function link(from, next, a = {to: next.tile}) {
    from.next.push({a, next});
    if (!next.parent && next !== root) Object.assign(next, {parent: from, action: a});
    return next;
  }
  const root = node('start');
  const near = link(root, node('near', 'raft'));
  const far = link(near, node('far', 'raft'));
  const pier = link(far, node('pier'));
  const goal = link(pier, node('goal'));
  link(far, near);
  const moved = link(near, node('out', 'raft'), {control: 'send'});
  link(link(moved, node('other-end', 'raft')), pier);
  assert.deepEqual(auditWalkOrder(root, goal), {required: 4});

  // More steps than the current solution. Reach the same pier late, with
  // just one walk on the raft. A first-visit-only search would miss this.
  const back = link(moved, node('bank'));
  link(link(back, node('arch')), pier);
  const result = auditWalkOrder(root, goal);
  assert.equal(result.missing, 'raft');
  assert.deepEqual(result.witness.map(a => a.to ?? a.control),
    ['near', 'send', 'bank', 'arch', 'pier', 'goal']);
  world.surfaces.delete('arch');
  assert.throws(() => auditWalkOrder(root, goal), /Missing support/);
});

function fixture(grounded = false) {
  const b = new Builder();
  b.pal('stone', 0x888888);
  b.pal('gold', 0xffcc33);
  return { b, t: b.terrain({ grounded }) };
}

function surface(t, x, z) {
  t.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
  return ray.intersectObjects(t.group.children, true).find(hit => hit.object.visible);
}

test('stacked stone preserves the material of the upper cell', () => {
  const { b, t } = fixture();
  t.fill(0, 0, 0);
  t.cell(0, 1, 0, { palette: 'gold' });
  t.build();
  assert.ok(surface(t, 0, 0).object.material === b.get('gold').material);
});

test('replacing a block and revising stairs updates geometry, graph and picker together', () => {
  for (const [dir, [dx, dz]] of Object.entries(DIRS)) {
    const { b, t } = fixture();
    t.cell(2, 1, 3, { id: 'step' });
    t.stairs(2, 1, 3, 'z+', 1, { steps: 2 });
    t.stairs(2, 1, 3, dir, 1, { steps: 4, palette: 'gold' });
    t.build();
    assert.equal(b.graph.pos('step').y, 0.5);
    assert.equal(b.pickers.length, 1);
    assert.equal(b.pickers[0].object.position.y, 0.5);
    assert.equal(b.solids.length, 1);
    for (let i = 0; i < 4; i++) {
      const d = (i + 0.5) / 4 - 0.5;
      const hit = surface(t, 2 + dx * d, 3 + dz * d);
      assert.equal(hit.point.y, 1 - i / 4);
      assert.ok(hit.object.material === b.get('gold').material);
    }
  }
});

test('arched windows face outward on all sides and clear adjacent roofs', () => {
  const { t } = fixture(true);
  t.cell(0, 2, 0);
  t.cell(1, 1, 0);
  t.build();
  t.group.updateMatrixWorld(true);
  for (const [dx, dz] of Object.values(DIRS)) {
    const ray = new THREE.Raycaster(new THREE.Vector3(dx * 0.9, 1.1, dz * 0.9), new THREE.Vector3(-dx, 0, -dz));
    const hit = ray.intersectObjects(t.group.children).find(h => h.object.visible);
    assert.ok(Math.abs(hit.distance - (dx === 1 ? 0.4 : 0.555)) < 1e-5);
    assert.equal(!!hit.object.material.userData.carved, dx !== 1);
  }
});

runInThisContext(readFileSync('libs/tween.umd.js', 'utf8'));
const { Ida } = await import('../src/entities.js');

test('lifting the cap fades the brim shadow and a restart restores it', () => {
  TWEEN.removeAll();
  const actor = new Ida();
  const colors = actor.head.geometry.attributes.color.array;
  const shaded = colors.slice();
  actor.celebrate();
  const toss = actor._activeTweens[0];
  toss.update(toss._startTime + toss._duration);
  assert.ok(colors.some((v, i) => v > shaded[i]));
  actor.stopImmediate();
  assert.deepEqual(colors, shaded);
});

test('straight paths cruise across tile and illusion joins at different frame rates', () => {
  for (const fps of [30, 60, 120]) {
    for (const depth of [0, 2]) {
      TWEEN.removeAll();
      const actor = new Ida();
      const path = [0, 1, 2, 3, 4].map(z => {
        const y = z >= 2 ? depth : 0;
        return { id: String(z), position: new THREE.Vector3(y, y, z + y) };
      });
      actor.walkPath(path);
      const start = actor._activeTweens[0]._startTime;
      let last = -1;
      for (let ms = 0; ms < 1280; ms += 1000 / fps) {
        TWEEN.update(start + ms);
        const { y, z } = actor.group.position;
        const along = z-y;
        assert.ok(along >= last && along <= 4);
        if (ms < 80) assert.ok(along <= ms/320 + 1e-6);
        else if (ms > 1200) assert.ok(along >= ms/320 - 1e-6);
        else assert.ok(Math.abs(along - ms/320) < 1e-6);
        last = along;
      }
      TWEEN.update(start + 1281);
      assert.equal(actor.isMoving, false);
      assert.equal(actor.currentTileId, '4');
    }
  }
});

test('corners transfer weight in place then resume walking through irregular frame intervals', () => {
  TWEEN.removeAll();
  const actor = new Ida();
  const path = [[0,0],[0,1],[1,1],[1,2]].map(([x,z], id) =>
    ({ id: String(id), position: new THREE.Vector3(x,0,z) }));
  actor.walkPath(path);
  const start = actor._activeTweens[0]._startTime;
  const turn = 52 + Math.PI/2 * 68;
  for (const [i,begin] of [0,320,640+turn].entries()) {
    const hold = i===0 ? 0 : turn;
    for (const ms of [0,5,79,127,hold+90,hold+198,hold+305].sort((a,b)=>a-b)) {
      TWEEN.update(start+begin+ms);
      const { x, z } = actor.group.position;
      assert.ok(Math.abs(i===1 ? z-1 : x-(i===0 ? 0 : 1)) < 1e-6);
      if (ms < hold) {
        assert.ok(Math.abs(x+z-i)<1e-6);
        assert.ok(actor.legs.some(l=>l.foot.position.y===0));
      }
      if (ms>=hold+80 && ms<=hold+240) assert.ok(Math.abs(x+z-i-(ms-hold)/320)<1e-6);
    }
  }
  TWEEN.update(start+961+2*turn);
  assert.equal(actor.isMoving, false);
});

test('extending a straight route mid-stride preserves speed and updates the goal', () => {
  TWEEN.removeAll();
  const { b, t } = fixture();
  const ids = [0, 1, 2, 3].map(z => t.cell(0, 0, z));
  b.graph.chain(ids);
  b.graph.refresh();
  const path = ids.map(id => b.graph.nodes.get(id));
  const actor = new Ida();
  let done = 0;
  actor.walkPath(path.slice(0, 3), null, () => assert.fail('obsolete goal'), b.graph);
  const start = actor._activeTweens[0]._startTime;
  TWEEN.update(start + 180);
  actor.walkPath(path, null, () => done++, b.graph);
  TWEEN.update(start + 400);
  assert.ok(Math.abs(actor.group.position.z - 1.25) < 1e-6);
  TWEEN.update(start + 1025);
  assert.equal(actor.currentTileId, ids[3]);
  assert.equal(done, 1);
});

test('alternating support feet stay planted and the torso shifts over them', () => {
  const actor = new Ida();
  const path = [0, 1, 2, 3].map(z => ({ id: String(z), position: new THREE.Vector3(0, 0, z) }));
  actor.walkPath(path);
  const first = actor._activeTweens[0];
  first.update(first._startTime + first._duration + 1);
  const tween = actor._activeTweens[0];
  for (const beat of [0, 1]) {
    const side = beat === 0 ? 1 : -1;
    const support = actor.legs.find(l => l.side === side);
    const free = actor.legs.find(l => l.side !== side);
    let contact;
    for (const f of [0.15, 0.5, 0.85]) {
      tween.update(tween._startTime + tween._duration * (beat + f) / 2);
      const p = support.foot.getWorldPosition(new THREE.Vector3());
      if (contact) assert.ok(p.distanceTo(contact) < 1e-6);
      contact = p;
      assert.equal(p.y, 0);
      assert.ok(free.foot.position.y > 0);
      assert.ok(side * actor.body.position.x > 0);
    }
  }
  actor.stopImmediate();
  assert.ok(actor.legs.every(l => !l.foot.position.y && !l.foot.position.z));
  assert.equal(actor.isMoving, false);
});

test('stair contacts land on visible treads ascending and descending', () => {
  const { b, t } = fixture();
  const ids = [t.cell(-1, 2, 0), ...t.stairs(0, 2, 0, 'x+', 2), t.cell(2, 0, 0)];
  b.graph.chain(ids);
  b.graph.refresh();
  t.build();
  for (const route of [ids, [...ids].reverse()]) {
    const actor = new Ida();
    actor.group.rotation.y = route === ids ? Math.PI / 2 : -Math.PI / 2;
    actor.walkPath(route.map(id => b.graph.nodes.get(id)), null, null, b.graph);
    for (let i = 1; i < route.length; i++) {
      const tween = actor._activeTweens[0];
      assert.equal(actor._isCrossingIllusion, false);
      for (let k = 1; k < 40; k++) {
        tween.update(tween._startTime + tween._duration * k / 40);
        if (i === 2) {
          assert.equal(tween._duration, 320 * Math.sqrt(3));
          const expected = route === ids ? 0.125 + k / 40 : 1.125 - k / 40;
          assert.ok(Math.abs(actor.group.position.x - expected) < 1e-6);
        }
        const feet = actor.legs.map(l => l.foot.getWorldPosition(new THREE.Vector3()));
        const gaps = feet.map(p => p.y - surface(t, p.x, p.z).point.y);
        assert.ok(gaps.some(gap => Math.abs(gap) < 1e-5), 'missing support foot');
        assert.ok(gaps.every(gap => gap >= -1e-5), 'shoe below stone ' + JSON.stringify({i,k,feet,gaps}));
      }
      tween.update(tween._startTime + tween._duration + 1);
    }
    actor.stopImmediate();
    TWEEN.removeAll();
  }
});

test('shoes, legs and cloth clear stair edges through stops, reversals and turns', () => {
  const vertex = new THREE.Vector3();
  for (const [dir, [dx, dz]] of Object.entries(DIRS)) {
    const { b, t } = fixture();
    const ids = [t.cell(-dx, 2, -dz), ...t.stairs(0, 2, 0, dir, 2), t.cell(2*dx, 0, 2*dz)];
    b.graph.chain(ids);
    b.graph.refresh();
    t.build();
    // Probe the actual stone, including the landings. A shoe can clear its
    // support point while its toe or the trailing hem cuts into a higher step.
    const heights = Array.from({length: 10}, (_, k) => {
      const along = (k - 0.5) / 4 - 0.5;
      return surface(t, dx * along, dz * along).point.y;
    });
    const height = point => {
      const along = dx * point.x + dz * point.z;
      return heights[THREE.MathUtils.clamp(1 + Math.floor(4 * (along + 0.5)), 0, 9)];
    };
    for (const order of [ids, [...ids].reverse()]) {
      const actor = new Ida();
      const yaw = Math.atan2(dx, dz) + (order === ids ? 0 : Math.PI);
      const meshes = [actor.gown, actor.gown.children[0], ...actor.cape.children,
        ...actor.legs.flatMap(leg => [leg.foot.children[0], leg.thigh, leg.shin])];
      const check = () => {
        actor.group.updateMatrixWorld(true);
        for (const mesh of meshes) {
          const points = mesh.geometry.attributes.position;
          for (let j = 0; j < points.count; j++) {
            vertex.fromBufferAttribute(points, j).applyMatrix4(mesh.matrixWorld);
            if (vertex.y < height(vertex) - 1e-5) {
              assert.fail('Stair intersection '+dir+' '+vertex.toArray()+' below '+height(vertex));
            }
          }
        }
        for (const leg of actor.legs) {
          assert.ok(leg.thigh.scale.y + leg.shin.scale.y < 0.55, 'stretched leg at landing');
        }
      };
      const walk = route => {
        actor.walkPath(route.map(id => b.graph.nodes.get(id)), null, null, b.graph);
        for (let i = 1; i < route.length; i++) {
          const tween = actor._activeTweens[0];
          for (let k = 0; k < 160; k++) {
            tween.update(tween._startTime + tween._duration * k / 160);
            check();
          }
          tween.update(tween._startTime + tween._duration + 1);
        }
        check();
        actor.stopImmediate();
        TWEEN.removeAll();
      };
      actor.group.rotation.y = yaw;
      walk(order);
      actor.group.rotation.y = yaw;
      walk(order.slice(0, 2));
      actor.group.rotation.y = yaw + Math.PI;
      walk(order.slice(1, 3));
      actor.group.rotation.y = yaw;
      walk(order.slice(2));
      assert.deepEqual(actor.cape.scale.toArray(), [1, 1, 1]);
    }
  }
});

test('a half-turn takes four alternating pivot steps with a fixed stance foot', () => {
  const actor = new Ida();
  actor.walkPath([0, -1].map(z => ({ id: String(z), position: new THREE.Vector3(0, 0, z) })));
  const tween = actor._activeTweens[0];
  const turnMs = tween._duration - 320;
  assert.ok(turnMs > 240 && turnMs < 280);
  for (let i = 0; i < 4; i++) {
    let anchor;
    for (const f of [0.15, 0.5, 0.85]) {
      tween.update(tween._startTime + turnMs * (i + f) / 4);
      const foot = actor.legs[i % 2].foot.getWorldPosition(new THREE.Vector3());
      assert.equal(foot.y, 0);
      if (anchor) assert.ok(foot.distanceTo(anchor) < 1e-6);
      anchor = foot;
      assert.ok(actor.legs[1 - i % 2].foot.position.y > 0);
      assert.equal(actor.group.position.length(), 0);
    }
  }
  actor.stopImmediate();
  assert.ok(actor.legs.every(leg => leg.foot.rotation.y === 0));
});

const { Crow, Totem } = await import('../src/entities.js');

test('celebration keeps the arrival heading instead of snapping to world forward', () => {
  TWEEN.removeAll();
  const actor = new Ida();
  actor.group.rotation.y = Math.PI;
  const heading = actor.group.quaternion.clone();
  actor.celebrate();
  assert.ok(actor.group.quaternion.angleTo(heading)<1e-6);
  actor.stopImmediate();
  TWEEN.removeAll();
});

test('wall strides plant the same sole through the support interval', () => {
  TWEEN.removeAll();
  const actor = new Ida();
  const normal = new THREE.Vector3(0,0,1);
  actor.orientOnSurface(normal,new THREE.Vector3(0,1,0));
  const { b } = fixture();
  for (const y of [0,1]) b.wallTile(0,y,0,normal,{id:String(y),pal:b.get('stone')});
  b.graph.link('0','1');
  b.graph.refresh();
  actor.walkPath(['0','1'].map(id => b.graph.nodes.get(id)),null,null,b.graph);
  const tween = actor._activeTweens[0];
  const foot = actor.legs.find(l => l.side===-1).foot;
  let planted;
  for (const p of [.21,.27,.36,.45]) {
    tween.update(tween._startTime+tween._duration*p);
    const pos = foot.getWorldPosition(new THREE.Vector3());
    if (planted) assert.ok(pos.distanceTo(planted)<1e-6);
    planted = pos;
  }
  actor.stopImmediate();
  TWEEN.removeAll();
});

test('patrolling crow turns before stepping and triggers arrival only on landing', () => {
  let arrivals = 0;
  const crow = new Crow([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)], () => arrivals++);
  crow.stepPatrol();
  let tween = crow._tween;
  tween.update(tween._startTime + tween._duration * 0.4);
  assert.equal(arrivals, 0);
  assert.ok(crow.feet.some(f => f.position.y > 0.02));
  tween.update(tween._startTime + tween._duration + 1);
  assert.equal(arrivals, 1);
  crow.stepPatrol();
  tween = crow._tween;
  tween.update(tween._startTime + 115);
  assert.equal(crow.group.position.z, 1);
  assert.ok(Math.abs(crow.group.rotation.y - Math.PI / 2) < 0.1);
  crow.destroy();
  TWEEN.removeAll();
});

test('Totem inertia stays between plinth and rigid rider surface', () => {
  const totem = new Totem('passenger', { rideable: true });
  const ferry = { group: new THREE.Group(), b: new Builder() };
  totem.mount(ferry);
  const tick = ferry.b.animators[0];
  tick(0);
  ferry.group.position.x = 1;
  tick(0.05);
  assert.ok(totem.blocks[2].position.x < 0);
  totem.settleBounce();
  for (let i = 1; i <= 60; i++) {
    tick(0.05 + i / 60);
    TWEEN.update(TWEEN.now() + i * 17);
    assert.ok(Math.abs(totem.blocks[2].position.x) <= 0.055);
    assert.equal(totem.blocks[3].position.x, 0);
    assert.ok(Math.abs(totem.blocks[3].position.y + 0.36) < 1e-6);
    assert.equal(totem.group.scale.y, 1);
  }
  assert.ok(Math.abs(totem.blocks[2].position.x) < 0.0001);
  totem.destroy();
  TWEEN.removeAll();
});

test('carved walls close every reveal and stay within the original shaft', async () => {
  const { carvedWall } = await import('../src/core/facade.js');
  for (const style of ['star','sandstone','tide']) {
    for (const exposed of [1, 1.4, 2.4, 8]) {
      const wall = carvedWall(8, style, exposed);
      const { position } = wall.attributes;
      const edges = new Map();
      const points = [];
      for (let i = 0; i < position.count; i++) {
        const p = new THREE.Vector3().fromBufferAttribute(position,i);
        assert.ok(Math.abs(p.x) <= 0.5 && p.y >= -8 && p.y <= 0 && p.z <= 0 && p.z >= -0.156);
        points.push(p.toArray().join(','));
      }
      const index = wall.index.array;
      for (let i = 0; i < index.length; i += 3) {
        for (let j = 0; j < 3; j++) {
          const a = points[index[i+j]], b = points[index[i+(j+1)%3]];
          const key = [a,b].sort().join('/');
          edges.set(key, (edges.get(key) || 0) + (a < b ? 1 : -1));
        }
      }
      // Only the four perimeter edges should remain unpaired.
      assert.equal([...edges.values()].filter(Boolean).length, 4);
    }
  }
});

test('a mixed-stone arcade has one continuous opening and level paving', () => {
  for (const support of ['x','z']) {
    const { b } = fixture();
    const t = b.terrain({ support, grounded: false });
    const dx = support === 'x' ? 1 : 0, dz = 1 - dx;
    t.cell(0, 1, 0);
    t.cell(dx, 1, dz, { palette: 'gold' });
    t.build();
    for (const x of [-0.48,0.49,0.51,1.48]) {
      assert.equal(surface(t,x*dx,x*dz).point.y, 1);
    }
    const supports = t.group.children.filter(m => m.userData.bridgeSupport);
    assert.equal(supports.length, 1);
    const ray = new THREE.Raycaster(new THREE.Vector3(dx/2+dz,0.36,dz/2+dx),new THREE.Vector3(-dz,0,-dx));
    assert.equal(ray.intersectObjects(supports).length, 0);
    ray.ray.origin.y = 0.74;
    assert.ok(ray.intersectObjects(supports).length > 0);
  }
});

test('fractured arch clears its fixed counterpart throughout the turn', async () => {
  const { brokenCrossing } = await import('../src/core/ruins.js');
  const { b } = fixture();
  const group = new THREE.Group();
  brokenCrossing(b, {group}, b.get('stone'), b.get('gold'));
  b.group.updateMatrixWorld(true);
  const bank = b.group.getObjectByName('roost_joint').children.find(m => m.userData.abutment && !m.rotation.y);
  const fragment = group.children.find(m => m.userData.archFragment && !m.rotation.y);
  const down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0));
  const up = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,1,0));
  let gap = Infinity;
  // Past 26 degrees the plan footprints separate. Reflection covers the opposite bank.
  for (let deg = -26; deg <= 26; deg++) {
    group.rotation.y = deg * Math.PI / 180;
    group.updateMatrixWorld(true);
    for (let x = 1.041; x < 1.4; x += 0.01) {
      for (const z of [-0.219,-0.11,0,0.11,0.219]) {
        down.ray.origin.set(x,0,z);
        up.ray.origin.set(x,-3,z);
        const top = down.intersectObject(bank)[0], bottom = up.intersectObject(fragment)[0];
        if (top && bottom) gap = Math.min(gap, bottom.point.y - top.point.y);
      }
    }
  }
  assert.ok(gap > 0.01 && gap < 0.07, 'fracture clearance ' + gap);
});

const { turnDrag, nearestStop, railPosition } = await import('../src/systems/Detents.js');

test('rotation holds a stop across imprecise release and deliberately reverses', () => {
  for (const sign of [-1, 1]) {
    let state = turnDrag(0, 1, 4);
    for (const [raw, notch] of [[.12,0],[.26,0],[.28,1],[.14,1],[.86,1],[1.15,1],[1.62,1],
      [1.71,2],[1.41,2],[1.28,1],[.05,0],[-.29,-1]]) {
      state = turnDrag(raw * sign, 1, 4, state.notch);
      assert.equal(state.notch, notch * sign || 0);
      if (raw === .86 || raw === 1.15) assert.ok(Math.abs(state.angle - sign) < .015);
    }
  }
});

test('magnetic rails preserve the selected stop on descending and unequal segments', () => {
  for (const stops of [[0,2,5],[5,3,0]]) {
    const [a,b,c] = stops;
    const first = t => a + (b-a)*t;
    const second = t => b + (c-b)*t;
    assert.equal(nearestStop(stops,first(.13),0,0,100),1);
    assert.equal(nearestStop(stops,first(.08),1,0,100),1);
    assert.equal(nearestStop(stops,first(.01),1,0,100),0);
    assert.equal(railPosition(stops,first(.91),1,0),b);
    assert.equal(railPosition(stops,second(.09),1,0),b);
    assert.equal(nearestStop(stops,second(.58),1,0),1);
    assert.equal(nearestStop(stops,second(.71),1,0),2);
  }
});

test('a T-canal holds the middle berth through finger overrun, and accepts a full through drag', async () => {
  const { Ferry } = await import('../src/mechanisms.js');
  const V = THREE.Vector3;
  for (const size of [14,18,44]) for (const parts of [1,8,32]) {
    const project = ({x,z}) => ({ x:(x-z)*size*Math.sqrt(.75), y:(x+z)*size*.5 });
    for (const [from,to] of [[2,3],[3,2]]) {
      const { b } = fixture();
      const stations = [new V(4,0,2),new V(1,0,2),new V(1,0,4),new V(1,0,0)];
      const m = new Ferry({builder:b, id:'ferry', position:stations[from], initialIndex:from,
        stations, edges:[[0,1],[1,2],[1,3]]});
      const move = (direction,pixels) => {
        const dir = project(direction);
        for (let j=0;j<parts;j++) m.dragByScreen(dir.x*pixels/size/parts,dir.y*pixels/size/parts,project);
      };
      const axis = new V(0,0,from===2 ? -1 : 1);
      m.beginDrag();
      move(axis,2*size + 14);
      assert.equal(m.dragStop,1,'middle '+[size,parts,from]);
      move(axis,2*size - 14);
      assert.equal(m.dragStop,to);
      move(axis.negate(),2*size);
      assert.equal(m.dragStop,1);
      move(new V(1,0,0),3*size);
      assert.equal(m.dragStop,0);
      assert.ok(m.group.position.distanceTo(stations[0]) < .001);
      m.endDrag();
      assert.equal(m.moving,false,'should not replay the junction on release');
      assert.equal(m.index,0);
      m.beginDrag();
      move(new V(-1,0,0),3*size);
      move(new V(0,0,1),size);
      m.cancelDrag();
      assert.equal(m.index,0);
      assert.ok(m.group.position.equals(stations[0]));
    }
  }
});

test('a touch on a locked deck does not select a nearby unlocked handle', async () => {
  const { Picker } = await import('../src/systems/Picker.js');
  const { b } = fixture();
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 10);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const domElement = { getBoundingClientRect: () => ({ width: 160, height: 160, left: 0, top: 0 }) };
  const picker = new Picker({ camera, domElement });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(.86, .86, .86));
  const grip = new THREE.Mesh(new THREE.BoxGeometry(.1, .2, .1));
  grip.position.x = .7;
  grip.updateMatrixWorld();
  b.pickers.push({ object: deck, ref: deck, kind: 'both', mechanism: { locked: true } },
    { object: grip, ref: grip, kind: 'handle', mechanism: { locked: false } });
  const touch = x => {
    picker.updatePointer(x, 80);
    return picker.pick({ builder: b, clientX: x, clientY: 80, isTouch: true }).picker.object;
  };
  assert.equal(touch(80), deck);
  assert.equal(touch(95), deck);
  assert.equal(touch(104), grip);
});

test('the back of a raised drawbridge intercepts taps beside an active door', async () => {
  const { Picker } = await import('../src/systems/Picker.js');
  const { HingedBridge } = await import('../src/mechanisms.js');
  const { b,t } = fixture();
  t.cell(-2,0,0,{id:'from'});
  t.cell(-1,0,0,{id:'door'});
  t.cell(-1,2,-3,{id:'exit'});
  t.build();
  const bridge = new HingedBridge({builder:b,id:'gate',axis:'z',position:new THREE.Vector3()}).attach(b.group);
  bridge.addTile(0,0,0,'deck',b.get('gold'));
  b.graph.link('from','door');
  b.graph.portal('door','exit');
  b.graph.link('door','deck');
  bridge.updateNodes();
  b.group.updateMatrixWorld(true);
  const camera = new THREE.OrthographicCamera(-4,4,4,-4,.1,30);
  camera.position.set(6,6,6);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const domElement = {getBoundingClientRect:()=>({width:192,height:192,left:0,top:0})};
  const picker = new Picker({camera,domElement});
  const hit = (p,isTouch) => {
    const {x,y} = picker.worldToScreen(p);
    picker.updatePointer(x,y);
    return picker.pick({builder:b,idaTileId:'from',clientX:x,clientY:y,isTouch})?.picker.ref.userData.tileId;
  };
  assert.equal(b.graph.getPortalTarget('door'),'exit');
  assert.ok(!b.graph.findPath('from','deck'));
  for (const touch of [true,false]) {
    for (const z of [-.3,0,.3]) assert.equal(hit(new THREE.Vector3(.2,-.15,z),touch),'deck');
    assert.equal(hit(b.graph.pos('door'),touch),'door');
  }
  bridge.setAngle(0);
  bridge.isOpen = true;
  bridge.updateNodes();
  b.graph.unblock('deck');
  b.group.updateMatrixWorld(true);
  assert.ok(b.graph.findPath('from','deck'));
  assert.equal(hit(b.graph.pos('deck'),true),'deck');
});

test('a reachable landing wins tap priority beside and under a drag handle', async () => {
  const { Picker } = await import('../src/systems/Picker.js');
  const { b } = fixture();
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .1, 10);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const domElement = { getBoundingClientRect: () => ({ width: 160, height: 160, left: 0, top: 0 }) };
  const picker = new Picker({ camera, domElement });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(.86, .86, .86));
  const grip = new THREE.Mesh(new THREE.BoxGeometry(.1, .2, .1));
  grip.position.x = .7;
  grip.updateMatrixWorld();
  b.graph.addNode('from', new THREE.Vector3(-1, 0, 0));
  b.graph.addNode('landing', new THREE.Vector3());
  b.graph.link('from', 'landing');
  deck.userData.tileId = 'landing';
  deck.scale.x = .15;
  deck.position.x = .35;
  deck.updateMatrixWorld();
  b.pickers.push({ object: deck, ref: deck, kind: 'tile' },
    { object: grip, ref: grip, kind: 'handle', mechanism: { locked: false } });
  const touch = x => {
    picker.updatePointer(x, 80);
    return picker.pick({ builder: b, idaTileId: 'from', clientX: x, clientY: 80, isTouch: true });
  };
  assert.equal(touch(80).picker.object, deck);
  assert.equal(touch(108).picker.object, grip);
  deck.position.x = 0;
  deck.updateMatrixWorld();
  grip.position.set(0, 0, .6);
  grip.updateMatrixWorld();
  const overlap = touch(80);
  assert.equal(overlap.picker.object, grip);
  assert.equal(overlap.tap, deck);
  // A ring has no triangles at the point where a thumb naturally lands.
  grip.geometry = new THREE.TorusGeometry(.31,.045,8,16);
  const centre = touch(80);
  assert.equal(centre.picker.object, grip);
  assert.equal(centre.tap, deck);
  b.pickers.at(-1).mechanism.locked = true;
  assert.equal(touch(80).picker.object, deck);
});

test('a roof and lower bridge sharing a screen centre pick the nearer landing', async () => {
  const { Picker } = await import('../src/systems/Picker.js');
  const { b, t } = fixture();
  t.cell(1,4,-3,{id:'bridge'});
  t.cell(-2,7,0,{id:'roof'});
  t.cell(-2,7,-1,{id:'from'});
  t.build();
  b.graph.link('from','roof');
  b.graph.link('from','bridge');
  b.group.updateMatrixWorld(true);
  const camera = new THREE.OrthographicCamera(-6,6,6,-6,.1,150);
  const domElement = { getBoundingClientRect: () => ({ width:360,height:360,left:0,top:0 }) };
  const picker = new Picker({ camera, domElement });
  const centre = b.graph.pos('roof');
  for (const sign of [1,-1]) {
    camera.position.copy(centre).addScaledVector(new THREE.Vector3(-1,1,1),sign*40);
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    picker.updatePointer(180,180);
    const hit = picker.pick({builder:b,idaTileId:'from',clientX:180,clientY:180,isTouch:true});
    assert.equal(hit.picker.ref.userData.tileId,sign === 1 ? 'roof' : 'bridge');
  }
});

test('projection parapets yield to real edges and traversable seams', async () => {
  const { parapetsForView } = await import('../src/core/parapets.js');
  const { b } = fixture();
  const g = b.graph;
  const view = { sx: 1, sz: 1 };
  g.addNode('upper', new THREE.Vector3(2,2,2));
  g.addNode('lower', new THREE.Vector3(1,0,0));
  const rails = () => parapetsForView(g,view).map(e => [e.node.id,e.dx,e.dz]);
  assert.deepEqual(rails(), [['upper',1,0]]);
  assert.equal(g.findPath('upper','lower'), null);
  assert.deepEqual(parapetsForView(g,{sx:-1,sz:1}), []);
  g.addNode('landing', new THREE.Vector3(3,2,2));
  g.link('upper','landing');
  assert.equal(rails()[0][0], 'lower');
  g.link('upper','lower');
  assert.deepEqual(rails(), []);
});

test('dial spokes have continuous front hit areas at every detent', async () => {
  const { Rotator } = await import('../src/mechanisms.js');
  const V = THREE.Vector3;
  for (const axis of ['x','z']) {
    const { b } = fixture();
    const wheel = new Rotator({builder:b, axis, id:'rim', dial:false, position:new V(7,3,-7.58)});
    wheel.addFacePicker(wheel.group,1.42,new THREE.Group());
    const disc = b.pickers.find(p=>p.faceOnly).object;
    const cast = (x,y,side=1) => {
      const point=disc.localToWorld(new V(x,y,0));
      const direction=new V(-1,-1,-1).normalize().multiplyScalar(side);
      const caster=new THREE.Raycaster(point.clone().addScaledVector(direction,-80),direction);
      return caster.intersectObject(disc);
    };
    for (let k=0; k<4; k++) {
      wheel.group.rotation[axis]=k*Math.PI/2;
      wheel.group.updateMatrixWorld(true);
      for (let i=0; i<48; i++) {
        const a=i*Math.PI/24;
        const hits=cast(1.08*Math.cos(a),1.08*Math.sin(a));
        assert.ok(hits.length && Math.abs(hits[0].distance-80)<1e-5, axis+'/'+k+'/'+i);
      }
      assert.equal(cast(0,1.43).length,0);
      assert.equal(cast(.4,0,-1).length,0);
    }
  }
});

test('projected rim drags follow both axes and both directions even at phone scale', async () => {
  const { applyMechanismDrag } = await import('../src/systems/DragMath.js');
  const picker = { worldToScreen: v => ({x:14*(v.x-v.z), y:7*(v.x+v.z-2*v.y)}) };
  for (const axis of ['x','z']) for (const sign of [-1,1]) {
    const disc = new THREE.Group();
    const start = picker.worldToScreen(new THREE.Vector3(0,1,0));
    const g = {picker:{faceOnly:true,object:disc}, centerScreen:{x:0,y:0},
      lastX:start.x, lastY:start.y, grabDist:14, accumAngle:0};
    let angle;
    const m = {axis, dragMode:'rotate', steps:4, snapAngle:Math.PI/2, dragBy:a=>{angle=a;}};
    for (let i=1; i<=12; i++) {
      const v = new THREE.Vector3(0,1,0);
      const normal = new THREE.Vector3();
      normal[axis] = 1;
      const end = picker.worldToScreen(v.applyAxisAngle(normal, sign*i*Math.PI/24));
      applyMechanismDrag(m, g, {clientX:end.x,clientY:end.y}, picker);
    }
    assert.ok(Math.abs(angle-sign*Math.PI/2)<1e-6);
  }
});

test('level geometry pool compares transformed buffers and does not retain previous levels', async () => {
  const { prepareRigidParts } = await import('../src/core/builder.js');
  function load() {
    const group = new THREE.Group();
    for (const x of [0,0,.01]) group.add(new THREE.Mesh(new THREE.BoxGeometry().translate(x,0,0)));
    prepareRigidParts(group);
    const [a,b,c] = group.children;
    assert.equal(a.geometry,b.geometry);
    assert.notEqual(a.geometry,c.geometry);
    return a.geometry;
  }
  assert.notEqual(load(),load());
});

test('orbit framing visits the mesh once and agrees with separate projections', async () => {
  const { CameraRig } = await import('../src/systems/CameraRig.js');
  const rig = new CameraRig({scene:new THREE.Scene(), aspect:1.7});
  rig.rotatable = true;
  const b = new Builder();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(12,6,5));
  mesh.position.set(8,4,-2);
  mesh.rotation.y = .53;
  b.group.add(mesh);
  const views = Array.from({length:8}, (_,i) => rig.computeFrame(b,0,{},i*Math.PI/4));
  let calls = 0;
  const update = mesh.updateWorldMatrix;
  mesh.updateWorldMatrix = function(...args) { calls++; return update.apply(this,args); };
  const frame = rig.computeStableFrame(b,0,{},-Math.PI/2);
  assert.equal(calls,1);
  assert.equal(frame.zoom, Math.max(...views.map(v=>v.zoom)));
  assert.ok(frame.target.distanceTo(views[6].target)<1e-9);
  for (let i=0;i<8;i++) assert.ok(rig._sweep[i].distanceTo(views[i].target)<1e-9);
});

test('dormant acts skip render traversal but activate with current transforms', () => {
  const b = new Builder();
  const {group} = b.createAct(2,{visible:false});
  const child = new THREE.Group();
  group.add(child);
  b.group.updateMatrixWorld(true);
  child.position.x = 7;
  b.group.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12],0);
  group.visible = true;
  group.position.x = 2;
  b.group.updateMatrixWorld();
  assert.equal(child.matrixWorld.elements[12],9);
  group.visible = false;
  child.position.x = 3;
  b.group.updateMatrixWorld(true);
  assert.equal(child.matrixWorld.elements[12],5);
});

test('chapter changes reuse the ambient bed and retire scheduled callbacks', async () => {
  const { sound } = await import('../src/audio.js');
  const audio = new sound.constructor();
  const sources = [];
  const node = () => {
    const parameter = new Proxy({}, {get:()=>()=>{}});
    return {
      connect(){}, disconnect(){}, start(){}, stop(){},
      frequency:parameter, gain:parameter, Q:parameter, detune:parameter
    };
  };
  let allocations = 0;
  audio.ctx = {
    sampleRate:44100, currentTime:0, createGain:node, createOscillator:node,
    createBiquadFilter:node, createStereoPanner:()=>({...node(),pan:node().gain}),
    createBufferSource() { const n=node(); sources.push(n); return n; },
    createBuffer(channels,length,rate) {
      allocations++;
      return {sampleRate:rate,duration:length/rate,getChannelData:()=>new Float32Array(length)};
    }
  };
  try {
    for (let i=0;i<3;i++) audio.startAmbient(146+i, 'lydian');
    assert.equal(allocations,1);
    assert.equal(sources.length,3);
    assert.equal(sources[0].buffer,sources[2].buffer);
    assert.equal(audio.ambientTimers.size,2);
    const voices = audio.ambientNodes;
    const chord = [...voices].find(node => node.onended);
    assert.ok(chord, 'scheduled chord voices must be tracked until they end');
    chord.onended();
    assert.ok(!voices.has(chord));
    let disconnected = 0;
    for (const voice of voices) voice.disconnect = () => { disconnected++; };
    const remaining = voices.size;
    audio.ctx.state = 'suspended';
    audio._syncAmbient();
    assert.equal(disconnected,remaining);
    assert.equal(voices.size,0);
    assert.equal(audio.ambientBus,null);
  } finally {
    audio.stopAmbient();
  }
  assert.equal(audio.ambientTimers.size,0);
  await new Promise(resolve=>audio._scheduleAmbient(resolve,0));
  assert.equal(audio.ambientTimers.size,0);
});

test('idle audio preparation waits for a gesture and uses a single graph', async () => {
  const { sound } = await import('../src/audio.js');
  const original = globalThis.window;
  try {
    for (const early of [false, true]) {
      const audio = new sound.constructor();
      let idle, unlock, graphs = 0, starts = 0, resumes = 0;
      globalThis.window = {
        requestIdleCallback(fn) { idle = fn; },
        addEventListener(name, fn) { if (name === 'pointerdown') unlock = fn; },
        removeEventListener() {},
        AudioContext: class {
          state = 'suspended';
          sampleRate = 8000;
          createBuffer(channels,length,rate) {
            return {sampleRate:rate,getChannelData:()=>new Float32Array(length)};
          }
          async resume() { resumes++; this.state = 'running'; }
        }
      };
      audio.setupAudioGraph = () => { graphs++; };
      audio._launchAmbient = () => { starts++; audio.ambientStarted = true; };
      audio.setupUnlockListeners();
      let ticks = 1;
      idle({timeRemaining:()=>early ? ticks-- * 3 : 20});
      const context = audio.preparedContext;
      assert.ok(context);
      assert.equal(graphs, early ? 0 : 1);
      assert.equal(starts,0);
      assert.equal(resumes,0);
      unlock();
      if (early) idle({timeRemaining:()=>20});
      assert.equal(audio.ctx,context);
      assert.equal(graphs,1);
      assert.equal(starts,1);
      assert.equal(resumes,1);
    }
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});

test('gravity corner inlays share the rail shader and retain both faces', () => {
  const b = new Builder();
  const pal = {material:new THREE.ShaderMaterial()};
  const up = new THREE.Vector3(0,1,0);
  const front = new THREE.Vector3(0,0,1);
  for (const kind of ['concave','convex']) {
    const group = b.gravityCornerTrim(new THREE.Vector3(),up,front,pal,null,0,{kind});
    const joints = group.children.find(child => child.geometry.type === 'BufferGeometry');
    assert.equal(joints.material,pal.material);
    assert.equal(pal.material.side,THREE.FrontSide);
    const indices = joints.geometry.index.array;
    assert.equal(indices.length,2*joints.geometry.attributes.position.count);
    for (let i=0; i<indices.length; i+=6) {
      const [x,y,z] = indices.slice(i,i+3);
      assert.deepEqual([...indices.slice(i+3,i+6)], [x,z,y]);
    }
  }
});

test('suspended audio discards stale cues and starts only the latest chapter on resume', async () => {
  const { sound } = await import('../src/audio.js');
  const audio = new sound.constructor();
  const original = globalThis.window;
  const starts = [];
  let change;
  let resumes = 0;
  try {
    const ctx = {
      state:'suspended', currentTime:0,
      addEventListener(name, fn) { if (name === 'statechange') change = fn; },
      async resume() { resumes++; }
    };
    globalThis.window = { AudioContext:class {}, navigator:{userActivation:{hasBeenActive:false}} };
    audio.preparedContext = audio.readyContext = ctx;
    audio._launchAmbient = (hz, mode) => { starts.push([hz, mode]); audio.ambientStarted = true; };
    audio.init();
    for (let i=1;i<=300;i++) {
      audio.startAmbient(100+i,'lydian');
      audio.playPathTap(1);
    }
    assert.deepEqual(starts,[]);
    assert.equal(resumes,0);
    assert.equal(audio.ambientTimers.size,0);
    globalThis.window.navigator.userActivation.hasBeenActive = true;
    audio.init();
    audio.init();
    assert.equal(resumes,1);
    audio.playPathTap(1);
    assert.equal(audio.pendingTap.distance,1);
    audio.startAmbient(400,'lydian');
    assert.equal(audio.pendingTap,null);
    const cues = [];
    audio._strike = hz => cues.push(hz);
    audio.playPathTap(2);
    audio.playPathTap(3);
    assert.equal(cues.length,0);
    ctx.state = 'running';
    change();
    change();
    assert.equal(cues.length,2);
    assert.equal(audio.pendingTap,null);
    assert.deepEqual(starts,[[400,'lydian']]);
    ctx.state = 'suspended';
    change();
    assert.equal(audio.ambientStarted,false);
    ctx.state = 'running';
    change();
    assert.equal(starts.length,2);
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});

test('audio prepares the full impulse even without idle frames, without starting sources', async () => {
  const { sound } = await import('../src/audio.js');
  const original = globalThis.window;
  try {
    const idle=[], events=[];
    const audio=new sound.constructor();
    class Device {
      state='suspended';
      sampleRate=48000;
      resume() { events.push('resume'); return Promise.resolve(); }
      createBuffer(channels,length,sampleRate) {
        const data=Array.from({length:channels},()=>new Float32Array(length));
        return {length,sampleRate,getChannelData:i=>data[i]};
      }
    }
    globalThis.window = {
      AudioContext:Device, addEventListener(){},
      requestIdleCallback(fn,opts) { idle.push([fn,opts]); }
    };
    audio.setupAudioGraph=()=>events.push('graph');
    audio._airBed=()=>events.push('bed');
    audio.setupUnlockListeners();
    for (let n=0; idle.length; n++) {
      assert.ok(n<64);
      const [warm,opts]=idle.shift();
      assert.ok(opts.timeout>0);
      warm({timeRemaining:()=>0,didTimeout:true});
    }
    assert.deepEqual(events,['graph','bed']);
    assert.equal(audio.impulse.length,48000*3.2);
    assert.equal(audio.ctx,null);
    assert.equal(audio.ambientStarted,false);
    audio.init();
    assert.deepEqual(events,['graph','bed','resume']);
    const cold=new sound.constructor();
    cold.setupAudioGraph=()=>events.push('cold graph');
    cold.init();
    assert.deepEqual(events.slice(-2),['resume','cold graph']);
  } finally {
    if (original===undefined) delete globalThis.window;
    else globalThis.window=original;
  }
});

test('cold audio resumes before statechange, without old, cancelled or duplicate taps', async () => {
  const { sound } = await import('../src/audio.js');
  const original = globalThis.window;
  try {
    globalThis.window = { AudioContext:class {} };
    for (const mode of ['fresh','old','mute','chapter','failed']) {
      const audio = new sound.constructor();
      let change, finish;
      const ctx = {
        state:'suspended', currentTime:0,
        addEventListener(name, fn) { if (name === 'statechange') change = fn; },
        resume() { return new Promise((resolve,reject) => { finish = mode==='failed' ? reject : resolve; }); }
      };
      audio.preparedContext = audio.readyContext = ctx;
      audio._launchAmbient = () => { audio.ambientStarted = true; };
      const taps = [];
      audio._strike = hz => taps.push(hz);
      audio.playPathTap(1);
      audio.playPathTap(4);
      assert.equal(audio.pendingTap.distance,4);
      if (mode==='old') audio.pendingTap.time -= 151;
      if (mode==='mute') { audio.toggleMute(); audio.toggleMute(); }
      if (mode==='chapter') audio.startAmbient(300,'dorian');
      if (mode!=='failed') ctx.state='running';
      finish();
      await Promise.resolve();
      assert.equal(audio.pendingTap,null);
      assert.equal(taps.length,mode==='fresh' ? 2 : 0, mode);
      if (mode==='fresh') assert.equal(taps[0],audio.noteHz(2,2)*1.03);
      ctx.state='running';
      ctx.currentTime=.2;
      change();
      assert.equal(taps.length,mode==='fresh' ? 2 : 0, mode);
    }
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});
