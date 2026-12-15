import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Run inside the smoke browser's disposable profile, with the normal RAF paused.
export async function captureViews(cdp, dir) {
  mkdirSync(dir, { recursive: true });
  await cdp.evalJs('window.gameInstance.loop.stop(); true');
  if (process.env.MV_WALK) return captureStride(cdp, dir);
  await cdp.evalJs('window.gameInstance._handleResize(960, 540); true');
  for (let id = 1; id <= 10; id++) {
    if (process.env.MV_CHAPTERS && !process.env.MV_CHAPTERS.split(',').includes(String(id))) continue;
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
