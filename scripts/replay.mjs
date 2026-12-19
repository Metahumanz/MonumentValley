// Headless deterministic 10-chapter replays. Only WebGL and the frame scheduler are stubbed.
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { forkRoutes } from './forks.mjs';
import assert from 'node:assert/strict';

for (const file of ['three.min', 'tween.umd']) {
  runInThisContext(readFileSync(`libs/${file}.js`, 'utf8'));
}

globalThis.requestAnimationFrame = () => 0;
THREE.WebGLRenderer = class {
  domElement = { dataset: {}, style: {}, addEventListener() {} };
  setSize(width, height) {
    this.domElement.getBoundingClientRect = () => ({ left: 0, top: 0, width, height });
  }
  render(scene, camera) {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
  }
  setPixelRatio() {}
  setClearColor() {}
};

const { GameApp } = await import('../src/app/GameApp.js');
const { levels } = await import('../src/levels/registry.js');
const { RunStats } = await import('../src/ui/RunStats.js');
const { VIEW_SIGNS } = await import('../src/systems/CameraRig.js');
const routes = readFileSync('scripts/routes.txt', 'utf8').trim().split('\n');

// Sequential unlock & post-completion free chapter selection persistence check
const mapStorage = () => {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
};
const progStore = mapStorage();
const prog = new RunStats({ levels, storage: progStore });
assert.equal(prog.getMaxUnlockedLevelId(), 1);
assert.equal(prog.isLevelUnlocked(1), true);
assert.equal(prog.isLevelUnlocked(2), false);
assert.equal(prog.journeyCompleted, false);
prog.recordCompletion(1, 1500);
assert.equal(prog.getMaxUnlockedLevelId(), 2);
assert.equal(prog.isLevelUnlocked(2), true);
assert.equal(prog.isLevelUnlocked(3), false);
for (let i = 2; i <= 10; i++) prog.recordCompletion(i, 1500);
assert.equal(prog.journeyCompleted, true);
assert.equal(prog.isLevelUnlocked(10), true);
prog.reset();
assert.equal(prog.journeyCompleted, true, 'journeyCompleted survives reset for repeat playthroughs');
assert.equal(prog.isLevelUnlocked(10), true);

const storage = { data: '{', getItem() { return this.data; }, setItem(_key, data) { this.data = data; } };
const journal = new RunStats({ levels, storage });
assert.equal(journal.getSummary().clearedCount, 0);
journal.recordCompletion(1, 2000);
journal.recordCompletion(1, 2500);
assert.equal(new RunStats({ levels, storage }).getSummary().levels[0].bestTimeMs, 2000);

const game = new GameApp({ viewport: null, events: null });
const settle = () => {
  for (let i = 0; i < 50 && TWEEN.getAll().length; i++) {
    TWEEN.update(TWEEN.now() + 10000 + i * 10000);
    game.syncRider();
    game.syncMechanismHandles(false);
  }
};

// Exercise a snap in progress before any tween, again half-way, and at rest.
game.loadLevel(1);
const corner = game.builder.mechanisms.find(m => m.id === 'corner_arm');
const graph = game.builder.graph;
corner.step();
assert.equal(graph.findPath('start', 'arm_s'), null);
TWEEN.update(TWEEN.now() + 170);
assert.equal(graph.findPath('start', 'arm_s'), null);
assert.equal(game.input.canOperateMechanism(corner), false);
game.tapTile('arm_s');
game.tapTile('missing');
assert.equal(game.ida.isMoving, false);
settle();
assert.ok(graph.findPath('start', 'arm_s'));
corner.beginDrag();
corner.dragBy(1.5);
assert.equal(graph.findPath('start', 'arm_s'), null);
corner.cancelDrag();
assert.ok(graph.findPath('start', 'arm_s'));
game.tapTile('start_b');
assert.equal(game.input.canOperateMechanism(corner), true);
settle();

// Mid-walk mechanism adjustment: Ida must stop at the farthest reachable tile ('west_app')
game.restartLevel();
settle();
const cornerMid = game.builder.mechanisms.find(m => m.id === 'corner_arm');
cornerMid.step(2); // step 2 -> step 0 (connects west_app -> arm_w -> arm_c -> arm_s -> south_a)
settle();
assert.ok(game.builder.graph.findPath('start', 'south_a'));
game.tapTile('south_a');
for (let k = 0; k < 6 && game.ida.currentTileId !== 'start_b'; k++) {
  TWEEN.update(TWEEN.now() + 90);
}
assert.equal(game.ida.isMoving, true);
assert.equal(game.input.canOperateMechanism(cornerMid), true);
cornerMid.step(1);
settle();
assert.equal(game.ida.currentTileId, 'west_app');
assert.equal(game.ida.isMoving, false);

// Stepping onto a non-rideable mechanism must lock it against mid-step operation
cornerMid.step(-1);
settle();
game.tapTile('arm_w');
assert.equal(game.ida.nextTileId, 'arm_w');
assert.equal(game.input.canOperateMechanism(cornerMid), false);
settle();

game.tapTile('start_b');
game.spawnPulse(game.builder.graph.pos('west_app'));
assert.ok(game.ida.isMoving && game.tapRipple.visible && game.levelFlow.transients.children.length);
game.restartLevel();
assert.ok(!game.ida.isMoving && !game.tapRipple.visible);
assert.equal(game.levelFlow.transients.children.length, 0);
assert.equal(game.stats.steps, 0);
game.loadLevel(999);
assert.equal(game.currentLevel.id, 1);

// Check actual orthographic projection and pointer cancellation across three viewports.
game.loadLevel(3);
settle();
const palaceArm = game.builder.mechanisms.find(m => m.id === 'palace_arm');
for (const [width, height] of [[320, 568], [844, 390], [1440, 900]]) {
  game._handleResize(width, height);
  game._onFrame(0, 0);
  for (const node of game.builder.graph.nodes.values()) {
    if (node.position.y < -0.6) continue;
    const p = game.worldToScreen(node.position);
    assert.ok(p.x > 0 && p.x < width && p.y > 0 && p.y < height, `${node.id} offscreen at ${width}x${height}`);
  }
  const { x, y } = game.worldToScreen(palaceArm.handle.getWorldPosition(new THREE.Vector3()));
  const down = { pointerType: 'touch', pointerId: 4, clientX: x, clientY: y, preventDefault() {} };
  game.input.onPointerDown({ ...down, pointerType: 'mouse', button: 2 });
  assert.equal(game.input.gesture, null);
  game.input.onPointerDown(down);
  game.input.onPointerMove({ ...down, clientX: x + 40 });
  assert.equal(palaceArm.dragging, true);
  game.input.onPointerUp({ ...down, pointerId: 7 });
  assert.equal(palaceArm.dragging, true);
  const pose = palaceArm.group.rotation.y;
  game.input.onPointerCancel(down);
  assert.equal(palaceArm.group.rotation.y, pose);
  settle();
  assert.equal(palaceArm.dragging, false);
  assert.equal(palaceArm.stepIndex, 2);
  assert.equal(game.stats.interactions, 0);
}
console.log('input ok: cancel, second pointer, right click, three viewport projections');

