// Headless deterministic chapter replays. Only WebGL and the frame scheduler are stubbed.
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import assert from 'node:assert/strict';
for (const file of ['three.min', 'tween.umd']) {
  runInThisContext(readFileSync('libs/' + file + '.js', 'utf8'));
}
globalThis.requestAnimationFrame = () => 0;
THREE.WebGLRenderer = class {
  domElement = { dataset: {}, style: {}, addEventListener() {} };
  setSize(width,height) {
    this.domElement.getBoundingClientRect = () => ({left:0, top:0, width, height});
  }
  render(scene,camera) {
    scene.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
  }
  setPixelRatio() {}
  setClearColor() {}
};
const { GameApp } = await import('../src/app/GameApp.js');
const { levels } = await import('../src/levels/registry.js');
const routes = readFileSync('scripts/routes.txt','utf8').trim().split('\n');
const { RenderBudget } = await import('../src/systems/RenderBudget.js');
const { RunStats } = await import('../src/ui/RunStats.js');
const ratios = [];
const budget = new RenderBudget({setSize() {}, setPixelRatio(r){ratios.push(r);}},
  {devicePixelRatio:3,navigator:{hardwareConcurrency:4}});
budget.resize(390,844);
assert.equal(ratios.at(-1),1.25);
for (let i=0; i<20; i++) budget.sample(.060);
assert.equal(ratios.at(-1),1);
for (let i=0; i<900; i++) budget.sample(.016);
assert.equal(ratios.at(-1),1.25);
const storage = {data:'{',getItem(){return this.data;},setItem(key,data){this.data=data;}};
const journal = new RunStats({levels,storage});
assert.equal(journal.getSummary().clearedCount,0);
journal.recordCompletion(1,2000);
journal.recordCompletion(1,2500);
assert.equal(new RunStats({levels,storage}).getSummary().levels[0].bestTimeMs,2000);
const game = new GameApp({ viewport: null, events: null });
const settle = () => {
  for (let i = 0; i < 50 && TWEEN.getAll().length; i++) {
    TWEEN.update(TWEEN.now() + 10000 + i * 10000);
    game.syncRider();
    game.syncMechanismHandles(false);
  }
};
// Exercise a snap in progress before any tween, again half-way and at rest.
game.loadLevel(1);
const corner = game.builder.mechanisms.find(m => m.id === 'corner_arm');
const graph = game.builder.graph;
corner.step();
assert.equal(graph.findPath('start','arm_s'), null);
TWEEN.update(TWEEN.now()+170);
assert.equal(graph.findPath('start','arm_s'), null);
assert.equal(game.input.canOperateMechanism(corner),false);
game.tapTile('arm_s');
game.tapTile('missing');
assert.equal(game.ida.isMoving,false);
settle();
assert.ok(graph.findPath('start','arm_s'));
corner.beginDrag();
corner.dragBy(1.5);
assert.equal(graph.findPath('start','arm_s'),null);
corner.cancelDrag();
assert.ok(graph.findPath('start','arm_s'));
game.tapTile('start_b');
assert.equal(game.input.canOperateMechanism(corner),false);
game.spawnPulse(graph.pos('start'));
assert.ok(game.tapRipple.visible && game.levelFlow.transients.children.length);
game.restartLevel();
assert.ok(!game.ida.isMoving && !game.tapRipple.visible);
assert.equal(game.levelFlow.transients.children.length,0);
assert.equal(game.stats.steps,0);
game.loadLevel(999);
assert.equal(game.currentLevel.id,1);

// Check actual orthographic projection and ray picks without a GPU.
game.loadLevel(11);
settle();
const needle = game.builder.mechanisms.find(m => m.id === 'needle');
for (const [width,height] of [[320,568],[844,390],[1440,900]]) {
  game._handleResize(width,height);
  game._onFrame(0,0);
  for (const node of game.builder.graph.nodes.values()) {
    const p = game.worldToScreen(node.position);
    assert.ok(p.x>0 && p.x<width && p.y>0 && p.y<height, node.id+' offscreen');
  }
  const { x, y } = game.worldToScreen(needle.handle.getWorldPosition(new THREE.Vector3()));
  const down = { pointerType:'touch', pointerId:4, clientX:x, clientY:y, preventDefault(){} };
  game.input.onPointerDown({...down,pointerType:'mouse',button:2});
  assert.equal(game.input.gesture,null);
  game.input.onPointerDown(down);
  game.input.onPointerMove({...down,clientX:x+40});
  assert.equal(needle.dragging,true);
  game.input.onPointerUp({...down,pointerId:7});
  assert.equal(needle.dragging,true);
  game.input.onPointerCancel(down);
  assert.equal(needle.dragging,false);
  assert.equal(needle.stepIndex,2);
  assert.equal(game.stats.interactions,0);
}
// The key handler uses the hovered picker rather than a global mechanism.
const handle = game.worldToScreen(needle.handle.getWorldPosition(new THREE.Vector3()));
game.input.onPointerMove({clientX:handle.x,clientY:handle.y,pointerType:'mouse'});
game.input.onKeyDown({key:'q'});
assert.equal(needle.stepIndex,1);
settle();
game.input.onKeyDown({key:'e'});
settle();
assert.equal(needle.stepIndex,2);
console.log('input ok: cancel, second pointer, right click, Q/E, three viewport projections');

// The final chapter alone must not complete the whole journal.
const order = [routes.length-1,...routes.slice(0,-1).map((_,i)=>i)];
for (const index of order) {
  const route = routes[index];
  const id = index + 1;
  game.loadLevel(id, { showCurtain: false });
  settle();
  const { mechanisms, graph } = game.builder;
  const here = () => game.ida.currentTileId;
  try {
    assert.deepEqual(game.clipReport, []);
    assert.equal(game.currentLevel.id,id);
    for (const token of route.split(' ')) {
      if (token.startsWith('#')) {
        const m = mechanisms.find(x => x.id === token.slice(1));
        assert.ok(m && (!m.act || m.act === game.activeAct) && game.input.canOperateMechanism(m),token);
        m.step(1);
      } else {
        assert.ok(graph.findPath(here(), token),here()+' cannot reach '+token);
        game.tapTile(token);
      }
      settle();
      if (id === 12 && here() === 'boat') {
        assert.equal(graph.findPath('loft','goal'), null, 'a loaded skiff cannot open the weir');
      }
      if (id === 11 && here() === 'dawn') {
        assert.equal(graph.findPath('span','goal'), null, 'one lamp is insufficient');
      }
      assert.equal(game.ida.isMoving,false);
    }
    assert.equal(here(), game.levelRuntime.goalNodeId);
    assert.ok(game.levelFlow.victoryFired && game.runStats[id].cleared);
    const summary = game.getRunSummary();
    assert.equal(summary.clearedCount, order.indexOf(index)+1);
    assert.equal(game.levelFlow.allCleared, index===order.at(-1));
    game.restartLevel();
    assert.equal(game.stats.steps,0);
    assert.equal(game.runStats[id].cleared,true);
    console.log('cleared', id, game.runStats[id].steps, 'steps');
  } catch (e) {
    console.log('FAILED',id,e.message,here(),game.activeAct,
      mechanisms.filter(m=>!m.act || game.activeAct===m.act).map(m=>m.id+'='+(m.stepIndex??m.index)+(m.locked?'L':'')),
      [...graph.nodes.keys()].filter(k=>graph.findPath(here(),k)));
    process.exitCode=1;
  }
}
game.teardownLevel();
assert.equal(routes.length, levels.length);
