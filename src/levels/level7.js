// Level 7 · 同行者 — The Companion
// Inspired by Monument Valley's iconic unfolding architectural box:
//   Act I (闭盒与开壁): A sealed, monumental alabaster-and-terracotta temple cube
//     floats in a quiet reflecting pool. Pull the bronze hinge dial to unfold
//     the entire 3-story West Palace Facade 90° flat into a colonnaded terrace,
//     free Totem inside the cube, unlock the East Lift, and THEN FOLD THE WALL
//     BACK UP so its upper parapet becomes the rooftop bridge to the portal!
//   Act II (双翼圣匣): A grand Twin-Wing Reliquary spanning an arched canal
//     where Totem glides beneath rooftop battlements. Coordinate open-courtyard
//     and closed-roof states of the West Wing with the 2D T-canal to unfold the
//     Northern Temple Facade into the Sanctuary Altar.
//   Act III: Each raised wing holds up the opposite landing. Use the totem
//     to fold the way back into a staircase for the other side.

import {
  arch, dome, pillar, lantern, pressurePlate, holdPlate, goalAltar,
  water, contactShadow, waterChannelTrack, monolithCounterweightLift
} from '../core/props.js';
import { Elevator, Ferry, FoldingWing } from '../mechanisms.js';
import { Totem } from '../entities.js';
import { retractingPier, passageDeck, buildPalaceWallWing, drivenStep } from './crossings.js';
import { sound } from '../audio.js';

