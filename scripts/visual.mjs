import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { forkRoutes } from './forks.mjs';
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
  await cdp.evalJs('window.gameInstance._handleResize(960, 540); true');
  for (let id = 1; id <= 10; id++) {
    if (process.env.MV_CHAPTERS && !process.env.MV_CHAPTERS.split(',').includes(String(id))) continue;
    if (process.env.MV_MOTION) {
      const routes = readFileSync('scripts/routes.txt', 'utf8').trim().split('\n');
      const fork = process.env.MV_FORKS && forkRoutes(routes).find(f => f[0] === id);
      const route = fork ? fork[1] : routes[id - 1];
      const frames = await cdp.evalJs(`(${motionFrames})(${id},${JSON.stringify(route)},${JSON.stringify(fork?.[2])})`);
      for (const { name, png } of frames) {
        writeFileSync(join(dir, `${String(id).padStart(2,'0')}-${name}.png`), Buffer.from(png,'base64'));
      }
      console.log('motion', id, frames.map(f => f.name).join(', '));
      continue;
    }
    const { acts, views } = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.loadLevel(${id}, {showCurtain:false});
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
            const key = ${act} === 1 ? g.levelRuntime.startNodeId :
              ['a${act}_entry','a${act}_start'].find(k=>graph.has(k));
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
        writeFileSync(join(dir, `${String(id).padStart(2,'0')}-${act}-${view}.png`), Buffer.from(png,'base64'));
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
  for (let i = 0; i < 40; i++) {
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
}

// Serialize this function into the disposable browser so the same route runs
// against the live renderer. Stop at each mechanism's first moving pose.
async function motionFrames(id, route, landmark) {
  const g = window.gameInstance;
  const { virtualClock } = await import('/scripts/motion.mjs');
  window.motionTick ||= virtualClock();
  g.loadLevel(id, {showCurtain: false});
  g.levelFlow._fx.clearTimers();
  const frames = [], seen = new Set(), age = new Map();
  const { mechanisms } = g.builder;
  let time = 0;
  for (const action of ['', ...route.split(' ')]) {
    if (/^[#-]/.test(action)) mechanisms.find(m => m.id === action.slice(1)).step(action[0] === '-' ? -1 : 1);
    else if (action.startsWith('@')) {
      const delta = (+action.slice(1) - g.cameraRig.viewIndex + 4) % 4;
      g.orbitScene(delta === 3 ? -1 : delta);
    } else if (action) g.tapTile(action);
    for (let n = 0; TWEEN.getAll().length; n++) {
      if (n > 2000) throw Error('Motion did not settle at ' + action);
      window.motionTick();
      time += 0.02;
      g.syncRider();
      g.syncMechanismHandles(false);
      const names = [];
      if (landmark && g.ida.currentTileId === landmark && !seen.has(landmark)) {
        seen.add(landmark);
        names.push('fork');
      }
      for (const m of mechanisms) {
        if (!m.inTransit || seen.has(m)) continue;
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
    if (id === 8 && (action === 'tide_toggle' || action === '#tide_arch')) {
      g._onFrame(time, 0.02);
      const index = frames.filter(f => f.name.startsWith('mural-')).length;
      frames.push({ name: 'mural-' + index, png: g.renderer.domElement.toDataURL().split(',')[1] });
    }
    if (id === 6 && action === '#roost_arm') {
      g._onFrame(time, 0.02);
      const name = mechanisms.find(m => m.id === 'roost_arm').stepIndex % 2 ? 'broken' : 'rejoined';
      frames.push({ name, png: g.renderer.domElement.toDataURL().split(',')[1] });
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
        g.tapTile('plate');
        settle();
        g.builder.mechanisms.find(m=>m.id==='roost_arm').step();
        settle();
        g.builder.mechanisms.find(m=>m.id==='crow_bell').step();
        window.subject = g.builder.group.children.find(o=>o.name==='Crow' && o.position.z===8);
        for(let i=0;i<1000 && window.subject.position.z===8;i++) tick();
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
  const route = readFileSync('scripts/routes.txt', 'utf8').trim().split('\n')[7].split(' ');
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
