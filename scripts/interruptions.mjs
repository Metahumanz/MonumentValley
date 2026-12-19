// Destructive input tests on isolated chapters. Unlike the journey test,
// load each fixture directly, then interrupt live Chrome gestures and tweens.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

export async function interruptInputs(cdp,dir) {
  mkdirSync(dir,{recursive:true});
  const {send,evalJs} = cdp;
  const read = expr => evalJs('((g)=>('+expr+'))(window.gameInstance)');
  const shot = async name => {
    const {data} = await send('Page.captureScreenshot');
    writeFileSync(join(dir,name+'.png'),Buffer.from(data,'base64'));
  };
  const size = (width,height) => send('Emulation.setDeviceMetricsOverride',
    {width,height,deviceScaleFactor:1,mobile:false});
  const mouse = (type,x,y,buttons) => send('Input.dispatchMouseEvent',
    {type,x,y,buttons,button:'left',clickCount:1});
  const press = (x,y) => mouse('mousePressed',x,y,1);
  const release = (x,y) => mouse('mouseReleased',x,y,0);
  const tap = async name => {
    const {x,y} = await read('g.worldToScreen(g.builder.graph.pos('+JSON.stringify(name)+'))');
    await press(x,y);
    await release(x,y);
  };
  const drag = async(x,y,dx) => {
    await press(x,y);
    for (let i=1;i<=6;i++) await mouse('mouseMoved',x+dx*i/6,y,1);
  };
  const key = async (key,code) => {
    for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,code});
  };
  const poll = async expr => {
    for(let i=0;i<160;i++) {
      if (await read(expr)) return;
      await wait(40);
    }
    throw Error('Expected '+expr);
  };
  const idle = () => poll('!g.inputLocked && !g.ida.isMoving && !g.input.gesture && !g.cameraRig.isOrbiting && !g.builder.mechanisms.some(m=>m.inTransit)');
  const fixture = async id => {
    await read('g.loadLevel('+id+',{showCurtain:false}),true');
    await wait(700);
    await idle();
  };
  const corner = 'g.builder.mechanisms.find(m=>m.id==="corner_arm")';
  const hold = async () => {
    const {x,y}=await read('g.worldToScreen('+corner+'.handle.getWorldPosition(new THREE.Vector3()))');
    await drag(x,y,90);
    assert.ok(await read(corner+'.dragging'));
    return () => release(x+90,y);
  };
  await fixture(1);
  const initial = await read(corner+'.stepIndex');
  // Cover the original page with an actual second tab while holding a crank.
  const up = await hold();
  const {targetId} = await send('Target.createTarget',{url:'about:blank'});
  try {
    await send('Target.activateTarget',{targetId});
    await poll('document.hidden || !document.hasFocus()');
    console.log('covered tab [hidden, focused]',await read('[document.hidden,document.hasFocus()]'));
  } finally {
    await send('Target.closeTarget',{targetId});
    await send('Page.bringToFront');
  }
  await up();
  await idle();
  assert.equal(await read(corner+'.stepIndex'),initial);
  assert.equal(await read('g.stats.interactions'),0);
  const upOnResize = await hold();
  await size(390,844);
  await poll('innerWidth===390 && !g.input.gesture');
  await upOnResize();
  await idle();
  assert.equal(await read(corner+'.stepIndex'),initial);
  assert.equal(await read('g.stats.interactions'),0);
  await shot('cancel');
  await size(844,390);
  await wait(150);
  const snap = await hold();
  await snap();
  assert.ok(await read(corner+'.inTransit'));
  await key('r','KeyR');
  await poll('g.curtainActive');
  await key('Enter','Enter');
  await wait(700);
  await idle();
  assert.equal(await read(corner+'.stepIndex'),initial);
  assert.equal(await read('g.stats.interactions'),0);
  await shot('restart');
  console.log('cancel, resize and restart during snap ok');

  // A second stroke during a snap must not take two detents or leave
  // the mechanism permanently busy. A new tap can still redirect a walk.
  const first = await hold();
  await first();
  const at = await read('g.worldToScreen('+corner+'.handle.getWorldPosition(new THREE.Vector3()))');
  assert.ok(await read(corner+'.inTransit'));
  await drag(at.x,at.y,94);
  await release(at.x+94,at.y);
  await idle();
  assert.equal(await read(corner+'.stepIndex'),(initial+1)%4);
  assert.equal(await read('g.stats.interactions'),1);
  const second = await hold();
  await second();
  await idle();
  assert.equal(await read('g.stats.interactions'),2);
  await tap('plate1');
  await poll('g.ida.isMoving && g.ida.currentTileId==="start_b"');
  await tap('start');
  await idle();
  assert.equal(await read('g.ida.currentTileId'),'start');
  assert.ok(await read('g.stats.steps>=2'));
  await shot('redirect');
  console.log('overlapping strokes and redirect on stairs ok');

  await fixture(4);
  await drag(20,110,184);
  await release(204,110);
  assert.ok(await read('!!g.cameraRig._orbitTween'));
  await size(390,844);
  await idle();
  assert.equal(await read('g.cameraRig.viewIndex'),1);
  await poll('g.renderer.domElement.clientWidth===390 && g.renderer.domElement.clientHeight===844');
  const zoomError = await read(`(()=>{
    const r=g.cameraRig, f=r.computeStableFrame(g.builder,0,g.levelRuntime.frame);
    return Math.abs(r.camera.zoom-(r.camera.top-r.camera.bottom)/f.zoom);
  })()`);
  assert.ok(zoomError<.001,'Old camera pose after resize '+zoomError);
  await shot('turned');
  await drag(370,110,-184);
  await release(186,110);
  await idle();
  assert.equal(await read('g.cameraRig.viewIndex'),0);
  console.log('orbit recovered after resize');

  for (const id of [2,8,9,10]) {
    await size(844,390);
    await fixture(id);
    const portal = id===10 ? 'act1_portal' : 'act_portal';
    await read(`g.ida.currentTileId="${portal}",g.ida.group.position.copy(g.builder.graph.pos("${portal}")),g.levelRuntime.onEnterNode("${portal}"),true`);
    await poll('g.inputLocked && g.builder.acts.get(2).group.visible');
    await wait(420);
    await size(390,844);
    await drag(35,340,146);
    await release(181,340);
    await press(195,422);
    await release(195,422);
    assert.ok(await read('g.inputLocked && !g.input.gesture'));
    await shot(id+'-moving');
    await idle();
    await wait(900);
    await shot(id+'-landed');
    assert.equal(await read('g.activeAct'),2);
    assert.equal(await read('g.stats.interactions'),0);
    const error = await read(`(()=>{
      const r=g.cameraRig, f=r.computeStableFrame(g.builder,2,g.levelRuntime.frame,0);
      return [r.cameraTarget.distanceTo(f.target),Math.abs(r.camera.zoom-(r.camera.top-r.camera.bottom)/f.zoom)];
    })()`);
    assert.ok(error.every(x=>x<.001),'Bad landing '+id+' '+error);
    console.log('chapter',id,'boundary input ignored, portrait fit error',error);
  }

  // Leave a carrier mid-flight. No delayed callback may land the old
  // passenger or change the restarted chapter several seconds later.
  await fixture(8);
  await read('g.levelRuntime.onEnterNode("act_portal"),true');
  await poll('g.inputLocked && !!g.cameraRig.crossing');
  await key('r','KeyR');
  await poll('g.curtainActive');
  await key('Enter','Enter');
  await wait(3500);
  await idle();
  assert.equal(await read('g.activeAct'),1);
  assert.ok(await read('!g.cameraRig.crossing && g.ida.currentTileId===g.levelRuntime.startNodeId'));
  await shot('restarted-during-crossing');
  console.log('restart during crossing ok');
}
