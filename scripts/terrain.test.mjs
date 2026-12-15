import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

runInThisContext(readFileSync('libs/three.min.js', 'utf8'));
const { Builder, DIRS } = await import('../src/core/builder.js');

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
    assert.equal(!!hit.object.material.uniforms.recess, dx !== 1);
  }
});

runInThisContext(readFileSync('libs/tween.umd.js', 'utf8'));
const { Ida } = await import('../src/entities.js');

test('alternating support feet stay planted and the torso shifts over them', () => {
  const actor = new Ida();
  const path = [0, 1, 2].map(z => ({ id: String(z), position: new THREE.Vector3(0, 0, z) }));
  actor.walkPath(path);
  const tween = actor._activeTweens[0];
  for (const beat of [1, 2]) {
    const side = beat === 1 ? 1 : -1;
    const support = actor.legs.find(l => l.side === side);
    const free = actor.legs.find(l => l.side !== side);
    let contact;
    for (const f of [0.15, 0.5, 0.85]) {
      tween.update(tween._startTime + tween._duration * (beat + f) / 4);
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