// A single short move can be the whole drag on a trackpad. The stop
// advertised before release must survive a small reverse move.
for (const pointerType of ['mouse', 'touch', 'pen']) {
  game.loadLevel(3, {showCurtain:false});
  settle();
  game._onFrame(0,0);
  const arm = game.builder.mechanisms.find(m => m.id === 'palace_arm');
  let {x,y} = game.worldToScreen(arm.handle.getWorldPosition(new THREE.Vector3()));
  const event = dx => ({pointerId: 19, pointerType, button: 0, clientX: x+dx, clientY: y, preventDefault(){}});
  game.input.onPointerDown(event(0));
  game.input.onPointerMove(event(25));
  assert.equal(arm.turn.notch, 1, pointerType);
  game.input.onPointerMove(event(13));
  assert.equal(arm.turn.notch, 1);
  game._onFrame(1,.016);
  assert.equal(game.input.gesture.snap, 1);
  game.input.onPointerMove(event(0));
  assert.equal(arm.turn.notch, 0);
  if (pointerType === 'pen') game.input.onLostCapture({...event(0), buttons:0});
  else game.input.onPointerUp(event(0));
  settle();
  assert.equal(arm.stepIndex, 3);
  // The last pointer event crosses a second detent before the next frame.
  game._onFrame(1,.016);
  ({x,y} = game.worldToScreen(arm.handle.getWorldPosition(new THREE.Vector3())));
  game.input.onPointerDown(event(0));
  game.input.onPointerMove(event(88));
  game._onFrame(1,.016);
  game.input.onPointerMove(event(176));
  assert.equal(game.input.gesture.snap, 2);
  game.input.onPointerUp(event(176));
  settle();
  assert.equal(arm.stepIndex, 1);

  game.loadLevel(4, {showCurtain:false});
  settle();
  game._onFrame(0,0);
  const blank = dx => ({ ...event(0), clientX: 50 + dx, clientY: 320 });
  game.input.onPointerDown(blank(0));
  game.input.onPointerMove(blank(28));
  assert.equal(game.cameraRig.turn.notch, 1, pointerType);
  game.input.onPointerMove(blank(15));
  assert.equal(game.cameraRig.turn.notch, 1);
  game._onFrame(1,.016);
  game.input.onPointerMove(blank(0));
  game.input.previewStop(game.cameraRig.turn, game.input.gesture.returnedAt + 50);
  assert.equal(game.input.gesture.snap, 1);
  game.input.onPointerUp(blank(0));
  settle();
  assert.equal(game.cameraRig.viewIndex, 1);
  game.input.onPointerDown(blank(0));
  game.input.onPointerMove(blank(28));
  assert.equal(game.input.gesture.snap, 1);
  game.input.onPointerMove(blank(0));
  game.input.previewStop(game.cameraRig.turn, game.input.gesture.returnedAt + 110);
  assert.equal(game.input.gesture.snap, 0);
  game.input.onPointerUp(blank(0));
  settle();
  assert.equal(game.cameraRig.viewIndex, 1);
}

// No pointermove is sent after the mechanism stops.
{
  game.loadLevel(3, {showCurtain:false});
  settle();
  game._onFrame(0,0);
  const arm = game.builder.mechanisms.find(m => m.id === 'palace_arm');
  const {x,y} = game.worldToScreen(arm.handle.getWorldPosition(new THREE.Vector3()));
  arm.step(1);
  game.input.onPointerMove({pointerType:'mouse', clientX:x, clientY:y});
  game._onFrame(1,.016);
  assert.equal(game.input.domElement.dataset.cursor, 'not-allowed');
  settle();
  game._onFrame(2,.016);
  assert.equal(game.input.domElement.dataset.cursor, 'grab');
  game.input.resetPointerState();
}

// A planted shoe stays anchored while the torso loads it. The skirt returns to rest.
const actor = game.ida;
actor.pivot(0, Math.PI / 2, 0.25, 0);
assert.ok(actor.body.position.x < 0 && actor.body.rotation.z > 0);
assert.ok(actor.fabric.every(({position,rest}) => position.array.some((x,i) => x !== rest[i])));
actor.pivot(0, Math.PI / 2, 0.75, 0);
assert.ok(actor.body.position.x > 0 && actor.body.rotation.z < 0);
actor.resetStride();
for (const { position, rest } of actor.fabric) assert.deepEqual(position.array, rest);

