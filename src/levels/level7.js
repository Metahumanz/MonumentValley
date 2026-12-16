// Level 7 · 友谊图腾 — The Totem's Oath
// Two-act Totem friendship chapter:
//   Act I (潮汐港湾): A 5-station L-shaped Totem waterway (clear z=2 & x=-5 channel):
//     • Station 0 (3, 1, 2): East Quay Dock.
//     • Station 1 (0, 1, 2): Mid-Channel Weight Plate (raises North Jade Causeway).
//     • Station 2 (-5, 1, 2): SW Open-Water Corner.
//     • Station 3 (-5, 1, 1): West Island <-> Sanctuary Lift Bridge.
//     • Station 4 (-5, 1, -2): North Tide Basin (drains the sea & unlocks Sanctuary Lift).
//   Act II (海底图腾神殿): Inside the drained Sunken Vault, guide Totem #2
//     to align with the Vault Rotator, press the Seal to unfold the Hinged
//     Bridge, park Totem #2 on the center weight plate to raise the stepping
//     stones, and ascend the Vault Lift to the Altar!

import {
  dome, pillar, lantern, pressurePlate, holdPlate, goalAltar, cypress,
  banner, water, contactShadow, waterChannelTrack, lotusBeacon, waterfallRibbon, floatingObelisk,
  slidingArchTower
} from '../core/props.js';
import { Elevator, Ferry, Rotator, HingedBridge } from '../mechanisms.js';
import { Totem } from '../entities.js';
import { passageDeck } from './crossings.js';
import { sound } from '../audio.js';

