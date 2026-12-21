// A known-route acceptance run through the real menus, with a fresh
// browser profile. Read projections and progress, send only browser input.
import assert from 'node:assert/strict';
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { readRoutes, reroute } from './routes.mjs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

// Evaluated inside the page. No seeking, loading chapters or virtual clocks.
function plan(action) {
  const g = window.gameInstance;
  const graph = g.builder.graph;
  const rig = g.cameraRig;
  if (action.startsWith('@')) {
    const n = (+action.slice(1) - rig.viewIndex + 4) % 4;
    const dx = (n===3 ? -1 : n)*Math.PI/(2*.009);
    return {x:dx>0 ? 14 : innerWidth-14, y:104, dx, dy:0};
  }
  if (!/^[#-]/.test(action)) {
    const next = g.activeAct+1;
    const landing = /^act[12]?_portal$/.test(action) ?
      g.levelRuntime.actEntries?.[next]?.entryNodeId ?? 'a'+next+'_entry' :
      graph.getPortalTarget(action) || action;
    return {...g.worldToScreen(graph.pos(action)),landing};
  }
  const [name,station] = action.slice(1).split(':');
  const m = g.builder.mechanisms.find(m=>m.id===name);
  if (!g.input.canOperateMechanism(m)) return null;
  // Verify each delivery stays put until the next player action.
  let patrol;
  if (g.currentLevel.id===6) {
    if (action==='-east_shuttle') patrol = ['hold_plate',true];
    if (action==='-rook_pillar') patrol = ['pil_low_n',false];
    if (action==='-a2_lift_a') patrol = ['a2_lb_tile',false];
    if (name==='a2_diverter') {
      const [bird] = g.levelRuntime.puzzleState().at(-2);
      if (m.stepIndex===2 && bird!=='north_roost') patrol = ['dv_c',true];
      if (m.stepIndex===1 && bird==='a2_south_hold') patrol = ['a2_south_hold',true];
    }
    if (patrol && graph.blocked.has(patrol[0])!==patrol[1]) return null;
  }
  const grip = m._viewHidden ? g.builder.pickers.find(p=>p.mechanism===m && p.kind==='handle' &&
    !p.faceOnly && !p.opaque && p.object.visible && !p.object.userData.pickDisabled)?.object : m.handle;
  if (!grip && !m.stations) return null;
  const from = (grip || m.tiles[0].object).getWorldPosition(new THREE.Vector3());
  const {x,y} = g.worldToScreen(from);
  const sign = action.startsWith('-') ? -1 : 1;
  let dx, dy, stop;
  if (m.dragMode==='rotate') {
    stop=(m.stepIndex+sign+m.steps)%m.steps;
    dx = sign * (rig.getCamDir()[m.axis]<0 ? -1 : 1) * 68*m.snapAngle*.9;
    dy = 0;
  } else {
    const stops = m.stations || m.positions;
    stop = station!==undefined ? Number(station) : stops.length===2 ? 1-m.index : m.index+sign;
    const delta = m.stations ? stops[stop].clone().sub(stops[m.index])
      : m.worldAxis.multiplyScalar(stops[stop]-stops[m.index]);
    const to = g.worldToScreen(from.add(delta));
    dx = to.x-x;
    dy = to.y-y;
  }
  const scale = 1+14/Math.hypot(dx,dy);
  // A finger cannot finish outside the display. Use only the available
  // travel and still require the same detent, including near the bezel.
  const room = (at,delta,extent) => !delta ? Infinity :
    (delta>0 ? extent-1-at : at)/Math.abs(delta);
  const travel = Math.min(scale,room(x,dx,innerWidth),room(y,dy,innerHeight));
  return {x,y,dx:dx*travel,dy:dy*travel,grip:name,stop,patrol};
}

// A long pause must preserve the delivered bird and the open route.
function observePatrol(grip, tile) {
  const g = window.gameInstance;
  const mechanism = g.builder.mechanisms.find(m=>m.id===grip);
  if (!g.input.canOperateMechanism(mechanism)) return null;
  return {
    occupied:g.builder.graph.blocked.has(tile),
    birds:g.levelRuntime.puzzleState().slice(-2).map(([cell])=>cell),
    player:g.ida.currentTileId, stop:mechanism.stepIndex ?? mechanism.index,
    time:performance.now()
  };
}

function snapshot() {
  const g = window.gameInstance;
  if (!g?.ida || !g.builder) return null;
  const audio = g.levelFlow.sound.ctx;
  return {
    id:g.currentLevel.id, act:g.activeAct, tile:g.ida.currentTileId,
    view:g.cameraRig.viewIndex, curtain:g.curtainActive, title:g.isOnTitleScreen,
    busy:g.inputLocked || g.ida.isMoving || g.cameraRig.isOrbiting ||
      g.builder.mechanisms.some(m=>m.inTransit || m.isBusy),
    tweens:TWEEN.getAll().length, won:g.levelFlow.victoryFired,
    audio:audio?.state, clock:audio?.currentTime
  };
}

export async function playJourney(cdp,url,dir) {
  const touch = !!process.env.MV_TOUCH;
  let [width,height] = (process.env.MV_VIEWPORT || (touch?'844x390':'938x702')).split('x').map(Number);
  assert.ok(Number.isInteger(width) && width>0 && Number.isInteger(height) && height>0);
  const routes = readRoutes();
  // This view exposes the overlap between the raised island and the HUD.
  routes[8] = reroute(routes[8], ['-a3_astro goal', '-a3_astro @0 @3 goal']);
  mkdirSync(dir,{recursive:true});
  const file = name => join(dir,name);
  const read = cdp.evalJs;
  const state = () => read(`(${snapshot})()`);
  const summary = () => read('window.gameInstance.getRunSummary()');
  const capture = async name => {
    const {data} = await cdp.send('Page.captureScreenshot');
    writeFileSync(file(name+'.png'), Buffer.from(data,'base64'));
  };
  async function until(label,fn) {
    const start = Date.now();
    while (Date.now()-start<24000) {
      const result = await fn(Date.now()-start);
      if (result) return result;
      await wait(45);
    }
    throw Error('Timed out at '+label+' '+JSON.stringify(await state()));
  }
  const mouse = (type,x,y,buttons) => cdp.send('Input.dispatchMouseEvent',{
    type, x, y, buttons, button:'left', clickCount:1
  });
  const finger = (type,x,y) => cdp.send('Input.dispatchTouchEvent',{
    type, touchPoints:type==='touchEnd' ? [] : [{x,y,id:1}]
  });
  async function gesture({x,y,dx=0,dy=0,grip}) {
    assert.ok(x>=0 && x<width && y>=0 && y<height,'Off-screen contact '+[x,y]);
    assert.ok(x+dx>=0 && x+dx<width && y+dy>=0 && y+dy<height,'Off-screen release '+[x+dx,y+dy]);
    if (touch) await finger('touchStart',x,y);
    else {
      await mouse('mouseMoved',x,y,0);
      await mouse('mousePressed',x,y,1);
    }
    if (grip) {
      const hit = await until('contact '+grip,()=>read(`(()=>{
        const g=window.gameInstance.input.gesture;
        return g && {picked:g.mechanism?.id};
      })()`));
      const { picked } = hit;
      assert.equal(picked,grip,'Pickup at '+[x,y]+' expected '+grip+' got '+picked);
    }
    if (dx || dy) for (let n=1;n<=12;n++) {
      if (touch) await finger('touchMove',x+dx*n/12,y+dy*n/12);
      else await mouse('mouseMoved',x+dx*n/12,y+dy*n/12,1);
      await wait(16);
    }
    if (touch) await finger('touchEnd');
    else await mouse('mouseReleased',x+dx,y+dy,0);
  }
  async function button(selector) {
    const p = await until(selector,()=>read(`(()=>{
      const e=document.querySelector(${JSON.stringify(selector)});
      if(!e || e.disabled) return null;
      const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
      return e.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
    })()`));
    await gesture(p);
  }
  const title = () => until('title',async()=> (await state())?.title);
  async function checkSummary() {
    const bounds = () => read(`(()=>{
      const box=document.querySelector('#finale-modal.active .finale-content');
      if (!box) return null;
      const rows = [...box.querySelectorAll('.finale-row')];
      const visible = e => {
        const r=e.getBoundingClientRect();
        return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      };
      return {count:rows.length, last:visible(rows.at(-1)), overflow:box.scrollWidth-box.clientWidth,
        home:visible(box.querySelector('#btn-finale-home')), top:box.scrollTop,
        height:box.clientHeight, total:box.scrollHeight};
    })()`);
    let panel = await bounds();
    assert.equal(panel.count,routes.length);
    assert.ok(panel.overflow<=1,'Horizontal overflow '+JSON.stringify(panel));
    if (!touch) return;
    for (let i=0; i<5 && (!panel.last || !panel.home); i++) {
      await gesture({x:width/2,y:height*.75,dy:-height*.5});
      await wait(450);
      panel=await bounds();
    }
    assert.ok(panel.last && panel.home,'Cannot read final chapter or reach Home '+JSON.stringify(panel));
    await capture('11-rows-'+width);
    console.log('journey summary',width,height,JSON.stringify(panel));
  }
  const pad = n=>String(n).padStart(2,'0');
  let checkpoint = 'title';
  const delayed = new Set();
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch});
    if (touch) await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await cdp.send('Page.navigate',{url});
    await title();
    const viewport = await read("({width:innerWidth,height:innerHeight,coarse:matchMedia('(pointer:coarse)').matches})");
    console.log('journey device',viewport);
    assert.equal(viewport.width,width);
    assert.equal(viewport.height,height);
    if (touch) assert.ok(viewport.coarse);
    const fresh = await summary();
    assert.equal(fresh.clearedCount,0);
    assert.equal(fresh.maxUnlockedLevelId,1);
    await wait(850);
    await capture('00-title');
    await button('#btn-start-journey');
    for (let id=1;id<=routes.length;id++) {
      const prefix = pad(id)+'-';
      checkpoint = prefix+'curtain';
      await until(checkpoint,async()=>{
        const s = await state();
        return s.id===id && s.curtain && s.busy;
      });
      await wait(700);
      await capture(checkpoint);
      await button('#chapter-curtain.visible');
      await wait(650);
      const start = await state();
      assert.ok(!start.title && !start.curtain && !start.won);
      await capture(prefix+'start');
      let step=0,act=start.act;
      for (const action of routes[id-1].split(' ')) {
        checkpoint = prefix+pad(++step)+'-'+action.replace(/:/g,'-');
        const target = ()=>read(`(${plan})(${JSON.stringify(action)})`);
        let point = await until(checkpoint,target);
        if (process.env.MV_LATE_PATROL && point.patrol) {
          const [tile,occupied] = point.patrol;
          const trail = [];
          for (const phase of ['ready','later']) {
            if (phase==='later') await wait(3500);
            const key = checkpoint+'-'+phase;
            const row = await until(key,async()=>{
              const s = await read(`(${observePatrol})(${JSON.stringify(point.grip)},${JSON.stringify(tile)})`);
              return s && s.occupied===occupied && s;
            });
            trail.push(row);
            appendFileSync(file('patrol.jsonl'),JSON.stringify({key,tile,...row})+'\n');
            await capture(key);
          }
          for (const row of trail) {
            assert.deepEqual(row.birds,trail[0].birds);
            assert.equal(row.stop,trail[0].stop);
            assert.equal(row.player,trail[0].player);
          }
          delayed.add(tile);
          point = await until(checkpoint,target);
        }
        await gesture(point);
        const end = await until(checkpoint,async elapsed=>{
          const s = await state();
          if (action==='goal') return s.won && s;
          if (s.busy || (s.tweens && !(id===6 && elapsed>1200))) return null;
          return s;
        });
        if (point.grip) {
          end.stop=await read(`(()=>{
            const m=window.gameInstance.builder.mechanisms.find(m=>m.id===${JSON.stringify(point.grip)});
            return m.stepIndex ?? m.index;
          })()`);
        }
        appendFileSync(file('path.jsonl'),JSON.stringify({checkpoint,point,end})+'\n');
        assert.equal(end.id,id);
        assert.equal(end.act,act+Number(/^act[12]?_portal$/.test(action)),checkpoint);
        if (point.landing) assert.equal(end.tile,point.landing,checkpoint);
        if (point.grip) assert.equal(end.stop,point.stop,checkpoint);
        if (action.startsWith('@')) assert.equal(end.view,Number(action.slice(1)));
        if (end.act!==act || action.startsWith('@') || action==='goal' ||
            /seal|clutch|shrine|a3_wu1|tide_toggle|north_pier|prism_btn|reed_key/.test(action) ||
            ['sluice','float_barge','a3_cube','west_reed','sun_wheel','a3_west_wing','a3_east_wing'].includes(point.grip)) {
          if (action==='goal') await wait(1160);
          await capture(checkpoint);
        }
        act=end.act;
      }
      const modal = id===routes.length ? '#finale-modal' : '#victory-modal';
      if (id===6 && process.env.MV_LATE_PATROL) assert.equal(delayed.size,5);
      await until(modal,()=>read(`!!document.querySelector('${modal}.active')`));
      await wait(500);
      await capture(prefix+'clear');
      const result = await summary();
      assert.equal(result.clearedCount,id);
      assert.equal(result.maxUnlockedLevelId,Math.min(id+1,routes.length));
      assert.ok(result.levels[id-1].cleared);
      const audio = await state();
      assert.ok(audio.audio==='running' && audio.clock>start.clock);
      console.log('journey',id,'cleared',step,'inputs, audio',audio.clock);
      if (id<routes.length) await button('#btn-next-level');
    }
    const done = await summary();
    assert.equal(done.journeyCompleted,true);
    writeFileSync(file('complete.json'),JSON.stringify(done,null,2));
    await cdp.send('Page.reload');
    await title();
    assert.deepEqual(await summary(),done,'Save did not survive reload');
    await wait(750);
    await button('#btn-title-summary');
    await until('readback',()=>read("!!document.querySelector('#finale-modal.active')"));
    await wait(550);
    await capture('11-readback');
    checkpoint='readback';
    await checkSummary();
    if (touch) {
      for (const size of [[390,844],[844,390],[568,320]]) {
        if (size[0]===width && size[1]===height) continue;
        [width,height]=size;
        await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
        await wait(500);
        await checkSummary();
      }
      await button('#btn-finale-home');
      await until('return to title',()=>read("!!document.querySelector('#title-screen.active') && !document.querySelector('#finale-modal.active')"));
      await title();
      assert.deepEqual(await summary(),done,'Returning home changed the save');
      await wait(600);
      await capture('12-home');
    }
    console.log('journey saved',done.totalSteps,done.totalInteractions,done.totalTimeMs);
  } catch (err) {
    console.error(checkpoint,await state());
    await capture('failed-'+checkpoint);
    throw err;
  }
}
