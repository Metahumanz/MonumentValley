import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';

const ROOT = process.cwd();
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error('Could not locate Chrome/Chromium binary');
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath.startsWith('/heartbeat') || reqPath.startsWith('/shutdown')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{}');
      return;
    }
    const rel = reqPath === '/' ? '/index.html' : reqPath;
    const safePath = normalize(join(ROOT, rel));
    if (!safePath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (!existsSync(safePath) || statSync(safePath).isDirectory()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = extname(safePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(readFileSync(safePath));
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function launchChrome(chromePath, userDataDir) {
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--window-size=1280,800',
    '--enable-webgl',
    '--use-gl=angle',
    ...(process.env.MV_NATIVE_GL ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
    'about:blank'
  ];
  const proc = spawn(chromePath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  return new Promise((resolve, reject) => {
    let stderr = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools port. stderr:\n${stderr}`));
    }, 15000);

    const onData = (chunk) => {
      stderr += chunk.toString();
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        const wsUrl = new URL(match[1]);
        resolve({ proc, debugPort: Number(wsUrl.port) });
      }
    };
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited prematurely (${code}). stderr:\n${stderr}`));
    });
  });
}

async function connectCdp(debugPort) {
  let target = null;
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`http://127.0.0.1:${debugPort}/json`);
    const list = await res.json();
    target = list.find(t => t.type === 'page' && t.webSocketDebuggerUrl);
    if (target) break;
    await new Promise(r => setTimeout(r, 100));
  }
  if (!target) throw new Error('No CDP page target found');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();

  ws.addEventListener('close', () => {
    for (const request of pending.values()) request.reject(new Error('Chrome debugging connection closed'));
    pending.clear();
  });
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method) {
      const set = listeners.get(msg.method);
      if (set) {
        for (const fn of set) fn(msg.params);
      }
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      if (ws.readyState !== WebSocket.OPEN) return reject(new Error('Chrome disconnected'));
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  function on(method, fn) {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
  }

  async function evalJs(expression) {
    const res = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result ? res.result.value : undefined;
  }

  return { ws, send, on, evalJs };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

const delay = (ms) => new Promise(r => setTimeout(r, ms));

async function run() {
  const chromePath = findChrome();
  const userDataDir = mkdtempSync(join(tmpdir(), 'mv-smoke-'));
  const { server, port } = await startStaticServer();
  let proc = null;
  let ws = null;

  try {
    const launched = await launchChrome(chromePath, userDataDir);
    proc = launched.proc;
    const cdp = await connectCdp(launched.debugPort);
    ws = cdp.ws;

    const consoleErrors = [];
    const pageExceptions = [];

    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const text = (p.args || []).map(a => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      pageExceptions.push(p.exceptionDetails?.text || JSON.stringify(p.exceptionDetails));
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry && p.entry.level === 'error') {
        consoleErrors.push(p.entry.text || 'Log error');
      }
    });

    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Log.enable');

    const home = `http://127.0.0.1:${port}/index.html`;
    if (process.env.MV_ROOKERY) {
      const { playRookery } = await import('./journey.mjs');
      await playRookery(cdp,home+'?preview',process.env.MV_ROOKERY);
      assert(!pageExceptions.length && !consoleErrors.length,
        'Rookery errors: '+JSON.stringify({pageExceptions,consoleErrors}));
      return;
    }
    // Exercise sequential unlocks before even visiting local free select.
    if (process.env.MV_FINAL_PREVIEW || process.env.MV_JOURNEY) {
      const { playJourney } = await import('./journey.mjs');
      const preview = !!process.env.MV_FINAL_PREVIEW;
      await playJourney(cdp, new URL(preview?'/?preview':'/?journey', home).href, process.env.MV_FINAL_PREVIEW||process.env.MV_JOURNEY,preview);
      assert(!pageExceptions.length && !consoleErrors.length,
        'Journey errors: ' + JSON.stringify({pageExceptions, consoleErrors}));
      return;
    }
    await cdp.send('Page.navigate', { url: home + '?preview' });
    for (let i=0; i<60; i++) {
      if (await cdp.evalJs("!!document.querySelector('#level-modal.active .level-card')")) break;
      await delay(100);
    }
    const last = await cdp.evalJs(`(() => {
      const cards = document.querySelectorAll('#level-modal.active .level-card:enabled');
      if (cards.length !== 10) return -1;
      cards[9].click();
      return window.gameInstance.currentLevel?.id;
    })()`);
    assert(last === 10, 'Local preview must open chapter ten from a fresh profile');
    await cdp.send('Page.navigate', { url: home + '?journey' });

    // Wait for gameInstance + initial backdrop level
    let ready = false;
    for (let i = 0; i < 60; i++) {
      ready = await cdp.evalJs('Boolean(location.search === "?journey" && window.gameInstance && window.gameInstance.builder && window.gameInstance.renderer)');
      if (ready) break;
      await delay(100);
    }
    assert(ready, 'Game failed to initialize on title screen');

    // a. Title screen state + sequential chapter lock check
    const titleState = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const bg = document.getElementById('bg-gradient');
      const cards = [...document.querySelectorAll('#level-grid .level-card')];
      return {
        isOnTitle: g.isOnTitleScreen,
        titleActive: document.getElementById('title-screen')?.classList.contains('active'),
        hudHidden: document.getElementById('ui-overlay')?.classList.contains('hidden-hud'),
        bgStyle: bg ? bg.style.background : '',
        card1Locked: cards[0]?.classList.contains('locked'),
        card2Locked: cards[1]?.classList.contains('locked') && cards[1]?.disabled
      };
    })()`);
    assert(titleState.isOnTitle === true, 'Expected isOnTitleScreen === true');
    assert(titleState.titleActive === true, 'Expected #title-screen to have .active');
    assert(titleState.hudHidden === true, 'Expected #ui-overlay to have .hidden-hud');
    assert(titleState.bgStyle && titleState.bgStyle.includes('gradient'), 'Expected #bg-gradient background');
    assert(titleState.card1Locked === false, 'Expected chapter 1 unlocked on fresh start');
    assert(titleState.card2Locked === true, 'Expected chapter 2 locked on fresh start');

    // b. Journey start + curtain
    const curtainShown = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.startJourney({ reset: false, levelId: 1 });
      return {
        curtainVisible: document.getElementById('chapter-curtain')?.classList.contains('visible'),
        curtainActive: g.curtainActive,
        inputLocked: g.inputLocked
      };
    })()`);
    assert(curtainShown.curtainVisible === true, 'Expected #chapter-curtain.visible');
    assert(curtainShown.curtainActive === true, 'Expected curtainActive === true');
    assert(curtainShown.inputLocked === true, 'Expected inputLocked === true during curtain');

    // A player must first dismiss the curtain. A real keypress also wakes
    // Web Audio on browsers that require activation. Keep the programmatic
    // path for isolated render runs and the explicit cold-device stress test.
    const coldTap = !!process.env.MV_COLD_TAP;
    if (coldTap || process.env.MV_VIEWS || process.env.MV_BENCH || process.env.MV_PLAYBENCH || process.env.MV_INTERRUPTS) {
      await cdp.evalJs('window.gameInstance.dismissCurtain()');
    } else {
      for (const type of ['keyDown','keyUp']) {
        await cdp.send('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter'});
      }
    }
    const curtainDismissed = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      return {
        curtainVisible: document.getElementById('chapter-curtain')?.classList.contains('visible'),
        curtainActive: g.curtainActive,
        inputLocked: g.inputLocked,
        hudHidden: document.getElementById('ui-overlay')?.classList.contains('hidden-hud')
      };
    })()`);
    assert(curtainDismissed.curtainVisible === false, 'Expected curtain hidden after dismiss');
    assert(curtainDismissed.curtainActive === false, 'Expected curtainActive === false');
    assert(curtainDismissed.inputLocked === false, 'Expected inputLocked === false after dismiss');
    assert(curtainDismissed.hudHidden === false, 'Expected HUD visible after dismiss');

    if (process.env.MV_INTERRUPTS) {
      const { interruptInputs } = await import('./interruptions.mjs');
      await interruptInputs(cdp,process.env.MV_INTERRUPTS);
      assert(!pageExceptions.length && !consoleErrors.length,
        'Interruption errors: ' + JSON.stringify({pageExceptions, consoleErrors}));
      return;
    }
    if (process.env.MV_PLAYBENCH) {
      const { playBenchmark } = await import('./benchmark.mjs');
      await playBenchmark(cdp, process.env.MV_PLAYBENCH);
      assert(!pageExceptions.length && !consoleErrors.length,
        'Gameplay errors: ' + JSON.stringify({pageExceptions, consoleErrors}));
      return;
    }
    if (process.env.MV_BENCH) {
      const { benchmark } = await import('./benchmark.mjs');
      await benchmark(cdp, process.env.MV_BENCH);
      return;
    }

    if (process.env.MV_VIEWS) {
      const { captureViews } = await import("./visual.mjs");
      await captureViews(cdp, process.env.MV_VIEWS);
      assert(!pageExceptions.length && !consoleErrors.length,
        'Visual test errors: ' + JSON.stringify({pageExceptions, consoleErrors}));
      return;
    }

    // Render the actual attack envelopes without requiring a speaker or changing system audio.
    const peaks = await cdp.evalJs(`(async () => {
      const live = window.gameInstance.levelFlow.sound;
      const peaks = [];
      for (const cue of ['playPathTap','playDetent','playStep','playTotemMove','playActTransition','playCrowSquawk']) {
        for (const muted of [false, true]) {
          const sound = new live.constructor();
          const ctx = new OfflineAudioContext(1, 13230, 44100);
          sound.ctx = ctx;
          // Crow calls use the wet bus exclusively. Exercise both buses.
          sound.muted = false;
          sound.setupAudioGraph();
          sound.pendingAmbient = null;
          sound.muted = muted;
          sound[cue](1);
          const samples = (await ctx.startRendering()).getChannelData(0);
          peaks.push(samples.reduce((max,v) => Math.max(max,Math.abs(v)), 0));
        }
      }
      return peaks;
    })()`);
    assert(peaks.every((p,i) => i % 2 ? p === 0 : p > (i===10 ? .001 : .03) && p < 1), 'Invalid cue peaks: ' + peaks);

    // c. Load all 10 levels (1..10) and check geometry stability
    const geoCounts = [];
    for (let id = 1; id <= 10; id++) {
      const info = await cdp.evalJs(`(() => {
        const g = window.gameInstance;
        g.loadLevel(${id}, { showCurtain: false });
        return {
          levelId: g.currentLevel?.id,
          clips: (g.clipReport || []).length,
          nodeCount: g.builder?.graph?.nodes?.size || 0,
          idaTile: g.ida?.currentTileId,
          startTile: g.levelRuntime?.startNodeId,
          geometries: g.renderer.info.memory.geometries
        };
      })()`);
      assert(info.levelId === id, `Level ${id}: wrong currentLevel.id=${info.levelId}`);
      assert(info.clips === 0, `Level ${id}: expected 0 clipReport issues, got ${info.clips}`);
      assert(info.nodeCount > 0, `Level ${id}: expected non-empty graph`);
      assert(info.idaTile === info.startTile, `Level ${id}: Ida not placed at startNodeId`);
      geoCounts.push(info.geometries);
    }

    const cycleGeos = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.loadLevel(1, { showCurtain: false });
      return g.renderer.info.memory.geometries;
    })()`);
    assert(cycleGeos <= geoCounts[0] + 15, `Expected geometries to stay bounded (${cycleGeos} vs initial ${geoCounts[0]})`);

    // d. Walk interaction on Level 1 via real CDP mouse click
    await cdp.evalJs("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))");
    await delay(550);
    const walkTarget = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const fromId = g.ida.currentTileId;
      const node = g.builder.graph.nodes.get(fromId);
      for (const nbId of node.neighbors) {
        if (g.builder.graph.isPortal(fromId, nbId)) continue;
        const nb = g.builder.graph.nodes.get(nbId);
        if (nb && g.builder.graph.isNodeActive(nb)) {
          const sc = g.worldToScreen(nb.position);
          return { fromId, targetId: nbId, x: sc.x, y: sc.y };
        }
      }
      return null;
    })()`);
    assert(walkTarget !== null, 'Expected a walkable neighbor from startNodeId in Level 1');
    const lastTap = await cdp.evalJs('window.gameInstance.levelFlow.sound._lastTap ?? null');
    const audioBefore = await cdp.evalJs('window.gameInstance.levelFlow.sound.ctx?.state ?? null');
    assert(coldTap ? audioBefore !== 'running' : audioBefore === 'running',
      'Unexpected audio state before path click: '+audioBefore);
    if (coldTap) await cdp.evalJs(`(()=>{
      const s = window.gameInstance.levelFlow.sound;
      const log = window.coldTrace = [];
      let start;
      const sample = tag => {
        const c = s.ctx || s.preparedContext;
        log.push([tag,Math.round(performance.now()-start),c?.state,c?.currentTime,
          !!s.readyContext,!!s.resuming,!!s.pendingTap,s._lastTap]);
      };
      window.addEventListener('pointerdown',()=>{
        start = performance.now();
        sample('contact');
      },{capture:true,once:true});
      window.addEventListener('pointerdown',()=>{
        sample('init');
        s.ctx?.addEventListener('statechange',()=>sample('device'),{once:true});
      },{once:true});
      window.addEventListener('pointerup',()=>{
        sample('tap');
        const frame = () => {
          sample('frame');
          if (s.resuming && log.length<20) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      },{once:true});
    })()`);

    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: walkTarget.x, y: walkTarget.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: walkTarget.x, y: walkTarget.y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: walkTarget.x, y: walkTarget.y, button: 'left', clickCount: 1 });

    let walked = false;
    for (let i = 0; i < 40; i++) {
      await delay(100);
      const st = await cdp.evalJs(`(() => {
        const g = window.gameInstance;
        return { tile: g.ida.currentTileId, moving: g.ida.isMoving, steps: g._levelSteps };
      })()`);
      if (st.tile === walkTarget.targetId && !st.moving && st.steps >= 1) {
        walked = true;
        break;
      }
    }
    assert(walked, `Expected Ida to walk to ${walkTarget.targetId} and record _levelSteps >= 1`);

    const audioTap = await cdp.evalJs(`(() => {
      const s = window.gameInstance.levelFlow.sound;
      return { state:s.ctx?.state, clock:s.ctx?.currentTime, tap:s._lastTap };
    })()`);
    if (coldTap) console.log('cold audio [event, elapsedMs, state, audioTime, prepared, resuming, pending, playedAt]',
      JSON.stringify(await cdp.evalJs('window.coldTrace')));
    assert(Number.isFinite(audioTap.tap) && audioTap.tap !== lastTap && audioTap.state === 'running',
      'Path click should trigger the audio cue: ' + JSON.stringify(audioTap));

    // e. Mechanism interaction on Level 1: click must NOT trigger; real CDP drag must rotate
    const handleTarget = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      for (const p of g.builder.pickers) {
        if (p.kind !== 'handle') continue;
        const m = p.mechanism;
        if (!m || m.locked || m._handleHidden || !p.object.visible) continue;
        const wp = new THREE.Vector3();
        p.object.getWorldPosition(wp);
        const sc = g.worldToScreen(wp);
        return { id: m.id, x: sc.x, y: sc.y, stepBefore: m.stepIndex };
      }
      return null;
    })()`);
    assert(handleTarget !== null, 'Expected an unlocked visible mechanism handle in Level 1');

    // Click without dragging must not trigger mechanism
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handleTarget.x, y: handleTarget.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: handleTarget.x, y: handleTarget.y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: handleTarget.x, y: handleTarget.y, button: 'left', clickCount: 1 });
    await delay(150);
    const afterClick = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const m = g.builder.mechanisms.find(x => x.id === '${handleTarget.id}');
      return { step: m?.stepIndex, interactions: g._levelInteractions };
    })()`);
    assert(afterClick.step === handleTarget.stepBefore, `Expected click-only NOT to trigger ${handleTarget.id}, got step ${afterClick.step}`);
    assert(afterClick.interactions === 0, `Expected 0 interactions after click-only on handle, got ${afterClick.interactions}`);

    // Drag handle to rotate mechanism
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: handleTarget.x, y: handleTarget.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: handleTarget.x, y: handleTarget.y, button: 'left', clickCount: 1 });
    for (let step = 1; step <= 6; step++) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: handleTarget.x + step * 8,
        y: handleTarget.y - step * 3,
        buttons: 1
      });
      await delay(20);
    }
    assert(await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g._onFrame(1, .016);
      return !!g.input.gesture?.snap && !document.querySelector('.snap-ring')
        && !g.container.textContent.trim();
    })()`), 'Expected a latched stop without an overlay');
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: handleTarget.x + 48,
      y: handleTarget.y - 18,
      button: 'left',
      clickCount: 1
    });
    await delay(500);
    const afterDrag = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const m = g.builder.mechanisms.find(x => x.id === '${handleTarget.id}');
      return { step: m?.stepIndex, interactions: g._levelInteractions };
    })()`);
    assert(afterDrag.step !== handleTarget.stepBefore, `Expected ${handleTarget.id} stepIndex to change after drag (stayed ${afterDrag.step})`);
    assert(afterDrag.interactions >= 1, `Expected _levelInteractions >= 1 after dragging mechanism, got ${afterDrag.interactions}`);

    // f. Act transition + rapid level switch safety
    const rapidCheck = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.loadLevel(2, { showCurtain: false });
      const initialAct = g.activeAct;
      const act2Doors = g.builder.portalDoors.filter(d => d.act === 2);
      const entryNodeId = act2Doors[0] ? act2Doors[0].tileId : g.ida.currentTileId;
      g.transitionAct({ fromAct: 1, toAct: 2, entryNodeId });
      g.loadLevel(3, { showCurtain: false });
      return { initialAct, immediateLevel: g.currentLevel?.id };
    })()`);
    assert(rapidCheck.initialAct === 1, `Expected Level 2 initialAct === 1, got ${rapidCheck.initialAct}`);
    assert(rapidCheck.immediateLevel === 3, 'Expected rapid switch to Level 3');
    await delay(600);
    const postRapid = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      return { levelId: g.currentLevel?.id, activeAct: g.activeAct, inputLocked: g.inputLocked };
    })()`);
    assert(postRapid.levelId === 3, `Expected Level 3 to remain loaded after interrupted transition, got ${postRapid.levelId}`);
    assert(postRapid.activeAct === 0, `Expected Level 3 activeAct === 0, got ${postRapid.activeAct}`);

    // g. Diegetic scene rotation (no orbit buttons) + stable zoom + dial orientation + walk-across-seam on Chapter 4
    const orbitCheck = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g.loadLevel(1, { showCurtain: false });
      const noButtons = document.getElementById('orbit-controls') === null;
      const ch1HintRot = document.getElementById('hint-panel')?.dataset.rotatable;
      g.loadLevel(4, { showCurtain: false });
      const ch4HintRot = document.getElementById('hint-panel')?.dataset.rotatable;
      const blockedInView0 = g.builder.graph.findPath('start', 'a') === null;
      return {
        noButtons,
        ch1HintRot,
        ch4HintRot,
        viewBefore: g.cameraRig.viewIndex,
        blockedInView0
      };
    })()`);
    assert(orbitCheck.noButtons === true, 'Expected #orbit-controls buttons to be removed');
    assert(orbitCheck.ch1HintRot === 'false', 'Expected hint-panel data-rotatable="false" on Chapter 1');
    assert(orbitCheck.ch4HintRot === 'true', 'Expected hint-panel data-rotatable="true" on Chapter 4');
    assert(orbitCheck.viewBefore === 0, 'Expected Chapter 4 initial viewIndex === 0');
    assert(orbitCheck.blockedInView0 === true, 'Expected Chapter 4 route start->a blocked in View 0');
    // loadLevel starts 5% wider and eases into the settled frame over 520 ms.
    // Compare settled views so the entrance animation cannot skew the baseline.
    let zoomBefore = null;
    for (let i = 0; i < 40 && zoomBefore === null; i++) {
      await delay(100);
      zoomBefore = await cdp.evalJs('window.gameInstance.cameraRig._camTween ? null : window.gameInstance.camera.zoom');
    }
    assert(zoomBefore > 0, 'Expected Chapter 4 entrance camera tween to finish');
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 220, y: 420 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 220, y: 420, button: 'left', clickCount: 1 });
    for (let step = 1; step <= 10; step++) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: 220 + step * 20,
        y: 420,
        buttons: 1
      });
      await delay(20);
    }
    assert(await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      g._onFrame(1, .016);
      return !!g.input.gesture?.snap && !document.querySelector('.snap-ring')
        && !g.container.textContent.trim();
    })()`), 'Expected a latched stop without an overlay');
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 420, y: 420, button: 'left', clickCount: 1 });
    await delay(750);
    const orbitAfter = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const posA = g.builder.graph.pos('a');
      const sc = posA ? g.worldToScreen(posA) : { x: 0, y: 0 };
      const topArm = g.builder.mechanisms.find(m => m.id === 'top_arm');
      return {
        viewAfter: g.cameraRig.viewIndex,
        zoomAfter: g.camera.zoom,
        unblockedInView1: g.builder.graph.findPath('start', 'a') !== null,
        topArmSpinY: topArm && topArm.spin ? topArm.spin.rotation.y : 0,
        ax: sc.x,
        ay: sc.y
      };
    })()`);
    assert(orbitAfter.viewAfter === 1, `Expected Chapter 4 viewIndex === 1 after dragging scene, got ${orbitAfter.viewAfter}`);
    assert(orbitAfter.unblockedInView1 === true, 'Expected Chapter 4 route start->a unblocked after rotating to View 1');
    assert(Math.abs(orbitAfter.zoomAfter - zoomBefore) / zoomBefore < 0.05,
      `Expected constant zoom on View 0 -> View 1 (${zoomBefore.toFixed(3)} vs ${orbitAfter.zoomAfter.toFixed(3)})`);
    assert(Math.abs(orbitAfter.topArmSpinY + Math.PI / 2) < 0.05,
      `Expected top_arm dial spin.rotation.y to orient toward View 1 (-pi/2), got ${orbitAfter.topArmSpinY}`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: orbitAfter.ax, y: orbitAfter.ay });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: orbitAfter.ax, y: orbitAfter.ay, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: orbitAfter.ax, y: orbitAfter.ay, button: 'left', clickCount: 1 });
    let seamWalked = false;
    for (let i = 0; i < 40; i++) {
      await delay(100);
      const st = await cdp.evalJs('({ tile: window.gameInstance.ida.currentTileId, moving: window.gameInstance.ida.isMoving })');
      if (st.tile === 'a' && !st.moving) { seamWalked = true; break; }
    }
    assert(seamWalked, 'Expected Ida to walk across Chapter 4 View 1 optical seam onto tile a');

    // h. CustomEvents contract
    const eventsResult = await cdp.evalJs(`(() => {
      const g = window.gameInstance;
      const seen = { levelChanged: null, titleScreenShown: null };
      const onLc = (e) => { seen.levelChanged = e.detail; };
      const onTs = (e) => { seen.titleScreenShown = e.detail; };
      window.addEventListener('levelChanged', onLc);
      window.addEventListener('titleScreenShown', onTs);
      g.loadLevel(1, { showCurtain: false });
      g.showTitleScreen({ loadBackdrop: false });
      window.removeEventListener('levelChanged', onLc);
      window.removeEventListener('titleScreenShown', onTs);
      return seen;
    })()`);
    assert(eventsResult.levelChanged && eventsResult.levelChanged.levelId === 1 && eventsResult.levelChanged.total === 10, 'Expected levelChanged detail { levelId: 1, total: 10 }');
    assert(eventsResult.titleScreenShown && eventsResult.titleScreenShown.summary && Array.isArray(eventsResult.titleScreenShown.summary.levels), 'Expected titleScreenShown detail.summary.levels');

    // i. Frozen LevelContext contract
    const ctxCheck = await cdp.evalJs(`(async () => {
      const { createLevelContext } = await import('/src/systems/LevelFlow.js');
      const ctx = createLevelContext({
        effects: { spawnPulse: () => {} },
        occupies: () => false,
        walking: () => false,
        cameraRig: { reframe: () => {}, shiftAtmosphere: () => {}, getViewIndex: () => 0 },
        acts: { transition: () => {} }
      });
      return { frozen: Object.isFrozen(ctx), keys: Object.keys(ctx) };
    })()`);
    assert(ctxCheck.frozen === true, 'Expected createLevelContext to return a frozen object');
    assert(
      JSON.stringify(ctxCheck.keys) === JSON.stringify(['occupies', 'walking', 'spawnPulse', 'reframe', 'shiftAtmosphere', 'transitionAct', 'getViewIndex']),
      `Unexpected LevelContext keys: ${JSON.stringify(ctxCheck.keys)}`
    );

    assert(consoleErrors.length === 0, `Console errors observed: ${consoleErrors.join('; ')}`);
    assert(pageExceptions.length === 0, `Page exceptions observed: ${pageExceptions.join('; ')}`);

    console.log(`smoke ok: 10/10 levels, walk(${walkTarget.targetId}), mech(${handleTarget.id}), rapid act switch, events, frozen ctx, geometries(${geoCounts[0]}->${cycleGeos}), 0 errors`);
  } finally {
    if (ws) {
      try { ws.close(); } catch {}
    }
    if (proc) {
      await new Promise((resolve) => {
        if (proc.exitCode !== null || proc.killed) return resolve();
        const timer = setTimeout(resolve, 1500);
        proc.once('exit', () => { clearTimeout(timer); resolve(); });
        try { proc.kill('SIGKILL'); } catch { clearTimeout(timer); resolve(); }
      });
    }
    server.close();
    try {
      rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    } catch {}
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