export const level7 = {
  id: 7,
  title: '第七章 · 同行者',
  subtitle: 'The Companion',
  description: '一人行廊上，一影渡水中。',
  theme: {
    grip: 'fold',
    masonry: 'sandstone', shadow: 0x3b2c44, breeze: 0.92,
    skyTop: '#fceee6', skyBottom: '#e4beb8', accent: '#c96b5c',
    haze: '#f0d5cf', hazeAmount: 0.16
  },
  ambientFreq: 174.61,
  ambientMode: 'lydian',

  build(b, ctx) {
    b.pal('ivory', 0xf6efe6, { top: 0xfffaf4, lit: 0xf6efe6, shade: 0xdfd0c3, core: 0xc2b0a4 });
    b.pal('rose', 0xd99b8c, { top: 0xf2c6ba, lit: 0xd99b8c, shade: 0xb6776a, core: 0x8f564b });
    b.pal('slate', 0x5c5368, { top: 0x887d96, lit: 0x5c5368, shade: 0x433b4e, core: 0x2d2636 });
    b.pal('sand', 0xe6d2b5, { top: 0xfaf0dc, lit: 0xe6d2b5, shade: 0xc7af8e, core: 0xa18868 });
    b.pal('gold', 0xe6b655, { top: 0xffe49c, lit: 0xe6b655, shade: 0xbc8c30, core: 0x91681c });

    const ivory = b.get('ivory'), rose = b.get('rose');
    const slate = b.get('slate'), sand = b.get('sand'), gold = b.get('gold');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12, frame: { floorY: -3.2, padding: 1.12 } });
    const cube = b.terrain({ name: 'cube', palette: 'ivory', baseY: -7, act: 1 });
    const pad = (x, y, z, pal = 'slate') => cube.cell(x, y, z, { walkable: false, palette: pal });

    // ---- 1. Open South Terrace & Canal Vista (y = 0)
    cube.cell(0, 0, 4, { id: 'start', palette: 'sand' });
    pad(-1, 0, 4, 'rose');
    cube.cell(0, 0, 3, { id: 'south_dock', palette: 'sand' });

    // ---- 2. 2D T-Canal inside the Reliquary Floor (y = -3.0)
    for (let z = 0; z <= 2; z++) pad(0, -3.0, z, 'slate');
    pad(1, -3.0, 2, 'slate');
    pad(2, -3.0, 2, 'rose'); // S2 SE Counterweight Socket
    pad(1, -3.0, 0, 'slate'); // box_lift socket

    // ---- 3. Inner Courtyard & Shrine Sanctuary (y = 0)
    cube.cell(-1, 0, 0, { id: 'inner_w', palette: 'sand' });
    const returnPier = retractingPier(b,1,'shrine_seal_landing',-5,0,0,'ivory');
    cube.cell(-6, 0, 0, { id: 'shrine_seal', palette: 'sand' });
    pad(-7, 0, 0, 'ivory');

    // ---- 4. Upper Cube Corner Towers & East Battlements (y = 3)
    cube.cell(1, 3, -1, { id: 'e_roof_s', palette: 'ivory' });
    cube.cell(1, 3, -2, { id: 'ne_tower', palette: 'ivory' });
    pad(2, 3, -2, 'rose');
    cube.cell(-2, 3, -2, { id: 'nw_tower', palette: 'ivory' });
    pad(-3, 3, -2, 'rose');
    cube.cell(-2, 3, 2, { id: 'act_portal', palette: 'sand' });
    // Recessed water-plinth piers stopping cleanly below swung west_wall (y = -1.2)
    for (const wz of [-1, 0, 1]) pad(-2, -1.2, wz, 'slate');

    // ---- 5. Sunken Rose North Battlement Bridge (n_bridge_0..1 at y = 3, echoes SE Crimson Hold Socket)
    const nbGroup = new THREE.Group();
    nbGroup.position.y = -1.15;
    act1.group.add(nbGroup);
    const nbTerrain = b.terrain({ name: 'northBridge', palette: 'rose', grounded: false, support: 'x', parent: nbGroup, act: 1 });
    const nbIds = [
      nbTerrain.cell(0, 3, -2, { id: 'n_bridge_0' }),
      nbTerrain.cell(-1, 3, -2, { id: 'n_bridge_1' })
    ];
    for (const id of nbIds) g.block(id);

    // ---- Totem #1 on 2D T-Track (S0 Heart -> S1 South Arch -> S2 SE Hold Socket)
    const totem = new Totem('totem', { rideable: true });
    const ferry = new Ferry({
      builder: b, id: 'totem_ferry',
      position: new THREE.Vector3(0, 0, 0),
      stations: [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 2),
        new THREE.Vector3(2, 0, 2)
      ],
      edges: [[0, 1], [1, 2]],
      initialIndex: 0,
      act: 1
    }).attach(act1.group);
    ferry.addTile(0, 0, 0, 'totem_top', gold, { thickness: 0.06, w: 0.84, d: 0.84, hitboxOnly: true });
    totem.mount(ferry);
    b.pickers.push({ object: totem.group, kind: 'both', ref: ferry.tiles[0].object, mechanism: ferry, act: 1 });

    // ---- Box Lift at (1, y, 0) -> unlocked by West Shrine Seal
    const boxLift = new Elevator({
      builder: b, id: 'box_lift', position: new THREE.Vector3(1, 0, 0),
      axis: 'y', positions: [0, 3], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'gold', handleOffset: { x: 0.49, y: -0.34, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xe6b655,
      act: 1
    }).attach(act1.group);
    boxLift.addTile(0, 0, 0, 'blift_top', sand, { thickness: 0.34 });
    boxLift.group.add(monolithCounterweightLift({ shaftDepth: 5.5, pal: slate, trimPal: gold }));
    boxLift.locked = true;

    // ---- Giant Dual-State West Palace Wall (`west_wall`, 3 wide x 3 tall)
    // Open (`1`): colonnaded floor terrace fw_1..3 bridges inner_w -> shrine_seal.
    // Closed (`0`): upright sealed palace wall whose top parapet rw_1..3 bridges nw_tower -> act_portal!
    const westWall = new FoldingWing({
      builder: b, id: 'west_wall',
      position: new THREE.Vector3(-1.5, 0, 0),
      axis: 'z', closedAngle: 0, openAngle: Math.PI / 2,
      initialOpen: false,
      handlePos: new THREE.Vector3(.48, .1, 1.55),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x433b4e, trimColor: 0xe6b655,
      act: 1
    }).attach(act1.group);
    buildPalaceWallWing(westWall, {
      height: 3, width: 3, wallPal: rose, trimPal: gold, floorPal: ivory, roofPal: sand,
      floorPrefix: 'fw', roofPrefix: 'rw'
    });
    westWall.updateNodes();

    let northBridgeUp = false;
    let shrineActivated = false;

    g.chain(['start', 'south_dock']);
    g.chain(['fw_1', 'fw_2', 'fw_3']);
    g.chain(['rw_1', 'rw_2', 'rw_3']);
    g.chain(['e_roof_s', 'ne_tower']);
    g.link('n_bridge_0', 'n_bridge_1');

    g.rule(['south_dock', 'totem_top'], () => ferry.index === 1);
    g.rule(['inner_w', 'totem_top'], () => ferry.index === 0);
    g.rule(['totem_top', 'blift_top'], () => ferry.index === 0 && boxLift.index === 0);
    g.rule(['inner_w', 'fw_1'], () => westWall.isOpen && !westWall.inTransit);
    g.link('shrine_seal_landing', 'shrine_seal');
    g.rule(['fw_3', 'shrine_seal_landing'], () => westWall.isOpen && !westWall.inTransit);
    g.rule(['blift_top', 'e_roof_s'], () => boxLift.index === 1);
    g.rule(['ne_tower', 'n_bridge_0'], () => northBridgeUp);
    g.rule(['n_bridge_1', 'nw_tower'], () => northBridgeUp);
    g.rule(['nw_tower', 'rw_1'], () => !westWall.isOpen && !westWall.inTransit);
    g.rule(['rw_3', 'act_portal'], () => !westWall.isOpen && !westWall.inTransit);
    ferry.updateNodes();

    // Act I Palace Architecture & Unmistakable Act Exit Archway
    const a1ExitArch = arch({ span: 0.90, spring: 0.62, thick: 0.12, depth: 0.22, pal: gold });
    b.decor(a1ExitArch, { x: -2, y: 3, z: 2, w: 0.90, h: 1.25, d: 0.24, name: 'a1ExitArch', soft: true, act: 1 });
    const a1ExitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.19, 0.27, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xe6b655, side: THREE.DoubleSide })
    );
    a1ExitRing.position.set(-2, 3.018, 2);
    act1.group.add(a1ExitRing);
    const a1ExitGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe49c })
    );
    a1ExitGem.position.set(-2, 3.72, 2);
    act1.group.add(a1ExitGem);
    b.animators.push(t => {
      a1ExitGem.rotation.y = t * 1.3;
      a1ExitGem.position.y = 3.72 + Math.sin(t * 2.2) * 0.05;
    });

    [rose,ivory].forEach((bodyPal,i)=>{
      const cap = dome({roof:'fold',radius:.44,height:1.18,bodyPal,gold:0xffe0a0});
      b.decor(cap,{x:i?-3:2,y:3,z:-2,w:.88,h:1.65,d:.88,name:i?'swDome':'neDome',act:1});
    });
    b.decor(lantern({ color: 0xffe0a0, post: 0.48 }),
      { x: -1, y: 0, z: 4, w: 0.4, h: 0.9, d: 0.4, name: 'nwLamp', act: 1 });
    b.decor(dome({ roof: 'fold', radius: 0.44, height: 1.15, bodyPal: rose, gold: 0xffe0a0 }),
      { x: -7, y: 0, z: 0, w: 0.88, h: 1.65, d: 0.88, name: 'shrineDome', act: 1 });

    const shrineSealProp = pressurePlate({ color: 0xe6b655, pal: gold });
    b.decor(shrineSealProp, { x: -6, y: 0, z: 0, w: 0.86, h: 0.2, d: 0.86, name: 'shrineSealProp', soft: true, act: 1 });

    const seSocketProp = holdPlate({ color: 0xc96b5c, pal: gold });
    b.decor(seSocketProp, { x: 2, y: -3.0, z: 2, w: 0.86, h: 0.2, d: 0.86, name: 'seSocketProp', soft: true, act: 1 });

    b.decor(waterChannelTrack({
      points: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1)],
      color: 0xe6b655, railColor: 0x433b4e
    }), { x: 0, y: -2.99, z: 1, w: 0.1, h: 0.1, d: 0.1, name: 'a1TrackNS', soft: true, act: 1 });
    b.decor(waterChannelTrack({
      points: [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(1, 0, 0)],
      color: 0xc96b5c, railColor: 0x433b4e
    }), { x: 1, y: -2.985, z: 2, w: 0.1, h: 0.1, d: 0.1, name: 'a1TrackEW', soft: true, act: 1 });

    const sh1 = contactShadow(0.42, 0.14);
    sh1.position.set(0, 0.012, 4);
    sh1.userData.noFrame = true;
    act1.group.add(sh1);

    const water1 = water({ size: 44, deep: 0x222c42, shallow: 0x465675, opacity: 0.96 });
    water1.position.y = -3.4;
    water1.userData.noFrame = true;
    act1.group.add(water1);

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -3.2, padding: 1.12 } });
    const cube2 = b.terrain({ name: 'cube2', palette: 'ivory', baseY: -7, act: 2 });
    const pad2 = (x, y, z, pal = 'slate') => cube2.cell(x, y, z, { walkable: false, palette: pal });

    cube2.cell(5, 0, 2, { id: 'a2_entry', palette: 'sand' });
    pad2(6, 0, 2, 'rose');

    // Raise the rail bed and rider together. The totem never passes
    // through fixed masonry on its way out of the water.
    function railBed(act, group) {
      const bed = new THREE.Group();
      group.add(bed);
      const floor = b.terrain({name:'railBed'+act,palette:'slate',baseY:-7,act,parent:bed});
      return { bed, pad:(x,z,palette='slate')=>floor.cell(x,-3,z,{walkable:false,palette}) };
    }
    const canal2 = railBed(2,act2.group);
    for (let x = 1; x <= 4; x++) canal2.pad(x,2);
    for (let z = 0; z <= 4; z++) {
      if (z === 2) continue;
      canal2.pad(1,z,z === 4 ? 'rose' : (z === 0 ? 'gold' : 'slate'));
    }

    // Hollow Box Courtyard & East Lift
    cube2.cell(0, 0, 0, { id: 'inner_c', palette: 'sand' });
    pad2(2, -3.0, 0, 'slate'); // east_lift socket
    cube2.cell(-4, 0, 0, { id: 'west_shrine_landing', palette: 'ivory' });
    cube2.cell(-5, 0, 0, { id: 'west_shrine', palette: 'sand' });
    pad2(-6, 0, 0, 'ivory');

    // Upper Citadel Battlements (y = 3): Staggered Vaulted Arches bypassing inner_c sightline
    const southArchN = b.terrain({ name: 'southArchN', palette: 'ivory', grounded: false, support: 'x', act: 2 });
    southArchN.cell(2, 3, 1, { id: 'e_top1' });
    southArchN.cell(1, 3, 1, { id: 'se_corner' });
    const southArchS = b.terrain({ name: 'southArchS', palette: 'ivory', grounded: false, support: 'x', act: 2 });
    southArchS.cell(1, 3, 2, { id: 's_batt_1' });
    southArchS.cell(0, 3, 2, { id: 's_batt_0' });

    cube2.cell(-1, 3, 2, { id: 'sw_corner', palette: 'ivory' });
    pad2(-2, 3, -2, 'rose');
    cube2.cell(-1, 3, -2, { id: 'nw_corner', palette: 'ivory' });
    cube2.cell(0, 3, -2, { id: 'north_terrace', palette: 'sand' });
    pad2(1, 3, -2, 'rose');
    for (const wz of [-1, 0, 1]) pad2(-1, -1.2, wz, 'slate');

    // Act II North Sanctuary Exit Portal (0, 3, -6)
    cube2.cell(0, 3, -6, { id: 'act2_portal', palette: 'sand' });
    pad2(0, 3, -7, 'rose');
    pad2(-1, 3, -6, 'ivory');
    pad2(1, 3, -6, 'ivory');

    // ---- Totem #2 on 2D T-Canal (T0 Entry -> T1 Hub -> T2 South Socket -> T3 Inner Box)
    const totem2 = new Totem('totem2', { rideable: true });
    const ferry2 = new Ferry({
      builder: b, id: 'totem2_ferry',
      position: new THREE.Vector3(4, 0, 2),
      stations: [
        new THREE.Vector3(4, 0, 2),
        new THREE.Vector3(1, 0, 2),
        new THREE.Vector3(1, 0, 4),
        new THREE.Vector3(1, 0, 0)
      ],
      edges: [[0, 1], [1, 2], [1, 3]],
      initialIndex: 0,
      act: 2
    }).attach(act2.group);
    ferry2.addTile(0, 0, 0, 'totem2_top', gold, { thickness: 0.06, w: 0.84, d: 0.84, hitboxOnly: true });
    totem2.mount(ferry2);
    b.pickers.push({ object: totem2.group, kind: 'both', ref: ferry2.tiles[0].object, mechanism: ferry2, act: 2 });

    // ---- East Lift at (2, y, 0) -> unlocked by West Shrine
    const eastLift = new Elevator({
      builder: b, id: 'east_lift', position: new THREE.Vector3(2, 0, 0),
      axis: 'y', positions: [0, 3], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'gold', handleOffset: { x: 0.49, y: -0.34, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xe6b655,
      act: 2
    }).attach(act2.group);
    eastLift.addTile(0, 0, 0, 'elift_top', sand, { thickness: 0.34 });
    eastLift.group.add(monolithCounterweightLift({ shaftDepth: 5.5, pal: slate, trimPal: gold }));
    eastLift.locked = true;

    // ---- Wing 1 (`west_wing2`): West Palace Facade at (-0.5, 0, 0) — unlocked at T2 (1,0,4)
    const westWing2 = new FoldingWing({
      builder: b, id: 'west_wing2',
      position: new THREE.Vector3(-0.5, 0, 0),
      axis: 'z', closedAngle: 0, openAngle: Math.PI / 2,
      initialOpen: false,
      handlePos: new THREE.Vector3(.48, .1, 1.55),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x6e3138, trimColor: 0xe6b655, lockRingColor: 0xc96b5c,
      act: 2
    }).attach(act2.group);
    buildPalaceWallWing(westWing2, {
      height: 3, width: 3, wallPal: rose, trimPal: gold, floorPal: ivory, roofPal: sand,
      floorPrefix: 'fw2', roofPrefix: 'rw2'
    });
    westWing2.locked = true;
    westWing2.updateNodes();

    // ---- Wing 2 (`north_wing`): Northern Temple Facade at (0, 3, -2.5) — unlocked when westShrine & Totem at T3
    const northWing = new FoldingWing({
      builder: b, id: 'north_wing',
      position: new THREE.Vector3(0, 3, -2.5),
      axis: 'x', closedAngle: 0, openAngle: -Math.PI / 2,
      initialOpen: false,
      handlePos: new THREE.Vector3(.97, .49, .48),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x2d2636, trimColor: 0x7ff0dc, lockRingColor: 0x7ff0dc,
      act: 2
    }).attach(act2.group);
    buildPalaceWallWing(northWing, {
      height: 3, width: 1, wallPal: slate, trimPal: gold, floorPal: ivory, roofPal: sand,
      floorPrefix: 'nw'
    });
    northWing.locked = true;
    northWing.updateNodes();

    let a2ShrinePressed = false;

    g.chain(['fw2_1', 'fw2_2', 'fw2_3']);
    g.chain(['rw2_1', 'rw2_2', 'rw2_3']);
    g.chain(['e_top1', 'se_corner', 's_batt_1', 's_batt_0', 'sw_corner']);
    g.chain(['nw_corner', 'north_terrace']);
    g.chain(['nw_1', 'nw_2', 'nw_3']);

    g.rule(['a2_entry', 'totem2_top'], () => ferry2.index === 0);
    g.rule(['inner_c', 'totem2_top'], () => ferry2.index === 3);
    g.rule(['totem2_top', 'elift_top'], () => ferry2.index === 3 && eastLift.index === 0);
    g.rule(['inner_c', 'fw2_1'], () => westWing2.isOpen && !westWing2.inTransit);
    g.link('west_shrine_landing', 'west_shrine');
    g.rule(['fw2_3', 'west_shrine_landing'], () => westWing2.isOpen && !westWing2.inTransit);
    g.rule(['elift_top', 'e_top1'], () => eastLift.index === 1);
    g.rule(['sw_corner', 'rw2_3'], () => !westWing2.isOpen && !westWing2.inTransit);
    g.rule(['rw2_1', 'nw_corner'], () => !westWing2.isOpen && !westWing2.inTransit);
    g.rule(['north_terrace', 'nw_1'], () => northWing.isOpen && !northWing.inTransit);
    g.rule(['nw_3', 'act2_portal'], () => northWing.isOpen && !northWing.inTransit);
    ferry2.updateNodes();

    // Act II Decor
    const southSocket2 = holdPlate({ color: 0xc96b5c, pal: gold });
    b.decor(southSocket2, { x: 1, y: -3.0, z: 4, w: 0.86, h: 0.2, d: 0.86, name: 'southSocket2', parent:canal2.bed, soft: true, act: 2 });
    // The roof end of this same hinge can now be held by the walker.
    const roofSocket = holdPlate({ color: 0xc96b5c, pal: gold });
    b.decor(roofSocket, { x:-1, y:3, z:2, w:.86, h:.2, d:.86, name:'roofSocket', soft:true, act:2 });
    for (const base of [southSocket2,roofSocket]) {
      const key = new THREE.Mesh(new THREE.BoxGeometry(.24,.014,.24),sand.material);
      key.position.y = .041;
      key.rotation.y = Math.PI/4;
      base.userData.pad.add(key);
    }

    const innerSocket2 = holdPlate({ color: 0x7ff0dc, pal: gold });
    b.decor(innerSocket2, { x: 1, y: -3.0, z: 0, w: 0.86, h: 0.2, d: 0.86, name: 'innerSocket2', parent:canal2.bed, soft: true, noFrame: true, act: 2 });

    const westShrineProp = pressurePlate({ color: 0xe6b655, pal: gold });
    b.decor(westShrineProp, { x: -5, y: 0, z: 0, w: 0.86, h: 0.2, d: 0.86, name: 'westShrineProp', soft: true, act: 2 });

    const a2ExitArch = arch({ span: 0.90, spring: 0.62, thick: 0.12, depth: 0.22, pal: gold });
    b.decor(a2ExitArch, { x: 0, y: 3, z: -6, w: 0.90, h: 1.25, d: 0.24, name: 'a2ExitArch', soft: true, act: 2 });
    const a2ExitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.19, 0.27, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x7ff0dc, side: THREE.DoubleSide })
    );
    a2ExitRing.position.set(0, 3.018, -6);
    act2.group.add(a2ExitRing);
    const a2ExitGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0x9ffff0 })
    );
    a2ExitGem.position.set(0, 3.72, -6);
    act2.group.add(a2ExitGem);
    b.animators.push(t => {
      a2ExitGem.rotation.y = t * 1.3;
      a2ExitGem.position.y = 3.72 + Math.sin(t * 2.2) * 0.05;
    });
    b.decor(dome({ roof: 'fold', radius: 0.44, height: 1.25, bodyPal: rose, gold: 0xffe0a0 }),
      { x: 0, y: 3, z: -7, w: 0.88, h: 1.75, d: 0.88, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.15, radius: 0.18, pal: ivory }),
      { x: -1, y: 3, z: -6, w: 0.46, h: 1.15, d: 0.46, name: 'a2PillarL', act: 2 });
    b.decor(lantern({ color: 0xffe0a0, post: 0.48 }),
      { x: 1, y: 3, z: -6, w: 0.4, h: 0.9, d: 0.4, name: 'a2LampR', act: 2 });
    b.decor(dome({ roof: 'fold', radius: 0.42, height: 1.12, bodyPal: rose, gold: 0xffe0a0 }),
      { x: 6, y: 0, z: 2, w: 0.86, h: 1.6, d: 0.86, name: 'a2StartDome', act: 2 });
    b.decor(dome({ roof: 'fold', radius: 0.42, height: 1.12, bodyPal: ivory, gold: 0xffe0a0 }),
      { x: -6, y: 0, z: 0, w: 0.86, h: 1.6, d: 0.86, name: 'westShrineDome', act: 2 });
    b.decor(dome({ roof: 'fold', radius: 0.42, height: 1.12, bodyPal: slate, gold: 0xffe0a0 }),
      { x: -2, y: 3, z: -2, w: 0.86, h: 1.6, d: 0.86, name: 'swCornerDome', act: 2 });
    // The northeast pier supports the dial in clear view above the roof.
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(.12,.21,.46,8),slate.material);
    pedestal.position.set(.94,3.23,-2.07);
    act2.group.add(pedestal);

    b.decor(waterChannelTrack({
      points: [new THREE.Vector3(-1.5, 0, 0), new THREE.Vector3(1.5, 0, 0)],
      color: 0xe6b655, railColor: 0x433b4e
    }), { x: 2.5, y: -2.99, z: 2, w: 0.1, h: 0.1, d: 0.1, name: 'a2TrackEW', parent:canal2.bed, soft: true, noFrame: true, act: 2 });
    b.decor(waterChannelTrack({
      points: [new THREE.Vector3(0, 0, -2), new THREE.Vector3(0, 0, 2)],
      color: 0x7ff0dc, railColor: 0x433b4e
    }), { x: 1, y: -2.985, z: 2, w: 0.1, h: 0.1, d: 0.1, name: 'a2TrackNS', parent:canal2.bed, soft: true, noFrame: true, act: 2 });

    const water2 = water({ size: 44, deep: 0x1b2236, shallow: 0x3b4968, opacity: 0.96 });
    water2.position.y = -3.4;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    /* ============================================================== ACT III */
    // Symmetric Tri-Wing Cruciform Palace: Foreground Totem Canal + Open-Courtyard Lift + Grounded NW Key Terrace
    const act3 = b.createAct(3, { visible: false, hiddenY: -12, frame: { floorY: -3.2, padding: 1.12 } });
    const cube3 = b.terrain({ name: 'cube3', palette: 'ivory', baseY: -7, act: 3 });
    const pad3 = (x, y, z, pal = 'slate') => cube3.cell(x, y, z, { walkable: false, palette: pal });

    // Leave the west socket visible under the landing. A bracket carries
    // the projecting lip back to a round pier on the canal side.
    const landing = b.terrain({name:'landing', palette:'sand', grounded:false, support:'z+', act:3});
    landing.cell(0,0,3,{id:'a3_entry'});
    b.decor(pillar({height:2.6,radius:.225,pal:sand}),
      {x:0,y:-3.46,z:2.83,w:.62,h:2.6,d:.62,name:'landingPier',act:3});
    const canal3 = railBed(3,act3.group);
    for (let x = -2; x <= 2; x++) canal3.pad(x,2,x===-2?'rose':x===2?'gold':'slate');

    // 2. Central Cruciform Courtyard & Twin Flanking Shrines (shifted to z = -1 for clear foreground sightlines)
    cube3.cell(0, 0, 1, { id: 'a3_center_dock', palette: 'sand' });
    cube3.cell(0, 0, 0, { id: 'a3_center', palette: 'sand' });
    cube3.cell(0, 0, -1, { id: 'a3_center_n', palette: 'sand' });
    pad3(-2, -3.0, 1, 'slate'); // west lift shaft base

    cube3.cell(-5, 0, -1, { id: 'a3_west_shrine', palette: 'sand' });
    pad3(-6, 0, -1, 'rose');
    cube3.cell(5, 0, -1, { id: 'a3_east_shrine', palette: 'sand' });
    pad3(6, 0, -1, 'gold');

    // Raised submerged wing hinge & midpoint cradle piers (clear unfolded wing underside y = -0.94)
    for (const wz of [-2, -1, 0]) {
      pad3(-2, -1.04, wz, 'slate');
      pad3(2, -1.04, wz, 'slate');
    }
    pad3(-3, -1.04, -1, 'slate');
    pad3(3, -1.04, -1, 'slate');

    // 3. Upper North Gallery (y = 3, z = -3) — Grounded NW Roof Key Terrace (-2, 3, -3)
    cube3.cell(0, 3, -3, { id: 'a3_north_hub', palette: 'sand' });
    cube3.cell(-1, 3, -3, { id: 'a3_nw_bridge', palette: 'ivory' });
    cube3.cell(-2, 3, -3, { id: 'a3_roof_key', palette: 'sand' });
    pad3(-3, 3, -3, 'rose');
    pad3(1, 3, -3, 'ivory'); // flat stone parapet backing right column of a3_north_wing
    for (const nx of [-1, 0, 1]) pad3(nx, 1.85, -4, 'slate'); // submerged pier under a3_north_wing

    // Final Sanctuary Altar (0, 3, -7)
    cube3.cell(0, 3, -7, { id: 'goal', palette: 'sand' });
    pad3(0, 3, -8, 'rose');
    pad3(-1, 3, -7, 'ivory');
    pad3(1, 3, -7, 'ivory');

    // 4. Foreground Totem #3 on Horizontal Rail (T0 Center <-> T1 West Rose Socket <-> T2 East Gold Socket)
    const totem3 = new Totem('totem3', { rideable: true });
    const ferry3 = new Ferry({
      builder: b, id: 'totem3_ferry',
      position: new THREE.Vector3(0, 0, 2),
      stations: [
        new THREE.Vector3(0, 0, 2),
        new THREE.Vector3(-2, 0, 2),
        new THREE.Vector3(2, 0, 2)
      ],
      edges: [[0, 1], [0, 2]],
      initialIndex: 0,
      act: 3
    }).attach(act3.group);
    ferry3.addTile(0, 0, 0, 'totem3_top', gold, { thickness: 0.06, w: 0.84, d: 0.84, hitboxOnly: true });
    totem3.mount(ferry3);
    b.pickers.push({ object: totem3.group, kind: 'both', ref: ferry3.tiles[0].object, mechanism: ferry3, act: 3 });

    // 5. West Counterweight Lift (`a3_west_lift`) — unobstructed +X 4-dot grip overlooking open courtyard; unlocked when BOTH shrines are pressed!
    const a3WestLift = new Elevator({
      builder: b, id: 'a3_west_lift', position: new THREE.Vector3(-2, 0, 1),
      axis: 'y', positions: [0, 3], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'gold', handleOffset: { x: 0.49, y: -0.34, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xe6b655,
      act: 3
    }).attach(act3.group);
    a3WestLift.addTile(0, 0, 0, 'a3_wlift_top', sand, { thickness: 0.34 });
    a3WestLift.group.add(monolithCounterweightLift({ shaftDepth: 5.5, pal: slate, trimPal: gold }));
    a3WestLift.locked = true;
    // Each shrine drives one half of the elevator's divided floor seal.
    const sockets = [-1,1].map(side => {
      const arc = new THREE.RingGeometry(.19,.35,16,1,side<0 ? Math.PI/2 : -Math.PI/2,Math.PI);
      const half = new THREE.Mesh(arc.rotateX(-Math.PI/2),slate.material);
      half.position.set(side*.025,.027,0);
      a3WestLift.group.add(half);
      return half;
    });

    // 6. Symmetric West & East Folding Palace Wings (z = -1) + North Sanctuary Wing (z = -3.5)
    const a3WestWing = new FoldingWing({
      builder: b, id: 'a3_west_wing',
      position: new THREE.Vector3(-1.5, 0, -1),
      axis: 'z', closedAngle: 0, openAngle: Math.PI / 2,
      initialOpen: false,
      handlePos: new THREE.Vector3(0, .12, 1.55),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x6e3138, trimColor: 0xe6b655, lockRingColor: 0xc96b5c,
      act: 3
    }).attach(act3.group);
    buildPalaceWallWing(a3WestWing, {
      height: 3, width: 3, wallPal: rose, trimPal: gold, floorPal: ivory, roofPal: sand,
      floorPrefix: 'a3_ww', roofPrefix: 'a3_wr'
    });
    a3WestWing.locked = true;
    a3WestWing.updateNodes();

    const a3EastWing = new FoldingWing({
      builder: b, id: 'a3_east_wing',
      position: new THREE.Vector3(1.5, 0, -1),
      axis: 'z', closedAngle: 0, openAngle: -Math.PI / 2,
      initialOpen: false,
      handlePos: new THREE.Vector3(.54,.16,1.18),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x735622, trimColor: 0xffe49c, lockRingColor: 0xe6b655,
      act: 3
    }).attach(act3.group);
    const eastSetback = .225;
    buildPalaceWallWing(a3EastWing, {
      height: 3, width: 1, setback: eastSetback, wallPal: sand, trimPal: gold, floorPal: ivory, roofPal: sand,
      floorPrefix: 'a3_ew'
    });
    a3EastWing.locked = true;
    a3EastWing.updateNodes();
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(.095,.145,1.19,10),slate.material);
    spindle.position.set(2,-.445,.1);
    act3.group.add(spindle);

    // Each upright facade bears the landing on the far side of the court.
    // Twin and triple inlays pair the two ends, independently of colour.
    function balanceWing(wing, id, x, palette, count) {
      const carriage = drivenStep(b,wing,id,[x,0,-1],'ivory',1.36,
        () => 1-wing.leaf.rotation.z/wing.openAngle);
      const socket = new THREE.Mesh(new THREE.BoxGeometry(.85,2.2,.82),slate.material);
      socket.position.set(x,-2.93,-1);
      act3.group.add(socket);
      for (const s of [-1,1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(.12,1.85,.52),gold.material);
        rail.position.set(x+s*.28,-1.22,-1);
        carriage.add(rail);
      }
      for (let n=0;n<count;n++) {
        const d = (n-(count-1)/2)*.253;
        const stone = new THREE.Mesh(new THREE.BoxGeometry(.164,.02,.164),palette.material);
        stone.rotation.y=Math.PI/4;
        stone.position.set(x+d,.015,x>0 ? -.83 : -1);
        carriage.add(stone);
        const key = stone.clone();
        key.position.set(-.018*x,.54+d,0);
        key.rotateOnWorldAxis(new THREE.Vector3(0,0,1),Math.PI/2);
        wing.leaf.add(key);
        // Only the outside of the east wing faces the court camera.
        // Repeat the two inlays in its niche before the runway unfolds.
        if (wing===a3EastWing) {
          const outer = key.clone();
          outer.position.set(.951,1.12+d,-eastSetback);
          wing.leaf.add(outer);
        }
      }
    }
    balanceWing(a3WestWing,'a3_court_e',1,rose,3);
    balanceWing(a3EastWing,'a3_court_w',-1,gold,2);

    const a3NorthWing = new FoldingWing({
      builder: b, id: 'a3_north_wing',
      position: new THREE.Vector3(0, 3, -3.5),
      axis: 'x', closedAngle: 0, openAngle: -Math.PI / 2,
      initialOpen: false,
      handlePos: new THREE.Vector3(-1.55, .12, 0),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x2d2636, trimColor: 0x7ff0dc, lockRingColor: 0x7ff0dc,
      act: 3
    }).attach(act3.group);
    buildPalaceWallWing(a3NorthWing, {
      height: 3, width: 3, wallPal: slate, trimPal: gold, floorPal: ivory, roofPal: sand,
      floorPrefix: 'a3_nw'
    });
    a3NorthWing.locked = true;
    a3NorthWing.updateNodes();

    let a3WestPressed = false;
    let a3EastPressed = false;
    let a3KeyPressed = false;

    g.chain(['a3_center_dock', 'a3_center', 'a3_center_n']);
    g.link('a3_center_n', 'a3_court_w');
    g.link('a3_center_n', 'a3_court_e');
    g.chain(['a3_ww_1', 'a3_ww_2', 'a3_ww_3']);
    g.chain(['a3_wr_1', 'a3_wr_2', 'a3_wr_3']);
    g.chain(['a3_ew_1', 'a3_ew_2', 'a3_ew_3']);
    g.chain(['a3_roof_key', 'a3_nw_bridge', 'a3_north_hub']);
    g.chain(['a3_nw_1', 'a3_nw_2', 'a3_nw_3']);

    g.rule(['a3_entry', 'totem3_top'], () => ferry3.index === 0 && !ferry3.inTransit);
    g.rule(['totem3_top', 'a3_center_dock'], () => ferry3.index === 0);
    g.rule(['totem3_top', 'a3_wlift_top'], () => ferry3.index === 1 && a3WestLift.index === 0 && !a3WestLift.inTransit);
    g.rule(['a3_wlift_top', 'a3_wr_3'], () => a3WestLift.index === 1 && !a3WestLift.inTransit && !a3WestWing.isOpen && !a3WestWing.inTransit);
    g.rule(['a3_court_w', 'a3_ww_1'], () => a3WestWing.isOpen && !a3WestWing.inTransit);
    g.rule(['a3_ww_3', 'a3_west_shrine'], () => a3WestWing.isOpen && !a3WestWing.inTransit);
    g.rule(['a3_court_e', 'a3_ew_1'], () => a3EastWing.isOpen && !a3EastWing.inTransit);
    g.rule(['a3_ew_3', 'a3_east_shrine'], () => a3EastWing.isOpen && !a3EastWing.inTransit);
    g.rule(['a3_wr_1', 'a3_roof_key'], () => !a3WestWing.isOpen && !a3WestWing.inTransit);
    g.rule(['a3_north_hub', 'a3_nw_1'], () => a3NorthWing.isOpen && !a3NorthWing.inTransit);
    g.rule(['a3_nw_3', 'goal'], () => a3NorthWing.isOpen && !a3NorthWing.inTransit);
    ferry3.updateNodes();

    // Act III Cruciform Decor
    const a3WestSocket = holdPlate({ color: 0xc96b5c, pal: gold });
    b.decor(a3WestSocket, { x: -2, y: -3.0, z: 2, w: 0.86, h: 0.2, d: 0.86, name: 'a3WestSocket', parent:canal3.bed, soft: true, act: 3 });

    const a3EastSocket = holdPlate({ color: 0xe6b655, pal: gold });
    b.decor(a3EastSocket, { x: 2, y: -3.0, z: 2, w: 0.86, h: 0.2, d: 0.86, name: 'a3EastSocket', parent:canal3.bed, soft: true, act: 3 });

    const a3WestShrineProp = pressurePlate({ color: 0xc96b5c, pal: gold });
    b.decor(a3WestShrineProp, { x: -5, y: 0, z: -1, w: 0.86, h: 0.2, d: 0.86, name: 'a3WestShrineProp', soft: true, act: 3 });

    const a3EastShrineProp = pressurePlate({ color: 0xe6b655, pal: gold });
    b.decor(a3EastShrineProp, { x: 5, y: 0, z: -1, w: 0.86, h: 0.2, d: 0.86, name: 'a3EastShrineProp', soft: true, act: 3 });

    const a3RoofKeyProp = pressurePlate({ color: 0x7ff0dc, pal: gold });
    b.decor(a3RoofKeyProp, { x: -2, y: 3, z: -3, w: 0.86, h: 0.2, d: 0.86, name: 'a3RoofKeyProp', soft: true, act: 3 });

    b.decor(goalAltar({ gem: 0x7ff0dc, pal: gold, halo: 0xfff8ec }),
      { x: 0, y: 3, z: -7, w: 0.9, h: 1.7, d: 0.9, name: 'a3GoalAltar', soft: true, act: 3 });
    b.decor(dome({ roof: 'fold', radius: 0.44, height: 1.25, bodyPal: rose, gold: 0xffe0a0 }),
      { x: 0, y: 3, z: -8, w: 0.88, h: 1.75, d: 0.88, name: 'a3GoalDome', act: 3 });
    b.decor(dome({ roof: 'fold', radius: 0.42, height: 1.12, bodyPal: rose, gold: 0xffe0a0 }),
      { x: -6, y: 0, z: -1, w: 0.86, h: 1.6, d: 0.86, name: 'a3WestDome', act: 3 });
    b.decor(dome({ roof: 'fold', radius: 0.42, height: 1.12, bodyPal: gold, gold: 0xffe0a0 }),
      { x: 6, y: 0, z: -1, w: 0.86, h: 1.6, d: 0.86, name: 'a3EastDome', act: 3 });
    b.decor(waterChannelTrack({
      points: [new THREE.Vector3(-2, 0, 0), new THREE.Vector3(2, 0, 0)],
      color: 0xe6b655, railColor: 0x433b4e
    }), { x: 0, y: -2.99, z: 2, w: 0.1, h: 0.1, d: 0.1, name: 'a3TrackEW', parent:canal3.bed, soft: true, act: 3 });

    const water3 = water({ size: 44, deep: 0x1b2236, shallow: 0x3b4968, opacity: 0.96 });
    water3.position.y = -3.4;
    water3.userData.noFrame = true;
    act3.group.add(water3);

    /* ============================================================ RUNTIME */
    const carrier = passageDeck(act1.group, 'lift', rose, -2, 3, 2);
    const carrier2 = passageDeck(act2.group, 'lift', slate, 0, 3, -6);
    let transitioned = false;
    let transitioned3 = false;

    const moveNorthBridge = (up) => {
      if (up === northBridgeUp) return;
      northBridgeUp = up;
      nbTerrain.motion?.stop();
      for (const id of nbIds) g.block(id);
      sound.playSwitch();
      returnPier.move((nbGroup.position.y+1.15)/1.15,false);
      nbTerrain.motion = new TWEEN.Tween(nbGroup.position)
        .to({ y: up ? 0 : -1.15 }, 680)
        .easing(up ? TWEEN.Easing.Cubic.Out : TWEEN.Easing.Quadratic.In)
        .onUpdate(()=>{
          returnPier.move((nbGroup.position.y+1.15)/1.15,false);
        })
        .onComplete(() => {
          returnPier.move(up ? 1 : 0,true);
          nbTerrain.motion = null;
          nbTerrain.syncNodes();
          if (up) {
            for (const id of nbIds) g.unblock(id);
            sound.playRotateSnap();
          }
        })
        .start();
    };
    ferry.supportsTile = id => nbIds.includes(id) || id===returnPier.id;
    ferry2.supportsTile = () => false;
    ferry3.supportsTile = () => false;

    ferry.onChange = () => {
      const atSE = !ferry.inTransit && ferry.index === 2;
      seSocketProp.userData.setPressed(atSE);
      if (atSE) totem.settleBounce();
      moveNorthBridge(atSE);
    };

    const activateShrine1 = () => {
      if (shrineActivated) return;
      shrineActivated = true;
      boxLift.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(shrineSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(-6, 0.06, 0), 0xe6b655);
      ctx?.spawnPulse?.(new THREE.Vector3(1, 0.06, 0), 0xe6b655);
    };

    function emergeTotem(ferry, totem, bed, color) {
      ferry.group.visible = true;
      sound.playTide();
      sound.playTotemMove();
      ctx?.spawnPulse?.(new THREE.Vector3(ferry.group.position.x, -2.9, 2), color, { radius: 0.72 });
      new TWEEN.Tween(ferry.group.position)
        .to({ y: 0 }, 780)
        .easing(TWEEN.Easing.Cubic.Out)
        .onUpdate(() => {
          bed.position.y = ferry.group.position.y;
          ferry.updateNodes();
        })
        .onComplete(() => {
          bed.position.y = ferry.group.position.y = 0;
          ferry.updateNodes();
          ferry.isBusy = false;
          ferry.locked = false;
          totem.settleBounce();
          sound.playRotateSnap();
          g.refresh();
        })
        .start();
    }

    const enterAct2 = () => {
      if (transitioned) return;
      transitioned = true;
      ferry2.group.position.set(4, -3.4, 2);
      canal2.bed.position.y = -3.4;
      ferry2.group.visible = false;
      ferry2.locked = true;
      // The dial lock alone does not prevent walking onto the emerging cap.
      ferry2.isBusy = true;
      ctx?.transitionAct({
        fromAct: 1,
        toAct: 2,
        entryNodeId: 'a2_entry',
        carrier,
        skyTop: '#262038',
        skyBottom: '#7c647b',
        haze: '#56445f',
        hazeAmount: 0.2,
        ambientFreq: 196.0,
        ambientMode: 'major',
        frameOpts: act2.frame,
        onComplete: () => emergeTotem(ferry2,totem2,canal2.bed,0x7ff0dc)
      });
    };

    let nwUnlockedOnce = false;
    let holdingRoof = false;
    const syncAct2Sockets = () => {
      const atSouth = !ferry2.inTransit && ferry2.index === 2;
      const atInner = !ferry2.inTransit && ferry2.index === 3;
      southSocket2.userData.setPressed(atSouth);
      innerSocket2.userData.setPressed(atInner);

      const westReady = atSouth || holdingRoof;
      if (westWing2.locked !== !westReady) {
        westWing2.setLocked(!westReady);
      }
      if (atSouth) totem2.settleBounce();

      const northReady = atInner && a2ShrinePressed;
      if (northWing.locked !== !northReady) {
        northWing.setLocked(!northReady);
      }
      if (northReady && !nwUnlockedOnce) {
        nwUnlockedOnce = true;
        totem2.settleBounce();
        sound.playSwitch();
        ctx?.spawnPulse?.(new THREE.Vector3(1, -2.92, 0), 0x7ff0dc);
        ctx?.spawnPulse?.(new THREE.Vector3(0, 3.1, -2.5), 0x7ff0dc);
        ctx?.shiftAtmosphere?.({ skyTop: '#33284d', skyBottom: '#9b7b92', haze: '#725874', hazeAmount: 0.18 });
      }
    };
    ferry2.onChange = () => syncAct2Sockets();
    const holdRoof = pressed => {
      holdingRoof = pressed;
      roofSocket.userData.setPressed(pressed);
      syncAct2Sockets();
    };

    const activateWestShrine2 = () => {
      if (a2ShrinePressed) return;
      a2ShrinePressed = true;
      eastLift.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(westShrineProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(-5, 0.06, 0), 0xe6b655);
      ctx?.spawnPulse?.(new THREE.Vector3(2, 0.06, 0), 0xe6b655);
      syncAct2Sockets();
    };

    const enterAct3 = () => {
      if (transitioned3) return;
      transitioned3 = true;
      ferry3.group.position.set(0, -3.4, 2);
      canal3.bed.position.y = -3.4;
      ferry3.group.visible = false;
      ferry3.locked = true;
      ferry3.isBusy = true;
      ctx?.transitionAct({
        fromAct: 2,
        toAct: 3,
        entryNodeId: 'a3_entry',
        carrier: carrier2,
        skyTop: '#1e1930',
        skyBottom: '#6d5874',
        haze: '#483b54',
        hazeAmount: 0.2,
        ambientFreq: 220.0,
        ambientMode: 'major',
        frameOpts: act3.frame,
        onComplete: () => emergeTotem(ferry3,totem3,canal3.bed,0xe6b655)
      });
    };

    let a3CenterUnlocked = false;
    const syncAct3Sockets = () => {
      const atWest = !ferry3.inTransit && ferry3.index === 1;
      const atEast = a3WestPressed && !ferry3.inTransit && ferry3.index === 2;
      a3WestSocket.userData.setPressed(atWest);
      a3EastSocket.userData.setPressed(atEast);

      if (a3WestWing.locked !== !atWest) {
        a3WestWing.setLocked(!atWest);
      }
      if (a3EastWing.locked !== !atEast) {
        a3EastWing.setLocked(!atEast);
      }
      if (atWest || atEast) totem3.settleBounce();
    };
    ferry3.onChange = () => syncAct3Sockets();

    const checkUnlockWestLift = () => {
      if (!a3CenterUnlocked && a3WestPressed && a3EastPressed) {
        a3CenterUnlocked = true;
        a3WestLift.locked = false;
        sound.playSwitch();
        ctx?.spawnPulse?.(new THREE.Vector3(-2, 0.08, 1), 0xe6b655);
      }
    };

    const activateWestShrine3 = () => {
      if (a3WestPressed) return;
      a3WestPressed = true;
      sockets[0].material=rose.material;
      ctx?.spawnPulse?.(a3WestLift.group.position.clone(),0xc96b5c);
      syncAct3Sockets();
      sound.playSwitch();
      new TWEEN.Tween(a3WestShrineProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(-5, 0.06, -1), 0xc96b5c);
      checkUnlockWestLift();
    };

    const activateEastShrine3 = () => {
      if (a3EastPressed) return;
      a3EastPressed = true;
      sockets[1].material=gold.material;
      sound.playSwitch();
      new TWEEN.Tween(a3EastShrineProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(5, 0.06, -1), 0xe6b655);
      checkUnlockWestLift();
    };

    const activateRoofKey3 = () => {
      if (a3KeyPressed) return;
      a3KeyPressed = true;
      a3NorthWing.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(a3RoofKeyProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new THREE.Vector3(-2, 3.06, -3), 0x7ff0dc);
      ctx?.spawnPulse?.(new THREE.Vector3(0, 3.1, -3.5), 0x7ff0dc);
      ctx?.shiftAtmosphere?.({ skyTop: '#35274f', skyBottom: '#a68295', haze: '#785a76', hazeAmount: 0.16 });
    };

    return {
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: act1.frame,

      puzzleState: () => [shrineActivated,northBridgeUp,nwUnlockedOnce,a2ShrinePressed,a3WestPressed,a3EastPressed,a3KeyPressed,holdingRoof],
      onLeaveNode(id) {
        if (id === 'sw_corner') holdRoof(false);
      },
      onEnterNode(id) {
        if (id === 'shrine_seal') activateShrine1();
        else if (id === 'act_portal') enterAct2();
        else if (id === 'west_shrine') activateWestShrine2();
        else if (id === 'sw_corner') holdRoof(true);
        else if (id === 'act2_portal') enterAct3();
        else if (id === 'a3_west_shrine') activateWestShrine3();
        // Stepping off the loaded west span releases the balance. The
        // opposite approach rises while the ferry is still at the west dock.
        else if (id==='a3_center_n' && a3WestPressed && a3WestWing.isOpen &&
          !a3WestWing.locked && !a3WestWing.inTransit) a3WestWing.step();
        else if (id === 'a3_east_shrine') activateEastShrine3();
        else if (id === 'a3_roof_key') activateRoofKey3();
      },

      destroy() {
        totem.destroy();
        totem2.destroy();
        totem3.destroy();
      }
    };
  }
};
