import { followDrive } from './crossings.js';
// Level 1 · 初见错视 — The Impossible Corner
// A true Monument Valley opening chapter: an L-shaped rotating corner bridge
// at (3, 0, 2) is used twice — first at y = 0 to reach the southern bronze seal
// (raising the terracotta colonnade), and then rotated 90° so its east wing
// optically fuses (+2·(1,1,1)) with the high terracotta terrace at (7, 2, 4).
// Pressing the second seal unfolds a hinged terracotta drawbridge and awakens
// the summit stone lift to carry Ida to the altar.

import {
  dome, minaret, pillar, lantern, pressurePlate, goalAltar, monolithCounterweightLift, water, lotusBeacon,
  waterfallRibbon
} from '../core/props.js';
import { Rotator, Elevator, HingedBridge } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level1 = {
  id: 1,
  title: '第一章 · 折角花园',
  subtitle: 'The Garden',
  description: '转过一道石墙，尽头便生出新路。',
  theme: {
    grip: 'round',
    masonry: 'sandstone', shadow: 0x985544, breeze: 0.83,
    skyTop: '#ffeecd', skyBottom: '#f7c489', accent: '#d96a3f',
    haze: '#ffdcb0', hazeAmount: 0.15
  },
  ambientFreq: 146.83,
  ambientMode: 'lydian',

  build(b, ctx) {
    b.pal('stone', 0xe6d3b6, { top: 0xfdf5e6, lit: 0xe6d3b6, shade: 0xc4a985, core: 0xa08a6c });
    b.pal('terra', 0xd2704a, { top: 0xef9d76, lit: 0xd2704a, shade: 0xac5735, core: 0x844026 });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deeprock', 0xcdb694, { top: 0xe8d6b6, lit: 0xcdb694, shade: 0xac9271, core: 0x8a7458 });

    const stone = b.get('stone'), terra = b.get('terra'), gold = b.get('gold');

    // ------------------------------------------------------------ terrain
    const rock = b.terrain({ name: 'rock', palette: 'stone', baseY: -6 });

    // West start terrace (y = 2 -> descends to y = 0 along x+)
    const start = rock.cell(-3, 2, 2, { id: 'start' });
    const startB = rock.cell(-2, 2, 2, { id: 'start_b' });
    rock.cell(-3, 2, 1, { walkable: false });
    rock.cell(-2, 2, 1, { walkable: false });

    const stairDown = rock.stairs(-1, 2, 2, 'x+', 2);
    const balance = new Elevator({
      builder:b, id:'balance_pier', position:new THREE.Vector3(1,0,2),
      positions:[-1.65,0], initialIndex:1, noRiderMove:true,
      gripStyle:'dots', gripDots:3, handlePalette:'terra',
      handleOffset:{x:0,y:-.42,z:.51,fixed:true}
    }).attach();
    balance.addTile(0,0,0,'west_app',terra,{thickness:.92});
    balance.group.add(monolithCounterweightLift({shaftDepth:4,pal:terra,trimPal:gold}));
    balance.locked=true;
    balance.updateNodes();
    const westApproach = 'west_app';
    const westSouth = rock.cell(1, 0, 1, { id: 'west_s' });

    // Support pier under the L-bridge hub at (3, -1, 2)
    rock.cell(3, -1, 2, { walkable: false });

    // South switch island at y = 0
    const southA = rock.cell(3, 0, 4, { id: 'south_a' });
    const plate1 = rock.cell(4, 0, 4, { id: 'plate1' });

    // ------------------------------------------- Rising Terracotta Colonnade (y = 2)
    // When corner_arm at (3, 0, 2) is at step 1 (90°), its east tip is at (4, 0, 2).
    // One step +x is (5, 0, 2); add +2·(1, 1, 1) -> (7, 2, 4)!
    const risers = new THREE.Group();
    risers.position.y = -7;
    b.group.add(risers);

    // Ungrounded cantilevered optical landing at (7, 2, 4) in 'terra' palette
    const shoe = new THREE.Group();
    risers.add(shoe);
    const optLedge = b.terrain({ name: 'optLedge', support: 'z+', palette: 'terra', grounded: false, parent: shoe });
    const optLand = optLedge.cell(7, 2, 4, { id: 'opt_land' });

    const riseTerrain = b.terrain({ name: 'risers', palette: 'terra', baseY: -12, parent: risers });
    const t1 = riseTerrain.cell(7, 2, 3, { id: 't1' });
    const t2 = riseTerrain.cell(7, 2, 2, { id: 't2' });
    const plate2 = riseTerrain.cell(7, 2, 1, { id: 'plate2' });
    riseTerrain.cell(6, 2, 2, { walkable: false });
    riseTerrain.cell(8, 2, 3, { walkable: false });

    // ------------------------------------------- Final Summit Sanctuary (y = 3)
    const summitGroup = new THREE.Group();
    summitGroup.position.y = -9.5;
    b.group.add(summitGroup);
    const summitTerrain = b.terrain({ name: 'summit', palette: 'gold', baseY: -13, parent: summitGroup });
    summitTerrain.cell(7, 1, -1, { walkable: false, palette: 'terra' }); // lift shaft base
    const sumA = summitTerrain.cell(7, 3, -2, { id: 'sum_a' });
    const goalCell = summitTerrain.cell(7, 3, -3, { id: 'goal' });
    summitTerrain.cell(6, 3, -2, { walkable: false });
    summitTerrain.cell(7, 3, -4, { walkable: false });

    b.decor(goalAltar({ gem: 0xffc857, pal: terra, halo: 0xfff3d6 }),
      { x: 7, y: 3, z: -3, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', parent: summitGroup, soft: true });

    // Hinged terracotta drawbridge at (7, 2, 0) (folds upright until plate2 is pressed)
    const drawbridge = new HingedBridge({
      builder: b, id: 'drawbridge', position: new THREE.Vector3(7, 2, 0),
      axis: 'x', bearing: gold, openAngle: 0, closedAngle: Math.PI / 2, initialOpen: false
    }).attach(risers);
    drawbridge.addTile(0, 0, 0, 'db_tile', terra);

    // Summit stone lift at (7, y, -1) carrying Ida from y = 2 up to sum_a (y = 3)
    const summitLift = new Elevator({
      builder: b, id: 'summit_lift', lockColor: 0x9a4a2c, lockTrim: 0xffdda0, position: new THREE.Vector3(7, 2, -1),
      axis: 'y', positions: [2, 3], initialIndex: 0,
      gripStyle: 'dots', gripDots: 3,
      handlePalette: 'terra', handleOffset: { x: 0.51, y: -.4, z: 0, fixed: true, rotY: Math.PI / 2 }, handleColor: 0xffd54f
    }).attach(summitGroup);
    summitLift.addTile(0, 0, 0, 'summit_lift_top', gold, { thickness: 0.34 });
    summitLift.group.add(monolithCounterweightLift({ shaftDepth: 2, pal: terra, trimPal: gold }));
    summitLift.locked = true;

    // --------------------------------------------------- L-shaped Corner Rotator
    // Hub at (3, 0, 2):
    //   arm_c = (0, 0, 0)
    //   arm_w = (-1, 0, 0)  -> step 0: (2,0,2), step 1: (3,0,3), step 2: (4,0,2), step 3: (3,0,1)
    //   arm_s = (0, 0, 1)   -> step 0: (3,0,3), step 1: (4,0,2), step 2: (3,0,1), step 3: (2,0,2)
    const arm = new Rotator({
      builder: b, id: 'corner_arm', position: new THREE.Vector3(3, 0, 2),
      axis: 'y', steps: 4, initialStep: 3,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
      dialColor: 0xac5735, trimColor: 0xffd54f,
      noRiderMove: true
    }).attach();
    arm.addTile(0, 0, 0, 'arm_c', terra);
    arm.addTile(-1, 0, 0, 'arm_w', terra);
    arm.addTile(0, 0, 1, 'arm_s', terra);
    arm.updateNodes();

    // ------------------------------------------------------------- links
    let stage1Triggered = false;
    let stage1Up = false;
    let stage2Triggered = false;
    let stage2Up = false;

    const g = b.graph;
    // Both ends run on one cable. Read actual travel during drag and undo.
    followDrive(balance,[optLand],()=>{
      shoe.position.y = -1.65-balance.group.position.y;
      if (!balance.inTransit) optLedge.syncNodes();
    });
    const westDock = () => !balance.inTransit && Math.abs(balance.group.position.y)<.001;
    g.chain([start,startB,...stairDown]);
    g.rule([stairDown[1],westApproach,westSouth],westDock);
    const eastDock = () => stage1Up && !balance.inTransit && Math.abs(shoe.position.y)<.001;
    g.chain(['arm_w', 'arm_c', 'arm_s']);
    g.chain([southA, plate1]);
    g.rule([optLand,t1],eastDock);
    g.chain([t1,t2,plate2]);
    g.chain([sumA, goalCell]);

    // Step 0: arm_w at (2,0,2) meets westApproach (1,0,2); arm_s at (3,0,3) meets southA (3,0,4)
    g.rule([westApproach, 'arm_w'], () => arm.stepIndex === 0 && westDock());
    g.rule(['arm_s', southA], () => arm.stepIndex === 0);

    // Step 3: arm_s at (2,0,2) meets westApproach (1,0,2)
    g.rule([westApproach, 'arm_s'], () => arm.stepIndex === 3 && westDock());

    // Step 1 (90°): arm_w is at (3,0,3) [meets southA (3,0,4)], and arm_s is at (4,0,2)
    // which optically fuses (+2·(1,1,1)) with optLand at (7, 2, 4)!
    g.rule([southA, 'arm_w'], () => arm.stepIndex === 1);
    g.rule(['arm_s', optLand], () => arm.stepIndex === 1 && eastDock());

    // Step 2 (180°): arm_w is at (4,0,2) -> also optically fuses with optLand (7, 2, 4)!
    g.rule(['arm_w', optLand], () => arm.stepIndex === 2 && eastDock());

    // Stage 2 drawbridge + summit lift once plate2 is pressed
    g.rule([plate2, 'db_tile'], () => stage2Up && drawbridge.isOpen);
    g.rule(['db_tile', 'summit_lift_top'], () => stage2Up && drawbridge.isOpen && summitLift.index === 0);
    g.rule(['summit_lift_top', sumA], () => stage2Up && summitLift.index === 1);

    // ------------------------------------------------ background skyline
    const sky = b.terrain({ name: 'skyline', palette: 'deeprock', baseY: -9 });

    sky.cell(-3, 2, -1, { walkable: false });

    // -------------------------------------------------------------- decor
    b.decor(dome({ roof: 'kiln', radius: 0.48, height: 1.15, bodyPal: terra, gold: 0xffe0a0 }),
      { x: -3, y: 2, z: 1, w: 0.96, h: 1.65, d: 0.96, name: 'startDome' });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }),
      { x: -2, y: 2, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'lampStart' });

    b.decor(pillar({ height: 1.15, radius: 0.2, pal: stone }),
      { x: 6, y: 2, z: 2, w: 0.52, h: 1.15, d: 0.52, name: 'midPillar', parent: risers });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }),
      { x: 8, y: 2, z: 3, w: 0.4, h: 0.95, d: 0.4, name: 'lampMid', parent: risers });

    b.decor(dome({ roof: 'kiln', radius: 0.46, height: 1.15, bodyPal: terra, gold: 0xffe0a0 }),
      { x: 7, y: 3, z: -4, w: 0.92, h: 1.65, d: 0.92, name: 'sumDome', parent: summitGroup });
    b.decor(pillar({ height: 1.2, radius: 0.2, pal: gold }),
      { x: 6, y: 3, z: -2, w: 0.5, h: 1.2, d: 0.5, name: 'sumPillar', parent: summitGroup });

    b.decor(minaret({ height: 1.5, radius: 0.24, pal: terra, gold: 0xffd98a }),
      { x: -3, y: 2, z: -1, w: 0.65, h: 2.1, d: 0.65, name: 'farSpire' });

    const plate1Prop = pressurePlate({ color: 0xd96a3f, pal: gold });
    b.decor(plate1Prop, { x: 4, y: 0, z: 4, w: 0.88, h: 0.2, d: 0.88, name: 'plate1Prop', soft: true });

    const plate2Prop = pressurePlate({ color: 0xffc857, pal: stone });
    b.decor(plate2Prop, { x: 7, y: 2, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'plate2Prop', parent: risers, soft: true });

    const waterMesh = water({ size: 34, deep: 0x4aa79b, shallow: 0xa9e6dc, opacity: 0.94 });
    waterMesh.position.y = -3.4;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    [[-2, 5, 0xffe08a], [6, 6, 0xffc857], [9, 0, 0xfff0c4]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xfff5e6, scale: 0.92 }),
        { x: lx, y: -3.38, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `lotus_${i}`, soft: true, noFrame: true });
    });

    const wf1 = waterfallRibbon({ height: 5.4, width: 0.56, color: 0x76d6ca, foam: 0xf4fffd });
    b.decor(wf1, { x: 7.0, y: 2.0, z: 4.57, w: 0.56, h: 5.4, d: 0.16, name: 'colonnadeFall', parent: shoe, soft: true, noFrame: true });

    const triggerStage1 = () => {
      if (stage1Triggered) return;
      stage1Triggered = true;

      sound.playSwitch();
      if (ctx) {
        if (ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(4, 0.06, 4), 0xd96a3f);
        ctx.reframe({ floorY: -1.2, landed: [risers] }, 950);
      }
      new TWEEN.Tween(plate1Prop.userData.pad.position).to({ y: 0.02 }, 180).start();
      new TWEEN.Tween(risers.position)
        .to({ y: 0 }, 900)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          stage1Up = true;
          balance.locked = false;
          sound.playRotateSnap();
          optLedge.syncNodes();
          riseTerrain.syncNodes();
          drawbridge.updateNodes();
          b.graph.refresh();
          if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(7, 2.06, 4), 0xd96a3f);
        })
        .start();
    };

    const triggerStage2 = () => {
      if (stage2Triggered) return;
      stage2Triggered = true;
      sound.playSwitch();
      if (ctx) {
        if (ctx.spawnPulse) {
          ctx.spawnPulse(new THREE.Vector3(7, 2.06, 1), 0xffc857);
          ctx.spawnPulse(new THREE.Vector3(7, 2.06, -1), 0xffc857);
        }
        ctx.shiftAtmosphere({ skyTop: '#ffe5be', skyBottom: '#f3b172', haze: '#f8cfa0', hazeAmount: 0.17 });
        ctx.reframe({ floorY: -1.2, landed: [summitGroup] }, 950);
      }
      new TWEEN.Tween(plate2Prop.userData.pad.position).to({ y: 0.02 }, 180).start();
      drawbridge.setOpen(true, 880);
      new TWEEN.Tween(summitGroup.position)
        .to({ y: 0 }, 880)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          sound.playRotateSnap();
          stage2Up = true;
          summitLift.locked = false;
          summitTerrain.syncNodes();
          summitLift.updateNodes();
          b.graph.refresh();
        })
        .start();
    };

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -1.2 },
      puzzleState: () => [stage1Up,stage2Up],
      onEnterNode(id) {
        if (id === 'plate1') triggerStage1();
        else if (id === 'plate2') triggerStage2();
      }
    };
  }
};
