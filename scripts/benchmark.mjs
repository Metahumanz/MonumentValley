import { writeFileSync, mkdirSync } from 'node:fs';
import { readRoutes } from './routes.mjs';
import assert from 'node:assert/strict';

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

// Optional real-time probe. Observe the actual start calls on the victory
// oscillators and the first display frame on which each pipe extends.
// This runs separately from the comparable performance sample.
function listenForOrgan() {
  const g=window.gameInstance, sound=g.levelFlow.sound;
  const play=sound.playWin;
  sound.playWin=function(...args) {
    delete sound.playWin;
    const ctx=this.ctx;
    const pipes=[];
    g.builder.group.traverseVisible(node=>{
      if (node.name==='pipeHead') pipes.push({node,rest:node.position.y});
    });
    const notes=[], rises=[];
    const start=performance.now();
    const create=ctx.createOscillator;
    ctx.createOscillator=function(...params) {
      const osc=create.apply(this,params);
      const startNote=osc.start;
      osc.start=function(when) {
        const result=startNote.call(this,when);
        if (this.type==='sine') notes.push(when);
        return result;
      };
      return osc;
    };
    try {
      play.apply(this,args);
    } finally {
      delete ctx.createOscillator;
    }
    window.organTiming=new Promise(resolve=>{
      const read=()=>{
        const ms=performance.now()-start;
        for (const [i,{node,rest}] of pipes.entries()) {
          if (rises[i] || node.position.y<=rest+.00001) continue;
          const point=node.getWorldPosition(new THREE.Vector3()).project(g.cameraRig.camera);
          rises[i]={ms,clock:ctx.currentTime,ndc:point.toArray(),
            deltaMs:(ctx.currentTime-notes[i])*1000};
        }
        if (ms<1400 && rises.filter(Boolean).length<pipes.length) requestAnimationFrame(read);
        else resolve({notes,rises,count:pipes.length,baseLatency:ctx.baseLatency,outputLatency:ctx.outputLatency});
      };
      requestAnimationFrame(read);
    });
  };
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
  const routes = readRoutes();
  const { motionFrames } = await import('./visual.mjs');
  const totals = [];
  let traceDone;
  if (process.env.MV_FRAME_TRACE) {
    cdp.on('Tracing.tracingComplete', event => traceDone?.(event));
  }
  if (!process.env.MV_LOCKED_AUDIO) {
    // DOM-dispatched pointer events cannot unlock Chrome's audio clock.
    for (const type of ['mousePressed','mouseReleased']) {
      await cdp.send('Input.dispatchMouseEvent',{type, x:5, y:5, button:'left', clickCount:1});
    }
    await cdp.evalJs(`(async () => {
      const audio = window.gameInstance.levelFlow.sound;
      const initial = audio.ctx?.currentTime ?? 0;
      for (let n=0; n<100 && !(audio.ctx?.currentTime>initial); n++)
        await new Promise(resolve=>setTimeout(resolve,20));
      if (audio.ctx?.state!=='running' || !(audio.ctx.currentTime>initial)) {
        throw Error('Audio clock is not running: '+audio.ctx?.state);
      }
      return true;
    })()`);
  }
  if (process.env.MV_MEMORY_ONLY) {
    // Match the state after a playthrough, including the audio graph.
    await cdp.evalJs('window.gameInstance.levelFlow.sound.init(); true');
  }
  for (const id of process.env.MV_MEMORY_ONLY ? [] : chapters) {
    const pass = totals.filter(row => row.id===id).length+1;
    const key = pass === 1 ? id : id+'-'+pass;
    const trace = process.env.MV_FRAME_TRACE === 'all' || Number(process.env.MV_FRAME_TRACE) === id;
    let complete;
    if (trace) {
      complete = new Promise(resolve => { traceDone = resolve; });
      await cdp.send('Tracing.start', {
        categories:'devtools.timeline,v8,blink.user_timing,disabled-by-default-v8.gc',
        transferMode:'ReturnAsStream'
      });
    }
    if (process.env.MV_FRAME_DETAIL || trace) {
      await cdp.evalJs(`(() => {
        window.frameDetail = [];
        const g = window.gameInstance;
        // Scope the probe to gameplay, excluding CDP serialization after victory.
        window.frameRecording = false;
        const clock = g.loop.clock;
        const tick = clock.getDelta;
        const frame = g.loop.onFrame;
        let start, last;
        clock.getDelta = () => { start = performance.now(); return tick.call(clock); };
        g.loop.onFrame = (...args) => {
          const update = performance.now();
          frame(...args);
          const end = performance.now();
          // Separate browser/input wait, tween time and game update incl. rendering.
          if (!window.frameRecording) { last = end; return; }
          if (last && end-last>10) performance.mark('slow:'+g.ida?.currentTileId+':'+(end-last).toFixed(1));
          if (last && end-last>8) window.frameDetail.push([
            g.ida?.currentTileId, g.activeAct, end-last, start-last, update-start, end-update
          ]);
          last = end;
        };
        window.restoreLoop = () => {
          clock.getDelta = tick;
          g.loop.onFrame = frame;
          delete window.restoreLoop;
          delete window.frameRecording;
        };
      })()`);
    }
    const trackOrgan = id===10 && process.env.MV_CADENCE;
    if (trackOrgan) await cdp.evalJs(`(${listenForOrgan})()`);
    const frames = await cdp.evalJs(`(${motionFrames})(${id},${JSON.stringify(routes[id-1])},true,false,false,true)`);
    if (!frames?.length || !frames.some(row=>row[2]==='victory')) throw Error('Incomplete chapter '+id);
    if (trace) {
      await cdp.send('Tracing.end');
      const {stream} = await complete;
      traceDone = null;
      let part, data = '';
      do {
        part = await cdp.send('IO.read',{handle:stream});
        data += part.data;
      } while (!part.eof);
      await cdp.send('IO.close',{handle:stream});
      writeFileSync(dir+'/'+key+'-trace.json',data);
    }
    save(key, frames);
    if (trackOrgan) {
      const score = await cdp.evalJs('window.organTiming');
      assert.ok(score,'Missing victory audio');
      save(key+'-organ',score);
      const {notes,rises,count}=score;
      assert.equal(count,10);
      assert.equal(notes.length,count);
      for (let i=0;i<count;i++) {
        assert.ok(Math.abs(notes[i]-notes[0]-i*.11)<1e-6,'Unexpected harp onset '+i);
        assert.ok(rises[i] && rises[i].ndc.every(n=>Math.abs(n)<1),'Missing or cropped pipe '+i);
        assert.ok(!i || rises[i].ms>rises[i-1].ms,'Simultaneous or reversed pipes '+i);
        assert.ok(Math.abs(rises[i].deltaMs)<110,'Missed beat '+i);
      }
      console.log('organ rise minus audio onset (ms)',rises.map(p=>p.deltaMs.toFixed(1)).join(' '));
    }
    if (process.env.MV_FRAME_DETAIL || trace) {
      save(key+'-detail', await cdp.evalJs('window.restoreLoop(); window.frameDetail'));
    }
    totals.push({id, frames});
    console.log('cleared', id, frames.length);
    const image = await cdp.send('Page.captureScreenshot', {format:'png'});
    writeFileSync(dir+'/'+key+'.png',Buffer.from(image.data,'base64'));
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
  const snapshots = process.env.MV_HEAP_SNAPSHOTS;
  let chunks = [];
  if (snapshots) {
    await cdp.send('HeapProfiler.enable');
    cdp.on('HeapProfiler.addHeapSnapshotChunk', ({chunk}) => chunks.push(chunk));
  }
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
      const ctx = g.levelFlow.sound.ctx;
      return {audioState:ctx?.state, audioSeconds:ctx?.currentTime, loads, ...g.renderer.info.memory, programs:g.renderer.info.programs.length};
    })()`);
    await cdp.send('HeapProfiler.collectGarbage');
    sample.retainedBuilders = await cdp.evalJs('(window.retired = window.retired.filter(ref => ref.deref())).length');
    history.push({round,...sample,...await cdp.send('Runtime.getHeapUsage')});
    if (snapshots && [0, Math.floor(rounds/2), rounds].includes(round)) {
      await cdp.send('HeapProfiler.takeHeapSnapshot', {reportProgress:false});
      const raw = chunks.join('');
      writeFileSync(dir+'/'+round+'.heapsnapshot',raw);
      history.at(-1).snapshot = summarizeHeap(JSON.parse(raw));
      chunks = [];
    }
    save('memory', history);
    console.log('memory',round,history.at(-1).usedSize);
  }
}

// V8 heap snapshots also include native objects. Compare shallow sizes by
// category, never add them to Runtime.getHeapUsage (overlapping accounting).
export function summarizeHeap({snapshot, nodes, strings}) {
  const fields = snapshot.meta.node_fields;
  const type = fields.indexOf('type');
  const name = fields.indexOf('name');
  const size = fields.indexOf('self_size');
  const types = snapshot.meta.node_types[type];
  const bytes = {};
  const audio = {OscillatorNode:0, GainNode:0, AudioParam:0, AudioBufferSourceNode:0};
  for (let i=0; i<nodes.length; i+=fields.length) {
    const kind = types[nodes[i+type]];
    bytes[kind] = (bytes[kind] || 0) + nodes[i+size];
    if (kind !== 'native') continue;
    const label = strings[nodes[i+name]];
    if (Object.hasOwn(audio,label)) audio[label]++;
  }
  return {bytes, audio};
}
