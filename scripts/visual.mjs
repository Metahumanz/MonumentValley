import { mkdirSync, writeFileSync } from 'node:fs';
import { readRoutes, browserRoutes } from './routes.mjs';
import { join } from 'node:path';

// Run inside the smoke browser's disposable profile, with the normal RAF paused.
export async function captureViews(cdp, dir) {
  mkdirSync(dir, { recursive: true });
  await cdp.evalJs('window.gameInstance.loop.stop(); true');
  if (process.env.MV_TIDE) return captureTide(cdp, dir);
  if (process.env.MV_FEEDBACK) return captureFeedback(cdp, dir);
  if (process.env.MV_FACING) return captureFacing(cdp, dir);
  if (process.env.MV_ACTORS) return captureActors(cdp, dir);
  if (process.env.MV_WALK) return captureStride(cdp, dir);
  const pointer = !!process.env.MV_POINTER;
  const movie = !!process.env.MV_MOVIE;
  if (movie) {
    await cdp.send('Runtime.addBinding',{name:'saveMovieFrame'});
    cdp.on('Runtime.bindingCalled', ({name,payload}) => {
      if (name !== 'saveMovieFrame') return;
      const [chapter,index,jpeg] = JSON.parse(payload);
      writeFileSync(join(dir,chapter+'-'+String(index).padStart(5,'0')+'.jpg'),Buffer.from(jpeg,'base64'));
    });
  }
  if (pointer && process.env.MV_VIEWPORT) {
    const [width,height] = process.env.MV_VIEWPORT.split('x').map(Number);
    await cdp.send('Emulation.setDeviceMetricsOverride', { width,height,deviceScaleFactor:1,mobile:true });
    if (!process.env.MV_MOUSE) await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
    await cdp.evalJs('window.gameInstance._handleResize(' + width + ',' + height + '); true');
  } else if (!pointer) {
    await cdp.evalJs('window.gameInstance._handleResize(960,540); true');
  }
  if (process.env.MV_HUD) {
    await cdp.evalJs('new Promise(resolve=>setTimeout(resolve,520))');
    const layout = await cdp.evalJs(`({
      size:[innerWidth,innerHeight], coarse:matchMedia('(pointer:coarse)').matches,
      buttons:[...document.querySelectorAll('.game-header button,#btn-hint-toggle')]
        .map(e => [e.id,e.getBoundingClientRect().toJSON()])
    })`);
    writeFileSync(join(dir,'layout.json'),JSON.stringify(layout,null,2));
  }
  const routes = process.env.MV_MOTION && browserRoutes(pointer && process.env.MV_DETOURS, process.env.MV_REVERSE);
  // Keep notch-by-notch coverage in replay. Demonstrate the continuous
  // stroke on straight rails and the rider's half-turn in the review film.
  if (movie && pointer && routes && !process.env.MV_DETOURS && !process.env.MV_REVERSE) {
    routes[1]=routes[1].replace('#dual_slider #dual_slider','#dual_slider:2');
    routes[6]=routes[6].replace('inner_c #totem2_ferry:1 #totem2_ferry:2','inner_c #totem2_ferry:2')
      .replace('#totem3_ferry:0 #totem3_ferry:2','#totem3_ferry:2')
      .replace('inner_c #totem2_ferry:1 #totem2_ferry:3','inner_c #totem2_ferry:3');
    routes[7]=routes[7].replace('#float_barge #float_barge','#float_barge:2')
      .replace('-float_barge -float_barge','-float_barge:0');
    routes[9]=routes[9].replace('#wind_arm #wind_arm','#wind_arm:half');
  }
  for (let id = 1; id <= 10; id++) {
    if (process.env.MV_CHAPTERS && !process.env.MV_CHAPTERS.split(',').includes(String(id))) continue;
    if (process.env.MV_MOTION) {
      const probe = !!process.env.MV_EXPLORE;
      const frames = await cdp.evalJs(`(${motionFrames})(${id},${JSON.stringify(routes[id - 1])},${pointer},${probe},${movie},false,${!!process.env.MV_MOUSE},${!!process.env.MV_STROKES})`);
      if (movie) {
        writeFileSync(join(dir,id+'.json'),JSON.stringify(await cdp.evalJs('window.movieLog')));
        const pcm = await cdp.evalJs(`(${renderCues})(${id})`);
        writeFileSync(join(dir,id+'.pcm'),Buffer.from(pcm,'base64'));
      }
      if (probe) {
        const report = await cdp.evalJs('window.floorReport');
        writeFileSync(join(dir, id+'.json'), JSON.stringify(report));
      }
      for (const { name, png } of frames) {
        writeFileSync(join(dir, `${String(id).padStart(2,'0')}-${name}.png`), Buffer.from(png,'base64'));
      }
      console.log('motion', id, frames.map(f => f.name).join(', '));
      continue;
    }
    const { acts, views } = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.loadLevel(${id}, {showCurtain:false});
      // The RAF loop is stopped, but the first act's wall-clock arrival
      // cue would still fire between captures and freeze in the next act.
      g.levelFlow._fx.clearTimers();
      TWEEN.update(TWEEN.now()+2000);
      return {acts:g.builder.acts.size ? [...g.builder.acts.keys()] : [0], views:g.levelFlow.isRotatable()?4:1};
    })()`);
    for (const act of acts) {
      for (let view = 0; view < views; view++) {
        const png = await cdp.evalJs(`(() => {
          const g = window.gameInstance;
          if (${view} === 0 && ${act}) {
            g.setActImmediate(${act});
            const graph = g.builder.graph;
            const entry = g.levelRuntime.actEntries?.[${act}];
            const key = entry?.entryNodeId ?? (${act} === 1 ? g.levelRuntime.startNodeId :
              ['a${act}_entry','a${act}_start'].find(k=>graph.has(k)));
            if (!graph.has(key)) throw Error('Unknown entry for chapter ${id}, act ${act}');
            if (entry && ${act} !== 1) {
              g.shiftAtmosphere(entry);
              TWEEN.update(TWEEN.now()+2000);
            }
            g.ida.currentTileId = key;
            g.ida.setPosition(...graph.pos(key).toArray());
            g.reframe(g.levelRuntime.frame || {},0);
          }
          if(g.cameraRig.viewIndex !== ${view}) {
            g.orbitScene(1);
            TWEEN.update(TWEEN.now()+2000);
          }
          if(g.cameraRig.viewIndex !== ${view}) throw Error('Orbit failed');
          g._onFrame(1,0);
          return g.renderer.domElement.toDataURL().split(',')[1];
        })()`);
        const data = process.env.MV_HUD ? (await cdp.send('Page.captureScreenshot')).data : png;
        writeFileSync(join(dir, `${String(id).padStart(2,'0')}-${act}-${view}.png`), Buffer.from(data,'base64'));
      }
    }
    console.log('captured', id, acts.length * views);
  }
}

// Magnified real movement frames for checking contacts, turns and stair clearance.
async function captureStride(cdp, dir) {
  mkdirSync(join(dir, 'walk'), { recursive: true });
  await cdp.evalJs(`(() => {
    const g = window.gameInstance;
    g.loadLevel(1,{showCurtain:false});
    TWEEN.update(TWEEN.now()+2000);
    g.levelFlow._fx.clearTimers();
    g.tapTile('west_app');
    g.renderer.setPixelRatio(1);
    g.renderer.setSize(600, 360, false);
  })()`);
  const back = !!process.env.MV_WALK_BACK;
  for (let i = 0; i < (back ? 80 : 40); i++) {
    if (i === 40) await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      if (g.ida.currentTileId !== 'west_app') throw Error('Missed stair landing');
      g.tapTile('start');
    })()`);
    const data = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const tween = g.ida._activeTweens[0];
      const start = tween._startTime, duration = tween._duration;
      tween.update(start + duration * ${i % 10} / 10);
      g.cameraRig.cameraTarget.copy(g.ida.group.position);
      g.cameraRig.cameraTarget.y += 0.44;
      g.cameraRig._syncCameraPose();
      g.camera.zoom = 7;
      g.camera.updateProjectionMatrix();
      g._onFrame(1,0);
      const src = g.renderer.domElement;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 300;
      canvas.getContext('2d').drawImage(src,150,30,300,300,0,0,300,300);
      if (${i % 10} === 9) tween.update(start + duration + 1);
      return canvas.toDataURL().split(',')[1];
    })()`);
    writeFileSync(join(dir,'walk',String(i).padStart(2,'0')+'.png'), Buffer.from(data,'base64'));
  }
  if (back && !(await cdp.evalJs("window.gameInstance.ida.currentTileId === 'start'"))) {
    throw Error('Missed stair return');
  }
}

// Serialize this function into the disposable browser so the same route runs
// against the live renderer. Stop at each mechanism's first moving pose.
// Synthesize the same game cues against the recorded frame clock.
// Real time on a software renderer is unrelated to the simulated game time.
async function renderCues(chapter) {
  const audio = new window.gameInstance.levelFlow.sound.constructor();
  const ctx = new OfflineAudioContext(1,window.movieLog.length*960,24000);
  let seconds = 0;
  audio.ctx = new Proxy(ctx, {
    get(target,key) {
      if (key==='currentTime') return seconds;
      const value = target[key];
      return typeof value==='function' ? value.bind(target) : value;
    }
  });
  audio.init = () => {};
  audio.setupAudioGraph();
  await audio.prepareSamples(ctx, chapter);
  audio.startAmbient(146.83, 'lydian', chapter);
  if (!audio.scoreSource || !audio.samples.has('passage-' + chapter) || audio.samples.size < 5) throw Error('Missing audio assets for chapter '+chapter);
  const end = ctx.length / ctx.sampleRate;
  audio.masterGain.gain.setValueAtTime(.88, end - .55);
  audio.masterGain.gain.linearRampToValueAtTime(0, end);
  for (const [t,method,args,root,scale] of window.movieCues) {
    seconds=t;
    audio.rootHz=root;
    audio.scale=scale;
    audio[method](...args);
  }
  const buffer = await ctx.startRendering();
  const data = new Uint8Array(buffer.getChannelData(0).buffer);
  let binary = '';
  for (let i=0;i<data.length;i+=16384) binary+=String.fromCharCode(...data.subarray(i,i+16384));
  return btoa(binary);
}

export async function motionFrames(id, route, pointer, probe, movie, live=false, mouse=false, strokes=false) {
  const g = window.gameInstance;
  if (!live) {
    const { virtualClock } = await import('/scripts/motion.mjs');
    window.motionTick ||= virtualClock();
  }
  g.loadLevel(id, {showCurtain: false});
  if (!live) g.levelFlow._fx.clearTimers();
  const next = () => new Promise(requestAnimationFrame);
  if (live) await new Promise(resolve => setTimeout(resolve, 1200));
  const frames = [], seen = new Set(), age = new Map();
  const { mechanisms } = g.builder;
  let time = 0;
  // Send the same canvas events as a finger, including pickup and release.
  const canvas = g.renderer.domElement;
  const finger = (type, x, y) => canvas.dispatchEvent(new PointerEvent('pointer'+type, {
    pointerId:1, pointerType:mouse ? 'mouse' : 'touch', clientX:x, clientY:y, button:0,
    buttons:type==='up' ? 0 : 1, bubbles:true, cancelable:true
  }));
  const log = window.movieLog = [];
  const cues = window.movieCues = [];
  if (movie) {
    const sound = g.levelFlow.sound;
    for (const cue of Object.getOwnPropertyNames(Object.getPrototypeOf(sound))) {
      if (cue.startsWith('play')) sound[cue] = (...args) => {
        cues.push([log.length/25,cue,args,sound.rootHz,sound.scale]);
      };
    }
  }
  function record(action,dt=.04) {
    g._onFrame(time,dt);
    const actor = g.ida.group;
    const screen = g.worldToScreen(actor.position);
    const up = new THREE.Vector3(0,1,0).applyQuaternion(actor.quaternion);
    window.saveMovieFrame(JSON.stringify([id,log.length,canvas.toDataURL('image/jpeg',.91).split(',')[1]]));
    log.push([action,g.ida.currentTileId,screen.x,screen.y,up.y,g.cameraRig.camera.zoom,
      ...g.cameraRig.cameraTarget.toArray(),...actor.quaternion.toArray(),g.activeAct]);
  }
  const sampled = new Set(), tried = new Set();
  function settleProbe() {
    for (let i=0; TWEEN.getAll().length; i++) {
      if (i > 1000) throw Error('Probe did not settle');
      window.motionTick();
      g.syncRider();
      g.syncMechanismHandles(false);
    }
  }
  function roundTrip(path, key) {
    // Only explore reversible paths. Activation and portal walks are tested
    // separately because they change the reachable component or the act.
    const graph = g.builder.graph;
    const safe = node => !/seal|prism|clutch|portal|shrine|plate|hold|gate_stone|unlock|goal|roof_key|tide_toggle|bowl_[ab]/.test(node)
      && !graph.getPortalTarget(node);
    if (!path.every(safe)) return;
    const token = [g.activeAct,g.cameraRig.viewIndex,path.at(-1)].join('/');
    if (tried.has(token)) return;
    tried.add(token);
    const endpoints = [path.at(-1),path[0]];
    const points = endpoints.map(tile => g.worldToScreen(graph.pos(tile)));
    for (const [i,p] of points.entries()) {
      finger('down',p.x,p.y);
      const tap = g.input.gesture?.pendingTap?.userData.tileId;
      finger('cancel',p.x,p.y);
      if (tap !== endpoints[i]) return;
    }
    for (const [i,p] of points.entries()) {
      finger('down',p.x,p.y);
      finger('up',p.x,p.y);
      settleProbe();
      if (g.ida.currentTileId !== endpoints[i]) throw Error('Excursion '+key+' '+endpoints+' stopped on '+g.ida.currentTileId);
    }
    report.walks.push([key,...endpoints]);
  }
  const report = window.floorReport = { stops: [], walks: [], attempts: 0, blocked: 0, grips: [], alternateGrips: [], misses: [], contacts: [], edgeTaps: [] };
  // Canvas dispatch bypasses HTML hit testing. Compare the projected controls,
  // landmarks and walk targets against the actual CSS layout independently.
  const hud = report.hud = { checks:0, overlaps:[], nearest:{} };
  const bars = probe && [...document.querySelectorAll('.header-actions,#btn-tools,#btn-hint-toggle')]
    .filter(e => e.getClientRects().length)
    .map(e => ({name:e.id || e.className,rect:e.getBoundingClientRect()}));
  function checkHud(key, name, {x,y}, radius=0) {
    hud.checks++;
    for (const {name:bar,rect:r} of bars) {
      const d = Math.hypot(Math.max(0,r.left-x,x-r.right),Math.max(0,r.top-y,y-r.bottom)) - radius;
      const kind = name.split(':')[0];
      const row = [Math.round(d*10)/10,key,name,bar,Math.round(x),Math.round(y)];
      if (d <= 0) hud.overlaps.push(row);
      if (!hud.nearest[kind] || d < hud.nearest[kind][0]) hud.nearest[kind] = row;
    }
  }
  if (probe) g.renderer.setPixelRatio(1);
  function inspect(action) {
    const rig = g.cameraRig, graph = g.builder.graph;
    const origin = g.ida.currentTileId;
    const turns = g.levelFlow.isRotatable() ? 4 : 1;
    for (let k=0; k<turns; k++) {
      const key = [g.activeAct,rig.viewIndex,action,origin].join('/');
      report.stops.push(key);
      const info = {camDir: rig.getCamDir(), orbitAngle: rig.orbitAngle};
      for (const m of mechanisms) if (m.group.parent?.visible !== false) m.update?.(info);
      g.syncMechanismHandles(false);
      g.builder.group.updateMatrixWorld(true);
      rig.camera.updateMatrixWorld(true);
      const stamp = [g.activeAct,rig.viewIndex].join('-');
      if (!sampled.has(stamp)) {
        sampled.add(stamp);
        g._onFrame(time,0);
        frames.push({ name:'view-'+stamp, png:canvas.toDataURL().split(',')[1] });
      }
      const missedBefore = report.misses.length;
      const gripsBefore = report.grips.length;
      const {sx,sz} = rig.getViewSigns();
      const nodes = [...graph.nodes.values()].filter(n => graph.isNodeActive(n));
      const unit = canvas.clientHeight * rig.camera.zoom / (rig.camera.top - rig.camera.bottom);
      const screen = obj => g.worldToScreen(obj.getWorldPosition(new THREE.Vector3()));
      checkHud(key,'head',screen(g.ida.head),.16*unit);
      if (g.builder.goalArtifact && nodes.some(n=>n.id===g.levelRuntime.goalNodeId))
        checkHud(key,'gem',screen(g.builder.goalArtifact),.38*unit);
      let newEdge=false;
      for (const a of nodes) {
        const p = g.worldToScreen(a.position);
        const path = graph.findPath(origin,a.id);
        if (path?.length > 1) checkHud(key,'walk:'+a.id,p);
        finger('down',p.x,p.y);
        const hit = g.input.gesture?.pendingTap?.userData.tileId;
        const pick = g.input.gesture?.picker;
        // Release on disconnected surfaces too. Never commit a mispicked
        // destination, which may be a one-way switch or an act boundary.
        if (!path && hit === a.id && a.id !== origin) {
          finger('up',p.x,p.y);
          if (g.ida.isMoving || g.ida.currentTileId !== origin) throw Error('Unexpected walk '+key+' '+a.id);
          report.blocked++;
        } else finger('cancel',p.x,p.y);
        report.attempts++;
        if (path?.length > 1 && hit !== a.id && (!a.normal || a.normal.dot(info.camDir) > 0)) {
          report.misses.push([key,a.id,hit,pick?.kind,pick?.mechanism?.id]);
          if (id===9 && a.id==='a3_sw_2' && pick?.kind==='portal') {
            throw Error('Bridge tap fell through to portal '+key);
          }
        }
        if (path?.length > 1 && hit === a.id) roundTrip(path,key);
        if (a.normal?.y < .99) continue;
        for (const b of nodes) {
          if (a===b || b.normal?.y < .99 || graph.isLinked(a.id,b.id)) continue;
          const d = a.position.clone().sub(b.position);
          const x = Math.abs(d.x-d.y*sx), z = Math.abs(d.z-d.y*sz);
          if (Math.min(x,z)>.01 || Math.abs(x+z-1)>.01) continue;
          report.contacts.push([key,a.id,b.id,d.y]);
          const edge = [stamp,a.id,b.id,d.y.toFixed(2)].join(':');
          if (sampled.has(edge)) continue;
          sampled.add(edge);
          newEdge=true;
          // Probe inside the apparent neighbour along the shared screen edge.
          // A walkable foreground overlap is tested by the excursion pass.
          const dx=d.x-d.y*sx, dz=d.z-d.y*sz;
          for(const t of [-.26,0,.26]){
            const q=g.worldToScreen(b.position.clone().add(
              new THREE.Vector3(.30*dx-t*dz,0,.30*dz+t*dx)));
            finger('down',q.x,q.y);
            const actual=g.input.gesture?.pendingTap?.userData.tileId;
            const release=!!actual && !graph.findPath(origin,actual);
            finger(release?'up':'cancel',q.x,q.y);
            if (g.ida.isMoving || g.ida.currentTileId!==origin) throw Error('Unexpected edge walk '+edge);
            report.edgeTaps.push([key,a.id,b.id,t,actual,release]);
          }
        }
      }

      for (const m of mechanisms) {
        if ((m.act && m.act !== g.activeAct) || !g.input.canOperateMechanism(m) || m.locked) continue;
        const grip = m.handle || (m.stations && m.tiles[0]?.object);
        if (!grip || !grip.visible) continue;
        const p = g.worldToScreen(grip.getWorldPosition(new THREE.Vector3()));
        checkHud(key,'grip:'+m.id,p,.19*unit);
        finger('down',p.x,p.y);
        const target = g.input.gesture?.mechanism?.id;
        report.grips.push([key,m.id,target]);
        finger('cancel',p.x,p.y);
        if (target === m.id) continue;
        // Check the sides of the grip, any second handle, and draggable decks.
        for (const item of g.builder.pickers) {
          if (item.mechanism !== m || !g.input.picker.isPickerActive(item,g.activeAct)) continue;
          const c = g.worldToScreen(item.object.getWorldPosition(new THREE.Vector3()));
          let found = false;
          for (const [x,y] of [[0,0],[6,0],[-6,0],[0,6],[0,-6]]) {
            finger('down',c.x+x,c.y+y);
            found = g.input.gesture?.mechanism === m;
            finger('cancel',c.x+x,c.y+y);
            if (found) break;
          }
          if (!found) continue;
          report.alternateGrips.push([key,m.id,item.kind]);
          break;
        }
      }
      const lostGrip = report.grips.slice(gripsBefore).some(([,wanted,hit]) =>
        wanted !== hit && !report.alternateGrips.some(([at,m]) => at === key && m === wanted));
      if (newEdge || lostGrip || report.misses.length > missedBefore) {
        g._onFrame(time,0);
        frames.push({ name:'overlap-'+report.stops.length+'-'+stamp, png:canvas.toDataURL().split(',')[1] });
      }
      if (turns > 1) {
        g.orbitScene(1);
        settleProbe();
      }
    }
    g._onFrame(time,0);
  }
  function walk(tile) {
    if (!live) g._onFrame(time,0);
    const graph = g.builder.graph;
    const center = graph.pos(tile);
    const {x,y} = g.worldToScreen(center);
    const picker = g.input.picker;
    for (let radius=0; radius<=40; radius+=4) {
      for (let i=0; i<(radius?16:1); i++) {
        const a = Math.PI*i/8;
        const u = x+radius*Math.cos(a), v = y+radius*Math.sin(a);
        picker.updatePointer(u,v);
        const hit = picker.pick({builder:g.builder,activeAct:g.activeAct,idaTileId:g.ida.currentTileId,
          clientX:u,clientY:v,isTouch:!mouse});
        if ((hit?.tap || hit?.picker.ref)?.userData.tileId !== tile) continue;
        finger('down',u,v);
        finger('up',u,v);
        return;
      }
    }
    throw Error('No tappable point on '+tile+' from '+g.ida.currentTileId);
  }
  // A mouse drag can already be almost complete when the release tween starts.
  // Capture the actual drag as well, including return strokes of a reused axle.
  function stroke(phase) {
    if (!strokes) return;
    const name = ['stroke',String(step).padStart(2,'0'),current.replace(/:/g,'-'),phase].join('-');
    g._onFrame(time,0);
    frames.push({ name, png:canvas.toDataURL().split(',')[1] });
  }
  async function drag(m, action, station) {
    if (!live) g._onFrame(time,0);
    const rotate = m.dragMode === 'rotate';
    const alternate = station === 'upper' || station === 'far' || (m.id==='a3_cube' && m._viewHidden);
    if (alternate) station = undefined;
    const grip = alternate ? g.builder.pickers.find(p => p.kind === 'handle' && !p.faceOnly && !p.opaque && p.mechanism === m && p.object !== m.handle).object :
      m.stations && !m.handle ? m.tiles[0].object : m.handle;
    const face = g.builder.pickers.find(p => p.mechanism === m && p.faceOnly && p.ref===grip);
    const from = face && probe
      ? face.object.localToWorld(new THREE.Vector3(0, 1.08, 0))
      : grip.getWorldPosition(new THREE.Vector3());
    const start = g.worldToScreen(from);
    const sign = action[0] === '-' ? -1 : 1;
    let dx = sign * (g.cameraRig.getCamDir()[m.axis] < 0 ? -1 : 1) * 68*m.snapAngle*.9;
    let dy = 0;
    let end;
    if (rotate) {
      const turns = station==='half' ? 2 : 1;
      dx *= turns;
      end = (m.stepIndex+sign*turns+m.steps)%m.steps;
    } else {
      const stops = m.stations || m.positions;
      end = station !== undefined ? Number(station) : stops.length === 2 ? 1-m.index : m.index+sign;
      const delta = m.stations ? stops[end].clone().sub(stops[m.index]) :
        m.worldAxis.multiplyScalar(stops[end]-stops[m.index]);
      const dest = g.worldToScreen(from.add(delta));
      dx = dest.x-start.x;
      dy = dest.y-start.y;
    }
    if (!(Math.hypot(dx,dy)>0)) throw Error('Invalid stroke '+action+' from stop '+m.index+' at '+g.ida.currentTileId);
    finger('down',start.x,start.y);
    if (g.input.gesture?.mechanism !== m) throw Error('Pickup '+action+' at '+JSON.stringify(start));
    if (face && probe) {
      let point;
      const prior=m.stepIndex;
      const dragState=g.input.gesture;
      if (dragState.picker!==face) {
        throw Error('Rim face missed '+JSON.stringify([action,step,start,dragState.centerScreen]));
      }
      const center = face.object.getWorldPosition(new THREE.Vector3());
      const axis = new THREE.Vector3();
      axis[m.axis] = 1;
      for (let j=1; j<=12; j++) {
        point = g.worldToScreen(from.clone().sub(center).applyAxisAngle(axis,sign*m.snapAngle*j/12).add(center));
        finger('move',point.x,point.y);
        g.syncRider();
        if (j===6) stroke('drag');
      }
      finger('up',point.x,point.y);
      if (m.stepIndex!==(prior+sign+m.steps)%m.steps) {
        throw Error('Rim did not turn one notch '+JSON.stringify({step,action,prior,actual:m.stepIndex,
          start,center:dragState.centerScreen,angle:dragState.accumAngle,dist:dragState.grabDist,
          hitFace:dragState.picker===face}));
      }
      return end;
    }
    const threshold = 14 / Math.hypot(dx,dy);
    const samples = station==='half' ? 14 : 8;
    for (let j=0;j<=samples;j++) {
      finger('move',start.x+dx*(threshold+j/samples),start.y+dy*(threshold+j/samples));
      g.syncRider();
      if (j===4) stroke('drag');
      if (live) await new Promise(resolve=>setTimeout(resolve,20));
      if (movie) { time+=.04; record(action); }
    }
    finger('up',start.x+dx*(threshold+1),start.y+dy*(threshold+1));
    return end;
  }
  const render = g.renderer.render;
  let last, current, phase, step = 0;
  if (live) {
    g.renderer.render = function(...args) {
      const begin = performance.now();
      render.apply(this,args);
      const end = performance.now();
      // Input locks during the transition entry frame, before its render.
      if (g.inputLocked && !g.levelFlow.victoryFired) phase = 'transition';
      if (last && current) frames.push([step,current,phase,end-last,this.info.render.calls,end-begin]);
      last = end;
    };
    await next();
    if (window.restoreLoop) window.frameRecording = true;
  }
  for (const action of ['', ...route.split(' ')]) {
    step++;
    current = action;
    // Check before trying any other actions or rotating to inspect. A
    // subsequent tap can recover from a missed landing and hide the miss.
    const crossing = /^act[12]?_portal$/.test(action);
    const act = g.activeAct + (crossing ? 1 : 0);
    const vistas = crossing ? [act-1, act].map(key =>
      g.builder.acts.get(key).group.getObjectByName('ScenicVista_'+key)) : [];
    const seas = vistas.map(v => v.parent.children.find(o => o.userData.isSea));
    const seaBases = seas.map(o => o.position.y);
    let waterMix = 0;
    const headingError = () => Math.abs(Math.atan2(Math.sin(g.cameraRig.orbitAngle),Math.cos(g.cameraRig.orbitAngle)));
    let remaining = headingError();
    const landing = crossing ? g.levelRuntime.actEntries?.[act]?.entryNodeId ?? 'a'+act+'_entry' :
      /^[a-z]/.test(action) ? g.builder.graph.getPortalTarget(action) || action : null;
    let control, stop;
    function checkArrival() {
      if (!pointer && !live) return;
      const tile = g.ida.currentTileId;
      if (g.activeAct!==act || (landing && tile!==landing)) {
        const pose = mechanisms.filter(m => m.act===g.activeAct).map(m => m.id+'='+(m.stepIndex ?? m.index));
        throw Error('Tap on '+action+' expected '+[act,landing]+' got '+[g.activeAct,tile]+
          ' (chapter '+id+', step '+step+', view '+g.cameraRig.viewIndex+', '+pose.join(', ')+')');
      }
      if (action==='a3_wall_seal' && g.cameraRig.viewIndex===1 && mechanisms.find(m=>m.id==='a3_cube').stepIndex!==3) {
        // Unaligned upper drum, directly in front of the lower astrolabe.
        const picker=g.input.picker;
        const {x,y}=g.worldToScreen(g.builder.graph.pos(tile).clone().add(new THREE.Vector3(0,1,0)));
        picker.updatePointer(x,y);
        const hit=picker.pick({builder:g.builder,activeAct:act,idaTileId:tile,clientX:x,clientY:y,isTouch:true});
        if (hit?.picker.mechanism?.id!=='a3_cube' || hit.tap)
          throw Error('Unaligned upper drum passed a tap to the lower gallery');
      }
      if (control && (control.stepIndex ?? control.index)!==stop) {
        throw Error('Drag '+action+' expected '+stop+' got '+(control.stepIndex ?? control.index)+
          ' (chapter '+id+', step '+step+' at '+tile+')');
      }
      if (action.startsWith('@') && g.cameraRig.viewIndex!==Number(action.slice(1))) {
        throw Error('Orbit did not settle at '+action+' in chapter '+id);
      }
    }
    if(id===6){
      const tokens=route.split(' '), nextAction=tokens[step-1], previousAction=tokens[step-3];
      let dest={'#side_span':'span_tip','-outer':'outer_deck','#outer':'seal'}[action];
      if(action.endsWith('choir'))dest='choir_deck';
      if(previousAction==='act2_portal')dest='bow';
      if(nextAction==='bow')dest='anchor';
      const observe=dest==='seal'?85:dest==='outer_deck'?55:action==='belfry_deck'?34:0;
      const aim={sun_hub:['sun',1],east_deck:['sun',0],moon_hub:['moon',0],spire_deck:['moon',1]}[action];
      for(let i=0;i<1000;i++){
        const ready=!aim||mechanisms.find(m=>m.id===aim[0]).stepIndex%2===aim[1];
        if(i>=observe&&ready&&!mechanisms.some(m=>m.inTransit)&&(!dest||g.levelRuntime.footing()===dest))break;
        if(live){await new Promise(resolve=>setTimeout(resolve,40));continue;}
        window.motionTick();window.motionTick();time+=.04;
        if(movie)record('observe');else g._onFrame(time,.04);
      }
      if(dest&&g.levelRuntime.footing()!==dest)throw Error('No crossing to '+dest);
    }
    const aroundCorner = id===4 && action==='lift_b_top' && g.ida.currentTileId==='belf_1';
    const walked = aroundCorner ? ['belf_1'] : null;
    phase = action.startsWith('@') ? 'orbit' : /^[#-]/.test(action) ? 'mechanism' : 'walk';
    if (/^[#-]/.test(action)) {
      const [name, station] = action.slice(1).split(':');
      const m = mechanisms.find(m => m.id === name);
      if ((movie || live) && id===6) {
        // Allow an ongoing step across a moving seam to land before replay.
        const ready = () => g.input.canOperateMechanism(m);
        for (let i=0;i<200 && !ready();i++) {
          if (live) { await new Promise(resolve=>setTimeout(resolve,40)); continue; }
          window.motionTick(); window.motionTick(); time+=.04;
          g.syncRider(); g.syncMechanismHandles(false); record('wait-'+name);
        }
      }
      if (!g.input.canOperateMechanism(m)) throw Error('Blocked control ' + action + ' at ' + g.ida.currentTileId);
      if (pointer) {
        control = m;
        stop = await drag(m, action, station);
      } else if (station !== undefined && m.positions) m.step(Number(station)-m.index);
      else if (station !== undefined) m.goTo(Number(station));
      else m.step(action[0] === '-' ? -1 : 1);
    }
    else if (action.startsWith('@')) {
      const delta = (+action.slice(1) - g.cameraRig.viewIndex + 4) % 4;
      if (pointer && delta) {
        const dx = (delta === 3 ? -1 : delta)*Math.PI/(2*.009);
        const x = dx > 0 ? 12 : canvas.clientWidth-12, y = 12;
        finger('down',x,y);
        for (let i=1;i<=12;i++) {
          finger('move',x+dx*i/12,y);
          if (i===6) stroke('drag');
          if (live) await new Promise(resolve=>setTimeout(resolve,20));
          if (movie) { time+=.04; record(action); }
        }
        finger('up',x+dx,y);
      } else g.orbitScene(delta === 3 ? -1 : delta);
    } else if (action) {
      if (pointer) walk(action);
      else g.tapTile(action);
    }
    if (live) {
      const start = performance.now();
      do {
        await next();
        const elapsed = performance.now()-start;
        if (g.levelFlow.victoryFired) { phase='victory'; break; }
        if (elapsed > 24000) throw Error('Timeout at '+id+' '+action);
        if (id===6 && elapsed>1200 && !g.inputLocked && !g.ida.isMoving &&
            !mechanisms.some(m=>m.inTransit || m.isBusy)) break;
      } while (TWEEN.getAll().length || g.inputLocked || g.ida.isMoving || g.cameraRig.isOrbiting);
      checkArrival();
      if (action==='goal') {
        if (!g.levelFlow.victoryFired) throw Error('Missed goal at '+g.ida.currentTileId);
        await new Promise(resolve=>setTimeout(resolve,700));
        g.renderer.render = render;
        if (window.restoreLoop) window.frameRecording = false;
        return frames;
      }
      continue;
    }
    for (let n = 0; TWEEN.getAll().length; n++) {
      // Ambient patrols can overlap indefinitely. Once the traveller,
      // mechanism and gate have settled, a background turn need not block input.
      if (movie && id===6 && n>100 && !g.inputLocked && !g.ida.isMoving &&
          !mechanisms.some(m=>m.inTransit || m.isBusy)) break;
      if (n > 2000) throw Error('Motion did not settle at ' + action);
      window.motionTick();
      time += 0.02;
      g.syncRider();
      g.syncMechanismHandles(false);
      if (walked && walked.at(-1)!==g.ida.currentTileId) walked.push(g.ida.currentTileId);
      if (crossing) {
        // A compensating local offset pins the skyline while its court moves.
        for (const vista of vistas) {
          if (vista.position.lengthSq() > 1e-10) throw Error('Detached skyline at '+id+' '+action);
        }
        if (g.cameraRig.crossing) {
          const [sea, dest] = seas;
          const u = sea.material.uniforms;
          if (!sea.visible || dest.visible || u.uPassage.value < waterMix)
            throw Error('Water handoff at '+id+' '+action);
          waterMix = u.uPassage.value;
          const y = sea.parent.position.y + sea.position.y;
          // A texture point and its court must project onto the same pixel.
          [u.uShift.value, u.uNextShift.value].forEach((shift,i) => {
            if ((i ? waterMix : 1-waterMix) === 0) return;
            const delta = new THREE.Vector3(shift.x,y-seaBases[i],shift.y).sub(seas[i].parent.position);
            if (delta.cross(g.cameraRig.getCamDir()).lengthSq() > 1e-10)
              throw Error('Detached water at '+id+' '+action);
          });
        }
        const nextAngle=headingError();
        if (nextAngle>remaining+1e-5) throw Error('Camera doubled back at '+id+' '+action);
        remaining=nextAngle;
      }
      if (movie && n%2===1) record(action);
      const names = [];
      if (id===10 && g.levelRuntime.withdrawn && g.inputLocked && !g.levelFlow.victoryFired) {
        const tick = (age.get('withdraw') || 0)+1;
        age.set('withdraw',tick);
        if (tick%24===1) names.push('withdraw-'+tick);
      }
      if (strokes && g.ida.nextTileId && /^(goal|toe|lip|sky_roof|gate_stone|keystone|db_tile|a2_db|sum_db|l1|gallery_end|reed_key_0)$/.test(g.ida.nextTileId)) {
        const key='contact-'+g.ida.nextTileId;
        const tick=(age.get(key)||0)+1;
        age.set(key,tick);
        if (tick%5===2) names.push(key+'-'+tick);
      }
      if (strokes && id===9 && g.ida.nextTileId &&
          /^(a[23]_.*up[12]|a3_cube_face|a3_ws1|a3_crown_opt|a3_mid|goal)$/.test(g.ida.nextTileId)) {
        const key='pass-'+g.ida.nextTileId;
        const tick=(age.get(key)||0)+1;
        age.set(key,tick);
        if (tick%6===3) names.push(key+'-'+tick);
      }
      if (strokes && id===3 && action==='prism_btn' && g.ida.currentTileId===action) {
        const key='prism-'+step;
        const t=(age.get(key)||0)+1;
        age.set(key,t);
        if (t===11) names.push(key+'-split');
      }
      if (strokes && id===5 && action==='a2_clutch' && g.ida.currentTileId===action) {
        const t = (age.get('clutch') || 0)+1;
        age.set('clutch',t);
        if (t===6 || t===13) names.push('clutch-'+t);
      }
      if (strokes && id===10 && action==='goal' && g.levelFlow.victoryFired) {
        const t = (age.get('coda') || 0) + 1;
        age.set('coda',t);
        if (t % 12 === 1) names.push('coda-'+String(t).padStart(2,'0'));
      }
      const growth = id===1 && /^plate[12]$/.test(action) && g.ida.currentTileId===action;
      if (growth || (g.inputLocked && /^act[12]?_portal$/.test(action))) {
        const tick = (age.get(action) || 0) + 1;
        age.set(action,tick);
        if (tick % 12 === 1) names.push(action + '-' + String(tick).padStart(2,'0'));
      }
      // Inspect both ends of each gravity bend, independent of path length.
      if (probe && (id===9 || id===10) && /^[a-z]/.test(action)) {
        const up = new THREE.Vector3(0,1,0).applyQuaternion(g.ida.group.quaternion);
        if (up.y > .12 && up.y < .97) {
          const phase = Math.floor(up.y*3);
          const tag = 'bend-'+action+'-'+phase;
          if (!seen.has(tag)) { names.push(tag); seen.add(tag); }
        }
      }
      if (id===9 && action==='#wall_clock' && n%6===0) names.push('clock-'+n);
      if (id === 8 && action === 'act_portal' && g.builder.group.children.some(o => o.name === 'raft')) {
        const tick = (age.get('raft') || 0) + 1;
        age.set('raft', tick);
        if (tick % 10 === 1) names.push('cross-' + String(tick).padStart(2,'0'));
      }
      if (id === 8 && ['high_seal','ca_c','core_lift_top'].includes(action)) {
        const key = action === 'high_seal' ? 'roof_arm' : 'core_arm';
        const arm = mechanisms.find(m => m.id === key);
        const center = arm.group.position;
        if (!seen.has(key) && g.ida.group.position.distanceTo(center) < .34) {
          names.push('walk-' + key);
          seen.add(key);
        }
      }
      for (const m of mechanisms) {
        if (!m.inTransit || seen.has(m) || !m.group.visible || (m.act && m.act!==g.activeAct)) continue;
        // Save the passive counterweight stroke and the rider's lift separately.
        if (m.id==='core_lift' && !m.moving && !m.dragging) {
          const key='lift-counterweight';
          if (m.group.position.y<.65 && !seen.has(key)) { names.push(key); seen.add(key); }
          continue;
        }
        const elapsed = (age.get(m) || 0) + 20;
        age.set(m, elapsed);
        const at = m.id === 'fallen_tower' ? 540 : m.isOpen !== undefined ? 320 : m.stations ? 280 : m.positions ? 180 : 80;
        if (elapsed >= at) {
          names.push(m.id);
          seen.add(m);
        }
      }
      if (names.length) {
        g._onFrame(time, 0.02);
        frames.push({ name: names.join('+'), png: g.renderer.domElement.toDataURL().split(',')[1] });
      }
    }
    checkArrival();
    if (walked) {
      report.cornerWalk = walked;
      if (walked.join('/')!=='belf_1/lift_a_top/m3/lift_b_top') throw Error('Wrong corner crossing '+walked);
    }
    if (/^[#@-]/.test(action) || /^act[12]?_portal$/.test(action)) stroke('dock');
    if (movie) record(action,0);
    if(probe && ['top_w','crown_bar0'].includes(action)){
      const bridge=mechanisms.find(m=>m.id===(id===4?'top_arm':'crown_bar'));
      const p=g.worldToScreen(g.builder.graph.pos(action));
      const oldView=g.cameraRig.viewIndex, start=bridge.stepIndex;
      finger('down',p.x,p.y);
      for(let j=1;j<=10;j++) finger('move',p.x-19*j,p.y);
      finger('up',p.x-190,p.y);
      settleProbe();
      if(bridge.stepIndex!==start || g.ida.currentTileId!==action) throw Error('Rim shortcut '+action);
      const delta=(oldView-g.cameraRig.viewIndex+4)%4;
      if(delta){g.orbitScene(delta===3?-1:delta);settleProbe();}
      report.rimBlocked=action;
    }
    if (probe && action !== 'goal') inspect(action);
    if (probe) checkArrival();
    if (pointer && ['db_tile','sanc_1','sum_db','a2_db','a3_court_e','a3_court_w'].includes(action)) {
      if (g.ida.currentTileId !== action) throw Error('Missed return to '+action);
      g._onFrame(time,.02);
      frames.push({ name: 'return-' + action, png: g.renderer.domElement.toDataURL().split(',')[1] });
    }
    const checkpoint = (pointer && (action === 'goal' || action === '' ||
      (id <= 4 && ['plate1','plate2','plate','a2_seal','bell_seal','prism_btn','lift_seal','east_seal','clutch_tile','@1','t1','m3','top_w','#top_arm'].includes(action)))) || (id === 8
      ? ['high_seal','-gate_bridge','#gate_mid','quay_5','dry_3','-float_barge','#float_barge','#sluice','#core_arm','core_seal','core_lift_top','buoy_gate'].includes(action)
      : id === 9 ? ['a3_north_pier','#a3_star_wing','-a3_astro'].includes(action) : id === 10 && ['ferry','wind_seat','high_seal','near_top','far_top','bowl_a','clock_seat','sky_roof','choir_seal','east_pier','north_seal','reed_key_0','wind_seal','crown_bar1','summit_top','@3'].includes(action));
    if (checkpoint || (strokes && id===5 && ['a2_mid','a2_clutch','gb_c','a2_top','bell_seal'].includes(action))) {
      g._onFrame(time, .02);
      const name = !action ? 'start' : action === 'goal' ? 'finish' : 'step-' + String(frames.length).padStart(2,'0') + '-' + action.replace('#','up-').replace('@','view-');
      frames.push({ name, png:g.renderer.domElement.toDataURL().split(',')[1] });
    }
    if (id === 8 && (action === 'tide_toggle' || action.endsWith('tide_arch'))) {
      g._onFrame(time, 0.02);
      const index = frames.filter(f => f.name.startsWith('mural-')).length;
      frames.push({ name: 'mural-' + index, png: g.renderer.domElement.toDataURL().split(',')[1] });
    }
  }
  if (g.ida.currentTileId !== g.levelRuntime.goalNodeId) throw Error('Route failed in ' + id);
  return frames;
}

// Sample an actual corner, the guide crossing and a ferry carrying its rider.
async function captureActors(cdp, dir) {
  await cdp.evalJs(`(async () => {
    const g = window.gameInstance;
    g.renderer.setPixelRatio(1);
    g._handleResize(360,360);
    window.advanceMotion = (await import('/scripts/motion.mjs')).virtualClock();
  })()`);
  for (const id of [1,6,7]) {
    await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.loadLevel(${id}, {showCurtain:false});
      g.levelFlow._fx.clearTimers();
      const tick = window.advanceMotion;
      function settle() {
        for(let i=0;i<1500 && TWEEN.getAll().length;i++) {
          tick();
          g.syncRider();
        }
      }
      settle();
      if (${id} === 1) {
        g.tapTile('west_s');
        for(let i=0;i<500 && g.ida.currentTileId!=='west_app';i++) tick();
        window.subject = g.ida.group;
      } else if (${id} === 6) {
        window.subject = g.builder.group.children.find(o=>o.name==='Crow');
        for(let i=0;i<15;i++) g.levelRuntime.update(i*.04,.04);
      } else {
        g.tapTile('totem_top');
        settle();
        const ferry = g.builder.mechanisms.find(m=>m.id==='totem_ferry');
        window.subject = ferry.group;
        ferry.step();
      }
    })()`);
    for (let i = 0; i < 12; i++) {
      const data = await cdp.evalJs(`(() => {
        const g = window.gameInstance;
        for(let j=0;j<${i === 0 ? 0 : id === 1 ? 3 : id === 6 ? 7 : 3};j++) window.advanceMotion();
        g.syncRider();
        g.cameraRig.cameraTarget.copy(window.subject.position);
        g.cameraRig.cameraTarget.y += ${id === 7 ? -1 : 0.44};
        g.cameraRig._syncCameraPose();
        g.camera.zoom = ${id === 7 ? 2.65 : 7.5};
        g.camera.updateProjectionMatrix();
        g._onFrame(1 + ${i * (id === 6 ? 0.14 : 0.06)}, 0.016);
        return g.renderer.domElement.toDataURL().split(',')[1];
      })()`);
      writeFileSync(join(dir, id + '-' + String(i).padStart(2,'0') + '.png'), Buffer.from(data,'base64'));
    }
  }
}

