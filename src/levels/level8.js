// Level 8 · 魔盒水榭 — The Sacred Box Waterway
// Two-act Monument Valley Sacred Box chapter:
//   Act I (外盒水关): Raise three sequential sluices via the Box Roof Portal
//     and courtyard plate to reach the raft at the Pavilion.
//   Act II (魔盒内庭): The Box unfolds into an inner Tidal Court!
//     1. Ride the buoyant barge at High Tide (y = 1) across to the West Portal,
//        emerging beside the Tide Crystal.
//     2. Drain the Tide (y = 0) to expose the submerged Sluice Causeway and
//        restore the mural arch to lower the tower, then reach the North Lock Seal.
//     3. Catch the twin floats on the rising tide, then tow them into
//        the western gate. Once on the aqueduct, release the floats
//        to bring the counterweighted lift level with the far end.

import { lockFloat, tideRuin } from './tideRuin.js';
import { brokenBelfry } from '../core/ruins.js';
import {
  dome, arch, minaret, pillar, lantern, cypress, banner,
  pressurePlate, holdPlate, portalDoor, goalAltar, water, contactShadow, lotusBeacon,
  windmillSail, waterfallRibbon, sliderHandle, tidalRuinLift
} from '../core/props.js';
import { Elevator, Rotator, Ferry, coupleElevators } from '../mechanisms.js';
import { retractingPier, bridgeFork, pull, passageDeck } from './crossings.js';
import { sound } from '../audio.js';

