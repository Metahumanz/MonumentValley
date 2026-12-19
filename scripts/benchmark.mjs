import { writeFileSync } from 'node:fs';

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