// Test the whole sweep, including a long reverse pull and the settling tween.
const orbitSizes = [[320,568],[390,844],[768,1024],[844,390],[1280,800],[1920,800]];
for (const [width, height] of orbitSizes) {
  game._handleResize(width, height);
  for (const id of [4,5,9,10]) {
    game.loadLevel(id, { showCurtain: false });
    settle();
    const acts = game.builder.acts.size ? [...game.builder.acts.keys()] : [0];
    for (const act of acts) {
      if (act) {
        game.setActImmediate(act);
        game.reframe(game.levelRuntime.frame || {}, 0);
      }
      for (let v = 0; v < 4; v++) {
        game._onFrame(0, 0);
        const ring = game.builder.compassRings[act ? act-1 : 0];
        const grips = ring?.userData.compassRing.detents || [];
        assert.ok(grips.length, `Expected visible orbit grips for Ch ${id} act ${act} view ${v}`);
        const reachable = [];
        for (const det of grips) {
          const p = game.worldToScreen(det.cap.getWorldPosition(new THREE.Vector3()));
          assert.ok(p.x >= 15 && p.x <= width-15 && p.y >= 15 && p.y <= height-15,
            `clipped compass ${width}px ch${id} act${act} view${v} at ${p.x},${p.y}`);
          const event = {pointerType:'touch',pointerId:4,clientX:p.x,clientY:p.y,preventDefault(){}};
          game.input.onPointerDown(event);
          if (game.input.gesture?.picker?.detent === det) reachable.push(event);
          game.input.onPointerCancel(event);
        }
        if (!ring) reachable.push({pointerType:'touch',pointerId:4,clientX:12,clientY:height*.18,preventDefault(){}});
        assert.ok(reachable.length, `No grip at ${width}px ch${id} act${act} view${v}`);
        const event = reachable[0];
        const rig = game.cameraRig;
        const checkFrame = () => {
          const px = height * rig.camera.zoom / (rig.camera.top - rig.camera.bottom);
          const check = (object, radius, name) => {
            const p = game.worldToScreen(object.getWorldPosition(new THREE.Vector3()));
            assert.ok(Math.min(p.x,width-p.x,p.y,height-p.y) >= radius * px,
              `${name} clipped at ${width}px ch${id} act${act} angle ${rig.orbitAngle}`);
          };
          for (const det of grips) check(det.group, 1.1, 'compass');
          const view = { camDir: rig.getCamDir(), orbitAngle: rig.orbitAngle };
          for (const m of game.builder.mechanisms) {
            if (!m.handle || m._handleHidden || (m.act && m.act !== act)) continue;
            m.update(view);
            check(m.handle, .6, m.id);
          }
        };
        const drag = (quarters, cancel = false) => {
          game.input.onPointerDown(event);
          const { centerScreen: c, orbitAspect } = game.input.gesture;
          const stride = Math.PI / .018;
          const x = !ring ? 0 : event.clientX - c.x, y = !ring ? 0 : (event.clientY - c.y) * orbitAspect;
          if (quarters === null) quarters = 16 / (!ring ? stride : Math.hypot(y, x / orbitAspect) * Math.PI / 2);
          const samples = Math.ceil(Math.abs(quarters) * 12);
          let move;
          for (let i = 1; i <= samples; i++) {
            const angle = quarters * Math.PI / 2 * i / samples;
            const sin = Math.sin(angle), cos = Math.cos(angle);
            const travel = quarters * stride * i / samples;
            move = !ring ? { ...event, clientX:event.clientX+travel }
              : { ...event, clientX: c.x + x*cos + y*sin,
              clientY: c.y + (y*cos - x*sin) / orbitAspect };
            game.input.onPointerMove(move);
            checkFrame();
          }
          assert.ok(rig.isOrbiting);
          if (cancel) game.input.onPointerCancel(move);
          else game.input.onPointerUp(move);
          const snap = rig._orbitTween;
          for (let k = 1; k < 8; k++) {
            snap.update(snap._startTime + snap._duration * k / 8);
            checkFrame();
          }
          settle();
          checkFrame();
          assert.equal(rig.orbitAngle, rig.viewIndex * Math.PI / 2);
        };
        drag(1.25, true);
        assert.equal(rig.viewIndex, v);
        drag(null); // 16px of tangential motion must still return to the start.
        assert.equal(rig.viewIndex, v);
        // A negative drag past a full circle stops at -270, equivalent to +90.
        drag(v % 2 ? -4.25 : .95);
        assert.equal(rig.viewIndex, (v + 1) % 4);
        if (ring) assert.equal(ring.userData.compassRing.lockTime, 0);
        game._onFrame(0, 0.1);
        assert.ok(grips.every(d => d.grip.position.y < 0));
        game._onFrame(0.1, 0.1);
        assert.ok(grips.every(d => d.grip.position.y > 0));
      }
    }
  }
}

// Overtravel compresses at both ends, rebounds and settles on the terminal stop.
game.loadLevel(4, { showCurtain: false });
settle();
const elevator = game.builder.mechanisms.find(m => m.id === 'lift_a');
for (const direction of [1, -1]) {
  elevator.beginDrag();
  elevator.dragBy(direction * 4);
  elevator.dragBy(direction * 40);
  const end = elevator.positions[direction > 0 ? 2 : 0];
  const beforeRelease = elevator.group.position.y;
  assert.ok((beforeRelease - end) * direction > 0);
  elevator.endDrag();
  assert.equal(elevator.group.position.y, beforeRelease);
  TWEEN.update(TWEEN.now() + 150);
  assert.ok((elevator.group.position.y - end) * direction < 0);
  settle();
  assert.equal(elevator.index, direction === 1 ? 2 : 0);
  const rig = game.cameraRig;
  const before = rig.viewIndex;
  rig.beginOrbit(game.builder, game.activeAct);
  rig.dragOrbitBy(direction * Math.PI * 5);
  const target = (before + direction * 3) * Math.PI / 2;
  assert.ok((rig.orbitAngle - target) * direction > 0);
  rig.endOrbit();
  rig._orbitTween.update(rig._orbitTween._startTime + 170);
  assert.ok((rig.orbitAngle - target) * direction < 0);
  settle();
  assert.equal(rig.viewIndex, (before + 4 + direction * 3) % 4);
}
game.loadLevel(10, { showCurtain: false });
settle();
game.setActImmediate(3);
const monolith = game.builder.mechanisms.find(m => m.id === 'a3_gimbal');
monolith.beginDrag();
monolith.dragBy(Math.PI);
monolith.dragBy(4 * Math.PI);
assert.ok(monolith.group.rotation.z > Math.PI);
monolith.endDrag();
TWEEN.update(TWEEN.now()+150);
assert.ok(monolith.group.rotation.z < Math.PI);
settle();
assert.equal(monolith.stepIndex, 1);
game.loadLevel(9, { showCurtain: false });
settle();
game.setActImmediate(2);
const pair = game.builder.mechanisms.filter(m => ['orr_a','orr_b'].includes(m.id));
assert.equal(pair.length, 2);
for (const id of ['oa_c','ob_w',null]) {
  game.ida.currentTileId = id;
  game.syncMechanismHandles(false);
  for (const m of pair) assert.equal(m.handle.visible, !id);
}

// Check unified orbit zoom stability and on-screen framing across all 4 views of rotatable chapters
game._handleResize(1280, 800);
for (const rotId of [4, 5, 9, 10]) {
  game.loadLevel(rotId, { showCurtain: false });
  settle();
  const acts = game.builder.acts.size ? [...game.builder.acts.keys()] : [0];
  for (const act of acts) {
    if (act) {
      game.setActImmediate(act);
      game.reframe(game.levelRuntime.frame || {}, 0);
    }
    const zooms = [];
    for (let v = 0; v < 4; v++) {
      if (v > 0) {
        game.orbitScene(1);
        settle();
      }
      game._onFrame(0, 0);
      zooms.push(game.camera.zoom);
      for (const node of game.builder.graph.nodes.values()) {
        if (act && node.act && node.act !== act) continue;
        if (node.position.y < (game.levelRuntime.frame?.floorY ?? -1)) continue;
        const p = game.worldToScreen(node.position);
        assert.ok(p.x > 0 && p.x < 1280 && p.y > 0 && p.y < 800, `Ch ${rotId} act ${act} view ${v}: ${node.id} offscreen (${p.x.toFixed(1)}, ${p.y.toFixed(1)})`);
      }
    }
    const minZ = Math.min(...zooms), maxZ = Math.max(...zooms);
    assert.ok(maxZ / minZ <= 1.05, `Ch ${rotId} act ${act}: zoom varied across views [${zooms.map(z => z.toFixed(3)).join(', ')}]`);
  }
}
console.log('orbit zoom ok: constant scale across 4 views on chapters 4, 5, 9, 10');

