// Level 10 · 几何圣殿 — The Grand Observatory
// Grand Three-Act Monument Valley Finale uniting every mechanism:
//   • Act I (外庭错视 · Midnight Indigo): Coupled Outer Pivot + Temple Court
//     Rotator, Void Barge, Portal Doorways, and North Seal clutch release.
//   • Act II (秘殿天秤 · Astral Amethyst): Inverse Counterweight Elevators,
//     Temple Crow herding onto a Hold-Plate to unfold the Hinged Sanctum Bridge
//     and disengage the counterweight clutch.
//   • Act III (穹顶星轨 · Golden Dawn): Z-Axis Gimbal Monolith, L-Track
//     Totem and balcony winch driving a two-axis carriage, a rideable elbow
//     bridge and the final lift.

import {
  dome, minaret, pillar, lantern, banner, sliderHandle,
  pressurePlate, holdPlate, prismRelay, portalDoor, goalAltar, water, contactShadow, gearRing, couplingCollar,
  lotusBeacon, counterweightChain, waterChannelTrack, armillaryRing, floatingObelisk,
  opticalMarker, slidingArchTower
} from '../core/props.js';
import { orbitControl } from '../core/orbitControls.js';
import {
  Rotator, Elevator, Ferry, HingedBridge, coupleRotators, coupleElevators
} from '../mechanisms.js';
import { Crow, Totem } from '../entities.js';
import { bell, pull, risingWalk } from './crossings.js';
import { sound } from '../audio.js';

