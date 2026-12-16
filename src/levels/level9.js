// Level 9 · 星轨同心 — The Astral Orrery
// Two-act 3-axis Celestial Clockwork chapter:
//   Act I (外轨天平): Z-Axis Gimbal Monolith + Y-Axis Astrolabe Ring +
//     X-Axis Flipping Star-Bridge carrying Ida into the Eclipse Portal!
//   Act II (星穹内轨): Concentric counter-rotating Astrolabes (orr_a & orr_b),
//     a Portal Router Prism, a Clutch Toggle Crystal, and a Z-Axis Crown Gimbal
//     ascending to the Astral Crown Altar!

import {
  dome, minaret, pillar, lantern, pressurePlate, toggleCrystal, prismRelay,
  portalDoor, goalAltar, cypress, water, gearRing, armillaryRing, floatingObelisk,
  compassRing, opticalMarker
} from '../core/props.js';
import { Rotator, coupleRotators } from '../mechanisms.js';
import { crossing, risingWalk } from './crossings.js';
import { sound } from '../audio.js';

export const level9 = {
  id: 9,
  title: '第九章 · 观星台',
  subtitle: 'The Observatory',
  description: '星辰在脚下，日影指向远方。',
  theme: {
    masonry: 'star', shadow: 0x402367, breeze: 0.76,
    skyTop: '#efe4ff', skyBottom: '#b9a3e8', accent: '#6a3fb5',
    haze: '#dccdf7', hazeAmount: 0.2
  },
  ambientFreq: 207.65,
  ambientMode: 'suspended',

  build(b, ctx) {
    b.pal('violet', 0x8a6fc4, { top: 0xc3aef0, lit: 0x8a6fc4, shade: 0x6a51a0, core: 0x4c3878 });
    b.pal('ink', 0x5b47a0, { top: 0x8f79d6, lit: 0x5b47a0, shade: 0x43327a, core: 0x2c2054 });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('bone', 0xded6f2, { top: 0xf7f2ff, lit: 0xded6f2, shade: 0xb9aede, core: 0x9689bf });
    b.pal('deep', 0x6a58a8, { top: 0x9c89d0, lit: 0x6a58a8, shade: 0x4d3e7e, core: 0x33285a });

    const violet = b.get('violet'), ink = b.get('ink'), bone = b.get('bone'), gold = b.get('gold');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const rock = b.terrain({ name: 'rock', palette: 'violet', baseY: -9, act: 1 });

    // ---- 1. Floating Start Balcony (y = 5) -> View 3 (270°) optical bridge to East Observatory (5, 3, 0)
    const startBalcony = b.terrain({ name: 'startBalcony', support: 'x', palette: 'bone', grounded: false, act: 1 });
    const start = startBalcony.cell(9, 5, -2, { id: 'start' });
    const startOpt = startBalcony.cell(8, 5, -2, { id: 'start_opt', palette: 'gold' });
    startBalcony.cell(9, 5, -3, { walkable: false });

    const eastDock = rock.cell(5, 3, 0, { id: 'east_dock', palette: 'gold' });
    const eastWalk = rock.cell(5, 3, 1, { id: 'east_walk' });
    rock.cell(6, 3, 0, { walkable: false });
    rock.cell(5, 3, -1, { walkable: false });
    rock.cell(7, 3, 0, { walkable: false });
    rock.cell(8, 3, 0, { walkable: false });
    rock.cell(6, 3, -1, { walkable: false });

    // ---- 2. West Gimbal Landing (y = 2) -> Astrolabe Ring (0, 2, 3)
    const westLand = rock.cell(1, 2, 0, { id: 'west_land' });
    const westS1 = rock.cell(0, 2, 0, { id: 'west_s1' });
    const westS2 = rock.cell(0, 2, 1, { id: 'west_s2' });
    rock.cell(0, 1, 3, { walkable: false }); // Astrolabe pier

    // ---- 3. South Star Seal Island (y = 2, z = 5)
    const starSeal = rock.cell(0, 2, 5, { id: 'plate' });
    rock.cell(-1, 2, 5, { walkable: false });

    // ---- 4. West Sanctuary Approach (y = 2, x = -2) leading to X-Axis Star-Bridge
    const westApproach1 = rock.cell(-2, 2, 3, { id: 'west_app1' });
    const westApproach2 = rock.cell(-2, 2, 2, { id: 'west_app2' });
    const westApproach3 = rock.cell(-2, 2, 1, { id: 'west_app3' });
    rock.cell(-3, 2, 0, { walkable: false });
    rock.cell(-3, 2, 1, { walkable: false });

    // ---- 5. Rising Outer Golden Causeway + High Eclipse Balcony (-2, 3, -3) -> View 1 Portal (-6, 5, -1)
    const risers = new THREE.Group();
    risers.position.y = -8;
    act1.group.add(risers);
    const riseTerrain = b.terrain({ name: 'risers', palette: 'bone', baseY: -14, parent: risers, act: 1 });
    const a1Top = riseTerrain.cell(-2, 3, -3, { id: 'a1_top' });
    const eOptTerrain = b.terrain({ name: 'eOpt', support: 'x', palette: 'gold', grounded: false, parent: risers, act: 1 });
    const eOpt = eOptTerrain.cell(-5, 5, -1, { id: 'e_opt' });
    const actPortal = eOptTerrain.cell(-6, 5, -1, { id: 'act_portal', palette: 'bone' });
    eOptTerrain.cell(-7, 5, -1, { walkable: false, palette: 'bone' });

    const ret1 = riseTerrain.cell(1, 2, 5, { id: 'ret_1', palette: 'gold' });
    const ret2 = riseTerrain.cell(2, 2, 5, { id: 'ret_2', palette: 'gold' });
    const ret3 = riseTerrain.cell(2, 2, 4, { id: 'ret_3', palette: 'gold' });
    const ret4 = riseTerrain.cell(2, 2, 3, { id: 'ret_4', palette: 'gold' });

    b.decor(portalDoor({ color: 0xc0a6ff, pal: ink, back: 'x-' }),
      { x: -6, y: 5, z: -1, w: 0.8, h: 0.95, d: 0.8, name: 'eclipseDoor', parent: risers, soft: true, act: 1 });

    const sky1 = b.terrain({ name: 'sky1', palette: 'deep', baseY: -13, act: 1 });
    sky1.cell(2, 4, -4, { walkable: false });
    sky1.cell(-5, 5, -4, { walkable: false });

    // Mechanism 1: Z-Axis Gimbal Monolith (3, 2.5, 0)
    const mono = new Rotator({
      builder: b, id: 'monolith', position: new THREE.Vector3(3, 2.5, 0),
      axis: 'z', steps: 2, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0, 0, 0.55),
      dialRadius: 0.42, dialColor: 0x43327a, trimColor: 0xffd54f,
      act: 1
    }).attach(act1.group);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.36), ink.material);
    beam.position.set(0, 0, -0.68);
    beam.rotation.z = Math.atan2(0.5, 1.0);
    mono.group.add(beam);

    const hubDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.5, 20).rotateX(Math.PI / 2),
      bone.material
    );
    hubDrum.position.set(0, 0, -0.65);
    mono.group.add(hubDrum);

    const gravA = mono.addTile(1, 0.5, 0, 'grav_a', bone, { thickness: 0.45, w: 0.74, d: 0.84, gimbal: true });
    const gravB = mono.addTile(-1, -0.5, 0, 'grav_b', bone, { thickness: 0.45, w: 0.74, d: 0.84, gimbal: true });

    // Mechanism 2: Y-Axis Astrolabe Ring (0, 2, 3)
    const astrolabe = new Rotator({
      builder: b, id: 'astrolabe', position: new THREE.Vector3(0, 2, 3),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x43327a, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    astrolabe.addTile(-1, 0, 0, 'ast_w', gold);
    astrolabe.addTile(0, 0, 0, 'ast_c', gold);
    astrolabe.addTile(1, 0, 0, 'ast_e', gold);
    astrolabe.updateNodes();

    // Mechanism 3: X-Axis Flipping Star-Bridge (-2, 2.5, -1)
    const xGimbal = new Rotator({
      builder: b, id: 'x_gimbal', position: new THREE.Vector3(-2, 2.5, -1),
      axis: 'x', steps: 2, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0.55, 0, 0),
      dialRadius: 0.4, dialColor: 0x43327a, trimColor: 0xffd54f,
      act: 1
    }).attach(act1.group);
    const xBeam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 2.4), ink.material);
    xBeam.position.set(-0.68, 0, 0);
    xBeam.rotation.x = Math.atan2(0.5, 1.0);
    xGimbal.group.add(xBeam);
    const xgA = xGimbal.addTile(0, -0.5, 1, 'xg_a', bone, { thickness: 0.45, w: 0.84, d: 0.74, gimbal: true });
    const xgB = xGimbal.addTile(0, 0.5, -1, 'xg_b', bone, { thickness: 0.45, w: 0.84, d: 0.74, gimbal: true });
    xGimbal.locked = true;

    [gravA, gravB, xgA, xgB].forEach(tile => {
      const rune = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.32, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false })
      );
      rune.position.set(0, 0.019, 0);
      rune.renderOrder = 4;
      tile.add(rune);
    });
    mono.updateNodes();
    xGimbal.updateNodes();

    let bridgeTriggered = false;
    let bridgeUp = false;
    let raising = false;

    g.chain([start, startOpt]);
    g.chain([eastWalk, eastDock]);
    g.chain([westLand, westS1, westS2]);
    g.chain(['ast_w', 'ast_c', 'ast_e']);
    g.chain([westApproach1, westApproach2, westApproach3]);
    g.chain([eOpt, actPortal]);

    // View 3 (sx = +1, sz = -1): east_dock (5,3,0) + (+1,0,0) + 2*(+1,+1,-1) = (8,5,-2) = start_opt
    g.rule([startOpt, eastDock], () => ctx.getViewIndex() === 3);
    // View 1 (sx = -1, sz = +1): a1_top (-2,3,-3) + (-1,0,0) + 2*(-1,+1,+1) = (-5,5,-1) = e_opt
    g.rule([a1Top, eOpt], () => bridgeUp && ctx.getViewIndex() === 1);

    g.rule([eastDock, 'grav_a'], () => mono.stepIndex === 0);
    g.rule(['grav_b', westLand], () => mono.stepIndex === 0);
    g.rule([eastDock, 'grav_b'], () => mono.stepIndex === 1);
    g.rule(['grav_a', westLand], () => mono.stepIndex === 1);

    g.rule([westS2, 'ast_e'], () => astrolabe.stepIndex === 1);
    g.rule(['ast_w', starSeal], () => astrolabe.stepIndex === 1);
    g.rule([westS2, 'ast_w'], () => astrolabe.stepIndex === 3);
    g.rule(['ast_e', starSeal], () => astrolabe.stepIndex === 3);

    g.rule(['ast_w', westApproach1], () => astrolabe.stepIndex === 0);
    g.rule([ret4, 'ast_e'], () => astrolabe.stepIndex === 0 && bridgeUp);
    g.rule(['ast_e', westApproach1], () => astrolabe.stepIndex === 2);
    g.rule([ret4, 'ast_w'], () => astrolabe.stepIndex === 2 && bridgeUp);

    g.rule([starSeal, ret1, ret2, ret3, ret4], () => bridgeUp);

    // X-Axis Star-Bridge connections
    g.rule([westApproach3, 'xg_a'], () => xGimbal.stepIndex === 0);
    g.rule(['xg_b', a1Top], () => xGimbal.stepIndex === 0 && bridgeUp);
    g.rule([westApproach3, 'xg_b'], () => xGimbal.stepIndex === 1);
    g.rule(['xg_a', a1Top], () => xGimbal.stepIndex === 1 && bridgeUp);

    // Act I decor
    b.decor(dome({ radius: 0.48, height: 1.25, bodyPal: ink, gold: 0xffe0a0 }),
      { x: 2, y: 4, z: -4, w: 0.96, h: 1.75, d: 0.96, name: 'skyDome', act: 1 });
    b.decor(minaret({ height: 1.7, radius: 0.24, pal: violet, gold: 0xffd98a }),
      { x: -5, y: 5, z: -4, w: 0.65, h: 2.3, d: 0.65, name: 'skySpire', act: 1 });
    [[8, 5, -2], [5, 3, 0]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l9Opt1_${i}`, soft: true, act: 1 });
    });
    [[-2, 3, -3], [-5, 5, -1]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l9Opt1R_${i}`, parent: risers, soft: true, act: 1 });
    });
    b.decor(pillar({ height: 1.5, radius: 0.22, pal: bone }),
      { x: 5, y: 3, z: -1, w: 0.55, h: 1.5, d: 0.55, name: 'eastPillar', act: 1 });
    b.decor(pillar({ height: 1.5, radius: 0.22, pal: bone }),
      { x: 6, y: 3, z: 0, w: 0.55, h: 1.5, d: 0.55, name: 'eastPillar2', act: 1 });
    b.decor(cypress({ height: 1.55, color: 0x6f5f9e }),
      { x: 7, y: 3, z: 0, w: 0.6, h: 1.55, d: 0.6, name: 'tree1', act: 1 });
    b.decor(cypress({ height: 1.3, color: 0x7f6fae }),
      { x: 6, y: 3, z: -1, w: 0.55, h: 1.3, d: 0.55, name: 'tree2', act: 1 });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }),
      { x: -3, y: 2, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'lamp3', act: 1 });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }),
      { x: -1, y: 2, z: 5, w: 0.4, h: 0.95, d: 0.4, name: 'lampSouth', act: 1 });
    b.decor(dome({ radius: 0.46, height: 1.1, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 8, y: 3, z: 0, w: 0.92, h: 1.6, d: 0.92, name: 'eastDome', act: 1 });
    b.decor(dome({ radius: 0.46, height: 1.05, bodyPal: ink, gold: 0xffe0a0 }),
      { x: -3, y: 2, z: 0, w: 0.92, h: 1.55, d: 0.92, name: 'westDome', act: 1 });

    const plateProp = pressurePlate({ color: 0xffd54f, pal: gold });
    b.decor(plateProp, { x: 0, y: 2, z: 5, w: 0.88, h: 0.2, d: 0.88, name: 'plateProp', soft: true, act: 1 });

    const water1 = water({ size: 40, deep: 0x3b2f70, shallow: 0xa294d8, opacity: 0.92 });
    water1.position.y = -3.4;
    water1.userData.noFrame = true;
    act1.group.add(water1);
    const compass1 = compassRing({ radius: 7.6, color: 0xffd54f, accent: 0xc0a6ff });
    compass1.position.set(0, -3.36, 0);
    compass1.userData.noFrame = true;
    act1.group.add(compass1);

    b.decor(armillaryRing({ radius: 1.75, color: 0xffd54f, accent: 0xc0a6ff }),
      { x: 0, y: 6.2, z: -7, w: 3.6, h: 3.6, d: 3.6, name: 'a1Armillary', soft: true, noFrame: true, act: 1 });
    b.decor(floatingObelisk({ height: 1.5, pal: ink, gemColor: 0xffd54f }),
      { x: 5.2, y: 4.5, z: -4.5, w: 0.8, h: 1.8, d: 0.8, name: 'a1Obelisk', soft: true, noFrame: true, act: 1 });

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: 0.2 } });
    const orrery = b.terrain({ name: 'orrery', palette: 'violet', baseY: -9, act: 2 });

    // Entry & Central Prism Isle (y = 1)
    const a2Entry = orrery.cell(4, 1, 2, { id: 'a2_entry' });
    orrery.cell(5, 1, 2, { walkable: false });
    orrery.cell(2, 0, 2, { walkable: false }); // orr_a pier

    const a2Mid = orrery.cell(0, 1, 2, { id: 'a2_mid' });
    const a2Mid2 = orrery.cell(0, 1, 1, { id: 'a2_mid2' });
    const a2Prism = orrery.cell(-1, 1, 1, { id: 'a2_prism' });
    const a2PortalA = orrery.cell(0, 1, 0, { id: 'a2_portal_a' });
    orrery.cell(-1, 1, 0, { walkable: false }); // prismRelay pedestal

    // Clutch Balcony Portal (y = 2) -> mode 0 -> View 1 (90°) Floating Clutch Isle (y = 4)
    const a2PortalB1 = orrery.cell(-4, 2, 2, { id: 'a2_portal_b1', palette: 'bone' });
    orrery.cell(-5, 2, 2, { walkable: false });
    const clutchIsle = b.terrain({ name: 'clutchIsle', support: 'x', palette: 'bone', grounded: false, act: 2 });
    const a2ClutchOpt = clutchIsle.cell(-6, 4, 5, { id: 'a2_clutch_opt', palette: 'gold' });
    const a2Clutch = clutchIsle.cell(-7, 4, 5, { id: 'a2_clutch', palette: 'gold' });

    // Upper Orrery Balcony (y = 2) -> mode 1
    const a2PortalB2 = orrery.cell(0, 2, -2, { id: 'a2_portal_b2', palette: 'bone' });
    orrery.cell(-2, 1, -2, { walkable: false }); // orr_b pier
    const a2WestLand = orrery.cell(-4, 2, -2, { id: 'a2_west_land', palette: 'bone' });
    const a2WestN = orrery.cell(-4, 2, -3, { id: 'a2_west_n', palette: 'bone' });

    // Astral Crown Summit (y = 3) -> Floating Star Dais (y = 5) at View 3 (270°)
    const a2Top = orrery.cell(-1, 3, -4, { id: 'a2_top', palette: 'bone' });
    const starDais = b.terrain({ name: 'starDais', support: 'z', palette: 'bone', grounded: false, act: 2 });
    const starOpt = 'star_opt';
    const sun = crossing(b, 2, starOpt, [1,5,-7], ink, { shadow: true, initial: 2 });
    const goalCell = starDais.cell(1, 5, -8, { id: 'goal', palette: 'gold' });
    starDais.cell(0, 5, -8, { walkable: false });
    starDais.cell(1, 5, -9, { walkable: false });

    // Concentric Coupled Rotators (orr_a at (2,1,2), orr_b at (-2,2,-2))
    const orrA = new Rotator({
      builder: b, id: 'orr_a', position: new THREE.Vector3(2, 1, 2),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x43327a, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    orrA.addTile(-1, 0, 0, 'oa_w', gold);
    orrA.addTile(0, 0, 0, 'oa_c', gold);
    const sunEnd = orrA.addTile(1, 0, 0, 'oa_e', gold);
    const ringOA = gearRing({ radius: 0.62, teeth: 8, color: 0xffd54f });
    ringOA.position.y = -0.46;
    orrA.group.add(ringOA);
    orrA.updateNodes();

    const orrB = new Rotator({
      builder: b, id: 'orr_b', position: new THREE.Vector3(-2, 2, -2),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0.55, -0.45, 0.55),
      dialColor: 0x43327a, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    orrB.addTile(-1, 0, 0, 'ob_w', bone);
    orrB.addTile(0, 0, 0, 'ob_c', bone);
    const moonEnd = orrB.addTile(1, 0, 0, 'ob_e', bone);
    const ringOB = gearRing({ radius: 0.62, teeth: 8, color: 0xc0a6ff });
    ringOB.position.y = -0.46;
    orrB.group.add(ringOB);
    orrB.updateNodes();

    // The decoupled north-south axes lift opposite ends of the west cloister.
    const amber = 0xffab30, violetLight = 0x9852df;
    for (const [end, color] of [[sunEnd, amber], [moonEnd, violetLight]]) {
      const marker = new THREE.Mesh(new THREE.RingGeometry(.13,.23,4).rotateX(-Math.PI/2),
        new THREE.MeshBasicMaterial({color}));
      marker.position.y = .022;
      marker.rotation.y = Math.PI/4;
      end.add(marker);
    }
    const south = risingWalk(b, 2, 'south_arcade', 'bone', [[-4,2,1],[-4,2,0]], amber);
    const north = risingWalk(b, 2, 'north_arcade', 'bone', [[-4,2,-1]], violetLight);
    g.chain([a2PortalB1, ...south.ids, ...north.ids, a2WestLand]);
    let orrCoupled = true;
    const syncArcade = () => {
      south.move((1 - Math.sin(orrA.group.rotation.y)) / 2, !orrA.inTransit);
      north.move((1 + Math.sin(orrB.group.rotation.y)) / 2, !orrB.inTransit);
    };
    orrA.onChange = orrB.onChange = syncArcade;
    orrA.supportsTile = id => south.ids.includes(id) || (orrCoupled && north.ids.includes(id));
    orrB.supportsTile = id => north.ids.includes(id) || (orrCoupled && south.ids.includes(id));
    coupleRotators(orrA, orrB, { ratio: -1, isEnabled: () => orrCoupled });

    // Z-Axis Crown Gimbal at (-3, 2.5, -4)
    const crownGimbal = new Rotator({
      builder: b, id: 'crown_gimbal', position: new THREE.Vector3(-3, 2.5, -4),
      axis: 'z', steps: 2, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0, 0, 0.55),
      dialRadius: 0.4, dialColor: 0x43327a, trimColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    const cBeam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.36), ink.material);
    cBeam.position.set(0, 0, -0.68);
    cBeam.rotation.z = Math.atan2(-0.5, 1.0);
    crownGimbal.group.add(cBeam);
    const cgW = crownGimbal.addTile(-1, -0.5, 0, 'cg_w', bone, { thickness: 0.45, w: 0.74, d: 0.84, gimbal: true });
    const cgE = crownGimbal.addTile(1, 0.5, 0, 'cg_e', bone, { thickness: 0.45, w: 0.74, d: 0.84, gimbal: true });
    [cgW, cgE].forEach(tile => {
      const rune = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.32, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: tile === cgW ? 0xffd54f : 0x9892bc, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false })
      );
      rune.position.set(0, 0.019, 0);
      rune.renderOrder = 4;
      tile.add(rune);
    });
    crownGimbal.supportsTile = id => id === starOpt;
    crownGimbal.onChange = () => sun.setFeed((1-Math.cos(crownGimbal.group.rotation.z))/2, !crownGimbal.inTransit);
    crownGimbal.locked = true;
    crownGimbal.updateNodes();

    let a2PortalMode = 0; // 0 = Gold (Clutch), 1 = Violet (Upper Orrery)
    let crownUnlocked = false;

    g.chain(['oa_w', 'oa_c', 'oa_e']);
    g.chain(['ob_w', 'ob_c', 'ob_e']);
    g.chain([a2Mid, a2Mid2, a2PortalA]);
    g.link(a2Mid2, a2Prism);
    g.chain([a2ClutchOpt, a2Clutch]);
    g.chain([a2WestLand, a2WestN]);
    g.chain([starOpt, goalCell]);

    // View 1 (sx = -1, sz = +1): a2_portal_b1 (-4,2,2) + (0,0,+1) + 2*(-1,+1,+1) = (-6,4,5) = a2_clutch_opt
    g.rule([a2PortalB1, a2ClutchOpt], () => ctx.getViewIndex() === 1);
    // View 3 (sx = +1, sz = -1): a2_top (-1,3,-4) + (0,0,-1) + 2*(+1,+1,-1) = (1,5,-7) = star_opt
    g.rule([a2Top, starOpt], () => crownUnlocked && ctx.getViewIndex() === 3);

    g.rule([a2Entry, 'oa_e'], () => orrA.stepIndex === 0);
    g.rule(['oa_w', a2Mid], () => orrA.stepIndex === 0);
    g.rule([a2Entry, 'oa_w'], () => orrA.stepIndex === 2);
    g.rule(['oa_e', a2Mid], () => orrA.stepIndex === 2);

    g.portal(a2PortalA, a2PortalB1, () => a2PortalMode === 0);
    g.portal(a2PortalA, a2PortalB2, () => a2PortalMode === 1);

    g.rule([a2PortalB2, 'ob_e'], () => orrB.stepIndex === 0);
    g.rule(['ob_w', a2WestLand], () => orrB.stepIndex === 0);
    g.rule([a2PortalB2, 'ob_w'], () => orrB.stepIndex === 2);
    g.rule(['ob_e', a2WestLand], () => orrB.stepIndex === 2);

    g.rule([a2WestN, 'cg_w'], () => crownGimbal.stepIndex === 0);
    g.rule(['cg_e', a2Top], () => crownGimbal.stepIndex === 0 && crownUnlocked);
    g.rule([a2WestN, 'cg_e'], () => crownGimbal.stepIndex === 1);
    g.rule(['cg_w', a2Top], () => crownGimbal.stepIndex === 1 && crownUnlocked);

    // Act II decor
    const a2PrismProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0xc0a6ff, pal: ink });
    b.decor(a2PrismProp, { x: -1, y: 1, z: 1, w: 0.88, h: 0.65, d: 0.88, name: 'a2PrismProp', soft: true, act: 2 });

    const a2RelayProp = prismRelay({ colors: [0xffd54f, 0xc0a6ff], pal: ink });
    b.decor(a2RelayProp, { x: -1, y: 1, z: 0, w: 0.72, h: 1.0, d: 0.72, name: 'a2RelayProp', act: 2 });

    const a2ClutchProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0x52e0d4, pal: ink });
    b.decor(a2ClutchProp, { x: -7, y: 4, z: 5, w: 0.88, h: 0.65, d: 0.88, name: 'a2ClutchProp', soft: true, act: 2 });
    [[-4, 2, 2], [-6, 4, 5], [-1, 3, -4]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l9Opt2_${i}`, soft: true, act: 2 });
    });

    const a2DoorA = portalDoor({ color: 0xffd54f, pal: ink, back: 'z-', initialOpen: true });
    b.decor(a2DoorA, { x: 0, y: 1, z: 0, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorA', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0xffd54f, pal: ink, back: 'z-' }),
      { x: 4, y: 1, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2EntryDoor', soft: true, act: 2 });
    const a2DoorB1 = portalDoor({ color: 0xffd54f, pal: ink, back: 'x-', initialOpen: true });
    b.decor(a2DoorB1,
      { x: -4, y: 2, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorB1', soft: true, act: 2 });
    const a2DoorB2 = portalDoor({ color: 0xc0a6ff, pal: ink, back: 'z-', initialOpen: false });
    b.decor(a2DoorB2,
      { x: 0, y: 2, z: -2, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorB2', soft: true, act: 2 });

    b.decor(goalAltar({ gem: 0xc0a6ff, pal: ink, halo: 0xf4eeff }),
      { x: 1, y: 5, z: -8, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 2 });
    b.decor(dome({ radius: 0.46, height: 1.2, bodyPal: ink, gold: 0xffe0a0 }),
      { x: 1, y: 5, z: -9, w: 0.92, h: 1.7, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.3, radius: 0.19, pal: bone }),
      { x: 0, y: 5, z: -8, w: 0.48, h: 1.3, d: 0.48, name: 'a2Pillar', act: 2 });
    b.decor(dome({ radius: 0.44, height: 1.05, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 5, y: 1, z: 2, w: 0.9, h: 1.55, d: 0.9, name: 'a2StartDome', act: 2 });

    const water2 = water({ size: 40, deep: 0x160f36, shallow: 0x564191, opacity: 0.94 });
    water2.position.y = -3.4;
    water2.userData.noFrame = true;
    act2.group.add(water2);
    const compass2 = compassRing({ radius: 7.6, color: 0xffd54f, accent: 0xc0a6ff });
    compass2.position.set(-1, -3.36, -2);
    compass2.userData.noFrame = true;
    act2.group.add(compass2);

    b.decor(armillaryRing({ radius: 1.85, color: 0xffd54f, accent: 0xc0a6ff }),
      { x: 1, y: 6.8, z: -12, w: 3.8, h: 3.8, d: 3.8, name: 'a2Armillary', soft: true, noFrame: true, act: 2 });
    b.decor(floatingObelisk({ height: 1.5, pal: ink, gemColor: 0xc0a6ff }),
      { x: -5.5, y: 4.2, z: -5.5, w: 0.8, h: 1.8, d: 0.8, name: 'a2Obelisk', soft: true, noFrame: true, act: 2 });

    /* ============================================================ RUNTIME */
    let transitioned = false;

    const raiseSanctuary = () => {
      if (bridgeTriggered || raising) return;
      bridgeTriggered = true;
      raising = true;
      sound.playSwitch();
      if (ctx) {
        if (ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(-4, 2.06, 2), 0xffd54f);
        ctx.shiftAtmosphere({ skyTop: '#4b3585', skyBottom: '#9574d1', haze: '#6d50aa', hazeAmount: 0.22 });
        ctx.reframe({ floorY: 1.0, landed: [risers] }, 950);
      }
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      new TWEEN.Tween(risers.position)
        .to({ y: 0 }, 950)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          raising = false;
          bridgeUp = true;
          xGimbal.locked = false;
          sound.playRotateSnap();
          riseTerrain.syncNodes();
          eOptTerrain.syncNodes();
          g.refresh();
        })
        .start();
    };

    const enterInnerOrrery = () => {
      if (transitioned) return;
      transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 1,
          toAct: 2,
          entryNodeId: 'a2_entry',
          title: '内环星盘',
          subtitle: 'Inner Rings',
          skyTop: '#1b133d',
          skyBottom: '#593e99',
          haze: '#38256b',
          hazeAmount: 0.22,
          ambientFreq: 220.0,
          ambientMode: 'celestial',
          frameOpts: act2.frame
        });
      }
    };

    const toggleA2Prism = () => {
      a2PortalMode = a2PortalMode === 0 ? 1 : 0;
      a2PrismProp.userData.setState(a2PortalMode === 1);
      a2RelayProp.userData.setMode(a2PortalMode);
      const col = a2PortalMode === 0 ? 0xffd54f : 0xc0a6ff;
      a2DoorA.userData.setColor(col);
      a2DoorB1.userData.setActive(a2PortalMode === 0);
      a2DoorB2.userData.setActive(a2PortalMode === 1);
      sound.playPrismShift();
      g.refresh();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(-1, 1.08, 1), col);
        ctx.spawnPulse(a2PortalMode === 0 ? new THREE.Vector3(-4, 2.08, 2) : new THREE.Vector3(0, 2.08, -2), col);
      }
    };

    const toggleA2Clutch = () => {
      orrCoupled = !orrCoupled;
      syncArcade();
      a2ClutchProp.userData.setState(!orrCoupled);
      ringOA.userData.setCoupled(orrCoupled);
      ringOB.userData.setCoupled(orrCoupled);
      sound.playToggle(!orrCoupled);
      if (!crownUnlocked) {
        crownUnlocked = true;
        crownGimbal.locked = false;
      }
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(-7, 4.06, 5), orrCoupled ? 0xffd54f : 0x52e0d4);
      }
    };

    return {
      rotatable: true,
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: 1.0 },
      onEnterNode(id, previous) {
        if ((id === 'grav_a' || id === 'grav_b') && (previous === eastDock || previous === westLand)) {
          mono.step();
        }
        if (id === 'plate') {
          raiseSanctuary();
        } else if (id === 'act_portal') {
          enterInnerOrrery();
        } else if (id === 'a2_prism') {
          toggleA2Prism();
        } else if (id === 'a2_clutch') {
          toggleA2Clutch();
        }
      }
    };
  }
};
