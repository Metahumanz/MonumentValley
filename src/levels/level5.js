// Level 5 · 潘洛斯迷城 — The Escher Labyrinth
// Two-act Escher labyrinth combining Penrose optical illusions, portals, and
// counter-rotating clockwork gears:
//   Act I (外城潘洛斯): Turn the Penrose Rotator, enter the West Bell Tower via
//     the portal to lower the Golden Keystone, then cross the optical seam to
//     enter the Clockwork Vault!
//   Act II (内城齿轮迷宫): Two counter-rotating coupled gears (gear_a & gear_b)
//     turn in opposite directions. Align them to reach the Clutch Crystal,
//     decouple the gears & unfold the optical landing, then ride gear_b as a
//     turntable and cross the optical sky-seam to the Summit Altar!

import {
  dome, minaret, pillar, lantern, pressurePlate, toggleCrystal,
  portalDoor, goalAltar, cypress, banner, water, towerFoot, gearRing, lotusBeacon,
  waterfallRibbon, windmillSail, opticalMarker
} from '../core/props.js';
import { orbitControl } from '../core/orbitControls.js';
import { Rotator, coupleRotators } from '../mechanisms.js';
import { sound } from '../audio.js';

// The two bridge shafts are four tiles apart. Two idlers between them
// give three meshes and therefore opposite rotation at the far end.
function vaultDrive(parent, gold, stone) {
  const train = new THREE.Group();
  train.position.set(3.75,-1.59,0);
  train.name = 'vaultDrive';
  const hinge = new THREE.Group();
  hinge.name = 'clutchHinge';
  hinge.position.y = -.77;
  train.add(hinge);
  const cradle = new THREE.Group();
  cradle.name = 'idlerCradle';
  cradle.position.y = -hinge.position.y;
  hinge.add(cradle);
  parent.add(train);

  // Ten tapered teeth on a pitch circle of radius 2/3. Cut out the
  // wheel between the spokes so the direction is readable in silhouette.
  const outline = [];
  const pitch = Math.PI/5;
  for (let i=0; i<10; i++) {
    for (const [a,r] of [[-.17,.593],[-.095,.736],[.095,.736],[.17,.593]]) {
      const angle = i*pitch+a;
      outline.push(new THREE.Vector2(r*Math.cos(angle),r*Math.sin(angle)));
    }
  }
  const shape = new THREE.Shape(outline);
  shape.closePath();
  for (let i=0; i<5; i++) {
    const cut = new THREE.Path();
    const a=i*pitch*2;
    cut.absarc(0,0,.477,a+.115,a+pitch*2-.115,false);
    cut.absarc(0,0,.174,a+pitch*2-.28,a+.28,true);
    cut.closePath();
    shape.holes.push(cut);
  }
  const cog = new THREE.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:false,curveSegments:4})
    .translate(0,0,-.05).rotateY(Math.PI/2);
  const axle = new THREE.CylinderGeometry(.105,.105,.405,8).rotateZ(Math.PI/2);
  const wheels = [];
  for (let i=0; i<4; i++) {
    const host = i===1 || i===2 ? cradle : train;
    const wheel = new THREE.Mesh(cog,gold.material);
    const pin = new THREE.Mesh(axle,stone.material);
    wheel.name = 'cog'+i;
    wheel.position.z = 2-i*4/3;
    pin.position.set(-.09,0,wheel.position.z);
    host.add(wheel,pin);
    wheels.push(wheel);
  }
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(.45,.18,.28),stone.material);
  shoe.position.set(-.05,hinge.position.y,0);
  train.add(shoe);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(.14,.79,.185),stone.material);
  lever.position.set(-.165,-.38,0);
  cradle.add(lever);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(.19,.21,1.6),stone.material);
  bar.position.x=-.165;
  cradle.add(bar);

  return {
    turn(a,b,coupled) {
      wheels[0].rotation.x=a;
      wheels[3].rotation.x=b+pitch/2;
      if (coupled) {
        wheels[1].rotation.x=pitch/2-a;
        wheels[2].rotation.x=a;
      }
    },
    tread(i) {
      const disk=new THREE.Mesh(new THREE.CylinderGeometry(.54,.54,.12,24).rotateZ(Math.PI/2),stone.material);
      disk.position.x=.012;
      wheels[i].add(disk);
      return disk;
    },
    release(land) {
      // Pull the idlers out of mesh before folding them onto the drum.
      new TWEEN.Tween({t:0}).to({t:1},380)
        .onUpdate(({t})=>{
          hinge.position.x=.15*THREE.MathUtils.smoothstep(t,0,.32);
          hinge.rotation.z=-Math.PI/2*THREE.MathUtils.smoothstep(t,.32,1);
        }).onComplete(()=>{
          const starts=wheels.slice(1,3).map(w=>{
            parent.attach(w);
            return w.position.clone();
          });
          new TWEEN.Tween({u:0}).to({u:1},780).onUpdate(({u})=>{
            const slide=THREE.MathUtils.smoothstep(u,0,.72);
            const rise=THREE.MathUtils.smoothstep(u,.43,1);
            starts.forEach((p,i)=>{
              const w=wheels[i+1];
              w.position.set(THREE.MathUtils.lerp(p.x,5+i,slide),
                THREE.MathUtils.lerp(p.y,-.034,rise),THREE.MathUtils.lerp(p.z,-2,slide));
              w.scale.setScalar(1-.33*slide);
            });
          }).onComplete(land).start();
        }).start();
    }
  };
}

