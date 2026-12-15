// Level 5 · 潘洛斯迷城 — The Escher Labyrinth
// Two-act Escher labyrinth combining Penrose optical illusions, portals, and
// counter-rotating clockwork gears:
//   Act I (外城潘洛斯): Turn the Penrose Rotator, enter the West Bell Tower via
//     the portal to raise the Golden Keystone, then cross the optical seam to
//     enter the Clockwork Vault!
//   Act II (内城齿轮迷宫): Two counter-rotating coupled gears (gear_a & gear_b)
//     turn in opposite directions. Align them to reach the Clutch Crystal,
//     decouple the gears & unfold the optical landing, then ride gear_b as a
//     turntable and cross the optical sky-seam to the Summit Altar!

import {
  dome, minaret, pillar, lantern, pressurePlate, toggleCrystal,
  portalDoor, goalAltar, cypress, banner, water, gearRing, lotusBeacon,
  waterfallRibbon, windmillSail, compassRing, opticalMarker
} from '../core/props.js';
import { Rotator, coupleRotators } from '../mechanisms.js';
import { crossing, risingWalk } from './crossings.js';
import { sound } from '../audio.js';

export const level5 = {
  id: 5,
  title: '第五章 · 迷城',
  subtitle: 'The Labyrinth',
  description: '断桥的两半，刻着同一道金纹。',
  theme: {
    masonry: 'tide', shadow: 0x334f52, breeze: 0.81,
    skyTop: '#e7f3ea', skyBottom: '#b6d9c6', accent: '#2f7d5c',
    haze: '#d3ead9', hazeAmount: 0.16
  },
  ambientFreq: 196.00,
  ambientMode: 'dorian',

  build(b, ctx) {
    b.pal('moss', 0x6f9e7c, { top: 0xa8ccae, lit: 0x6f9e7c, shade: 0x517a5c, core: 0x395a42 });
    b.pal('ivory', 0xe4e0cf, { top: 0xfbf8ee, lit: 0xe4e0cf, shade: 0xc2bda9, core: 0x9e9a88 });
    b.pal('jade', 0x4f8f78, { top: 0x86bfa5, lit: 0x4f8f78, shade: 0x3a6d5b, core: 0x284f41 });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deep', 0x4a7358, { top: 0x7aa287, lit: 0x4a7358, shade: 0x35553f, core: 0x24392b });

    const moss = b.get('moss'), jade = b.get('jade'), gold = b.get('gold'), ivory = b.get('ivory');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const rock = b.terrain({ name: 'rock', palette: 'ivory', baseY: -9, act: 1 });

    // ---- 1. Lower Gallery (y = 0) -> View 3 (270°) optical stair onto mid_a (3, 2, -1)
    const start = rock.cell(1, 0, 3, { id: 'start' });
    const c = rock.cell(1, 0, 2, { id: 'c', palette: 'gold' });
    rock.cell(0, 0, 3, { walkable: false });
    rock.cell(0, 0, 2, { walkable: false });

    // ---- 2. Middle Gallery (y = 2)
    const midA = rock.cell(3, 2, -1, { id: 'mid_a' });
    const midB = rock.cell(3, 2, -2, { id: 'mid_b' });

    const portalA = rock.cell(1, 2, -4, { id: 'portal_a' });
    rock.cell(0, 2, -4, { walkable: false });

    // ---- 3. High West Bell Tower (y = 4)
    const portalB = rock.cell(-1, 4, -3, { id: 'portal_b' });
    const bellWalk = rock.cell(-1, 4, -4, { id: 'bell_walk' });
    const bellSeal = rock.cell(-1, 4, -5, { id: 'bell_seal' });
    rock.cell(-2, 4, -4, { walkable: false });
    rock.cell(-1, 4, -6, { walkable: false });

    rock.cell(3, 1, -4, { walkable: false });

    // ---- 4. Penrose Upper Terrace (y = 4) -> Act Portal
    const ledge = b.terrain({ name: 'ledge', support: 'z+', palette: 'moss', grounded: false, act: 1 });
    const upperA = ledge.cell(7, 4, -2, { id: 'upper_a' });
    const upperB = rock.cell(7, 4, -3, { id: 'upper_b' });

    const keyGroup = new THREE.Group();
    keyGroup.position.y = -9.0;
    act1.group.add(keyGroup);
    const keyTerrain = b.terrain({ name: 'key', palette: 'gold', baseY: -12, parent: keyGroup, act: 1 });
    const keystone = keyTerrain.cell(7, 4, -4, { id: 'keystone' });

    const stairHigh = rock.stairs(7, 5, -5, 'z+', 1, { palette: 'moss' });
    const actPortal = rock.cell(7, 5, -6, { id: 'act_portal' });
    rock.cell(8, 4, -3, { walkable: false });
    rock.cell(6, 5, -6, { walkable: false });
    rock.cell(7, 5, -7, { walkable: false });

    const sky1 = b.terrain({ name: 'sky1', palette: 'deep', baseY: -12, act: 1 });
    sky1.cell(2, 4, -6, { walkable: false });
    sky1.cell(-3, 3, 0, { walkable: false });

    const arm = new Rotator({
      builder: b, id: 'penrose_arm', position: new THREE.Vector3(3, 2, -4),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x3a6d5b, trimColor: 0xffd54f,
      act: 1
    }).attach(act1.group);
    arm.addTile(-1, 0, 0, 'arm_w', moss);
    arm.addTile(0, 0, 0, 'arm_c', moss);
    arm.addTile(1, 0, 0, 'arm_e', moss);
    arm.updateNodes();

    let keystoneTriggered = false;
    let keystoneUp = false;
    g.chain([start, c]);
    g.chain([midA, midB]);
    g.chain(['arm_w', 'arm_c', 'arm_e']);
    g.portal(portalA, portalB);
    g.chain([portalB, bellWalk, bellSeal]);
    g.chain([upperA, upperB]);
    g.chain([stairHigh[0], actPortal]);

    // View 3 (sx = +1, sz = -1): c (1,0,2) + (0,0,-1) + 2*(+1,+1,-1) = (3,2,-1) = mid_a
    g.rule([c, midA], () => ctx.getViewIndex() === 3);
    g.rule([midB, 'arm_w'], () => arm.stepIndex === 1);
    g.rule([midB, 'arm_e'], () => arm.stepIndex === 3);

    g.rule([portalA, 'arm_w'], () => arm.stepIndex === 0);
    g.rule(['arm_e', upperA], () => arm.stepIndex === 0 && ctx.getViewIndex() === 0);
    g.rule([portalA, 'arm_e'], () => arm.stepIndex === 2);
    g.rule(['arm_w', upperA], () => arm.stepIndex === 2 && ctx.getViewIndex() === 0);

    g.rule([upperB, keystone, stairHigh[0]], () => keystoneUp);

    // Act I decor
    b.decor(portalDoor({ color: 0x9fe8c2, pal: jade, back: 'z-' }),
      { x: 1, y: 2, z: -4, w: 0.8, h: 0.95, d: 0.8, name: 'pDoorA', soft: true, act: 1 });
    b.decor(portalDoor({ color: 0x9fe8c2, pal: jade, back: 'x-' }),
      { x: -1, y: 4, z: -3, w: 0.8, h: 0.95, d: 0.8, name: 'pDoorB', soft: true, act: 1 });
    b.decor(portalDoor({ color: 0xffd54f, pal: jade, back: 'z-' }),
      { x: 7, y: 5, z: -6, w: 0.8, h: 0.95, d: 0.8, name: 'actDoor', soft: true, act: 1 });

    const sealProp = pressurePlate({ color: 0x2f7d5c, pal: gold });
    b.decor(sealProp, { x: -1, y: 4, z: -5, w: 0.88, h: 0.2, d: 0.88, name: 'sealProp', soft: true, act: 1 });

    b.decor(dome({ radius: 0.46, height: 1.15, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -1, y: 4, z: -6, w: 0.92, h: 1.65, d: 0.92, name: 'bellDome', act: 1 });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.5 }),
      { x: -2, y: 4, z: -4, w: 0.4, h: 0.95, d: 0.4, name: 'bellLamp', act: 1 });
    b.decor(dome({ radius: 0.48, height: 1.25, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 2, y: 4, z: -6, w: 0.96, h: 1.75, d: 0.96, name: 'skyDome', noFrame: true, act: 1 });
    b.decor(minaret({ height: 1.55, radius: 0.24, pal: jade, gold: 0xffd98a }),
      { x: -3, y: 3, z: 0, w: 0.65, h: 2.1, d: 0.65, name: 'skySpire', noFrame: true, act: 1 });
    b.decor(dome({ radius: 0.44, height: 1.05, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 8, y: 4, z: -3, w: 0.9, h: 1.55, d: 0.9, name: 'topDome', act: 1 });
    b.decor(pillar({ height: 1.4, radius: 0.2, pal: moss }),
      { x: 6, y: 5, z: -6, w: 0.5, h: 1.4, d: 0.5, name: 'summitPillarL', act: 1 });
    b.decor(pillar({ height: 1.4, radius: 0.2, pal: moss }),
      { x: 7, y: 5, z: -7, w: 0.5, h: 1.4, d: 0.5, name: 'summitPillarR', act: 1 });
    b.decor(cypress({ height: 1.25, color: 0x74a37f }),
      { x: 0, y: 0, z: 3, w: 0.55, h: 1.25, d: 0.55, name: 'tree2', act: 1 });
    b.decor(banner({ height: 1.4, color: 0x2f7d5c, pal: moss }),
      { x: 0, y: 2, z: -4, w: 0.4, h: 1.4, d: 0.4, name: 'banner1', act: 1 });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.5 }),
      { x: 0, y: 0, z: 2, w: 0.4, h: 0.95, d: 0.4, name: 'lamp1', act: 1 });
    [[1, 0, 2], [3, 2, -1], [7, 4, -2]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l5Opt1_${i}`, soft: true, act: 1 });
    });

    const water1 = water({ size: 36, deep: 0x2f6f66, shallow: 0x9fd8c8, opacity: 0.9 });
    water1.position.y = -3.6;
    water1.userData.noFrame = true;
    act1.group.add(water1);
    const compass1 = compassRing({ radius: 7.6, color: 0xffd54f, accent: 0x9fe8c2 });
    compass1.position.set(3, -3.56, -2);
    compass1.userData.noFrame = true;
    act1.group.add(compass1);

    [[-3, 4, 0x9fe8c2], [7, 3, 0xffd54f], [8, -2, 0x9fe8c2]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xeefaf3, scale: 0.92 }),
        { x: lx, y: -3.58, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l5Lotus1_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(waterfallRibbon({ height: 7.6, width: 0.56, color: 0x76d6ca, foam: 0xf4fffd }),
      { x: 8.0, y: 4.0, z: -2.42, w: 0.56, h: 7.6, d: 0.16, name: 'a1CliffFall', soft: true, noFrame: true, act: 1 });

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12 });
    const vault = b.terrain({ name: 'vault', palette: 'ivory', baseY: -9, act: 2 });

    // Entry terrace (y = 0)
    const a2Entry = vault.cell(0, 0, 2, { id: 'a2_entry' });
    const a2W = vault.cell(1, 0, 2, { id: 'a2_w' });
    vault.cell(-1, 0, 2, { walkable: false });

    // Middle island between gear_a (3,0,2) and gear_b (3,0,-2)
    const a2Mid = vault.cell(3, 0, 0, { id: 'a2_mid' });
    vault.cell(3, -1, 2, { walkable: false }); // pier for gear_a
    vault.cell(3, -1, -2, { walkable: false }); // pier for gear_b

    // North Clutch Crystal Island (y = 0)
    const a2Clutch = vault.cell(3, 0, -4, { id: 'a2_clutch', palette: 'gold' });
    vault.cell(3, 0, -5, { walkable: false });

    const span = crossing(b, 2, 'a2_opt', [7,2,0], ivory);

    // Upper Escher Terrace (y = 2) -> View 3 (270°) Optical Sanctuary (y = 4)
    const a2Top = vault.cell(7, 2, -1, { id: 'a2_top', palette: 'moss' });
    const escher = b.terrain({ name: 'escher', support: 'z', palette: 'moss', grounded: false, act: 2 });
    const escherOpt = escher.cell(9, 4, -4, { id: 'escher_opt', palette: 'gold' });
    const goalCell = escher.cell(9, 4, -5, { id: 'goal', palette: 'gold' });
    escher.cell(8, 4, -5, { walkable: false });
    escher.cell(9, 4, -6, { walkable: false });

    const sky2 = b.terrain({ name: 'sky2', palette: 'deep', baseY: -12, act: 2 });
    sky2.cell(0, 3, -4, { walkable: false });

    // Coupled Clockwork Rotators (gear_a & gear_b, ratio: -1)
    const gearA = new Rotator({
      builder: b, id: 'gear_a', position: new THREE.Vector3(3, 0, 2),
      axis: 'y', steps: 4, initialStep: 2,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x3a6d5b, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    gearA.addTile(0, 0, 0, 'ga_c', jade);
    gearA.addTile(-1, 0, 0, 'ga_w', jade);
    gearA.addTile(0, 0, -1, 'ga_n', jade);
    const ringA = gearRing({ radius: 0.62, teeth: 8, color: 0xe8b44a });
    ringA.position.y = -0.46;
    gearA.group.add(ringA);
    gearA.updateNodes();

    const gearB = new Rotator({
      builder: b, id: 'gear_b', position: new THREE.Vector3(3, 0, -2),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x3a6d5b, trimColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    gearB.addTile(-1, 0, 0, 'gb_w', moss);
    gearB.addTile(0, 0, 0, 'gb_c', moss);
    gearB.addTile(1, 0, 0, 'gb_e', moss);
    const ringB = gearRing({ radius: 0.62, teeth: 8, color: 0xe8b44a });
    ringB.position.y = -0.46;
    gearB.group.add(ringB);
    gearB.updateNodes();

    // After releasing the clutch, turning the near elbow away from the
    // entrance lifts a balcony into projection with the far gear's north tip.
    const balcony = risingWalk(b, 2, 'gear_balcony', 'moss', [[6,2,-1]]);
    const [rim] = balcony.ids;
    let gearsCoupled = true;
    let spanReleased = false;
    const syncDecks = () => {
      if (!spanReleased) return;
      span.setFeed(Math.abs(Math.cos(gearB.group.rotation.y)), !gearB.inTransit);
      balcony.move((1 - Math.cos(gearA.group.rotation.y)) / 2, !gearA.inTransit);
    };
    gearB.supportsTile = id => id === 'a2_opt' || (gearsCoupled && id === rim);
    gearA.supportsTile = id => id === rim || (gearsCoupled && id === 'a2_opt');
    gearA.onChange = gearB.onChange = syncDecks;
    coupleRotators(gearA, gearB, { ratio: -1, isEnabled: () => gearsCoupled });

    g.chain([a2Entry, a2W]);
    g.chain(['ga_w', 'ga_c', 'ga_n']);
    g.chain(['gb_w', 'gb_c', 'gb_e']);
    g.chain([escherOpt, goalCell]);

    // gear_a connections
    g.rule([a2W, 'ga_w'], () => gearA.stepIndex === 0);
    g.rule(['ga_n', a2Mid], () => gearA.stepIndex === 0);
    g.rule([a2W, 'ga_n'], () => gearA.stepIndex === 1);

    // gear_b N-S connections (step 1 or 3): bridges a2_mid (3,0,0) <-> a2_clutch (3,0,-4)
    g.rule([a2Mid, 'gb_w'], () => gearB.stepIndex === 1);
    g.rule(['gb_e', a2Clutch], () => gearB.stepIndex === 1);
    g.rule([a2Mid, 'gb_e'], () => gearB.stepIndex === 3);
    g.rule(['gb_w', a2Clutch], () => gearB.stepIndex === 3);

    g.link(rim, a2Top);
    g.rule(['gb_e', rim], () => gearB.stepIndex === 1 && ctx.getViewIndex() === 0);
    g.rule(['gb_w', rim], () => gearB.stepIndex === 3 && ctx.getViewIndex() === 0);

    // gear_b E-W optical illusion at View 0 (step 0 or 2): east tip (4,0,-2) fuses with a2_opt (7,2,0)
    g.rule(['gb_e', 'a2_opt'], () => gearB.stepIndex === 0 && spanReleased && ctx.getViewIndex() === 0);
    g.rule(['gb_w', 'a2_opt'], () => gearB.stepIndex === 2 && spanReleased && ctx.getViewIndex() === 0);
    g.rule(['a2_opt', a2Top], () => spanReleased);

    // View 3 (sx = +1, sz = -1): a2_top (7,2,-1) + (0,0,-1) + 2*(+1,+1,-1) = (9,4,-4) = escher_opt
    g.rule([a2Top, escherOpt], () => spanReleased && ctx.getViewIndex() === 3);

    // Act II decor
    b.decor(portalDoor({ color: 0xffd54f, pal: jade, back: 'z-' }),
      { x: 0, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2EntryDoor', soft: true, act: 2 });

    const clutchProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0x52e0d4, pal: jade });
    b.decor(clutchProp, { x: 3, y: 0, z: -4, w: 0.88, h: 0.65, d: 0.88, name: 'a2ClutchProp', soft: true, act: 2 });

    b.decor(windmillSail({ radius: 1.25, pal: moss, accent: 0xffd54f, spokes: 4 }),
      { x: 3, y: 2.5, z: -5.65, w: 2.5, h: 2.5, d: 0.4, name: 'a2Windmill', soft: true, noFrame: true, act: 2 });

    b.decor(goalAltar({ gem: 0x9fe8c2, pal: jade, halo: 0xeefff4 }),
      { x: 9, y: 4, z: -5, w: 0.9, h: 1.7, d: 0.9, name: 'altar', soft: true, act: 2 });
    b.decor(dome({ radius: 0.46, height: 1.15, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 9, y: 4, z: -6, w: 0.92, h: 1.65, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.3, radius: 0.19, pal: moss }),
      { x: 8, y: 4, z: -5, w: 0.48, h: 1.3, d: 0.48, name: 'a2Pillar', act: 2 });
    [[7, 2, -1], [9, 4, -4]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l5Opt2_${i}`, soft: true, act: 2 });
    });
    b.decor(dome({ radius: 0.44, height: 1.05, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 3, y: 0, z: -5, w: 0.9, h: 1.55, d: 0.9, name: 'a2ClutchDome', act: 2 });
    b.decor(cypress({ height: 1.35, color: 0x5f9c86 }),
      { x: -1, y: 0, z: 2, w: 0.56, h: 1.35, d: 0.56, name: 'a2Tree1', act: 2 });
    b.decor(dome({ radius: 0.48, height: 1.25, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 0, y: 3, z: -4, w: 0.96, h: 1.75, d: 0.96, name: 'a2SkyDome', noFrame: true, act: 2 });

    const water2 = water({ size: 36, deep: 0x245a55, shallow: 0x7cb8ad, opacity: 0.92 });
    water2.position.y = -3.4;
    water2.userData.noFrame = true;
    act2.group.add(water2);
    const compass2 = compassRing({ radius: 7.4, color: 0xffd54f, accent: 0x9fe8c2 });
    compass2.position.set(3, -3.36, -1);
    compass2.userData.noFrame = true;
    act2.group.add(compass2);

    [[-2, 5, 0xffd54f], [8, 4, 0x9fe8c2], [-3, -3, 0x9fe8c2]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xeefaf3, scale: 0.92 }),
        { x: lx, y: -3.38, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l5Lotus2_${i}`, soft: true, noFrame: true, act: 2 });
    });

    /* ============================================================ RUNTIME */
    let transitioned = false;

    const activateBellSeal = () => {
      if (keystoneTriggered) return;
      keystoneTriggered = true;
      sound.playSwitch();
      if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(-1, 3.06, -1), 0xffd54f);
      new TWEEN.Tween(sealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      new TWEEN.Tween(keyGroup.position)
        .to({ y: 0 }, 880)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          keystoneUp = true;
          sound.playRotateSnap();
          keyTerrain.syncNodes();
          b.graph.refresh();
          if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(2, 4.06, -1), 0xffd54f);
        })
        .start();
    };

    const enterVault = () => {
      if (transitioned) return;
      transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 1,
          toAct: 2,
          entryNodeId: 'a2_entry',
          title: '钟楼内室',
          subtitle: 'Clockwork Vault',
          skyTop: '#d4ede5',
          skyBottom: '#7cb3a4',
          haze: '#add8cc',
          hazeAmount: 0.17,
          ambientFreq: 220.0,
          ambientMode: 'dorian',
          frameOpts: { floorY: -0.6 }
        });
      }
    };

    const activateClutch = () => {
      gearsCoupled = !gearsCoupled;
      clutchProp.userData.setState(!gearsCoupled);
      ringA.userData.setCoupled(gearsCoupled);
      ringB.userData.setCoupled(gearsCoupled);
      sound.playToggle(!gearsCoupled);
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(3, 0.06, -4), gearsCoupled ? 0xffd54f : 0x52e0d4);
      }
      if (!spanReleased) {
        spanReleased = true;
        syncDecks();
        if (ctx) {
          if (ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(7, 2.06, 0), 0xffd54f);
          ctx.reframe({ floorY: -0.6 }, 850);
        }
      }
    };

    return {
      rotatable: true,
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },
      onEnterNode(id) {
        if (id === 'bell_seal') activateBellSeal();
        else if (id === 'act_portal') enterVault();
        else if (id === 'a2_clutch') activateClutch();
      }
    };
  }
};