export const level8 = {
  id: 8,
  title: '第八章 · 潮汐匣',
  subtitle: 'The Box',
  description: '潮水在墙上留下了两道刻痕。',
  theme: {
    grip: 'petal',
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
    rock.cell(4, -1, 2, { walkable: false });
    rock.cell(6, 0, 2, { walkable: false });
    rock.cell(5, 0, 1, { walkable: false });

    const up1 = rock.stairs(3, 1, 3, 'x+', 1)[0];

    const deck = b.terrain({ name: 'deck', support: 'x', palette: 'warm', baseY: -9, grounded: false, act: 1 });
    const dk1 = deck.cell(2, 1, 3, { id: 'deck_a' });

    // --- 2. Central Landing (top y = 1)
    const l1 = rock.cell(0, 1, 3, { id: 'l1' });
    const returnPier = retractingPier(b,1,'l3',0,1,2,'stone');
    const l3 = returnPier.id;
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
    const pier = rock.cell(-6,2,1,{id:'pier'});
    const quay = rock.cell(-7,2,1,{id:'quay'});
    const landing = rock.cell(-8,2,1,{id:'landing'});
    const lock = b.terrain({ name: 'launch', palette: 'deep', baseY: -9, act: 1 });
    const actPortal = lock.cell(-8, 1.68, 2, { id: 'act_portal', nodeY: 2 });
    const u2 = rock.cell(-5, 2, 1, { id: 'u2' });
    const u3 = rock.cell(-5, 2, 2, { id: 'u3' });
    const u4 = rock.cell(-5, 2, 3, { id: 'u4' });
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
    fall.position.set(-5, 0.09, 3.57);
    fall.renderOrder = -1;
    fall.userData.noFrame = true;
    act1.group.add(fall);

    const block = (parent, pal, w,h,d, x,y,z) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), pal.material);
      mesh.position.set(x,y,z);
      parent.add(mesh);
      return mesh;
    };
    const roofArm = new Rotator({
      builder: b, id: 'roof_arm', position: new THREE.Vector3(0, 2.72, -2),
      axis: 'z', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0, 0, 0.72),
      dialColor: 0x527a68, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 1
    }).attach(act1.group);
    roofArm.addTile(-1, 0.28, 0, 'roof_w', warm, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    roofArm.addTile(0, 0.28, 0, 'roof_c', warm, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    roofArm.addTile(1, 0.28, 0, 'roof_e', warm, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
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
      new THREE.CylinderGeometry(0.14, 0.14, 1.24, 12).rotateX(Math.PI / 2),
      gold.material
    ));
    bridgeFork(act1.group, roofArm, deep, gold);
    roofArm.updateNodes();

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
    // The roof seal engages the central rocker. Each end then moves
    // continuously with its gate, including a cancelled drag.
    let midUnlocked = false;
    gateMid.locked = true;
    const pivot = new THREE.Group();
    pivot.position.set(0,.30,3.54);
    act1.group.add(pivot);
    block(pivot,deep,.42,.53,.17,0,0,0);
    const rocker = block(pivot,teak,2.15,.14,.12,0,0,.14);
    block(rocker,gold,2.06,.038,.025,0,0,.068);
    for (const x of [-1,0,1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.108,.108,.09,8).rotateX(Math.PI/2),gold.material);
      cap.position.set(x,0,.11);
      rocker.add(cap);
    }
    for (const gate of [gateMid,gateBridge]) block(gate.group,gold,.15,.15,.16,0,-.475,.53);
    const syncSluices = () => {
      returnPier.move((gateMid.group.position.y-.55)/.45,!gateMid.inTransit && !gateBridge.inTransit);
      pivot.position.y = (gateBridge.group.position.y + gateMid.group.position.y)/2 - .475;
      rocker.rotation.z = Math.asin((gateBridge.group.position.y - gateMid.group.position.y)/2);
    };
    syncSluices();
    gateBridge.onChange = gateMid.onChange = syncSluices;
    coupleElevators(gateBridge,gateMid,{inverse:true,isEnabled:()=>midUnlocked});
    for (const drive of [gateBridge,gateMid]) {
      const supports=drive.supportsTile;
      drive.supportsTile=id=>id===l3 || !!supports?.(id);
    }
    gateTop.locked = true;

    g.chain([t3, start, t1]);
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
    g.link(u4, u3); g.link(u3, u2); g.chain([u2, pier, quay, landing, actPortal]);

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
    b.decor(dome({ roof: 'shell', radius: 0.46, height: 1.12, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -2, y: 1, z: 0, w: 0.92, h: 1.6, d: 0.92, name: 'midDome', act: 1 });
    b.decor(cypress({ height: 1.15, color: 0x74ab94 }),
      { x: 0, y: 1, z: 0, w: 0.54, h: 1.15, d: 0.54, name: 'cyp5', act: 1 });
    b.decor(lantern({ color: 0xffe6a8, post: 0.5 }),
      { x: -3, y: 1, z: 0, w: 0.4, h: 0.95, d: 0.4, name: 'lamp3', act: 1 });

    b.decor(pillar({ height: 1.25, radius: 0.17, pal: teak }),
      { x: -6, y: 2, z: -1, w: 0.46, h: 1.25, d: 0.46, name: 'pavL', act: 1 });
    b.decor(pillar({ height: 1.25, radius: 0.17, pal: teak }),
      { x: -5, y: 2, z: -1, w: 0.46, h: 1.25, d: 0.46, name: 'pavR', act: 1 });
    b.decor(dome({ roof: 'shell', radius: 0.72, height: 1.5, bodyPal: moss, gold: 0xffe0a0 }),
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
    b.decor(windmillSail({ radius: .86, pal: teak, accent: 0xffd54f, spokes: 4 }),
      { x: -5.0, y: 0.35, z: 3.78, w: 2.0, h: 2.0, d: 0.32, name: 'waterWheel', soft: true, noFrame: true, act: 1 });

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -1.0 } });
    const core = b.terrain({ name: 'core', palette: 'stone', baseY: -9, act: 2 });

    // East entry (y = 1)
    // The pontoon and launch cradle descend together, clearing the view
    // of the tow deck and dock shoes when the basin drains.
    const pontoon = new THREE.Group();
    act2.group.add(pontoon);
    const harbour = b.terrain({ name: 'harbour', palette: 'deep', baseY: -9, parent: pontoon, act: 2 });
    const a2Entry = harbour.cell(4, .68, 0, { id: 'a2_entry', nodeY: 1 });
    const mooring = b.terrain({ name:'mooring', palette:'stone', baseY:-9, parent:pontoon, act:2 });
    const a2E0 = mooring.cell(3, 1, 0, { id: 'a2_e0' });

    // West gallery (y = 1) + Buoyant Gate (-3, y, -1)
    const a2PortalA = core.cell(-3, 1, 0, { id: 'a2_portal_a' });
    core.cell(-4, 1, 0, { walkable: false });
    core.cell(-3, -1, -3, { walkable: false }); // submerged axle pier below core_arm swing

    // Keep the lowered deck below the high-water plane (y = .15).
    const buoyGroup = new THREE.Group();
    act2.group.add(buoyGroup);
    const buoyTerrain = b.terrain({ name: 'buoy', palette: 'gold', baseY: -9, grounded: false, parent: buoyGroup, act: 2 });
    const buoyGate = buoyTerrain.cell(-3, 1, -1, { id: 'buoy_gate' });
    const floats = lockFloat(act2.group,{ warm,gold,deep },block);
    // A recessed shoe meets the two bands on the float sled. The wall
    // ends at x=-2.5 and the sled's leading edge reaches x=-2.44.
    const shoe = new THREE.Group();
    shoe.name = 'gateShoe';
    shoe.userData.act = 2;
    shoe.userData.fixedMasonry = true;
    buoyGroup.add(shoe);
    block(shoe,deep,.044,.57,.68,-2.501,.632,-1.08);
    for (const y of [.54,.7]) block(shoe,gold,.032,.073,.72,-2.47,y,-1.08);

    // South-East Tide Balcony (y = 1) -> Stair down to Low Tide Basin (y = 0)
    const a2PortalB = core.cell(7, 1, 2, { id: 'a2_portal_b' });
    const tideToggle = core.cell(7, 1, 1, { id: 'tide_toggle', palette: 'gold' });
    const a2Stair = core.stairs(7, 1, 0, 'z-', 1, { palette: 'warm' });
    // Keep the mural and its dial clear of the entry portal in projection.
    const channelZ = -5;
    const eastBank = [], westBank = [];
    for (let z = -1; z >= channelZ; z--) {
      eastBank.push(core.cell(7,0,z,{ id: 'low_e' + (-z) }));
    }
    for (const x of [6,5]) eastBank.push(core.cell(x,0,channelZ,{ id: 'quay_' + x }));
    // The arcade runs outside the east bank. At high water its crowns
    // trace the submerged causeway, at low water its piers expose the draft.
    const breakwater = new THREE.Group();
    act2.group.add(breakwater);
    function tidalBay(x,z,span,turn,height) {
      const bay = arch({span,spring:1.12,thick:.32,depth:.46,pal:moss});
      bay.scale.y = (1.55+height)/(1.12+span/2+.16);
      bay.position.set(x,-1.55,z);
      bay.rotation.y = turn;
      breakwater.add(bay);
    }
    tidalBay(4.96,-5.95,1.84,0,1.62);
    tidalBay(6.8,-5.95,1.84,0,1.62);
    for (const z of [-4.95,-2.95,-.95]) tidalBay(7.72,z,2,Math.PI/2,.86);
    for (const [x,z] of [[4.04,-5.95],[5.88,-5.95],[7.72,-5.95],[7.72,-3.95],[7.72,-1.95],[7.72,.05]]) {
      const atCorner = x===7.72 && z===-5.95;
      const h = atCorner ? 1.04 : z===-5.95 ? .67 : .42;
      const radius = atCorner ? .63 : .31;
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius+.1,h+1.54,8),deep.material);
      pier.position.set(x,(h-1.54)/2,z);
      breakwater.add(pier);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius+.055,radius+.025,.12,8),warm.material);
      cap.position.set(x,h+.06,z);
      breakwater.add(cap);
      if (atCorner) {
        const fragment = brokenBelfry(stone);
        fragment.position.set(x,h+.12,z);
        fragment.rotation.y = 0;
        breakwater.add(fragment);
      }
    }

    const ruin = tideRuin(b, act2.group, channelZ, { warm, moss, gold, deep });
    // The east shoe also jacks the missing quay span. Once the west
    // seal is down its pawl holds the deck for the return walk.
    const jack = new THREE.Group();
    jack.position.y=-.86;
    act2.group.add(jack);
    const jackDeck=b.terrain({name:'quayJack',parent:jack,grounded:false,act:2,palette:'warm',support:'x'});
    jackDeck.cell(4,0,channelZ,{id:'dry_4'});
    block(jack,gold,1.78,.105,.11,3.57,-.37,channelZ+.54);
    block(jack,deep,.24,.64,.22,4,-.48,channelZ+.48);
    for (const x of [3,0]) core.cell(x,0,channelZ,{ id: 'dry_' + x, palette: 'warm' });
    for (let z = channelZ + 1; z <= -2; z++) {
      westBank.push(core.cell(0,0,z,{ id: 'return_' + (-z), palette: 'warm' }));
    }
    core.cell(-1,0,-2,{ id: 'core_seal', palette: 'gold' });
    core.cell(-1, 0, -3, { walkable: false });

    // Inner Pavilion Dais (y = 2) beyond core_arm (-3, 0.72, -3) & core_lift (-3, y, -5)
    core.cell(-3, -2, -5, { walkable: false }); // lift shaft socket
    const goalCell = core.cell(-3, 2, -6, { id: 'goal' });
    core.cell(-4, 2, -6, { walkable: false });
    core.cell(-3, 2, -7, { walkable: false });

    // Buoyant Water Barge (settles onto a drive shoe as the tide drains)
    // The middle stop drives the exposed sluice at low tide.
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
    const barge = floatBarge.addTile(0, 0, 0, 'fb_tile', teak, {
      thickness: .17, w: .84, d: .94, inlay: false
    });
    for (let i=-2; i<=2; i++) block(barge, warm,.144,.025,.78, i*.16,.004,0);
    for (const side of [-1,1]) {
      block(barge, deep,.8,.55,.24, 0,-.44,side*.31);
      block(barge, gold,.84,.08,.26, 0,-.31,side*.31);
      block(barge, teak,.84,.06,.065, 0,.025,side*.43);
    }
    block(barge, deep,.68,.24,.78, 0,-.80,0);
    block(barge, b.get('brass'),.43,.48,.42, 0,-.47,0);
    // A stern cam rides over the plungers, clear of the deck and tow handle.
    block(barge, b.get('brass'),.62,.13,.4, 0,-.39,-.56);
    const bargeHandle = sliderHandle({ pal: teak });
    bargeHandle.position.set(0, -0.22, 0.48);
    floatBarge.handle = bargeHandle;
    floatBarge.group.add(bargeHandle);
    b.pickers.push({ object: bargeHandle, kind: 'handle', ref: bargeHandle, mechanism: floatBarge, act: 2 });

    // Inner Vertical-Plane 3-Tile Aqueduct Drawbridge at (-3, 0.72, -3, axis: 'x')
    const coreArm = new Rotator({
      builder: b, id: 'core_arm', position: new THREE.Vector3(-3, 0.72, -3),
      axis: 'x', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(0.72, 0, 0),
      dialColor: 0x527a68, trimColor: 0xffd54f,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    coreArm.addTile(0, 0.28, 1, 'ca_w', warm, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    coreArm.addTile(0, 0.28, 0, 'ca_c', warm, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
    coreArm.addTile(0, 0.28, -1, 'ca_e', warm, { hitboxOnly: true, flipDeck: true, w: .84, d: .84 });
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
      new THREE.CylinderGeometry(0.14, 0.14, 1.24, 12).rotateZ(Math.PI / 2),
      gold.material
    ));
    bridgeFork(act2.group, coreArm, deep, gold);
    coreArm.updateNodes();
    coreArm.locked = true;

    // Inner Pavilion Tidal Ruin Pier at (-3, y, -5)
    const coreLift = new Elevator({
      builder: b, id: 'core_lift', position: new THREE.Vector3(-3, 1, -5),
      axis: 'y', positions: [1, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 3,
      handlePalette: 'gold', handleOffset: { x: 0.49, y: -0.40, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    coreLift.addTile(0, 0, 0, 'core_lift_top', gold, { thickness: 0.34 });
    coreLift.group.add(tidalRuinLift({
      shaftDepth: 5.5, pal: teak, stonePal: stone, trimPal: gold
    }));
    // The same twin cylinders flank the opposite end of the aqueduct.
    // Their collars stay above the water even at the bottom of the stroke.
    block(coreLift.group,gold,.5,.12,.76,.685,-.12,-.34);
    for (const z of [-.53,-.15]) {
      const ram = new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,.67,12),warm.material);
      ram.position.set(.81,.08,z);
      coreLift.group.add(ram);
      for (const y of [.184,.278]) {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(.154,.154,.052,12),gold.material);
        collar.position.y = y;
        ram.add(collar);
      }
    }
    coreLift.locked = true;

    let tideHigh = true;
    let coreUnlocked = false;
    let carrying = false;
    g.rule([a2Entry, a2E0], () => tideHigh);
    g.portal(a2PortalA, a2PortalB);
    g.chain([a2PortalB, tideToggle, a2Stair[0]]);
    g.rule([a2Stair[0], ...eastBank], () => !tideHigh);
    g.rule(['quay_5','dry_4','dry_3'], () => !tideHigh && Math.abs(jack.position.y)<1e-6 &&
      (coreUnlocked || (!floatBarge.inTransit && floatBarge.index===0)));
    g.rule(['dry_3', 'dry_2', 'dry_1', 'dry_0'], () => !tideHigh && ruin.passable());
    g.rule(['dry_0', ...westBank, 'core_seal'], () => !tideHigh);
    g.chain(['ca_w', 'ca_c', 'ca_e']);

    g.rule([a2E0, 'fb_tile'], () => tideHigh && floatBarge.index === 0);
    g.rule(['fb_tile', a2PortalA], () => tideHigh && floatBarge.index === 2);
    const gangwayReady = () => carrying && tideHigh && !floatBarge.inTransit && floatBarge.index === 2;
    g.rule([a2PortalA, buoyGate], gangwayReady);
    g.rule([buoyGate, 'ca_w'], () => gangwayReady() && coreArm.stepIndex === 0);
    g.rule([buoyGate, 'ca_e'], () => gangwayReady() && coreArm.stepIndex === 2);
    const levelWithLift = () => coreUnlocked && !coreLift.inTransit && coreLift.index === 0 &&
      Math.abs(coreLift.group.position.y-1)<1e-6;
    g.rule(['ca_e', 'core_lift_top'], () => coreArm.stepIndex === 0 && levelWithLift());
    g.rule(['ca_w', 'core_lift_top'], () => coreArm.stepIndex === 2 && levelWithLift());
    g.rule(['core_lift_top', goalCell], () => coreUnlocked && coreLift.index === 1);

    // Act II decor
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'x-' }),
      { x: -3, y: 1, z: 0, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorA', soft: true, act: 2 });
    b.decor(portalDoor({ color: 0xffd54f, pal: teak, back: 'x-' }),
      { x: 7, y: 1, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2DoorB', soft: true, act: 2 });

    const tidePad = holdPlate({ color: 0x52e0d4, pal: teak });
    b.decor(tidePad, { x: 7, y: 1, z: 1, w: .88, h: .2, d: .88, name: 'tidePad', soft: true, act: 2 });
    // The sliding teal gate itself is draggable, between two fixed stone piers.
    for (const x of [8.03,8.89]) {
      block(act2.group, deep,.18,3.5,.42, x,.02,.92);
      block(act2.group, warm,.24,.11,.48, x,1.8,.92);
    }
    const shutter = new THREE.Group();
    act2.group.add(shutter);
    shutter.position.set(8.46,1.64,1);
    block(shutter, moss,.67,1.62,.18, 0,-.74,0);
    for (const y of [0,-.45,-.9,-1.45]) block(shutter,gold,.67,.06,.21,0,y,0);
    // A short brass linkage connects the foot pedal to the sluice rail.
    const linkage = new THREE.Mesh(new THREE.BoxGeometry(.64,.095,.13), gold.material);
    linkage.position.set(7.72,.96,.99);
    act2.group.add(linkage);
    let atSluice = false;
    const holdSluice = down => {
      atSluice = down;
      tidePad.userData.setPressed(down);
      syncSluiceGrip();
    };

    const coreSealProp = pressurePlate({ color: 0x2f8f7a, pal: gold });
    b.decor(coreSealProp, { x: -1, y: 0, z: -2, w: 0.88, h: 0.2, d: 0.88, name: 'coreSealProp', soft: true, act: 2 });

    b.decor(goalAltar({ gem: 0xa8f0dc, pal: stone, halo: 0xe8fffb }),
      { x: -3, y: 2, z: -6, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 2 });
    b.decor(dome({ roof: 'shell', radius: 0.46, height: 1.25, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -3, y: 2, z: -7, w: 0.92, h: 1.75, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.2, radius: 0.19, pal: teak }),
      { x: -4, y: 2, z: -6, w: 0.48, h: 1.2, d: 0.48, name: 'a2Pillar', act: 2 });
    b.decor(cypress({ height: 1.25, color: 0x5f9c86 }),
      { x: -4, y: 1, z: 0, w: 0.54, h: 1.25, d: 0.54, name: 'a2Tree1', act: 2 });

    const liftPad = holdPlate({ pal: gold, color: 0xffd557 });
    coreLift.group.add(liftPad);
    // The pressure pad withdraws the two brass dogs on the lift face.
    const dogs = [-1,1].map(side =>
      block(coreLift.group, gold, .25,.105,.085, .15*side,-.16,.457));
    const setLiftBrake = aboard => {
      liftPad.userData.setPressed(aboard);
      dogs.forEach((dog,i) => {
        new TWEEN.Tween(dog.position).to({ x:(i ? 1 : -1)*(aboard ? .32 : .15) }, 210)
          .easing(TWEEN.Easing.Cubic.Out).start();
      });
      coreLift.locked = !aboard;
    };

    const water2 = water({ size: 36, deep: 0x165452, shallow: 0x76c7ba, opacity: 0.94 });
    water2.position.set(0, 0.15, 0);
    water2.userData.noFrame = true;
    act2.group.add(water2);

    // Anchor the islands to the moving water plane. The hull keeps a
    // constant draft, so its two short foam crests follow the ferry itself.
    for (const [x,z] of [[-3.5,0],[7,1.5],[3.5,0]]) {
      const shade = contactShadow(1,.14);
      shade.scale.set(x === 7 ? .82 : 1.31,1,x === 7 ? 1.31 : .82);
      shade.position.set(x,.012,z);
      water2.add(shade);
    }
    const foam = new THREE.MeshBasicMaterial({
      color:0xd4fff4, transparent:true, opacity:.66, depthWrite:false
    });
    for (const side of [-1,1]) {
      const crest = new THREE.Mesh(new THREE.CircleGeometry(1,16).rotateX(-Math.PI/2),foam);
      crest.scale.set(.42,1,.055);
      crest.position.set(0,-.83,side*.45);
      barge.add(crest);
    }

    [[-7, 5, 0xa8f0dc], [8, 4, 0xffd54f]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xe9f6e7, scale: 0.9 }),
        { x: lx, y: -1.48, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l8Lotus1_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(waterfallRibbon({ height: 3.45, width: 0.54, color: 0x76d6ca, foam: 0xf4fffd }),
      { x: -4.0, y: 2.0, z: -5.42, w: 0.6, h: 3.45, d: 0.2, name: 'a2Fall', soft: true, noFrame: true, act: 2 });

    /* ============================================================ RUNTIME */
    let locked = false;
    let opening = false;
    const carrier = passageDeck(act1.group, 'raft', teak, -8,2,2);
    carrier.launch = lock.group;
    carrier.harbour = harbour.group;
    carrier.breakwater = breakwater;
    // After arrival the passage deck stays bolted to the landing.
    carrier.berth = pontoon;
    let transitioned = false;

    const unlockMidGate = () => {
      if (midUnlocked) return;
      midUnlocked = true;
      gateMid.locked = false;
      syncSluices();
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

    const overHooks = () => coreUnlocked && floatBarge.index===1 && !floatBarge.inTransit;
    const syncGangway = low => {
      const x = floatBarge.group.position.x;
      // A partial stroke previews the lift without committing a catch.
      // The tow hooks have lateral play. Once the sled meets the shoe,
      // only the raft can take up the last few centimetres of spring travel.
      floats.sync(Math.max(x,bargeStations[2].x),low,carrying || (!tideHigh && overHooks()));
      const west = coreUnlocked ? THREE.MathUtils.smoothstep(-x,.28,2) : 0;
      const stroke = west * (1-low) * (carrying ? 1 : .46);
      buoyGroup.position.y = -1.12 * (1 - stroke);
      buoyTerrain.syncNodes();
      if (coreLift.index===0 && !coreLift.dragging && !coreLift.moving) {
        coreLift.group.position.y = 1 - .78 * stroke;
        coreLift.updateNodes();
      }
    };
    syncGangway(0);
    // Local dock shoes compress under the stern cam. The matching
    // bronze caps on the ruin move with them, without crossing the basin.
    const bright = new THREE.Color(0xffc34c);
    const gearBed = new THREE.Group();
    act2.group.add(gearBed);
    const shoes = [2, 0].map((x, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: 0x537d74 });
      const end = new THREE.Vector3(i ? .86 : 3, -.53, i ? -4.09 : -4.3);
      block(gearBed, deep,.59,.86,.32, x,-1.43,-.68);
      const plunger = new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.38,8),mat);
      plunger.position.set(x,-.94,-.68);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(.115,.115,.64,8),mat);
      pin.position.copy(end);
      pin.position.z += .13;
      gearBed.add(plunger,pin);
      for (const part of [plunger, pin]) {
        for (let n = 0; n <= i; n++) {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.034,8),b.get('brass').material);
          band.position.y = part.geometry.parameters.height/2 - .04 - n*.075;
          part.add(band);
        }
      }
      return () => {
        const distance = Math.abs(floatBarge.group.position.x - x);
        const draft = THREE.MathUtils.clamp((-.29 - floatBarge.group.position.y)/.21,0,1);
        // Depress the plunger before the leading edge of the cam passes over it.
        const overlap = 1 - THREE.MathUtils.smoothstep(distance,.5,.67);
        plunger.position.y = -.94 - .21*draft*overlap;
        const contact = draft * (1-THREE.MathUtils.smoothstep(distance,.03,.5));
        if (!i && !coreUnlocked) {
          jack.position.y = -.86*(1-contact);
          jackDeck.syncNodes();
        }
        pin.position.y = end.y + .08 + .19*contact;
        mat.color.setHex(0x49786f).lerp(bright,contact);
      };
    });
    const syncDrive = () => {
      const low = !tideHigh && !tidePull.inTransit;
      const station = low && !floatBarge.inTransit ? floatBarge.index : -1;
      shoes.forEach(update => update());
      ruin.setDrive(station);
      const west = !tidePull.inTransit && gangwayReady();
      if (coreArm.locked === west) coreArm.locked = !west;
    };

    const tideTravel = 1.5, gateTravel = 1.22;
    const tidePull = pull(b, 2, 'sluice', [8.46,1.64,1.26], {
      repeat: true, travel: gateTravel,
      pose: low => {
        shutter.position.y = 1.64 - gateTravel*low;
        water2.position.y = .15 - tideTravel * low;
        syncGangway(low);
        pontoon.position.y = -2.52*low;
        harbour.syncNodes();
        mooring.syncNodes();
        floatBarge.group.position.y = 1 - tideTravel * low;
        floatBarge.updateNodes();
      },
      arrive: low => {
        if (!low && overHooks() && !carrying) {
          carrying = true;
          sound.playRotateSnap();
        }
        tideHigh = !low;
        floatBarge.stations.forEach(s => { s.y = 1 - tideTravel * low; });
        sound.playTide();
        g.refresh();
      }
    });
    b.picker(shutter, 'handle', shutter, tidePull, 2);
    // Apply detent logic after the lever updates the water level, including cancellation.
    const moveWater = tidePull.onChange;
    tidePull.onChange = () => { moveWater(); syncDrive(); };
    tidePull.supportsTile = id => (id && id !== tideToggle) || floatBarge.inTransit ||
      coreArm.inTransit || ruin.busy();
    for (const partner of [floatBarge,tidePull]) {
      coreLift.coupledPartners.push({partner, isEnabled:()=>coreUnlocked});
    }
    floatBarge.supportsTile = id => tidePull.inTransit || ruin.towing() || coreArm.inTransit ||
      coreLift.moving || coreLift.dragging || id === 'dry_4' || id === buoyGate || id === 'core_lift_top';

    const activateCoreSeal = () => {
      if (coreUnlocked) return;
      coreUnlocked = true;
      floats.raise();
      syncGangway(1);
      // The player can wait on the inner quay before shifting the barge
      // to the middle stop. Raise the missing step before engaging the pawl.
      if (jack.position.y<0) {
        g.block('dry_4');
        new TWEEN.Tween(jack.position).to({y:0},450).easing(TWEEN.Easing.Cubic.InOut)
          .onComplete(()=>{jackDeck.syncNodes();g.unblock('dry_4');}).start();
      }
      new TWEEN.Tween(gearBed.position).to({y:-1.2},520)
        .easing(TWEEN.Easing.Cubic.InOut).start();
      sound.playSwitch();
      new TWEEN.Tween(coreSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(-1, 0.06, -2), 0xffd54f);
      }
      g.refresh();
    };

    function syncSluiceGrip() {
      const ready = atSluice && !floatBarge.inTransit;
      if (tidePull.locked === ready) tidePull.locked = !ready;
    }

    floatBarge.onChange = () => {
      syncDrive();
      syncSluiceGrip();
      syncGangway(tideHigh ? 0 : 1);
      if (!floatBarge.inTransit) g.refresh();
    };

    return {
      initialAct: 1,
      update: (_t, _dt, position) => ruin.updateVisibility(position),
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -1.9 },
      onLeaveNode(id) {
        if (id === 'core_lift_top') {
          setLiftBrake(false);
        }
        if (id === tideToggle) holdSluice(false);
      },
      puzzleState: () => [midUnlocked,tideHigh,coreUnlocked,locked,carrying],
      onEnterNode(id) {
        if (id === 'high_seal') unlockMidGate();
        else if (id === 'plate') releaseGate();
        else if (id === 'act_portal') enterInnerBox();
        else if (id === 'core_lift_top') {
          setLiftBrake(true);
          sound.playSwitch();
        }
        else if (id === tideToggle) holdSluice(true);
        else if (id === 'core_seal') activateCoreSeal();
      }
    };
  }
};