export const level7 = {
  id: 7,
  title: '第七章 · 同行者',
  subtitle: 'The Totem',
  description: '长堤在水下沉睡，石柱还记得它的重量。',
  theme: {
    masonry: 'tide', shadow: 0x145366, breeze: 1.42,
    skyTop: '#eefcf8', skyBottom: '#a9e7d9', accent: '#0f9c8c',
    haze: '#d6f6ef', hazeAmount: 0.14
  },
  ambientFreq: 174.61,
  ambientMode: 'lydian',

  build(b, ctx) {
    b.pal('aqua', 0x8ed8cb, { top: 0xd8f8f0, lit: 0x8ed8cb, shade: 0x63ada0, core: 0x3f7c70 });
    b.pal('deep', 0x4e968b, { top: 0x82cabe, lit: 0x4e968b, shade: 0x376e66, core: 0x254f49 });
    b.pal('gold', 0xe8b44a, { top: 0xffe39c, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('sand', 0xf0d79c, { top: 0xffeec4, lit: 0xf0d79c, shade: 0xccb077, core: 0x9e8757 });
    b.pal('jade', 0x4f9d92, { top: 0x83cdc1, lit: 0x4f9d92, shade: 0x376e66, core: 0x27524c });

    const deep = b.get('deep'), gold = b.get('gold');
    const sand = b.get('sand'), jade = b.get('jade');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const shore = b.terrain({ name: 'shore', palette: 'aqua', baseY: -6, act: 1 });
    const pad = (x, y, z, pal) => shore.cell(x, y, z, { walkable: false, palette: pal || 'deep' });

    // ---- 1. East Quay (y = 1)
    shore.cell(5, 1, 3, { id: 'start' });
    shore.cell(4, 1, 3, { id: 'quay_a' });
    shore.cell(4, 1, 2, { id: 'dock_east' });
    shore.cell(5, 1, 2, { id: 'quay_b' });
    shore.cell(4, 1, 1, { id: 'quay_c' });
    shore.cell(5, 1, 1, { id: 'quay_d' });
    shore.cell(4, 1, 0, { id: 'quay_n' });
    pad(5, 1, 0);
    pad(6, 1, 0);
    pad(6, 1, 1);
    pad(6, 1, 3);

    // ---- 2. Grounded L-Shaped Stone Channel Bed (y = -2.0 = Totem height 3.0 below y = 1.0)
    // Ensures Totem & both weight plates (S1 at (0,-2,2) & S4 at (-5,-2,-6)) sit flush on stone.
    for (let x = 3; x >= -5; x--) {
      pad(x, -2.0, 2, x === 0 ? 'jade' : 'deep');
    }
    for (let z = 1; z >= -6; z--) {
      pad(-5, -2.0, z, z === -6 ? 'jade' : 'deep');
    }

    // ---- 3. West Island (y = 1, cleanly off the z=2 and x=-5 Totem channels)
    shore.cell(-3, 1, 0, { id: 'isle_n' });
    shore.cell(-3, 1, 1, { id: 'isle_c' });
    shore.cell(-4, 1, 0, { id: 'west_seal' });
    shore.cell(-4, 1, 1, { id: 'isle_dock' });
    pad(-3, 1, -1);

    // ---- 4. Sunken North Jade Causeway
    const stones = new THREE.Group();
    stones.position.y = -3.6;
    stones.name = 'causeway';
    act1.group.add(stones);
    const causewayTerrain = b.terrain({ name: 'causeway', palette: 'gold', baseY: -4, parent: stones, act: 1 });
    for (let i = 0; i < 6; i++) {
      causewayTerrain.cell(3 - i, 1, 0, { id: 'stone' + i });
    }

    // ---- 5. Sanctuary (y = 3) -> Act Portal (aligned with S3 at (-5,1,1) across x=-6 lift)
    shore.cell(-7, 3, 0, { id: 'act_portal', palette: 'sand' });
    shore.cell(-7, 3, 1, { id: 'sanc_a', palette: 'sand' });
    pad(-7, 3, -1, 'deep');
    pad(-8, 3, 0, 'deep');
    pad(-8, 3, 1, 'deep');
    pad(-6, -2, 1, 'jade'); // lift shaft socket

    // Totem #1 on clear 5-station L-shaped track: z=2 channel (3 -> -5), then x=-5 channel (2 -> -6)
    const totem = new Totem('totem', { rideable: true });
    const ferry = new Ferry({
      builder: b, id: 'totem_ferry',
      position: new THREE.Vector3(3, 1, 2),
      stations: [
        new THREE.Vector3(3, 1, 2),
        new THREE.Vector3(0, 1, 2),
        new THREE.Vector3(-5, 1, 2),
        new THREE.Vector3(-5, 1, 1),
        new THREE.Vector3(-5, 1, -6)
      ],
      initialIndex: 0,
      act: 1
    }).attach(act1.group);
    ferry.addTile(0, 0, 0, 'totem_top', gold, { thickness: 0.06, w: 0.84, d: 0.84, hitboxOnly: true });
    totem.mount(ferry);
    b.pickers.push({ object: totem.group, kind: 'both', ref: ferry.tiles[0].object, mechanism: ferry, act: 1 });

    // Sanctuary Arch-Tower at (-6, y, 1) — handle retracted while tide is high
    const lift = new Elevator({
      builder: b, id: 'sanctuary_lift', position: new THREE.Vector3(-6, 1, 1),
      axis: 'y', positions: [1, 3], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'gold', handleOffset: { x: 0, y: 0.85, z: 0.48, fixed: true }, handleColor: 0xffd54f,
      act: 1
    }).attach(act1.group);
    lift.addTile(0, 0, 0, 'lift_top', gold, { thickness: 0.34 });
    lift.group.add(slidingArchTower({
      lengthZ: 1, shaftDepth: 5.5, roofHeight: 1.8, pal: jade, roofPal: deep, trimPal: gold, pilaster: 'z+'
    }));
    lift.locked = true;

    let causewayUp = false;
    let causewayLatched = false;
    let midSealed = false;
    const midSeal = pressurePlate({ color: 0xffcd65, pal: gold });
    midSeal.position.set(0,1,0);
    stones.add(midSeal);
    let tideDrained = false;

    g.chain(['quay_a', 'dock_east', 'quay_c', 'quay_n']);
    g.chain(['start', 'quay_b', 'quay_d']);
    g.link('quay_a', 'start');
    g.link('dock_east', 'quay_b');
    g.link('quay_c', 'quay_d');

    g.chain(['isle_n', 'isle_c', 'isle_dock']);
    g.link('isle_n', 'west_seal');
    g.link('west_seal', 'isle_dock');
    g.chain(['sanc_a', 'act_portal']);

    g.rule(['dock_east', 'totem_top'], () => ferry.index === 0);
    g.rule(['isle_dock', 'totem_top'], () => ferry.index === 3);
    g.rule(['totem_top', 'lift_top'], () => ferry.index === 3 && lift.index === 0);
    g.rule(['lift_top', 'sanc_a'], () => lift.index === 1 && tideDrained);
    g.rule(['quay_n', 'stone0', 'stone1', 'stone2', 'stone3', 'stone4', 'stone5', 'isle_n'],
      () => causewayUp);
    ferry.updateNodes();

    // Act I decor
    b.decor(dome({ radius: 0.48, height: 1.25, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 5, y: 1, z: 0, w: 0.96, h: 1.75, d: 0.96, name: 'quayDome', act: 1 });
    b.decor(cypress({ height: 1.45, color: 0x5aa88a }),
      { x: 6, y: 1, z: 0, w: 0.58, h: 1.45, d: 0.58, name: 'quayTree', act: 1 });
    b.decor(pillar({ height: 0.5, radius: 0.16, pal: jade }),
      { x: 6, y: 1, z: 1, w: 0.44, h: 0.5, d: 0.44, name: 'winchPost', act: 1 });
    b.decor(lantern({ color: 0x9ff0e0, post: 0.5 }),
      { x: 6, y: 1, z: 3, w: 0.4, h: 0.9, d: 0.4, name: 'lamp1', act: 1 });
    b.decor(cypress({ height: 1.35, color: 0x5aa88a }),
      { x: -3, y: 1, z: -1, w: 0.56, h: 1.35, d: 0.56, name: 'isleTree', act: 1 });

    b.decor(pillar({ height: 1.2, radius: 0.19, pal: deep }),
      { x: -8, y: 3, z: 0, w: 0.48, h: 1.2, d: 0.48, name: 'sancGateL', act: 1 });
    b.decor(dome({ radius: 0.46, height: 1.3, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -7, y: 3, z: -1, w: 0.92, h: 1.8, d: 0.92, name: 'sancDome', act: 1 });
    b.decor(banner({ height: 1.4, color: 0xffd06a, pal: jade }),
      { x: -8, y: 3, z: 1, w: 0.4, h: 1.4, d: 0.4, name: 'sancBanner', act: 1 });

    const channelHoldProp = holdPlate({ color: 0xffd54f, pal: gold });
    b.decor(channelHoldProp, { x: 0, y: -2.0, z: 2, w: 0.88, h: 0.2, d: 0.88, name: 'channelHoldProp', soft: true, noFrame: true, act: 1 });

    const tideHoldProp = holdPlate({ color: 0x52e0d4, pal: jade });
    b.decor(tideHoldProp, { x: -5, y: -2.0, z: -6, w: 0.88, h: 0.2, d: 0.88, name: 'tideHoldProp', soft: true, noFrame: true, act: 1 });

    const westSealProp = pressurePlate({ color: 0x0f9c8c, pal: gold });
    b.decor(westSealProp, { x: -4, y: 1, z: 0, w: 0.88, h: 0.2, d: 0.88, name: 'westSealProp', soft: true, act: 1 });

    const sh = contactShadow(0.45, 0.14);
    sh.position.set(4, 1.012, 2);
    sh.userData.noFrame = true;
    act1.group.add(sh);

    const water1 = water({ size: 44, deep: 0x0d4a4f, shallow: 0x3fa79f, opacity: 0.96 });
    water1.position.y = -2.45;
    water1.userData.noFrame = true;
    act1.group.add(water1);

    // Stone-bed brass channel guide showing Totem #1's L-shaped waterway cleanly
    b.decor(waterChannelTrack({
      points: [
        new THREE.Vector3(3, 0, 2),
        new THREE.Vector3(0, 0, 2),
        new THREE.Vector3(-5, 0, 2),
        new THREE.Vector3(-5, 0, 1),
        new THREE.Vector3(-5, 0, -6)
      ],
      color: 0xffd54f,
      railColor: 0x2c6e68
    }), { x: 0, y: -1.99, z: 0, w: 0.1, h: 0.1, d: 0.1, name: 'totem1Track', soft: true, noFrame: true, act: 1 });

    [[1, 5, 0xffd54f], [-7, 4, 0x7ff0dc], [8, 2, 0x7ff0dc]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xe6fff9, scale: 0.92 }),
        { x: lx, y: -2.43, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l7Lotus_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(waterfallRibbon({ height: 5.4, width: 0.54, color: 0x52e0d4, foam: 0xf4fffd }),
      { x: -7.55, y: 3.0, z: 1.57, w: 0.6, h: 5.4, d: 0.2, name: 'sancFall', soft: true, noFrame: true, act: 1 });

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -0.6 } });
    const vault = b.terrain({ name: 'vault', palette: 'jade', baseY: -7, act: 2 });

    const a2Entry = vault.cell(4, 0, 2, { id: 'a2_entry' });
    vault.cell(5, 0, 2, { walkable: false, palette: 'deep' });
    // Continuous stone channel bed at y = -3.0 (exact match for Totem #2 base)
    for (let x = 3; x >= -2; x--) {
      vault.cell(x, -3.0, 2, { walkable: false, palette: x === 1 ? 'jade' : 'deep' });
    }
    vault.cell(-2, -1, 0, { walkable: false, palette: 'deep' });   // v_arm pier
    const a2Seal = vault.cell(-2, 0, -2, { id: 'a2_seal', palette: 'sand' });
    vault.cell(-2, 0, -3, { walkable: false, palette: 'deep' });

    // Sunken stepping stones raised when Totem #2 rests on plate (1, 0, 2)
    const vsGroup = new THREE.Group();
    vsGroup.position.y = -4.2;
    act2.group.add(vsGroup);
    const vsTerrain = b.terrain({ name: 'vsTerrain', palette: 'gold', baseY: -5, parent: vsGroup, act: 2 });
    const vs1 = vsTerrain.cell(0, 0, 0, { id: 'vs_1' });
    const vs2 = vsTerrain.cell(0, 0, -1, { id: 'vs_2' });

    // Hinged Vault Drawbridge at (0, 0, -2)
    const vaultBridge = new HingedBridge({
      builder: b, id: 'vault_bridge', position: new THREE.Vector3(0, 0, -2),
      axis: 'x', openAngle: 0, closedAngle: Math.PI / 2, initialOpen: false,
      act: 2
    }).attach(act2.group);
    vaultBridge.addTile(0, 0, 0, 'vb_tile', gold);

    // Vault Arch-Tower at (0, y, -3)
    vault.cell(0, -3, -3, { walkable: false, palette: 'deep' });
    // The entrance dock counterbalances the upper landing. Once across the
    // stepping stones, send the empty totem home to raise the last span.
    const counter = new THREE.Group();
    act2.group.add(counter);
    const cap = b.terrain({name:'cap', palette:'sand', act:2, parent:counter, grounded:false, support:'z'});
    const a2Top = cap.cell(0, 2, -4, { id: 'a2_top' });
    const weight = holdPlate({color:0x7ff0dc,pal:gold});
    b.decor(weight,{x:3,y:-3,z:2,w:.88,h:.2,d:.88,name:'homeSocket',soft:true,act:2});
    const mark = new THREE.Mesh(new THREE.RingGeometry(.19,.26,6).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x7ff0dc}));
    mark.position.set(0,2.016,-4);
    counter.add(mark);
    const goalCell = vault.cell(0, 2, -5, { id: 'goal', palette: 'sand' });
    vault.cell(-1, 2, -5, { walkable: false, palette: 'deep' });
    vault.cell(0, 2, -6, { walkable: false, palette: 'deep' });

    // Totem #2: stations spaced cleanly away from v_arm dial and swing envelope
    const totem2 = new Totem('totem2', { rideable: true });
    const ferry2 = new Ferry({
      builder: b, id: 'totem2_ferry',
      position: new THREE.Vector3(3, 0, 2),
      stations: [
        new THREE.Vector3(3, 0, 2),
        new THREE.Vector3(1, 0, 2),
        new THREE.Vector3(-2, 0, 2)
      ],
      initialIndex: 0,
      act: 2
    }).attach(act2.group);
    ferry2.addTile(0, 0, 0, 'totem2_top', gold, { thickness: 0.06, w: 0.84, d: 0.84, hitboxOnly: true });
    totem2.mount(ferry2);
    b.pickers.push({ object: totem2.group, kind: 'both', ref: ferry2.tiles[0].object, mechanism: ferry2, act: 2 });

    // Vault Rotator at (-2, 0, 0); dial seated lower on pier (-1.02) for zero overlap with Totem #2
    const vArm = new Rotator({
      builder: b, id: 'v_arm', position: new THREE.Vector3(-2, 0, 0),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(0.55, -1.02, 0.55),
      dialColor: 0x254f49, trimColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    vArm.addTile(-1, 0, 0, 'va_w', jade, { w: 0.80, d: 0.80 });
    vArm.addTile(0, 0, 0, 'va_c', jade, { w: 0.82, d: 0.82 });
    vArm.addTile(1, 0, 0, 'va_e', jade, { w: 0.80, d: 0.80 });
    vArm.updateNodes();

    // Vault Arch-Tower at (0, y, -3)
    const vLift = new Elevator({
      builder: b, id: 'v_lift', position: new THREE.Vector3(0, 0, -3),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 4,
      handlePalette: 'gold', handleOffset: { x: 0.48, y: 0.85, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xffd54f,
      act: 2
    }).attach(act2.group);
    vLift.addTile(0, 0, 0, 'vlift_top', gold, { thickness: 0.34 });
    vLift.group.add(slidingArchTower({
      lengthZ: 1, shaftDepth: 5.5, roofHeight: 1.8, pal: deep, roofPal: gold, trimPal: gold
    }));
    vLift.locked = true;

    let a2SealPressed = false;
    let vsUp = false;

    g.chain(['va_w', 'va_c', 'va_e']);
    g.rule([a2Entry, 'totem2_top'], () => ferry2.index === 0);
    g.rule(['totem2_top', 'va_w'], () => ferry2.index === 2 && vArm.stepIndex === 1);
    g.rule(['va_e', a2Seal], () => vArm.stepIndex === 1);
    g.rule(['totem2_top', 'va_e'], () => ferry2.index === 2 && vArm.stepIndex === 3);
    g.rule(['va_w', a2Seal], () => vArm.stepIndex === 3);
    g.rule(['va_e', vs1, vs2], () => vsUp && vArm.stepIndex === 0);
    g.rule(['va_w', vs1, vs2], () => vsUp && vArm.stepIndex === 2);
    g.rule([vs2, 'vb_tile'], () => vsUp && a2SealPressed && vaultBridge.isOpen);
    g.rule(['vb_tile', 'vlift_top'], () => a2SealPressed && vaultBridge.isOpen && vLift.index === 0);
    g.rule([a2Top, goalCell], () => ferry2.index === 0 && !ferry2.inTransit);
    g.rule(['vlift_top', a2Top], () => a2SealPressed && vLift.index === 1 && ferry2.index === 0 && !ferry2.inTransit);

    // Act II decor

    const a2SealProp = pressurePlate({ color: 0xffd54f, pal: gold });
    b.decor(a2SealProp, { x: -2, y: 0, z: -2, w: 0.88, h: 0.2, d: 0.88, name: 'a2SealProp', soft: true, act: 2 });

    const a2HoldProp = holdPlate({ color: 0xffd54f, pal: gold });
    b.decor(a2HoldProp, { x: 1, y: -3.0, z: 2, w: 0.88, h: 0.2, d: 0.88, name: 'a2HoldProp', soft: true, noFrame: true, act: 2 });

    b.decor(goalAltar({ gem: 0x7ff0dc, pal: sand, halo: 0xffffff }),
      { x: 0, y: 2, z: -5, w: 0.9, h: 1.7, d: 0.9, name: 'goalAltar', soft: true, act: 2 });
    b.decor(dome({ radius: 0.46, height: 1.25, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 0, y: 2, z: -6, w: 0.92, h: 1.75, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(pillar({ height: 1.2, radius: 0.19, pal: deep }),
      { x: -1, y: 2, z: -5, w: 0.48, h: 1.2, d: 0.48, name: 'a2Pillar', act: 2 });
    b.decor(dome({ radius: 0.44, height: 1.1, bodyPal: deep, gold: 0xffe0a0 }),
      { x: 5, y: 0, z: 2, w: 0.9, h: 1.6, d: 0.9, name: 'a2StartDome', act: 2 });
    b.decor(lantern({ color: 0x9ff0e0, post: 0.5 }),
      { x: -2, y: 0, z: -3, w: 0.4, h: 0.9, d: 0.4, name: 'a2Lamp1', act: 2 });
    b.decor(floatingObelisk({ height: 1.5, pal: jade, gemColor: 0x7ff0dc }),
      { x: 2.6, y: 2.2, z: -5.5, w: 0.8, h: 1.8, d: 0.8, name: 'vaultObelisk', soft: true, noFrame: true, act: 2 });

    const water2 = water({ size: 44, deep: 0x0b3a40, shallow: 0x2e827d, opacity: 0.96 });
    water2.position.y = -3.35;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    b.decor(waterChannelTrack({
      points: [
        new THREE.Vector3(3, 0, 2),
        new THREE.Vector3(1, 0, 2),
        new THREE.Vector3(-2, 0, 2)
      ],
      color: 0xffd54f,
      railColor: 0x254f49
    }), { x: 0, y: -2.99, z: 0, w: 0.1, h: 0.1, d: 0.1, name: 'totem2Track', soft: true, noFrame: true, act: 2 });

    /* ============================================================ RUNTIME */
    const carrier = passageDeck(act1.group, 'lift', jade, -7,3,0);
    let transitioned = false;

    // A pressure plate can be released again before its stones finish rising.
    // Keep the route unavailable until the latest animation physically docks.
    const moveStones = (terrain, ids, up, depth, duration) => {
      terrain.motion?.stop();
      for (const id of ids) g.block(id);
      terrain.motion = new TWEEN.Tween(terrain.parentGroup.position)
        .to({ y: up ? 0 : depth }, duration)
        .easing(up ? TWEEN.Easing.Cubic.Out : TWEEN.Easing.Quadratic.In)
        .onComplete(() => {
          terrain.motion = null;
          terrain.syncNodes();
          if (up) {
            for (const id of ids) g.unblock(id);
            sound.playRotateSnap();
          }
        }).start();
    };
    const causewayIds = Array.from({ length: 6 }, (_, i) => 'stone' + i);
    const vaultIds = [vs1, vs2];
    ferry.supportsTile = id => !causewayLatched && causewayIds.includes(id);
    ferry2.supportsTile = id => vaultIds.includes(id) || id === a2Top;
    for (const id of [...causewayIds, ...vaultIds]) g.block(id);

    const updateCauseway = () => {
      const atMidPlate = !ferry.inTransit && ferry.index === 1;
      const shouldBeUp = causewayLatched || atMidPlate;
      channelHoldProp.userData.setPressed(atMidPlate);
      if (shouldBeUp !== causewayUp) {
        causewayUp = shouldBeUp;
        sound.playSwitch();
        if (atMidPlate) {
          totem.settleBounce();
          if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(0, -1.92, 2), 0xffd54f);
        }
        moveStones(causewayTerrain, causewayIds, shouldBeUp, -3.6, 780);
      }

      if (!ferry.inTransit && ferry.index === 4 && midSealed && causewayLatched && !tideDrained) {
        tideDrained = true;
        lift.locked = false;
        tideHoldProp.userData.setPressed(true);
        totem.settleBounce();
        sound.playTide();
        new TWEEN.Tween(water1.position)
          .to({ y: -3.85 }, 1100)
          .easing(TWEEN.Easing.Quadratic.InOut)
          .start();
        if (ctx) {
          if (ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(-5, -1.92, -6), 0x52e0d4);
          ctx.shiftAtmosphere({ skyTop: '#d9f7f0', skyBottom: '#86d6c7', haze: '#b8ebe0', hazeAmount: 0.16 });
        }
        g.refresh();
      }
    };

    ferry.onChange = () => updateCauseway();

    const latchWestSeal = () => {
      if (causewayLatched) return;
      causewayLatched = true;
      sound.playSwitch();
      if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(-4, 1.05, 0), 0x0f9c8c);
      new TWEEN.Tween(westSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      updateCauseway();
    };

    const emergeTotem2 = () => {
      ferry2.group.visible = true;
      sound.playTide();
      sound.playTotemMove();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(3, -2.9, 2), 0x7ff0dc, { radius: 0.72 });
      }
      new TWEEN.Tween(ferry2.group.position)
        .to({ y: 0 }, 780)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          ferry2.group.position.set(3, 0, 2);
          ferry2.updateNodes();
          ferry2.locked = false;
          totem2.settleBounce();
          sound.playRotateSnap();
          g.refresh();
        })
        .start();
    };

    const enterVault = () => {
      if (transitioned) return;
      transitioned = true;
      ferry2.group.position.set(3, -3.4, 2);
      ferry2.group.visible = false;
      ferry2.locked = true;
      if (ctx) {
        ctx.transitionAct({
          fromAct: 1,
          toAct: 2,
          entryNodeId: 'a2_entry',
          carrier,
          skyTop: '#1b5c63',
          skyBottom: '#72c4b8',
          haze: '#489896',
          hazeAmount: 0.2,
          ambientFreq: 196.0,
          ambientMode: 'major',
          frameOpts: act2.frame,
          onComplete: () => emergeTotem2()
        });
      }
    };

    const updateVaultStones = () => {
      const atCenter = !ferry2.inTransit && ferry2.index === 1;
      a2HoldProp.userData.setPressed(atCenter);
      if (atCenter === vsUp) return;
      vsUp = atCenter;
      sound.playSwitch();
      if (atCenter) {
        totem2.settleBounce();
        if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(1, -2.92, 2), 0xffd54f);
      }
      moveStones(vsTerrain, vaultIds, vsUp, -3.4, 760);
    };

    ferry2.onChange = () => {
      counter.position.y = -1.25 * THREE.MathUtils.clamp((3 - ferry2.group.position.x) / 2, 0, 1);
      cap.syncNodes();
      weight.userData.setPressed(!ferry2.inTransit && ferry2.index === 0);
      updateVaultStones();
    };
    weight.userData.setPressed(true);

    const activateA2Seal = () => {
      if (a2SealPressed) return;
      a2SealPressed = true;
      vLift.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(a2SealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      vaultBridge.setOpen(true, 760);
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(-2, 0.06, -2), 0xffd54f);
        ctx.spawnPulse(new THREE.Vector3(0, 0.06, -2), 0xffd54f);
      }
    };

    return {
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: 0.45 },

      onEnterNode(id) {
        if (id === 'stone3' && !midSealed) {
          midSealed = true;
          sound.playSwitch();
          midSeal.userData.pad.position.y = .02;
          updateCauseway();
        } else if (id === 'west_seal') latchWestSeal();
        else if (id === 'act_portal') enterVault();
        else if (id === 'a2_seal') activateA2Seal();
      },

      destroy() {
        totem.destroy();
        totem2.destroy();
      }
    };
  }
};
