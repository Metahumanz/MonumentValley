// Level 6 · 鸦巢 — The Rookery
// Birds follow a completed path to its next roost. The marked end of
// the belfry bridge can send its passenger to either of two balconies.
// Time alone never changes a solved junction.

import {
  dome, minaret, lantern, pressurePlate, holdPlate, goalAltar,
  banner, water, couplingCollar, lotusBeacon, slidingArchTower
} from '../core/props.js';
import { Rotator, Elevator, coupleElevators } from '../mechanisms.js';
import { Crow } from '../entities.js';
import { passageDeck } from './crossings.js';
import { sound } from '../audio.js';

function sealSignalPillar(pal, glowHex = 0xffd54f) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.42), pal.material);
  base.position.y = 0.36;
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.48), new THREE.MeshBasicMaterial({ color: 0x3b2c4e }));
  collar.position.y = 0.74;
  const gemMat = new THREE.MeshBasicMaterial({ color: 0x5d5072 });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gemMat);
  gem.position.y = 0.98;
  g.add(base, collar, gem);
  g.userData.setLit = lit => {
    gemMat.color.setHex(lit ? glowHex : 0x5d5072);
    gem.scale.setScalar(lit ? 1.25 : 1.0);
  };
  return g;
}

export const level6 = {
  id: 6,
  title: '第六章 · 鸦巢',
  subtitle: 'The Rookery',
  description: '搭桥引鸦，断路困守，双印齐明方启断桥。',
  theme: {
    grip: 'gem',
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
    ledge(4, -1, 0);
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

    // Crow #1 patrols (1,0,6); crosses shuttle at (1,0,5) -> hold_plate (1,0,4)
    rock.cell(1,0,6,{id:'crow1_home'});
    rock.cell(1,0,7,{id:'outer_turn'});
    rock.cell(0,0,4,{id:'inner_turn'});
    rock.cell(-4,2,3,{id:'upper_turn'});
    const holdNode = rock.cell(1, 0, 4, { id: 'hold_plate' });

    // Grounded masonry track bed under east_shuttle (z = 5, x = -1..2)
    for (let sx = -1; sx <= 2; sx++) ledge(sx, -1, 5);

    // West arm: west5 (-2,0,5) -> rook_pillar (-2,y,3..4) -> west2 (-2,0,2) -> gate_stone (-2,0,1)
    rock.cell(-2, 0, 5, { id: 'west5' });
    ledge(-2, -2, 4); // submerged socket floor beneath rook_pillar
    ledge(-2, -2, 3);
    rock.cell(-2, 0, 2, { id: 'west2' });
    const highHold = rock.cell(-3, 2, 3, { id: 'high_hold', palette: 'gold' });
    // The amber gate retracts to walkway height while hold_plate is pressed
    const gateGroup = new THREE.Group();
    gateGroup.position.y = 1.65;
    act1.group.add(gateGroup);
    const gateTerrain = b.terrain({ name: 'gate', palette: 'amber', baseY: -7, parent: gateGroup, act: 1 });
    const gateStone = gateTerrain.cell(-2, 0, 1, { id: 'gate_stone' });
    g.block(gateStone);

    // Roost Lift Socket at (-2, 1, -5) -> ascends continuously into Act II Upper Belfry
    rock.stairs(-2, 1, 0, 'z+', 1, { id: 'roost_step' });
    rock.cell(-2, 1, -1, { id: 'roost_a' });
    ledge(-2, -1, -3); // submerged axle pier below roost_flip swing clearance

    const actPortal = rock.cell(-2, 1, -5, { id: 'act_portal', palette: 'gold' });
    ledge(-3, 1, -6);
    ledge(-3, 1, -5);
    ledge(-1, 1, -5);
    ledge(-1, 1, -1);

    // Side gallery — climbs out of east3 to Seal Plate (1, 2, 1) unlocking east_shuttle
    rock.stairs(2, 1, 3, 'x+', 1, { id: 'gal_step' });
    rock.cell(1, 1, 3, { id: 'gal_a' });
    rock.stairs(1, 2, 2, 'z+', 1, { id: 'gal_step2' });
    rock.cell(1, 2, 1, { id: 'plate' });
    ledge(0, 1, 0);
    ledge(0, 2, 1);
    ledge(1, 2, 0);

    // Mechanism 1: Horizontal 2-Tile Bridge Shuttle (starts locked West at x = 0; slide East to bridge Crow #1)
    const eastShuttle = new Elevator({
      builder: b, id: 'east_shuttle', position: new THREE.Vector3(0, 0, 5),
      axis: 'x', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'x', gripDots: 3,
      handlePalette: 'amber', handleOffset: { x: 0.12, y: -0.10, z: 0.49, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 1
    }).attach(act1.group);
    eastShuttle.addTile(-1, 0, 0, 'sh_w', gold, { thickness: 0.56 });
    eastShuttle.addTile(0, 0, 0, 'sh_e', amber, { thickness: 0.56 });
    eastShuttle.locked = true;

    // Mechanism 2: Grounded 2-Story Sliding Arch-Tower (-2, y, 3..4, positions y = 0 or 2)
    const rookPillar = new Elevator({
      builder: b, id: 'rook_pillar', position: new THREE.Vector3(-2, 0, 3),
      axis: 'y', positions: [-.68, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'plum', handleOffset: { x: 0.48, y: 0.85, z: -.34, rotY: Math.PI / 2, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 1
    }).attach(act1.group);
    rookPillar.addTile(0, 0, 1, 'pil_low_s', amber, { thickness: 0.34 });
    rookPillar.addTile(0, 0, 0, 'pil_low_n', gold, { thickness: 0.34 });
    rookPillar.group.add(slidingArchTower({
      lengthZ: 2, shaftDepth: 5.5, roofHeight: 1.85, pal: plum, roofPal: night, trimPal: gold, pilaster: 'none'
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
    roostFlip.addTile(0, 0.28, 1, 'rf_s', amber, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    roostFlip.addTile(0, 0.28, 0, 'rf_c', gold, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    roostFlip.addTile(0, 0.28, -1, 'rf_n', amber, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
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
    roostFlip.updateNodes();
    roostFlip.locked = true;

    let gateUp = false;
    let plateTripped = false;
    let idaOnHoldPlate = false;
    let idaOnGateStone = false;

    g.chain(['plaza_c', 'start', 'plaza_a', 'east1']);
    g.chain(east.map((_, i) => 'east' + i));
    g.chain(['east3', 'gal_step', 'gal_a', 'gal_step2', 'plate']);
    g.chain(['sh_w', 'sh_e']);
    g.chain(['pil_low_s', 'pil_low_n']);
    g.chain(['rf_s', 'rf_c', 'rf_n']);
    g.chain(['roost_step', 'roost_a']);
    g.link('outer_turn','crow1_home');
    g.link('inner_turn','hold_plate');
    g.link('high_hold','upper_turn');
    g.rule(['crow1_home','sh_w'],()=>eastShuttle.index===1);
    g.rule(['pil_low_n','high_hold'],()=>rookPillar.index===1);

    g.rule(['east5', 'sh_e'], () => eastShuttle.index === 1);
    g.rule(['sh_w', 'west5'], () => eastShuttle.index === 0);
    g.rule([holdNode, 'sh_w'], () => eastShuttle.index === 1);

    g.rule(['west5', 'pil_low_s'], () => rookPillar.index === 0 && rookPillar.positions[0]===0);
    g.rule(['pil_low_n', 'west2'], () => rookPillar.index === 0 && rookPillar.positions[0]===0);

    g.rule(['west2', gateStone, 'roost_step'], () => gateUp);
    // Physical alignment governs roost_flip walkability; handle lock gates turning without Crow #2
    g.rule(['roost_a', 'rf_s'], () => roostFlip.stepIndex === 0);
    g.rule(['rf_n', actPortal], () => roostFlip.stepIndex === 0);
    g.rule(['roost_a', 'rf_n'], () => roostFlip.stepIndex === 2);
    g.rule(['rf_s', actPortal], () => roostFlip.stepIndex === 2);

    // Act I decor & water
    b.decor(dome({ roof: 'rook', radius: 0.36, height: 0.58, bodyPal: plum, gold: 0xffd489 }),
      { x: 1, y: 2, z: 0, w: 0.72, h: 0.88, d: 0.72, name: 'galleryDome', act: 1 });
    const cradlePost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.25, 10), gold.material);
    cradlePost1.position.set(-2, 0.08, -3);
    act1.group.add(cradlePost1);

    b.decor(dome({ roof: 'rook', radius: 0.48, height: 1.3, bodyPal: plum, gold: 0xffd489 }),
      { x: 5, y: 0, z: -1, w: 0.96, h: 1.8, d: 0.96, name: 'startDome', act: 1 });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }),
      { x: 4, y: 0, z: -1, w: 0.4, h: 1.0, d: 0.4, name: 'lampStart', act: 1 });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }),
      { x: 0, y: 2, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'lamp5', act: 1 });
    b.decor(dome({ roof: 'rook', radius: 0.44, height: 1.15, bodyPal: plum, gold: 0xffd489 }),
      { x: 0, y: 1, z: 0, w: 0.9, h: 1.65, d: 0.9, name: 'courtDome', act: 1 });

    b.decor(dome({ roof: 'rook', radius: 0.46, height: 1.25, bodyPal: plum, gold: 0xffe0a0 }),
      { x: -3, y: 1, z: -6, w: 0.92, h: 1.75, d: 0.92, name: 'roostDome', act: 1 });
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

    // Act I couriers advance only when a route opens.
    const guideCrow = new Crow([new THREE.Vector3(1, 0, 6)]);
    act1.group.add(guideCrow.group);

    const sentryCrow = new Crow([new THREE.Vector3(-2, 0.02, 3)]);
    act1.group.add(sentryCrow.group);

    const water1 = water({ size: 42, deep: 0x1d1836, shallow: 0x4c3a6a, opacity: 0.95 });
    water1.position.y = -2.7;
    water1.userData.noFrame = true;
    act1.group.add(water1);

    [[-5, 6, 0xffb454], [6, 7, 0xffb454], [-5, -1, 0xc9a6ff]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0x764f77, scale: 0.92 }),
        { x: lx, y: -2.68, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l6Lotus_${i}`, soft: true, noFrame: true, act: 1 });
    });

    /* ============================================================= ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -0.6 } });
    const belfry = b.terrain({ name: 'belfry', palette: 'night', baseY: -7, act: 2 });
    const bLedge = (x, y, z, pal = 'shadow') => belfry.cell(x, y, z, { walkable: false, palette: pal });

    // East Entry (y = 0)
    const a2Entry = belfry.cell(4, 0, 2, { id: 'a2_entry' });
    const a2E1 = belfry.cell(3, 0, 2, { id: 'a2_e1' });
    bLedge(5, 0, 2);
    bLedge(2, -2, 2); // socket under a2_lift_a

    // Upper East Gallery (y = 2) leading to Central Turnstile Diverter (0, 2, -1)
    const a2M1 = belfry.cell(2, 2, 1, { id: 'a2_m1' });
    // The lift cable pulls the middle stone up only on its return stroke.
    const linkRack=new THREE.Group();
    act2.group.add(linkRack);
    linkRack.position.y=-1.15;
    const linkDeck=b.terrain({name:'galleryJoint',parent:linkRack,palette:'night',act:2,grounded:false});
    const a2M2 = linkDeck.cell(2, 2, 0, { id: 'a2_m2' });
    const jack=new THREE.Mesh(new THREE.CylinderGeometry(.31,.36,3.4,8),amber.material);
    jack.position.set(2,.07,0);
    linkRack.add(jack);
    const a2M3 = belfry.cell(2, 2, -1, { id: 'a2_m3' });
    bLedge(0, 1, -1); // central diverter pier
    belfry.cell(3,2,-1,{id:'east_balcony'}); // decorative lantern balcony east of gallery

    // North siding holds a misdirected bird until the next alignment.
    belfry.cell(0,2,-3,{id:'north_roost'});
    belfry.cell(1,2,-3,{id:'north_turn'});

    // South Seal #1 Plate (y = 2) for patrolling Belfry Crow A (also pressable by Ida)
    // The lower bird releases a second landing on the same rack as its lift.
    // Until then the upper bird has no south dock to step onto.
    bLedge(0,-1.02,1);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.48,.19,.26),plum.material);
    crossbar.position.set(-1,-1.19,1);
    act2.group.add(crossbar);
    const brass = new THREE.Mesh(new THREE.BoxGeometry(1.48,.048,.28),gold.material);
    crossbar.add(brass);
    const southRack = new THREE.Group();
    act2.group.add(southRack);
    const southDeck = b.terrain({name:'southRack',parent:southRack,act:2,grounded:false,palette:'gold'});
    const a2SouthHold = southDeck.cell(0,2,1,{id:'a2_south_hold'});
    for (const x of [-.26,.26]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.078,.078,2.18,8),gold.material);
      shaft.position.set(x,-.04,1);
      southRack.add(shaft);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.14,.16,.12,8),amber.material);
      foot.position.set(x,-.97,1);
      act2.group.add(foot);
    }


    // Upper West Hub & Crow A Patrol Ledge (y = 2)
    const a2WestHub = belfry.cell(-2, 2, -1, { id: 'a2_west_hub' });
    belfry.cell(-3,2,-1,{id:'hub_turn'}); // patrol perch west of hub

    // West Lift Socket (-2, y, 1) & Lower Seal #2 Hold-Plate (-2, 0, 2) for Belfry Crow B
    bLedge(-2, -2, 1);
    const a2WestHold = belfry.cell(-2, 0, 2, { id: 'a2_west_hold', palette: 'gold' });
    belfry.cell(-3,0,2,{id:'west_turn'});

    // North Belfry Altar beyond Vertical Drawbridge (-2, 1.72, -3)
    bLedge(-2, -1, -3); // submerged axle cradle pier below a2_belfry_flip
    const goalCell = belfry.cell(-2, 2, -5, { id: 'goal', palette: 'gold' });
    bLedge(-2, 2, -6);
    bLedge(-3, 2, -5);
    bLedge(-1, 2, -5);
    bLedge(-3, 2, -6);
    bLedge(-1, 2, -6);

    // Coupled Twin Sliding Arch-Towers (a2_lift_a active at (2,y,2), handleless counterweight slave a2_lift_b at (-2,y,1))
    const a2LiftA = new Elevator({
      builder: b, id: 'a2_lift_a', position: new THREE.Vector3(2, 0, 2),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'amber', handleOffset: { x: 0, y: 1.45, z: 0.48, fixed: true },
      handleColor: 0xffd54f,
      noRiderMove: false,
      act: 2
    }).attach(act2.group);
    a2LiftA.addTile(0, 0, 0, 'a2_la_tile', gold, { thickness: 0.34 });
    a2LiftA.group.add(slidingArchTower({
      lengthZ: 1, shaftDepth: 5.5, roofHeight: 1.8, pal: plum, roofPal: night, trimPal: gold, pilaster: 'none'
    }));
    const collarA = couplingCollar({ radius: 0.54, color: 0xffd54f });
    collarA.position.y = -0.34;
    a2LiftA.group.add(collarA);

    const a2LiftB = new Elevator({
      builder: b, id: 'a2_lift_b', position: new THREE.Vector3(-2, 2, 1),
      axis: 'y', positions: [0, 2], initialIndex: 1,
      handle: false,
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

    coupleElevators(a2LiftA, a2LiftB, { inverse: true });

    // Central 3-Tile Crow-Divert Turnstile at (0, 2, -1) — starts N-S (step 1)
    const a2Diverter = new Rotator({
      builder: b, id: 'a2_diverter', position: new THREE.Vector3(0, 2, -1),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.72, -0.45, 0.72),
      dialColor: 0x553a56, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    a2Diverter.addTile(-1, 0, 0, 'dv_w', night, { w: 0.84, d: 0.84 });
    a2Diverter.addTile(0, 0, 0, 'dv_c', gold, { w: 0.86, d: 0.86 });
    a2Diverter.addTile(1, 0, 0, 'dv_e', night, { w: 0.84, d: 0.84 });
    a2Diverter.updateNodes();

    // Final Vertical-Plane 3-Tile Drawbridge (-2, 1.72, -3, axis: 'x')
    const a2Flip = new Rotator({
      builder: b, id: 'a2_belfry_flip', position: new THREE.Vector3(-2, 1.72, -3),
      axis: 'x', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.54, 0, 0),
      dialColor: 0x553a56, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    a2Flip.addTile(0, 0.28, 1, 'a2_bf_s', amber, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    a2Flip.addTile(0, 0.28, 0, 'a2_bf_c', gold, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    a2Flip.addTile(0, 0.28, -1, 'a2_bf_n', amber, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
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
    a2Flip.updateNodes();
    a2Flip.locked = true;

    let idaOnA2SouthHold = false;

    g.chain([a2Entry, a2E1]);
    g.rule([a2M1,a2M2,a2M3],()=>linkRack.position.y===0 && !a2LiftA.inTransit);
    g.block(a2M2);
    g.chain(['dv_w', 'dv_c', 'dv_e']);
    g.chain(['a2_bf_s', 'a2_bf_c', 'a2_bf_n']);
    g.link('a2_m3','east_balcony');
    southDeck.cell(0,2,2,{id:'south_turn'});
    g.link('a2_south_hold','south_turn');
    g.link('a2_west_hold','west_turn');
    g.link('north_roost','north_turn');
    g.link('a2_west_hub','hub_turn');
    g.rule(['north_roost','dv_e'],()=>a2Diverter.stepIndex===1);
    g.rule(['north_roost','dv_w'],()=>a2Diverter.stepIndex===3);
    g.rule(['a2_lb_tile','a2_west_hold'],()=>a2LiftB.index===0);

    g.rule([a2E1, 'a2_la_tile'], () => a2LiftA.index === 0);
    g.rule(['a2_la_tile', a2M1], () => a2LiftA.index === 1);

    // Diverter E-W alignment (steps 0 or 2)
    g.rule([a2M3, 'dv_e'], () => a2Diverter.stepIndex === 0);
    g.rule(['dv_w', a2WestHub], () => a2Diverter.stepIndex === 0);
    g.rule([a2M3, 'dv_w'], () => a2Diverter.stepIndex === 2);
    g.rule(['dv_e', a2WestHub], () => a2Diverter.stepIndex === 2);

    // Diverter N-S alignment (steps 1 or 3: step 1 puts dv_w South (0,2,0) -> a2_south_hold)
    g.rule(['dv_w', a2SouthHold], () => a2Diverter.stepIndex === 1);
    g.rule(['dv_e', a2SouthHold], () => a2Diverter.stepIndex === 3);

    // Belfry flip-bridge walkability follows physical bridge alignment; handle locks until both seals lit
    g.rule([a2WestHub, 'a2_bf_s'], () => a2Flip.stepIndex === 0);
    g.rule(['a2_bf_n', goalCell], () => a2Flip.stepIndex === 0);
    g.rule([a2WestHub, 'a2_bf_n'], () => a2Flip.stepIndex === 2);
    g.rule(['a2_bf_s', goalCell], () => a2Flip.stepIndex === 2);

    // Act II Decor, Unobstructed Flanking Seal Beacons & Two Patrolling Crows
    const cradlePost2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.25, 10), gold.material);
    cradlePost2.position.set(-2, 1.08, -3);
    act2.group.add(cradlePost2);

    b.decor(dome({ roof: 'rook', radius: 0.44, height: 1.15, bodyPal: plum, gold: 0xffd489 }),
      { x: 5, y: 0, z: 2, w: 0.9, h: 1.65, d: 0.9, name: 'a2StartDome', act: 2 });
    b.decor(lantern({ color: 0xffb454, post: 0.65 }),
      { x: 3.39, y: 2, z: -1.38, w: 0.26, h: 1.1, d: 0.26, name: 'a2EastLantern', act: 2 });
    // The pale end picks up a bird at the west dock. The gold end
    // delivers it. Mirror their markings on the two destinations.
    const routeMark=(parent,x,y,z,pal)=>{
      const mark=new THREE.Mesh(new THREE.RingGeometry(.14,.22,4).rotateX(-Math.PI/2),pal.material);
      mark.position.set(x,y+.022,z);
      parent.add(mark);
    };
    routeMark(a2Diverter.group,-1,0,0,gold);
    routeMark(a2Diverter.group,1,0,0,night);
    routeMark(act2.group,0,2,-3,night);
    routeMark(act2.group,2,2,-1,night);
    const a2SouthHoldProp = holdPlate({ color: 0xffd54f, pal: gold });
    b.decor(a2SouthHoldProp, { x: 0, y: 2, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'a2SouthHoldProp', parent: southRack, soft: true, act: 2 });
    const a2WestHoldProp = holdPlate({ color: 0x52e0d4, pal: gold });
    b.decor(a2WestHoldProp, { x: -2, y: 0, z: 2, w: 0.88, h: 0.2, d: 0.88, name: 'a2WestHoldProp', soft: true, act: 2 });

    // Flanking beacons at (-1,2,-5) and (-3,2,-5) keep goal (-2,2,-5) 100% unobstructed
    const sealLampA = sealSignalPillar(plum, 0xffd54f);
    b.decor(sealLampA, { x: -1, y: 2, z: -5, w: 0.46, h: 1.15, d: 0.46, name: 'a2SealBeaconA', act: 2 });
    const sealLampB = sealSignalPillar(plum, 0x52e0d4);
    b.decor(sealLampB, { x: -3, y: 2, z: -5, w: 0.46, h: 1.15, d: 0.46, name: 'a2SealBeaconB', act: 2 });

    b.decor(goalAltar({ gem: 0xffc266, pal: amber, halo: 0xfff0d0 }),
      { x: -2, y: 2, z: -5, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 2 });
    b.decor(dome({ roof: 'rook', radius: 0.46, height: 1.25, bodyPal: plum, gold: 0xffe0a0 }),
      { x: -2, y: 2, z: -6, w: 0.92, h: 1.75, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(minaret({ height: 1.35, radius: 0.21, pal: plum, gold: 0xffd98a }),
      { x: -1, y: 2, z: -6, w: 0.56, h: 1.9, d: 0.56, name: 'a2GoalSpire', act: 2 });
    b.decor(banner({ height: 1.5, color: 0xffb454, pal: plum }),
      { x: -3, y: 2, z: -6, w: 0.4, h: 1.5, d: 0.4, name: 'a2GoalBanner', act: 2 });

    const belfryCrowA = new Crow([new THREE.Vector3(2, 2.02, -1)]);
    act2.group.add(belfryCrowA.group);

    const belfryCrowB = new Crow([new THREE.Vector3(-2, 2.02, 1)]);
    act2.group.add(belfryCrowB.group);

    const water2 = water({ size: 42, deep: 0x130e29, shallow: 0x3b2a58, opacity: 0.95 });
    water2.position.y = -2.7;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    /* ============================================================ RUNTIME */
    const carrier = passageDeck(act1.group, 'rook', plum, -2, 1, -5);
    const gallery=carrier.userData.gallery=[];
    for(let i=0;i<6;i++){
      const leaf=new THREE.Group();
      act1.group.add(leaf);
      leaf.position.set(-2,1,-5.5-i);
      leaf.visible=false;
      leaf.userData.noFrame=true;
      const part=(pal,w,h,d,x,y,z)=>{
        const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),pal.material);
        mesh.position.set(x,y,z);
        leaf.add(mesh);
      };
      part(night,.98,.25,.992,0,-.135,-.5);
      part(plum,.84,.04,.96,0,-.021,-.5);
      for(const side of [-1,1]){
        part(gold,.045,.045,.97,side*.44,-.015,-.5);
        part(amber,.085,.32,.09,side*.447,.125,-.93);
        part(gold,.055,.055,.99,side*.447,.29,-.5);
      }
      if(i%2===1)part(plum,.5,1.65,.62,0,-1.06,-.5);
      gallery.push(leaf);
    }
    let transitioned = false;

    const isIdaAt = ids => ids.some(id => ctx?.occupies?.(id));
    const setBlocked = (id, blocked) => (blocked ? g.block(id) : g.unblock(id));

    const pads=new Map([['hold_plate',holdProp],['high_hold',highHoldProp],
      ['a2_south_hold',a2SouthHoldProp],['a2_west_hold',a2WestHoldProp]]);

    const seat=new Map();
    // A loaded pressure stone raises its own plinth clear of the road.
    for(const [id,prop] of pads){
      const foot=new THREE.Mesh(new THREE.CylinderGeometry(.42,.47,.52,8),plum.material);
      prop.add(foot);
      foot.position.y=-.27;
      seat.set(id,{prop,y:prop.position.y,lift:0});
    }
    function raiseSeat(id,ctrl,instant=false){
      const s=seat.get(id);
      if(!s)return;
      // The raised stone no longer shares an edge with either approach.
      const node=g.nodes.get(id);
      node.isolated=true;
      for(const neighbor of [...node.neighbors])g.unlink(id,neighbor,true);
      const apply=lift=>{
        s.lift=lift;
        s.prop.position.y=s.y+lift;
        ctrl.crow.group.position.y=g.pos(id).y+.072+lift;
      };
      if(instant) apply(.51);
      else new TWEEN.Tween({t:0}).to({t:.51},380).easing(TWEEN.Easing.Sinusoidal.InOut)
        .onUpdate(({t})=>apply(t)).start();
    }
    function point(id) {
      const p=g.pos(id).clone();
      p.y+=pads.has(id) ? .072+seat.get(id).lift : .02;
      return p;
    }
    // All four birds use the same graph. The gold tip of the turntable
    // determines which beacon is calling, independently of the bird.
    const calls=id=>{
      if(id==='north_roost')return a2Diverter.stepIndex===3;
      if(id==='dv_c')return a2Diverter.stepIndex%2===0;
      if(id==='a2_south_hold')return a2Diverter.stepIndex===1 && !a2LiftB.inTransit && a2LiftB.index===1;
      return pads.has(id);
    };
    const createPatrolCrow=({crow,startCell,onSync})=>{
      const ctrl={
        crow,cell:startCell,prevCell:startCell,target:null,moving:false,phase:0,
        reserve(...ids){
          for(const [id,who] of g.occupants)if(who===ctrl)g.occupants.delete(id);
          for(const id of ids)g.occupants.set(id,ctrl);
        },
        canEnter(id){
          const n=g.nodes.get(id),owner=g.occupants.get(id);
          return !n.owner?.inTransit && (!owner || owner===ctrl) &&
            (!g.blocked.has(id) || owner===ctrl || id===startCell) && !isIdaAt([id]);
        },
        route(){
          if(g.nodes.get(ctrl.cell).isolated || g.nodes.get(ctrl.cell).owner?.inTransit)return null;
          // Keep walking on the turning deck or siding while the exit is disconnected.
          // The deck carries every point on it, so turning never needs a timed click.
          if(ctrl.roam && calls(ctrl.roam))return null;
          return g.routeTo(ctrl.cell,calls,id=>ctrl.canEnter(id));
        },
        triggerNow(){
          if(ctrl.moving || !g.nodes.get(ctrl.cell))return;
          const path=ctrl.route();
          if(!path || path.length<2){
            if(path && !pads.has(ctrl.cell))ctrl.roam=ctrl.cell;
            return;
          }
          ctrl.roam=null;
          ctrl.to=null;
          ctrl.moving=true;
          ctrl.target=path.at(-1);
          ctrl.reserve(...path);
          onSync(ctrl);
          const arrive=()=>{
            ctrl.cell=ctrl.target;
            ctrl.prevCell=path[0];
            ctrl.target=null;
            ctrl.moving=false;
            ctrl.phase=0;
            ctrl.reserve(ctrl.cell);
            raiseSeat(ctrl.cell,ctrl);
            if(!pads.has(ctrl.cell))ctrl.roam=ctrl.cell;
            onSync(ctrl);
            g.refresh();
          };
          // Only merge collinear runs. A bend or stair needs its own
          // contact, otherwise the diagonal cuts through open space.
          const walk=i=>{
            if(i>=path.length)return arrive();
            const a=point(path[i-1]),dir=point(path[i]).sub(a);
            let j=i;
            while(j+1<path.length && point(path[j+1]).sub(point(path[j])).distanceTo(dir)<.08)j++;
            crow.marchTo(point(path[j]),()=>walk(j+1));
          };
          const start=point(ctrl.cell);
          if(crow.group.position.distanceTo(start)>.06)crow.marchTo(start,()=>walk(1));
          else walk(1);
        },
        patrol(dt){
          const at=ctrl.cell,base=point(at);
          if(g.nodes.get(at).isolated){
            crow.group.position.copy(base);
            return;
          }
          const n=g.nodes.get(at);
          if(n.owner?.inTransit && !ctrl.to && !ctrl.roam){
            crow.group.position.copy(base);
            return;
          }
          if(!ctrl.to){
            const circuit=ctrl.roam && calls(ctrl.roam);
            const options=[...n.neighbors].filter(id=>{
              const next=g.nodes.get(id);
              if(circuit && next.owner!==n.owner)return false;
              if(circuit && n.owner===a2Diverter && next.owner===n.owner)
                return !isIdaAt([id]);
              return ctrl.canEnter(id);
            });
            if(!options.length){
              crow.group.position.copy(base);
              crow.head.rotation.y=.35*Math.sin(ctrl.phase+=dt*2);
              return;
            }
            // Prefer an unvisited continuation, then retrace from the dead end.
            ctrl.to=options.find(id=>id!==ctrl.prevCell) || options[0];
            ctrl.phase=0;
            ctrl.reserve(at,ctrl.to,...(circuit?[ctrl.roam]:[]));
          }
          const dest=point(ctrl.to);
          const u=ctrl.phase=Math.min(1,ctrl.phase+dt*1.15);
          const v=dest.clone().sub(base);
          crow.group.position.lerpVectors(base,dest,u);
          const yaw=Math.atan2(v.x,v.z), old=crow.group.rotation.y;
          crow.group.rotation.y+=Math.atan2(Math.sin(yaw-old),Math.cos(yaw-old))*Math.min(1,dt*16);
          const step=Math.sin(u*Math.PI*4);
          crow.torso.position.y=.023*Math.abs(step);
          crow.feet.forEach((foot,i)=>{
            const s=i?1:-1;
            foot.position.set(.063*s,.066*Math.max(0,s*step),.085*s*Math.cos(4*Math.PI*u));
          });
          if(u>=1){
            ctrl.prevCell=at;
            ctrl.cell=ctrl.to;
            ctrl.to=null;
            if(ctrl.roam && !calls(ctrl.roam))ctrl.roam=null;
            if(!ctrl.roam && calls(ctrl.cell) && !pads.has(ctrl.cell))ctrl.roam=ctrl.cell;
            ctrl.reserve(ctrl.cell,...(ctrl.roam?[ctrl.roam]:[]));
            // A detour around the traveller can also reach a pressure stone.
            // Keep occupancy, geometry and the two interlocks in sync.
            if(pads.has(ctrl.cell))raiseSeat(ctrl.cell,ctrl);
            onSync(ctrl,true);
            g.refresh();
          }
        },
        tick(dt){
          if(ctrl.moving)return;
          ctrl.triggerNow();
          if(!ctrl.moving && dt>0)ctrl.patrol(dt);
        }
      };
      ctrl.reserve(startCell);

      return ctrl;
    };

    const updateGateState = () => {
      const crow1OnHold = crow1.cell === 'hold_plate' && !crow1.moving;
      const shouldBeUp = crow1OnHold || idaOnHoldPlate || idaOnGateStone;
      holdProp.userData.setPressed(crow1OnHold || idaOnHoldPlate);
      if (shouldBeUp === gateUp) return;
      gateUp = shouldBeUp;
      sound.playSwitch();
      gateTerrain.motion?.stop();
      g.block(gateStone);
      gateTerrain.motion = new TWEEN.Tween(gateGroup.position)
        .to({ y: shouldBeUp ? 0 : 1.65 }, 680)
        .easing(shouldBeUp ? TWEEN.Easing.Cubic.Out : TWEEN.Easing.Quadratic.In)
        .onComplete(() => {
          if (shouldBeUp) sound.playRotateSnap();
          gateTerrain.syncNodes();
          if (shouldBeUp) g.unblock(gateStone);
          gateTerrain.motion = null;
        })
        .start();
    };

    let crow2UnlockedOnce = false;
    const syncAct1 = () => {
      const crow1BusyHold = crow1.cell === 'hold_plate' || crow1.target === 'hold_plate';
      setBlocked('hold_plate', crow1BusyHold);
      setBlocked('crow1_home',crow1.cell==='crow1_home');
      setBlocked('high_hold',crow2.cell==='high_hold'||crow2.target==='high_hold');
      updateGateState();

      const crow2OnHigh = crow2.cell === 'high_hold' && !crow2.moving;
      rookPillar.positions[0]=crow2OnHigh?0:-.68;
      const crow2BusyPil = !crow2OnHigh;
      setBlocked('pil_low_n', crow2BusyPil);
      highHoldProp.userData.setPressed(crow2OnHigh);
      const trapped = crow2OnHigh && !rookPillar.inTransit && rookPillar.index === 0;
      if (roostFlip.locked === trapped) roostFlip.locked = !trapped;
      if (trapped && !crow2UnlockedOnce) {
        crow2UnlockedOnce = true;
        sentryCrow.squawk();
        ctx?.spawnPulse?.(new THREE.Vector3(-3, 2.06, 3), 0xffc078);
        ctx?.spawnPulse?.(new THREE.Vector3(-2, 1.06, -3), 0xffc078);
        ctx?.shiftAtmosphere({ skyTop: '#1d1638', skyBottom: '#7d5382', haze: '#4b3363', hazeAmount: 0.22 });
      }
      g.refresh();
    };

    const crow1 = createPatrolCrow({
      crow: guideCrow,
      startCell: 'crow1_home',
      onSync: (ctrl,patrol) => {
        if (!patrol && !ctrl.moving) guideCrow.squawk();
        syncAct1();
      }
    });

    const crow2 = createPatrolCrow({
      crow: sentryCrow,
      startCell: 'pil_low_n',
      onSync: ctrl => {
        if (!ctrl.moving) sentryCrow.squawk();
        syncAct1();
      }
    });

    rookPillar.locked = true;
    syncAct1();
    eastShuttle.supportsTile = () => crow1.moving;
    rookPillar.supportsTile = () => crow2.moving;

    eastShuttle.onChange = () => {
      if (eastShuttle.inTransit) return;
      crow1.triggerNow();
      if (eastShuttle.index === 0 && crow1.cell === 'hold_plate' && !crow1.moving) {
        rookPillar.locked = false;
      }
    };

    rookPillar.onChange = () => {
      if (crow2.cell === 'pil_low_n' && !crow2.moving) {
        sentryCrow.group.position.set(-2, rookPillar.group.position.y + 0.02, 3);
      }
      if (!rookPillar.inTransit) {
        crow2.triggerNow();
        syncAct1();
      }
    };

    const syncA2State = () => {
      if (crowA.cell === 'dv_c' && !crowA.moving && !crowA.to) {
        belfryCrowA.group.rotation.y = a2Diverter.group.rotation.y + Math.PI / 2;
      }
      if (crowB.cell === 'a2_lb_tile' && !crowB.moving) {
        belfryCrowB.group.position.set(-2, a2LiftB.group.position.y + 0.02, 1);
      }

      setBlocked('north_roost',crowA.roam==='north_roost'||crowA.cell==='north_roost'||crowA.target==='north_roost');
      setBlocked('a2_west_hold',crowB.cell==='a2_west_hold'||crowB.target==='a2_west_hold');
      setBlocked('a2_west_hub', crowA.cell === 'a2_west_hub' || crowA.target === 'a2_west_hub');
      setBlocked('dv_c', crowA.roam==='dv_c' || crowA.cell === 'dv_c' || crowA.target === 'dv_c');
      const engaged = crowB.cell==='a2_west_hold' && !crowB.moving;
      const height = engaged ? a2LiftB.group.position.y : 0;
      const drop=-1.15*(1-height/2);
      if(linkRack.position.y!==drop){
        linkRack.position.y=drop;
        linkDeck.syncNodes();
      }
      setBlocked('a2_m2',drop!==0 || a2LiftA.inTransit);
      if (southRack.position.y!==height-2) {
        southRack.position.y=height-2;
        southDeck.syncNodes();
      }
      const docked = engaged && !a2LiftB.inTransit && a2LiftB.index===1;
      setBlocked('a2_south_hold', !docked || crowA.cell === 'a2_south_hold' || crowA.target === 'a2_south_hold');
      if (crowA.cell==='a2_south_hold' && !crowA.moving) belfryCrowA.group.position.y=height+.072+seat.get('a2_south_hold').lift;
      setBlocked('a2_lb_tile', crowB.cell === 'a2_lb_tile' || crowB.target === 'a2_lb_tile');

      const crowAOnSouth = crowA.cell === 'a2_south_hold' && !crowA.moving;
      const crowBOnHold = crowB.cell === 'a2_west_hold' && !crowB.moving;
      const sig1 = crowAOnSouth || idaOnA2SouthHold;
      const sig2 = crowBOnHold;

      a2SouthHoldProp.userData.setPressed(sig1);
      a2WestHoldProp.userData.setPressed(sig2);
      sealLampA.userData.setLit(sig1);
      sealLampB.userData.setLit(sig2);

      // The lamp records delivery. The bridge also has to face the gallery.
      const westTrapped = crowBOnHold && !a2LiftA.inTransit && a2LiftA.index === 0;
      if (westTrapped && a2Diverter.locked) a2Diverter.locked = false;
      const ready = westTrapped && crowAOnSouth && isDivEW();
      const wasLocked = a2Flip.locked;
      if (a2Flip.locked !== !ready) {
        a2Flip.setLocked(!ready);
        if (ready && wasLocked) ctx?.spawnPulse?.(new THREE.Vector3(-2, 2.06, -3), 0xffd54f);
      }
      g.refresh();
    };

    const isDivEW = () => !a2Diverter.inTransit && (a2Diverter.stepIndex === 0 || a2Diverter.stepIndex === 2);

    const crowA = createPatrolCrow({
      crow: belfryCrowA,
      startCell: 'a2_m3',
      onSync: (ctrl,patrol) => {
        if (!patrol && !ctrl.moving && (ctrl.cell === 'dv_c' || ctrl.cell === 'a2_south_hold')) {
          belfryCrowA.squawk();
          if (ctrl.cell === 'a2_south_hold') ctx?.spawnPulse?.(new THREE.Vector3(0, 2.06, 1), 0xffd54f);
        }
        syncA2State();
      }
    });


    const crowB = createPatrolCrow({
      crow: belfryCrowB,
      startCell: 'a2_lb_tile',
      onSync: ctrl => {
        if (!ctrl.moving && ctrl.cell === 'a2_west_hold') {
          belfryCrowB.squawk();
          ctx?.spawnPulse?.(new THREE.Vector3(-2, 0.06, 2), 0x52e0d4);
        }
        syncA2State();
      }
    });

    a2LiftA.supportsTile = id => crowB.moving || crowA.moving || id==='a2_m2' || g.occupants.has('a2_m2') || id==='south_turn' || id==='a2_south_hold' || crowA.target==='a2_south_hold';
    a2Diverter.locked = true;
    syncA2State();

    const prevA2A = a2LiftA.onChange;
    a2LiftA.onChange = self => {
      prevA2A?.(self);
      syncA2State();
      if (!a2LiftA.inTransit && !a2LiftB.inTransit) crowB.triggerNow();
    };
    const prevA2B = a2LiftB.onChange;
    a2LiftB.onChange = self => {
      prevA2B?.(self);
      syncA2State();
      if (!a2LiftA.inTransit && !a2LiftB.inTransit) crowB.triggerNow();
    };
    a2Diverter.onChange = () => {
      syncA2State();
      if (!a2Diverter.inTransit) crowA.triggerNow();
    };


    a2Diverter.supportsTile = id => (crowA.moving && (crowA.cell === 'dv_c' || crowA.target === 'dv_c')) || (crowA.cell === 'dv_c' && id === 'dv_c');

    const tripPlate = () => {
      if (plateTripped) return;
      plateTripped = true;
      eastShuttle.setLocked(false);
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(0, 0.06, 5), 0xffd54f);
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



    return {
      challenge(from,to,hero){
        const route=g.routeTo(from,id=>id===to,id=>g.isNodeActive(g.nodes.get(id)) || g.occupants.has(id));
        const bird=route?.map(id=>g.occupants.get(id)).find(Boolean);
        if(!bird || !hero || hero.isMoving)return false;
        bird.crow.squawk();
        const origin=g.pos(from).clone(), back=origin.clone().sub(g.pos(route[1])).setY(0).normalize();
        const previous=hero.group.position.clone();
        new TWEEN.Tween({u:0}).to({u:1},480).onUpdate(({u})=>{
          if(hero.isMoving || hero.currentTileId!==from)return;
          const lift=Math.sin(u*Math.PI);
          hero.group.position.copy(previous).addScaledVector(back,.27*lift);
          hero.group.position.y+=.13*lift;
          hero.body.rotation.x=-.29*lift;
        }).start();
        return true;
      },
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },

      onEnterNode(id) {
        if (id === 'plate') tripPlate();
        else if (id === 'hold_plate') {
          idaOnHoldPlate = true;
          updateGateState();
        } else if (id === 'gate_stone') {
          idaOnGateStone = true;
          updateGateState();
        } else if (id === 'act_portal') {
          enterUpperBelfry();
        } else if (id === 'a2_south_hold') {
          idaOnA2SouthHold = true;
          syncA2State();
        }
      },

      onLeaveNode(id) {
        if (id === 'hold_plate') {
          idaOnHoldPlate = false;
          updateGateState();
          crow1.triggerNow();
        } else if (id === 'gate_stone') {
          idaOnGateStone = false;
          updateGateState();
        } else if (id === 'sh_w') {
          crow1.triggerNow();
        } else if (id === 'pil_low_n') {
          crow2.triggerNow();
        } else if (id === 'a2_south_hold') {
          idaOnA2SouthHold = false;
          syncA2State();
          crowA.triggerNow();
        } else if (id === 'dv_c' || id === 'dv_w' || id === 'dv_e' || id === 'a2_west_hub') {
          crowA.triggerNow();
        }
      },

      // Restore a stopped patrol between independent graph probes.
      // The next lever stroke uses the normal AI and plate callbacks.
      restorePatrol(state) {
        const [up,tripped,unlocked,hold,gate,south,...birds]=state;
        plateTripped=tripped;
        crow2UnlockedOnce=unlocked;
        idaOnHoldPlate=hold;
        idaOnGateStone=gate;
        idaOnA2SouthHold=south;
        for(const [id,s] of seat){g.nodes.get(id).isolated=false;s.lift=0;s.prop.position.y=s.y;}
        const pair=act1.group.visible?[crow1,crow2]:[crowA,crowB];
        pair.forEach((ctrl,i)=>{
          [ctrl.cell,ctrl.prevCell]=birds[i];
          ctrl.phase=0;
          ctrl.roam=ctrl.cell.startsWith('dv_') && calls('dv_c')?'dv_c':
            ctrl.cell.startsWith('north_') && calls('north_roost')?'north_roost':null;
          ctrl.to=null;
          ctrl.reserve(ctrl.cell,...(ctrl.roam?[ctrl.roam]:[]));
          ctrl.crow.group.position.copy(point(ctrl.cell));
          raiseSeat(ctrl.cell,ctrl,true);
          ctrl.crow.prepareTurn(null);
        });
        if(act1.group.visible) {
          rookPillar.positions[0]=crow2.cell==='high_hold'?0:-.68;
          if(rookPillar.index===0){
            rookPillar.group.position.y=rookPillar.value=rookPillar.positions[0];
            rookPillar.updateNodes();
          }
          gateUp=up;
          gateGroup.position.y=up?0:1.65;
          gateTerrain.syncNodes();
          setBlocked(gateStone,!up);
          syncAct1();
        } else syncA2State();
      },
      patrolStep: i => (act1.group.visible ? [crow1,crow2] : [crowA,crowB])[i].tick(5),
      puzzleState: () => [gateUp,plateTripped,crow2UnlockedOnce,idaOnHoldPlate,idaOnGateStone,idaOnA2SouthHold,
        ...(act1.group.visible ? [crow1,crow2] : [crowA,crowB]).map(c=>[c.cell,c.prevCell])],
      update(time, dt) {
        if (act1.group.visible) {
          crow1.tick(dt);
          crow2.tick(dt);
        }
        if (act2.group.visible) {
          crowA.tick(dt);
          crowB.tick(dt);
        }
      },

      destroy() {
        guideCrow.destroy();
        sentryCrow.destroy();
        belfryCrowA.destroy();
        belfryCrowB.destroy();

      }
    };
  }
};
