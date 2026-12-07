// Level 6 · 乌鸦迷阵 — The Crow's Gambit
// Dual-Crow Fortress puzzle:
//   1. Crow #1 on the North Perch (1, 0, 8) marches onto Hold Plate #1 (1, 0, 4)
//      once the Release Seal (1, 2, 1) unlocks roost_arm and aligns it N-S,
//      raising the Amber Drawbridge (-2, 0, 1).
//   2. Crow #2 (sentryCrow) stands blocking the West Hoist (crow_lift at (-2, y, 4)).
//      Raise crow_lift to y = 2 so Crow #2 marches onto High Hold Plate #2
//      (-2, 2, 3), unfolding the Hinged Starlight Bridge (-2, 1, -2) to the Roost!
//   3. Lower the cleared hoist back to y = 0, turn roost_arm back to E-W, and
//      cross both bridges to the Sanctuary Altar!

import {
  dome, minaret, lantern, pressurePlate, holdPlate, goalAltar, banner, water,
  lotusBeacon, armillaryRing, floatingObelisk
} from '../core/props.js';
import { Rotator, Elevator, HingedBridge } from '../mechanisms.js';
import { Crow } from '../entities.js';
import { sound } from '../audio.js';

export const level6 = {
  id: 6,
  title: '第六章 · 鸦巢',
  subtitle: 'The Rookery',
  description: '黑鸦守在旧阶之上，借它们的脚步才能前行。',
  theme: {
    skyTop: '#241d3c', skyBottom: '#6b4870', accent: '#ffb454',
    haze: '#3c2c55', hazeAmount: 0.24
  },
  ambientFreq: 130.81,
  ambientMode: 'mystic',

  build(b, ctx) {
    b.pal('night', 0x6a61a0, { top: 0x9d95cc, lit: 0x6a61a0, shade: 0x4a4278, core: 0x2e2a52 });
    b.pal('shadow', 0x413a68, { top: 0x5a5388, lit: 0x413a68, shade: 0x2e2a52, core: 0x1d1a38 });
    b.pal('plum', 0x764f77, { top: 0xa87ba8, lit: 0x764f77, shade: 0x553a56, core: 0x392739 });
    b.pal('amber', 0xd99a44, { top: 0xffd489, lit: 0xd99a44, shade: 0xac7526, core: 0x7f5617 });
    b.pal('gold', 0xe8b44a, { top: 0xffe39c, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });

    const plum = b.get('plum');
    const amber = b.get('amber'), gold = b.get('gold');

    /* ----------------------------------------------------------- terrain */
    const rock = b.terrain({ name: 'rampart', palette: 'night', baseY: -6 });
    const ledge = (x, y, z) => rock.cell(x, y, z, { walkable: false, palette: 'shadow' });

    // Start plaza
    rock.cell(5, 0, 1, { id: 'start' });
    rock.cell(4, 0, 1, { id: 'plaza_a' });
    rock.cell(4, 0, 0, { id: 'plaza_b' });
    rock.cell(5, 0, 0, { id: 'plaza_c' });
    ledge(5, 0, -1);
    ledge(4, 0, -1);

    // East wall-walk
    const east = [];
    for (let z = 0; z <= 6; z++) east.push(rock.cell(3, 0, z, { id: 'east' + z }));

    // Lowered outer sentinel ledges (y = -1)
    ledge(5, -1, 3);
    ledge(5, -1, 4);
    ledge(5, -1, 5);

    // North Crow Perch at (1, 0, 8) (behind roost_arm at (1, 0, 6))
    ledge(1, 0, 8);

    // Momentary Weight Plate Island at (1, 0, 4) (south of roost_arm at (1, 0, 6))
    const holdNode = rock.cell(1, 0, 4, { id: 'hold_plate' });

    // North wall — west side of roost_arm
    rock.cell(-1, 0, 6, { id: 'nw_west' });
    rock.cell(-2, 0, 6, { id: 'nw_corner' });

    // West arm, leading toward crow_lift at (-2, y, 4) and the sunken Amber Drawbridge at (-2, 0, 1)
    rock.cell(-2, 0, 5, { id: 'west5' });
    ledge(-2, -1, 4); // shaft base for crow_lift
    rock.cell(-2, 0, 3, { id: 'west3' });
    rock.cell(-2, 0, 2, { id: 'west2' });
    ledge(-4, -1, 4);
    ledge(-4, -1, 5);
    ledge(-4, -1, 2);

    // High Crow Perch (y = 2) above west3 (-2, 0, 3) with rear tower support at (-3, 2, 3)
    const perch = b.terrain({ name: 'perch', palette: 'plum', grounded: false });
    const highHold = perch.cell(-2, 2, 3, { id: 'high_hold' });
    ledge(-3, 2, 3);

    // Sunken Amber Drawbridge at (-2, 0, 1) — only rises while hold_plate is depressed!
    const gateGroup = new THREE.Group();
    gateGroup.position.y = -3.2;
    b.group.add(gateGroup);
    const gateTerrain = b.terrain({ name: 'gate', palette: 'amber', baseY: -7, parent: gateGroup });
    const gateStone = gateTerrain.cell(-2, 0, 1, { id: 'gate_stone' });

    // The Roost Sanctuary (y = 1) + Hinged Starlight Bridge (-2, 1, -2) -> goal (-2, 1, -3)
    rock.stairs(-2, 1, 0, 'z+', 1, { id: 'roost_step' });
    rock.cell(-2, 1, -1, { id: 'roost_a' });
    const goalCell = rock.cell(-2, 1, -3, { id: 'goal' });
    ledge(-2, 1, -4);
    ledge(-3, 1, -3);
    ledge(-1, 1, -3);
    ledge(-1, 1, -1);

    const roostBridge = new HingedBridge({
      builder: b, id: 'roost_bridge', position: new THREE.Vector3(-2, 1, -2),
      axis: 'x', openAngle: 0, closedAngle: Math.PI / 2, initialOpen: false
    }).attach();
    roostBridge.addTile(0, 0, 0, 'roost_db', gold, { thickness: 0.55 });

    // Vertical Crow Hoist at (-2, y, 4) — initially occupied & blocked by Crow #2
    const crowLift = new Elevator({
      builder: b, id: 'crow_lift', position: new THREE.Vector3(-2, 0, 4),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      handlePalette: 'gold', handleOffset: { x: 0.54, y: 0, z: 0, rotY: Math.PI / 2 }, handleColor: 0xffd54f,
      noRiderMove: true
    }).attach();
    crowLift.addTile(0, 0, 0, 'crow_lift_top', amber, { thickness: 0.65 });
    b.graph.block('crow_lift_top');

    // Side gallery — climbs out of the courtyard to the Release Seal at (1, 2, 1)
    rock.stairs(2, 1, 3, 'x+', 1, { id: 'gal_step' });
    rock.cell(1, 1, 3, { id: 'gal_a' });
    rock.stairs(1, 2, 2, 'z+', 1, { id: 'gal_step2' });
    rock.cell(1, 2, 1, { id: 'plate' });
    ledge(0, 1, 2);
    ledge(0, 2, 1);
    ledge(1, 2, 0);

    /* --------------------------------------------------------- the arm */
    // Starts at step 0 (E-W) and locked until Ida steps on 'plate' (1, 2, 1)
    const arm = new Rotator({
      builder: b, id: 'roost_arm', position: new THREE.Vector3(1, 0, 6),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x553a56, trimColor: 0xffd54f,
      noRiderMove: true
    }).attach();
    arm.addTile(-1, 0, 0, 'arm_w', amber);
    arm.addTile(0, 0, 0, 'arm_c', amber);
    arm.addTile(1, 0, 0, 'arm_e', amber);
    arm.locked = true;
    ledge(1, -1, 6);

    /* ------------------------------------------------------------ graph */
    let gateUp = false;
    let crowOnPlate = false;
    let crow2OnPlate = false;
    let idaOnPlate = false;

    const g = b.graph;
    g.chain(['plaza_c', 'start', 'plaza_a', 'plaza_b', 'east0']);
    g.link('plaza_c', 'plaza_b');
    g.link('plaza_a', 'east1');
    g.chain(east.map((_, i) => 'east' + i));
    g.chain(['nw_west', 'nw_corner', 'west5']);
    g.chain(['west3', 'west2']);
    g.chain(['roost_step', 'roost_a']);
    g.chain(['east3', 'gal_step', 'gal_a', 'gal_step2', 'plate']);
    g.chain(['arm_w', 'arm_c', 'arm_e']);

    // Crow Lift connections (only passable once Crow #2 has disembarked onto high_hold)
    g.rule(['west5', 'crow_lift_top', 'west3'], () => crow2OnPlate && crowLift.index === 0);

    // E-W (step 0 or 2): bridges east6 (3, 0, 6) <-> nw_west (-1, 0, 6)
    g.rule(['east6', 'arm_e'], () => arm.stepIndex === 0);
    g.rule(['arm_w', 'nw_west'], () => arm.stepIndex === 0);
    g.rule(['east6', 'arm_w'], () => arm.stepIndex === 2);
    g.rule(['arm_e', 'nw_west'], () => arm.stepIndex === 2);

    // N-S (step 1 or 3): north tip at (1, 0, 5) meets hold_plate (1, 0, 4)
    g.rule([holdNode, 'arm_e'], () => arm.stepIndex === 1 && !crowOnPlate);
    g.rule([holdNode, 'arm_w'], () => arm.stepIndex === 3 && !crowOnPlate);

    // Amber Drawbridge (-2, 0, 1) & Hinged Starlight Bridge (-2, 1, -2)
    g.rule(['west2', gateStone, 'roost_step'], () => gateUp);
    g.rule(['roost_a', 'roost_db', goalCell], () => crow2OnPlate && roostBridge.isOpen);
    arm.updateNodes();

    /* ----------------------------------------------------------- decor */
    b.decor(dome({ radius: 0.48, height: 1.3, bodyPal: plum, gold: 0xffd489 }),
      { x: 5, y: 0, z: -1, w: 0.96, h: 1.8, d: 0.96, name: 'startDome' });
    b.decor(minaret({ height: 1.45, radius: 0.22, pal: plum, gold: 0xffd98a }),
      { x: 4, y: 0, z: -1, w: 0.58, h: 2.0, d: 0.58, name: 'startSpire' });

    b.decor(lantern({ color: 0xffb454, post: 0.55 }),
      { x: 5, y: -1, z: 5, w: 0.4, h: 0.95, d: 0.4, name: 'lamp2' });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }),
      { x: -4, y: -1, z: 2, w: 0.4, h: 0.95, d: 0.4, name: 'lamp4' });
    b.decor(lantern({ color: 0xffd68a, post: 0.55 }),
      { x: 0, y: 2, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'lamp5' });

    b.decor(dome({ radius: 0.44, height: 1.15, bodyPal: plum, gold: 0xffd489 }),
      { x: 0, y: 1, z: 2, w: 0.9, h: 1.65, d: 0.9, name: 'courtDome' });

    b.decor(dome({ radius: 0.46, height: 1.25, bodyPal: plum, gold: 0xffe0a0 }),
      { x: -2, y: 1, z: -4, w: 0.92, h: 1.75, d: 0.92, name: 'roostDome' });
    b.decor(minaret({ height: 1.35, radius: 0.21, pal: plum, gold: 0xffd98a }),
      { x: -1, y: 1, z: -3, w: 0.56, h: 1.9, d: 0.56, name: 'roostSpire' });
    b.decor(banner({ height: 1.5, color: 0xffb454, pal: plum }),
      { x: -3, y: 1, z: -3, w: 0.4, h: 1.5, d: 0.4, name: 'roostBanner' });
    b.decor(goalAltar({ gem: 0xffc266, pal: amber, halo: 0xfff0d0 }),
      { x: -2, y: 1, z: -3, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true });

    b.decor(banner({ height: 1.45, color: 0xffd06a, pal: plum }),
      { x: 1, y: 2, z: 0, w: 0.4, h: 1.45, d: 0.4, name: 'plateBanner' });
    const plateProp = pressurePlate({ color: 0xffb454, pal: gold });
    b.decor(plateProp, { x: 1, y: 2, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'plateProp', soft: true });

    const holdProp = holdPlate({ color: 0xffd54f, pal: amber });
    b.decor(holdProp, { x: 1, y: 0, z: 4, w: 0.88, h: 0.2, d: 0.88, name: 'holdProp', soft: true });

    const highHoldProp = holdPlate({ color: 0xffd54f, pal: gold });
    b.decor(highHoldProp, { x: -2, y: 2, z: 3, w: 0.88, h: 0.2, d: 0.88, name: 'highHoldProp', soft: true });

    /* -------------------------------------------------------- the crows */
    const guideCrow = new Crow([new THREE.Vector3(1, 0, 8)]);
    guideCrow.group.rotation.y = Math.PI;
    b.group.add(guideCrow.group);

    // Sentry Crow #2 standing on crow_lift at (-2, 0, 4) facing -z toward high_hold
    const sentryCrow = new Crow([new THREE.Vector3(-2, 0.02, 4)]);
    sentryCrow.group.rotation.y = Math.PI;
    b.group.add(sentryCrow.group);

    const ambientCrows = [
      new Crow([new THREE.Vector3(5, -1, 3), new THREE.Vector3(5, -1, 4)]),
      new Crow([new THREE.Vector3(-4, -1, 5), new THREE.Vector3(-4, -1, 4)])
    ];
    ambientCrows.forEach(c => b.group.add(c.group));

    /* ----------------------------------------------------------- water */
    const waterMesh = water({ size: 40, deep: 0x1d1836, shallow: 0x4c3a6a, opacity: 0.95 });
    waterMesh.position.y = -2.7;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    [[-5, 6, 0xffb454], [6, 7, 0xffb454], [-5, -1, 0xc9a6ff]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0x764f77, scale: 0.92 }),
        { x: lx, y: -2.68, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l6Lotus_${i}`, soft: true, noFrame: true });
    });

    b.decor(armillaryRing({ radius: 1.45, color: 0xffd489, accent: 0x9d95cc }),
      { x: -4, y: 4.4, z: -7, w: 3.0, h: 3.0, d: 3.0, name: 'twilightArmillary', soft: true, noFrame: true });
    b.decor(floatingObelisk({ height: 1.5, pal: plum, gemColor: 0xffb454 }),
      { x: 6.4, y: 1.8, z: -2.2, w: 0.8, h: 1.8, d: 0.8, name: 'eastObelisk', soft: true, noFrame: true });

    /* ------------------------------------------------------- mechanism */
    let tripped = false;
    let crowMarching = false;

    const updateGateState = () => {
      const shouldBeUp = crowOnPlate || idaOnPlate;
      if (shouldBeUp === gateUp) return;
      gateUp = shouldBeUp;
      holdProp.userData.setPressed(shouldBeUp);
      sound.playSwitch();
      gateTerrain.syncNodes(new THREE.Vector3(0, shouldBeUp ? 0 : -3.2, 0));
      new TWEEN.Tween(gateGroup.position)
        .to({ y: shouldBeUp ? 0 : -3.2 }, 680)
        .easing(shouldBeUp ? TWEEN.Easing.Cubic.Out : TWEEN.Easing.Quadratic.In)
        .onComplete(() => {
          if (shouldBeUp) sound.playRotateSnap();
          gateTerrain.syncNodes();
        })
        .start();
    };

    const checkCrowMarch = () => {
      if (crowOnPlate || crowMarching || arm.isBusy || arm.dragging) return;
      if (arm.stepIndex === 1 || arm.stepIndex === 3) {
        crowMarching = true;
        // Lock the bridge briefly while the Crow marches across it onto hold_plate!
        arm.setLocked(true, { animate: false, silent: true });
        crowOnPlate = true;
        updateGateState();
        guideCrow.squawk();
        const prog = { z: 8 };
        new TWEEN.Tween(prog)
          .to({ z: 4 }, 900)
          .easing(TWEEN.Easing.Quadratic.InOut)
          .onUpdate(() => {
            guideCrow.group.position.set(1, Math.abs( Math.sin((8 - prog.z) * Math.PI) ) * 0.08, prog.z);
          })
          .onComplete(() => {
            guideCrow.group.position.set(1, 0.06, 4);
            crowMarching = false;
            arm.setLocked(false, { animate: false, silent: true });
            guideCrow.squawk();
            b.graph.refresh();
          })
          .start();
      }
    };

    arm.onChange = () => {
      if (!arm.isBusy && !arm.dragging) checkCrowMarch();
    };

    let crow2Marching = false;
    const checkCrow2March = () => {
      if (crow2OnPlate || crow2Marching) return;
      if (!crowLift.moving && !crowLift.dragging && crowLift.index === 1) {
        crow2Marching = true;
        crow2OnPlate = true;
        crowLift.setLocked(true, { animate: false, silent: true });
        sentryCrow.squawk();
        const prog = { z: 4 };
        new TWEEN.Tween(prog)
          .to({ z: 3 }, 580)
          .easing(TWEEN.Easing.Quadratic.InOut)
          .onUpdate(() => {
            sentryCrow.group.position.set(-2, 2 + Math.abs(Math.sin((4 - prog.z) * Math.PI)) * 0.08, prog.z);
          })
          .onComplete(() => {
            sentryCrow.group.position.set(-2, 2.06, 3);
            crow2Marching = false;
            crowLift.setLocked(false, { animate: false, silent: true });
            highHoldProp.userData.setPressed(true);
            b.graph.unblock('crow_lift_top');
            sentryCrow.squawk();
            roostBridge.setOpen(true, 760);
            if (ctx) {
              if (ctx.spawnPulse) {
                ctx.spawnPulse(new THREE.Vector3(-2, 2.06, 3), 0xffc078);
                ctx.spawnPulse(new THREE.Vector3(-1, 2.06, -1), 0xffc078);
              }
              ctx.shiftAtmosphere({ skyTop: '#1d1638', skyBottom: '#7d5382', haze: '#4b3363', hazeAmount: 0.22 });
              ctx.reframe({ floorY: -0.6 }, 850);
            }
          })
          .start();
      }
    };

    crowLift.onChange = () => {
      if (!crow2OnPlate) {
        sentryCrow.group.position.set(-2, crowLift.group.position.y + 0.02, 4);
      }
      checkCrow2March();
    };

    const tripPlate = () => {
      if (tripped) return;
      tripped = true;
      arm.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      // Automatically turn 90° to N-S to show the player the Crow marching onto hold_plate!
      arm.step(1);
    };

    let crowClock = 0;

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },

      onEnterNode(id) {
        if (id === 'plate') tripPlate();
        else if (id === 'hold_plate') {
          idaOnPlate = true;
          updateGateState();
        }
      },

      onLeaveNode(id) {
        if (id === 'hold_plate') {
          idaOnPlate = false;
          updateGateState();
        }
      },

      update(time, dt) {
        crowClock += dt;
        if (crowClock > 1.05) {
          crowClock = 0;
          for (const c of ambientCrows) c.stepPatrol();
        }
      },

      destroy() {
        guideCrow.destroy();
        sentryCrow.destroy();
        for (const c of ambientCrows) c.destroy();
      }
    };
  }
};
