// Level 8 · 魔盒水榭 — The Sacred Box Waterway
// Two-act Monument Valley Sacred Box chapter:
//   Act I (外盒水关): Raise three sequential sluices via the Box Roof Portal
//     and courtyard plate to reach the raft at the Pavilion.
//   Act II (魔盒内庭): The Box unfolds into an inner Tidal Court!
//     1. Ride the buoyant barge at High Tide (y = 1) across to the West Portal,
//        emerging beside the Tide Crystal.
//     2. Drain the Tide (y = 0) to expose the submerged Sluice Causeway and
//        restore the mural arch to lower the tower, then reach the North Lock Seal.
//     3. Re-flood the Tide to raise the Buoyant Gate, return through the Portal,
//        cross the aqueduct, then moor the barge at the middle lock to power the lift.

import { tideRuin } from './tideRuin.js';
import { brokenBelfry } from '../core/ruins.js';
import {
  dome, minaret, pillar, lantern, cypress, banner,
  pressurePlate, holdPlate, portalDoor, goalAltar, water, contactShadow, lotusBeacon,
  windmillSail, waterfallRibbon, sliderHandle, waterChannelTrack, slidingArchTower
} from '../core/props.js';
import { Elevator, Rotator, Ferry } from '../mechanisms.js';
import { pull } from './crossings.js';
import { passageDeck } from './crossings.js';
import { sound } from '../audio.js';

