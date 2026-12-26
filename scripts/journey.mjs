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
  return {x,y,dx:dx*travel,dy:dy*travel,grip:name,stop};
}

function snapshot() {
  const g = window.gameInstance;
  if (!g?.ida || !g.builder) return null;
  const audio = g.levelFlow.sound.ctx;
  return {
    id:g.currentLevel.id, act:g.activeAct, tile:g.ida.currentTileId,
    view:g.cameraRig.viewIndex, curtain:g.curtainActive, title:g.isOnTitleScreen,
    busy:g.inputLocked || g.ida.isMoving || g.cameraRig.isOrbiting ||
      g.builder.mechanisms.some(m=>m.inTransit || m.isBusy) || !!g.input._queuedRiderDrag,
    tweens:TWEEN.getAll().length, won:g.levelFlow.victoryFired,
    audio:audio?.state, clock:audio?.currentTime, hatY:g.ida.hatRig.position.y, withdrawn:!!g.levelRuntime.withdrawn
  };
}

export async function playJourney(cdp,url,dir,previewFinal=false) {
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
        return g && {picked:(g.mechanism||g.blockedMechanism)?.id};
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
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch});
    if (touch) await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await cdp.send('Page.navigate',{url});
    if(previewFinal)await until('preview menu',()=>read("!!document.querySelector('#level-modal.active .level-card')"));
    else await title();
    const viewport = await read("({width:innerWidth,height:innerHeight,coarse:matchMedia('(pointer:coarse)').matches})");
    console.log('journey device',viewport);
    assert.equal(viewport.width,width);
    assert.equal(viewport.height,height);
    if (touch) assert.ok(viewport.coarse);
    const fresh = await summary();
    assert.equal(fresh.clearedCount,0);
    assert.equal(fresh.maxUnlockedLevelId,previewFinal?10:1);
    await wait(850);
    await capture('00-title');
    await button(previewFinal?'#level-grid .level-card:nth-child(10)':'#btn-start-journey');
    for (let id=previewFinal?10:1;id<=routes.length;id++) {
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
        if(id===6){
          const tokens=routes[5].split(' '), next=tokens[step];
          let dest={'#side_span':'span_tip','-outer':'outer_deck','#outer':'seal'}[action];
          if(action.endsWith('choir'))dest='choir_deck';
          if(tokens[step-2]==='act2_portal')dest='bow';
          if(next==='bow')dest='anchor';
          const aim={sun_hub:['sun',1],east_deck:['sun',0],moon_hub:['moon',0],spire_deck:['moon',1]}[action];
          if(aim)await until(checkpoint,()=>read(`window.gameInstance.builder.mechanisms.some(m=>m.id==='${aim[0]}'&&m.stepIndex%2===${aim[1]}&&!m.inTransit)`));
          if(dest)await until(checkpoint,()=>read(`window.gameInstance.levelRuntime.footing()===${JSON.stringify(dest)}`));
        }
        const target = ()=>read(`(${plan})(${JSON.stringify(action)})`);
        let point = await until(checkpoint,target);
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
        if(id===10&&action==='east_reed0'){
          assert.ok(end.withdrawn&&!end.won,'Final step must remain a separate click');
          if(previewFinal){
            await cdp.send('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:1,mobile:false});
            await wait(550);
            await capture('10-withdrawn-resize');
            assert.ok((await state()).withdrawn&&!(await state()).won);
            await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
            await wait(550);
          }
          await capture('10-last-step');
        }
        if(action==='goal'){
          assert.equal(end.hatY,.10);
          await wait(500);
          assert.equal((await state()).hatY,.10);
        }
        if (action.startsWith('@')) assert.equal(end.view,Number(action.slice(1)));
        if (end.act!==act || action.startsWith('@') || action==='goal' ||
            /seal|clutch|shrine|a3_wu1|tide_toggle|north_pier|prism_btn|reed_key/.test(action) ||
            ['sluice','float_barge','a3_cube','west_reed','sun_wheel','a3_west_wing','a3_east_wing'].includes(point.grip)) {
          if (action==='goal') await wait(1160);
          await capture(checkpoint);
        }
        act=end.act;
      }
      const modal = id===routes.length&&!previewFinal ? '#finale-modal' : '#victory-modal';
      await until(modal,()=>read(`!!document.querySelector('${modal}.active')`));
      await wait(500);
      await capture(prefix+'clear');
      assert.equal((await state()).hatY,.10);
      const result = await summary();
      assert.equal(result.clearedCount,previewFinal?1:id);
      assert.equal(result.maxUnlockedLevelId,Math.min(id+1,routes.length));
      assert.ok(result.levels[id-1].cleared);
      const audio = await state();
      assert.ok(audio.audio==='running' && audio.clock>start.clock);
      console.log('journey',id,'cleared',step,'inputs, audio',audio.clock);
      if(previewFinal){
        assert.equal(result.journeyCompleted,false);
        writeFileSync(file('complete.json'),JSON.stringify(result,null,2));
        return;
      }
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

// Dedicated, real-clock mouse acceptance for the shared rookery floor.
export async function playRookery(cdp,url,dir) {
  mkdirSync(dir,{recursive:true});
  const read=cdp.evalJs;
  const file=name=>join(dir,name);
  const capture=async name=>{
    const {data}=await cdp.send('Page.captureScreenshot');
    writeFileSync(file(name+'.png'),Buffer.from(data,'base64'));
  };
  async function until(label,fn,ms=60000) {
    const end=Date.now()+ms;
    while(Date.now()<end){
      const result=await fn();
      if(result)return result;
      await wait(40);
    }
    throw Error(label+' '+JSON.stringify(await state()));
  }
  const state=()=>read(`(()=>{
    const g=window.gameInstance;
    if(g?.currentLevel?.id!==6)return null;
    const graph=g.builder.graph;
    const [released,...birds]=g.levelRuntime.puzzleState();
    return {released,birds,footing:g.levelRuntime.footing(),tile:g.ida.currentTileId,won:g.levelFlow.victoryFired,
      busy:g.inputLocked||g.ida.isMoving||g.builder.mechanisms.some(m=>m.inTransit),
      birdStops:birds.map(([id])=>graph.nodes.get(id).neighbors.size),
      y:g.ida.group.position.y,hat:g.ida.hatRig.position.y};
  })()`);
  const mouse=(type,x,y,buttons)=>cdp.send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons,clickCount:1});
  async function gesture({x,y,dx=0,dy=0}) {
    await mouse('mouseMoved',x,y,0);
    await mouse('mousePressed',x,y,1);
    if(dx||dy)for(let i=1;i<=12;i++){
      await mouse('mouseMoved',x+dx*i/12,y+dy*i/12,1);
      await wait(15);
    }
    await mouse('mouseReleased',x+dx,y+dy,0);
  }
  const button=async selector=>{
    const point=await until(selector,()=>read(`(()=>{
      const e=document.querySelector(${JSON.stringify(selector)});
      if(!e)return null;
      const r=e.getBoundingClientRect();
      return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:null;
    })()`));
    await gesture(point);
  };
  const drag=async(action,when=()=>true)=>{
    const point=await until(action,async()=>{
      const s=await state();
      if(!s||s.busy||!when(s))return null;
      return read(`(${plan})(${JSON.stringify(action)})`);
    });
    await gesture(point);
    await until(action+' settled',async()=>{
      const s=await state();
      const stop=await read(`(()=>{const m=window.gameInstance.builder.mechanisms.find(m=>m.id===${JSON.stringify(point.grip)});return m.stepIndex??m.index;})()`);
      return !s.busy&&stop===point.stop;
    });
    await capture(action.replace(/[^a-z0-9_-]/gi,'_')+'-'+Date.now());
  };
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await cdp.send('Page.navigate',{url});
  await button('#level-grid .level-card:nth-child(6)');
  await until('level six',async()=>!!await state());
  if(await read('window.gameInstance.curtainActive'))await button('#chapter-curtain.visible');
  await until('ready',async()=>!(await state()).busy);
  await capture('start');
  const initial=await state();
  await gesture(await read(`(${plan})('approach')`));
  await until('fright response',async()=>(await state()).y>.04,1500);
  await capture('frightened');
  await wait(550);
  const outside=new Set();
  const observe=async(ms)=>{
    const cells=new Set(),end=Date.now()+ms;
    while(Date.now()<end){
      const s=await state();
      const id=s.birds[0][0];
      cells.add(id);
      outside.add(id);
      await wait(90);
    }
    return cells;
  };
  const on=tile=>s=>s.footing===tile;
  await drag('-elbow');
  await drag('#side_span',on('approach'));
  await wait(1200);
  assert.equal((await state()).released,false);
  await capture('too-early');
  await drag('-side_span');
  await drag('#side_span',on('span_tip'));
  await drag('-elbow');
  assert.deepEqual(await observe(5900),new Set(['side_span_deck','span_tip','outer_deck']));
  await capture('catch');
  await drag('-outer',on('outer_deck'));
  assert.deepEqual(await observe(4900),new Set(['outer_deck','seal']));
  assert.equal((await state()).released,false);
  await capture('before-cut');
  await drag('#outer',on('outer_deck'));
  assert.equal((await state()).released,false);
  await drag('-outer',on('outer_deck'));
  await drag('#outer',on('seal'));
  await wait(1600);
  assert.equal((await state()).birdStops[0],0);
  assert.equal((await state()).released,true);
  await capture('trapped');
  await drag('-outer');
  assert.deepEqual(await observe(3800),new Set(['outer_deck','seal']));
  await capture('released');
  await drag('#outer',on('seal'));
  await wait(1100);
  const walkTo=async id=>{
    await gesture(await read(`(${plan})(${JSON.stringify(id)})`));
    await until(id,async()=>{const s=await state();return s.tile===id&&!s.busy;});
  };
  await walkTo('belfry_deck');
  await drag('#belfry');
  await drag('#sky_turn');
  await walkTo('sky_c');
  await drag('-belfry');
  await drag('-sky_turn');
  await gesture(await read(`(${plan})('act_portal')`));
  await until('second court',async()=>{const s=await state();return s.tile==='a2_entry'&&!s.busy;});
  await capture('bells');
  const axes=()=>read("window.gameInstance.builder.mechanisms.filter(m=>['sun','moon'].includes(m.id)).map(m=>m.stepIndex)");
  const facing=(i,parity)=>until('bridge '+i,async()=>{
    const angles=await axes();
    return angles[i]%2===parity&&!(await state()).busy;
  });
  const checkDrag=async name=>{
    const p=await read(`window.gameInstance.worldToScreen(window.gameInstance.builder.graph.pos('${name}_hub'))`);
    const before=await axes();
    await gesture({...p,dx:115});
    await wait(400);
    const i=name==='sun'?0:1;
    assert.equal((await axes())[i],before[i]);
  };
  await drag('-choir',on('choir_deck'));
  await checkDrag('moon');
  await facing(0,1);
  await drag('#choir',on('sun_pad'));
  await wait(2300);
  assert.equal((await axes())[0]%2,1);
  await checkDrag('sun');
  await capture('gold-held');
  await walkTo('sun_hub');
  await drag('-choir');
  await until('sun released',async()=> (await state()).footing!=='sun_pad');
  assert.equal((await axes())[0]%2,1);
  await facing(0,0);
  await walkTo('east_deck');
  await drag('#east');
  await drag('-fork');
  await walkTo('wing_key');
  await capture('key');
  await walkTo('fork_hub');
  await drag('-east');
  await drag('#fork');
  await drag('#choir',on('choir_deck'));
  await walkTo('moon_lip');
  await facing(1,1);
  await facing(1,0);
  await drag('-choir',on('moon_pad'));
  await walkTo('moon_hub');
  await capture('jade-turn');
  await drag('#choir');
  await facing(1,1);
  await walkTo('spire_deck');
  await drag('#spire');
  await gesture(await read(`(${plan})('act2_portal')`));
  await until('harbor',async()=>{const s=await state();return s.tile==='a3_entry'&&!s.busy;});
  await capture('port');
  await drag('-keel',on('bow'));
  await drag('#keel',on('anchor'));
  await walkTo('bow');
  await drag('#keel');
  await walkTo('crane_deck');
  await drag('#crane');
  await drag('-horn');
  await walkTo('cliff_key');
  await walkTo('horn_hub');
  await drag('#horn');
  await drag('#horn');
  await drag('-keel');
  await drag('#vane');
  await walkTo('vane_hub');
  await drag('-vane');
  await gesture(await read(`(()=>{const g=window.gameInstance;return g.worldToScreen(g.builder.graph.pos('goal'));})()`));
  await until('clear',async()=>(await state()).won);
  await wait(800);
  assert.equal((await state()).hat,.10);
  await capture('clear');
  writeFileSync(file('result.json'),JSON.stringify({initial:initial.birds,publicRoads:[...outside],startedAndReleased:true,fright:true,completed:true},null,2));
  console.log('rookery real mouse acceptance',JSON.stringify([...outside]));
}
