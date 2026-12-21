// Level 3 · 四向水宫 — The Fourfold Palace
// Features a central 4-way rotating bridge whose 4 cardinal orientations
// connect terraces via optical illusion & clean grounded sanctums, plus a
// Portal Router Prism whose twin sanctuary doors visibly open and close as you
// route Portal A between the West Bell Balcony (drawbridge) and the East Spire
// Balcony (summit lift seal).

import {
  dome, pillar, lantern, arch, pressurePlate, portalDoor,
  toggleCrystal, prismRelay, goalAltar, cypress, water, lotusBeacon, banner,
  opticalLens, aqueductPierLift
} from '../core/props.js';
import { Rotator, Elevator, HingedBridge } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level3 = {
  id: 3,
  title: '第三章 · 水宫',
  subtitle: 'Water Palace',
  description: '四方高台环水而立，双塔光启方成归途。',
  theme: {
    grip: 'gem',
    masonry: 'star', shadow: 0x523883, breeze: 0.65,
    skyTop: '#efe6fb', skyBottom: '#cbb8ea', accent: '#7a5cc4',
    haze: '#ddd0f4', hazeAmount: 0.18
  },
  ambientFreq: 174.61,
  ambientMode: 'mystic',

  build(b, ctx) {
    b.pal('lilac', 0x9b83cf, { top: 0xd3c4ef, lit: 0x9b83cf, shade: 0x7a63ab, core: 0x5b4884 });
    b.pal('pale', 0xd9cdf0, { top: 0xf4edff, lit: 0xd9cdf0, shade: 0xb6a4d8, core: 0x937fb8 });
    b.pal('plum', 0x7a5aa8, { top: 0xa98bd4, lit: 0x7a5aa8, shade: 0x5b4182, core: 0x402c5e });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deep', 0x6d5a96, { top: 0x9d8ac2, lit: 0x6d5a96, shade: 0x50406f, core: 0x382c50 });

    const lilac = b.get('lilac'), pale = b.get('pale'), plum = b.get('plum'), gold = b.get('gold');

    const rock = b.terrain({ name: 'rock', palette: 'lilac', baseY: -8 });

    // ---- 1. West Start Plaza (y = 0) — reached at step 2 (-x)
    const start = rock.cell(0, 0, 0, { id: 'start' });
    const prismCourt = new THREE.Group();
    prismCourt.position.y = -4.2;
    b.group.add(prismCourt);
    const prismBank = b.terrain({ name: 'prismBank', palette: 'lilac', baseY: -8, parent: prismCourt });
    const p1 = prismBank.cell(0, 0, 1, { id: 'p1' });
    const prismBtn = prismBank.cell(-1, 0, 2, { id: 'prism_btn' });
    rock.cell(-2, 0, -1, { walkable: false });
    rock.cell(0, 0, -1, { walkable: false });
    rock.cell(-1, 0, 0, { walkable: false });
    prismBank.cell(-2, 0, 2, { walkable: false }); // pedestal for prism relay obelisk

    // Support pier under the central turntable at (2, -1, 0)
    rock.cell(2, -2.35, 0, { walkable: false });
    const hubPost = new THREE.Mesh(new THREE.CylinderGeometry(.30,.38,1.66,12),plum.material);
    hubPost.position.set(2,-1.52,0);
    b.group.add(hubPost);

    // ---- 2. South Seal Island (y = 0) — reached when bridge points South (step 3)
    // One real slab serves both shores. The seal at the bell releases
    // its travel along the empty bay in front of the prism.
    const shuttle = new Elevator({
      builder:b,id:'prism_slide',position:new THREE.Vector3(2,0,2),
      axis:'x',positions:[0,2],initialIndex:1,noRiderMove:true,
      gripStyle:'dots',gripAxis:'x',handlePalette:'plum',gripDots:3,
      handleOffset:{x:0,y:.009,z:-.32,fixed:true}
    }).attach();
    // The south face sits against the seal. Recess the grip into the
    // north rim of the deck so it remains visible at both ends.
    shuttle.handle.rotation.x=-Math.PI/2;
    shuttle.handle.scale.z=.30;
    const southA='south_a';
    shuttle.addTile(0,0,0,southA,plum,{thickness:.72});
    shuttle.locked=true;
    shuttle.updateNodes();
    for (const z of [1.72,2.28]) {
      const rail=new THREE.Mesh(new THREE.BoxGeometry(2.88,.11,.11),gold.material);
      rail.position.set(1,-.8,z);
      b.group.add(rail);
    }
    const seal1 = rock.cell(2, 0, 3, { id: 'seal_1' });
    rock.cell(3, 0, 3, { walkable: false });

    // ---- 3. East Optical Portal Terrace (y = 2)
    // Optically joins arm_tip@(3, 0, 0) at (+1, 0, 0) + 2*(1, 1, 1) -> (6, 2, 2)
    const eastGroup = new THREE.Group();
    eastGroup.position.y = -7.5;
    b.group.add(eastGroup);

    const ledgeE = b.terrain({ name: 'ledgeE', support: 'z+', palette: 'pale', grounded: false, parent: eastGroup });
    const landE = ledgeE.cell(6, 2, 2, { id: 'land_e' });

    const rockE = b.terrain({ name: 'rockE', palette: 'lilac', baseY: -12, parent: eastGroup });
    const eastB = rockE.cell(6, 2, 1, { id: 'east_b' });
    const portalA = rockE.cell(7, 2, 1, { id: 'portal_a' });
    rockE.cell(7, 2, 0, { walkable: false });
    rockE.cell(8, 2, 1, { walkable: false });

    // ---- 3b. West Bell Balcony (y = 3) — Portal A destination when portalMode === 0
    const bellB1 = rock.cell(-2, 3, -2, { id: 'portal_b1', palette: 'pale' });
    const bellSeal = rock.cell(-2, 3, -3, { id: 'bell_seal', palette: 'gold' });
    rock.cell(-3, 3, -2, { walkable: false });
    rock.cell(-2, 3, -4, { walkable: false });

    // ---- 3c. East Spire Balcony (y = 2) — Portal A destination when portalMode === 1
    // Cleanly grounded & spatially clear of both palace_arm and eastGroup
    const spirePortal = rock.cell(6, 2, -2, { id: 'portal_b2', palette: 'pale' });
    const liftSeal = rock.cell(7, 2, -2, { id: 'lift_seal', palette: 'gold' });
    rock.cell(6, 2, -3, { walkable: false });
    rock.cell(7, 2, -3, { walkable: false });

    // ---- 4. North Summit Sanctuary (y = 0 -> 2, aligned directly north of palace_arm step 1)
    const approach = b.terrain({ name: 'approach', palette: 'pale', grounded: false, support: 'z' });
    rock.cell(2, -1, -2, { walkable: false, palette: 'deep' });
    const northB = approach.cell(2, 0, -2, { id: 'north_b' });
    rock.cell(2, -3, -4, { walkable: false, palette: 'deep' }); // lift shaft socket
    const goalCell = rock.cell(2, 2, -5, { id: 'goal', palette: 'pale' });
    rock.cell(2, 2, -6, { walkable: false });
    rock.cell(1, 2, -5, { walkable: false });

    // The summit drawbridge unfolds once both balcony seals are down.
    const sumBridge = new HingedBridge({
      builder: b, id: 'sum_bridge', position: new THREE.Vector3(2, 0, -3),
      axis: 'x', bearing: plum, openAngle: 0, closedAngle: Math.PI / 2, initialOpen: false
    }).attach();
    sumBridge.addTile(0, 0, 0, 'sum_db', gold);

    // Summit Hydraulic Pier at (2, y, -4) carrying Ida from y = 0 up to goal (2, 2, -5)
    const northLift = new Elevator({
      builder: b, id: 'north_lift', lockColor: 0x694a98, lockTrim: 0xffdda0, position: new THREE.Vector3(2, 0, -4),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripAxis: 'y', gripDots: 3,
      handlePalette: 'plum', handleOffset: { x: 0.49, y: -0.52, z: 0, rotY: Math.PI / 2, fixed: true }, handleColor: 0xffd54f
    }).attach();
    northLift.addTile(0, 0, 0, 'north_lift_top', pale, { thickness: 0.34 });
    northLift.group.add(aqueductPierLift({
      shaftDepth: 5.5, pal: plum, accentPal: pale, trimPal: gold
    }));
    northLift.locked = true;

    // --------------------------------------------------- 4-Way Palace Bridge
    // Asymmetric 2-tile radial arm + hub:
    //   arm_c at (0, 0, 0) -> world (2, 0, 0)
    //   arm_tip at (1, 0, 0):
    //     step 0 (0°):   (3, 0, 0)  [East  -> optically meets land_e (6, 2, 2)]
    //     step 1 (90°):  (2, 0, -1) [North -> physically meets north_b (2, 0, -2)]
    //     step 2 (180°): (1, 0, 0)  [West  -> physically meets start (0, 0, 0)]
    //     step 3 (270°): (2, 0, 1)  [South -> physically meets south_a (2, 0, 2)]
    const arm = new Rotator({
      builder: b, id: 'palace_arm', position: new THREE.Vector3(2, 0, 0),
      axis: 'y', steps: 4, initialStep: 2,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
      dialColor: 0x5b4182, trimColor: 0xffd54f
    }).attach();
    arm.addTile(0, 0, 0, 'arm_c', pale);
    arm.addTile(1, 0, 0, 'arm_tip', pale);
    // As the prism carriage withdraws from the south quay, its opposite
    // counterweight lifts a second span. The two halves now cross the lake.
    const g = b.graph;
    const tail = new THREE.Group();
    arm.group.add(tail);
    const returnTile = arm.addTile(-1,0,0,'arm_return',plum,{parent:tail,thickness:.46});
    for (const side of [-1,1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.16,.105,.085),gold.material);
      rail.position.set(-.58,-.54,side*.25);
      tail.add(rail);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.65,8),gold.material);
      pin.position.set(-.31,-1.32,side*.25);
      arm.group.add(pin);
    }
    const spanUp = () => !shuttle.inTransit && Math.abs(shuttle.group.position.x)<.001;
    shuttle.supportsTile = id => id==='arm_return';
    shuttle.onChange = () => {
      tail.position.y = -.78*shuttle.group.position.x;
      returnTile.userData.pickDisabled = !spanUp();
      arm.updateNodes();
      if (spanUp()) g.unblock('arm_return');
      else if (!g.blocked.has('arm_return')) g.block('arm_return');
    };
    shuttle.onChange();
    g.rule(['arm_return','arm_c'],spanUp);
    g.rule([start,'arm_return'],()=>spanUp() && arm.stepIndex===0);
    g.rule(['arm_return',landE],()=>spanUp() && arm.stepIndex===2 && eastRisen);
    g.rule(['arm_return',northB],()=>spanUp() && arm.stepIndex===3);

    // ------------------------------------------------------------- links
    let eastTriggered = false;
    let eastRisen = false;
    let portalMode = 0; // 0 = Gold -> West Bell Balcony, 1 = Violet -> East Spire Balcony
    let bellActivated = false;
    let liftUnlocked = false;
    let summitReady = false;

    let prismReady = false;
    g.rule([start,p1],()=>prismReady);
    g.rule([p1,southA,prismBtn],()=>prismReady && Math.abs(shuttle.group.position.x)<.001 && !shuttle.inTransit);
    g.chain(['arm_c', 'arm_tip']);
    g.rule([southA,seal1],()=>Math.abs(shuttle.group.position.x-2)<.001 && !shuttle.inTransit);
    g.chain([landE, eastB, portalA]);
    g.chain([bellB1, bellSeal]);
    g.chain([spirePortal, liftSeal]);
    g.portal(portalA, bellB1, () => portalMode === 0);
    g.portal(portalA, spirePortal, () => portalMode === 1);

    // Orientation 2 (West, 180°): arm_tip at (1, 0, 0) meets start (0, 0, 0)
    g.rule([start, 'arm_tip'], () => arm.stepIndex === 2);

    // Orientation 3 (South, 270°): arm_tip at (2, 0, 1) meets southA (2, 0, 2)
    g.rule(['arm_tip', southA], () => Math.abs(shuttle.group.position.x-2)<.001 && !shuttle.inTransit && arm.stepIndex === 3);

    // Orientation 0 (East, 0°): arm_tip at (3, 0, 0) optically fuses (+2·(1,1,1)) with land_e (6, 2, 2)
    g.rule(['arm_tip', landE], () => arm.stepIndex === 0 && eastRisen);

    // Orientation 1 (North, 90°): arm_tip at (2, 0, -1) meets north_b (2, 0, -2)
    g.rule(['arm_tip', northB], () => arm.stepIndex === 1);

    // Summit drawbridge + lift (requires both balcony beacons to be lit)
    g.rule([northB, 'sum_db'], () => summitReady && sumBridge.isOpen);
    g.rule(['sum_db', 'north_lift_top'], () => summitReady && sumBridge.isOpen && northLift.index === 0);
    g.rule(['north_lift_top', goalCell], () => summitReady && northLift.index === 1);

    // -------------------------------------------------------------- decor
    const prismProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0xc9a6ff, pal: plum });
    b.decor(prismProp, { x: -1, y: 0, z: 2, w: 0.88, h: 0.65, d: 0.88, name: 'prismProp', parent: prismCourt, soft: true });

    // A single crystal for the bell, two for the spire. The same split is
    // visible on the selector and on the lintel that changes destination.
    const routePrism = (paired=false) => prismRelay({
      colors:[0xffd54f,0xe4ceff], pal:plum, split:true, mode:+paired
    });
    const relayProp = routePrism();
    relayProp.name = 'prismSelector';
    b.decor(relayProp, { x: -2, y: 0, z: 2, w: 0.86, h: 1.02, d: 0.86, name: 'relayProp', parent: prismCourt });

    const sealProp = pressurePlate({ color: 0xffd54f, pal: plum });
    b.decor(sealProp, { x: 2, y: 0, z: 3, w: 0.88, h: 0.2, d: 0.88, name: 'sealProp', soft: true });

    const bellSealProp = pressurePlate({ color: 0xffd54f, pal: plum });
    b.decor(bellSealProp, { x: -2, y: 3, z: -3, w: 0.88, h: 0.2, d: 0.88, name: 'bellSealProp', soft: true });

    const liftSealProp = pressurePlate({ color: 0xc9a6ff, pal: plum });
    b.decor(liftSealProp, { x: 7, y: 2, z: -2, w: 0.88, h: 0.2, d: 0.88, name: 'liftSealProp', soft: true });

    const pDoorA = portalDoor({ color: 0xffd54f, pal: plum, back: 'z-', initialOpen: true });
    b.decor(pDoorA,
      { x: 7, y: 2, z: 1, w: 0.8, h: 1.55, d: 0.8, name: 'pDoorA', parent: eastGroup, soft: true });
    const pDoorB1 = portalDoor({ color: 0xffd54f, pal: plum, back: 'x-', initialOpen: true });
    b.decor(pDoorB1,
      { x: -2, y: 3, z: -2, w: 0.8, h: 1.55, d: 0.8, name: 'pDoorB1', soft: true });
    const pDoorB2 = portalDoor({ color: 0xc9a6ff, pal: plum, back: 'z-', initialOpen: false });
    b.decor(pDoorB2,
      { x: 6, y: 2, z: -2, w: 0.8, h: 1.55, d: 0.8, name: 'pDoorB2', soft: true });
    function keystone(door,paired) {
      const crest = routePrism(paired);
      crest.position.copy(door.userData.intoArch).setY(.93);
      crest.scale.setScalar(.61);
      door.add(crest);
      return crest;
    }
    const portalPrism = keystone(pDoorA,false);
    keystone(pDoorB1,false);
    keystone(pDoorB2,true);

    const altar = goalAltar({ gem: 0xc9a6ff, pal: plum, halo: 0xf3ecff });
    b.decor(altar, { x: 2, y: 2, z: -5, w: 0.9, h: 1.7, d: 0.9, name: 'altar', soft: true });

    b.decor(pillar({ height: 0.9, radius: 0.2, pal: lilac }),
      { x: -2, y: 0, z: -1, w: 0.5, h: 0.9, d: 0.5, name: 'archL' });
    b.decor(pillar({ height: 0.9, radius: 0.2, pal: lilac }),
      { x: 0, y: 0, z: -1, w: 0.5, h: 0.9, d: 0.5, name: 'archR' });
    b.decor(arch({ span: 2.0, spring: 0.6, thick: 0.34, depth: 0.4, pal: pale }),
      { x: -1, y: 0.9, z: -1, w: 2.34, h: 1.77, d: 0.4, name: 'archA' });

    b.decor(dome({ roof: 'crystal', radius: 0.46, height: 1.1, bodyPal: plum, gold: 0xffe0a0 }),
      { x: 8, y: 2, z: 1, w: 0.92, h: 1.6, d: 0.92, name: 'landDome', parent: eastGroup });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }),
      { x: 7, y: 2, z: 0, w: 0.4, h: 0.95, d: 0.4, name: 'lamp1', parent: eastGroup });

    const westLens = opticalLens({ pal: plum, rimColor: 0xffd54f });
    b.decor(westLens,
      { x: -3, y: 3, z: -2, w: 0.9, h: 2.3, d: 0.9, name: 'westLens' });

    const eastLens = opticalLens({ pal: plum, rimColor: 0xc9a6ff });
    b.decor(eastLens,
      { x: 6, y: 2, z: -3, w: 0.9, h: 2.3, d: 0.9, name: 'eastLens' });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }),
      { x: 7, y: 2, z: -3, w: 0.4, h: 0.95, d: 0.4, name: 'lampEastBalcony' });

    b.decor(dome({ roof: 'crystal', radius: 0.46, height: 1.15, bodyPal: plum, gold: 0xffe0a0 }),
      { x: 2, y: 2, z: -6, w: 0.92, h: 1.65, d: 0.92, name: 'summitDome' });
    b.decor(pillar({ height: 1.1, radius: 0.18, pal: pale }),
      { x: 1, y: 2, z: -5, w: 0.45, h: 1.1, d: 0.45, name: 'summitPillar' });

    b.decor(cypress({ height: 1.5, color: 0x7f6fae }),
      { x: -1, y: 0, z: 0, w: 0.6, h: 1.5, d: 0.6, name: 'tree1' });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }),
      { x: 3, y: 0, z: 3, w: 0.4, h: 0.95, d: 0.4, name: 'lampSouth' });

    b.decor(banner({ height: 1.35, color: 0xffd54f, pal: plum }),
      { x: -2, y: 3, z: -4, w: 0.4, h: 1.35, d: 0.4, name: 'westBellBanner' });

    const waterMesh = water({ size: 34, deep: 0x5b4a86, shallow: 0xb9a8e0, opacity: 0.92 });
    waterMesh.position.y = -2.4;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    [[-3, 5, 0xffd54f], [6, 5, 0xc9a6ff], [9, -1, 0xc9a6ff]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xf3ecff, scale: 0.92 }),
        { x: lx, y: -2.38, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l3Lotus_${i}`, soft: true, noFrame: true });
    });

    const activateSeal1 = () => {
      if (eastTriggered) return;
      eastTriggered = true;
      sound.playSwitch();
      if (ctx) {
        if (ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(2, 0.05, 3), 0xffd54f);
        ctx.reframe({ floorY: -0.6, landed: [eastGroup] }, 920);
      }
      new TWEEN.Tween(sealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      new TWEEN.Tween(eastGroup.position)
        .to({ y: 0 }, 880)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          eastRisen = true;
          sound.playRotateSnap();
          ledgeE.syncNodes();
          rockE.syncNodes();
          b.graph.refresh();
          if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(6, 2.05, 2), 0xffd54f);
        })
        .start();
    };

    const togglePortalRouter = () => {
      if (!bellActivated) return;
      portalMode = portalMode === 0 ? 1 : 0;
      prismProp.userData.setState(portalMode === 1);
      relayProp.userData.setMode(portalMode);
      portalPrism.userData.setMode(portalMode);
      const col = portalMode === 0 ? 0xffd54f : 0xc9a6ff;
      pDoorA.userData.setColor(col);
      pDoorB1.userData.setActive(portalMode === 0);
      pDoorB2.userData.setActive(portalMode === 1);
      sound.playPrismShift();
      g.refresh();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(-1, 0.08, 2), col);
        ctx.spawnPulse(portalMode === 0 ? new THREE.Vector3(-2, 3.08, -2) : new THREE.Vector3(6, 2.08, -2), col);
      }
    };

    const checkSummitBeacons = () => {
      if (summitReady || !bellActivated || !liftUnlocked) return;
      summitReady = true;
      sumBridge.setOpen(true, 760, () => {
        northLift.locked = false;
        if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(2, 0.08, -3), 0xffd54f);
      });
      if (ctx) {
        ctx.shiftAtmosphere({ skyTop: '#e2d4f8', skyBottom: '#a68ed9', haze: '#c6b3ec', hazeAmount: 0.2 });
        ctx.reframe({ floorY: -0.6 }, 850);
      }
      g.refresh();
    };

    const activateBellSeal = () => {
      if (bellActivated) return;
      bellActivated = true;
      ctx?.reframe({ floorY: -.6, landed: [prismCourt] }, 900);
      new TWEEN.Tween(prismCourt.position)
        .to({ y: 0 }, 840)
        .easing(TWEEN.Easing.Cubic.InOut)
        .onComplete(() => {
          prismBank.syncNodes();
          prismReady = true;
          shuttle.locked = false;
          g.refresh();
          sound.playRotateSnap();
        }).start();
      sound.playSwitch();
      westLens.userData.light();
      new TWEEN.Tween(bellSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(-2, 3.08, -3), 0xffd54f);
      }
      checkSummitBeacons();
    };

    const activateLiftSeal = () => {
      if (liftUnlocked) return;
      liftUnlocked = true;
      sound.playSwitch();
      eastLens.userData.light();
      new TWEEN.Tween(liftSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(7, 2.08, -2), 0xc9a6ff);
      }
      checkSummitBeacons();
    };

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },
      puzzleState: () => [eastRisen,portalMode,bellActivated,liftUnlocked,summitReady,prismReady],
      onEnterNode(id) {
        if (id === 'seal_1') activateSeal1();
        else if (id === 'prism_btn') togglePortalRouter();
        else if (id === 'bell_seal') activateBellSeal();
        else if (id === 'lift_seal') activateLiftSeal();
      }
    };
  }
};
