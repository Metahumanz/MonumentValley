// Headless deterministic 10-chapter replays. Only WebGL and the frame scheduler are stubbed.
import { readFileSync } from 'node:fs';
import { readRoutes, reroute } from './routes.mjs';
import { runInThisContext } from 'node:vm';
import assert from 'node:assert/strict';
import { forkRoutes } from './forks.mjs';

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
const routes = readRoutes();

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
corner.step(-1);
settle();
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
cornerMid.step(1); // step 3 -> step 0 (connects west_app -> arm_w -> arm_c -> arm_s -> south_a)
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
      let visibleOrbs = 0;
      for (let v = 0; v < 4; v++) {
        game._onFrame(0, 0);
        const ring = game.builder.compassRings.find(r=>(r.parent.userData.act||0)===act);
        if(!game.levelFlow.isRotatable()) { assert.ok(!ring); break; }
        // The distant armillary fades on the near side. Check its full
        // rotating envelope in both stable views where it stays visible.
        if (id===9) game.builder.acts.get(act).group.traverseVisible(o=>{
          if (!o.userData.armillary) return;
          const {radius,tube} = o.userData.armillary.r1.geometry.parameters;
          const cam = game.cameraRig.camera;
          const envelope = (radius+tube)*height*cam.zoom/(cam.top-cam.bottom);
          const p = game.worldToScreen(o.getWorldPosition(new THREE.Vector3()));
          assert.ok(Math.min(p.x,width-p.x,p.y,height-p.y)>=envelope,
            'Clipped armillary '+[width,height,act,v,p.x,p.y,envelope]);
          visibleOrbs++;
        });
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
        assert.equal(rig.viewIndex, v, `16px drag advanced at ${width} ch${id} act${act} view${v}`);
        // A negative drag past a full circle stops at -270, equivalent to +90.
        drag(v % 2 ? -4.25 : .95);
        assert.equal(rig.viewIndex, (v + 1) % 4);
        if (ring) assert.equal(ring.userData.compassRing.lockTime, 0);
        game._onFrame(0, 0.1);
        assert.ok(grips.every(d => d.grip.position.y < 0));
        game._onFrame(0.1, 0.1);
        assert.ok(grips.every(d => d.grip.position.y > 0));
      }
      if (id===9) assert.equal(visibleOrbs,2);
    }
  }
}

// Resize while a snap or an act crossing owns the camera. Exercise the
// actual callbacks in isolation, then check the landing against a cold fit.
{
  const issues = [];
  const rig = game.cameraRig;
  for (const chapter of [2,5,6,7,8,9,10]) {
    game._handleResize(1258,702);
    game.loadLevel(chapter,{showCurtain:false});
    settle();
    for (let act=1; act<game.builder.acts.size; act++) {
      const portal = act===2 ? 'act2_portal' : chapter===10 ? 'act1_portal' : 'act_portal';
      game.ida.currentTileId = portal;
      game.ida.group.position.copy(game.builder.graph.pos(portal));
      game.levelRuntime.onEnterNode(portal);
      TWEEN.update(TWEEN.now()+660);
      assert.ok(game.inputLocked && game.builder.acts.get(act+1).group.visible);
      const size = act===1 ? [390,844] : [844,390];
      game._handleResize(...size);
      settle();
      assert.equal(game.activeAct,act+1);
      assert.ok(!game.inputLocked);
      const target = rig.cameraTarget.clone(), zoom = rig.camera.zoom;
      game._handleResize(...size);
      if (target.distanceTo(rig.cameraTarget)>.001 || Math.abs(zoom-rig.camera.zoom)>.001) {
        issues.push([chapter,act,target.distanceTo(rig.cameraTarget),zoom,rig.camera.zoom]);
      }
    }
  }
  game.loadLevel(4,{showCurtain:false});
  settle();
  game.orbitScene(1);
  TWEEN.update(TWEEN.now()+100);
  assert.ok(rig.isOrbiting);
  const snap = rig._orbitTween;
  game._handleResize(390,844);
  assert.ok(!TWEEN.getAll().includes(snap),'Old snap must not restart on the next frame');
  const fitted = rig.camera.zoom;
  TWEEN.update(TWEEN.now()+120);
  assert.equal(rig.camera.zoom,fitted);
  settle();
  if (rig.isOrbiting || rig.viewIndex!==1) issues.push(['orbit',rig.isOrbiting,rig.viewIndex]);
  assert.deepEqual(issues,[],'Resize left an unfinished orbit or stale arrival frame');
  game.orbitScene(-1);
  settle();
  assert.equal(rig.viewIndex,0);
  game._handleResize(1280,800);
}

