// Level 6 · 鸦巢 — The Rookery
// Architectural two-act spatial puzzle:
//   • Act I (月下外垛 · Outer Ramparts): Horizontal 2-tile bridge shuttle,
//     2-story vertical sliding arch-tower, vertical-plane 3-tile obelisk drawbridge,
//     and two spatial Crow sentries -> Ascend via tower lift into the Upper Belfry.
//   • Act II (钟楼高阁 · Upper Belfry): Counterweight-coupled sliding arch-towers,
//     clutch disengage crystal, belfry sentry Crow, and midnight sanctuary flip-bridge.

import {
  dome, minaret, lantern, pressurePlate, holdPlate, toggleCrystal, goalAltar,
  banner, water, couplingCollar, lotusBeacon, armillaryRing, floatingObelisk, slidingArchTower
} from '../core/props.js';
import { Rotator, Elevator, coupleElevators } from '../mechanisms.js';
import { brokenBelfry } from '../core/ruins.js';
import { Crow } from '../entities.js';
import { bell, passageDeck } from './crossings.js';
import { sound } from '../audio.js';

export const level6 = {
  id: 6,
  title: '第六章 · 鸦巢',
  subtitle: 'The Rookery',
  description: '铃声越过深谷，双鸦各守高台与断门。',
  theme: {
    masonry: 'star', shadow: 0x211b4d, breeze: 0.52,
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

    const night = b.get('night'), plum = b.get('plum');
    const amber = b.get('amber'), gold = b.get('gold');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const rock = b.terrain({ name: 'rampart', palette: 'night', baseY: -6, act: 1 });
    const ledge = (x, y, z) => rock.cell(x, y, z, { walkable: false, palette: 'shadow' });

    // Start plaza
    rock.cell(5, 0, 1, { id: 'start' });
    rock.cell(4, 0, 1, { id: 'plaza_a' });
    rock.cell(4, 0, 0, { id: 'plaza_b' });
    rock.cell(5, 0, 0, { id: 'plaza_c' });
    ledge(5, 0, -1);
    ledge(4, 0, -1);

    // East wall-walk (z = 0..5)
    const east = [];
    for (let z = 0; z <= 5; z++) east.push(rock.cell(3, 0, z, { id: 'east' + z }));

    // Lowered outer sentinel ledges (y = -1)
    ledge(5, -1, 3);
    ledge(5, -1, 4);
    ledge(5, -1, 5);

    // Crow #1 North-South alley on x = 1: starts at (1,0,7), crosses (1,0,6) & shuttle (1,0,5) -> hold_plate (1,0,4)
    ledge(1, 0, 7);
    ledge(1, 0, 6);
    const holdNode = rock.cell(1, 0, 4, { id: 'hold_plate' });

    // Grounded masonry track bed under east_shuttle (z = 5, x = -1..2)
    for (let sx = -1; sx <= 2; sx++) ledge(sx, -1, 5);

    // West arm: west5 (-2,0,5) -> rook_pillar (-2,y,3..4) -> west2 (-2,0,2) -> gate_stone (-2,0,1)
    rock.cell(-2, 0, 5, { id: 'west5' });
    ledge(-2, -2, 4); // submerged socket floor beneath rook_pillar
    ledge(-2, -2, 3);
    rock.cell(-2, 0, 2, { id: 'west2' });
    ledge(-4, -1, 5);
    ledge(-4, -1, 2);

    // Grounded High Crow #2 Perch & West Back-Stair Bypass (y = 2 down to y = 0)
    const highHold = rock.cell(-3, 2, 3, { id: 'high_hold', palette: 'gold' });
    const landing = rock.cell(-3, 2, 4, { id: 'perch_landing', palette: 'amber' });
    const perchWest = rock.cell(-4, 2, 4, { id: 'perch_west', palette: 'plum' });
    const stairs = rock.stairs(-4, 2, 3, 'z-', 2, { id: 'perch_stairs', palette: 'plum' });
    const foot = rock.cell(-3, 0, 1, { id: 'perch_foot' });

    // Sunken Amber Gate at (-2, 0, 1) — rises while hold_plate is pressed
    const gateGroup = new THREE.Group();
    gateGroup.position.y = -3.2;
    act1.group.add(gateGroup);
    const gateTerrain = b.terrain({ name: 'gate', palette: 'amber', baseY: -7, parent: gateGroup, act: 1 });
    const gateStone = gateTerrain.cell(-2, 0, 1, { id: 'gate_stone' });

    // Roost Lift Socket at (-2, 1, -5) -> ascends continuously into Act II Upper Belfry
    rock.stairs(-2, 1, 0, 'z+', 1, { id: 'roost_step' });
    rock.cell(-2, 1, -1, { id: 'roost_a' });
    ledge(-2, -1, -3); // submerged axle pier below roost_flip swing clearance

    const actPortal = rock.cell(-2, 1, -5, { id: 'act_portal', palette: 'gold' });
    ledge(-2, 1, -6);
    ledge(-3, 1, -5);
    ledge(-1, 1, -5);
    ledge(-1, 1, -1);

    // Side gallery — climbs out of east3 to Release Seal (1, 2, 1) for crow_bell
    rock.stairs(2, 1, 3, 'x+', 1, { id: 'gal_step' });
    rock.cell(1, 1, 3, { id: 'gal_a' });
    rock.stairs(1, 2, 2, 'z+', 1, { id: 'gal_step2' });
    rock.cell(1, 2, 1, { id: 'plate' });
    ledge(0, 1, 0);
    ledge(0, 2, 1);
    ledge(1, 2, 0);

    // Mechanism 1: Horizontal 2-Tile Bridge Shuttle (z = 5, positions x = 0 or 2)
    const eastShuttle = new Elevator({
      builder: b, id: 'east_shuttle', position: new THREE.Vector3(2, 0, 5),
      axis: 'x', positions: [0, 2], initialIndex: 1,
      gripStyle: 'dots', gripAxis: 'x', gripDots: 3,
      handlePalette: 'amber', handleOffset: { x: 0, y: -0.22, z: 0.48, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 1
    }).attach(act1.group);
    eastShuttle.addTile(-1, 0, 0, 'sh_w', gold, { thickness: 0.56 });
    eastShuttle.addTile(0, 0, 0, 'sh_e', amber, { thickness: 0.56 });

    // Mechanism 2: Grounded 2-Story Sliding Arch-Tower (-2, y, 3..4, positions y = 0 or 2)
    const rookPillar = new Elevator({
      builder: b, id: 'rook_pillar', position: new THREE.Vector3(-2, 0, 3),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'plum', handleOffset: { x: 0.48, y: 0.85, z: 0, rotY: Math.PI / 2, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 1
    }).attach(act1.group);
    rookPillar.addTile(0, 0, 1, 'pil_low_s', amber, { thickness: 0.34 });
    rookPillar.addTile(0, 0, 0, 'pil_low_n', gold, { thickness: 0.34 });
    rookPillar.group.add(slidingArchTower({
      lengthZ: 2, shaftDepth: 5.5, roofHeight: 1.85, pal: plum, roofPal: night, trimPal: gold
    }));
    g.block('pil_low_n');

    // Mechanism 3: Vertical-Plane 3-Tile Arched Drawbridge (-2, 0.72, -3, axis: 'x')
    const roostFlip = new Rotator({
      builder: b, id: 'roost_flip', position: new THREE.Vector3(-2, 0.72, -3),
      axis: 'x', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.54, 0, 0),
      dialColor: 0x553a56, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    const rfTileS = roostFlip.addTile(0, 0.28, 1, 'rf_s', amber, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const rfTileC = roostFlip.addTile(0, 0.28, 0, 'rf_c', gold, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const rfTileN = roostFlip.addTile(0, 0.28, -1, 'rf_n', amber, { hitboxOnly: true, w: 0.84, d: 0.84 });
    roostFlip.group.add(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 2.84), plum.material));
    for (const tz of [-1, 0, 1]) {
      for (const sideY of [0.285, -0.285]) {
        const inlay = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.02, 0.68),
          tz === 0 ? gold.material : amber.material
        );
        inlay.position.set(0, sideY, tz);
        roostFlip.group.add(inlay);
      }
    }
    roostFlip.group.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.06, 12).rotateZ(Math.PI / 2),
      gold.material
    ));
    const syncRoostFlip = () => {
      const signY = Math.cos(roostFlip.group.rotation.x) >= 0 ? 0.28 : -0.28;
      for (const t of [rfTileS, rfTileC, rfTileN]) t.position.y = signY;
      for (const t of roostFlip.tiles) t.local.y = signY;
      roostFlip.updateNodes();
    };
    roostFlip.onChange = syncRoostFlip;
    syncRoostFlip();
    roostFlip.locked = true;

    let gateUp = false;
    let crowOnPlate = false;
    let crow2OnPlate = false;
    let idaOnPlate = false;
    let crowMarching = false;
    let crow2Marching = false;

    g.chain(['plaza_c', 'start', 'plaza_a', 'plaza_b', 'east0']);
    g.link('plaza_c', 'plaza_b');
    g.link('plaza_a', 'east1');
    g.chain(east.map((_, i) => 'east' + i));
    g.chain(['east3', 'gal_step', 'gal_a', 'gal_step2', 'plate']);
    g.chain(['sh_w', 'sh_e']);
    g.chain(['pil_low_s', 'pil_low_n']);
    g.chain(['rf_s', 'rf_c', 'rf_n']);
    g.chain(['roost_step', 'roost_a']);
    g.block(highHold);
    g.chain([landing, perchWest, ...stairs, foot]);

    g.rule(['east5', 'sh_e'], () => eastShuttle.index === 1);
    g.rule(['sh_w', 'west5'], () => eastShuttle.index === 0);
    g.rule([holdNode, 'sh_w'], () => eastShuttle.index === 1 && !crowOnPlate && !crowMarching);

    g.rule(['west5', 'pil_low_s'], () => rookPillar.index === 0);
    g.rule(['pil_low_n', 'west2'], () => crow2OnPlate && rookPillar.index === 0);
    g.rule(['pil_low_s', landing], () => rookPillar.index === 1);

    g.rule(['west2', gateStone, 'roost_step'], () => gateUp);
    g.rule([foot, gateStone], () => gateUp);
    g.rule(['roost_a', 'rf_s'], () => crow2OnPlate && roostFlip.stepIndex === 0);
    g.rule(['rf_n', actPortal], () => crow2OnPlate && roostFlip.stepIndex === 0);
    g.rule(['roost_a', 'rf_n'], () => crow2OnPlate && roostFlip.stepIndex === 2);
    g.rule(['rf_s', actPortal], () => crow2OnPlate && roostFlip.stepIndex === 2);

    // Act I decor & water
    b.decor(brokenBelfry(plum),
      { x: 1, y: 2, z: 0, w: 0.96, h: 1.32, d: 0.96, name: 'fallenBelfry', act: 1 });
    const cradlePost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.25, 10), gold.material);
    cradlePost1.position.set(-2, 0.08, -3);
    act1.group.add(cradlePost1);

    b.decor(dome({ radius: 0.48, height: 1.3, bodyPal: plum, gold: 0xffd489 }),
      { x: 5, y: 0, z: -1, w: 0.96, h: 1.8, d: 0.96, name: 'startDome', act: 1 });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }),
      { x: 5, y: -1, z: 5, w: 0.4, h: 0.95, d: 0.4, name: 'lamp2', act: 1 });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }),
      { x: -4, y: -1, z: 2, w: 0.4, h: 0.95, d: 0.4, name: 'lamp4', act: 1 });
    b.decor(lantern({ color: 0xffd68a, post: 0.55 }),
      { x: 0, y: 2, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'lamp5', act: 1 });
    b.decor(dome({ radius: 0.44, height: 1.15, bodyPal: plum, gold: 0xffd489 }),
      { x: 0, y: 1, z: 0, w: 0.9, h: 1.65, d: 0.9, name: 'courtDome', act: 1 });

    b.decor(dome({ radius: 0.46, height: 1.25, bodyPal: plum, gold: 0xffe0a0 }),
      { x: -2, y: 1, z: -6, w: 0.92, h: 1.75, d: 0.92, name: 'roostDome', act: 1 });
    b.decor(minaret({ height: 1.35, radius: 0.21, pal: plum, gold: 0xffd98a }),
      { x: -1, y: 1, z: -5, w: 0.56, h: 1.9, d: 0.56, name: 'roostSpire', act: 1 });
    b.decor(banner({ height: 1.5, color: 0xffb454, pal: plum }),
      { x: -3, y: 1, z: -5, w: 0.4, h: 1.5, d: 0.4, name: 'roostBanner', act: 1 });

    const plateProp = pressurePlate({ color: 0xffb454, pal: gold });
    b.decor(plateProp, { x: 1, y: 2, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'plateProp', soft: true, act: 1 });
    const holdProp = holdPlate({ color: 0xffd54f, pal: amber });
    b.decor(holdProp, { x: 1, y: 0, z: 4, w: 0.88, h: 0.2, d: 0.88, name: 'holdProp', soft: true, act: 1 });
    const highHoldProp = holdPlate({ color: 0xffd54f, pal: gold });
    b.decor(highHoldProp, { x: -3, y: 2, z: 3, w: 0.88, h: 0.2, d: 0.88, name: 'highHoldProp', soft: true, act: 1 });

    const guideCrow = new Crow([new THREE.Vector3(1, 0, 7)]);
    guideCrow.group.rotation.y = Math.PI;
    act1.group.add(guideCrow.group);

    const sentryCrow = new Crow([new THREE.Vector3(-2, 0.02, 3)]);
    sentryCrow.group.rotation.y = -Math.PI / 2;
    act1.group.add(sentryCrow.group);

    const ambientCrows = [
      new Crow([new THREE.Vector3(5, -1, 3), new THREE.Vector3(5, -1, 4)]),
      new Crow([new THREE.Vector3(-4, -1, 5), new THREE.Vector3(-4, -1, 4)])
    ];
    ambientCrows.forEach(c => act1.group.add(c.group));

    const water1 = water({ size: 42, deep: 0x1d1836, shallow: 0x4c3a6a, opacity: 0.95 });
    water1.position.y = -2.7;
    water1.userData.noFrame = true;
    act1.group.add(water1);

    [[-5, 6, 0xffb454], [6, 7, 0xffb454], [-5, -1, 0xc9a6ff]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0x764f77, scale: 0.92 }),
        { x: lx, y: -2.68, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l6Lotus_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(armillaryRing({ radius: 1.45, color: 0xffd489, accent: 0x9d95cc }),
      { x: -4, y: 4.4, z: -8.5, w: 3.0, h: 3.0, d: 3.0, name: 'twilightArmillary', soft: true, noFrame: true, act: 1 });
    b.decor(floatingObelisk({ height: 1.5, pal: plum, gemColor: 0xffb454 }),
      { x: 6.4, y: 1.8, z: -2.2, w: 0.8, h: 1.8, d: 0.8, name: 'eastObelisk', soft: true, noFrame: true, act: 1 });

    /* ============================================================= ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -0.6 } });
    const belfry = b.terrain({ name: 'belfry', palette: 'night', baseY: -7, act: 2 });
    const bLedge = (x, y, z, pal = 'shadow') => belfry.cell(x, y, z, { walkable: false, palette: pal });

    // East Landing (y = 0)
    const a2Entry = belfry.cell(3, 0, 2, { id: 'a2_entry' });
    const a2E1 = belfry.cell(2, 0, 2, { id: 'a2_e1' });
    const a2E2 = belfry.cell(1, 0, 2, { id: 'a2_e2' });
    bLedge(4, 0, 2);
    bLedge(0, -2, 2);  // socket under a2_lift_a
    bLedge(-2, -2, 0); // socket under a2_lift_b

    // Mid Mezzanine & Counterweight Clutch Crystal (y = 2)
    const a2M1 = belfry.cell(0, 2, 1, { id: 'a2_m1' });
    const a2M2 = belfry.cell(0, 2, 0, { id: 'a2_m2' });
    const a2Clutch = belfry.cell(-1, 2, 0, { id: 'a2_clutch', palette: 'gold' });
    bLedge(1, 2, 0);

    // Lower West Weight Plate (y = 0) for Belfry Crow #3
    const a2Hold = belfry.cell(-2, 0, 1, { id: 'a2_hold', palette: 'gold' });
    bLedge(-3, 0, 1);

    // North Belfry Altar beyond Vertical Flip-Bridge (y = 2)
    bLedge(-2, 0, -2); // submerged axle pier below a2_belfry_flip
    const goalCell = belfry.cell(-2, 2, -4, { id: 'goal', palette: 'gold' });
    bLedge(-2, 2, -5);
    bLedge(-3, 2, -4);
    bLedge(-1, 2, -4);

    // Act II Mechanisms: Coupled Sliding Arch-Towers (a2_lift_a & a2_lift_b)
    const a2LiftA = new Elevator({
      builder: b, id: 'a2_lift_a', position: new THREE.Vector3(0, 0, 2),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'amber', handleOffset: { x: 0, y: 0.85, z: 0.48, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 2
    }).attach(act2.group);
    a2LiftA.addTile(0, 0, 0, 'a2_la_tile', gold, { thickness: 0.34 });
    a2LiftA.group.add(slidingArchTower({
      lengthZ: 1, shaftDepth: 5.5, roofHeight: 1.8, pal: plum, roofPal: night, trimPal: gold, pilaster: 'z+'
    }));
    const collarA = couplingCollar({ radius: 0.54, color: 0xffd54f });
    collarA.position.y = -0.34;
    a2LiftA.group.add(collarA);

    const a2LiftB = new Elevator({
      builder: b, id: 'a2_lift_b', position: new THREE.Vector3(-2, 2, 0),
      axis: 'y', positions: [0, 2], initialIndex: 1,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'amber', handleOffset: { x: 0, y: 1.45, z: 0.48, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 2
    }).attach(act2.group);
    a2LiftB.addTile(0, 0, 0, 'a2_lb_tile', amber, { thickness: 0.34 });
    a2LiftB.group.add(slidingArchTower({
      lengthZ: 1, shaftDepth: 5.5, roofHeight: 1.8, pal: plum, roofPal: night, trimPal: gold, pilaster: 'none'
    }));
    const collarB = couplingCollar({ radius: 0.54, color: 0xffd54f });
    collarB.position.y = -0.34;
    a2LiftB.group.add(collarB);
    g.block('a2_lb_tile');

    let a2Coupled = true;
    coupleElevators(a2LiftA, a2LiftB, { inverse: true, isEnabled: () => a2Coupled });

    // Final Vertical-Plane 3-Tile Drawbridge (-2, 1.72, -2, axis: 'x')
    const a2Flip = new Rotator({
      builder: b, id: 'a2_belfry_flip', position: new THREE.Vector3(-2, 1.72, -2),
      axis: 'x', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.54, 0, 0),
      dialColor: 0x553a56, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    const bfTileS = a2Flip.addTile(0, 0.28, 1, 'a2_bf_s', amber, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const bfTileC = a2Flip.addTile(0, 0.28, 0, 'a2_bf_c', gold, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const bfTileN = a2Flip.addTile(0, 0.28, -1, 'a2_bf_n', amber, { hitboxOnly: true, w: 0.84, d: 0.84 });
    a2Flip.group.add(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 2.84), plum.material));
    for (const tz of [-1, 0, 1]) {
      for (const sideY of [0.285, -0.285]) {
        const inlay = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.02, 0.68),
          tz === 0 ? gold.material : amber.material
        );
        inlay.position.set(0, sideY, tz);
        a2Flip.group.add(inlay);
      }
    }
    a2Flip.group.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.06, 12).rotateZ(Math.PI / 2),
      gold.material
    ));
    const syncA2Flip = () => {
      const signY = Math.cos(a2Flip.group.rotation.x) >= 0 ? 0.28 : -0.28;
      for (const t of [bfTileS, bfTileC, bfTileN]) t.position.y = signY;
      for (const t of a2Flip.tiles) t.local.y = signY;
      a2Flip.updateNodes();
    };
    a2Flip.onChange = syncA2Flip;
    syncA2Flip();
    a2Flip.locked = true;

    let a2CrowOnPlate = false;
    let a2CrowMarching = false;
    let a2ClutchUsed = false;

    g.chain([a2Entry, a2E1, a2E2]);
    g.chain([a2M1, a2M2, a2Clutch]);
    g.chain(['a2_bf_s', 'a2_bf_c', 'a2_bf_n']);
    g.block(a2Hold);

    g.rule([a2E2, 'a2_la_tile'], () => a2LiftA.index === 0);
    g.rule(['a2_la_tile', a2M1], () => a2LiftA.index === 1);
    g.rule([a2Clutch, 'a2_lb_tile'], () => a2CrowOnPlate && a2LiftB.index === 1);

    g.rule(['a2_lb_tile', 'a2_bf_s'], () => a2CrowOnPlate && a2LiftB.index === 1 && a2Flip.stepIndex === 0);
    g.rule(['a2_bf_n', goalCell], () => a2CrowOnPlate && a2Flip.stepIndex === 0);
    g.rule(['a2_lb_tile', 'a2_bf_n'], () => a2CrowOnPlate && a2LiftB.index === 1 && a2Flip.stepIndex === 2);
    g.rule(['a2_bf_s', goalCell], () => a2CrowOnPlate && a2Flip.stepIndex === 2);

    // Act II Decor, Crow & Water
    const cradlePost2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.25, 10), gold.material);
    cradlePost2.position.set(-2, 1.08, -2);
    act2.group.add(cradlePost2);

    b.decor(dome({ radius: 0.44, height: 1.15, bodyPal: plum, gold: 0xffd489 }),
      { x: 4, y: 0, z: 2, w: 0.9, h: 1.65, d: 0.9, name: 'a2StartDome', act: 2 });
    b.decor(brokenBelfry(plum),
      { x: 1, y: 2, z: 0, w: 0.96, h: 1.32, d: 0.96, name: 'a2Belfry', act: 2 });
    const a2ClutchProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0x52e0d4, pal: plum });
    b.decor(a2ClutchProp, { x: -1, y: 2, z: 0, w: 0.88, h: 0.65, d: 0.88, name: 'a2ClutchProp', soft: true, act: 2 });
    const a2HoldProp = holdPlate({ color: 0xffd54f, pal: gold });
    b.decor(a2HoldProp, { x: -2, y: 0, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'a2HoldProp', soft: true, act: 2 });

    b.decor(goalAltar({ gem: 0xffc266, pal: amber, halo: 0xfff0d0 }),
      { x: -2, y: 2, z: -4, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 2 });
    b.decor(dome({ radius: 0.46, height: 1.25, bodyPal: plum, gold: 0xffe0a0 }),
      { x: -2, y: 2, z: -5, w: 0.92, h: 1.75, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(minaret({ height: 1.35, radius: 0.21, pal: plum, gold: 0xffd98a }),
      { x: -1, y: 2, z: -4, w: 0.56, h: 1.9, d: 0.56, name: 'a2GoalSpire', act: 2 });
    b.decor(banner({ height: 1.5, color: 0xffb454, pal: plum }),
      { x: -3, y: 2, z: -4, w: 0.4, h: 1.5, d: 0.4, name: 'a2GoalBanner', act: 2 });

    const belfryCrow = new Crow([new THREE.Vector3(-2, 2.02, 0)]);
    belfryCrow.group.rotation.y = 0; // facing +Z toward a2_hold (-2, 0, 1)
    act2.group.add(belfryCrow.group);

    const water2 = water({ size: 42, deep: 0x130e29, shallow: 0x3b2a58, opacity: 0.95 });
    water2.position.y = -2.7;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    /* ============================================================ RUNTIME */
    const carrier = passageDeck(act1.group, 'lift', plum, -2, 1, -5);
    let transitioned = false;

    const updateGateState = () => {
      const shouldBeUp = crowOnPlate || idaOnPlate;
      if (shouldBeUp === gateUp) return;
      gateUp = shouldBeUp;
      holdProp.userData.setPressed(shouldBeUp);
      sound.playSwitch();
      gateTerrain.motion?.stop();
      g.block(gateStone);
      gateTerrain.motion = new TWEEN.Tween(gateGroup.position)
        .to({ y: shouldBeUp ? 0 : -3.2 }, 680)
        .easing(shouldBeUp ? TWEEN.Easing.Cubic.Out : TWEEN.Easing.Quadratic.In)
        .onComplete(() => {
          if (shouldBeUp) sound.playRotateSnap();
          gateTerrain.syncNodes();
          if (shouldBeUp) g.unblock(gateStone);
          gateTerrain.motion = null;
        })
        .start();
    };

    const checkCrowMarch = () => {
      if (crowOnPlate || crowMarching || eastShuttle.inTransit || eastShuttle.index !== 1) {
        if (!crowOnPlate && !crowMarching) guideCrow.squawk();
        return;
      }
      crowMarching = true;
      eastShuttle.setLocked(true, { animate: false, silent: true });
      guideCrow.squawk();
      guideCrow.marchTo(new THREE.Vector3(1, 0.072, 4), () => {
        crowOnPlate = true;
        call.locked = crow2OnPlate;
        updateGateState();
        crowMarching = false;
        eastShuttle.setLocked(false, { animate: false, silent: true });
        guideCrow.squawk();
        g.refresh();
      });
    };

    const checkCrow2March = () => {
      if (crow2OnPlate || crow2Marching || rookPillar.inTransit || rookPillar.index !== 1) {
        if (!crow2OnPlate && !crow2Marching) sentryCrow.squawk();
        return;
      }
      crow2Marching = true;
      rookPillar.setLocked(true, { animate: false, silent: true });
      sentryCrow.squawk();
      sentryCrow.marchTo(new THREE.Vector3(-3, 2.072, 3), () => {
        crow2OnPlate = true;
        call.locked = crowOnPlate;
        crow2Marching = false;
        rookPillar.setLocked(false, { animate: false, silent: true });
        highHoldProp.userData.setPressed(true);
        g.unblock('pil_low_n');
        sentryCrow.squawk();
        roostFlip.setLocked(false);
        ctx?.spawnPulse?.(new THREE.Vector3(-3, 2.06, 3), 0xffc078);
        ctx?.spawnPulse?.(new THREE.Vector3(-2, 1.06, -3), 0xffc078);
        ctx?.shiftAtmosphere({ skyTop: '#1d1638', skyBottom: '#7d5382', haze: '#4b3363', hazeAmount: 0.22 });
        g.refresh();
      });
    };

    const call = bell(b, 1, [1.72, 2.75, 0.15], () => {
      checkCrowMarch();
      checkCrow2March();
    });
    eastShuttle.supportsTile = id => id === 'sh_w' || call.inTransit;
    rookPillar.supportsTile = () => call.inTransit;
    call.supportsTile = () => eastShuttle.inTransit || rookPillar.inTransit || crowMarching || crow2Marching;

    rookPillar.onChange = () => {
      if (!crow2OnPlate && !crow2Marching) {
        sentryCrow.group.position.set(-2, rookPillar.group.position.y + 0.02, 3);
      }
    };

    const syncBelfryCrow = () => {
      if (!a2CrowOnPlate && !a2CrowMarching) {
        belfryCrow.group.position.set(-2, a2LiftB.group.position.y + 0.02, 0);
      }
    };
    const prevA2A = a2LiftA.onChange;
    a2LiftA.onChange = self => {
      prevA2A?.(self);
      syncBelfryCrow();
    };
    const prevA2B = a2LiftB.onChange;
    a2LiftB.onChange = self => {
      prevA2B?.(self);
      syncBelfryCrow();
    };

    const checkA2CrowMarch = () => {
      if (a2CrowOnPlate || a2CrowMarching || a2LiftB.inTransit || a2LiftB.index !== 0) {
        if (!a2CrowOnPlate && !a2CrowMarching) belfryCrow.squawk();
        return;
      }
      a2CrowMarching = true;
      a2LiftB.setLocked(true, { animate: false, silent: true });
      belfryCrow.squawk();
      belfryCrow.marchTo(new THREE.Vector3(-2, 0.072, 1), () => {
        a2CrowOnPlate = true;
        a2Bell.locked = true;
        a2CrowMarching = false;
        a2LiftB.setLocked(false, { animate: false, silent: true });
        a2HoldProp.userData.setPressed(true);
        g.unblock('a2_lb_tile');
        belfryCrow.squawk();
        a2Flip.setLocked(false);
        ctx?.spawnPulse?.(new THREE.Vector3(-2, 0.06, 1), 0xffd54f);
        ctx?.spawnPulse?.(new THREE.Vector3(-2, 2.06, -2), 0xffd54f);
        g.refresh();
      });
    };

    const a2Bell = bell(b, 2, [0.15, 3.35, -0.35], checkA2CrowMarch, 'a2_bell');
    a2LiftB.supportsTile = () => a2Bell.inTransit;
    a2Bell.supportsTile = () => a2LiftB.inTransit || a2CrowMarching;

    const tripPlate = () => {
      if (call.locked === false) return;
      call.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
    };

    const toggleA2Clutch = () => {
      a2Coupled = !a2Coupled;
      sound.playToggle(a2Coupled);
      a2ClutchProp.userData.setState(!a2Coupled);
      collarA.userData.setCoupled(a2Coupled);
      collarB.userData.setCoupled(a2Coupled);
      if (!a2ClutchUsed) {
        a2ClutchUsed = true;
        a2Bell.locked = false;
      }
      ctx?.spawnPulse?.(new THREE.Vector3(-1, 2.06, 0), a2Coupled ? 0xffd54f : 0x52e0d4);
    };

    const enterUpperBelfry = () => {
      if (transitioned) return;
      transitioned = true;
      ctx?.transitionAct({
        fromAct: 1,
        toAct: 2,
        entryNodeId: 'a2_entry',
        carrier,
        title: '钟楼高阁',
        subtitle: 'The Upper Belfry',
        skyTop: '#16112e',
        skyBottom: '#573668',
        haze: '#34224a',
        hazeAmount: 0.22,
        ambientFreq: 146.83,
        ambientMode: 'mystic',
        frameOpts: act2.frame
      });
    };

    let crowClock = 0;

    return {
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },

      onEnterNode(id) {
        if (id === 'plate') tripPlate();
        else if (id === 'hold_plate') {
          idaOnPlate = true;
          updateGateState();
        } else if (id === 'act_portal') {
          enterUpperBelfry();
        } else if (id === 'a2_clutch') {
          toggleA2Clutch();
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
        belfryCrow.destroy();
        for (const c of ambientCrows) c.destroy();
      }
    };
  }
};