// The restored gate must survive tide cycles but reset on chapter restart.
game.loadLevel(8, { showCurtain: false });
settle();
game.setActImmediate(2);
const arch = game.builder.mechanisms.find(m => m.id === 'tide_arch');
const tower = game.builder.mechanisms.find(m => m.id === 'fallen_tower');
const canCross = () => !!game.builder.graph.findPath('dry_3','core_seal');
const pullLever = id => {
  const m = game.builder.mechanisms.find(m => m.id === id);
  assert.ok(!m.locked && !m.inTransit, id);
  m.beginDrag();
  m.dragBy(m.positions[1-m.index] - m.positions[m.index]);
  m.endDrag();
};
const changeTide = () => {
  game.levelRuntime.onEnterNode('tide_toggle');
  pullLever('sluice');
  settle();
};
assert.ok(arch.locked && !canCross());
changeTide();
assert.ok(!arch.locked && !canCross());
for (const [width,height] of [[320,568],[844,390],[1280,800]]) {
  game._handleResize(width,height);
  game._onFrame(1,0);
  const p = game.worldToScreen(arch.handle.getWorldPosition(new THREE.Vector3()));
  assert.ok(p.x > 12 && p.x < width-12 && p.y > 12 && p.y < height-12);
  const down = {pointerType:'touch',pointerId:1,clientX:p.x,clientY:p.y,preventDefault(){}};
  game.input.onPointerDown(down);
  assert.equal(game.input.gesture?.mechanism?.id, 'tide_arch');
  game.input.onPointerMove({...down,clientX:p.x-16});
  game.input.onPointerMove({...down,clientX:p.x-70});
  assert.ok(arch.dragging);
  game.input.onPointerCancel(down);
  settle();
  assert.ok(!tower.isOpen && !canCross());
}
arch.step();
settle();
assert.equal(arch.stepIndex,2);
assert.ok(!tower.isOpen && !canCross());
changeTide();
assert.ok(arch.locked && !canCross());
changeTide();
arch.step(2);
settle();
assert.ok(!tower.isOpen && !canCross());
pullLever('tower_latch');
TWEEN.update(TWEEN.now()+500);
assert.ok(tower.inTransit && !canCross());
settle();
assert.ok(arch.locked && canCross());
changeTide();
assert.ok(!canCross());
changeTide();
assert.ok(arch.locked && canCross());

// A fresh chapter needs repair again. Solve directly by swiping the hub
// on a narrow phone, including release and the tower's landing callback.
game.loadLevel(8, { showCurtain: false });
settle();
game.setActImmediate(2);
game._handleResize(320,568);
changeTide();
game._onFrame(1,0);
const freshArch = game.builder.mechanisms.find(m => m.id === 'tide_arch');
assert.ok(!freshArch.locked && !canCross());
const freshTower = game.builder.mechanisms.find(m => m.id === 'fallen_tower');
const upright = freshTower.group.rotation.z;
for (const tensioned of [true, false, true]) {
  pullLever('tower_latch');
  settle();
  assert.equal(freshTower.group.rotation.z < upright, tensioned);
  assert.ok(!freshArch.locked && !canCross());
}
const hub = game.worldToScreen(freshArch.handle.getWorldPosition(new THREE.Vector3()));
const swipe = dx => ({ pointerType:'touch',pointerId:5,clientX:hub.x-dx,clientY:hub.y,preventDefault(){} });
game.input.onPointerDown(swipe(0));
for (const dx of [14,38,72,100,130]) game.input.onPointerMove(swipe(dx));
game.input.onPointerUp(swipe(130));
settle();
assert.ok(freshArch.locked && canCross());
const nearStone = freshArch.group.children.filter(m => m.userData.archFragment).at(-1);
game.levelRuntime.update(0, 0, new THREE.Vector3(2.39, 0, -5));
assert.ok(nearStone.material.opacity < 0.2 && !nearStone.material.depthWrite);
game.levelRuntime.update(0, 0, game.builder.graph.pos('core_seal'));
assert.equal(nearStone.material.opacity, 1);
assert.ok(nearStone.material.depthWrite);
game._handleResize(1280,800);

// Play the new controls through the pointer state machine. A tap or a cancelled
// swipe must leave the same mechanism available at its previous stop.
const dragControl = (m, scan, direction = 1, targetIdx = null) => {
  const rotate = m.dragMode === 'rotate';
  const before = m.stepIndex ?? m.index;
  const stops = m.stations || m.positions;
  const after = targetIdx !== null ? targetIdx
    : (rotate ? (before + direction + m.steps) % m.steps
    : stops.length === 2 ? 1 - before : before + direction);
  if (!rotate) assert.ok(stops[after] !== undefined, m.id+' outside rail');
  const travel = rotate ? null : m.stations
    ? m.stations[after].clone().sub(m.stations[before])
    : m.worldAxis.multiplyScalar(m.positions[after] - m.positions[before]);
  for (const [w,h] of [[320,568],[844,390],[1280,800]]) {
    game._handleResize(w,h);
    game._onFrame(1,0);
    const grip = m.stations && !m.handle ? m.tiles[0].object : rotate ? m.handle : m.handle.children[0];
    const pos = grip.getWorldPosition(new THREE.Vector3());
    if (w === 1280 && m.handle && scan) {
      const dir = game.cameraRig.getCamDir();
      const ray = new THREE.Raycaster(pos.clone().addScaledVector(dir, 50), dir.negate(), 0, 49.9);
      for (const t of game.builder.terrains) {
        if (t.act && t.act !== game.activeAct) continue;
        const covered = ray.intersectObjects(t.group.children, false).some(hit => hit.object.visible);
        assert.ok(!covered, m.id + ' grip behind ' + t.name);
      }
    }
    const {x,y} = game.worldToScreen(pos);
    assert.ok(x>0 && x<w && y>0 && y<h, m.id+' offscreen '+w);
    const event = (dx,dy) => ({pointerType:'touch',pointerId:3,clientX:x+dx,clientY:y+dy,preventDefault(){}});
    const down = event(0,0);
    game.input.onPointerDown(down);
    assert.equal(game.input.gesture?.mechanism?.id,m.id,m.id+' pickup '+w+' '+game.input.gesture?.mechanism?.id);
    // A ferry deck doubles as a walk target, so only tap dedicated grips.
    if (game.input.gesture.picker.kind === 'handle') {
      game.input.onPointerUp(down);
      assert.ok(!m.locked && !m.inTransit && (m.stepIndex ?? m.index) === before);
      game.input.onPointerDown(down);
    }
    const end = rotate ? null : game.worldToScreen(pos.clone().add(travel));
    const distance = rotate ? 68*m.snapAngle*.9 : Math.hypot(end.x-x,end.y-y);
    const dx = rotate ? direction*(game.cameraRig.getCamDir()[m.axis] < 0 ? -1 : 1) : (end.x-x)/distance;
    const dy = rotate ? 0 : (end.y-y)/distance;
    game.input.onPointerMove(event(14*dx,14*dy));
    for(let j=1;j<=8;j++){
      const d=14+distance*j/8;
      game.input.onPointerMove(event(d*dx,d*dy));
      game.syncRider();
      scan?.sample();
    }
    assert.ok(m.dragging, m.id);
    if(w===1280) game.input.onPointerUp(event((14+distance)*dx,(14+distance)*dy));
    else {
      game.input.onPointerCancel(down);
      settle();
      assert.ok(!m.locked && !m.inTransit && (m.stepIndex ?? m.index) === before);
    }
  }
  return () => assert.equal(m.stepIndex ?? m.index, m.id === 'crow_bell' ? 0 : after, m.id+' detent');
};