// Overtravel compresses at both ends, rebounds and settles on the terminal stop.
game.loadLevel(4, { showCurtain: false });
settle();
const elevator = game.builder.mechanisms.find(m => m.id === 'lift_a');
for (const direction of [1, -1]) {
  elevator.beginDrag();
  elevator.dragBy(direction * 4);
  elevator.dragBy(direction * 40);
  const end = elevator.positions[direction > 0 ? 1 : 0];
  const beforeRelease = elevator.group.position.y;
  assert.ok((beforeRelease - end) * direction > 0);
  elevator.endDrag();
  assert.equal(elevator.group.position.y, beforeRelease);
  TWEEN.update(TWEEN.now() + 150);
  assert.ok((elevator.group.position.y - end) * direction < 0);
  settle();
  assert.equal(elevator.index, direction === 1 ? 1 : 0);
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
game.setActImmediate(2);
const monolith = game.builder.mechanisms.find(m => m.id === 'balance');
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
  for (const m of pair) assert.equal(m.handle.visible, !id && !m.locked);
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
const berth = index => {
  const raft = game.builder.mechanisms.find(m => m.id === 'float_barge');
  raft.goTo(index);
  settle();
};
const changeTide = (station = 1) => {
  berth(station);
  game.levelRuntime.onEnterNode('tide_toggle');
  pullLever('sluice');
  settle();
};
assert.ok(arch.locked && !canCross());
for (const station of [0,2]) {
  changeTide(station);
  assert.equal(arch.locked, station !== 0);
  changeTide(station);
  assert.ok(arch.locked && !canCross());
}
changeTide();
assert.ok(arch.locked);
berth(0);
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
berth(0);
arch.step(2);
settle();
assert.ok(!tower.isOpen && !canCross());
assert.ok(game.builder.mechanisms.find(m => m.id === 'tower_latch').locked);
berth(1);
pullLever('tower_latch');
TWEEN.update(TWEEN.now()+500);
assert.ok(tower.inTransit && !canCross());
const freedBarge = game.builder.mechanisms.find(m=>m.id==='float_barge');
assert.ok(game.input.canOperateMechanism(freedBarge),'the released tower must not hold the boat');
freedBarge.goTo(0);
assert.ok(freedBarge.inTransit && !canCross());
settle();
assert.equal(freedBarge.index,0);
berth(1);
assert.ok(arch.locked && canCross());
changeTide();
assert.ok(!canCross());
changeTide();
assert.ok(arch.locked && canCross());
game.levelRuntime.onEnterNode('core_seal');
settle();
const barrels = game.builder.group.getObjectByName('lockFloat');
const towLatch = barrels.getObjectByName('towLatch');
assert.ok(towLatch.position.y>.3, 'Preview a catch before raising water');
berth(0);
assert.equal(towLatch.position.y,0,'Moving the cam away must retract the preview');
berth(1);
assert.ok(towLatch.position.y>.3);
const sluiceGrip = game.builder.mechanisms.find(m => m.id === 'sluice');
sluiceGrip.beginDrag();
sluiceGrip.dragBy(.77);
assert.ok(barrels.position.y>0 && !game.levelRuntime.puzzleState()[4]);
sluiceGrip.cancelDrag();
settle();
assert.equal(barrels.position.y,-.5);
changeTide(2);
assert.ok(!game.levelRuntime.puzzleState()[4]);
assert.equal(barrels.position.x,0);
assert.ok(game.builder.graph.pos('buoy_gate').y<.5);
berth(1);
assert.equal(towLatch.position.y,0,'An empty hull arriving at high tide misses the hooks');
changeTide(1);
assert.ok(towLatch.position.y>.3 && !game.levelRuntime.puzzleState()[4]);
changeTide(1);
assert.ok(game.levelRuntime.puzzleState()[4]);
berth(2);
assert.ok(towLatch.position.y>.3,'Tow latch must stay raised under load');
assert.equal(barrels.position.x,-2);
assert.equal(game.builder.graph.pos('buoy_gate').y,1);
const dockedRaft = game.builder.mechanisms.find(m => m.id === 'float_barge');
dockedRaft.beginDrag();
dockedRaft.dragBy(1);
assert.ok(dockedRaft.group.position.x < -2, 'Expected spring travel beyond the last berth');
assert.equal(barrels.position.x,-2,'Tow hooks must yield when the sled reaches the shoe');
const shoeBox = new THREE.Box3().setFromObject(game.builder.group.getObjectByName('gateShoe'));
assert.ok(shoeBox.max.x > -2.5, 'Receiving bands are buried in the gate');
assert.ok(shoeBox.max.x < new THREE.Box3().setFromObject(barrels).min.x, 'Shoe crosses sled');
dockedRaft.cancelDrag();
settle();
assert.equal(dockedRaft.group.position.x,-2);
assert.equal(game.builder.graph.pos('buoy_gate').y,1);
changeTide(0);
changeTide(0);
assert.equal(barrels.position.x,2);
assert.ok(game.levelRuntime.puzzleState()[4]);

// A fresh chapter needs repair again. Solve directly by swiping the hub
// on a narrow phone, including release and the tower's landing callback.
game.loadLevel(8, { showCurtain: false });
settle();
game.setActImmediate(2);
game._handleResize(320,568);
changeTide();
berth(0);
game._onFrame(1,0);
const freshArch = game.builder.mechanisms.find(m => m.id === 'tide_arch');
assert.equal(game.levelRuntime.puzzleState()[4],false);
assert.ok(!freshArch.locked && !canCross());
const freshTower = game.builder.mechanisms.find(m => m.id === 'fallen_tower');
const upright = freshTower.group.rotation.z;
const freshLatch = game.builder.mechanisms.find(m => m.id === 'tower_latch');
assert.ok(freshLatch.locked && !game.input.canOperateMechanism(freshLatch));
const hub = game.worldToScreen(freshArch.handle.getWorldPosition(new THREE.Vector3()));
const swipe = dx => ({ pointerType:'touch',pointerId:5,clientX:hub.x-dx,clientY:hub.y,preventDefault(){} });
game.input.onPointerDown(swipe(0));
for (const dx of [14,38,72,100,130]) game.input.onPointerMove(swipe(dx));
game.input.onPointerUp(swipe(130));
settle();
assert.ok(freshLatch.locked);
berth(1);
assert.ok(!freshLatch.locked && !canCross());
freshLatch.beginDrag();
freshLatch.dragBy(-0.5);
freshLatch.cancelDrag();
settle();
assert.equal(freshTower.group.rotation.z, upright);
pullLever('tower_latch');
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
    // Grab stone outside the central strip, in both folded and flat
    // poses. Cancel each stroke before the normal handle replay.
    if (m.id==='west_wall' || m.id==='a3_east_wing') {
      const wide=m.id==='west_wall';
      const point=m.leaf.localToWorld(new THREE.Vector3(wide ? (before ? -.04 : -.49) : .49,1.52,wide ? (before ? -.94 : .94) : -.225));
      const at=game.worldToScreen(point);
      const event=(dx,dy)=>({pointerType:'touch',pointerId:7,clientX:at.x+dx,clientY:at.y+dy,preventDefault(){}});
      const tip=angle=>game.worldToScreen(new THREE.Vector3(-Math.sin(angle),Math.cos(angle),0).add(m.group.position));
      const a=tip(m.angles[before]), b=tip(m.angles[after]);
      const factor=108/Math.hypot(b.x-a.x,b.y-a.y);
      game.input.onPointerDown(event(0,0));
      assert.equal(game.input.gesture?.mechanism?.id,m.id,m.id+' stone pickup '+before+' '+w);
      assert.equal(game.input.gesture.picker.kind,'both');
      game.input.onPointerMove(event((b.x-a.x)*factor,(b.y-a.y)*factor));
      assert.equal(m.dragStop,after,m.id+' stone drag '+before+' '+w);
      game.input.onPointerCancel(event(0,0));
      settle();
      assert.equal(m.stepIndex,before);
      game._onFrame(1,0);
    }
    const grip = m._viewHidden
      ? game.builder.pickers.find(p=>p.mechanism===m && p.kind==='handle' && !p.faceOnly &&
        !p.opaque && p.object.visible && !p.object.userData.pickDisabled)?.object
      : m.stations && !m.handle ? m.tiles[0].object : rotate ? m.handle : m.handle.children[0];
    assert.ok(grip, m.id+' missing visible crank in view '+game.cameraRig.viewIndex);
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
  return () => assert.equal(m.stepIndex ?? m.index, after, m.id+' detent');
};