export const level10 = {
  id: 10,
  title: '第十章 · 终殿',
  subtitle: 'The Summit',
  description: '一路走来的风景，在三座庭院里重逢。',
  theme: {
    masonry: 'star', shadow: 0x211344, breeze: 0.61,
    skyTop: '#2b2055', skyBottom: '#7a5fb8', accent: '#f0c14b',
    haze: '#493a7d', hazeAmount: 0.22
  },
  ambientFreq: 130.81,
  ambientMode: 'celestial',

  build(b, ctx) {
    b.pal('indigo', 0x4b3f86, { top: 0x8c7fc4, lit: 0x4b3f86, shade: 0x352c63, core: 0x241d47 });
    b.pal('violet', 0x6f56b0, { top: 0xa893e2, lit: 0x6f56b0, shade: 0x513d87, core: 0x382a5f });
    b.pal('marble', 0xbcb1e2, { top: 0xece6ff, lit: 0xbcb1e2, shade: 0x8f83b8, core: 0x665c8d });
    b.pal('gold', 0xf0c14b, { top: 0xffe08a, lit: 0xf0c14b, shade: 0xc4952c, core: 0x8f6a18 });
    b.pal('brass', 0xc9924a, { top: 0xefc489, lit: 0xc9924a, shade: 0x9a6c33, core: 0x6d4b22 });
    b.pal('obsidian', 0x2e2650, { top: 0x574c86, lit: 0x2e2650, shade: 0x201a3a, core: 0x141026 });

    const violet = b.get('violet'), marble = b.get('marble');
    const gold = b.get('gold'), obsidian = b.get('obsidian');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const rock = b.terrain({ name: 'rock', palette: 'indigo', baseY: -9, act: 1 });

    // --- 1. Floating Gatehouse (y = 3) -> View 1 (90°) optical descent to Outer Plaza q4 (4, 1, 3)
    const gatehouse = b.terrain({ name: 'gatehouse', support: 'x', palette: 'marble', grounded: false, act: 1 });
    const start = gatehouse.cell(1, 3, 6, { id: 'start' });
    const startOpt = gatehouse.cell(2, 3, 6, { id: 'start_opt', palette: 'gold' });
    gatehouse.cell(1, 3, 7, { walkable: false, palette: 'violet' });

    const q4 = rock.cell(4, 1, 3, { id: 'q4', palette: 'gold' });
    const q1 = rock.cell(2, 1, 3, { id: 'q1' });
    const q2 = rock.cell(3, 1, 3, { id: 'q2' });
    const q3 = rock.cell(4, 1, 2, { id: 'q3' });
    const q0 = rock.cell(4, 1, 1, { id: 'q0' });
    rock.cell(5, 1, 1, { walkable: false });
    rock.cell(5, 1, 0, { walkable: false });
    rock.cell(5, 1, -1, { walkable: false });
    rock.cell(2, 0, 1, { walkable: false }); // pivot pier

    // --- 2. North Astral Seal Pier (y = 0) — well clear of pivot's north tip
    const northSeal = rock.cell(1, 0, -4, { id: 'north_seal', palette: 'marble' });
    const portalB = rock.cell(1, 0, -5, { id: 'portal_b', palette: 'marble' });

    // --- 3. Temple Court Portal Balcony & Coupled Court Rotator (y = 2)
    const portalA = rock.cell(-4, 2, -2, { id: 'portal_a' });
    rock.cell(-5, 2, -2, { walkable: false });

    // --- 4. Middle Landing (y = 1)
    const t1 = rock.cell(0, 1, 0, { id: 't1' });
    const t2 = rock.cell(0, 1, -1, { id: 't2' });
    const plate = rock.cell(0, 1, 1, { id: 'plate' });
    rock.cell(0, 1, -2, { walkable: false });
    rock.cell(0, 1, 2, { walkable: false });

    // --- 5. Temple Court (y = 2) -> court_arm (-3, 2, -5) -> rising act1_portal (-3, 2, -7)
    const portalC = rock.cell(-1, 2, -3, { id: 'portal_c', palette: 'marble' });
    const cA = rock.cell(-2, 2, -3, { id: 'cA' });
    const cC = rock.cell(-3, 2, -3, { id: 'cC', palette: 'marble' });
    const cD = rock.cell(-3, 2, -2, { id: 'cD' });
    rock.cell(-3, 1, -5, { walkable: false }); // court_arm pier

    const act1ExitGroup = new THREE.Group();
    act1ExitGroup.position.y = -8;
    act1.group.add(act1ExitGroup);
    const act1ExitTerrain = b.terrain({ name: 'act1Exit', palette: 'indigo', baseY: -14, parent: act1ExitGroup, act: 1 });
    const act1Portal = act1ExitTerrain.cell(-3, 2, -7, { id: 'act1_portal', palette: 'marble' });
    act1ExitTerrain.cell(-4, 2, -7, { walkable: false });
    act1ExitTerrain.cell(-3, 2, -8, { walkable: false });

    const isle = b.terrain({ name: 'isle', palette: 'obsidian', baseY: -9, act: 1 });
    isle.cell(4, 1, -4, { walkable: false });
    isle.cell(-4, 1, 4, { walkable: false });
    isle.cell(3, 0, -3, { walkable: false });
    isle.cell(-3, 0, 3, { walkable: false });
    isle.cell(-4, -1, 2, { walkable: false });
    isle.cell(3, 0, -2, { walkable: false });
    isle.cell(-2, 0, 3, { walkable: false });
    isle.cell(-4, 0, 1, { walkable: false });

    const voidSea1 = water({ size: 40, deep: 0x140f30, shallow: 0x453a86, opacity: 0.96 });
    voidSea1.position.set(0, -1.5, 0);
    voidSea1.userData.noFrame = true;
    act1.group.add(voidSea1);

    const compass1 = orbitControl({
      style: 'sanctum_edge_seals',
      color: 0xf0c14b,
      accent: 0x6f56b0,
      stoneColor: 0x352c63,
      corners: [
        { x: 4.5, y: -0.2, z: 3.5, h: 2.1, nx: 1, nz: 1 },
        { x: -4.5, y: -0.2, z: 4.5, h: 2.1, nx: -1, nz: 1 },
        { x: -5.5, y: 0.4, z: -2.5, h: 2.4, nx: -1, nz: -1 },
        { x: 4.5, y: -0.2, z: -4.5, h: 2.1, nx: 1, nz: -1 }
      ]
    });
    compass1.position.set(0, 0, 0);
    act1.group.add(compass1);

    const arm = new Rotator({
      builder: b, id: 'pivot', position: new THREE.Vector3(2, 1, 1),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x513d87, trimColor: 0xf0c14b,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    arm.addTile(-1, 0, 0, 'arm_w', marble, { thickness: 0.7 });
    arm.addTile(0, 0, 0, 'arm_c', marble, { thickness: 0.7 });
    arm.addTile(1, 0, 0, 'arm_e', marble, { thickness: 0.7 });
    const ringPivot = gearRing({ radius: 0.62, teeth: 8, color: 0xf0c14b });
    ringPivot.position.y = -0.46;
    arm.group.add(ringPivot);
    arm.updateNodes();

    const courtArm = new Rotator({
      builder: b, id: 'court_arm', position: new THREE.Vector3(-3, 2, -5),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x513d87, trimColor: 0xf0c14b,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    courtArm.addTile(-1, 0, 0, 'ca_w', gold, { thickness: 0.7 });
    courtArm.addTile(0, 0, 0, 'ca_c', gold, { thickness: 0.7 });
    courtArm.addTile(1, 0, 0, 'ca_e', gold, { thickness: 0.7 });
    const ringCourt = gearRing({ radius: 0.62, teeth: 8, color: 0xf0c14b });
    ringCourt.position.y = -0.46;
    courtArm.group.add(ringCourt);
    courtArm.updateNodes();

    let a1Coupled = true;
    let a1SealPressed = false;
    let a1ExitUp = false;
    coupleRotators(arm, courtArm, { ratio: -1, isEnabled: () => a1Coupled });

    const ferry = new Ferry({
      builder: b, id: 'barge',
      position: new THREE.Vector3(-2, 2, -2),
      stations: [
        new THREE.Vector3(-1, 1, -1),
        new THREE.Vector3(-2, 2, -2)
      ],
      initialIndex: 1,
      act: 1
    }).attach(act1.group);
    const bargeTile = ferry.addTile(0, 0, 0, 'barge', gold, { thickness: 0.75 });
    [-0.38, 0.38].forEach(ox => {
      const post = pillar({ height: 0.24, radius: 0.055, pal: marble, plinth: false });
      post.position.set(ox, 0.02, -0.38);
      bargeTile.add(post);
    });
    const grip = sliderHandle({ pal: gold });
    grip.position.set(0, 0, .54);
    ferry.group.add(grip);
    ferry.handle = grip;
    ferry._compactHandle = true;
    ferry._handleBaseOffset = grip.position.clone();
    b.pickers.push({ object: grip, kind: 'handle', ref: grip, mechanism: ferry, act: 1 });
    ferry.locked = true;
    ferry.updateNodes();

    g.chain([start, startOpt]);
    g.chain([q1, q2, q4, q3, q0]);
    // View 1 (sx = -1, sz = +1): q4 (4,1,3) + (0,0,+1) + 2*(-1,+1,+1) = (2,3,6) = start_opt
    g.rule([startOpt, q4], () => ctx.getViewIndex() === 1);
    g.chain(['arm_w', 'arm_c', 'arm_e']);
    g.chain(['ca_w', 'ca_c', 'ca_e']);
    g.chain([northSeal, portalB]);
    let redirected = false;
    g.portal(portalA, portalB, () => !redirected);
    g.portal(portalB, portalC, () => redirected);
    g.link(portalC, cA);
    g.chain([plate, t1, t2]);
    g.chain([cD, portalA]);
    g.chain([cA, cC]);

    g.rule([q0, 'arm_e'], () => arm.stepIndex === 0);
    g.rule(['arm_w', plate], () => arm.stepIndex === 0);
    g.rule([q0, 'arm_w'], () => arm.stepIndex === 2);
    g.rule(['arm_e', plate], () => arm.stepIndex === 2);
    g.rule([q1, 'arm_w'], () => arm.stepIndex === 1);
    g.rule([q1, 'arm_e'], () => arm.stepIndex === 3);

    g.rule([t2, 'barge'], () => ferry.index === 0);
    g.rule(['barge', cA], () => ferry.index === 1);
    g.rule(['barge', cD], () => ferry.index === 1);

    g.rule([cC, 'ca_w'], () => courtArm.stepIndex === 1);
    g.rule(['ca_e', act1Portal], () => courtArm.stepIndex === 1 && a1SealPressed && a1ExitUp);
    g.rule([cC, 'ca_e'], () => courtArm.stepIndex === 3);
    g.rule(['ca_w', act1Portal], () => courtArm.stepIndex === 3 && a1SealPressed && a1ExitUp);

    // The north seal releases a transverse prism. Its return path ends on
    // the far side of the ferry and raises the exit tower.
    const doorA = portalDoor({ color: 0xffd76b, pal: violet, back: 'z-' });
    const doorB = portalDoor({ color: 0xffd76b, pal: violet, back: 'z-' });
    const doorC = portalDoor({ color: 0x7df0ea, pal: violet, back: 'x+', initialOpen: false });
    for (const [door, node] of [[doorA,portalA],[doorB,portalB],[doorC,portalC]]) {
      const {x,y,z} = g.pos(node);
      b.decor(door, { x,y,z,w:.8,h:.95,d:.8,name:'door_'+node,soft:true,act:1 });
    }
    const relay = new Elevator({
      builder:b, id:'prism_slide', act:1, axis:'x', positions:[2,3],
      position:new THREE.Vector3(2,0,-5), handleOffset:{x:0,y:0,z:.37}, noRiderMove:true
    }).attach();
    const prism = prismRelay({colors:[0xffd76b,0x7df0ea],pal:violet});
    relay.group.add(prism);
    relay.locked = true;
    relay.handle.userData.pullGrip = true;
    const track = new THREE.Mesh(new THREE.BoxGeometry(2,.23,.7), obsidian.material);
    track.position.set(2.5,-.13,-5);
    act1.group.add(track);
    relay.onChange = () => {
      if (relay.inTransit || relay.index !== 1 || redirected) return;
      redirected = true;
      relay.locked = true;
      prism.userData.setMode(1);
      doorA.userData.setActive(false);
      doorB.userData.setColor(0x7df0ea);
      doorC.userData.setActive(true);
      sound.playPrismShift();
      raiseCourtExit();
      g.refresh();
    };
    const act1DoorProp = portalDoor({ color: 0xffe08a, pal: marble, back: 'z-', initialOpen: false });
    b.decor(act1DoorProp,
      { x: -3, y: 2, z: -7, w: 0.8, h: 0.95, d: 0.8, name: 'act1Door', parent: act1ExitGroup, soft: true, act: 1 });

    const northSealProp = pressurePlate({ color: 0xf0c14b, pal: marble });
    b.decor(northSealProp, { x: 1, y: 0, z: -4, w: 0.88, h: 0.2, d: 0.88, name: 'northSealProp', soft: true, act: 1 });

    [['farTowerA', 4, -4], ['farTowerB', -4, 4]].forEach(([name, x, z]) => {
      b.decor(minaret({ height: 2.5, radius: 0.24, pal: violet, gold: 0xffe08a }),
        { x, y: 1, z, w: 0.65, h: 3.1, d: 0.65, name, act: 1 });
    });
    b.decor(dome({ radius: 0.34, height: 0.7, bodyPal: marble, gold: 0xffe08a }),
      { x: 3, y: 0, z: -3, w: 0.72, h: 0.95, d: 0.72, name: 'farDomeA', act: 1 });
    b.decor(dome({ radius: 0.34, height: 0.7, bodyPal: marble, gold: 0xffe08a }),
      { x: -3, y: 0, z: 3, w: 0.72, h: 0.95, d: 0.72, name: 'farDomeB', act: 1 });
    b.decor(dome({ radius: 0.42, height: 0.9, bodyPal: marble, gold: 0xffe08a }),
      { x: 3, y: 0, z: -2, w: 0.88, h: 1.2, d: 0.88, name: 'farDomeE', act: 1 });
    b.decor(dome({ radius: 0.42, height: 0.9, bodyPal: marble, gold: 0xffe08a }),
      { x: -2, y: 0, z: 3, w: 0.88, h: 1.2, d: 0.88, name: 'farDomeF', act: 1 });
    b.decor(dome({ radius: 0.46, height: 1.15, bodyPal: violet, gold: 0xffe08a }),
      { x: 5, y: 1, z: 0, w: 0.92, h: 1.65, d: 0.92, name: 'plazaDome', act: 1 });
    b.decor(lantern({ color: 0xffe08a, post: 0.5 }),
      { x: 5, y: 1, z: 1, w: 0.4, h: 1.0, d: 0.4, name: 'spireLamp', act: 1 });
    b.decor(banner({ height: 1.5, color: 0xf0c14b, pal: violet }),
      { x: 5, y: 1, z: -1, w: 0.4, h: 1.5, d: 0.4, name: 'plazaBanner', act: 1 });
    b.decor(lantern({ color: 0xffe08a, post: 0.45 }),
      { x: 0, y: 1, z: -2, w: 0.4, h: 0.9, d: 0.4, name: 'landLamp', act: 1 });
    b.decor(banner({ height: 1.4, color: 0xd06a9a, pal: violet }),
      { x: 0, y: 1, z: 2, w: 0.4, h: 1.4, d: 0.4, name: 'landBanner', act: 1 });
    const plateProp = pressurePlate({ color: 0xffd76b, pal: marble });
    b.decor(plateProp, { x: 0, y: 1, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'plateProp', soft: true, act: 1 });
    b.decor(dome({ radius: 0.46, height: 1.25, bodyPal: violet, gold: 0xffe0a0 }),
      { x: -3, y: 2, z: -8, w: 0.92, h: 1.75, d: 0.92, name: 'a1EndDome', parent: act1ExitGroup, act: 1 });

    [[-6, 4, 0xf0c14b], [6, 3, 0xc9a6ff]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0x7b63b8, scale: 0.92 }),
        { x: lx, y: -1.48, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l10Lotus_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(floatingObelisk({ height: 1.6, pal: violet, gemColor: 0xf0c14b }),
      { x: -5.8, y: 3.4, z: -5.0, w: 0.8, h: 1.8, d: 0.8, name: 'a1ObeliskW', soft: true, noFrame: true, act: 1 });
    b.decor(floatingObelisk({ height: 1.6, pal: violet, gemColor: 0xc9a6ff }),
      { x: 5.6, y: 2.8, z: -5.5, w: 0.8, h: 1.8, d: 0.8, name: 'a1ObeliskE', soft: true, noFrame: true, act: 1 });
    [[2, 3, 6], [4, 1, 3]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l10Opt1_${i}`, soft: true, act: 1 });
    });

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12 });
    const bal = b.terrain({ name: 'bal', palette: 'indigo', baseY: -9, act: 2 });

    // Lower plaza (y = 0)
    const a2Start = bal.cell(0, 0, 2, { id: 'a2_start' });
    const a2S1 = bal.cell(1, 0, 2, { id: 'a2_s1' });
    const a2W1 = bal.cell(0, 0, 1, { id: 'a2_w1' });
    const a2W2 = bal.cell(0, 0, 0, { id: 'a2_w2' });
    const a2W3 = bal.cell(-1, 0, 0, { id: 'a2_w3' });
    const a2W4 = bal.cell(-2, 0, 0, { id: 'a2_w4' });
    bal.cell(0, 0, 3, { walkable: false });
    bal.cell(-2, -1, -2, { walkable: false }); // bal_b shaft base

    // Upper East Gallery (y = 2)
    const a2E1 = bal.cell(2, 2, 1, { id: 'a2_e1', palette: 'marble' });
    const a2Unlock = bal.cell(3, 2, 1, { id: 'a2_unlock', palette: 'gold' });
    const a2Hold = bal.cell(2, 2, 0, { id: 'a2_hold', palette: 'marble' });
    bal.cell(2, 1, -2, { walkable: false }); // crow_arm pier
    bal.cell(2, 2, -4, { walkable: false }); // crow perch

    const gallery = b.terrain({name:'crow_gallery', palette:'marble', grounded:false, support:'z', act:2});
    const galleryPath = [[3,0],[4,0],[4,-1],[4,-2]].map(([x,z],i) =>
      gallery.cell(x,2,z,{id:'gallery_'+i}));
    const galleryEnd = galleryPath.at(-1);
    const highWalk = risingWalk(b, 2, 'high_walk','marble', [[0,2,-2],[-1,2,-2]]);

    // Upper West Exit (y = 2) -> View 3 (270°) Floating Portal (0, 4, -7)
    const a2Top = bal.cell(-2, 2, -3, { id: 'a2_top', palette: 'marble' });
    const a2ExitFloat = b.terrain({ name: 'a2ExitFloat', support: 'z', palette: 'marble', grounded: false, act: 2 });
    const a2ExitOpt = a2ExitFloat.cell(0, 4, -6, { id: 'a2_exit_opt', palette: 'gold' });
    const act2Portal = a2ExitFloat.cell(0, 4, -7, { id: 'act2_portal', palette: 'marble' });
    a2ExitFloat.cell(0, 4, -8, { walkable: false, palette: 'violet' });

    // Counterweight Elevators (bal_a & bal_b)
    const balA = new Elevator({
      builder: b, id: 'bal_a', position: new THREE.Vector3(2, 0, 2),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      handlePalette: 'gold', handleOffset: { x: 0, y: 0, z: 0.54 }, handleColor: 0xf0c14b,
      act: 2
    }).attach(act2.group);
    balA.addTile(0, 0, 0, 'bal_a_top', gold, { thickness: 0.65 });
    const collarBalA = couplingCollar({ radius: 0.54, color: 0xf0c14b });
    collarBalA.position.y = -0.34;
    balA.group.add(collarBalA);

    const balB = new Elevator({
      builder: b, id: 'bal_b', position: new THREE.Vector3(-2, 2, -2),
      axis: 'y', positions: [0, 2], initialIndex: 1,
      handlePalette: 'gold', handleOffset: { x: 0.54, y: 0, z: 0, rotY: Math.PI / 2 }, handleColor: 0xf0c14b,
      act: 2
    }).attach(act2.group);
    balB.addTile(0, 0, 0, 'bal_b_top', gold, { thickness: 0.65 });
    const collarBalB = couplingCollar({ radius: 0.54, color: 0xf0c14b });
    collarBalB.position.y = -0.34;
    balB.group.add(collarBalB);

    const balChainAProp = counterweightChain({ height: 3.4, color: 0xf0c14b });
    b.decor(balChainAProp,
      { x: 2.38, y: 0, z: 2.62, w: 0.16, h: 3.4, d: 0.16, name: 'balChainA', soft: true, noFrame: true, act: 2 });
    const balChainBProp = counterweightChain({ height: 3.4, color: 0xf0c14b });
    b.decor(balChainBProp,
      { x: -2.62, y: 0, z: -2.38, w: 0.16, h: 3.4, d: 0.16, name: 'balChainB', soft: true, noFrame: true, act: 2 });

    const syncBalPlumbs = () => {
      balChainAProp.userData.plumb.position.y = THREE.MathUtils.clamp(3.05 - balA.group.position.y * 1.15, 0.38, 3.05);
      balChainBProp.userData.plumb.position.y = THREE.MathUtils.clamp(3.05 - balB.group.position.y * 1.15, 0.38, 3.05);
    };
    balA.onChange = syncBalPlumbs;
    balB.onChange = syncBalPlumbs;
    syncBalPlumbs();

    let balCoupled = true;
    coupleElevators(balA, balB, { inverse: true, isEnabled: () => balCoupled });

    // Crow Turntable at (2, 2, -2)
    const crowArm = new Rotator({
      builder: b, id: 'crow_arm', position: new THREE.Vector3(2, 2, -2),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x513d87, trimColor: 0xf0c14b,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    crowArm.addTile(-1, 0, 0, 'cwa_w', marble);
    crowArm.addTile(0, 0, 0, 'cwa_c', marble);
    crowArm.addTile(1, 0, 0, 'cwa_e', marble);
    crowArm.updateNodes();

    // Hinged Sanctum Drawbridge at (-2, 0, -1)
    // Rotate the short ruin about its foot, leaving the lift shaft clear.
    // Only a transverse arm can lift the counterweight fully into its socket.
    const syncWalk = (angle, settled) => {
      const across = Math.abs(Math.cos(crowArm.group.rotation.y));
      const counterweight = Math.min(balA.group.position.y, balB.group.position.y) / 2;
      highWalk.move((1 - angle * 2 / Math.PI) * across * counterweight,
        settled && !crowArm.inTransit && !balA.inTransit && !balB.inTransit);
    };
    class SanctumTower extends HingedBridge {
      setAngle(angle) {
        this.group.rotation.x = angle;
        syncWalk(angle, false);
      }
    }
    const a2Bridge = new SanctumTower({
      builder: b, id: 'a2_bridge', position: new THREE.Vector3(-2, 0, -.54),
      axis: 'x', openAngle: 0, closedAngle: Math.PI / 2, initialOpen: false,
      act: 2
    }).attach(act2.group);
    const shaft = a2Bridge.addTile(0, 0, -.46, 'a2_db', marble, { thickness: .26, d: .86 });
    for (const z of [-.29,.29]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(.87,.24,.055),gold.material);
      band.position.set(0,-.115,z);
      shaft.add(band);
    }
    a2Bridge.updateNodes();
    let a2CrowOnPlate = false;
    const tryLower = () => {
      if (!a2CrowOnPlate || latch.inTransit || latch.index !== 1 || a2Bridge.isOpen) return;
      latch.locked = true;
      a2Bridge.setOpen(true, 760, () => syncWalk(0, true));
    };
    const latch = pull(b, 2, 'tower_latch', [-2.86,1.03,-.62], {
      repeat: true,
      pose: t => {
        a2Bridge.setAngle(Math.PI/2 - t*.32);
        a2Bridge.updateNodes();
      },
      arrive: tryLower
    });
    latch.locked = false;

    g.chain([a2Start, a2S1]);
    g.chain([a2Start, a2W1, a2W2, a2W3, a2W4]);
    g.chain([a2E1, a2Unlock]);
    // The bird needs the whole north-south runway. Only the transverse
    // position admits the traveller, via the outer gallery and counterweight.
    g.block(a2Hold);
    g.chain([a2Unlock, ...galleryPath]);
    for (const [step,east,west] of [[0,'cwa_e','cwa_w'],[2,'cwa_w','cwa_e']]) {
      g.rule([galleryEnd,east], () => crowArm.stepIndex === step && a2CrowOnPlate);
      g.rule([west,highWalk.ids[0]], () => crowArm.stepIndex === step && a2CrowOnPlate);
    }
    g.chain(highWalk.ids);
    g.rule([highWalk.ids[1],'bal_b_top'], () => balB.index === 1);
    g.chain(['cwa_w', 'cwa_c', 'cwa_e']);
    g.chain([a2ExitOpt, act2Portal]);

    g.rule([a2S1, 'bal_a_top'], () => balA.index === 0);
    g.rule(['bal_a_top', a2E1], () => balA.index === 1);
    // Optical seam (View 0): bal_a_top (2,2,2) visually fuses (-2·(1,1,1)) with a2_w3 (-1,0,0) to the upper-left
    g.rule(['bal_a_top', a2W3], () => balA.index === 1 && ctx.getViewIndex() === 0);
    g.rule([a2W4, 'a2_db', 'bal_b_top'], () => a2CrowOnPlate && a2Bridge.isOpen && balB.index === 0);
    g.rule(['bal_b_top', a2Top], () => balB.index === 1);
    // View 3 (sx = +1, sz = -1): a2_top (-2,2,-3) + (0,0,-1) + 2*(+1,+1,-1) = (0,4,-6) = a2_exit_opt
    g.rule([a2Top, a2ExitOpt], () => ctx.getViewIndex() === 3);

    // Act II decor & Temple Crow
    const a2UnlockProp = pressurePlate({ color: 0xf0c14b, pal: marble });
    b.decor(a2UnlockProp, { x: 3, y: 2, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'a2UnlockProp', soft: true, act: 2 });

    const a2HoldProp = holdPlate({ color: 0xf0c14b, pal: gold });
    b.decor(a2HoldProp, { x: 2, y: 2, z: 0, w: 0.88, h: 0.2, d: 0.88, name: 'a2HoldProp', soft: true, act: 2 });

    b.decor(portalDoor({ color: 0xffe08a, pal: marble, back: 'x-' }),
      { x: 0, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2EntryDoor', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0xffd76b, pal: violet, back: 'z-' }),
      { x: 0, y: 4, z: -7, w: 0.8, h: 0.95, d: 0.8, name: 'act2Door', soft: true, act: 2 });
    b.decor(dome({ radius: 0.46, height: 1.2, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 0, y: 4, z: -8, w: 0.92, h: 1.7, d: 0.92, name: 'a2EndDome', act: 2 });
    b.decor(dome({ radius: 0.44, height: 1.05, bodyPal: marble, gold: 0xffe0a0 }),
      { x: 0, y: 0, z: 3, w: 0.9, h: 1.55, d: 0.9, name: 'a2StartDome', act: 2 });

    const templeCrow = new Crow([new THREE.Vector3(2, 2.02, -4)]);
    act2.group.add(templeCrow.group);

    const voidSea2 = water({ size: 40, deep: 0x1e1340, shallow: 0x5c3c8f, opacity: 0.95 });
    voidSea2.position.set(0, -1.6, 0);
    voidSea2.userData.noFrame = true;
    act2.group.add(voidSea2);

    const compass2 = orbitControl({
      style: 'sanctum_edge_seals',
      color: 0xf0c14b,
      accent: 0x8c7fc4,
      stoneColor: 0x382a5f,
      corners: [
        { x: 3.0, y: 0.2, z: 3.0, h: 2.2, nx: 1, nz: 1 },
        { x: -1.0, y: -0.8, z: 5.0, h: 1.3, dots: 3, nx: -1, nz: 1 },
        { x: -3.0, y: 0.2, z: -2.0, h: 2.2, nx: -1, nz: -1 },
        { x: 2.0, y: 0.2, z: -3.0, h: 2.2, nx: 1, nz: -1 }
      ]
    });
    compass2.position.set(0.5, 0, -1.5);
    act2.group.add(compass2);
    [[-1, 0, 0], [-2, 2, -3], [0, 4, -6]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l10Opt2_${i}`, soft: true, act: 2 });
    });

    /* ============================================================= ACT III */
    const act3 = b.createAct(3, { visible: false, hiddenY: -12 });
    const crown = b.terrain({ name: 'crown', palette: 'marble', baseY: -9, act: 3 });

    // Entry (y = 0) -> Z-Gimbal (3, 0.5, 2) -> Dock (y = 1)
    const a3Start = crown.cell(5, 0, 2, { id: 'a3_start' });
    crown.cell(6, 0, 2, { walkable: false, palette: 'violet' });
    const a3Mid = crown.cell(1, 1, 2, { id: 'a3_mid' });
    const a3Dock = crown.cell(0, 1, 2, { id: 'a3_dock' });

    // Grounded L-Track Stone Bed at y = -2.0 (Totem height 3.0 below y = 1.0)
    for (const [tx, tz] of [[-1, 2], [-2, 2], [-3, 2], [-3, 1], [-3, 0], [-3, -1], [-3, -2], [-3, -3]]) {
      crown.cell(tx, -2.0, tz, { walkable: false, palette: (tx === -3 && tz === -3) ? 'gold' : 'violet' });
    }

    // West Dock & Launchpad (y = 1) -> grounded Pillar Shaft (-4, y, -4..-3) -> North Pier (-4, 3, -5)
    const a3West = crown.cell(-4, 1, -1, { id: 'a3_west' });
    const a3Launch = crown.cell(-4, 1, -2, { id: 'a3_launch' });
    crown.cell(-5, 1, -1, { walkable: false, palette: 'violet' });

    // North Pier (y = 3) & Crown Bridgehead Ledge (y = 3) flanking the Vertical Arch-Bridge pivot at (-4, 2.72, -7)
    const a3NorthPier = crown.cell(-4, 3, -5, { id: 'a3_north_pier', palette: 'marble' });
    crown.cell(-4, 1, -7, { walkable: false, palette: 'violet' }); // submerged axle pier below swing clearance
    const a3CrownLedge = crown.cell(-4, 3, -9, { id: 'a3_crown_ledge', palette: 'gold' });

    // Grounded Crown Temple (y = 5): View 3 (270°, sx=+1, sz=-1) optical bridge from a3_crown_ledge (-4,3,-9)!
    // (-4, 3, -9) + (0, 0, -1) + 2*(+1, +1, -1) = (-2, 5, -12) = crown_opt
    const crownOpt = crown.cell(-2, 5, -12, { id: 'crown_opt', palette: 'gold' });
    const goalCell = crown.cell(-2, 5, -13, { id: 'goal', palette: 'gold' });
    crown.cell(-3, 5, -13, { walkable: false, palette: 'violet' });
    crown.cell(-1, 5, -13, { walkable: false, palette: 'violet' });
    crown.cell(-2, 5, -14, { walkable: false, palette: 'violet' });

    // Mechanism 1: Z-Axis Crown Gimbal (3, 0.5, 2)
    const a3Gimbal = new Rotator({
      builder: b, id: 'a3_gimbal', position: new THREE.Vector3(3, 0.5, 2),
      axis: 'z', steps: 2, initialStep: 0,
      dial: false,
      act: 3
    }).attach(act3.group);
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.36), violet.material);
    gBeam.position.set(0, 0, -0.68);
    gBeam.rotation.z = Math.atan2(-0.5, 1.0);
    a3Gimbal.group.add(gBeam);
    const a3GE = a3Gimbal.addTile(1, -0.5, 0, 'a3_ge', gold, { thickness: 0.45, w: 0.74, d: 0.84, gimbal: true });
    const a3GW = a3Gimbal.addTile(-1, 0.5, 0, 'a3_gw', gold, { thickness: 0.45, w: 0.74, d: 0.84, gimbal: true });
    [a3GE, a3GW].forEach(tile => {
      const rune = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.32, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false })
      );
      rune.position.set(0, 0.019, 0);
      rune.renderOrder = 4;
      tile.add(rune);
    });
    a3Gimbal.updateNodes();

    // Mechanism 2: 4-Station L-Track Totem Companion (S2 docks West, S3 releases Pillar Clutch)
    const a3Totem = new Totem('a3_totem', { rideable: true });
    const a3Barge = new Ferry({
      builder: b, id: 'a3_barge',
      position: new THREE.Vector3(-1, 1, 2),
      stations: [
        new THREE.Vector3(-1, 1, 2),
        new THREE.Vector3(-3, 1, 2),
        new THREE.Vector3(-3, 1, -1),
        new THREE.Vector3(-3, 1, -3)
      ],
      initialIndex: 0,
      act: 3
    }).attach(act3.group);
    a3Barge.addTile(0, 0, 0, 'a3_barge_tile', gold, { thickness: 0.06, w: 0.84, d: 0.84, hitboxOnly: true });
    a3Totem.mount(a3Barge);
    b.pickers.push({ object: a3Totem.group, kind: 'both', ref: a3Barge.tiles[0].object, mechanism: a3Barge, act: 3 });
    a3Barge.updateNodes();

    // Mechanism 3: Grounded 2-Story Sliding Arch-Tower (-4, y, -4..-3) — locked until Totem rests on S3
    const a3Pillar = new Elevator({
      builder: b, id: 'a3_pillar', position: new THREE.Vector3(-4, 1, -4),
      axis: 'y', positions: [1, 3], initialIndex: 0,
      gripStyle: 'dots', gripDots: 4,
      handlePalette: 'violet', handleOffset: { x: 0.48, y: 0.85, z: 0, rotY: Math.PI / 2, fixed: true },
      handleColor: 0xf0c14b,
      noRiderMove: false,
      act: 3
    }).attach(act3.group);
    a3Pillar.addTile(0, 0, 1, 'a3_pil_south', marble, { thickness: 0.34, w: 0.86, d: 0.86 });
    a3Pillar.addTile(0, 0, 0, 'a3_pil_low', gold, { thickness: 0.34, w: 0.86, d: 0.86 });
    const a3TowerBody = slidingArchTower({ lengthZ: 2, shaftDepth: 6.2, roofHeight: 1.85, pal: violet, roofPal: marble, trimPal: gold });
    a3Pillar.group.add(a3TowerBody);
    a3Pillar.setLocked(true, { animate: false, silent: true });

    // Mechanism 4: Vertical-Plane 3-Tile Arched Obelisk Drawbridge (-4, 2.72, -7, axis: 'x')
    // Starts standing vertically (step 1); rotate down (step 0 or step 2) to bridge North Pier -> Crown Ledge
    const a3VertBridge = new Rotator({
      builder: b, id: 'a3_vert_bridge', position: new THREE.Vector3(-4, 2.72, -7),
      axis: 'x', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.54, 0, 0),
      dialColor: 0x513d87, trimColor: 0xf0c14b,
      noRiderMove: true,
      act: 3
    }).attach(act3.group);
    const vbTileS = a3VertBridge.addTile(0, 0.28, 1, 'a3_vb_s', gold, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const vbTileC = a3VertBridge.addTile(0, 0.28, 0, 'a3_vb_c', marble, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const vbTileN = a3VertBridge.addTile(0, 0.28, -1, 'a3_vb_n', gold, { hitboxOnly: true, w: 0.84, d: 0.84 });
    // Symmetric double-sided stone span (y in [-0.28, +0.28]) with golden inlay paving on both top & bottom faces
    const vbSpan = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 2.84), violet.material);
    a3VertBridge.group.add(vbSpan);
    for (const tz of [-1, 0, 1]) {
      for (const sideY of [0.285, -0.285]) {
        const inlay = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.02, 0.68),
          tz === 0 ? marble.material : gold.material
        );
        inlay.position.set(0, sideY, tz);
        a3VertBridge.group.add(inlay);
      }
    }
    const vbAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.06, 12).rotateZ(Math.PI / 2), gold.material);
    a3VertBridge.group.add(vbAxle);
    const syncVertBridgeTiles = () => {
      const signY = Math.cos(a3VertBridge.group.rotation.x) >= 0 ? 0.28 : -0.28;
      for (const t of [vbTileS, vbTileC, vbTileN]) t.position.y = signY;
      for (const t of a3VertBridge.tiles) t.local.y = signY;
      a3VertBridge.updateNodes();
    };
    a3VertBridge.onChange = syncVertBridgeTiles;
    syncVertBridgeTiles();

    g.chain([a3Mid, a3Dock]);
    g.chain([a3West, a3Launch]);
    g.chain(['a3_pil_south', 'a3_pil_low']);
    g.chain(['a3_vb_s', 'a3_vb_c', 'a3_vb_n']);
    g.chain([crownOpt, goalCell]);

    g.rule([a3Start, 'a3_ge'], () => a3Gimbal.stepIndex === 0);
    g.rule(['a3_gw', a3Mid], () => a3Gimbal.stepIndex === 0);
    g.rule([a3Start, 'a3_gw'], () => a3Gimbal.stepIndex === 1);
    g.rule(['a3_ge', a3Mid], () => a3Gimbal.stepIndex === 1);

    g.rule([a3Dock, 'a3_barge_tile'], () => a3Barge.index === 0);
    g.rule(['a3_barge_tile', a3West], () => a3Barge.index === 2);

    // Physical height links for 2-Story Sliding Arch-Tower
    g.rule([a3Launch, 'a3_pil_south'], () => a3Pillar.index === 0);
    g.rule(['a3_pil_low', a3NorthPier], () => a3Pillar.index === 1);

    // Symmetric horizontal alignments (step 0 or step 2) for Vertical Arch-Bridge
    g.rule([a3NorthPier, 'a3_vb_s'], () => a3VertBridge.stepIndex === 0);
    g.rule(['a3_vb_n', a3CrownLedge], () => a3VertBridge.stepIndex === 0);
    g.rule([a3NorthPier, 'a3_vb_n'], () => a3VertBridge.stepIndex === 2);
    g.rule(['a3_vb_s', a3CrownLedge], () => a3VertBridge.stepIndex === 2);

    // Final View 3 (270°) optical seam: a3_crown_ledge (-4,3,-9) -> crown_opt (-2,5,-12)
    g.rule([a3CrownLedge, crownOpt], () => ctx.getViewIndex() === 3);

    // Act III decor — grounded temple spires + brass cradle under axle
    b.decor(portalDoor({ color: 0xffd76b, pal: violet, back: 'z-' }),
      { x: 5, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a3EntryDoor', soft: true, act: 3 });

    const trackY = -2;
    const a3HoldProp = holdPlate({ color: 0xf0c14b, pal: gold });
    b.decor(a3HoldProp, { x: -3, y: trackY + .04, z: -3, w: 0.88, h: 0.2, d: 0.88, name: 'a3HoldProp', soft: true, noFrame: true, act: 3 });

    const cradlePost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.65, 10), gold.material);
    cradlePost.position.set(-4, 1.82, -7);
    act3.group.add(cradlePost);

    b.decor(dome({ radius: 0.48, height: 1.35, bodyPal: violet, gold: 0xffe08a }),
      { x: -2, y: 5, z: -14, w: 0.96, h: 1.85, d: 0.96, name: 'greatDome', act: 3 });
    b.decor(minaret({ height: 1.25, radius: 0.21, pal: violet, gold: 0xffe08a }),
      { x: -3, y: 5, z: -13, w: 0.56, h: 1.85, d: 0.56, name: 'crownSpireW', act: 3 });
    b.decor(minaret({ height: 1.25, radius: 0.21, pal: violet, gold: 0xffe08a }),
      { x: -1, y: 5, z: -13, w: 0.56, h: 1.85, d: 0.56, name: 'crownSpireE', act: 3 });
    b.decor(goalAltar({ gem: 0xffd76b, pal: marble, halo: 0xfff4d0 }),
      { x: -2, y: 5, z: -13, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 3 });
    b.decor(contactShadow(0.9, 0.14),
      { x: -2, y: 5.006, z: -13, w: 1.8, h: 0.02, d: 1.8, name: 'daisShadow', soft: true, act: 3 });
    b.decor(dome({ radius: 0.44, height: 1.1, bodyPal: violet, gold: 0xffe08a }),
      { x: 6, y: 0, z: 2, w: 0.9, h: 1.6, d: 0.9, name: 'a3StartDome', act: 3 });
    b.decor(lantern({ color: 0xffe08a, post: 0.5 }),
      { x: -5, y: 1, z: -1, w: 0.4, h: 0.95, d: 0.4, name: 'a3Lamp1', act: 3 });

    const voidSea3 = water({ size: 44, deep: 0x2a1f52, shallow: 0xb8846c, opacity: 0.94 });
    voidSea3.position.set(0, trackY - .24, 0);
    voidSea3.userData.noFrame = true;
    act3.group.add(voidSea3);

    const compass3 = orbitControl({
      style: 'sanctum_edge_seals',
      color: 0xf0c14b,
      accent: 0xe8b44a,
      stoneColor: 0x352c63,
      corners: [
        { x: 6.0, y: -1.1, z: 8.0, h: 2.0, nx: 1, nz: 1 },
        { x: -6.0, y: -0.2, z: 5.0, h: 2.2, nx: -1, nz: 1 },
        { x: -4.0, y: 2.4, z: -8.0, h: 2.4, nx: -1, nz: -1 },
        { x: -1.0, y: 2.4, z: -8.0, h: 2.4, nx: 1, nz: -1 }
      ]
    });
    compass3.position.set(0.5, 0, -5.5);
    act3.group.add(compass3);

    b.decor(waterChannelTrack({
      points: [
        new THREE.Vector3(-1, 0, 2),
        new THREE.Vector3(-3, 0, 2),
        new THREE.Vector3(-3, 0, -1),
        new THREE.Vector3(-3, 0, -3)
      ],
      color: 0xf0c14b,
      railColor: 0x513d87
    }), { x: 0, y: trackY + .015, z: 0, w: 0.1, h: 0.1, d: 0.1, name: 'a3BargeTrack', soft: true, noFrame: true, act: 3 });

    b.decor(armillaryRing({ radius: 2.0, color: 0xffd76b, accent: 0xc9a6ff }),
      { x: -2, y: 6.2, z: -17.2, w: 4.2, h: 4.2, d: 4.2, name: 'crownArmillary', soft: true, noFrame: true, act: 3 });
    b.decor(opticalMarker(), { x: -4, y: 3, z: -9, w: .8, h: .02, d: .8, name: 'l10Opt3_0', soft: true, act: 3 });
    b.decor(opticalMarker(), { x: -2, y: 5, z: -12, w: 0.8, h: 0.02, d: 0.8, name: 'l10Opt3_1', soft: true, act: 3 });

    /* ============================================================ RUNTIME */
    let summoned = false;
    let a1Transitioned = false;
    let a2Unlocked = false;
    let crowMarching = false;
    let a2Transitioned = false;

    const unlockAct1Court = () => {
      if (a1SealPressed) return;
      a1SealPressed = true;
      a1Coupled = false;
      relay.locked = false;
      ringPivot.userData.setCoupled(false);
      ringCourt.userData.setCoupled(false);
      sound.playToggle(true);
      new TWEEN.Tween(northSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(1, 0.06, -4), 0xf0c14b);
      g.refresh();
    };

    const raiseCourtExit = () => {
      ctx?.reframe({ floorY: -0.7, landed: [act1ExitGroup] }, 900);
      act1ExitTerrain.syncNodes(new THREE.Vector3(0, 0, 0));
      new TWEEN.Tween(act1ExitGroup.position)
        .to({ y: 0 }, 860)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          a1ExitUp = true;
          sound.playRotateSnap();
          act1ExitTerrain.syncNodes();
          act1DoorProp.userData.setActive(true, true);
          g.refresh();
        })
        .start();
      g.refresh();
    };

    const enterAct2 = () => {
      if (a1Transitioned) return;
      a1Transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 1,
          toAct: 2,
          entryNodeId: 'a2_start',
          title: '中庭',
          subtitle: 'Middle Court',
          skyTop: '#3b2266',
          skyBottom: '#9c6bb8',
          haze: '#6b4794',
          hazeAmount: 0.2,
          ambientFreq: 146.83,
          ambientMode: 'mystic',
          frameOpts: { floorY: -0.7 }
        });
      }
    };

    const checkA2CrowMarch = () => {
      if (a2CrowOnPlate || crowMarching || crowArm.isBusy || crowArm.dragging) return;
      if (crowArm.stepIndex % 2 === 0) return templeCrow.squawk();
      call.locked = true;
      crowMarching = true;
      crowArm.setLocked(true, { animate: false, silent: true });
      balCoupled = false;
      collarBalA.userData.setCoupled(false);
      collarBalB.userData.setCoupled(false);
      templeCrow.squawk();
      templeCrow.marchTo(new THREE.Vector3(2, 2.072, 0), () => {
        a2CrowOnPlate = true;
        a2HoldProp.userData.setPressed(true);
        crowMarching = false;
        crowArm.setLocked(false, { animate: false, silent: true });
        templeCrow.squawk();
        tryLower();
        if (ctx && ctx.spawnPulse) {
          ctx.spawnPulse(new THREE.Vector3(2, 2.06, 0), 0xf0c14b);
          ctx.spawnPulse(new THREE.Vector3(-2, 0.06, -1), 0xf0c14b);
        }
        g.refresh();
      });
    };

    const call = bell(b, 2, [3.14,3.37,-.52], checkA2CrowMarch);
    crowArm.onChange = () => syncWalk(a2Bridge.group.rotation.x, !a2Bridge.inTransit);
    for (const lift of [balA,balB]) {
      const syncLift = lift.onChange;
      lift.onChange = self => { syncLift(self); crowArm.onChange(); };
      lift.supportsTile = id => highWalk.ids.includes(id);
    }
    crowArm.supportsTile = id => call.inTransit || highWalk.ids.includes(id);
    call.supportsTile = () => crowArm.inTransit;

    const unlockA2Crow = () => {
      if (a2Unlocked) return;
      a2Unlocked = true;
      call.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(a2UnlockProp.userData.pad.position).to({ y: 0.02 }, 180).start();
    };

    const enterAct3 = () => {
      if (a2Transitioned) return;
      a2Transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 2,
          toAct: 3,
          entryNodeId: 'a3_start',
          title: '高顶',
          subtitle: 'The Crown',
          skyTop: '#3c2b6e',
          skyBottom: '#f2b777',
          haze: '#c9939e',
          hazeAmount: 0.18,
          ambientFreq: 164.81,
          ambientMode: 'celestial',
          frameOpts: { floorY: -0.7 }
        });
      }
    };

    const updateAct3Clutch = () => {
      const docked = !a3Barge.inTransit && a3Barge.index === 3;
      a3HoldProp.userData.setPressed(docked);
      const shouldLock = !docked;
      if (a3Pillar.locked !== shouldLock) {
        a3Pillar.setLocked(shouldLock);
        if (docked) {
          sound.playRotateSnap();
          ctx?.spawnPulse?.(g.pos('a3_pil_low'), 0xf0c14b);
          ctx?.shiftAtmosphere({ skyTop: '#563c82', skyBottom: '#f7c886', haze: '#deb0a2', hazeAmount: 0.16 });
        }
      }
    };
    a3Barge.onChange = updateAct3Clutch;

    return {
      rotatable: true,
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.7, padding: 1.15 },
      onEnterNode(id) {
        if (id === 'north_seal') {
          unlockAct1Court();
        } else if (id === 'plate' && !summoned) {
          summoned = true;
          sound.playSwitch();
          new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
          ferry.locked = false;
          ferry.goTo(0, 720);
        } else if (id === 'act1_portal') {
          enterAct2();
        } else if (id === 'a2_unlock') {
          unlockA2Crow();
        } else if (id === 'act2_portal') {
          enterAct3();
        }
      },
      destroy() {
        templeCrow.destroy();
        a3Totem.destroy();
      }
    };
  }
};
