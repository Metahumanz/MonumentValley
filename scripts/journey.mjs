// A known-route acceptance run through the real menus, with a fresh
// browser profile. Read projections and progress, send only browser input.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, appendFileSync, writeFileSync } from 'node:fs';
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
  if (!/^[#-]/.test(action)) return g.worldToScreen(graph.pos(action));
  const [name,station] = action.slice(1).split(':');
  const m = g.builder.mechanisms.find(m=>m.id===name);
  if (!g.input.canOperateMechanism(m)) return null;
  // Wait for the patrol to reach the crossing, including a second
  // circuit if we arrived late. The birds keep running on real time.
  if (g.currentLevel.id===6) {
    const occupied = tile => graph.blocked.has(tile);
    if (action==='-east_shuttle' && !occupied('hold_plate')) return null;
    if (action==='-rook_pillar' && occupied('pil_low_n')) return null;
    if (action==='-a2_lift_a' && occupied('a2_lb_tile')) return null;
    if (name==='a2_diverter' && m.stepIndex!==1 &&
        !occupied(m.stepIndex===2 ? 'dv_c' : 'a2_south_hold')) return null;
  }
  const from = (m.handle || m.tiles[0].object).getWorldPosition(new THREE.Vector3());
  const {x,y} = g.worldToScreen(from);
  const sign = action.startsWith('-') ? -1 : 1;
  let dx, dy;
  if (m.dragMode==='rotate') {
    dx = sign * (rig.getCamDir()[m.axis]<0 ? -1 : 1) * 68*m.snapAngle*.9;
    dy = 0;
  } else {
    const stops = m.stations || m.positions;
    const end = station!==undefined ? Number(station) : stops.length===2 ? 1-m.index : m.index+sign;
    const delta = m.stations ? stops[end].clone().sub(stops[m.index])
      : m.worldAxis.multiplyScalar(stops[end]-stops[m.index]);
    const to = g.worldToScreen(from.add(delta));
    dx = to.x-x;
    dy = to.y-y;
  }
  const scale = 1+14/Math.hypot(dx,dy);
  return {x,y,dx:dx*scale,dy:dy*scale,grip:name};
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
  const routes = readFileSync(new URL('./routes.txt',import.meta.url),'utf8').trim().split(/\r?\n/);
  // This view exposes the overlap between the raised island and the HUD.
  routes[8] = routes[8].replace('-a3_astro goal','-a3_astro @0 @3 goal');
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
  async function gesture({x,y,dx=0,dy=0,grip}) {
    await mouse('mouseMoved',x,y,0);
    await mouse('mousePressed',x,y,1);
    if (grip) {
      const picked = await read('window.gameInstance.input.gesture?.mechanism?.id');
      assert.equal(picked,grip,'Pickup at '+[x,y]+' expected '+grip+' got '+picked);
    }
    if (dx || dy) for (let n=1;n<=12;n++) {
      await mouse('mouseMoved',x+dx*n/12,y+dy*n/12,1);
      await wait(16);
    }
    await mouse('mouseReleased',x+dx,y+dy,0);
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
  const pad = n=>String(n).padStart(2,'0');
  let checkpoint = 'title';
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:938,height:702,deviceScaleFactor:1,mobile:false});
    await cdp.send('Page.navigate',{url});
    await title();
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
        const point = await until(checkpoint,()=>read(`(${plan})(${JSON.stringify(action)})`));
        await gesture(point);
        const end = await until(checkpoint,async elapsed=>{
          const s = await state();
          if (action==='goal') return s.won && s;
          if (s.busy || (s.tweens && !(id===6 && elapsed>1200))) return null;
          return s;
        });
        appendFileSync(file('path.jsonl'),JSON.stringify({checkpoint,point,end})+'\n');
        assert.equal(end.id,id);
        if (action.startsWith('@')) assert.equal(end.view,Number(action.slice(1)));
        if (end.act!==act || action.startsWith('@') || action==='goal' ||
            /seal|clutch|shrine|a3_wu1|tide_toggle|north_pier/.test(action)) {
          if (action==='goal') await wait(1160);
          await capture(checkpoint);
        }
        act=end.act;
      }
      const modal = id===routes.length ? '#finale-modal' : '#victory-modal';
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
    console.log('journey saved',done.totalSteps,done.totalInteractions,done.totalTimeMs);
  } catch (err) {
    console.error(checkpoint,await state());
    await capture('failed-'+checkpoint);
    throw err;
  }
}
