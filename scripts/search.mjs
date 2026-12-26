// Explore detents and adjacent walks, independently of the route replays.
// Free camera turns are folded into each state's available walk edges.
// A wait advances one eligible patrol to its next resting cell.
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { milestones, returnStrokes, revisits } from './milestones.mjs';
import { auditWalkOrder } from './walk-order.mjs';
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
const game = new GameApp({ viewport: null, events: null });
const settle = () => {
  for (let i = 0; i < 50 && TWEEN.getAll().length; i++) {
    TWEEN.update(TWEEN.now() + 10000 + i * 10000);
    game.syncRider();
    game.syncMechanismHandles(false);
  }
};

const controls = () => game.builder.mechanisms.filter(m=>!m.act||m.act===game.activeAct);
const mech = id => controls().find(m=>m.id===id);
const runtime = () => game.levelRuntime;
const graph = () => game.builder.graph;
const index = m => m.stepIndex ?? m.index ?? +!!m.isOpen;
const setView = view => {game.cameraRig.viewIndex=view; graph().refresh();};
const here = () => game.ida.currentTileId;
const stand = tile => {
  game.ida.currentTileId=tile;
  game.ida.group.position.copy(graph().pos(tile));
};
const isPan = id => graph().nodes.get(id)?.owner?.tiles.some(t=>t.gimbal&&t.id===id);
const switches = new Set(('plate1 plate2 plate a2_seal seal_1 bell_seal prism_btn lift_seal east_seal clutch_tile a2_clutch shrine_seal west_shrine a3_west_shrine a3_east_shrine a3_roof_key high_seal core_seal tide_toggle core_lift_top wall_e_seal west_wall_seal a2_wall_clutch a3_wall_seal wind_seal choir_seal north_seal act_portal act1_portal act2_portal').split(' '));
const leave = new Set('tide_toggle core_lift_top'.split(' '));
switches.add('wing_key');
switches.add('cliff_key');
switches.add('sw_corner');
leave.add('sw_corner');
switches.add('summit_top');
leave.add('summit_top');
switches.add('a3_center_n');
const signature = () => JSON.stringify([game.activeAct,controls().map(m=>[index(m),!!m.locked]),
  [...graph().blocked].sort(),runtime().puzzleState?.()]);
function load(id) {
  game.loadLevel(id,{showCurtain:false});
  settle();
}

function apply(action) {
  const {from,view,to,control,delta,wait}=action;
  stand(from);
  setView(view);
  if (control) {
    const m=mech(control);
    assert.ok(game.input.canOperateMechanism(m),control);
    m.step(delta);
  } else if (wait) {
    runtime().update(0,1);
  } else {
    stand(to);
    runtime().onLeaveNode?.(from,to);
    runtime().onEnterNode?.(to,from);
    if(isPan(to)) graph().nodes.get(to).owner.step();
  }
  settle();
}

function drive(m,d) {
  if(!d) return;
  m.step(d);
  settle();
}

// Recover a previously reached detent combination. Only accept a warm
// restore if switches, locks, blocked tiles and all linked axes agree.
function restore(id,world) {
  if (signature()===world.key) return;
  const [act,positions,,flags]=JSON.parse(world.key);
  if(id===6) {
    if(game.activeAct!==act)game.setActImmediate(act);
    controls().forEach((m,i)=>{
      const [stop,locked]=positions[i];
      m.locked=locked;
      if(m.positions){
        m.index=stop;
        m.group.position[m.axis]=m.value=m.positions[stop];
      }else{
        m.stepIndex=stop;
        m.group.rotation[m.axis]=m.angle=stop*m.snapAngle;
      }
      m.updateNodes();
    });
    runtime().restorePatrol(flags);
    settle();
    if(signature()===world.key) return;
  }
  if (id!==6 && game.activeAct===act &&
      JSON.stringify(runtime().puzzleState())===JSON.stringify(flags)) {
    const list=controls();
    for (const [i,m] of list.entries()) {
      if (!m.locked && (m.stations || m.handle && !m.handle.userData.pullGrip))
        drive(m,positions[i][0]-index(m));
    }
    if (signature()===world.key) return;
  }
  load(id);
  for(const action of world.history) apply(action);
  assert.equal(signature(),world.key,'replay drift '+id);
}

function actions(m) {
  if(!m.handle&&!m.stations || m.locked) return [];
  const i=index(m);
  if(m.edges) return [...m.adj[i]].map(n=>n-i);
  const stops=m.positions || m.stations;
  if(stops) return stops.map((_,k)=>k-i).filter(Boolean);
  return m.steps>2 ? [1,-1,2] : [1];
}