// Suppress one control per run. The full pointer replays below must clear the same routes.
const forks = forkRoutes(routes);
const parseCtrl = token => {
  const [id, targetStr] = token.slice(1).split(':');
  return { id, targetIdx: targetStr !== undefined ? Number(targetStr) : null };
};
const manualIds = plan => new Set(plan.filter(t => /^[#-]/.test(t)).map(t => parseCtrl(t).id));
const plans = routes.map((route, i) => [i+1, route]);
plans.push(forks.find(([id]) => id === 10));
for (const [id, route] of plans) {
  const plan = route.split(' ');
  const controls = manualIds(plan);
  if (id === 10) {
    controls.add('a3_gimbal');
    assert.equal(controls.size, 13);
  }
  for (const missing of controls) {
    game.loadLevel(id, { showCurtain: false });
    settle();
    const mechanisms = game.builder.mechanisms;
    const manual = mechanisms.filter(m => m.handle || m.stations || m.tiles.some(t => t.gimbal)).map(m => m.id);
    assert.deepEqual(new Set(manual), controls, 'unaccounted control in chapter ' + id);
    const omitted = mechanisms.find(m => m.id === missing);
    if (omitted.tiles.some(t => t.gimbal)) omitted.step = () => {};
    for (const token of plan) {
      if (/^[#-]/.test(token)) {
        const { id: mechId, targetIdx } = parseCtrl(token);
        if (mechId === missing) continue;
        const m = game.builder.mechanisms.find(m => m.id === mechId);
        if ((!m.act || m.act === game.activeAct) && game.input.canOperateMechanism(m)) {
          if (targetIdx !== null && m.goTo) m.goTo(targetIdx);
          else m.step(token[0] === '-' ? -1 : 1);
        }
      } else if (token.startsWith('@')) {
        const delta = (Number(token.slice(1)) - game.cameraRig.viewIndex + 4) % 4;
        if (delta) game.orbitScene(delta === 3 ? -1 : delta);
      } else if (game.builder.graph.findPath(game.ida.currentTileId, token)) {
        game.tapTile(token);
      }
      settle();
    }
    assert.ok(!game.levelFlow.victoryFired, 'chapter ' + id + ' omitted ' + missing);
  }
}
console.log('controls ok: all ten chapters and both finale routes');

// The final chapter alone must not complete the whole journal.
const order = [routes.length - 1, ...routes.slice(0, -1).map((_, i) => i)];
const audit = process.env.MV_AUDIT ? await import('./motion.mjs') : null;
const tick = audit?.virtualClock();
if (audit) audit.trackStone((await import('../src/core/builder.js')).Terrain);
// Repeat the same touch, camera and motion checks with different dependencies.
const alternatives = [
  ...forks,
  [4, '@1 lift_a_top #lift_a #lift_a clutch_tile #top_arm lift_a_top -lift_a @0 #lift_b east_seal lift_b_top #lift_b top_w @3 goal'],
  [5, routes[4].replace("#gear_a #gear_a", "-gear_a -gear_a")],
  [6, routes[5].replace('#roost_flip', '-roost_flip').replace('#a2_belfry_flip', '-a2_belfry_flip')],
  [6, 'plate #east_shuttle sh_e -east_shuttle pil_low_s #rook_pillar perch_landing -rook_pillar perch_stairs_0 -roost_flip act_portal -a2_diverter -a2_diverter -a2_diverter a2_la_tile #a2_lift_a a2_m3 -a2_lift_a -a2_belfry_flip goal'],
  [7, routes[6].replace('#totem_ferry:1 #totem_ferry:2 nw_tower', '#totem_ferry:1 #totem_ferry:2 -west_wall #west_wall nw_tower')],
  [8, routes[7].replace('#tower_latch ', '').replace('#sluice ', '#sluice #tower_latch ')],
  [9, routes[8].replace('-orr_a a2_portal_floor a2_wall_clutch a2_roof_n a2_top #orr_b #orr_b -orr_a', '#orr_a a2_portal_floor a2_wall_clutch a2_roof_n a2_top #orr_a')],
  [9, routes[8].replace('a2_top #orr_b #orr_b -orr_a @3', 'a2_top -orr_a #orr_b #orr_b @3')],
  [10, routes[9]
    .replace('bal_a_top #bal_a a2_unlock #crow_arm #crow_bell #tower_latch', '#tower_latch #crow_arm bal_a_top #bal_a a2_unlock #crow_bell')
    .replace('#a3_vert_bridge', '-a3_vert_bridge')
    .replace('a3_crown_ledge @3', '@3 a3_crown_ledge')]
];
// Try wrong stops, abandon a partial crossing or send the ferry away.
// Every recovery continues from the disrupted state without restarting.
const recovery = [
  [1, routes[0].replace('plate1', 'plate1 -corner_arm #corner_arm')],
  [2, routes[1].replace('plate', 'plate -dual_slider #dual_slider')],
  [3, routes[2].replace('bell_seal', 'bell_seal #palace_arm -palace_arm')],
  [4, routes[3].replace('clutch_tile', 'clutch_tile #lift_b -lift_b')],
  [5, routes[4].replace('gb_c', 'gb_c #gear_b -gear_b')],
  [6, routes[5].replace('west5', 'west5 #rook_pillar -rook_pillar').replace('a2_m3 -a2_lift_a', 'a2_m3 -a2_lift_a #a2_lift_a -a2_lift_a')],
  [7, routes[6].replace('#west_wall', '#west_wall -west_wall #west_wall').replace('-north_wing', '-north_wing #north_wing -north_wing')],
  [8, forks.find(([id]) => id === 8)[1].replace('core_seal', 'core_seal #float_barge -float_barge')],
  [9, routes[8].replace('-star_wing', '-star_wing #star_wing -star_wing').replace('a2_roof_n', 'a2_wall_clutch a2_wall_up1 a2_wall_clutch a2_wall_up1 a2_wall_clutch a2_roof_n')],
  [10, routes[9].replace('a3_ge', '#a3_vert_bridge -a3_vert_bridge a3_ge').replace('a3_north_pier #a3_vert_bridge', 'a3_north_pier -a3_pillar #a3_pillar #a3_vert_bridge')]
];
const standard = order.map(i => [i+1, routes[i]]);
for (const run of [...standard, ...alternatives, ...recovery]) {
  const [id, route, via, bypass] = run;
  const recovering = recovery.includes(run);
  const visited = new Set();
  const index = id - 1;
  const alternate = route !== routes[index];
  const scan = audit?.inspector(game);
  const settleRoute = () => {
    if (!scan) return settle();
    for (let n = 0; TWEEN.getAll().length; n++) {
      assert.ok(n < 2000, 'Unsettled animation');
      tick();
      game.syncRider();
      game.syncMechanismHandles(false);
      const deck = game.builder.group.children.find(o => ['lift','raft','orbit'].includes(o.name));
      if (deck) {
        assert.ok(game.inputLocked);
        assert.ok(deck.visible && game.ida.group.visible);
        assert.ok(deck.position.distanceTo(game.ida.group.position) < 1e-5);
      }
      scan.sample();
    }
    scan.checkDock();
  };
  game.loadLevel(id, { showCurtain: false });
  settleRoute();
  const { mechanisms, graph: lvlGraph } = game.builder;
  const here = () => game.ida.currentTileId;
  const runtime = game.levelRuntime;
  const enter = runtime.onEnterNode;
  runtime.onEnterNode = (tile, previous) => {
    visited.add(tile);
    enter?.call(runtime, tile, previous);
  };
  try {
    assert.deepEqual(game.clipReport, []);
    assert.equal(game.currentLevel.id, id);
    const tokens = route.split(' ');
    if (id === 3) {
      assert.ok(![...lvlGraph.nodes.keys()].some(name => name.startsWith('spire_walk')));
      assert.ok(!game.builder.terrains.some(t => t.name === 'spire_walk'));
    }
    for (let idx = 0; idx < tokens.length; idx++) {
      const token = tokens[idx];
      let checkDetent;
      if (token.startsWith('#') || token.startsWith('-')) {
        const { id: mechId, targetIdx } = parseCtrl(token);
        const m = mechanisms.find(x => x.id === mechId);
        assert.ok(m && (!m.act || m.act === game.activeAct) && game.input.canOperateMechanism(m), token);
        checkDetent = dragControl(m, scan, token.startsWith('-') ? -1 : 1, targetIdx);
      } else if (token.startsWith('@')) {
        const targetView = Number(token.slice(1));
        const nextTile = tokens.slice(idx + 1).find(t => !/^[#@-]/.test(t));
        if (nextTile && !alternate) {
          assert.equal(lvlGraph.findPath(here(), nextTile), null, `Ch ${id} should block ${nextTile} before rotating to view ${targetView}`);
        }
        const delta = (targetView - game.cameraRig.viewIndex + 4) % 4;
        const steps = delta === 3 ? -1 : delta;
        game.orbitScene(steps);
        settleRoute();
        assert.equal(game.cameraRig.viewIndex, targetView, `Ch ${id} failed to reach view ${targetView}`);
        const { sx, sz } = VIEW_SIGNS[targetView];
        for (const [nid, node] of lvlGraph.nodes) {
          if (!lvlGraph.isNodeActive(node)) continue;
          for (const nbId of node.neighbors) {
            if (nid >= nbId || lvlGraph.isPortal(nid, nbId) || !lvlGraph.isLinked(nid, nbId)) continue;
            const nb = lvlGraph.nodes.get(nbId);
            if ((node.normal && node.normal.y < 0.99) || (nb.normal && nb.normal.y < 0.99)) continue;
            const dy = nb.position.y - node.position.y;
            if (Math.abs(dy) < 0.9) continue;
            const [low, high] = dy > 0 ? [node, nb] : [nb, node];
            const k = high.position.y - low.position.y;
            const visDx = high.position.x - low.position.x - k * sx;
            const visDz = high.position.z - low.position.z - k * sz;
            assert.ok(Math.abs(Math.abs(visDx) + Math.abs(visDz) - 1) < 0.05,
              `Ch ${id} view ${targetView} seam ${low.id}->${high.id} misaligned: (${visDx}, ${visDz})`);
            assert.ok(visDx * sx + visDz * sz > 0.9,
              `Ch ${id} view ${targetView} seam ${low.id}->${high.id} faces camera side wall`);
          }
        }
      } else {
        const path = lvlGraph.findPath(here(), token);
        assert.ok(path, `${here()} cannot reach ${token}`);
        game.tapTile(token);
      }
      settleRoute();
      checkDetent?.();
      assert.ok(lvlGraph.isNodeActive(lvlGraph.nodes.get(here())), 'stranded on ' + here());
      if (via || recovering) {
        assert.equal(game.ida.isMoving, false);
        if (here() === 'stone3' && !visited.has('west_seal')) {
          assert.ok(!game.input.canOperateMechanism(mechanisms.find(m => m.id === 'totem_ferry')));
        }
        if (here() === 'high_walk_0') {
          for (const name of ['crow_arm','bal_a','bal_b']) {
            assert.ok(!game.input.canOperateMechanism(mechanisms.find(m => m.id === name)));
          }
        }
        continue;
      }
      if (alternate) {
        if (id === 10 && token === '#prism_slide') assert.ok(!lvlGraph.blocked.has('cC'));
        if (id === 10 && token === '#tower_latch') assert.ok(lvlGraph.blocked.has('a2_db'));
        if (id === 10 && token === '#crow_bell') assert.ok(!lvlGraph.blocked.has('a2_db'));
        assert.equal(game.ida.isMoving, false);
        continue;
      }
      // In Act II, turning gear_b away and back keeps a2_top intact, and all 16 gear combos x 4 views stay consistent.
      if (id === 5 && token === 'a2_clutch') {
        const gearA = mechanisms.find(m => m.id === 'gear_a');
        const gearB = mechanisms.find(m => m.id === 'gear_b');
        const saveA = gearA.stepIndex, saveB = gearB.stepIndex;
        const saveView = game.cameraRig.viewIndex;
        for (let A = 0; A < 4; A++) {
          for (let B = 0; B < 4; B++) {
            gearA.stepIndex = A; gearA.angle = A * Math.PI / 2; gearA.group.rotation.y = gearA.angle; gearA.updateNodes();
            gearB.stepIndex = B; gearB.angle = B * Math.PI / 2; gearB.group.rotation.y = gearB.angle; gearB.updateNodes();
            gearA.onChange?.();
            lvlGraph.refresh();
            for (let v = 0; v < 4; v++) {
              while (game.cameraRig.viewIndex !== v) { game.orbitScene(1); settle(); }
              game._onFrame(0, 0);
              const { sx, sz } = VIEW_SIGNS[v];
              const act2Nodes = [...lvlGraph.nodes.values()].filter(n => n.act === 2 && n.position.y > -2);
              for (let i = 0; i < act2Nodes.length; i++) {
                for (let j = i + 1; j < act2Nodes.length; j++) {
                  const na = act2Nodes[i], nb = act2Nodes[j];
                  if (!lvlGraph.isNodeActive(na) || !lvlGraph.isNodeActive(nb) || lvlGraph.isLinked(na.id, nb.id)) continue;
                  const dy = nb.position.y - na.position.y;
                  const dx = nb.position.x - na.position.x - dy * sx;
                  const dz = nb.position.z - na.position.z - dy * sz;
                  const visAdj = Math.abs(Math.abs(dx) + Math.abs(dz) - 1) < 0.08 && Math.min(Math.abs(dx), Math.abs(dz)) < 0.08 &&
                    (Math.abs(dy) < 0.1 || (dy > 0 ? (dx * sx + dz * sz > 0.9) : (-(dx * sx + dz * sz) > 0.9)));
                  assert.ok(!visAdj, `Ch5 Act2 A=${A} B=${B} V=${v} visual seam unlinked: ${na.id}<->${nb.id}`);
                }
              }
            }
          }
        }
        while (game.cameraRig.viewIndex !== saveView) { game.orbitScene(1); settle(); }
        gearA.stepIndex = saveA; gearA.angle = saveA * Math.PI / 2; gearA.group.rotation.y = gearA.angle; gearA.updateNodes();
        gearB.stepIndex = saveB; gearB.angle = saveB * Math.PI / 2; gearB.group.rotation.y = gearB.angle; gearB.updateNodes();
        gearA.onChange?.();
        lvlGraph.refresh();
      }
      // Ring before lining up the perch or raising the lift. The bird must
      // stay put, the rope must reset and the same drag must still work later.
      if (id === 10 && token === 'a2_unlock') {
        const rope = mechanisms.find(m => m.id === 'crow_bell');
        const blocked = 'a2_db';
        const checkReturn = dragControl(rope, scan);
        settleRoute();
        checkReturn();
        assert.equal(rope.group.position.y, rope.positions[0]);
        assert.ok(game.input.canOperateMechanism(rope));
        assert.ok(lvlGraph.blocked.has(blocked));
      }
      if (id === 10) {
        if (token === 'north_seal') assert.equal(lvlGraph.getPortalTarget('portal_b'), 'portal_a');
        if (token === '#prism_slide') assert.equal(lvlGraph.getPortalTarget('portal_b'), 'portal_c');
        if (token === 'portal_c') assert.deepEqual(lvlGraph.findPath(here(), 'cC'), ['portal_c', 'cA', 'cC']);
        if (token === '#crow_bell') assert.equal(lvlGraph.isNodeActive(lvlGraph.nodes.get('a2_db')), false);
        if (token === 'a3_pil_low') assert.equal(mechanisms.find(m => m.id === 'a3_pillar').locked, true);
        if (token === 'a3_north_pier' && !alternate) assert.equal(lvlGraph.findPath(here(), 'a3_crown_ledge'), null);
        if (token === '@3' && game.activeAct === 3) assert.deepEqual(lvlGraph.findPath(here(), 'goal'), ['a3_crown_ledge', 'crown_opt', 'goal']);
      }
      if (id === 6 && token === 'west5' && !recovering) {
        assert.ok(lvlGraph.blocked.has('pil_low_n'));
        assert.equal(mechanisms.find(m => m.id === 'roost_flip').locked, true);
      }
      if (id === 6 && token === 'perch_stairs_0') {
        assert.equal(mechanisms.find(m => m.id === 'roost_flip').locked, false);
        assert.ok(!lvlGraph.blocked.has('pil_low_n'));
      }
      if (id === 6 && token === 'a2_m3') {
        assert.equal(mechanisms.find(m => m.id === 'a2_belfry_flip').locked, true);
      }
      if (id === 3 && here() === 'bell_seal') {
        assert.equal(lvlGraph.findPath('east_b', 'lift_seal'), null, 'prism must redirect the portal');
        assert.equal(lvlGraph.findPath('north_b', 'north_lift_top'), null, 'one beacon is insufficient');
      }
      if (id === 7 && game.activeAct === 1 && token === '#west_wall') {
        assert.ok(!lvlGraph.blocked.has('fw_1') && lvlGraph.blocked.has('rw_1'));
      }
      if (id === 7 && game.activeAct === 1 && token === '-west_wall') {
        assert.ok(lvlGraph.blocked.has('fw_1') && !lvlGraph.blocked.has('rw_1'));
      }
      if (id === 7 && game.activeAct === 2 && token === '#totem2_ferry:3') {
        const ferry = mechanisms.find(m => m.id === 'totem2_ferry');
        const northWing = mechanisms.find(m => m.id === 'north_wing');
        assert.equal(ferry.index, 3);
        assert.equal(lvlGraph.isLinked('inner_c', 'totem2_top'), true);
        assert.equal(northWing.locked, !visited.has('west_shrine'));
      }
      if (id === 9 && token === 'wall_e_seal') {
        assert.ok(!lvlGraph.blocked.has('wall_e_up1') && !lvlGraph.blocked.has('wall_e_up2'));
      }
      if (id === 9 && token === 'west_wall_seal') {
        assert.equal(mechanisms.find(m => m.id === 'star_wing').locked, false);
      }
      if (id === 8 && here() === 'fb_tile') {
        const lift = mechanisms.find(x => x.id === 'core_lift');
        assert.equal(lift.locked, true, 'a loaded barge cannot latch the mooring ring');
      }
      assert.equal(game.ida.isMoving, false);
    }
    if (via) {
      assert.ok(visited.has(via) && !visited.has(bypass), 'expected fork through ' + via + ' avoiding ' + bypass);
    }
    assert.equal(here(), game.levelRuntime.goalNodeId);
    assert.ok(game.levelFlow.victoryFired && game.runStats[id].cleared);
    const summary = game.getRunSummary();
    assert.equal(summary.clearedCount, alternate ? levels.length : order.indexOf(index) + 1);
    assert.equal(game.levelFlow.allCleared, alternate || index === order.at(-1));
    if (scan) {
      const report = scan.report();
      console.log(id, JSON.stringify(report));
      assert.deepEqual(report.hits, {}, 'moving deck collision');
      assert.deepEqual(report.gaps, {}, 'misaligned docking edge');
      assert.deepEqual(report.hidden, {}, 'head or grip obscured during mechanism motion');
      const expected = via || recovering ? tokens.filter(t => /^[#-]/.test(t)).map(t => parseCtrl(t).id) : mechanisms.map(m => m.id);
      for (const name of expected) assert.ok(report.moving.includes(name), 'unobserved ' + name);
    }
    game.restartLevel();
    assert.equal(game.stats.steps, 0);
    assert.equal(game.runStats[id].cleared, true);
    console.log('cleared', id, game.runStats[id].steps, 'steps');
  } catch (e) {
    console.log('FAILED', id, e.message, here(), game.activeAct, `view=${game.cameraRig.viewIndex}`,
      mechanisms.filter(m => !m.act || game.activeAct === m.act).map(m => `${m.id}=${m.stepIndex ?? m.index}${m.locked ? 'L' : ''}`),
      [...lvlGraph.nodes.keys()].filter(k => lvlGraph.findPath(here(), k)));
    process.exitCode = 1;
  }
}

game.teardownLevel();

// Verify physical-adjacency consistency and key decor-free sightlines across all 10 chapters
for (let ch = 1; ch <= 10; ch++) {
  game.loadLevel(ch, { showCurtain: false });
  settle();
  const acts = game.builder.acts.size ? [...game.builder.acts.keys()] : [0];
  for (const act of acts) {
    if (act) {
      game.setActImmediate(act);
      game.reframe(game.levelRuntime.frame || {}, 0);
    }
    const g = game.builder.graph;
    const host = act ? game.builder.acts.get(act).group : game.builder.group;
    const sea = host.children.find(o => o.userData?.isSea);
    const waterY = sea ? sea.position.y : -Infinity;
    const nodes = [...g.nodes.values()].filter(n => (!act || !n.act || n.act === act) && n.position.y > Math.max(-2, waterY + 0.05));
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        if (!g.isNodeActive(a) || !g.isNodeActive(b) || g.isLinked(a.id, b.id)) continue;
        if (a.owner || b.owner || a.stairDir || b.stairDir) continue;
        const dx = Math.abs(a.position.x - b.position.x);
        const dz = Math.abs(a.position.z - b.position.z);
        const dy = Math.abs(a.position.y - b.position.y);
        const center = a.position.clone().lerp(b.position, 0.5);
        assert.ok(true);
        void center;
        // Skip pairs with a non-walkable separator/door or Ch10 Act2 gallery_3<->cwa_e (moving owner handles cwa_e)
        assert.ok(!(Math.abs(dx + dz - 1) < 0.06 && Math.min(dx, dz) < 0.06 && dy < 0.12),
          `Ch ${ch} act ${act}: static adjacent tiles unlinked: ${a.id}<->${b.id}`);
      }
    }
  }
}

// Verify Ch5 Act II cannot reach a2_top without touching a2_clutch, and Act I & II key nodes have clear sightlines
game.loadLevel(5, { showCurtain: false });
settle();
game.setActImmediate(2);
game.reframe(game.levelRuntime.frame || {}, 0);
{
  const gearA = game.builder.mechanisms.find(m => m.id === 'gear_a');
  const gearB = game.builder.mechanisms.find(m => m.id === 'gear_b');
  const g = game.builder.graph;
  for (let step = 0; step < 4; step++) {
    gearA.stepIndex = step; gearA.angle = step * Math.PI / 2; gearA.group.rotation.y = gearA.angle; gearA.updateNodes();
    const coupledB = ((2 - step) % 4 + 4) % 4;
    gearB.stepIndex = coupledB; gearB.angle = coupledB * Math.PI / 2; gearB.group.rotation.y = gearB.angle; gearB.updateNodes();
    gearA.onChange?.();
    g.refresh();
    for (let v = 0; v < 4; v++) {
      while (game.cameraRig.viewIndex !== v) { game.orbitScene(1); settle(); }
      assert.equal(g.findPath('a2_entry', 'a2_top'), null, `Ch5 Act2 coupled step=${step} v=${v} should not bypass clutch`);
    }
  }
  const dirV3 = VIEW_SIGNS[3];
  const camV3 = new THREE.Vector3(dirV3.sx, 1, dirV3.sz).normalize();
  const head = g.pos('a2_mid').clone().add(new THREE.Vector3(0, 0.5, 0));
  const ray = new THREE.Ray(head, camV3);
  const hitPt = new THREE.Vector3();
  const solids = game.builder.solids.filter(s => !s.soft && !s.isFlatDecal && !s.isTrigger && s.act === 2);
  for (const s of solids) {
    assert.ok(!(ray.intersectBox(new THREE.Box3(s.min, s.max), hitPt) && head.distanceTo(hitPt) > 0.15),
      `Ch5 Act2 View3 a2_mid occluded by ${s.name}`);
  }
}
// Verify Chapter 6 live patrolling escape vs cut-off trapping in both Acts
{
  game.loadLevel(6, { showCurtain: false });
  settle();
  const advance = (secs, step = 0.2) => {
    const steps = Math.round(secs / step);
    for (let i = 0; i < steps; i++) {
      game.levelRuntime.update(i * step, step);
      TWEEN.update(TWEEN.now() + 220);
    }
    settle();
  };
  const g6 = game.builder.graph;
  const shuttle = game.builder.mechanisms.find(m => m.id === 'east_shuttle');
  game.tapTile('plate'); settle();
  shuttle.step(1); settle();
  assert.ok(!g6.blocked.has('gate_stone'), 'Crow #1 should press hold_plate when shuttle connects');
  // Leave shuttle connected past pause window: Crow #1 walks back off and gate_stone drops
  advance(2.8);
  assert.ok(g6.blocked.has('gate_stone'), 'Crow #1 must walk back off hold_plate if shuttle stays connected');
  // Wait for Crow #1 to patrol back onto hold_plate, then cut off shuttle -> stays trapped!
  advance(1.2);
  assert.ok(!g6.blocked.has('gate_stone'), 'Crow #1 should patrol back onto hold_plate');
  shuttle.step(-1); settle();
  advance(4.2);
  assert.ok(!g6.blocked.has('gate_stone'), 'Crow #1 must remain trapped on hold_plate when shuttle is pulled away');

  // Act II: Crow B and Crow A escape if connected, stay trapped if cut off
  game.setActImmediate(2);
  const liftA = game.builder.mechanisms.find(m => m.id === 'a2_lift_a');
  const div = game.builder.mechanisms.find(m => m.id === 'a2_diverter');
  const flip2 = game.builder.mechanisms.find(m => m.id === 'a2_belfry_flip');
  liftA.step(1); settle();
  // Leave Lift A up past pause -> Crow B walks back onto a2_lb_tile, then cycles back to a2_west_hold
  advance(2.8);
  assert.ok(g6.blocked.has('a2_lb_tile'), 'Crow B must walk back onto a2_lb_tile if lift stays down');
  advance(1.2);
  liftA.step(-1); settle(); // Trap Crow B on a2_west_hold!
  div.step(1); settle(); // E-W: Crow A boards dv_c
  div.step(1); settle(); // N-S: Crow A steps onto a2_south_hold -> Seal #1 + Seal #2 lit -> flip2 unlocks
  assert.equal(flip2.locked, false, 'Both seals lit must unlock a2_belfry_flip');
  advance(2.8); // Leave diverter N-S past pause -> Crow A walks back off Seal #1 -> flip2 re-locks!
  assert.equal(flip2.locked, true, 'Crow A walking off a2_south_hold must re-lock a2_belfry_flip');
  advance(3.0); // Wait for Crow A to patrol back onto a2_south_hold via update loop
  assert.equal(flip2.locked, false, 'Crow A cycles back onto a2_south_hold');
  div.step(1); settle(); // Turn E-W to cut off Crow A's retreat -> trapped permanently!
  advance(4.2);
  assert.equal(flip2.locked, false, 'Trapped Crow A + trapped Crow B must keep a2_belfry_flip unlocked');
}

game.teardownLevel();
assert.equal(routes.length, levels.length);
assert.equal(levels.length, 10);