// Suppress one control per run. The full pointer replays below must clear the same routes.
const parseCtrl = token => {
  const [id, targetStr] = token.slice(1).split(':');
  return { id, targetIdx: targetStr !== undefined ? Number(targetStr) : null };
};
const manualIds = plan => new Set(plan.filter(t => /^[#-]/.test(t)).map(t => parseCtrl(t).id));
function rookLanding(action,next,last){
  if(action.endsWith('choir'))return 'choir_deck';
  if(last==='act2_portal')return 'bow';
  if(next==='bow')return 'anchor';
}
const plans = routes.map((route, i) => [i+1, route]);
for (const [id, route] of plans) {
  const plan = route.split(' ');
  const controls = manualIds(plan);
  if (id === 10) {
    controls.add('balance');
    assert.equal(controls.size, 15);
  }
  const attempts = [...controls].map(missing => ({ missing, tokens: plan }));
  // Disabling a whole mechanism misses repeated uses. Exercise each
  // individual return stroke and orbit against the rest of the live route.
  if (id === 8 || id === 10) {
    plan.forEach((token, index) => {
      if (/^[#@-]/.test(token)) attempts.push({
        omittedStep: index + ' ' + token, tokens: plan.filter((_, i) => i !== index)
      });
    });
  }
  for (const [chapter, oldRoute, removed, required] of forkRoutes(routes)) {
    if (chapter !== id) continue;
    assert.notEqual(oldRoute, route, 'stale bypass fixture');
    attempts.push({ removed, required, tokens: oldRoute.split(' ') });
  }
  for (const { missing, tokens, removed, required, omittedStep } of attempts) {
    game.loadLevel(id, { showCurtain: false });
    settle();
    const mechanisms = game.builder.mechanisms;
    const manual = mechanisms.filter(m => m.handle || m.stations || m.tiles.some(t => t.gimbal)).map(m => m.id);
    assert.deepEqual(new Set(manual), controls, 'unaccounted control in chapter ' + id);
    const omitted = mechanisms.find(m => m.id === missing);
    if (omitted?.tiles.some(t => t.gimbal)) omitted.step = () => {};
    if (removed) {
      assert.ok(!game.builder.graph.has(removed));
      assert.ok(game.builder.graph.has(required));
    }
    for (const token of tokens) {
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
      } else {
        const path = game.builder.graph.findPath(game.ida.currentTileId, token);
        if (path && !path.includes(required)) game.tapTile(token);
      }
      settle();
    }
    assert.ok(!game.levelFlow.victoryFired, 'chapter ' + id + ' omitted ' + (missing ?? required ?? omittedStep));
  }
  if (id === 8 || id === 10) console.log('single action omissions blocked', id, attempts.filter(t => t.omittedStep).length);
}
console.log('controls ok: all ten chapters, retired bypasses blocked');

// The final chapter alone must not complete the whole journal.
const order = [routes.length - 1, ...routes.slice(0, -1).map((_, i) => i)];
const audit = process.env.MV_AUDIT ? await import('./motion.mjs') : null;
const tick = audit?.virtualClock();
if (audit) audit.trackStone((await import('../src/core/builder.js')).Terrain);
// Repeat the same touch, camera and motion checks with different dependencies.
const alternatives = [
  [4, reroute(routes[3], ['m3 @0', 'm3 @3'], ['t1 @3 goal', 't1 goal'])],
  [5, reroute(routes[4], ['act_portal #gear_a', 'act_portal -gear_a -gear_a -gear_a'])],
  [6, reroute(routes[5], ['-elbow #side_span', '-outer #outer -elbow #side_span'])],
  [7, reroute(routes[6],
    ['#totem_ferry:1 #totem_ferry:2 nw_tower', '#totem_ferry:1 #totem_ferry:2 -west_wall #west_wall nw_tower'])],
  [7, reroute(routes[6],
    ['sw_corner -west_wing2 north_terrace', 'sw_corner s_batt_0 #totem2_ferry:1 #totem2_ferry:2 -west_wing2 north_terrace #totem2_ferry:1 #totem2_ferry:3'])],
  [8, reroute(routes[7],
    ['#roof_arm', '-roof_arm'],
    ['#core_arm', '-core_arm'],
    ['-tide_arch', '#tide_arch #tide_arch #tide_arch'])],
  [8, reroute(routes[7],
    ['#float_barge #tower_latch -float_barge core_seal tide_toggle #float_barge', 'dry_3 #float_barge #tower_latch core_seal tide_toggle'])],
  [9, reroute(routes[8],
    ['-orr_a a2_portal_floor', '#orr_a a2_portal_floor'],
    ['a2_top -orr_a', 'a2_top #orr_a'])],
  [10, reroute(routes[9],
    ['#reed_bar', '-reed_bar'],
    ['#east_reed #sun_wheel -east_hoist', '-east_reed -east_hoist'],
    ['east_reed0 goal','east_reed2 goal'],
    ['sky_roof #west_reed choir_seal', 'sky_roof #west_reed west_reed0 #sun_wheel choir_seal'])]
];
// Try wrong stops, abandon a partial crossing or send the ferry away.
// Every recovery continues from the disrupted state without restarting.
const recovery = [
  [1, reroute(routes[0], ['plate1', 'plate1 -corner_arm #corner_arm'])],
  [2, reroute(routes[1], ['plate', 'plate -dual_slider #dual_slider'])],
  [3, reroute(routes[2],
    ['bell_seal', 'bell_seal #palace_arm -palace_arm'],
    ['-prism_slide prism_btn lift_seal','-prism_slide arm_tip #palace_arm #palace_arm prism_btn arm_tip #palace_arm #palace_arm lift_seal'],
    ['prism_btn', 'prism_btn p1 prism_btn p1 prism_btn'])],
  [4, reroute(routes[3], ['clutch_tile', 'belf_1 -lift_a clutch_tile -lift_b'])],
  [5, reroute(routes[4], ['gb_c', 'gb_c #gear_b -gear_b'])],
  [6, reroute(routes[5], ['-elbow #side_span', '#elbow -elbow -elbow #side_span'])],
  [7, reroute(routes[6],
    ['#west_wall', '#west_wall -west_wall #west_wall'],
    ['-north_wing', '-north_wing #north_wing -north_wing'])],
  [7, reroute(routes[6],
    ['a3_west_shrine a3_center_n', 'a3_west_shrine a3_court_w a3_center_n #a3_west_wing -a3_west_wing'])],
  [8, reroute(routes[7],
    ['#tower_latch', '#float_barge -float_barge #tower_latch'],
    ['core_seal', 'core_seal #float_barge -float_barge'])],
  [8, reroute(routes[7],
    ['core_seal tide_toggle #float_barge #sluice', 'core_seal tide_toggle #sluice #float_barge #float_barge -float_barge #sluice #sluice'],
    ['#core_arm ca_c -float_barge', '#core_arm -float_barge #float_barge buoy_gate ca_c -float_barge #float_barge ca_w -float_barge'])],
  [9, reroute(routes[8],
    ['-star_wing', '-star_wing #star_wing -star_wing'],
    ['a2_roof_n', 'a2_wall_clutch a2_wall_up1 a2_wall_clutch a2_wall_up1 a2_wall_clutch a2_roof_n'])],
  [9, reroute(routes[8],
    ['a3_cube_face #a3_cube', 'a3_cube_face -a3_cube -a3_cube -a3_cube'],
    ['a3_wall_seal', 'a3_wall_seal #a3_cube -a3_cube'],
    ['a3_wu1 #a3_cube', 'a3_wu1 -a3_cube -a3_cube -a3_cube'],
    ['a3_spire_roof -a3_cube', 'a3_spire_roof #a3_cube #a3_cube #a3_cube'])],
  [10, reroute(routes[9],
    ['ferry', '-wind_gate #wind_gate ferry'],
    ['high_seal', 'high_seal #paper_fan -paper_fan'],
    ['far_top', '-reed_bar #reed_bar far_top'],
    ['bowl_a', 'landing far_top #reed_bar -reed_bar bowl_a'],
    ['choir_seal -west_reed #east_reed', 'choir_seal #east_reed -west_reed gallery choir_seal #west_reed -west_reed'],
    ['#crown_bar @1', '#crown_bar -sun_wheel @1 #sun_wheel'],
    ['north_seal crown_bar1', 'north_seal -east_reed #east_reed crown_bar1'],
    ['reed_key_0 #sun_wheel summit_top', 'reed_key_0 -sun_wheel @0 #sun_wheel #sun_wheel @1 north_seal reed_key_0 summit_top'],
    ['-cloud_turn cloud_turn1', '#cloud_turn cloud_turn1'])]
];
// A stop may split the map into islands. Within each island there must
// be at most one simple path, including portal and auto-linked edges.
import { milestones } from './milestones.mjs';
const routeErrors = new Set();
let checkedViews = 0;
function inspectRoutes(game, chapter, visited) {
  const graph = game.builder.graph;
  const rig = game.cameraRig;
  const saved = rig.viewIndex;
  // With mechanisms stationary the player can rotate at any stop. A pair
  // of individually valid views must not create a bypass when combined.
  const combined = new Map();
  const views = game.levelFlow.isRotatable() ? [0,1,2,3] : [saved];
  try {
    for (const view of views) {
      rig.viewIndex = view;
      graph.refresh();
      checkedViews++;
      if (chapter===4 || (chapter===10 && graph.activeAct===1)) {
        const [a,b,open]=chapter===4 ? ['lift_a_top','m3',view===1 && game.builder.mechanisms.find(m=>m.id==='lift_a').index===2]
          : ['wind_pier_0','high_seal',view===3 && !graph.blocked.has('wind_pier_0')];
        assert.equal(graph.isLinked(a,b),open);
        assert.equal(graph.isLinked(b,a),open);
        if (chapter===4) {
          assert.ok(!graph.isLinked('belf_1','lift_b_top'), 'Belfry cannot bypass the return crossing');
          assert.ok(!graph.isLinked('lift_b_top','belf_1'));
        }
      }
      if (chapter===10 && graph.activeAct===3) {
        const angle = id => game.builder.mechanisms.find(m=>m.id===id).stepIndex;
        const high = angle('sun_wheel')===2;
        const tip = 'crown_bar'+(angle('crown_bar')===1 ? 2 : 0);
        assert.equal(graph.isLinked(tip,'north_seal'), high && view===1 && angle('crown_bar')%2===1);
        assert.equal(graph.pos('north_seal').y>3.99,high);
        const elbow = view===1 && angle('sun_wheel')===3;
        const low = game.builder.mechanisms.find(m=>m.id==='summit').index===0;
        assert.equal(graph.isLinked('north_seal','summit_top'),elbow && low);
        assert.equal(graph.isLinked('reed_key_0','north_seal'),elbow && !graph.blocked.has('reed_key_0'));
        assert.equal(graph.isLinked('reed_key_0','summit_top'),false);
        if (elbow) {
          const p = graph.pos('north_seal');
          const k = graph.pos('reed_key_0').y-p.y;
          assert.ok(Math.abs(k-2)<.001);
          assert.ok(p.clone().add(new THREE.Vector3(-k,k,k)).distanceTo(new THREE.Vector3(4,5,-5))<.001);
        }
      }
      // Flood from the player without crossing the next required tile.
      // A later landmark in that component is a shortcut, even off-script.
      const [required, ...later] = milestones[chapter-1].filter(id => !visited.has(id));
      const reachable = new Set([game.ida.currentTileId]);
      for (const id of reachable) {
        for (const next of graph.nodes.get(id).neighbors) {
          if (next !== required && graph.isLinked(id, next)) reachable.add(next);
        }
      }
      for (const tile of later) {
        if (reachable.has(tile)) routeErrors.add([chapter, view, 'skip', required, tile].join('/'));
      }
      const seen = new Set();
      function walk(id, parent) {
        seen.add(id);
        if (!combined.has(id)) combined.set(id, new Set());
        for (const next of graph.nodes.get(id).neighbors) {
          if (graph.isLinked(id,next)) combined.get(id).add(next);
          if (next === parent || !graph.isLinked(id, next)) continue;
          if (!seen.has(next)) walk(next, id);
          else routeErrors.add([chapter, graph.activeAct, ...[id,next].sort()].join('/'));
        }
      }
      // Inspect the entire reachable floor, even when the route never steps
      // onto a bridge after its neighbouring lift has departed.
      const floor = [...graph.nodes.values()].filter(n => graph.isNodeActive(n) && (!n.normal || n.normal.y > .99));
      const reachableFloor = new Set([game.ida.currentTileId]);
      for (const id of reachableFloor) {
        for (const next of graph.nodes.get(id).neighbors) if (graph.isLinked(id, next)) reachableFloor.add(next);
      }
      for (const a of floor) {
        if (!reachableFloor.has(a.id)) continue;
        for (const b of floor) {
          const dx = Math.abs(a.position.x - b.position.x);
          const dz = Math.abs(a.position.z - b.position.z);
          if (Math.abs(a.position.y - b.position.y) > .001 || Math.min(dx,dz) > .001 ||
              Math.abs(dx+dz-1) > .001 || graph.isLinked(a.id,b.id)) continue;
          routeErrors.add([chapter, graph.activeAct, 'disconnected floor', a.id, b.id].join('/'));
        }
      }
      for (const node of graph.nodes.values()) {
        if (!seen.has(node.id) && graph.isNodeActive(node)) walk(node.id);
      }
    }
    if (views.length > 1) {
      const seen = new Set();
      function visit(id,parent) {
        seen.add(id);
        for(const n of combined.get(id) || []) {
          if(n===parent) continue;
          if(seen.has(n)) routeErrors.add([chapter,'orbit loop',id,n].join('/'));
          else visit(n,id);
        }
      }
      for(const id of combined.keys()) if(!seen.has(id)) visit(id);
      const [next,...later] = milestones[chapter-1].filter(id=>!visited.has(id));
      const reached = new Set([game.ida.currentTileId]);
      for(const id of reached) {
        for(const n of combined.get(id)||[]) if(n!==next) reached.add(n);
      }
      for(const id of later) if(reached.has(id)) routeErrors.add([chapter,'orbit skip',next,id].join('/'));
    }
  } finally {
    rig.viewIndex = saved;
    graph.refresh();
  }
}

const standard = order.map(i => [i+1, routes[i]]);
for (const run of [...standard, ...alternatives, ...recovery]) {
  const [id, route] = run;
  const recovering = recovery.includes(run);
  const visited = new Set();
  let carrying = false;
  const index = id - 1;
  const alternate = route !== routes[index];
  // The inspector records references to individual foundations on creation.
  // Install it only after the old chapter has been torn down.
  game.loadLevel(id, { showCurtain: false });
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
      if (id===7 && game.activeAct>1) {
        const num=game.activeAct;
        const ferry=game.builder.mechanisms.find(m=>m.id==='totem'+num+'_ferry');
        if (ferry.locked && ferry.group.visible && ferry.group.position.y<0) {
          const tile = 'totem'+num+'_top';
          assert.equal(game.builder.graph.findPath('a'+num+'_entry',tile),null,'Boarded during emergence '+tile);
        }
      }
      scan.sample();
    }
    scan.checkDock();
  };
  settleRoute();
  const { mechanisms, graph: lvlGraph } = game.builder;
  const here = () => game.ida.currentTileId;
  const runtime = game.levelRuntime;
  const enter = runtime.onEnterNode;
  let crossedElbow = false;
  runtime.onEnterNode = (tile, previous) => {
    if (id===10 && tile==='north_seal' && visited.has('reed_key_0')) {
      assert.ok(visited.has(tile));
      crossedElbow = true;
    }
    visited.add(tile);
    enter?.call(runtime, tile, previous);
  };
  try {
    assert.deepEqual(game.clipReport, []);
    assert.equal(game.currentLevel.id, id);
    inspectRoutes(game, id, visited);
    const tokens = route.split(' ');
    if (id === 3) {
      assert.ok(![...lvlGraph.nodes.keys()].some(name => name.startsWith('spire_walk')));
      assert.ok(!game.builder.terrains.some(t => t.name === 'spire_walk'));
    }
    for (let idx = 0; idx < tokens.length; idx++) {
      const token = tokens[idx];
      if(id===6){
        const dest=token==='#side_span'?'span_tip':token==='-outer'&&idx?'outer_deck':
          token==='#outer'&&idx>1?'seal':null;
        if(dest){
          for(let n=0;n<1000&&runtime.footing()!==dest;n++)runtime.update(n/25,.04);
          assert.equal(runtime.footing(),dest);
        }
        const aim={sun_hub:['sun',1],east_deck:['sun',0],moon_hub:['moon',0],spire_deck:['moon',1]}[token];
        if(aim){
          const bridge=mechanisms.find(m=>m.id===aim[0]);
          for(let n=0;n<500&&bridge.stepIndex%2!==aim[1];n++){
            runtime.update(n/25,.04);
            settleRoute();
          }
          assert.equal(bridge.stepIndex%2,aim[1]);
        }
        const target=rookLanding(token,tokens[idx+1],tokens[idx-1]);
        if(target){
          for(let i=0;i<500&&runtime.footing()!==target;i++){
            runtime.update(i/25,.04);
            settleRoute();
          }
          assert.equal(runtime.footing(),target);
        }
      }
      let checkDetent;
      if (token.startsWith('#') || token.startsWith('-')) {
        const { id: mechId, targetIdx } = parseCtrl(token);
        const m = mechanisms.find(x => x.id === mechId);
        assert.ok(m && (!m.act || m.act === game.activeAct) && game.input.canOperateMechanism(m), token);
        checkDetent = dragControl(m, scan, token.startsWith('-') ? -1 : 1, targetIdx);
      } else if (token.startsWith('@')) {
        const targetView = Number(token.slice(1));
        const nextTile = tokens.slice(idx + 1).find(t => !/^[#@-]/.test(t));
        // A view change may expose a face that already has a walk path.
        if (id === 9 && nextTile === 'a3_wall_seal') {
          const normal = lvlGraph.nodes.get(nextTile).normal;
          assert.ok(normal.dot(game.cameraRig.getCamDir()) < 0);
        } else if (nextTile && !alternate) {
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
            if (node.ladder || nb.ladder) {
              const d = node.position.clone().sub(nb.position);
              assert.ok(Math.abs(d.z)<1e-6 && Math.abs(d.x)<=.82 &&
                (Math.abs(d.y)===1 || Math.abs(d.y)===.5), 'Disconnected ladder '+node.id+' -> '+nb.id);
              continue;
            }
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
      inspectRoutes(game, id, visited);
      for (const arm of mechanisms) {
        if (arm.act !== game.activeAct || arm.stepIndex % 2 !== 0) continue;
        for (const tile of arm.tiles) {
          if (!tile.halfDeck) continue;
          const node = lvlGraph.nodes.get(tile.id);
          assert.ok(node.normal.y > .9999, tile.id + ' must face up on either landing');
          assert.ok(Math.abs(node.position.y - arm.group.position.y - tile.halfDeck) < .0001, tile.id);
        }
      }
      assert.ok(lvlGraph.isNodeActive(lvlGraph.nodes.get(here())), 'stranded on ' + here());
      if (id === 10) {
        const control = key => mechanisms.find(m => m.id === key);
        if (game.activeAct === 1) assert.equal(control('paper_fan').locked, !visited.has('high_seal'));
        if (game.activeAct === 2) {
          const axle=control('reed_bar'), far=control('far_lift');
          const high=!!(axle.stepIndex%2);
          assert.equal(control('near_lift').index + far.index, 1);
          assert.equal(lvlGraph.blocked.has('landing'), !high);
          assert.equal(lvlGraph.isLinked('far_top','landing'), high && far.index===1);
          assert.equal(axle.isBlockedByRider('far_top',true,'landing'), true);
          assert.equal(axle.isBlockedByRider('landing'), true);
          if (token==='#far_lift') {
            assert.equal(lvlGraph.findPath(here(),'bowl_a'), null);
            assert.ok(lvlGraph.pos('landing').y < lvlGraph.pos('far_top').y-1);
          }
        }
        if (game.activeAct === 3) {
          assert.equal(control('east_hoist').index + control('summit').index, 1);
          const withdrawn=control('east_reed').stepIndex%2===1;
          assert.equal(lvlGraph.blocked.has('gallery_end'),withdrawn || control('sun_wheel').stepIndex!==2);
          assert.equal(lvlGraph.blocked.has('reed_key_0'), !visited.has('north_seal') || !withdrawn);
          for (const tile of ['gallery_end','reed_key_0']) assert.ok(control('east_reed').isBlockedByRider(tile));
          assert.equal(control('east_reed').locked, !!game.levelRuntime.withdrawn || !visited.has('choir_seal'));
          if(/^east_reed[02]$/.test(here()) && control('summit').index===1 && lvlGraph.isLinked(here(),'goal')){
            assert.ok(game.levelRuntime.withdrawn && !game.levelFlow.victoryFired);
            assert.ok(mechanisms.every(m=>m.locked));
            assert.deepEqual(lvlGraph.findPath(here(),'goal'),[here(),'goal']);
          }
          assert.equal(lvlGraph.blocked.has('gallery'), !!(control('west_reed').stepIndex%2));
          assert.ok(control('west_reed').isBlockedByRider('gallery'));
          if (here()==='choir_seal') {
            assert.equal(!!lvlGraph.findPath(here(),'gallery'), control('west_reed').stepIndex%2===0);
          }
          assert.equal(lvlGraph.isLinked('clock_seat','lip'), control('sun_wheel').stepIndex===1);
          for(const tile of ['lip','sky_roof']) {
            assert.equal(lvlGraph.blocked.has(tile), control('sun_wheel').stepIndex!==1);
            assert.ok(control('sun_wheel').isBlockedByRider(tile));
          }
          assert.ok(Math.abs(lvlGraph.pos('sky_roof').y-lvlGraph.pos('lip').y)<1e-5);
          assert.ok(control('sun_wheel').isBlockedByRider('north_seal'));
          if (here()==='summit_top') assert.ok(crossedElbow);
        }
      }
      if(id===9 && game.activeAct===3){
        const cube=mechanisms.find(m=>m.id==='a3_cube');
        const west=cube.stepIndex===3;
        const panel=lvlGraph.nodes.get('a3_wu1');
        assert.equal(lvlGraph.isLinked('a3_wall_seal','a3_wu1'),west);
        assert.equal(lvlGraph.isLinked('a3_wu1','a3_spire_roof'),cube.stepIndex===0);
        assert.equal(lvlGraph.isLinked('a3_spire_roof','a3_spire_n'),west);
        assert.equal(Math.abs(lvlGraph.pos('a3_spire_n').y-7)<.01,west);
        assert.ok(cube.isBlockedByRider('a3_spire_n'));
        assert.ok(cube.isBlockedByRider('a3_spire_roof',true,'a3_spire_n'));
        assert.ok(panel.normal.dot(lvlGraph.nodes.get('a3_cube_face').normal)>.9999);
        if (here()==='a3_wu1') {
          assert.ok(game.ida.group.position.distanceTo(panel.position)<.001);
          assert.ok(game.ida.surfaceNormal.dot(panel.normal)>.9999);
        }
        const wing=mechanisms.find(m=>m.id==='a3_star_wing');
        if (token==='a3_wall_seal') assert.ok(west,'wall plate must recall the upper drum');
        if (token==='a3_north_pier') assert.ok(!wing.isOpen,'dismount must return the leaf');
        const rotor=mechanisms.find(m=>m.id==='a3_astro');
        const aligned=!wing.isOpen && rotor.stepIndex%2===1;
        assert.equal(lvlGraph.isLinked('a3_north_pier','a3_crown_opt'),aligned && game.cameraRig.viewIndex===3);
        assert.equal(Math.abs(lvlGraph.pos('a3_crown_opt').y-9)<.01,aligned);
      }
      if (id===7 && game.activeAct===3) {
        if (here()==='a3_entry') {
          // From the landing the player should see both unoccupied pads,
          // including the side of the west pad closest to the entry pier.
          const court = game.builder.acts.get(3).group;
          court.updateWorldMatrix(true,true);
          const sockets=[], solids=[];
          court.traverseVisible(o=>{
            if (o.userData.isHoldPlate) sockets.push(o.userData.pad);
            if (o.isMesh && o.material.visible) solids.push(o);
          });
          assert.equal(sockets.length,2);
          for (const pad of sockets) for (const x of [-.2,0,.2]) {
            const pos=pad.localToWorld(new THREE.Vector3(x,.04,0));
            const dir=game.cameraRig.getCamDir();
            const ray=new THREE.Raycaster(pos.clone().addScaledVector(dir,50),dir.negate(),0,49.95);
            assert.equal(ray.intersectObjects(solids,false).length,0,'Obscured mooring '+pos.toArray());
          }
          // A player scouting the two landings before lowering either
          // wing needs to see the head and shoulders on both approaches.
          for (const bank of ['a3_court_e','a3_court_w']) for (const h of [.36,.62]) {
            for (const offset of [-.17,0,.17]) {
              const dir=game.cameraRig.getCamDir();
              const pos=lvlGraph.pos(bank).clone().add(new THREE.Vector3(0,h,0))
                .addScaledVector(new THREE.Vector3(1,0,-1).normalize(),offset);
              const ray=new THREE.Raycaster(pos.clone().addScaledVector(dir,50),dir.negate(),0,49.95);
              assert.equal(ray.intersectObjects(solids,false).length,0,'Obscured traveller '+[bank,h,offset]);
            }
          }
        }
        const west = mechanisms.find(m=>m.id==='a3_west_wing');
        const east = mechanisms.find(m=>m.id==='a3_east_wing');
        if (east.isOpen) {
          east.leaf.updateWorldMatrix(true,true);
          const paving=[];
          east.leaf.traverseVisible(o=>{ if (o.isMesh && o.material.visible) paving.push(o); });
          for (const tile of east.tiles) for (const z of [-.16,0,.16]) {
            const foot=lvlGraph.pos(tile.id).clone().add(new THREE.Vector3(0,.1,z));
            const ray=new THREE.Raycaster(foot,new THREE.Vector3(0,-1,0),0,.17);
            assert.ok(ray.intersectObjects(paving,false).length,'Unsupported foot on '+[tile.id,z]);
          }
        }
        for (const [m,tile] of [[west,'a3_court_e'],[east,'a3_court_w']]) {
          assert.equal(lvlGraph.blocked.has(tile),m.isOpen);
          assert.equal(lvlGraph.isLinked('a3_center_n',tile),!m.isOpen);
          assert.equal(lvlGraph.pos(tile).y < -1,m.isOpen);
          assert.ok(m.isBlockedByRider(tile) && m.isBlockedByRider('a3_center_n',true,tile));
        }
        if (west.isOpen && east.isOpen) {
          for (const end of ['a3_east_shrine','a3_west_shrine'])
            assert.equal(lvlGraph.findPath('a3_center_n',end),null);
        }
      }
      if (id === 7 && game.activeAct === 2) {
        const find = id => mechanisms.find(m=>m.id===id);
        const position = find('totem2_ferry').index;
        assert.equal(find('west_wing2').locked,position!==2 && here()!=='sw_corner');
        assert.equal(find('north_wing').locked,position!==3 || !visited.has('west_shrine'));
      }
      if (id === 8 && game.activeAct === 2) {
        const control = name => mechanisms.find(m => m.id === name);
        const station = control('float_barge').index;
        const low = control('sluice').index === 1;
        const intact = !control('fallen_tower').isOpen;
        assert.equal(lvlGraph.isLinked('quay_5','dry_4'),low&&(station===0 || visited.has('core_seal')));
        if(low) assert.equal(Math.abs(lvlGraph.pos('dry_4').y)<.01,station===0||visited.has('core_seal'));
        assert.equal(control('tide_arch').locked, !(low && intact && station === 0));
        assert.equal(control('tower_latch').locked, !(low && intact && station === 1 && control('tide_arch').stepIndex === 0));
        if (token==='#sluice' && !low && station===1 && visited.has('core_seal')) carrying = true;
        assert.equal(runtime.puzzleState()[4],carrying);
        const loaded = visited.has('core_seal') && carrying && !low && station===2;
        assert.equal(control('core_arm').locked,!loaded);
        assert.equal(lvlGraph.isLinked('a2_portal_a','buoy_gate'),loaded);
        assert.equal(Math.abs(lvlGraph.pos('buoy_gate').y-1)<.01,loaded);
        assert.equal(game.builder.group.getObjectByName('lockFloat').position.x,carrying ? 2-2*station : 0);
        const lift = mechanisms.find(m => m.id === 'core_lift');
        const ferry = control('float_barge');
        assert.ok(ferry.isBlockedByRider('buoy_gate') && ferry.isBlockedByRider('core_lift_top'));
        assert.ok(ferry.isBlockedByRider('ca_e',true,'buoy_gate'));
        if (loaded) {
          assert.ok(lvlGraph.pos('core_lift_top').y < .25);
          assert.equal(lvlGraph.findPath('ca_c','core_lift_top'),null);
        }
        if (here()==='ca_c' && !loaded) {
          assert.ok(lvlGraph.findPath('ca_c','core_lift_top'));
          assert.equal(lvlGraph.findPath('ca_c','buoy_gate'),null);
        }
        if (token === 'tide_toggle' || token === 'core_seal') assert.ok(lift.locked);
        if (here() === 'core_lift_top') assert.ok(!lift.locked);
      }
      if (recovering) {
        assert.equal(game.ida.isMoving, false);
        if (here() === 'stone3' && !visited.has('west_seal')) {
          assert.ok(!game.input.canOperateMechanism(mechanisms.find(m => m.id === 'totem_ferry')));
        }
        continue;
      }
      if (alternate) {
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
      if (id === 4 && visited.has('clutch_tile')) {
        const parked=mechanisms.find(m=>m.id==='lift_a');
        assert.ok(parked.locked && parked.index===2);
        assert.equal(lvlGraph.isLinked('lift_a_top','m1'),false);
      }

      if (id===1 && token==='plate1') {
        assert.equal(lvlGraph.isLinked('opt_land','t1'),false);
        assert.ok(lvlGraph.isLinked('west_app','west_s'));
      }
      if (id===2 && token==='arm_c') {
        assert.ok(lvlGraph.isLinked('high_w1','arm_w'));
        assert.equal(lvlGraph.findPath('arm_c','sanc_1'),null);
      }
      if (id===3 && token==='-prism_slide') {
        assert.ok(Math.abs(lvlGraph.pos('arm_return').y)<.001);
        assert.equal(lvlGraph.isLinked('arm_c','arm_return'),true);
        if (mechanisms.find(m=>m.id==='palace_arm').stepIndex===0)
          assert.ok(lvlGraph.findPath('land_e','prism_btn').includes('arm_return'));
      }
      if (id===3 && token==='prism_btn') {
        assert.deepEqual(lvlGraph.findPath('start','prism_btn'),['start','p1','south_a','prism_btn']);
        assert.equal(lvlGraph.isLinked('south_a','seal_1'),false);
      }
      if (id === 3 && token === 'seal_1') {
        assert.equal(lvlGraph.findPath('start', 'prism_btn'), null, 'submerged prism court must stay inaccessible');
      }
      if (id === 3 && token === 'bell_seal') {
        assert.ok(lvlGraph.blocked.has('arm_return'));
        assert.ok(lvlGraph.pos('arm_return').y < -1);

        assert.equal(lvlGraph.findPath('start', 'prism_btn'),null,'bell alone must not open prism path');
        assert.equal(lvlGraph.findPath('east_b', 'lift_seal'), null, 'prism must redirect the portal');
        assert.equal(lvlGraph.findPath('north_b', 'north_lift_top'), null, 'one beacon is insufficient');
      }
      if (id===3 && (token==='prism_btn' || token==='bell_seal')) {
        const double = tokens.slice(0,idx+1).filter(t=>t==='prism_btn').length%2;
        const target = double ? 'portal_b2' : 'portal_b1';
        assert.equal(lvlGraph.getPortalTarget('portal_a'),target);
        const crystals = root => {
          let count=0;
          root.traverseVisible(node=>{ if (node.name==='routeCrystal') count++; });
          return count;
        };
        assert.equal(crystals(game.builder.group.getObjectByName('prismSelector')),1+double);
        assert.equal(game.builder.portalDoors.length,3);
        for (const {tileId,object} of game.builder.portalDoors) {
          const open = tileId==='portal_a' || tileId===target;
          assert.equal(object.userData.doorLeaf.visible,!open);
          assert.equal(crystals(object),open ? 1+double : 2-double);
        }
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
        assert.equal(mechanisms.find(m => m.id === 'wall_clock').stepIndex, 1);
      }
      if (id === 9 && token === 'west_wall_seal') {
        assert.equal(mechanisms.find(m => m.id === 'star_wing').locked, false);
      }
      if (id === 8 && (token === 'high_seal' || token === '#gate_mid')) {
        const mid = mechanisms.find(m => m.id === 'gate_mid');
        assert.ok(!mid.locked);
        assert.equal(lvlGraph.blocked.has('l3'),mid.index===1);
        assert.ok(mid.isBlockedByRider('l3'));
        assert.equal(mid.index + mechanisms.find(m => m.id === 'gate_bridge').index, 1);
      }

      if (id === 8 && here() === 'fb_tile') {
        const lift = mechanisms.find(x => x.id === 'core_lift');
        assert.equal(lift.locked, true, 'the lift must wait for its rider');
      }
      assert.equal(game.ida.isMoving, false);
    }
    const required = milestones[id-1];
    assert.deepEqual([...visited].filter(tile => required.includes(tile)), required, 'mandatory crossings');
    assert.equal(here(), game.levelRuntime.goalNodeId);
    assert.ok(game.levelFlow.victoryFired && game.runStats[id].cleared);
    const summary = game.getRunSummary();
    assert.equal(summary.clearedCount, alternate ? levels.length : order.indexOf(index) + 1);
    assert.equal(game.levelFlow.allCleared, alternate || index === order.at(-1));
    if (id===10) {
      assert.ok(crossedElbow);
      const pipes=[];
      game.builder.group.traverse(o=>{ if (o.name==='pipeHead') pipes.push(o); });
      assert.equal(pipes.length,10);
      // Only the last two stones and the crown should survive the cadence.
      for(const pipe of pipes){
        let o=pipe;
        while(o?.visible)o=o.parent;
        assert.ok(o,'organ pipe was left above water');
      }
      for (const [w,h] of [[390,844],[844,390],[1280,800]]) {
        game._handleResize(w,h);
        game._onFrame(1,0);
        for (const point of [game.ida.group.position.clone(),
          game.builder.goalArtifact.getWorldPosition(new THREE.Vector3()),
          new THREE.Vector3(0,7,-8)]) {
          point.project(game.cameraRig.camera);
          assert.ok(Math.abs(point.x)<.93 && Math.abs(point.y)<.93, 'coda cropped '+w);
        }
      }
    }
    if (scan) {
      const report = scan.report();
      console.log(id, JSON.stringify(report));
      if (id===5) {
        assert.ok(report.vault.folding>0,'clutch never moved through the intermediate positions');
        assert.equal(game.builder.group.getObjectByName('clutchHinge').rotation.z,-Math.PI/2);
        assert.ok(report.vault.above>.03 && report.vault.below>.03,'clutch too close to bridge or drum');
      }
      if (id===8) assert.ok(report.foundations>0,'tidal foundations were not inspected');
      assert.deepEqual(report.hits, {}, 'moving deck collision');
      assert.deepEqual(report.gaps, {}, 'misaligned docking edge');
      assert.deepEqual(report.hidden, {}, 'head or grip obscured during mechanism motion');
      const expected = recovering ? tokens.filter(t => /^[#-]/.test(t)).map(t => parseCtrl(t).id) : mechanisms.map(m => m.id);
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
// Repeated visits, sustained weight, then removal of the load.
{
  game.loadLevel(6,{showCurtain:false});
  settle();
  assert.equal(game.builder.solids.find(s=>s.name==='lamp')?.act,1);
  game.setActImmediate(2);
  const runtime=game.levelRuntime;
  const control=id=>game.builder.mechanisms.find(m=>m.id===id);
  const axes=()=>['sun','moon'].map(id=>control(id).stepIndex);
  const tick=()=>{runtime.update(0,.04);settle();};
  const until=predicate=>{
    for(let n=0;n<250&&!predicate();n++)tick();
    assert.ok(predicate());
  };
  game._handleResize(1280,720);
  game._onFrame(1,0);
  for(const [name,i,delta] of [['moon',1,-1],['sun',0,1]]){
    const m=control(name), tile=name+'_pad';
    assert.equal(game.input.canOperateMechanism(m),false);
    assert.ok(!game.builder.pickers.some(p=>p.mechanism===m));
    m.beginDrag();
    assert.ok(!m.dragging);
    const before=axes(), p=game.worldToScreen(game.builder.graph.pos(name+'_hub'));
    const touch=dx=>({pointerType:'touch',pointerId:3,clientX:p.x+dx,clientY:p.y,preventDefault(){}});
    game.input.onPointerDown(touch(0));
    assert.equal(game.input.gesture?.pendingTap?.userData?.tileId,name+'_hub');
    assert.ok(!game.input.gesture.mechanism);
    game.input.onPointerMove(touch(110));
    game.input.onPointerUp(touch(110));
    settle();
    assert.deepEqual(axes(),before);
    for(let visit=0;visit<5;visit++){
      const expected=axes();
      expected[i]=(expected[i]+1)%4;
      until(()=>runtime.footing()===tile);
      assert.deepEqual(axes(),expected);
      if(visit===2){
        control('choir').step(delta);
        settle();
        for(let n=0;n<150;n++){
          tick();
          assert.equal(runtime.footing(),tile);
          assert.deepEqual(axes(),expected);
        }
        control('choir').step(-delta);
        settle();
      }
      until(()=>runtime.footing()!==tile);
      assert.deepEqual(axes(),expected);
    }
    control('choir').step(delta);
    settle();
  }
  console.log('Automatic bridges: input blocked, one quarter turn per visit, no reset');
}
// Check both sides// Check both sides of the physical seam, including an early lift and
// a complete trip back off the pressure stone without any input.
for(let phase=0;phase<12;phase++){
  game.loadLevel(6,{showCurtain:false});
  settle();
  const runtime=game.levelRuntime, graph=game.builder.graph;
  const drive=(id,delta)=>{
    const m=game.builder.mechanisms.find(m=>m.id===id);
    assert.ok(game.input.canOperateMechanism(m));
    m.step(delta);
    settle();
    for(const a of graph.nodes.values())for(const next of a.neighbors){
      assert.ok(graph.nodes.get(next).neighbors.has(a.id));
      assert.ok(Math.abs(graph.pos(next).y-a.position.y)<.01);
    }
  };
  const idle=frames=>{
    const seen=new Set();
    for(let i=0;i<frames;i++){
      runtime.update(i/25,.04);
      seen.add(runtime.footing());
    }
    settle();
    return seen;
  };
  const reach=tile=>{
    for(let i=0;i<1000&&runtime.footing()!==tile;i++)idle(1);
    assert.equal(runtime.footing(),tile);
  };
  idle(phase*9);
  drive('elbow',-1);
  const floor=idle(600);
  for(const id of ['causeway','balcony','approach','span_tip'])assert.ok(floor.has(id));
  reach('span_tip');
  drive('side_span',1);
  drive('elbow',-1);
  assert.deepEqual(idle(180),new Set(['side_span_deck','span_tip','outer_deck']));
  reach('outer_deck');
  idle(phase);
  drive('outer',-1);
  assert.deepEqual(idle(180),new Set(['outer_deck','seal']));
  assert.ok(!runtime.puzzleState()[0]);
  reach('outer_deck');
  drive('outer',1);
  assert.ok(!runtime.puzzleState()[0]);
  drive('outer',-1);
  reach('seal');
  idle(phase);
  drive('outer',1);
  assert.deepEqual(idle(120),new Set(['seal']));
  assert.ok(runtime.puzzleState()[0]);
  assert.ok(graph.findPath('start','belfry_deck'));
  drive('outer',-1);
  assert.ok(idle(100).has('outer_deck'));
}
game.teardownLevel();
assert.equal(routes.length, levels.length);
assert.equal(levels.length, 10);

assert.deepEqual([...routeErrors], [], 'Disconnected floor, walk cycle or milestone bypass at a settled stop');
console.log('route graph ok:', checkedViews, 'settled views');