async function captureFacing(cdp, dir) {
  const save = async (name, setup) => {
    const data = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      ${setup}
      g._onFrame(0, 0.05);
      return g.renderer.domElement.toDataURL().split(',')[1];
    })()`);
    writeFileSync(join(dir, name + '.png'), Buffer.from(data,'base64'));
  };
  await cdp.evalJs(`(() => {
    const g = window.gameInstance;
    g.renderer.setPixelRatio(1);
    g._handleResize(360,360);
    g.loadLevel(1,{showCurtain:false});
    g.levelFlow._fx.clearTimers();
    TWEEN.update(TWEEN.now()+2000);
    g.cameraRig.cameraTarget.copy(g.ida.group.position);
    g.cameraRig.cameraTarget.y += 0.41;
    g.cameraRig._syncCameraPose();
    g.camera.zoom = 10;
    g.camera.updateProjectionMatrix();
  })()`);
  for (let i = 0; i < 8; i++) {
    await save('yaw-' + i, `g.ida.group.rotation.y = ${(1 + i) * Math.PI / 4};`);
  }
  for (const id of [1,4,5,9,10]) {
    await save('scene-' + id, `
      g._handleResize(1120,720);
      g.loadLevel(${id},{showCurtain:false});
      g.levelFlow._fx.clearTimers();
      TWEEN.update(TWEEN.now()+2000);
    `);
  }
  await save('phone', 'g._handleResize(390,844);');
}


// Isolate the game cues from ambient music and capture the actual detent rebound.
async function captureFeedback(cdp, dir) {
  await cdp.evalJs(`(() => {
    const g = window.gameInstance;
    g._handleResize(960,540);
    g.loadLevel(4,{showCurtain:false});
    g.levelFlow._fx.clearTimers();
    TWEEN.update(TWEEN.now()+2000);
    g.orbitScene(1);
    TWEEN.update(TWEEN.now()+1000);
  })()`);
  for (const ms of [0,40,80,120,160,220,320,480]) {
    const png = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      for (const ring of g.builder.compassRings) ring.userData.compassRing.lockTime = ${ms / 1000};
      g._onFrame(1+${ms / 1000}, 0.04);
      return g.renderer.domElement.toDataURL().split(',')[1];
    })()`);
    writeFileSync(join(dir, 'lock-' + ms + '.png'), Buffer.from(png,'base64'));
  }
  for (const cue of ['playPathTap','playDetent']) {
    const pcm = await cdp.evalJs(`(async () => {
      const live = window.gameInstance.levelFlow.sound;
      const sound = new live.constructor();
      const ctx = new OfflineAudioContext(1, 17640, 44100);
      sound.ctx = ctx;
      sound.masterGain = ctx.destination;
      sound.pendingAmbient = null;
      sound.rootHz = live.rootHz;
      sound.scale = live.scale;
      sound.${cue}(3);
      return Array.from((await ctx.startRendering()).getChannelData(0));
    })()`);
    writeFileSync(join(dir, cue + '.f32le'), Buffer.from(Float32Array.from(pcm).buffer));
  }
}