const symbol = a=>a.control ? a.control+'('+a.delta+')' : a.wait?'wait'+a.wait : a.to;
function explore(id) {
  load(id);
  const worlds=new Map(), states=[], ids=new Map(), terminal=[];
  const events=new Map();
  function capture(history) {
    const key=signature();
    if(worlds.has(key)) return worlds.get(key);
    const world={key,history,number:worlds.size,options:new Map(),changes:new Map()};
    worlds.set(key,world);
    const gr=graph(), prior=here();
    const views=game.levelFlow.isRotatable()?[0,1,2,3]:[0];
    for(const view of views) {
      setView(view);
      for(const node of gr.nodes.values()){
        if (!gr.isNodeActive(node)) continue;
        const from=node.id;
        let choices=world.options.get(from);
        if(!choices){
          choices=new Map();
          world.options.set(from,choices);
          stand(from);
          // A half-turn can swap the two labelled ends of a symmetrical
          // bridge. Compare actual landing coordinates, not painted tile IDs.
          world.locations ??= new Map();
          world.surfaces ??= new Map();
          world.surfaces.set(from,node.owner?.id || from);
          world.locations.set(from,[game.activeAct,...node.position.toArray().map(x=>Math.round(x*100))].join('/'));
          for(const m of controls()) if(game.input.canOperateMechanism(m)){
            for(const delta of actions(m)){
              const action={from,view,control:m.id,delta};
              choices.set(symbol(action),action);
            }
          }
          if(id===6) for(const wait of [1]) choices.set('wait'+wait,{from,view,wait});
        }

        for(const target of node.neighbors){
          if(!gr.isLinked(from,target))continue;
          const to=gr.isPortal(from,target)?target:(gr.getPortalTarget(target)||target);
          if(to===from||choices.has(to))continue;
          choices.set(to,{from,to,view,via:target,changes:isPan(to)||switches.has(to)||leave.has(from)});
        }
      }
    }
    stand(prior);
    return world;
  }
  function state(world,tile,parent,action) {
    const key=world.number+'/'+tile;
    if(ids.has(key)) return ids.get(key);
    const node={world,tile,parent,action,prev:[],next:[],number:states.length,depth:parent?parent.depth+1:0};
    states.push(node);
    ids.set(key,node);
    if(tile==='goal')terminal.push(node);
    return node;
  }
  const root=state(capture([]),here());
  // Chapter 6 transfers no detent, rider or switch to the second court.
  // Keep its pristine entrance instead of reusing a later visit's machinery.
  const entrances=new Map();
  function transition(w,a){
    if(id===6&&entrances.has(a.to))return entrances.get(a.to);
    if(!a.control&&!a.wait&&!a.changes) return [w,a.to];
    const patrolTile = id===6 && (a.wait || leave.has(a.from)) ? a.from : '';
    const k=a.control||a.wait?patrolTile+'/'+symbol(a):a.from+'/'+symbol(a);
    if(w.changes.has(k))return w.changes.get(k);
    restore(id,w);
    apply(a);
    const tile=here();
    const dest=capture([...w.history,a]);
    if(id===6&&['act_portal','act2_portal'].includes(a.to))entrances.set(a.to,[dest,tile]);
    w.changes.set(k,[dest,tile]);
    return [dest,tile];
  }
  function trace(n) {
    const path=[];
    for(;n?.parent;n=n.parent) path.push(symbol(n.action)+'@'+n.action.view);
    return path.reverse();
  }
  for(const n of states) {
    if(n.tile==='goal')continue;
    const choices=n.world.options.get(n.tile);
    if(!choices) continue;
    for(const a of choices.values()){
      const [w,tile]=transition(n.world,a);
      const next=state(w,(a.control||a.wait)?n.tile:tile,n,a);
      if(next===n)continue;
      next.prev.push(n);
      n.next.push({next,a});
      if(a.control)events.set(a.control,true);
    }
    if(process.env.MV_TRACE && n.number%100===0) console.error(id,worlds.size,states.length);
  }
  const live=new Set(terminal);
  for(const n of live) for(const p of n.prev) live.add(p);
  const dead=states.filter(n=>!live.has(n));
  if(dead.length) console.error('Dead state',dead[0].tile,dead[0].world.key);
  const bypass=[];
  for(const control of events.keys()){
    const reached=new Set([root]);
    for(const n of reached){
      for(const {a,next} of n.next) if(a.control!==control)reached.add(next);
    }
    if(terminal.some(t=>reached.has(t)))bypass.push(control);
  }
  // Dragging either end of a permanently linked pair has the same effect.
  // A physical crossing is mandatory only if removing it cuts ALL winning paths.
  const pair = id===10 ? [['near_lift','far_lift'],['east_hoist','summit']] :
    id===8 ? [['gate_bridge','gate_mid']] : [];
  const shortcuts=bypass.filter(m=>!pair.some(p=>p.includes(m)));
  for(const linked of pair) {
    const reached=new Set([root]);
    for(const n of reached)for(const {next,a} of n.next)if(!linked.includes(a.control)) reached.add(next);
    if(terminal.some(t=>reached.has(t)))shortcuts.push(linked.join('+'));
  }
  // Stop every possible prefix at its first arrival. From that frontier
  // allow arbitrary detours, re-entry and camera changes, with only this
  // one drive disconnected. Counting shortest walks cannot detect a long
  // route that pre-sets a later crossing.
  const requiredReturns=returnStrokes[id] || [];
  const requiredRevisits=revisits[id] || [];
  function requireBetween(start,end,label,excluded) {
    const before=new Set([root]), after=new Set();
    for (const n of before) for (const {next} of n.next) {
      (next.tile===start ? after : before).add(next);
    }
    assert.ok(after.size && states.some(n=>n.tile===end), 'Missing cut point '+start+' / '+end);
    for (const n of after) {
      if (n.tile===end) {
        shortcuts.push(start+' -> '+end+' without '+label);
        break;
      }
      for (const edge of n.next) if (!excluded(edge)) after.add(edge.next);
    }
  }
  for (const [start,end,...drives] of requiredReturns) {
    for (const drive of drives) assert.ok(events.has(drive),'Unknown drive '+drive);
    requireBetween(start,end,drives.join('/'),({a})=>drives.includes(a.control));
  }
  for (const [start,end,tile] of requiredRevisits) {
    assert.ok(milestones[id-1].indexOf(tile)>=0 && milestones[id-1].indexOf(tile)<milestones[id-1].indexOf(start));
    requireBetween(start,end,'revisiting '+tile,({a,next})=>next.tile===tile || a.via===tile);
  }
  const skipped=[], reordered=[];
  // A quarter turn can carry a rider across on either tip without visiting the hub.
  const required=milestones[id-1].map(t=>id===6&&['sun_hub','moon_hub'].includes(t)?t.slice(0,-4):t);
  const mark=n=>{
    const surface=id===6 && n.world.surfaces.get(n.tile);
    return ['sun','moon'].includes(surface)?surface:n.tile;
  };
  for(const tile of required){
    const reached=new Set([root]);
    for(const n of reached) for(const {next,a} of n.next)
      if(mark(next)!==tile && a.via!==tile) reached.add(next);
    if(terminal.some(t=>reached.has(t))) skipped.push(tile);
    const later=required.slice(required.indexOf(tile)+1);
    const early=[...reached].find(n=>live.has(n)&&later.includes(mark(n)));
    if(early)reordered.push([tile,early.tile]);
  }
  // Intern prefixes over the shortest-path DAG. Two orders of the same
  // control inputs on the same walking route share one prefix.
  const length=terminal[0]?.depth;
  function countSequences(field){
    const prefixes=new Map(), solutions=new Set();
    root.routes=new Set([0]);
    for(const n of states){
      if(n.depth>length)break;
      if(n.tile==='goal')for(const code of n.routes)solutions.add(code);
      for(const {next,a} of n.next){
        if(next.depth!==n.depth+1)continue;
        next.routes??=new Set();
        for(const code of n.routes){
          if(!a.to){next.routes.add(code);continue;}
          const key=code+':'+next.world[field].get(next.tile);
          if(!prefixes.has(key))prefixes.set(key,prefixes.size+1);
          next.routes.add(prefixes.get(key));
        }
      }
      delete n.routes;
    }
    return solutions.size;
  }
  // On a two-cell ferry, walking across before/after departure changes
  // the world coordinates but visits the same supporting surface.
  const shortestRoutes=countSequences('surfaces');
  const shortestWalks=countSequences('locations');
  const order=auditWalkOrder(root,terminal[0]);
  if(order.missing)shortcuts.push('Winning walk omits or reorders support '+order.missing);
  const report={id,shortestRoutes,minimumActions:length,shortestWalks,reordered,skipped,shortcuts,worlds:worlds.size,states:states.length,edges:states.reduce((s,n)=>s+n.next.length,0),
    requiredSteps:order.required,alternateWalk:order.witness?.map(a=>symbol(a)+'@'+a.view),
    goals:terminal.length,dead:dead.length,bypass,requiredReturns,requiredRevisits,shortest:trace(terminal[0]),
    trap:trace(dead.find(n=>n.prev.some(p=>live.has(p)))||dead[0])};
  console.log(JSON.stringify(report));
  if(shortestRoutes!==1||reordered.length||skipped.length||shortcuts.length||dead.length||!terminal.length)process.exitCode=1;
}
for (const id of (process.argv.slice(2).length?process.argv.slice(2).map(Number):[1,2,3,4,5,6,7,8,9,10])) explore(id);
