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
  const touch = (type,p) => send('Input.dispatchTouchEvent',{type,touchPoints:p?[{...p,id:1}]:[]});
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
    if (id===2) {
      await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
      // At 390x844 these are the top lip, axle and outward face of the raised
      // bridge. Its walkable side faces away, with an active door just left.
      for (const [x,y] of [[169,523],[151,550],[168,532]]) {
        await touch('touchStart',{x,y});
        await poll('g.input.gesture?.pendingTap?.userData.tileId==="a2_db"');
        await touch('touchEnd');
        await idle();
        assert.equal(await read('g.ida.currentTileId'),'a2_entry');
        await poll('g.tapRipple.visible && !g.highlight.visible');
        const facing = await read('new THREE.Vector3(0,1,0).applyQuaternion(g.tapRipple.quaternion).dot(g.cameraRig.getCamDir())');
        assert.ok(facing>0,'Feedback hidden behind the folded bridge');
        const radius = await read('g.tapRipple.scale.x');
        await poll('g.tapRipple.visible && g.tapRipple.scale.x<'+radius);
      }
      await shot('gate-closed');
      await poll('!g.tapRipple.visible');
      const door = await read('g.worldToScreen(g.builder.graph.pos("a2_amber_a"))');
      await touch('touchStart',door);
      await touch('touchEnd');
      await poll('g.tapRipple.visible');
      const radius = await read('g.tapRipple.scale.x');
      await poll('g.tapRipple.visible && g.tapRipple.scale.x>'+radius);
      await poll('g.ida.currentTileId==="a2_amber_b" && !g.ida.isMoving');
      await shot('gate-door');
      await send('Emulation.setTouchEmulationEnabled',{enabled:false});
      console.log('closed bridge intercepted three taps, adjacent door crossed');
    }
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

  // Browser hit testing, including the HTML controls, on a short touch screen.
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  await size(568,320);
  await fixture(7);
  await read('g.levelRuntime.onEnterNode("act_portal"),true');
  const ferry = 'g.builder.mechanisms.find(m=>m.id==="totem2_ferry")';
  await poll('g.activeAct===2 && !g.inputLocked && !'+ferry+'.locked');
  const berths = await read(ferry+'.stations.map(p=>g.worldToScreen(p))');
  async function tow(stops,expect,extra=0,cancel=false) {
    const from = await read(ferry+'.index');
    let p = berths[from];
    await touch('touchStart',p);
    for (const stop of stops) {
      const dx = berths[stop].x-p.x, dy = berths[stop].y-p.y;
      const scale = 1+extra/Math.hypot(dx,dy);
      for (let j=1;j<=12;j++) {
        await touch('touchMove',{x:p.x+dx*scale*j/12,y:p.y+dy*scale*j/12});
      }
      p = berths[stop];
    }
    assert.ok(await read(ferry+'.dragging'));
    await shot('canal-'+from+'-'+expect);
    await touch(cancel ? 'touchCancel' : 'touchEnd');
    await idle();
    assert.equal(await read(ferry+'.index'),expect,'Canal '+[from,stops,extra,cancel]);
    assert.equal(await read('g.ida.currentTileId'),'totem2_top');
    assert.ok(await read('g.ida.group.position.distanceTo(g.builder.graph.pos("totem2_top"))<.01'));
  }
  await touch('touchStart',berths[0]);
  await touch('touchEnd');
  await poll('g.ida.currentTileId==="totem2_top" && !g.ida.isMoving');
  await tow([1,3],3);
  await tow([1],1,14);
  await tow([2],1,0,true);
  await tow([2],2);
  await tow([3],3);
  await shot('canal-arrived');
  console.log('touch turn, middle stop, cancellation and straight crossing ok');

  await size(667,375);
  await fixture(10);
  await read('g.levelRuntime.onEnterNode("act1_portal"),true');
  await poll('g.activeAct===2 && !g.inputLocked');
  assert.equal(await read('g.levelFlow.isRotatable()'),false);
  const bar = 'g.builder.mechanisms.find(m=>m.id==="cloud_turn")';
  const pivot = await read('g.worldToScreen('+bar+'.handle.getWorldPosition(new THREE.Vector3()))');
  await touch('touchStart',pivot);
  await poll('g.input.gesture?.mechanism?.id==="cloud_turn"');
  for(let i=1;i<=9;i++) await touch('touchMove',{x:pivot.x+10*i,y:pivot.y});
  await touch('touchEnd');
  await idle();
  assert.equal(await read(bar+'.stepIndex%2'),1);
  await shot('cloud-turn-touch');

  await size(430,430);
  await poll('document.querySelector("#btn-tools").offsetWidth>0');
  await shot('tools-base');
  const button = async id => {
    // Wait for the compositor to receive the new hit regions after relayout.
    await evalJs('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))');
    const p = await read(`(()=>{const el=document.getElementById('${id}');
      const {left,top,width,height}=el.getBoundingClientRect();
      const x=left+width/2,y=top+height/2;
      return el.contains(document.elementFromPoint(x,y)) ? {x,y} : null})()`);
    assert.ok(p,'Hidden control '+id);
    await touch('touchStart',p);
    await touch('touchEnd');
  };
  await button('btn-tools');
  await poll('document.querySelector("#btn-mute").offsetWidth>0');
  await shot('tools-open');
  const muted = await read('g.levelFlow.sound.muted');
  await button('btn-mute');
  await poll('document.querySelector("#btn-mute").offsetWidth===0');
  assert.equal(await read('g.levelFlow.sound.muted'),!muted);
  await button('btn-tools');
  await poll('document.querySelector("#btn-menu").offsetWidth>0');
  await touch('touchStart',{x:20,y:340});
  await touch('touchEnd');
  await poll('document.querySelector("#btn-menu").offsetWidth===0');
  await shot('tools-closed');
  const menuPoint = await read(`(()=>{const r=document.getElementById('btn-tools').getBoundingClientRect();
    return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  for (const cancel of [true,false]) {
    await touch('touchStart',menuPoint);
    if (!cancel) await touch('touchMove',{x:menuPoint.x+90,y:menuPoint.y});
    await touch(cancel ? 'touchCancel' : 'touchEnd');
    await wait(150);
    assert.equal(await read('document.getElementById("btn-tools").getAttribute("aria-expanded")'),'false');
  }
  console.log('shuttle clear of home, compact menu, mute and outside dismissal ok');
}