// Capture the actual low-tide repair and walk at 10 fps using the same
// deterministic clock as the route audit. Stream frames to avoid large CDP replies.
async function captureTide(cdp, dir) {
  const route = readRoutes()[7].split(' ');
  await cdp.evalJs(`(async () => {
    const g = window.gameInstance;
    window.tideTick = (await import('/scripts/motion.mjs')).virtualClock();
    g.renderer.setPixelRatio(1);
    g._handleResize(800,450);
    g.loadLevel(8,{showCurtain:false});
    g.levelFlow._fx.clearTimers();
  })()`);
  // Optional frame ranges keep long recordings within the browser GPU budget.
  const first = Number(process.env.MV_FIRST_FRAME || 0);
  const last = Number(process.env.MV_LAST_FRAME || Infinity);
  let frame = 0, record = false;
  for (const action of ['', ...route]) {
    if (action === 'tide_toggle') record = true;
    await cdp.evalJs(`(() => {
      const g = window.gameInstance, token = ${JSON.stringify(action)};
      if (/^[#-]/.test(token)) g.builder.mechanisms.find(m => m.id === token.slice(1)).step(token[0] === '-' ? -1 : 1);
      else if (token) g.tapTile(token);
    })()`);
    for (let i = 0; ; i++) {
      if (i > 500) throw Error('Tide capture did not settle at ' + action);
      if (frame > last) return;
      const capture = record && frame >= first;
      const result = await cdp.evalJs(`(() => {
        const g = window.gameInstance;
        for (let n=0; n<${record ? 5 : 2000} && TWEEN.getAll().length; n++) {
          window.tideTick();
          g.syncRider();
          g.syncMechanismHandles(false);
        }
        if (${capture}) g._onFrame(${frame*0.1},0.1);
        return {busy:!!TWEEN.getAll().length, png:${capture} ? g.renderer.domElement.toDataURL('image/jpeg',0.94).split(',')[1] : null};
      })()`);
      if (result.png) writeFileSync(join(dir,String(frame).padStart(4,'0')+'.jpg'),Buffer.from(result.png,'base64'));
      if (record) frame++;
      if (!result.busy) break;
    }
    if (action === 'core_seal') break;
  }
  if (!await cdp.evalJs("window.gameInstance.ida.currentTileId === 'core_seal'")) throw Error('Tower crossing failed');
}
