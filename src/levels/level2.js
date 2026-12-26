import { followDrive, retractingPier } from './crossings.js';
// Level 2 · 秘境双门 — The Portal Sanctuary
// Two-act Monument Valley chapter featuring Portal Doorways & a Dual-Deck Slider:
//   Act I (外渠水阁): Slide the dual-deck stone block across the canal, traverse
//     Portal A -> B, unlock the upper pivot bridge, align the upper deck to reach
//     the Inner Sanctuary Portal!
//   Act II (碧玉内殿): Stepping through transitions into the Jade Cloister with
//     paired Amber & Cyan Portals, a hinged drawbridge, and a cloister lift.

import {
  dome, minaret, pillar, lantern, pressurePlate, portalDoor, goalAltar, cypress, water, lotusBeacon,
  dotRailGrip, steppedPlinthLift
} from '../core/props.js';
import { Rotator, Elevator, HingedBridge } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level2 = {
  id: 2,
  title: '第二章 · 双门回廊',
  subtitle: 'The Cloister',
  description: '两扇门之间，能望见同一条水渠。',
  theme: {
    grip: 'petal',
    masonry: 'tide', shadow: 0x285f70, breeze: 1.15,
    skyTop: '#dff3ee', skyBottom: '#9fd9d0', accent: '#0f8f83',
    haze: '#c7ece5', hazeAmount: 0.16
  },
  ambientFreq: 164.81,
  ambientMode: 'major',

  build(b, ctx) {
    b.pal('jade', 0x64b3a8, { top: 0xa9e0d6, lit: 0x64b3a8, shade: 0x459184, core: 0x2f6d63 });
    b.pal('teak', 0xb07d5a, { top: 0xe0b48c, lit: 0xb07d5a, shade: 0x8a5f41, core: 0x66432c });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deepjade', 0x4d9187, { top: 0x7fc0b5, lit: 0x4d9187, shade: 0x376e66, core: 0x27524c });

    const jade = b.get('jade'), teak = b.get('teak'), gold = b.get('gold');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const banks = b.terrain({ name: 'banks', palette: 'jade', baseY: -7, act: 1 });

    // ---- 1. Lower West Quay (y = 0, z = 3)
    const start = banks.cell(0, 0, 3, { id: 'start' });
    const lowW = banks.cell(1,0,3,{id:'low_w'});
    banks.cell(-1, 0, 3, { walkable: false });

    // ---- 2. Lower East Portal Island (y = 0, z = 3 -> 2)
    const lowE = banks.cell(5, 0, 3, { id: 'low_e' });
    const portalA = banks.cell(5, 0, 2, { id: 'portal_a' });
    banks.cell(6, 0, 2, { walkable: false });

    // ---- 3. High West Portal Terrace (y = 2)
    const portalB = banks.cell(0, 2, 1, { id: 'portal_b' });
    const entry = retractingPier(b,1,'high_w1',1,2,1,'jade');
    const highW1 = entry.id;
    const plate = banks.cell(0, 2, 2, { id: 'plate' });
    banks.cell(-1, 2, 1, { walkable: false });

    // Support pier for the upper pivot bridge at (3, 1, 1)
    banks.cell(3, 1, 1, { walkable: false });

    // ---- 4. High North-East Cloister Gate (y = 2) -> Act Portal
    const exit = retractingPier(b,1,'sanc_1',3,2,-2,'jade');
    const sanc1 = exit.id;
    // Recess the corner so the east stop cannot board the second tile.
    const sanc2 = banks.cell(3, 2, -3, { id: 'sanc_2' });
    const sanc3 = banks.cell(4, 2, -3, { id: 'sanc_3' });
    const actPortal = banks.cell(4, 2, -4, { id: 'act_portal' });
    banks.cell(4, 2, -5, { walkable: false });
    banks.cell(5, 2, -4, { walkable: false });

    // Mechanism 1: Dual-Deck Slider
    const slider = new Elevator({
      builder: b, id: 'dual_slider',
      position: new THREE.Vector3(2, 0, 0),
      axis: 'x', positions: [2, 3, 4], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'x', gripDots: 3,
      handlePalette: 'jade', handleOffset: { x: 0, y: -0.36, z: 3.48, fixed: true }, handleColor: 0xffd54f,
      act: 1
    }).attach(act1.group);
    slider.addTile(0, 0, 3, 'slide_low', gold, { thickness: 0.8 });
    slider.addTile(0, 2, -1, 'slide_high', gold, { thickness: 0.8 });

    // Two saddles ride the same style of recessed stone track.
    for (const [y, z] of [[0, 3], [2, -1]]) {
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.92, .18, .64), jade.material);
      sill.position.set(3, y - .91, z);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.78, y+1.3, .48), b.get('deepjade').material);
      bed.position.set(3, y/2 - 1.65, z);
      act1.group.add(sill, bed);
    }
    const highGrip = dotRailGrip({ axis: 'x', count: 3, pal: jade });
    // Recess the grip behind the sweep of the adjacent elbow (radius 1.493).
    highGrip.scale.z = .55;
    highGrip.position.set(0, 1.64, -.566);
    slider.group.add(highGrip);
    b.pickers.push({ object: highGrip, ref: highGrip, kind: 'handle', mechanism: slider, act: 1 });
    const setLow = slider.handle.userData.setState;
    slider.handle.userData.setState = state => {
      setLow(state);
      highGrip.userData.setState(state);
    };
    slider.updateNodes();
    // Only the centre detent withdraws the boarding quay. Cross to
    // the elbow first, then bring the slider back under its north tip.
    followDrive(slider,[highW1,sanc1],()=>{
      const drop=1-Math.min(1,Math.abs(slider.group.position.x-3));
      entry.move(drop,!slider.inTransit);
      exit.move(1+entry.parent.position.y/entry.depth,!slider.inTransit);
    });

    // Mechanism 2: Upper L-Pivot Bridge
    const arm = new Rotator({
      builder: b, id: 'upper_arm', lockColor: 0x0f8f83, lockTrim: 0xffdda0, position: new THREE.Vector3(3, 2, 1),
      axis: 'y', steps: 4, initialStep: 3,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
      dialColor: 0x8a5f41, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    arm.addTile(-1, 0, 0, 'arm_w', teak);
    arm.addTile(0, 0, 0, 'arm_c', teak);
    arm.addTile(0, 0, -1, 'arm_e', teak);
    arm.locked = true;
    arm.updateNodes();

    g.chain([start, lowW]);
    g.chain([lowE, portalA]);
    g.portal(portalA, portalB);
    g.chain([plate, portalB, highW1]);
    g.chain(['arm_w', 'arm_c', 'arm_e']);
    g.chain([sanc1, sanc2, sanc3, actPortal]);

    g.rule(['slide_high', sanc1], () => slider.index === 1);
    g.rule([lowW, 'slide_low'], () => slider.index === 0);
    g.rule(['slide_low', lowE], () => slider.index === 2);

    g.rule([highW1, 'arm_w'], () => arm.stepIndex === 0);
    g.rule(['arm_e', 'slide_high'], () => arm.stepIndex === 0 && slider.index === 1);
    g.rule([highW1, 'arm_e'], () => arm.stepIndex === 1);
    g.rule(['arm_w', 'slide_high'], () => arm.stepIndex === 3 && slider.index === 1);

    // Act I decor
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'z-' }),
      { x: 5, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'pDoorA', soft: true, act: 1 });
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'z-' }),
      { x: 0, y: 2, z: 1, w: 0.8, h: 0.95, d: 0.8, name: 'pDoorB', soft: true, act: 1 });
    b.decor(portalDoor({ color: 0x7ff0dc, pal: jade, back: 'z-' }),
      { x: 4, y: 2, z: -4, w: 0.8, h: 0.95, d: 0.8, name: 'actDoor', soft: true, act: 1 });

    const plateProp = pressurePlate({ color: 0x0f8f83, pal: gold });
    b.decor(plateProp, { x: 0, y: 2, z: 2, w: 0.88, h: 0.2, d: 0.88, name: 'plateProp', soft: true, act: 1 });

    b.decor(dome({ roof: 'lotus', radius: 0.48, height: 1.15, bodyPal: teak, gold: 0xffe0a0 }),
      { x: 4, y: 2, z: -5, w: 0.96, h: 1.65, d: 0.96, name: 'rDome', act: 1 });
    b.decor(dome({ roof: 'lotus', radius: 0.44, height: 1.05, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -1, y: 2, z: 1, w: 0.9, h: 1.55, d: 0.9, name: 'wDome', act: 1 });
    b.decor(cypress({ height: 1.4, color: 0x5f9c86 }),
      { x: -1, y: 0, z: 3, w: 0.6, h: 1.4, d: 0.6, name: 'tree1', act: 1 });
    b.decor(cypress({ height: 1.3, color: 0x74ab94 }),
      { x: 6, y: 0, z: 2, w: 0.55, h: 1.3, d: 0.55, name: 'tree2', act: 1 });
    b.decor(lantern({ color: 0xa8f0e2, post: 0.5 }),
      { x: 5, y: 2, z: -4, w: 0.4, h: 0.95, d: 0.4, name: 'lamp2', act: 1 });

    const water1 = water({ size: 34, deep: 0x2f8f88, shallow: 0x9fe4da, opacity: 0.93 });
    water1.position.y = -1.7;
    water1.userData.noFrame = true;
    act1.group.add(water1);

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12 });
    const cloister = b.terrain({ name: 'cloister', palette: 'jade', baseY: -7, act: 2 });

    // Lower entry terrace (y = 0, z = 2)
    const a2Entry = cloister.cell(0, 0, 2, { id: 'a2_entry' });
    const a2W1 = cloister.cell(1, 0, 2, { id: 'a2_w1' });
    const a2AmberA = cloister.cell(2, 0, 2, { id: 'a2_amber_a' });
    cloister.cell(-1, 0, 2, { walkable: false });

    // Upper West Balcony (y = 2) via Amber Portal
    const a2AmberB = cloister.cell(-1, 2, -1, { id: 'a2_amber_b' });
    const a2Seal = cloister.cell(0, 2, -1, { id: 'a2_seal' });
    cloister.cell(-2, 2, -1, { walkable: false });
    cloister.cell(-1, 2, -2, { walkable: false });

    // Hinged Jade Drawbridge at (3, 0, 2) bridging a2_amber_a -> a2_east1
    const a2Bridge = new HingedBridge({
      builder: b, id: 'a2_bridge', position: new THREE.Vector3(3, 0, 2),
      axis: 'z', bearing: teak, openAngle: 0, closedAngle: Math.PI / 2, initialOpen: false,
      act: 2
    }).attach(act2.group);
    a2Bridge.addTile(0, 0, 0, 'a2_db', gold);

    // Lower East Island (y = 0) -> Cyan Portal
    const a2East1 = cloister.cell(4, 0, 2, { id: 'a2_east1' });
    const a2CyanA = cloister.cell(4, 0, 1, { id: 'a2_cyan_a' });
    cloister.cell(5, 0, 1, { walkable: false });

    // Inner North Court (y = 0 -> Lift y = 2 -> Altar)
    const a2CyanB = cloister.cell(2, 0, -1, { id: 'a2_cyan_b' });
    cloister.cell(2, -3, -2, { walkable: false, palette: 'deepjade' }); // lift shaft socket
    const a2Top = cloister.cell(2, 2, -3, { id: 'a2_top' });
    const goalCell = cloister.cell(2, 2, -4, { id: 'goal' });
    cloister.cell(1, 2, -4, { walkable: false });
    cloister.cell(2, 2, -5, { walkable: false });

    const a2Lift = new Elevator({
      builder: b, id: 'a2_lift', lockColor: 0x0f8f83, lockTrim: 0xffdda0, position: new THREE.Vector3(2, 0, -2),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 3,
      handlePalette: 'gold', handleOffset: { x: 0.49, y: -0.52, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    a2Lift.addTile(0, 0, 0, 'a2_lift_top', gold, { thickness: 0.34 });
    a2Lift.group.add(steppedPlinthLift({
      shaftDepth: 5.5, pal: teak, capPal: jade, trimPal: gold
    }));
    a2Lift.locked = true;

    let a2Unlocked = false;
    g.chain([a2Entry, a2W1, a2AmberA]);
    g.portal(a2AmberA, a2AmberB);
    g.chain([a2AmberB, a2Seal]);
    g.rule([a2AmberA, 'a2_db', a2East1], () => a2Unlocked && a2Bridge.isOpen);
    g.chain([a2East1, a2CyanA]);
    g.portal(a2CyanA, a2CyanB);
    g.rule([a2CyanB, 'a2_lift_top'], () => a2Lift.index === 0);
    g.chain([a2Top, goalCell]);
    g.rule(['a2_lift_top', a2Top], () => a2Lift.index === 1);

    // Act II decor
    b.decor(portalDoor({ color: 0x7ff0dc, pal: jade, back: 'z-' }),
      { x: 0, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2EntryDoor', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'z-' }),
      { x: 2, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2AmberDoorA', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'z-' }),
      { x: -1, y: 2, z: -1, w: 0.8, h: 0.95, d: 0.8, name: 'a2AmberDoorB', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0x7ff0dc, pal: jade, back: 'z-' }),
      { x: 4, y: 0, z: 1, w: 0.8, h: 0.95, d: 0.8, name: 'a2CyanDoorA', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0x7ff0dc, pal: jade, back: 'x-' }),
      { x: 2, y: 0, z: -1, w: 0.8, h: 0.95, d: 0.8, name: 'a2CyanDoorB', soft: true, act: 2 });

    const a2SealProp = pressurePlate({ color: 0xffd54f, pal: gold });
    b.decor(a2SealProp, { x: 0, y: 2, z: -1, w: 0.88, h: 0.2, d: 0.88, name: 'a2SealProp', soft: true, act: 2 });

    b.decor(goalAltar({ gem: 0x7ff0dc, pal: jade, halo: 0xe8fffb }),
      { x: 2, y: 2, z: -4, w: 0.9, h: 1.7, d: 0.9, name: 'altar', soft: true, act: 2 });

    b.decor(dome({ roof: 'lotus', radius: 0.48, height: 1.2, bodyPal: teak, gold: 0xffe0a0 }),
      { x: 2, y: 2, z: -5, w: 0.96, h: 1.7, d: 0.96, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.15, radius: 0.18, pal: jade }),
      { x: 1, y: 2, z: -4, w: 0.46, h: 1.15, d: 0.46, name: 'a2Pillar', act: 2 });
    b.decor(dome({ roof: 'lotus', radius: 0.44, height: 1.05, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -1, y: 2, z: -2, w: 0.9, h: 1.55, d: 0.9, name: 'a2WestDome', act: 2 });
    b.decor(cypress({ height: 1.35, color: 0x5f9c86 }),
      { x: -1, y: 0, z: 2, w: 0.56, h: 1.35, d: 0.56, name: 'a2Tree1', act: 2 });
    b.decor(lantern({ color: 0xa8f0e2, post: 0.5 }),
      { x: 5, y: 0, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'a2Lamp2', act: 2 });

    const water2 = water({ size: 34, deep: 0x1e6b66, shallow: 0x76c7bd, opacity: 0.94 });
    water2.position.y = -1.7;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    [[-4, 4, 0x7ff0dc], [6, -1, 0xffd54f], [3, 5, 0x9ff0e0]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xe6fff9, scale: 0.9 }),
        { x: lx, y: -1.68, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `a2Lotus_${i}`, soft: true, noFrame: true, act: 2 });
    });

    /* ============================================================ RUNTIME */
    let unlocked = false;
    let transitioned = false;

    const unlockBridge = () => {
      if (unlocked) return;
      unlocked = true;
      arm.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
    };

    const enterCloister = () => {
      if (transitioned) return;
      transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 1,
          toAct: 2,
          entryNodeId: 'a2_entry', passage: 'canal',
          title: '内庭',
          subtitle: 'Inner Court',
          skyTop: '#c4ece6',
          skyBottom: '#6bb8ad',
          haze: '#9ddbd2',
          hazeAmount: 0.17,
          ambientFreq: 196.0,
          ambientMode: 'lydian',
          frameOpts: { floorY: -0.4 }
        });
      }
    };

    const activateA2Seal = () => {
      if (a2Unlocked) return;
      a2Unlocked = true;
      sound.playSwitch();
      new TWEEN.Tween(a2SealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      a2Bridge.setOpen(true, 760, () => { a2Lift.locked = false; });
    };

    return {
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.4 },
      puzzleState: () => [unlocked,a2Unlocked],
      onEnterNode(id) {
        if (id === 'plate') unlockBridge();
        else if (id === 'act_portal') enterCloister();
        else if (id === 'a2_seal') activateA2Seal();
      }
    };
  }
};
