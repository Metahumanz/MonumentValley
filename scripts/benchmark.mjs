import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

// MV_NATIVE_GL=1 MV_BENCH=report.json node scripts/smoke.mjs
export async function benchmark(cdp, file) {
  const rows = [];
  const hardware = await cdp.evalJs(`(() => {
    const gl = window.gameInstance.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return [navigator.userAgent, ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)];
  })()`);
  for (let id=1; id<=10; id++) {
    await cdp.evalJs(`(async () => {
      window.gameInstance.loadLevel(${id}, {showCurtain:false});
      await new Promise(resolve=>setTimeout(resolve,1200));
      return true;
    })()`);
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const row = await cdp.evalJs(`(async () => {
      const r = window.gameInstance.renderer;
      const stamps = [], draws = [], costs = [];
      const render = r.render;
      r.render = function(...args) {
        const t = performance.now();
        render.apply(this,args);
        costs.push(performance.now()-t);
        draws.push(this.info.render.calls);
        stamps.push(t);
      };
      await new Promise(resolve=>setTimeout(resolve,2200));
      r.render = render;
      const mean = a => a.reduce((x,y)=>x+y,0)/a.length;
      return {id:${id}, width:r.domElement.width, height:r.domElement.height,
        fps:1000*(stamps.length-1)/(stamps.at(-1)-stamps[0]), calls:mean(draws),
        renderMs:mean(costs), ...r.info.memory};
    })()`);
    row.heapMB = heap.usedSize / 1048576;
    row.buffersMB = heap.backingStorageSize / 1048576;
    rows.push(row);
    console.log(JSON.stringify(row));
    writeFileSync(file,JSON.stringify({hardware,rows},null,2));
  }
}

// MV_NATIVE_GL=1 MV_PLAYBENCH=dist/run node scripts/smoke.mjs
export async function playBenchmark(cdp, dir) {
  mkdirSync(dir, {recursive:true});
  const save = (name, data) => writeFileSync(dir+'/'+name+'.json', JSON.stringify(data));
  const hardware = await cdp.evalJs(`(() => {
    const canvas = window.gameInstance.renderer.domElement;
    const gl = window.gameInstance.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {userAgent:navigator.userAgent, gpu:ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      width:canvas.width,height:canvas.height,dpr:devicePixelRatio,antialias:gl.getContextAttributes().antialias};
  })()`);
  save('device', hardware);
  const chapters = (process.env.MV_CHAPTERS || '1,2,3,4,5,6,7,8,9,10').split(',').map(Number);
  const routes = readFileSync('scripts/routes.txt','utf8').trim().split(/\r?\n/);
  const { motionFrames } = await import('./visual.mjs');
  const totals = [];
  if (process.env.MV_MEMORY_ONLY) {
    // Match the state after a playthrough, including the audio graph.
    await cdp.evalJs('window.gameInstance.levelFlow.sound.init(); true');
  }
  for (const id of process.env.MV_MEMORY_ONLY ? [] : chapters) {
    if (process.env.MV_FRAME_DETAIL) {
      await cdp.evalJs(`(() => {
        window.frameDetail = [];
        const g = window.gameInstance;
        if (window.trackingLoop) return;
        window.trackingLoop = true;
        const clock = g.loop.clock;
        const tick = clock.getDelta.bind(clock);
        const frame = g.loop.onFrame;
        let start, last;
        clock.getDelta = () => { start = performance.now(); return tick(); };
        g.loop.onFrame = (...args) => {
          const update = performance.now();
          frame(...args);
          const end = performance.now();
          // Separate browser/input wait, tween time and game update incl. rendering.
          if (last && end-last>8) window.frameDetail.push([
            g.ida?.currentTileId, g.activeAct, end-last, start-last, update-start, end-update
          ]);
          last = end;
        };
      })()`);
    }
    const frames = await cdp.evalJs(`(${motionFrames})(${id},${JSON.stringify(routes[id-1])},true,false,false,true)`);
    if (!frames?.length || !frames.some(row=>row[2]==='victory')) throw Error('Incomplete chapter '+id);
    save(id, frames);
    if (process.env.MV_FRAME_DETAIL) save(id+'-detail', await cdp.evalJs('window.frameDetail'));
    totals.push({id, frames});
    console.log('cleared', id, frames.length);
    const image = await cdp.send('Page.captureScreenshot', {format:'png'});
    writeFileSync(dir+'/'+id+'.png',Buffer.from(image.data,'base64'));
  }
  if (totals.length) {
    const all = totals.flatMap(chapter => chapter.frames);
    const summary = rows => {
      const intervals = rows.map(row => row[3]).sort((a,b)=>a-b);
      const mean = index => rows.reduce((sum,row)=>sum+row[index],0)/rows.length;
      return {frames:rows.length, fps:1000/mean(3),
        p99Ms:intervals[Math.ceil(rows.length*.99)-1], maxMs:intervals.at(-1),
        over60HzBudget:intervals.filter(t=>t>1000/60).length,
        calls:mean(4), submitMs:mean(5)};
    };
    const phases = [...new Set(all.map(row=>row[2]))];
    save('timings', {
      all:summary(all),
      chapters:totals.map(({id,frames})=>({id,...summary(frames)})),
      phases:Object.fromEntries(phases.map(key=>[key,summary(all.filter(row=>row[2]===key))]))
    });
  }
  if (process.env.MV_CHAPTERS) return;
  const history = [];
  const rounds = Number(process.env.MV_SWITCH_ROUNDS || 6);
  if (!Number.isSafeInteger(rounds) || rounds < 1) throw Error('Invalid MV_SWITCH_ROUNDS');
  for (let round=0; round<=rounds; round++) {
    const sample = await cdp.evalJs(`(async () => {
      const g = window.gameInstance, loads = [];
      const frame = () => new Promise(requestAnimationFrame);
      for(let i=${round===0?10:1};i<=10;i++) {
        const t = performance.now();
        (window.retired ||= []).push(new WeakRef(g.builder));
        g.loadLevel(i,{showCurtain:false});
        const built = performance.now();
        await frame(); await frame();
        loads.push([i,built-t,performance.now()-t]);
      }
      await new Promise(resolve=>setTimeout(resolve,1100));
      return {loads, ...g.renderer.info.memory, programs:g.renderer.info.programs.length};
    })()`);
    await cdp.send('HeapProfiler.collectGarbage');
    sample.retainedBuilders = await cdp.evalJs('(window.retired = window.retired.filter(ref => ref.deref())).length');
    history.push({round,...sample,...await cdp.send('Runtime.getHeapUsage')});
    save('memory', history);
    console.log('memory',round,history.at(-1).usedSize);
  }
}