export const level8 = {
  id: 8,
  title: '第八章 · 潮汐匣',
  subtitle: 'The Box',
  description: '潮水在墙上留下了两道刻痕。',
  theme: {
    masonry: 'tide', shadow: 0x315d59, breeze: 0.94,
    skyTop: '#e9f8f0', skyBottom: '#9bd2c3', accent: '#2f8f7a',
    haze: '#c9e9dd', hazeAmount: 0.18
  },
  ambientFreq: 174.61,
  ambientMode: 'dorian',

  build(b, ctx) {
    b.pal('stone', 0xa9c9b4, { top: 0xe9f6e7, lit: 0xa9c9b4, shade: 0x7ba189, core: 0x557a68 });
    b.pal('moss', 0x6f9f88, { top: 0xabd0ba, lit: 0x6f9f88, shade: 0x527a68, core: 0x395c4c });
    b.pal('warm', 0xd9c096, { top: 0xf7ebcf, lit: 0xd9c096, shade: 0xb09a72, core: 0x857050 });
    b.pal('teak', 0xb07d5a, { top: 0xe0b48c, lit: 0xb07d5a, shade: 0x8a5f41, core: 0x66432c });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('brass', 0xc08a4e, { top: 0xe8bb85, lit: 0xc08a4e, shade: 0x94683a, core: 0x6b4a28 });
    b.pal('deep', 0x4d7d70, { top: 0x7fa79b, lit: 0x4d7d70, shade: 0x3a6257, core: 0x27443c });

    const stone = b.get('stone'), warm = b.get('warm'), teak = b.get('teak');
    const gold = b.get('gold'), moss = b.get('moss'), deep = b.get('deep');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const rock = b.terrain({ name: 'rock', palette: 'stone', baseY: -9, act: 1 });

    // --- 1. Lower Jetty (top y = 0)
    const start = rock.cell(5, 0, 3, { id: 'start' });
    const t1 = rock.cell(4, 0, 3, { id: 't1' });
    const t3 = rock.cell(5, 0, 2, { id: 't3' });
    const t4 = rock.cell(4, 0, 2, { id: 't4' });
    rock.cell(6, 0, 2, { walkable: false });
    rock.cell(5, 0, 1, { walkable: false });

    const up1 = rock.stairs(3, 1, 3, 'x+', 1)[0];

    const deck = b.terrain({ name: 'deck', support: 'x', palette: 'warm', baseY: -9, grounded: false, act: 1 });
    const dk1 = deck.cell(2, 1, 3, { id: 'deck_a' });

    // --- 2. Central Landing (top y = 1)
    const l1 = rock.cell(0, 1, 3, { id: 'l1' });
    const l3 = rock.cell(0, 1, 2, { id: 'l3' });
    const portalA = rock.cell(0, 1, 1, { id: 'portal_a' });
    rock.cell(0, 1, 0, { walkable: false });

    // --- 3. High Box Roof Gallery (top y = 3, z = -2)
    const highE = rock.cell(2, 3, -2, { id: 'portal_b' });
    const highW = rock.cell(-2, 3, -2, { id: 'high_seal' });
    rock.cell(3, 3, -2, { walkable: false });
    rock.cell(0, 1, -2, { walkable: false }); // submerged axle pier below roof_arm swing

    // --- 4. Middle Terrace (top y = 1)
    const m1 = rock.cell(-2, 1, 3, { id: 'm1' });
    const m3 = rock.cell(-2, 1, 2, { id: 'm3' });
    const m4 = rock.cell(-2, 1, 1, { id: 'm4' });
    const plate = rock.cell(-3, 1, 1, { id: 'plate' });
    rock.cell(-2, 1, 0, { walkable: false });
    rock.cell(-3, 1, 0, { walkable: false });

    const upTop1 = rock.stairs(-3, 2, 3, 'x+', 1)[0];

    // --- 5. Upper Terrace with the Water Pavilion (top y = 2) -> Box Portal
    const actPortal = rock.cell(-6, 2, 1, { id: 'act_portal' });
    const u1 = rock.cell(-6, 2, 2, { id: 'u1' });
    const u2 = rock.cell(-5, 2, 1, { id: 'u2' });
    const u3 = rock.cell(-5, 2, 2, { id: 'u3' });
    const u4 = rock.cell(-5, 2, 3, { id: 'u4' });
    const u6 = rock.cell(-6, 2, 3, { id: 'u6' });
    rock.cell(-6, 2, -1, { walkable: false });
    rock.cell(-5, 2, -1, { walkable: false });
    rock.cell(-6, 2, 0, { walkable: false });
    rock.cell(-5, 2, 0, { walkable: false });

    const lake = water({ size: 34, deep: 0x1a6562, shallow: 0x83d3c6, opacity: 0.95 });
    lake.position.set(0, -1.5, 2);
    lake.renderOrder = -3;
    lake.userData.noFrame = true;
    act1.group.add(lake);

    const fall = water({ size: 1, deep: 0x86dbcf, shallow: 0xe8fcf7, opacity: 1 });
    fall.rotation.x = Math.PI / 2;
    fall.scale.set(1.06, 1, 3.05);
    fall.position.set(-6, 0.09, 3.57);
    fall.renderOrder = -1;
    fall.userData.noFrame = true;
    act1.group.add(fall);

    const roofArm = new Rotator({
      builder: b, id: 'roof_arm', position: new THREE.Vector3(0, 2.72, -2),
      axis: 'z', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0, 0, 0.54),
      dialColor: 0x527a68, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    const roofW = roofArm.addTile(-1, 0.28, 0, 'roof_w', warm, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const roofC = roofArm.addTile(0, 0.28, 0, 'roof_c', warm, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const roofE = roofArm.addTile(1, 0.28, 0, 'roof_e', warm, { hitboxOnly: true, w: 0.84, d: 0.84 });
    roofArm.group.add(new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.56, 0.84), warm.material));
    for (const tx of [-1, 0, 1]) {
      for (const sideY of [0.285, -0.285]) {
        const inlay = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.02, 0.68),
          tx === 0 ? gold.material : stone.material
        );
        inlay.position.set(tx, sideY, 0);
        roofArm.group.add(inlay);
      }
    }
    roofArm.group.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.06, 12).rotateX(Math.PI / 2),
      gold.material
    ));
    const roofCradle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.65, 10), gold.material);
    roofCradle.position.set(0, 1.82, -2);
    act1.group.add(roofCradle);
    const syncRoofArm = () => {
      const signY = Math.cos(roofArm.group.rotation.z) >= 0 ? 0.28 : -0.28;
      for (const t of [roofW, roofC, roofE]) t.position.y = signY;
      for (const t of roofArm.tiles) t.local.y = signY;
      roofArm.updateNodes();
    };
    roofArm.onChange = syncRoofArm;
    syncRoofArm();

    const sluice = (id, x, z, positions, index, pal, hasHandle) => {
      const e = new Elevator({
        builder: b, id,
        position: new THREE.Vector3(x, positions[index], z),
        axis: 'y', positions, initialIndex: index,
        gripStyle: 'dots', gripAxis: 'y', gripDots: 3,
        handlePalette: 'brass', handle: hasHandle,
        handleOffset: { x: 0, y: -0.22, z: 0.48, fixed: true },
        noRiderMove: true,
        act: 1
      }).attach(act1.group);
      const tile = e.addTile(0, 0, 0, `${id}_a`, pal, { thickness: 0.7 });
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.82, 2.6, 0.82), pal.material);
      shaft.position.set(0, -1.95, 0);
      e.group.add(shaft);

      [-0.38, 0.38].forEach(ox => {
        const post = pillar({ height: 0.22, radius: 0.055, pal: gold, plinth: false });
        post.position.set(ox, 0.02, -0.38);
        tile.add(post);
      });
      return e;
    };

    const gateBridge = sluice('gate_bridge', 1, 3, [0.55, 1.0], 0, warm, true);
    const gateMid = sluice('gate_mid', -1, 3, [0.55, 1.0], 0, stone, true);
    const gateTop = sluice('gate_top', -4, 3, [1.55, 2.0], 0, warm, false);
    gateMid.locked = true;
    gateTop.locked = true;

    g.chain([t3, start, t1, t4]);
    g.link(t3, t4);
    g.link(t1, up1);
    g.link(up1, dk1);
    g.rule([dk1, 'gate_bridge_a', l1], () => gateBridge.index === 1);
    g.chain([l1, l3, portalA]);
    g.portal(portalA, highE);
    g.chain(['roof_w', 'roof_c', 'roof_e']);
    g.rule([highE, 'roof_e'], () => roofArm.stepIndex === 0);
    g.rule(['roof_w', highW], () => roofArm.stepIndex === 0);
    g.rule([highE, 'roof_w'], () => roofArm.stepIndex === 2);
    g.rule(['roof_e', highW], () => roofArm.stepIndex === 2);
    g.rule([l1, 'gate_mid_a', m1], () => gateMid.index === 1);
    g.link(m1, m3); g.link(m3, m4); g.link(m4, plate);
    g.link(m1, upTop1);
    g.rule([upTop1, 'gate_top_a', u4], () => gateTop.index === 1);
    g.link(u4, u3); g.link(u3, u2); g.link(u2, actPortal);
    g.link(u1, actPortal); g.link(u1, u3); g.link(u1, u6); g.link(u6, u4);

    // Act I decor
    b.decor(portalDoor({ color: 0xa8f0dc, pal: teak, back: 'z-' }),
      { x: 0, y: 1, z: 1, w: 0.8, h: 0.95, d: 0.8, name: 'pDoorA', soft: true, act: 1 });
    b.decor(portalDoor({ color: 0xa8f0dc, pal: teak, back: 'z-' }),
      { x: 2, y: 3, z: -2, w: 0.8, h: 0.95, d: 0.8, name: 'pDoorB', soft: true, act: 1 });

    const highSealProp = pressurePlate({ color: 0x2f8f7a, pal: gold });
    b.decor(highSealProp, { x: -2, y: 3, z: -2, w: 0.88, h: 0.2, d: 0.88, name: 'highSealProp', soft: true, act: 1 });

    b.decor(brokenBelfry(moss),
      { x: 6, y: 0, z: 2, w: 0.98, h: 1.32, d: 0.98, name: 'jettyRuin', act: 1 });
    b.decor(lantern({ color: 0xffe6a8, post: 0.45 }),
      { x: 5, y: 0, z: 1, w: 0.4, h: 0.9, d: 0.4, name: 'lamp1', act: 1 });
    b.decor(dome({ radius: 0.46, height: 1.12, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -2, y: 1, z: 0, w: 0.92, h: 1.6, d: 0.92, name: 'midDome', act: 1 });
    b.decor(cypress({ height: 1.15, color: 0x74ab94 }),
      { x: 0, y: 1, z: 0, w: 0.54, h: 1.15, d: 0.54, name: 'cyp5', act: 1 });
    b.decor(lantern({ color: 0xffe6a8, post: 0.5 }),
      { x: -3, y: 1, z: 0, w: 0.4, h: 0.95, d: 0.4, name: 'lamp3', act: 1 });

    b.decor(pillar({ height: 1.25, radius: 0.17, pal: teak }),
      { x: -6, y: 2, z: -1, w: 0.46, h: 1.25, d: 0.46, name: 'pavL', act: 1 });
    b.decor(pillar({ height: 1.25, radius: 0.17, pal: teak }),
      { x: -5, y: 2, z: -1, w: 0.46, h: 1.25, d: 0.46, name: 'pavR', act: 1 });
    b.decor(dome({ radius: 0.72, height: 1.5, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -5.5, y: 3.25, z: -1, w: 1.44, h: 1.95, d: 1.44, name: 'pavilion', act: 1 });

    b.decor(contactShadow(0.85, 0.12),
      { x: -5.5, y: 2.01, z: 0, w: 1.7, h: 0.02, d: 1.7, name: 'pavShadow', soft: true, act: 1 });
    b.decor(cypress({ height: 1.45, color: 0x5f9c86 }),
      { x: -5, y: 2, z: 0, w: 0.58, h: 1.45, d: 0.58, name: 'cyp3', act: 1 });
    b.decor(lantern({ color: 0xa8f0e2, post: 0.45 }),
      { x: -6, y: 2, z: 0, w: 0.4, h: 0.9, d: 0.4, name: 'lamp4', act: 1 });
    b.decor(minaret({ height: 1.2, radius: 0.2, pal: deep, gold: 0xffd98a }),
      { x: 3, y: 3, z: -2, w: 0.54, h: 1.65, d: 0.54, name: 'backSpire2', act: 1 });

    const plateProp = pressurePlate({ color: 0xffd54f, pal: stone });
    b.decor(plateProp, { x: -3, y: 1, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'plateProp', soft: true, act: 1 });
    b.decor(windmillSail({ radius: 1.05, pal: teak, accent: 0xffd54f, spokes: 4 }),
      { x: -6.0, y: 0.35, z: 3.78, w: 2.0, h: 2.0, d: 0.32, name: 'waterWheel', soft: true, noFrame: true, act: 1 });

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -1.0 } });
    const core = b.terrain({ name: 'core', palette: 'stone', baseY: -9, act: 2 });

    // East entry (y = 1)
    const a2Entry = core.cell(4, 1, 0, { id: 'a2_entry' });
    const a2E0 = core.cell(3, 1, 0, { id: 'a2_e0' });
    core.cell(4, 1, 1, { walkable: false });

    // West gallery (y = 1) + Buoyant Gate (-3, y, -1)
    const a2PortalA = core.cell(-3, 1, 0, { id: 'a2_portal_a' });
    core.cell(-4, 1, 0, { walkable: false });
    core.cell(-3, -1, -3, { walkable: false }); // submerged axle pier below core_arm swing

    // Buoyant Gate at (-3, y, -1): sits at y = 1 during High Tide, sinks to y = 0.2 during Low Tide
    const buoyGroup = new THREE.Group();
    act2.group.add(buoyGroup);
    const buoyTerrain = b.terrain({ name: 'buoy', palette: 'gold', baseY: -9, grounded: false, parent: buoyGroup, act: 2 });
    const buoyGate = buoyTerrain.cell(-3, 1, -1, { id: 'buoy_gate' });

    // South-East Tide Balcony (y = 1) -> Stair down to Low Tide Basin (y = 0)
    const a2PortalB = core.cell(5, 1, 2, { id: 'a2_portal_b' });
    const tideToggle = core.cell(5, 1, 1, { id: 'tide_toggle', palette: 'gold' });
    const a2Stair = core.stairs(5, 1, 0, 'z-', 1, { palette: 'warm' });
    // Keep the mural and its dial clear of the entry portal in projection.
    const channelZ = -5;
    const eastBank = [], westBank = [];
    for (let z = -1; z >= channelZ; z--) {
      eastBank.push(core.cell(5,0,z,{ id: 'low_e' + (-z) }));
    }
    const ruin = tideRuin(b, act2.group, channelZ, { warm, moss, gold, deep });
    for (const x of [4,3,0]) core.cell(x,0,channelZ,{ id: 'dry_' + x, palette: 'warm' });
    for (let z = channelZ + 1; z <= -2; z++) {
      westBank.push(core.cell(0,0,z,{ id: 'return_' + (-z), palette: 'warm' }));
    }
    // Two low docks meet the same barge one storey below the palace quays.
    const dryQuay = [[4,-2],[3,-2],[2,-2],[2,-1]].map(([x,z],i) =>
      core.cell(x,0,z,{id:'dry_quay_'+i, palette:i===3 ? 'gold' : 'warm'}));
    const dryPier = core.cell(0,0,-1,{id:'dry_pier', palette:'gold'});
    core.cell(-1,0,-2,{ id: 'core_seal', palette: 'gold' });
    core.cell(6, 1, 2, { walkable: false });
    core.cell(-1, 0, -3, { walkable: false });

    // Inner Pavilion Dais (y = 2) beyond core_arm (-3, 0.72, -3) & core_lift (-3, y, -5)
    core.cell(-3, -2, -5, { walkable: false }); // lift shaft socket
    const goalCell = core.cell(-3, 2, -6, { id: 'goal' });
    core.cell(-4, 2, -6, { walkable: false });
    core.cell(-3, 2, -7, { walkable: false });

    // Buoyant Water Barge (floats at y = 1 in High Tide, sinks to y = 0 in Low Tide)
    // Station 1 (0, 1, 0) is the mid-channel mooring ring; an external grip lets an empty barge return to moor.
    const bargeStations = [
      new THREE.Vector3(2, 1, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(-2, 1, 0)
    ];
    const floatBarge = new Ferry({
      builder: b, id: 'float_barge',
      position: bargeStations[0],
      stations: bargeStations,
      initialIndex: 0,
      act: 2
    }).attach(act2.group);
    floatBarge.addTile(0, 0, 0, 'fb_tile', gold, { thickness: 0.72 });
    const bargeHandle = sliderHandle({ pal: teak });
    bargeHandle.position.set(0, -0.22, 0.48);
    floatBarge.handle = bargeHandle;
    floatBarge.group.add(bargeHandle);
    b.pickers.push({ object: bargeHandle, kind: 'handle', ref: bargeHandle, mechanism: floatBarge, act: 2 });

    // Inner Vertical-Plane 3-Tile Aqueduct Drawbridge at (-3, 0.72, -3, axis: 'x')
    const coreArm = new Rotator({
      builder: b, id: 'core_arm', position: new THREE.Vector3(-3, 0.72, -3),
      axis: 'x', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.54, 0, 0),
      dialColor: 0x527a68, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    const caW = coreArm.addTile(0, 0.28, 1, 'ca_w', warm, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const caC = coreArm.addTile(0, 0.28, 0, 'ca_c', warm, { hitboxOnly: true, w: 0.84, d: 0.84 });
    const caE = coreArm.addTile(0, 0.28, -1, 'ca_e', warm, { hitboxOnly: true, w: 0.84, d: 0.84 });
    coreArm.group.add(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.56, 2.84), warm.material));
    for (const tz of [-1, 0, 1]) {
      for (const sideY of [0.285, -0.285]) {
        const inlay = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.02, 0.68),
          tz === 0 ? gold.material : stone.material
        );
        inlay.position.set(0, sideY, tz);
        coreArm.group.add(inlay);
      }
    }
    coreArm.group.add(new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.06, 12).rotateZ(Math.PI / 2),
      gold.material
    ));
    const coreCradle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 1.65, 10), gold.material);
    coreCradle.position.set(-3, -0.18, -3);
    act2.group.add(coreCradle);
    const syncCoreArm = () => {
      const signY = Math.cos(coreArm.group.rotation.x) >= 0 ? 0.28 : -0.28;
      for (const t of [caW, caC, caE]) t.position.y = signY;
      for (const t of coreArm.tiles) t.local.y = signY;
      coreArm.updateNodes();
    };
    coreArm.onChange = syncCoreArm;
    coreArm.locked = true;
    syncCoreArm();

    // Inner Pavilion Sliding Arch-Tower at (-3, y, -5)
    const coreLift = new Elevator({
      builder: b, id: 'core_lift', position: new THREE.Vector3(-3, 1, -5),
      axis: 'y', positions: [1, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'gold', handleOffset: { x: 0.48, y: 0.85, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    coreLift.addTile(0, 0, 0, 'core_lift_top', gold, { thickness: 0.34 });
    coreLift.group.add(slidingArchTower({
      lengthZ: 1, shaftDepth: 5.5, roofHeight: 1.8, pal: teak, roofPal: stone, trimPal: gold
    }));
    coreLift.locked = true;

    let tideHigh = true;
    let coreUnlocked = false;
    let bargeAboard = false;
    let bargeLanded = false;
    let bargeMoored = false;

    g.chain([a2Entry, a2E0]);
    g.portal(a2PortalA, a2PortalB);
    g.chain([a2PortalB, tideToggle, a2Stair[0]]);
    g.rule([a2Stair[0], ...eastBank, 'dry_4', 'dry_3'], () => !tideHigh);
    g.rule(['dry_3', 'dry_2', 'dry_1', 'dry_0'], () => !tideHigh && ruin.passable());
    g.rule(['dry_0', ...westBank, 'core_seal'], () => !tideHigh);
    g.chain(['ca_w', 'ca_c', 'ca_e']);

    g.rule(['low_e2', ...dryQuay], () => !tideHigh);
    g.rule([dryQuay.at(-1),'fb_tile'], () => !tideHigh && floatBarge.index === 0);
    g.rule(['fb_tile',dryPier], () => !tideHigh && floatBarge.index === 1);
    g.rule([dryPier,'return_2'], () => !tideHigh);
    g.rule([a2E0, 'fb_tile'], () => tideHigh && floatBarge.index === 0);
    g.rule(['fb_tile', a2PortalA], () => tideHigh && floatBarge.index === 2);
    // At high tide the empty barge drives the gangway at the west dock.
    // Move it back to the mooring only after crossing onto the arm.
    const gangwayReady = () => tideHigh && !floatBarge.inTransit && floatBarge.index === 2;
    g.rule([a2PortalA, buoyGate], gangwayReady);
    g.rule([buoyGate, 'ca_w'], () => gangwayReady() && coreArm.stepIndex === 0);
    g.rule([buoyGate, 'ca_e'], () => gangwayReady() && coreArm.stepIndex === 2);
    g.rule(['ca_e', 'core_lift_top'], () => coreUnlocked && coreArm.stepIndex === 0 && coreLift.index === 0);
    g.rule(['ca_w', 'core_lift_top'], () => coreUnlocked && coreArm.stepIndex === 2 && coreLift.index === 0);
    g.rule(['core_lift_top', goalCell], () => coreUnlocked && bargeMoored && coreLift.index === 1);

    // Act II decor
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'x-' }),
      { x: -3, y: 1, z: 0, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorA', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'x-' }),
      { x: 5, y: 1, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorB', soft: true, act: 2 });

    const tidePad = holdPlate({ color: 0x52e0d4, pal: teak });
    b.decor(tidePad, { x: 5, y: 1, z: 1, w: .88, h: .2, d: .88, name: 'tidePad', soft: true, act: 2 });
    // A short brass linkage connects the foot pedal to the sluice rail.
    const linkage = new THREE.Mesh(new THREE.BoxGeometry(1.53,.095,.13), gold.material);
    linkage.position.set(6.175,.96,.99);
    act2.group.add(linkage);
    const holdSluice = down => {
      tidePad.userData.setPressed(down);
      tidePull.locked = !down;
    };

    const coreSealProp = pressurePlate({ color: 0x2f8f7a, pal: gold });
    b.decor(coreSealProp, { x: -1, y: 0, z: -2, w: 0.88, h: 0.2, d: 0.88, name: 'coreSealProp', soft: true, act: 2 });

    b.decor(goalAltar({ gem: 0xa8f0dc, pal: stone, halo: 0xe8fffb }),
      { x: -3, y: 2, z: -6, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 2 });
    b.decor(dome({ radius: 0.46, height: 1.25, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -3, y: 2, z: -7, w: 0.92, h: 1.75, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.2, radius: 0.19, pal: teak }),
      { x: -4, y: 2, z: -6, w: 0.48, h: 1.2, d: 0.48, name: 'a2Pillar', act: 2 });
    b.decor(dome({ radius: 0.44, height: 1.05, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 4, y: 1, z: 1, w: 0.9, h: 1.55, d: 0.9, name: 'a2StartDome', act: 2 });
    b.decor(cypress({ height: 1.25, color: 0x5f9c86 }),
      { x: -4, y: 1, z: 0, w: 0.54, h: 1.25, d: 0.54, name: 'a2Tree1', act: 2 });

    const bargeTrack = waterChannelTrack({
      points: [new THREE.Vector3(2, 0, 0), new THREE.Vector3(0, 0, 0), new THREE.Vector3(-2, 0, 0)],
      color: 0xffd54f,
      railColor: 0x2c6e68
    });
    b.decor(bargeTrack, { x: 0, y: 0.165, z: 0, w: 0.1, h: 0.1, d: 0.1, name: 'bargeTrack', soft: true, noFrame: true, act: 2 });

    const moorSocket = holdPlate({ pal: gold, color: 0xffd557 });
    b.decor(moorSocket, { x: 0, y: 0.195, z: 0, w: 0.88, h: 0.2, d: 0.88, name: 'moorSocket', soft: true, act: 2 });

    const water2 = water({ size: 36, deep: 0x165452, shallow: 0x76c7ba, opacity: 0.94 });
    water2.position.set(0, 0.15, 0);
    water2.userData.noFrame = true;
    act2.group.add(water2);

    // Dual tide-gauge markers in Act II basin that visually reveal the waterline shift
    b.decor(pillar({ height: 2.2, radius: 0.14, pal: teak }),
      { x: 2, y: -1.4, z: 3, w: 0.4, h: 2.2, d: 0.4, name: 'tideGaugeE', soft: true, noFrame: true, act: 2 });
    b.decor(pillar({ height: 2.2, radius: 0.14, pal: teak }),
      { x: -4, y: -1.4, z: 3, w: 0.4, h: 2.2, d: 0.4, name: 'tideGaugeW', soft: true, noFrame: true, act: 2 });

    [[-7, 5, 0xa8f0dc], [8, 4, 0xffd54f]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xe9f6e7, scale: 0.9 }),
        { x: lx, y: -1.48, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l8Lotus1_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(waterfallRibbon({ height: 3.45, width: 0.54, color: 0x76d6ca, foam: 0xf4fffd }),
      { x: -4.0, y: 2.0, z: -5.42, w: 0.6, h: 3.45, d: 0.2, name: 'a2Fall', soft: true, noFrame: true, act: 2 });

    /* ============================================================ RUNTIME */
    let midUnlocked = false;
    let locked = false;
    let opening = false;
    const carrier = passageDeck(act1.group, 'raft', teak, -6,2,1);
    let transitioned = false;

    const unlockMidGate = () => {
      if (midUnlocked) return;
      midUnlocked = true;
      gateMid.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(highSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
    };

    const releaseGate = () => {
      if (locked || opening) return;
      opening = true;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      gateTop.locked = false;
      gateTop.onChange = () => {
        if (gateTop.inTransit || gateTop.index !== 1) return;
        gateTop.onChange = null;
        gateTop.locked = true;
        locked = true;
        opening = false;
        sound.playRotateSnap();
        g.refresh();
      };
      gateTop.step(1);
    };

    const enterInnerBox = () => {
      if (transitioned) return;
      transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 1,
          toAct: 2,
          entryNodeId: 'a2_entry',
          carrier,
          title: '匣中庭院',
          subtitle: 'The Courtyard',
          skyTop: '#c8ebe3',
          skyBottom: '#66a99e',
          haze: '#9ed2c8',
          hazeAmount: 0.18,
          ambientFreq: 196.0,
          ambientMode: 'suspended',
          frameOpts: act2.frame
        });
      }
    };

    // The operator stands on the dry balcony. Cancel restores the entire
    // waterline and both floating decks, without changing the route.
    // Three broken traces on the high water sit directly over the old road.
    const glints = new THREE.Group();
    act2.group.add(glints);
    const glint = new THREE.MeshBasicMaterial({ color: 0xffdf89, transparent: true, depthWrite: false });
    for (const x of [1,2,3]) {
      const arc = new THREE.Mesh(new THREE.RingGeometry(.286,.32,24,1,.25,Math.PI*1.55)
        .rotateX(-Math.PI/2),glint);
      arc.position.set(x,0,channelZ);
      glints.add(arc);
    }
    glints.position.y = .185;
    const syncGangway = low => {
      const west = THREE.MathUtils.clamp(-floatBarge.group.position.x / 2, 0, 1);
      buoyGroup.position.y = -.85 * (1 - west * (1-low));
      buoyTerrain.syncNodes();
    };
    syncGangway(0);
    const tidePull = pull(b, 2, 'sluice', [6.94,1.64,1.08], {
      repeat: true, travel: 1.22,
      pose: low => {
        water2.position.y = .15 - 1.6*low;
        glints.position.y = water2.position.y + .035;
        glint.opacity = 1-THREE.MathUtils.smoothstep(low,0,.13);
        bargeTrack.position.y = water2.position.y + .015;
        moorSocket.position.y = water2.position.y + .045;
        syncGangway(low);
        floatBarge.group.position.y = 1-low;
        floatBarge.updateNodes();
      },
      arrive: low => {
        tideHigh = !low;
        floatBarge.stations.forEach(s => { s.y = 1-low; });
        ruin.setLowTide(low);
        sound.playTide();
        g.refresh();
      }
    });
    tidePull.supportsTile = id => (id && id !== tideToggle) || floatBarge.inTransit || ruin.busy();
    floatBarge.supportsTile = id => tidePull.inTransit || id === buoyGate || coreLift.inTransit ||
      (id === 'core_lift_top' && coreLift.index === 1);

    const activateCoreSeal = () => {
      if (coreUnlocked) return;
      coreUnlocked = true;
      coreArm.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(coreSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(2, 0.06, -3), 0xffd54f);
      }
      g.refresh();
    };

    floatBarge.onChange = () => {
      syncGangway(tideHigh ? 0 : 1);
      const docked = bargeLanded && !bargeAboard && !floatBarge.inTransit && floatBarge.index === 1;
      if (docked === bargeMoored) return;
      bargeMoored = docked;
      moorSocket.userData.setPressed(docked);
      coreLift.locked = !docked;
      g.refresh();
      if (!docked) return;
      sound.playSwitch();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(0, 1.06, 0), 0xffd54f);
        ctx.spawnPulse(new THREE.Vector3(-3, 1.08, -5), 0xffd54f);
      }
      g.refresh();
    };

    return {
      initialAct: 1,
      update: (_t, _dt, position) => ruin.updateVisibility(position),
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -1.9 },
      onLeaveNode(id) {
        if (id === 'fb_tile') bargeAboard = false;
        if (id === tideToggle) holdSluice(false);
      },
      onEnterNode(id) {
        if (id === 'high_seal') unlockMidGate();
        else if (id === 'plate') releaseGate();
        else if (id === 'act_portal') enterInnerBox();
        else if (id === 'fb_tile') bargeAboard = true;
        else if (id === 'a2_portal_a') bargeLanded = true;
        else if (id === tideToggle) holdSluice(true);
        else if (id === 'core_seal') activateCoreSeal();
      }
    };
  }
};
