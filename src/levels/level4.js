// Level 4 · 天秤配重 — The Counterweight Towers
// Two 3-stop stone elevators (lift_a and lift_b, y ∈ [0, 2, 4]) are coupled
// as an inverse counterweight balance (y_a + y_b = 4):
// The east shrine raises the west belfry. The clutch seats A at the belfry
// and transfers control to B and the summit arm. The clutch also lowers the final keystone.

import {
  dome, minaret, pillar, lantern, pressurePlate, toggleCrystal, goalAltar, cypress, banner, water, towerFoot, arch,
  couplingCollar, lotusBeacon, opticalMarker
} from '../core/props.js';
import { orbitControl } from '../core/orbitControls.js';
import { Elevator, Rotator, coupleElevators } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level4 = {
  id: 4,
  title: '第四章 · 衡塔',
  subtitle: 'The Spire',
  description: '一端升起，另一端沉入影中；旋动高塔，虚空亦成台阶。',
  theme: {
    grip: 'barrel',
    masonry: 'sandstone', shadow: 0x7f3d39, breeze: 1.18,
    skyTop: '#fdeee2', skyBottom: '#f3c9a8', accent: '#c9663f',
    haze: '#f7dcc6', hazeAmount: 0.15
  },
  ambientFreq: 155.56,
  ambientMode: 'suspended',

  build(b, ctx) {
    b.pal('clay', 0xd9a183, { top: 0xf6d6c0, lit: 0xd9a183, shade: 0xb37e62, core: 0x8d5f47 });
    b.pal('sand', 0xe8d2b0, { top: 0xfdf3e0, lit: 0xe8d2b0, shade: 0xc3a883, core: 0x9c8464 });
    b.pal('rust', 0xc0603c, { top: 0xe89a72, lit: 0xc0603c, shade: 0x9a4a2c, core: 0x71351e });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deep', 0xbf9678, { top: 0xdcb99c, lit: 0xbf9678, shade: 0x9c775c, core: 0x775942 });

    const clay = b.get('clay'), rust = b.get('rust'), gold = b.get('gold');

    const rock = b.terrain({ name: 'rock', palette: 'sand', baseY: -8 });

    // ---- 1. Ground Entry (View 1: floating start (-2, 2, 4) -> lower dock a (1, 0, 2))
    const entryTerrain = b.terrain({ name: 'entry', support: 'x', palette: 'clay', grounded: false });
    const start = entryTerrain.cell(-2, 2, 5, { id: 'start' });
    const entryOpt = entryTerrain.cell(-2, 2, 4, { id: 'entry_opt', palette: 'gold' });
    entryTerrain.cell(-2, 2, 6, { walkable: false });

    const a = rock.cell(1, 0, 2, { id: 'a' });
    const bb = rock.cell(2, 0, 2, { id: 'b' });
    rock.cell(1, 0, 1, { walkable: false });

    // ---- 2. Run the middle walk around the outside of the shafts. The inner bend
    // projected exactly onto the summit arm in the final view.
    const landing = b.terrain({ name:'landing', palette:'sand', grounded:false, support:'x' });
    // Leave the shaft corners exposed as the car descends past the gallery.
    landing.group.scale.z = .76;
    landing.group.position.z = 2 * (1 - landing.group.scale.z);
    const m1 = landing.cell(4, 2, 2, { id: 'm1' });
    // Offset the east shaft so it clears the west grip in the reverse view.
    const arcadeA = rock.cell(5, 2, 2, { id: 'arcade_a' });
    const m2 = rock.cell(6, 2, 2, { id: 'm2' });
    const walk = rock.cell(6, 2, 1, { id: 'arcade_walk' });
    const m3 = rock.cell(6, 2, 0, { id: 'm3' });
    rock.cell(2, 2, 0, { walkable: false });

    // ---- 3. Floating East Shrine (View 0: lift_b (6, 2, -1) -> east_opt (9, 4, 1))
    const eastShrine = b.terrain({ name: 'eastShrine', support: 'x', palette: 'clay', grounded: false });
    const eastOpt = eastShrine.cell(9, 4, 1, { id: 'east_opt', palette: 'gold' });
    const eastSeal = eastShrine.cell(10, 4, 1, { id: 'east_seal', palette: 'gold' });
    eastShrine.cell(10, 4, 0, { walkable: false });

    // Upper West Belfry (y = 4, over the middle courtyard) holding the Clutch Toggle Crystal
    const belfryGroup = new THREE.Group();
    belfryGroup.position.y = -9;
    b.group.add(belfryGroup);
    const belfryTerrain = b.terrain({ name: 'belfry', support: 'x', palette: 'clay', grounded: false, parent: belfryGroup });
    const bellPier = b.terrain({ name: 'bellPier', palette: 'clay', baseY: -8, parent: belfryGroup });
    bellPier.cell(2, 3, 1, { walkable: false });
    const belf1 = belfryTerrain.cell(3, 4, 1, { id: 'belf_1' });
    const clutchTile = belfryTerrain.cell(2, 4, 1, { id: 'clutch_tile', palette: 'gold' });

    // Sunken Golden Keystone at (6, 4, -2) that rises when east_seal is pressed
    const keyGroup = new THREE.Group();
    keyGroup.position.y = 1.85; // The retracted tower becomes the crossing.
    b.group.add(keyGroup);
    const keyTerrain = b.terrain({ name: 'key', palette: 'gold', baseY: -12, parent: keyGroup });
    // Recess the lateral moulding so the diagonal view along the lift
    // clears the cornice throughout the ascent. Keep the dock full-depth.
    keyTerrain.group.scale.x=.78;
    keyTerrain.group.position.x=6*(1-keyTerrain.group.scale.x);
    const keystone = keyTerrain.cell(6, 4, -2, { id: 'keystone' });
    b.graph.block(keystone);

    // ---- 4. Top Terrace (y = 4, z = -6) beyond top_arm at (6, 4, -4)
    rock.cell(6, 3, -4, { walkable: false, palette: 'clay' }); // support pier for top_arm
    const t1 = rock.cell(6, 4, -6, { id: 't1' });

    // Floating Non-Euclidean Crown Spire (y = 6): fuses optically with t1 (6, 4, -6) at 270° View 3!
    const spire = b.terrain({ name: 'spire', support: 'z', palette: 'clay', grounded: false });
    const goalOpt = spire.cell(8, 6, -9, { id: 'goal_opt', palette: 'gold' });
    const goalCell = spire.cell(8, 6, -10, { id: 'goal', palette: 'gold' });
    spire.cell(7, 6, -10, { walkable: false });
    spire.cell(9, 6, -10, { walkable: false });
    spire.cell(8, 6, -11, { walkable: false });
    rock.cell(8, 5, -10, { walkable: false, palette: 'clay' });

    // Ground entry bastion (-2, 2, 6) & east shrine bastion (10, 4, 1) for grounded corner pilasters
    rock.cell(-2, 1, 6, { walkable: false, palette: 'clay' });
    rock.cell(10, 3, 1, { walkable: false, palette: 'clay' });
    // Background skyline
    const sky = b.terrain({ name: 'sky', palette: 'deep', baseY: -11 });
    sky.cell(1, 3, -3, { walkable: false });
    sky.cell(-3, 2, -2, { walkable: false });

    // ------------------------------------------------------------- Coupled Lifts
    const liftA = new Elevator({
      builder: b, id: 'lift_a', position: new THREE.Vector3(3, 0, 2),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      gripStyle: 'dots', gripDots: 3,
      handlePalette: 'rust', handleOffset: { x: 0, y: -.38, z: .54 }, handleColor: 0xffd54f
    }).attach();
    liftA.addTile(0, 0, 0, 'lift_a_top', gold, { thickness: 0.34, w:.96, d:.96 });

    // The return crossing is next to a false join in the same view.
    // Two stone inlays form one lozenge only at the correct height
    // and projection. They travel with the actual slabs, even mid-drag.
    function splitInlay(parent,x,y,z,side) {
      const piece = new THREE.Group();
      piece.position.set(x+side*.463,y+.018,z);
      piece.rotation.x = -Math.PI/2;
      const stone = new THREE.Shape();
      stone.moveTo(0,-.34);
      stone.lineTo(-side*.34,0);
      stone.lineTo(0,.34);
      stone.lineTo(0,.17);
      stone.lineTo(-side*.17,0);
      stone.lineTo(0,-.17);
      stone.closePath();
      piece.add(new THREE.Mesh(new THREE.ShapeGeometry(stone),new THREE.MeshBasicMaterial({color:0x884432})));
      piece.visible = false;
      parent.add(piece);
      return piece;
    }
    // Teach the split stone at the entrance, before the same joint
    // reappears on the high return crossing.
    splitInlay(b.group,-2,2,4,1).visible=true;
    splitInlay(b.group,1,0,2,-1).visible=true;
    const returnInlays = [splitInlay(liftA.group,0,0,0,1),splitInlay(b.group,6,2,0,-1)];

    const liftB = new Elevator({
      builder: b, id: 'lift_b', lockColor: 0x9a4a2c, lockTrim: 0xffdda0, position: new THREE.Vector3(6, 4, -1),
      axis: 'y', positions: [2, 4], initialIndex: 1,
      gripStyle: 'dots', gripDots: 3,
      handlePalette: 'rust', handleOffset: { x: .51, y: -.34, z: .49, rotY: Math.PI/4 }, handleColor: 0xffd54f
    }).attach();
    liftB.locked = true;
    liftB.addTile(0, 0, 0, 'lift_b_top', gold, { thickness: 0.34, w:.96, d:.96 });

    // Two matching fluted pistons with an octagonal capital beneath a square deck.
    const [collarA, collarB] = [liftA, liftB].map(lift => {
      const shaft = new THREE.Group();
      shaft.userData.rigidParts = true;
      lift.group.add(shaft);
      function course(top, bottom, h, y, pal) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,h,8),pal.material);
        ring.rotation.y = Math.PI / 8;
        ring.position.y = y;
        shaft.add(ring);
      }
      course(.514,.514,.08,-.444,gold);
      course(.495,.38,.26,-.614,clay);
      const collar = couplingCollar({radius:.407});
      collar.rotation.y = Math.PI / 8;
      collar.position.y = -.79;
      lift.group.add(collar);
      course(.356,.356,9,-5.33,rust);
      for (let i=0;i<8;i++) {
        const a = i*Math.PI/4;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(.065,8.96,.039),clay.material);
        rib.rotation.y = a;
        rib.position.set(.335*Math.sin(a),-5.33,.335*Math.cos(a));
        shaft.add(rib);
      }
      return collar;
    });

    // Summit Rotator at (6, 4, -4) — locked until clutch is released
    const topArm = new Rotator({
      builder: b, id: 'top_arm', lockColor: 0x9a4a2c, lockTrim: 0xffdda0, position: new THREE.Vector3(6, 4, -4),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
      dialColor: 0x9a4a2c, trimColor: 0xffd54f,
      noRiderMove: true
    }).attach();
    topArm.addTile(-1, 0, 0, 'top_w', rust);
    topArm.addTile(0, 0, 0, 'top_c', rust);
    topArm.addTile(1, 0, 0, 'top_e', rust);
    topArm.locked = true;
    topArm.updateNodes();

    let coupled = true;
    coupleElevators(liftA, liftB, { inverse: true, isEnabled: () => coupled });

    // ------------------------------------------------------------- links
    let sealTriggered = false;
    let sealPressed = false;
    let keyRaised = false;

    const g = b.graph;
    g.chain([start, entryOpt]);
    g.chain([a, bb]);
    g.chain([m1, arcadeA, m2, walk, m3]);
    g.chain([eastOpt, eastSeal]);
    g.chain([belf1, clutchTile]);
    g.chain(['top_w', 'top_c', 'top_e']);
    g.chain([goalOpt, goalCell]);

    // View 1 (sx = -1, sz = +1): a (1,0,2) + (-1,0,0) + 2*(-1,+1,+1) = (-2,2,4) = entry_opt
    g.rule([entryOpt, a], () => ctx.getViewIndex() === 1);
    g.rule([bb, 'lift_a_top'], () => liftA.index === 0);
    // From the reverse view the high west lift projects exactly one tile
    // before the end of the arcade. Drop the seam as soon as the lift moves.
    g.rule(['lift_a_top', m3], () => liftA.index === 2 && ctx.getViewIndex() === 1);
    g.rule(['lift_a_top', m1], () => liftA.index === 1);
    g.rule(['lift_a_top', belf1], () => sealPressed && liftA.index === 2);
    g.rule([m3, 'lift_b_top'], () => liftB.value === 2);
    // View 0 (sx = +1, sz = +1): lift_b_top (6,2,-1) + (+1,0,0) + 2*(+1,+1,+1) = (9,4,1) = east_opt
    g.rule(['lift_b_top', eastOpt], () => liftB.value === 2 && ctx.getViewIndex() === 0);
    g.rule(['lift_b_top', keystone], () => liftB.index === 2 && keyRaised);

    // top_arm at N-S (step 1 or 3) connects keystone (6,4,-2) <-> t1 (6,4,-6)
    g.rule([keystone, 'top_w'], () => topArm.stepIndex === 1 && keyRaised);
    g.rule(['top_e', t1], () => topArm.stepIndex === 1);
    g.rule([keystone, 'top_e'], () => topArm.stepIndex === 3 && keyRaised);
    g.rule(['top_w', t1], () => topArm.stepIndex === 3);

    // View 3 (sx = +1, sz = -1): t1 (6,4,-6) + (0,0,-1) + 2*(+1,+1,-1) = (8,6,-9) = goal_opt
    g.rule([t1, goalOpt], () => ctx.getViewIndex() === 3);

    // -------------------------------------------------------------- decor
    const sealProp = pressurePlate({ color: 0xc9663f, pal: gold });
    b.decor(sealProp, { x: 10, y: 4, z: 1, w: 0.88, h: 0.2, d: 0.88, name: 'sealProp', soft: true });

    const clutchProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0x52e0d4, pal: rust });
    b.decor(clutchProp, { x: 2, y: 4, z: 1, w: 0.88, h: 0.65, d: 0.88, name: 'clutchProp', parent: belfryGroup, soft: true });

    const altar = goalAltar({ gem: 0xffc061, pal: rust, halo: 0xfff0d8 });
    b.decor(altar, { x: 8, y: 6, z: -10, w: 0.9, h: 1.7, d: 0.9, name: 'altar', soft: true });

    b.decor(dome({ roof: 'bell', radius: 0.44, height: 1.05, bodyPal: rust, gold: 0xffe0a0 }),
      { x: 2, y: 2, z: 0, w: 0.9, h: 1.55, d: 0.9, name: 'colDome' });
    b.decor(pillar({ height: 1.1, radius: 0.18, pal: clay }),
      { x: 10, y: 4, z: 0, w: 0.46, h: 1.1, d: 0.46, name: 'eastPillar' });

    b.decor(dome({ roof: 'bell', radius: 0.48, height: 1.2, bodyPal: rust, gold: 0xffe0a0 }),
      { x: 1, y: 3, z: -3, w: 0.96, h: 1.7, d: 0.96, name: 'skyDome', noFrame: true });
    b.decor(minaret({ height: 1.4, radius: 0.24, pal: rust, gold: 0xffd98a }),
      { x: -3, y: 2, z: -2, w: 0.65, h: 2.0, d: 0.65, name: 'skySpire', noFrame: true });

    b.decor(banner({ height: 1.5, color: 0xe07a4f, pal: clay }),
      { x: 7, y: 6, z: -10, w: 0.4, h: 1.5, d: 0.4, name: 'banner2' });
    b.decor(cypress({ height: 1.45, color: 0x8aa06a }),
      { x: -2, y: 2, z: 6, w: 0.6, h: 1.45, d: 0.6, name: 'tree1' });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }),
      { x: 8, y: 6, z: -11, w: 0.4, h: 0.95, d: 0.4, name: 'lamp1' });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }),
      { x: 1, y: 0, z: 1, w: 0.4, h: 0.95, d: 0.4, name: 'lamp2' });

    [[-2, 2, 4], [1, 0, 2], [9, 4, 1], [6, 4, -6], [8, 6, -9]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l4Opt_${i}`, soft: true });
    });

    const waterMesh = water({ size: 34, deep: 0x3f8f92, shallow: 0xa8ded2, opacity: 0.9 });
    waterMesh.position.y = -3.4;
    // Compression arches tie the far abutments to the turning island.
    // No flat parapet on top: the optical path is several storeys above.
    function flyingArch(x,z,ex,ez,spring,rise) {
      const span = Math.hypot(ex-x,ez-z);
      const rib = arch({span,spring,thick:.61,depth:.82,pal:clay});
      rib.scale.y = rise / (spring + span/2 + .305);
      rib.position.set((x+ex)/2,-3.52,(z+ez)/2);
      rib.rotation.y = Math.atan2(z-ez,ex-x);
      b.group.add(rib);
      const wedge = new THREE.Mesh(new THREE.CylinderGeometry(.44,.3,.48,4),rust.material);
      wedge.rotation.y = Math.PI/4;
      wedge.scale.z = 1.6;
      wedge.position.y = spring + span/2;
      rib.add(wedge);
    }
    flyingArch(8,-10,6,-6,1.5,4.15);
    flyingArch(-2,6,-2.5,2,.68,2.48);
    flyingArch(-2.5,2,-3,-2,.68,2.48);
    towerFoot(b.group,-2.5,waterMesh.position.y,2,rust,gold,.81);
    // A splayed corbel under each cantilevered sanctuary.
    for (const [x,y,z] of [[-2,1,6],[10,3,1],[8,5,-10]]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.02,.56,1.16,8),rust.material);
      cap.position.set(x,y-.58,z);
      cap.rotation.y = Math.PI/8;
      const fillet = new THREE.Mesh(new THREE.CylinderGeometry(.96,.92,.095,8),gold.material);
      fillet.rotation.y = Math.PI/8;
      fillet.position.set(x,y-.21,z);
      b.group.add(cap,fillet);
    }
    for (const [x,z] of [[-2,6],[10,1],[8,-10],[-3,-2]]) {
      towerFoot(b.group, x, waterMesh.position.y, z, rust, gold);
    }
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);
    const compass = orbitControl({
      style: 'plinth_band',
      radius: 6.35,
      color: 0xffde7a,
      accent: 0xc9663f,
      stoneColor: 0x5c3928
    });
    compass.position.set(3.8, -2.55, 0.2);
    b.group.add(compass);

    [[-3.8, 5, 0xffd54f], [8, 3, 0xffb74d], [8, -3, 0xffe0a0]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xfff3e6, scale: 0.95 }),
        { x: lx, y: -3.38, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l4Lotus_${i}`, soft: true, noFrame: true });
    });

    const activateSeal = () => {
      if (sealTriggered) return;
      sealTriggered = true;
      sound.playSwitch();
      if (ctx) {
        if (ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(10, 4.06, 1), 0xc9663f);
        ctx.reframe({ floorY: -0.6, padding: 1.07, landed: [keyGroup, belfryGroup] }, 920);
      }
      new TWEEN.Tween(sealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      new TWEEN.Tween(belfryGroup.position)
        .to({ y: 0 }, 850)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(() => {
          sound.playRotateSnap();
          // The rising belfry opens the second stroke. Preserve both
          // physical heights while extending the two opposite rails.
          liftA.positions.push(4);
          liftB.positions.unshift(0);
          liftB.index++;
          sealPressed = true;
          for (const half of returnInlays) half.visible = true;
          belfryTerrain.syncNodes();
          bellPier.syncNodes();
          b.graph.refresh();
        })
        .start();
    };

    const releaseClutch = () => {
      if (!coupled) return;
      coupled = false;
      // Recall a lift sent away from the belfry before the clutch was pressed.
      // With A parked, the optical crossing is the only way back to B.
      if (liftA.index !== 2) liftA.step(2-liftA.index);
      liftA.locked = true;
      liftB.locked = coupled;
      clutchProp.userData.setState(!coupled);
      collarA.userData.setCoupled(coupled);
      collarB.userData.setCoupled(coupled);
      sound.playToggle(!coupled);
      new TWEEN.Tween(keyGroup.position).to({y:0},850)
        .easing(TWEEN.Easing.Cubic.Out)
        .onComplete(()=>{
          keyRaised=true;
          g.unblock(keystone);
          keyTerrain.syncNodes();
          topArm.locked=false;
          g.refresh();
          sound.playRotateSnap();
        }).start();
      g.refresh();
      ctx?.shiftAtmosphere({ skyTop: '#fce2cf', skyBottom: '#ebad84', haze: '#f4c5a3', hazeAmount: 0.17 });
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(2, 4.06, 1), coupled ? 0xffd54f : 0x52e0d4);
      }
    };

    const handleViews = { lift_a:[0,1], lift_b:[0,3], top_arm:[0,3] };
    for (const m of b.mechanisms) m.handleViews = handleViews[m.id];
    return {
      rotatable: true,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6, padding: 1.07 },
      puzzleState: () => [sealPressed,coupled,keyRaised],
      onEnterNode(id) {
        if (id === 'east_seal') activateSeal();
        else if (id === 'clutch_tile') releaseClutch();
      }
    };
  }
};