export const level5 = {
  id: 5,
  title: '第五章 · 迷城',
  subtitle: 'The Labyrinth',
  description: '齿轮分离，两条路在高台交汇。',
  theme: {
    grip: 'cog',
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

    const moss = b.get('moss'), jade = b.get('jade'), gold = b.get('gold');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12 });
    const rock = b.terrain({ name: 'rock', palette: 'ivory', baseY: -9, act: 1 });

    // ---- 1. Lower Gallery (y = 0) -> View 3 (270°) optical stair onto mid_a (3, 2, -1)
    const start = rock.cell(1, 0, 3, { id: 'start' });
    const c = rock.cell(1, 0, 2, { id: 'c', palette: 'gold' });
    rock.cell(-1, 0, 3, { walkable: false });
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
    keyGroup.position.y = 1.85; // The retracted tower becomes the crossing.
    act1.group.add(keyGroup);
    const keyTerrain = b.terrain({ name: 'key', palette: 'gold', baseY: -12, parent: keyGroup, act: 1 });
    const keystone = keyTerrain.cell(7, 4, -4, { id: 'keystone' });

    const stairHigh = rock.stairs(7, 5, -5, 'z+', 1, { palette: 'moss' });
    // Finish the climb before turning into the doorway.
    const landing = rock.cell(7, 5, -6, { id: 'upper_landing', palette: 'moss' });
    const actPortal = rock.cell(8, 5, -6, { id: 'act_portal' });
    rock.cell(9, 5, -6, { walkable: false });
    rock.cell(8, 5, -7, { walkable: false });

    const sky1 = b.terrain({ name: 'sky1', palette: 'deep', baseY: -12, act: 1 });
    sky1.cell(1, 3, -8, { walkable: false });
    sky1.cell(-3, 3, 0, { walkable: false });

    const arm = new Rotator({
      builder: b, id: 'penrose_arm', position: new THREE.Vector3(3, 2, -4),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
      dialColor: 0x3a6d5b, trimColor: 0xffd54f,
      act: 1
    }).attach(act1.group);
    arm.addTile(-1, 0, 0, 'arm_w', moss);
    arm.addTile(0, 0, 0, 'arm_c', moss);
    arm.addTile(1, 0, 0, 'arm_e', moss);
    arm.updateNodes();

    // The keystone starts above the crossing and cannot receive input until it docks.
    keyGroup.userData.pickDisabled = true;
    g.block(keystone);
    let keystoneTriggered = false;
    let keystoneUp = false;
    g.chain([start, c]);
    g.chain([midA, midB]);
    g.chain(['arm_w', 'arm_c', 'arm_e']);
    g.portal(portalA, portalB);
    g.chain([portalB, bellWalk, bellSeal]);
    g.chain([upperA, upperB]);
    g.chain([stairHigh[0], landing, actPortal]);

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
    b.decor(portalDoor({ color: 0xffd54f, pal: jade, back: 'x+' }),
      { x: 8, y: 5, z: -6, w: 0.8, h: 0.95, d: 0.8, name: 'actDoor', soft: true, act: 1 });

    const sealProp = pressurePlate({ color: 0x2f7d5c, pal: gold });
    b.decor(sealProp, { x: -1, y: 4, z: -5, w: 0.88, h: 0.2, d: 0.88, name: 'sealProp', soft: true, act: 1 });

    b.decor(dome({ roof: 'turbine', radius: 0.46, height: 1.15, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -1, y: 4, z: -6, w: 0.92, h: 1.65, d: 0.92, name: 'bellDome', act: 1 });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.5 }),
      { x: -2, y: 4, z: -4, w: 0.4, h: 0.95, d: 0.4, name: 'bellLamp', act: 1 });
    b.decor(dome({ roof: 'turbine', radius: 0.48, height: 1.25, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 1, y: 3, z: -8, w: 0.96, h: 1.75, d: 0.96, name: 'skyDome', noFrame: true, act: 1 });
    b.decor(minaret({ height: 1.55, radius: 0.24, pal: jade, gold: 0xffd98a }),
      { x: -3, y: 3, z: 0, w: 0.65, h: 2.1, d: 0.65, name: 'skySpire', noFrame: true, act: 1 });
    b.decor(dome({ roof: 'turbine', radius: 0.44, height: 1.05, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 9, y: 5, z: -6, w: 0.9, h: 1.55, d: 0.9, name: 'topDome', act: 1 });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.45 }),
      { x: 8, y: 5, z: -7, w: 0.4, h: 0.9, d: 0.4, name: 'summitLampR', act: 1 });
    b.decor(cypress({ height: 1.25, color: 0x74a37f }),
      { x: -1, y: 0, z: 3, w: 0.55, h: 1.25, d: 0.55, name: 'tree2', act: 1 });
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

    const compass1 = orbitControl({ style: 'capstan_crank', radius: 6.2, color: 0xe8b44a, accent: 0x4f8f78, stoneColor: 0x3a6d5b });
    compass1.position.set(3.2, -3.05, -1.6);
    act1.group.add(compass1);

    [[-3, 4, 0x9fe8c2], [1.5, 5.2, 0xffd54f], [10, -2, 0x9fe8c2]].forEach(([lx, lz, col], i) => {
      b.decor(lotusBeacon({ color: col, petalColor: 0xeefaf3, scale: 0.92 }),
        { x: lx, y: -3.58, z: lz, w: 0.7, h: 0.35, d: 0.7, name: `l5Lotus1_${i}`, soft: true, noFrame: true, act: 1 });
    });

    b.decor(waterfallRibbon({ height: 7.6, width: 0.56, color: 0x76d6ca, foam: 0xf4fffd }),
      { x: 7.0, y: 4.0, z: -2.42, w: 0.56, h: 7.6, d: 0.16, name: 'a1CliffFall', soft: true, noFrame: true, act: 1 });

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

    // Upper Escher Terrace (y = 2) -> View 0 (0°) Optical Sanctuary (y = 4)
    const a2Top = vault.cell(9, 2, -3, { id: 'a2_top', palette: 'moss' });
    const escher = b.terrain({ name: 'escher', support: 'x', palette: 'moss', grounded: false, act: 2 });
    const escherOpt = escher.cell(12, 4, -1, { id: 'escher_opt', palette: 'gold' });
    const goalCell = escher.cell(13, 4, -1, { id: 'goal', palette: 'gold' });
    escher.cell(13, 4, -2, { walkable: false });
    escher.cell(14, 4, -1, { walkable: false });
    vault.cell(13, 3, -1, { walkable: false, palette: 'moss' });
    towerFoot(act2.group, 13, -3.4, -1, jade, b.get('gold'));

    const sky2 = b.terrain({ name: 'sky2', palette: 'deep', baseY: -12, act: 2 });
    sky2.cell(-2, 2, -5, { walkable: false });

    // Coupled Clockwork Rotators (gear_a & gear_b, ratio: -1)
    const gearA = new Rotator({
      builder: b, id: 'gear_a', position: new THREE.Vector3(3, 0, 2),
      axis: 'y', steps: 4, initialStep: 3,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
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
      axis: 'y', steps: 4, initialStep: 3,
      dial: true, dialPos: new THREE.Vector3(.47, -.39, .47),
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

    // Only the odd phase raises the north optical landing.
    const makeDeck = (name, id, x, y, z, palName) => {
      const drop = 1.6;
      const parent = new THREE.Group();
      act2.group.add(parent);
      const deck = b.terrain({ name, palette: palName, act: 2, parent, grounded: false, support: 'x' });
      deck.cell(x, y, z, { id });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 8), gold.material);
      shaft.position.set(x, y - 1.35, z);
      parent.add(shaft);
      b.decor(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 8), jade.material),
        { x, y: -0.9, z, w: 0.4, h: 0.24, d: 0.4, name: `${name}_guide`, soft: true, noFrame: true, act: 2 });
      let up = false;
      const move = (amount, settled) => {
        const clamped = THREE.MathUtils.clamp(amount, 0, 1);
        parent.position.y = drop * (clamped - 1);
        const docked = settled && clamped > 0.99999;
        if (up !== docked) {
          up = docked;
          if (up) g.unblock(id);
          else g.block(id);
        }
        deck.syncNodes();
      };
      g.block(id);
      return { id, move };
    };

    const optDeck = makeDeck('opt_deck', 'a2_opt', 9, 2, -4, 'moss');
    const optId = optDeck.id;
    let gearsCoupled = true;
    gearB.locked = true;
    const drive = vaultDrive(act2.group,gold,b.get('deep'));
    const syncDrive = () => drive.turn(gearA.group.rotation.y,gearB.group.rotation.y,gearsCoupled);
    syncDrive();
    const syncDecks = () => {
      const evenPhase = (1 + Math.cos(2 * gearA.group.rotation.y)) / 2;
      const settled = !gearA.inTransit;
      optDeck.move(1 - evenPhase, settled);
    };
    syncDecks();
    gearA.supportsTile = id => id === optId;
    gearB.supportsTile = id => gearsCoupled && id === optId;
    gearA.onChange = () => { syncDecks(); syncDrive(); };
    gearB.onChange = syncDrive;
    coupleRotators(gearA, gearB, { ratio: -1, isEnabled: () => gearsCoupled });

    g.chain([a2Entry, a2W]);
    g.chain(['ga_w', 'ga_c', 'ga_n']);
    g.chain(['gb_w', 'gb_c', 'gb_e']);
    g.chain([escherOpt, goalCell]);

    // gear_a physical connections
    g.rule([a2W, 'ga_w'], () => gearA.stepIndex === 0);
    g.rule(['ga_n', a2Mid], () => gearA.stepIndex === 0);
    g.rule([a2W, 'ga_n'], () => gearA.stepIndex === 1);
    g.rule(['ga_w', a2Mid], () => gearA.stepIndex === 3);

    // gear_b N-S connections (step 1 or 3): bridges a2_mid (3,0,0) <-> a2_clutch (3,0,-4)
    g.rule([a2Mid, 'gb_w'], () => gearB.stepIndex === 1);
    g.rule(['gb_e', a2Clutch], () => gearB.stepIndex === 1);
    g.rule([a2Mid, 'gb_e'], () => gearB.stepIndex === 3);
    g.rule(['gb_w', a2Clutch], () => gearB.stepIndex === 3);

    // Pure geometric/optical links to a2_top (9, 2, -3) at View 3 (270°)
    g.link(optId, a2Top);
    for(const i of [1,2]) {
      const id='idler_'+i, object=drive.tread(i);
      object.userData.isTile=true;
      object.userData.tileId=id;
      b.pickers.push({object,kind:'tile',ref:object,act:2});
      g.addNode(id,new THREE.Vector3(4+i,0,-2),{act:2});
      g.block(id);
    }
    g.rule(['gb_e','idler_1'],()=>gearB.stepIndex===0);
    g.rule(['gb_w','idler_1'],()=>gearB.stepIndex===2);
    g.link('idler_1','idler_2');
    g.rule(['idler_2',optId],()=>ctx.getViewIndex()===3);

    // View 0 (sx = +1, sz = +1): a2_top (7,2,-3) + (+1,0,0) + 2*(+1,+1,+1) = (10,4,-1) = escher_opt
    g.rule([a2Top, escherOpt], () => ctx.getViewIndex() === 0);

    // Act II decor
    b.decor(portalDoor({ color: 0xffd54f, pal: jade, back: 'z-' }),
      { x: 0, y: 0, z: 2, w: 0.8, h: 0.95, d: 0.8, name: 'a2EntryDoor', soft: true, act: 2 });

    const clutchProp = toggleCrystal({ colorA: 0xffd54f, colorB: 0x52e0d4, pal: jade });
    b.decor(clutchProp, { x: 3, y: 0, z: -4, w: 0.88, h: 0.65, d: 0.88, name: 'a2ClutchProp', soft: true, act: 2 });

    b.decor(windmillSail({ radius: 0.92, pal: moss, accent: 0xffd54f, spokes: 4 }),
      { x: -2, y: 0.55, z: -4.34, w: 1.9, h: 1.9, d: 0.28, name: 'a2Windmill', soft: true, noFrame: true, act: 2 });

    b.decor(goalAltar({ gem: 0x9fe8c2, pal: jade, halo: 0xeefff4 }),
      { x: 13, y: 4, z: -1, w: 0.9, h: 1.7, d: 0.9, name: 'altar', soft: true, act: 2 });
    b.decor(dome({ roof: 'turbine', radius: 0.46, height: 1.15, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 14, y: 4, z: -1, w: 0.92, h: 1.65, d: 0.92, name: 'a2GoalDome', act: 2 });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.45 }),
      { x: 13, y: 4, z: -2, w: 0.4, h: 0.9, d: 0.4, name: 'a2GoalLamp', act: 2 });
    [[9, 2, -3], [12, 4, -1]].forEach(([mx, my, mz], i) => {
      b.decor(opticalMarker(), { x: mx, y: my, z: mz, w: 0.8, h: 0.02, d: 0.8, name: `l5Opt2_${i}`, soft: true, act: 2 });
    });
    b.decor(dome({ roof: 'turbine', radius: 0.44, height: 1.05, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 3, y: 0, z: -5, w: 0.9, h: 1.55, d: 0.9, name: 'a2ClutchDome', act: 2 });
    b.decor(cypress({ height: 1.35, color: 0x5f9c86 }),
      { x: -1, y: 0, z: 2, w: 0.56, h: 1.35, d: 0.56, name: 'a2Tree1', act: 2 });
    b.decor(dome({ roof: 'turbine', radius: 0.48, height: 1.25, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -2, y: 2, z: -5, w: 0.96, h: 1.75, d: 0.96, name: 'a2SkyDome', noFrame: true, act: 2 });

    const water2 = water({ size: 36, deep: 0x245a55, shallow: 0x7cb8ad, opacity: 0.92 });
    water2.position.y = -3.4;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    const compass2 = orbitControl({ style: 'capstan_crank', radius: 6.2, color: 0xe8b44a, accent: 0x4f8f78, stoneColor: 0x3a6d5b });
    compass2.position.set(4.0, -2.85, -1.0);
    act2.group.add(compass2);

    [[-2, 5, 0xffd54f], [10.5, 5.0, 0x9fe8c2], [-4, -3, 0x9fe8c2]].forEach(([lx, lz, col], i) => {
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
          keyGroup.userData.pickDisabled = false;
          g.unblock(keystone);
          if (ctx && ctx.spawnPulse) ctx.spawnPulse(new THREE.Vector3(2, 4.06, -1), 0xffd54f);
        })
        .start();
    };

    const enterVault = () => {
      if (transitioned) return;
      transitioned = true;
      if (ctx) {
        ctx.transitionAct({
          passage: 'orrery',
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
      if (!gearsCoupled) return;
      gearsCoupled = false;
      gearB.locked = gearsCoupled;
      drive.release(()=>{
        g.unblock('idler_1');
        g.unblock('idler_2');
        g.refresh();
        sound.playRotateSnap();
      });
      clutchProp.userData.setState(!gearsCoupled);
      ringA.userData.setCoupled(gearsCoupled);
      ringB.userData.setCoupled(gearsCoupled);
      sound.playToggle(!gearsCoupled);
      g.refresh();
      if (ctx && ctx.spawnPulse) {
        ctx.spawnPulse(new THREE.Vector3(3, 0.06, -4), gearsCoupled ? 0xffd54f : 0x52e0d4);
      }
    };

    const handleViews = { penrose_arm:[0,3], gear_a:[0,1], gear_b:[0,3] };
    for (const m of b.mechanisms) m.handleViews = handleViews[m.id];
    return {
      rotatable: true,
      initialAct: 1,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },
      puzzleState: () => [keystoneUp,gearsCoupled],
      onEnterNode(id) {
        if (id === 'bell_seal') activateBellSeal();
        else if (id === 'act_portal') enterVault();
        else if (id === 'a2_clutch') activateClutch();
      }
    };
  }
};
