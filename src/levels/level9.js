// Level 9 · 相对论观星宫 — Relativity & The Escher Citadel
// Inspired by Escher's "Relativity" and Monument Valley's Observatory:
//   Open floating brass armillary orbit controls surround a cohesive, multi-wing
//   stepped marble palace where horizontal (+Y) and vertical (+X / +Z / -X) gravity
//   worlds interlock via true 90° staircases, sideways Moorish archways, and
//   gravity-shifting portals — zero stickers, zero flat floor slabs.
//   Act I (三重力学宫): Climb straight onto the carved marble South Facade, ride
//     the rotating Escher Atrium Cube (`atrium_cube`) onto the arched East Wall,
//     extend the stepped marble flight to the palace roof, cross View 1 onto the
//     West Cloister's vertical gallery, and unfold the grand Star Cloister Wall.
//   Act II (颠倒星殿): Cross the Sun Astrolabe into the floor portal and emerge
//     sideways from a vertical wall archway inside the 2-block-thick Marble Citadel,
//     decouple the Moon Astrolabe on the wall, climb the stepped wall facade, and
//     align View 3 to the floating Star Crown Sanctuary.
//   Act III: The entrance drum also turns a riding surface on the west spire.
//     Turn from wall to roof, then use its counterweight to reach the star wing.

import {
  arch, archNiche, dome, minaret, pillar, lantern, pressurePlate, toggleCrystal, prismRelay,
  portalDoor, goalAltar, cypress, water, gearRing, armillaryRing, floatingObelisk,
  opticalMarker, couplingCollar
} from '../core/props.js';
import { facet } from '../core/materials.js';
import { orbitControl } from '../core/orbitControls.js';
import { Rotator, FoldingWing, coupleRotators } from '../mechanisms.js';
import { retractingPier, passageDeck, buildPalaceWallWing, drivenStep } from './crossings.js';
import { sound } from '../audio.js';

const V = THREE.Vector3;
const UP = new V(0, 1, 0);
const X_POS = new V(1, 0, 0);
const X_NEG = new V(-1, 0, 0);
const Z_POS = new V(0, 0, 1);
const Z_NEG = new V(0, 0, -1);

export const level9 = {
  id: 9,
  title: '第九章 · 观星台',
  subtitle: 'Relativity',
  description: '石阶循壁而行，天穹各悬一重重力。',
  theme: {
    grip: 'star',
    masonry: 'star', shadow: 0x241948, breeze: 0.72,
    skyTop: '#231942', skyBottom: '#6c589c', accent: '#f0c46c',
    haze: '#4f3e7d', hazeAmount: 0.20
  },
  ambientFreq: 207.65,
  ambientMode: 'suspended',

  build(b, ctx) {
    b.pal('marble', 0xeae4f6, { top: 0xffffff, lit: 0xeae4f6, shade: 0xc2b7dd, core: 0x988bba });
    b.pal('violet', 0x745ea8, { top: 0xa48ee0, lit: 0x745ea8, shade: 0x564385, core: 0x3b2c60 });
    b.pal('indigo', 0x4b3f7d, { top: 0x7869b4, lit: 0x4b3f7d, shade: 0x352b5e, core: 0x221b42 });
    b.pal('ink', 0x352a5c, { top: 0x5a4c8d, lit: 0x352a5c, shade: 0x241b42, core: 0x16102c });
    b.pal('gold', 0xebc063, { top: 0xffe4a0, lit: 0xebc063, shade: 0xbc9138, core: 0x8f6b22 });

    const marble = b.get('marble'), violet = b.get('violet');
    const indigo = b.get('indigo'), ink = b.get('ink'), gold = b.get('gold');
    const g = b.graph;

    /* ============================================================== ACT I */
    const act1 = b.createAct(1, { visible: true, hiddenY: -12, frame: { floorY: -1.2, padding: 1.12 } });
    const palace = b.terrain({ name: 'palace', palette: 'marble', baseY: -5, act: 1 });
    const col = (x, y, z, opts = {}) => palace.cell(x, y, z, opts);

    // ---- 1. South-East Colonnaded Entry Terrace (y = 0)
    const start = col(2, 0, 2, { id: 'start' });
    const sWalk1 = col(1, 0, 2, { id: 's_walk1' });
    const sWalk2 = col(0, 0, 2, { id: 's_walk2' });
    col(2, 0, 1, { walkable: false, palette: 'indigo' });

    // ---- 2. Thick Multi-Wing Marble Palace Mass (x = -2..0, z = -2..1, y = 4)
    col(0, 1, 1, { walkable: false, palette: 'indigo' }); // Pedestal beneath Atrium Cube
    const roofM = col(0, 4, 0, { id: 'roof_m' });
    const roofN = col(0, 4, -1, { id: 'roof_n' });
    const roofN2 = col(0, 4, -2, { id: 'roof_n2' });
    for (let z = -2; z <= 1; z++) {
      col(-1, 3.55, z, { walkable: false, palette: 'violet' });
      col(-2, 4, z, { walkable: false, palette: 'indigo' });
    }

    // Cantilevered Belvedere Spire Roof above Atrium Cube (y ∈ [2, 4])
    const belvedere = b.terrain({ name: 'belvedere', palette: 'marble', grounded: false, support: 'z-', act: 1 });
    belvedere.cell(0, 3, 1, { walkable: false, palette: 'violet' });
    // A shadowed window closes the bay above the drum. Only the
    // violet runner and brass edges continue across the turning face.
    const blindBay = archNiche({width:.5,height:.69,pal:indigo,face:'z+'});
    blindBay.position.set(0,2.15,1.515);
    act1.group.add(blindBay);
    const spireRoof = belvedere.cell(0, 4, 1, { id: 'spire_roof' });

    // North Cloister Exit Pier (0, 4, -6) + submerged plinth beneath star_wing (z = -3)
    col(0, 2.85, -3, { walkable: false, palette: 'indigo' });
    const actPortal = col(0, 4, -6, { id: 'act_portal' });
    col(0, 4, -7, { walkable: false, palette: 'indigo' });
    col(-1, 4, -6, { walkable: false, palette: 'violet' });

    // ---- 3. View 1 (90°, sx=-1, sz=+1) Floating West Escher Cloister (-2..-3, 3..5, 2..3)
    const westCloister = b.terrain({ name: 'westCloister', palette: 'marble', grounded: false, support: 'x', act: 1 });
    const westOpt = westCloister.cell(-2, 5, 2, { id: 'west_opt', palette: 'violet' });
    westCloister.cell(-2, 4, 2, { walkable: false, palette: 'indigo' });
    const westRoof = westCloister.cell(-3, 5, 2, { id: 'west_roof' });
    westCloister.cell(-3, 4, 2, { walkable: false, palette: 'indigo' });
    westCloister.cell(-3, 5, 3, { walkable: false, palette: 'violet' });
    westCloister.cell(-3, 4, 3, { walkable: false, palette: 'indigo' });

    // ---- 4. Integrated Escher Gravity Galleries (clean carved marble, curved 90° transitions)
    // South Facade (z = 1.5, normal +Z): curved concave quarter-pipe from s_walk2
    b.wallTile(0, 0.5, 1.5, Z_POS, { id: 'wall_s1', pal: marble, inlayPal: violet, walkDir: UP, railPal: gold, trimStart: 0.42, act: 1 });
    b.gravityCornerTrim(new V(0, 0, 1.5), UP, Z_POS, gold, act1.group, 1, {
      kind: 'concave', radius: 0.46, stonePal: marble, runnerPal: violet, clickTileId: 'wall_s1'
    });

    // East Gallery (x = 0.5, normal +X): continuous curbed wall walk to pressure seal
    b.wallTile(0.5, 1.5, 0, X_POS, { id: 'wall_e1', pal: marble, inlayPal: violet, walkDir: new V(0, 0, -1), railPal: gold, act: 1 });
    // Ride the minute hand from the horizontal gallery to the lip of the
    // roof. Its walking normal stays perpendicular to the facade.
    const clock = new Rotator({
      builder:b, id:'wall_clock', act:1, position:new V(.5,2.5,-1),
      axis:'x', steps:4, initialStep:0, carryGravity:true, noRiderMove:false,
      dial:true, faceRadius:1.42, dialPos:new V(.27,0,0), dialColor:0x423774, trimColor:0xffc664
    }).attach(act1.group);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(1.43,1.43,.006,48).rotateZ(Math.PI/2), indigo.material);
    face.position.copy(clock.group.position);
    face.position.x+=.004;
    act1.group.add(face);
    const bezel = gearRing({radius:1.31,teeth:16,color:0xb58b57});
    bezel.rotation.z = Math.PI/2;
    bezel.scale.y=.09;
    bezel.position.x=.008;
    face.add(bezel);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(.004,.98,.14),gold.material);
    hand.position.set(.018,-.45,0);
    clock.group.add(hand);
    const clockPanel=clock.addTile(.029,-1,0,'wall_e2',violet,{normal:X_POS,thickness:.13,w:.83,d:.83});
    clockPanel.scale.y=.04;
    clock.updateNodes();
    b.wallTile(.5,3.5,-2,X_POS,{id:'wall_e_seal',pal:marble,inlayPal:gold,walkDir:UP,railPal:gold,trimEnd:.16,act:1});
    const wallSealProp = pressurePlate({color:0xebc063,pal:marble});
    wallSealProp.quaternion.setFromUnitVectors(UP,X_POS);
    b.decor(wallSealProp,{x:.5,y:3.5,z:-2,w:.8,h:.16,d:.8,normal:X_POS,name:'wallSealProp',soft:true,act:1});
    b.gravityCornerTrim(new V(.5,4,-2),X_POS,UP,gold,act1.group,1,{
      kind:'convex', radius:.21,stonePal:marble,clickTileId:'roof_n2'
    });

    // West Cloister Vertical Gallery (-3.5, y, 2, normal -X) visible in View 1
    b.wallTile(-3.5, 4.5, 2, X_NEG, { id: 'west_wall1', pal: marble, inlayPal: marble, walkDir: new V(0, -1, 0), railPal: gold, trimStart: 0.16, act: 1 });
    b.wallTile(-3.5, 3.5, 2, X_NEG, { id: 'west_wall_seal', pal: indigo, inlayPal: gold, walkDir: new V(0, -1, 0), railPal: gold, act: 1 });
    const westSealProp = pressurePlate({ color: 0x7ff0dc, pal: marble });
    westSealProp.quaternion.setFromUnitVectors(UP, X_NEG);
    b.decor(westSealProp, { x: -3.5, y: 3.5, z: 2, w: 0.86, h: 0.16, d: 0.86, normal: X_NEG, name: 'westSealProp', soft: true, act: 1 });
    b.gravityCornerTrim(new V(-3.5, 5.0, 2), X_NEG, UP, gold, act1.group, 1, {
      kind: 'convex', radius: 0.21, stonePal: marble, clickTileId: 'west_wall1'
    });

    // ---- 5. Rideable Escher Atrium Cube (`atrium_cube` at (0, 1.5, 1), carryGravity: true)
    const atriumCube = new Rotator({
      builder: b, id: 'atrium_cube',
      position: new V(0, 1.5, 1),
      axis: 'y', steps: 4, initialStep: 0,
      carryGravity: true,
      noRiderMove: false,
      dial: true, dialRadius: 0.34, dialPos: new V(0.72, -0.22, 0.72),
      dialColor: 0x352b5e, trimColor: 0xebc063,
      act: 1
    }).attach(act1.group);
    atriumCube.group.add(new THREE.Mesh(facet(new THREE.CylinderGeometry(0.45, 0.45, 0.90, 16)), indigo.material));
    atriumCube.group.add(new THREE.Mesh(facet(new THREE.CylinderGeometry(0.475, 0.475, 0.14, 16)), gold.material));
    atriumCube.addTile(0, 0, 0.5, 'drum_face', violet, {
      normal: Z_POS, thickness: 0.12, w: 0.84, d: 0.84, inlay: false
    });
    atriumCube.updateNodes();

    // ---- 6. Sculpted 1-Wide × 3-Tall Folding Star-Cloister Facade (`star_wing` at (0, 4, -2.5))
    const starWing = new FoldingWing({
      builder: b, id: 'star_wing',
      position: new V(0, 4, -2.5),
      axis: 'x', closedAngle: 0, openAngle: -Math.PI / 2,
      initialOpen: false,
      handlePos: new V(0.62, 0.22, 0.15),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x352b5e, trimColor: 0x7ff0dc,
      act: 1
    }).attach(act1.group);
    buildPalaceWallWing(starWing, {
      height: 3, width: 1, wallPal: indigo, trimPal: gold, floorPal: marble, roofPal: marble,
      floorPrefix: 'sw'
    });
    starWing.locked = true;
    starWing.updateNodes();

    let wallStepsOut = false;
    let starWingUnlocked = false;

    g.chain([start, sWalk1, sWalk2]);
    g.link(sWalk2, 'wall_s1');
    g.rule(['wall_e1','wall_e2'], () => clock.stepIndex === 0);
    g.rule(['wall_e2','wall_e_seal'], () => clock.stepIndex === 1);
    g.chain(['wall_e_seal',roofN2,roofN,roofM,spireRoof]);
    g.chain([westOpt, westRoof, 'west_wall1', 'west_wall_seal']);
    g.chain(['sw_1', 'sw_2', 'sw_3']);

    g.rule(['wall_s1', 'drum_face'], () => atriumCube.stepIndex === 0);
    g.rule(['drum_face', 'wall_e1'], () => atriumCube.stepIndex === 1);

    // View 1 (90°, sx=-1, sz=+1): spire_roof (0,4,1) + (-1,0,0) + 1*(-1,+1,+1) = (-2,5,2) = west_opt
    g.rule([spireRoof, westOpt], () => ctx.getViewIndex() === 1);

    g.rule([roofN2, 'sw_1'], () => starWing.isOpen && !starWing.inTransit);
    g.rule(['sw_3', actPortal], () => starWing.isOpen && !starWing.inTransit);

    // Act I Palace Crowns & Void
    b.decor(dome({ roof: 'star', radius: 0.44, height: 1.2, bodyPal: indigo, gold: 0xffe0a0 }),
      { x: -2, y: 4, z: -2, w: 0.88, h: 1.7, d: 0.88, name: 'palaceDomeNW', act: 1 });
    b.decor(minaret({ height: 1.5, radius: 0.22, pal: violet, gold: 0xffd98a }),
      { x: -2, y: 4, z: -1, w: 0.58, h: 2.0, d: 0.58, name: 'palaceSpireW', act: 1 });
    b.decor(dome({ roof: 'star', radius: 0.42, height: 1.15, bodyPal: violet, gold: 0xffe0a0 }),
      { x: -3, y: 5, z: 3, w: 0.86, h: 1.65, d: 0.86, name: 'westCloisterDome', act: 1 });
    b.decor(dome({ roof: 'star', radius: 0.44, height: 1.18, bodyPal: indigo, gold: 0xffe0a0 }),
      { x: 0, y: 4, z: -7, w: 0.88, h: 1.65, d: 0.88, name: 'a1ExitDome', act: 1 });
    b.decor(lantern({ color: 0xffe4a0, post: 0.46 }),
      { x: -1, y: 4, z: -6, w: 0.4, h: 0.9, d: 0.4, name: 'a1ExitLamp', act: 1 });
    b.decor(lantern({ color: 0xffe4a0, post: 0.46 }),
      { x: 2, y: 0, z: 1, w: 0.4, h: 0.9, d: 0.4, name: 'entryLamp', act: 1 });

    b.decor(opticalMarker(), { x: 0, y: 4, z: 1, w: 0.8, h: 0.02, d: 0.8, name: 'l9Opt0', soft: true, act: 1 });
    b.decor(opticalMarker(), { x: -2, y: 5, z: 2, w: 0.8, h: 0.02, d: 0.8, name: 'l9Opt1', soft: true, act: 1 });

    b.decor(armillaryRing({ radius: 1.6, color: 0xebc063, accent: 0xa48ee0 }),
      { x: 8.5, y: 1.75, z: -2.5, w: 3.4, h: 3.4, d: 3.4, name: 'a1Armillary', soft: true, noFrame: true, act: 1 });

    const a1ExitArch = arch({ span: 0.90, spring: 0.62, thick: 0.12, depth: 0.22, pal: gold });
    b.decor(a1ExitArch, { x: 0, y: 4, z: -6, w: 0.90, h: 1.25, d: 0.24, name: 'a1ExitArch', soft: true, act: 1 });
    const a1ExitGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
    );
    a1ExitGem.position.set(0, 4.72, -6);
    act1.group.add(a1ExitGem);
    b.animators.push(t => {
      a1ExitGem.rotation.y = t * 1.3;
      a1ExitGem.position.y = 4.72 + Math.sin(t * 2.2) * 0.05;
    });

    const water1 = water({ size: 44, deep: 0x15102b, shallow: 0x2c2352, opacity: 0.92 });
    water1.position.y = -4.6;
    water1.userData.noFrame = true;
    act1.group.add(water1);

    // Open Floating Armillary Orbit Ring (NO grey hexagon base slab!)
    const compass1 = orbitControl({
      style: 'floating_armillary',
      radius: 6.35,
      color: 0xebc063,
      accent: 0x745ea8,
      stoneColor: 0x352a5c
    });
    compass1.position.set(0, -0.9, -2.5);
    act1.group.add(compass1);

    /* ============================================================== ACT II */
    const act2 = b.createAct(2, { visible: false, hiddenY: -12, frame: { floorY: -0.6, padding: 1.08 } });
    const citadel = b.terrain({ name: 'citadel', palette: 'marble', baseY: -5, act: 2 });
    const c2 = (x, y, z, opts = {}) => citadel.cell(x, y, z, opts);

    // 1. South-East Entry Cloister (y = 1) -> Sun Astrolabe -> Escher Floor Portal
    const a2Entry = c2(7, 1, 2, { id: 'a2_entry', palette: 'violet' });
    c2(8, 1, 2, { walkable: false, palette: 'indigo' });
    c2(5, 0, 2, { walkable: false, palette: 'indigo' }); // orr_a pier

    const a2Mid = c2(3, 1, 2, { id: 'a2_mid', palette: 'violet' });
    const returnPier = retractingPier(b,2,'a2_mid2',3,1,1,'marble');
    const a2Mid2 = returnPier.id;
    const a2PortalFloor = c2(3, 1, 0, { id: 'a2_portal_floor' });
    c2(-1, 1, -1, { walkable: false, palette: 'indigo' }); // prismRelay plinth

    // 2. Massive 2-Block-Thick Stepped Marble Citadel (x = -3..-2, z = -1..2, y = 1..5)
    for (let z = -1; z <= 2; z++) {
      c2(-3, 5, z, { walkable: false, palette: z % 2 === 0 ? 'indigo' : 'violet' });
    }
    c2(-2, 5, 2, { walkable: false, palette: 'indigo' });
    c2(-2, 5, 1, { walkable: false, palette: 'violet' });
    const a2Roof = c2(-2, 5, 0, { id: 'a2_roof' });
    const a2RoofN = c2(-2, 5, -1, { id: 'a2_roof_n' });
    c2(-2, 4, -3, { walkable: false, palette: 'indigo' }); // orr_b pier
    const a2Top = c2(-2, 5, -5, { id: 'a2_top' });

    // A balcony, with the door and the clutch on level ground. Two
    // independent rung targets allow a mid-climb stop and reversal.
    function ladder(group, act, x, y, ids) {
      const frame = new THREE.Group();
      group.add(frame);
      frame.position.set(x,y,0);
      function bar(w,h,d,yy,z,mat) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
        mesh.position.set(.075,yy,z);
        frame.add(mesh);
      }
      for (const side of [-1,1]) {
        bar(.095,2.68,.063,1.34,side*.258,indigo.material);
        bar(.11,.105,.08,2.67,side*.258,gold.material);
      }
      for (let i=1;i<=10;i++) bar(.075,.054,.49,i*.25,0,gold.material);
      ids.forEach((id,i)=>{
        const hit = new THREE.Mesh(new THREE.BoxGeometry(.19,1.24,.62),
          new THREE.MeshBasicMaterial({visible:false}));
        hit.position.set(.10,.625+i*1.25,0);
        hit.userData = {isTile:true,tileId:id,walkable:true};
        frame.add(hit);
        b.pickers.push({object:hit,ref:hit,kind:'tile',act});
        const node = g.addNode(id,new V(x+.31,y+1+i,0),{act,normal:UP});
        node.ladder = true;
      });
    }
    const balcony = b.terrain({name:'landing',palette:'marble',grounded:false,act:2});
    balcony.cell(-1,2.5,1,{id:'a2_portal_wall'});
    balcony.cell(-1,2.5,0,{id:'a2_wall_clutch',palette:'indigo'});
    ladder(act2.group,2,-1.5,2.5,['a2_wall_up1','a2_wall_up2']);

    // Floating View 3 (270°, sx=+1, sz=-1) Star Crown Sanctuary: (-2,5,-5) + (0,0,-1) + 2*(+1,+1,-1) = (0,7,-8)
    // Balance each moving sanctuary on an inverted spire, carried by the
    // same transform as its floor so the optical seam stays clear.
    function hangingSpire(parent, y) {
      const tier = (top, bottom, offset, height, palette) => {
        const mesh = new THREE.Mesh(facet(new THREE.CylinderGeometry(top, bottom, height, 8)), palette.material);
        mesh.position.set(0, y - offset - height / 2, -9);
        mesh.rotation.y = Math.PI / 8;
        parent.add(mesh);
      };
      tier(.51, .7, .24, .8, indigo);
      tier(.72, .72, 1.04, .11, gold);
      tier(.68, .2, 1.15, .68, violet);
      tier(.21, 0, 1.83, .48, gold);
    }
    const skyTable = new THREE.Group();
    hangingSpire(skyTable, 7);
    act2.group.add(skyTable);
    const starDais = b.terrain({ name: 'starDais', parent: skyTable, support: 'z', palette: 'marble', grounded: false, act: 2 });
    const starOpt = starDais.cell(0, 7, -8, { id: 'star_opt' });
    const a2PortalCell = starDais.cell(0, 7, -9, { id: 'act2_portal', palette: 'gold' });
    starDais.cell(1, 7, -9, { walkable: false, palette: 'violet' });
    starDais.cell(0, 7, -10, { walkable: false, palette: 'indigo' });

    // Coupled Concentric Astrolabes (`orr_a` at (5,1,2), `orr_b` at (-2,5,-3))
    const orrA = new Rotator({
      builder: b, id: 'orr_a', position: new V(5, 1, 2),
      axis: 'y', steps: 4, initialStep: 1,
      dial: true, dialPos: new V(.46, -.39, .46),
      dialColor: 0x352b5e, trimColor: 0xebc063,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    orrA.addTile(-1, 0, 0, 'oa_w', gold);
    orrA.addTile(0, 0, 0, 'oa_c', gold);
    const sunEnd = orrA.addTile(1, 0, 0, 'oa_e', gold);
    const ringOA = gearRing({ radius: 0.62, teeth: 8, color: 0xebc063 });
    ringOA.position.y = -0.46;
    orrA.group.add(ringOA);
    orrA.updateNodes();

    const orrB = new Rotator({
      builder: b, id: 'orr_b', position: new V(-2, 5, -3),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new V(.46, -.39, .46),
      dialColor: 0x352b5e, trimColor: 0xebc063,
      noRiderMove: true,
      act: 2
    }).attach(act2.group);
    orrB.addTile(-1, 0, 0, 'ob_w', marble);
    orrB.addTile(0, 0, 0, 'ob_c', marble);
    const moonEnd = orrB.addTile(1, 0, 0, 'ob_e', marble);
    const ringOB = gearRing({ radius: 0.62, teeth: 8, color: 0xa48ee0 });
    ringOB.position.y = -0.46;
    orrB.group.add(ringOB);
    orrB.updateNodes();

    // Two-axis Star Crown alignment rings
    const amber = 0xffab30, violetLight = 0x9852df;
    for (const [end, color] of [[sunEnd, amber], [moonEnd, violetLight]]) {
      const marker = new THREE.Mesh(
        new THREE.RingGeometry(0.13, 0.23, 4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color })
      );
      marker.position.y = 0.022;
      marker.rotation.y = Math.PI / 4;
      end.add(marker);
    }
    const guides = [amber, violetLight].map((color, i) => {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.215, 0.285, 32, 1, i * Math.PI, Math.PI - 0.06).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color })
      );
      mesh.position.set(0, 7.016, -8);
      skyTable.add(mesh);
      return mesh;
    });

    // A quarter turn of the sun drives a half turn of the moon. Only the clutch permits odd moon stops.
    let orrCoupled = true;
    orrB.locked = true;
    const skyAligned = () => !orrA.inTransit && !orrB.inTransit && orrA.stepIndex === 3 && orrB.stepIndex === 1;
    const syncSkyDais = () => {
      const sun = (1 - Math.sin(orrA.group.rotation.y)) / 2;
      const moon = (1 + Math.sin(orrB.group.rotation.y)) / 2;
      skyTable.position.set(1.6 * (1 - sun), -1.4 * (1 - moon), 0);
      guides[0].position.x = 0.36 * (1 - sun);
      guides[1].position.x = -0.36 * (1 - moon);
      returnPier.move(Math.sin(orrA.group.rotation.y)**2,!orrA.inTransit);
      starDais.syncNodes();
    };
    orrA.onChange = orrB.onChange = syncSkyDais;
    orrA.supportsTile = id => id === a2Mid2 || id === starOpt || id === a2PortalCell;
    orrB.supportsTile = id => id === starOpt || id === a2PortalCell;
    coupleRotators(orrA, orrB, { ratio: -2, isEnabled: () => orrCoupled });

    g.chain(['oa_w', 'oa_c', 'oa_e']);
    g.chain(['ob_w', 'ob_c', 'ob_e']);
    g.chain([a2Mid, a2Mid2, a2PortalFloor]);
    g.chain(['a2_portal_wall', 'a2_wall_clutch', 'a2_wall_up1', 'a2_wall_up2', a2Roof, a2RoofN]);
    g.chain([starOpt, a2PortalCell]);

    g.rule([a2Entry, 'oa_e'], () => orrA.stepIndex === 0);
    g.rule(['oa_w', a2Mid], () => orrA.stepIndex === 0);
    g.rule([a2Entry, 'oa_w'], () => orrA.stepIndex === 2);
    g.rule(['oa_e', a2Mid], () => orrA.stepIndex === 2);

    // Level landing on the opposite side of the portal.
    g.portal(a2PortalFloor, 'a2_portal_wall');

    g.rule([a2RoofN, 'ob_w'], () => orrB.stepIndex === 1);
    g.rule(['ob_e', a2Top], () => orrB.stepIndex === 1);
    g.rule([a2RoofN, 'ob_e'], () => orrB.stepIndex === 3);
    g.rule(['ob_w', a2Top], () => orrB.stepIndex === 3);

    // View 3 (270°, sx=+1, sz=-1): a2_top (-2,5,-5) + (0,0,-1) + 2*(+1,+1,-1) = (0,7,-8) = star_opt
    g.rule([a2Top, starOpt], () => skyAligned() && ctx.getViewIndex() === 3);

    // Act II balcony and citadel
    const doorFloor = portalDoor({ color: 0xebc063, pal: ink, back: 'z-' });
    b.decor(doorFloor, { x: 3, y: 1, z: 0, w: 0.8, h: 0.95, d: 0.8, name: 'door_floor', soft: true, act: 2 });

    const doorWall = portalDoor({ color: 0xebc063, pal: ink, back: 'z+' });
    b.decor(doorWall, {x:-1,y:2.5,z:1,w:.8,h:.95,d:.8,name:'door_wall',soft:true,act:2});
    const wallClutchProp = toggleCrystal({colorA:0xebc063,colorB:0x7ff0dc,pal:ink});
    b.decor(wallClutchProp, {x:-1,y:2.5,z:0,w:.88,h:.55,d:.88,name:'wallClutchProp',soft:true,act:2});

    const citadelWallPillar = pillar({ height: 0.92, radius: 0.14, pal: indigo });
    citadelWallPillar.quaternion.setFromUnitVectors(UP, X_POS);
    b.decor(citadelWallPillar, { x: -1.5, y: 3.5, z: 2, w: 0.42, h: 0.92, d: 0.42, normal: X_POS, name: 'citadelWallPillar', soft: true, act: 2 });

    const a2RelayProp = prismRelay({ colors: [0xebc063, 0x7ff0dc], pal: ink });
    b.decor(a2RelayProp, { x: -1, y: 1, z: -1, w: 0.72, h: 1.0, d: 0.72, name: 'a2RelayProp', act: 2 });

    const collarOA = couplingCollar({ color: 0xebc063, pal: ink });
    b.decor(collarOA, { x: 5, y: 0.56, z: 2, w: 1.1, h: 0.25, d: 1.1, name: 'collarOA', soft: true, noFrame: true, act: 2 });

    b.decor(dome({ roof: 'star', radius: 0.44, height: 1.15, bodyPal: indigo, gold: 0xffe0a0 }),
      { x: -3, y: 5, z: 2, w: 0.88, h: 1.65, d: 0.88, name: 'citadelDomeS', act: 2 });
    b.decor(minaret({ height: 1.55, radius: 0.22, pal: violet, gold: 0xffd98a }),
      { x: -3, y: 5, z: -1, w: 0.58, h: 2.05, d: 0.58, name: 'citadelSpireN', act: 2 });
    b.decor(lantern({ color: 0xffe4a0, post: 0.46 }),
      { x: -2, y: 5, z: 2, w: 0.4, h: 0.9, d: 0.4, name: 'citadelLampS', act: 2 });
    b.decor(dome({ roof: 'star', radius: 0.42, height: 1.08, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 8, y: 1, z: 2, w: 0.86, h: 1.55, d: 0.86, name: 'a2StartDome', act: 2 });

    b.decor(opticalMarker(), { x: -2, y: 5, z: -5, w: 0.8, h: 0.02, d: 0.8, name: 'l9Opt2_a', soft: true, act: 2 });
    b.decor(opticalMarker(), { x: 0, y: 7, z: -8, w: 0.8, h: 0.02, d: 0.8, parent: skyTable, name: 'l9Opt2_b', soft: true, act: 2 });

    const a2ExitArch = arch({ span: 0.90, spring: 0.62, thick: 0.12, depth: 0.22, pal: gold });
    b.decor(a2ExitArch, { x: 0, y: 7, z: -9, w: 0.90, h: 1.25, d: 0.24, parent: skyTable, name: 'a2ExitArch', soft: true, act: 2 });
    const a2ExitGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
    );
    a2ExitGem.position.set(0, 7.72, -9);
    skyTable.add(a2ExitGem);
    b.animators.push(t => {
      a2ExitGem.rotation.y = t * 1.4;
      a2ExitGem.position.y = 7.72 + Math.sin(t * 2.4) * 0.05;
    });
    b.decor(dome({ roof: 'star', radius: 0.44, height: 1.15, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 0, y: 7, z: -10, w: 0.88, h: 1.65, d: 0.88, parent: skyTable, name: 'goalDome', act: 2 });
    b.decor(cypress({ height: .64, color: 0x6f5f9e }),
      { x: 1, y: 7, z: -9, w: 0.58, h: .64, d: 0.58, parent: skyTable, name: 'goalTree', act: 2 });

    b.decor(armillaryRing({ radius: 1.8, color: 0xebc063, accent: 0xa48ee0 }),
      { x: 2.5, y: 2.5, z: 9.5, w: 3.8, h: 3.8, d: 3.8, name: 'a2Armillary', soft: true, noFrame: true, act: 2 });

    const water2 = water({ size: 44, deep: 0x15102b, shallow: 0x2c2352, opacity: 0.92 });
    water2.position.y = -4.6;
    water2.userData.noFrame = true;
    act2.group.add(water2);

    const compass2 = orbitControl({
      style: 'floating_armillary',
      radius: 8.25,
      color: 0xebc063,
      accent: 0x745ea8,
      stoneColor: 0x352a5c
    });
    compass2.position.set(2.5, -0.95, -1.5);
    act2.group.add(compass2);

    /* ============================================================== ACT III */
    const act3 = b.createAct(3, { visible: false, hiddenY: -12, frame: { floorY: -1.6, padding: 1.14, headroom: 1.04 } });
    const spire3 = b.terrain({ name: 'spire3', palette: 'marble', baseY: -5, act: 3 });
    const c3 = (x, y, z, opts = {}) => spire3.cell(x, y, z, opts);

    // 1. Entry Terrace (y = 0) & Cube Pedestal
    const a3Entry = c3(2, 0, 3, { id: 'a3_entry' });
    const a3S1 = c3(1, 0, 3, { id: 'a3_s1' });
    const a3S2 = c3(0, 0, 3, { id: 'a3_s2' });
    c3(2, 0, 2, { walkable: false, palette: 'indigo' });
    c3(0, 1, 2, { walkable: false, palette: 'indigo' });

    // 2. East Wall Backing, Mid Astrolabe Terrace (y = 4) & Portal Pier
    c3(0, 4, 1, { walkable: false, palette: 'violet' });
    c3(-1, 4, 1, { walkable: false, palette: 'indigo' });
    c3(-1, 4, 0, { walkable: false, palette: 'violet' });
    const a3Mid = c3(0, 4, 0, { id: 'a3_mid' });
    const a3MidN = c3(0, 4, -1, { id: 'a3_mid_n' });
    c3(0, 3, -3, { walkable: false, palette: 'indigo' }); // a3_astro pier
    const a3PortalFloor = c3(2, 4, -3, { id: 'a3_p_floor' });
    c3(3, 4, -3, { walkable: false, palette: 'indigo' });

    // 3. Upper West Spire (x = -2, y = 7) & North Spire Pier
    c3(-2, 6, 1, { walkable: false, palette: 'violet' });
    c3(-2, 6, 0, { walkable: false });
    c3(-2, 4.36,-1,{ walkable:false,palette:'indigo' });
    const a3SpireRoof = b.wallTile(-2,7,0,UP,{id:'a3_spire_roof',pal:marble,
      inlayPal:marble,walkDir:Z_NEG,railPal:gold,trimStart:.16,act:3}).id;
    const a3SpireN = 'a3_spire_n';
    c3(-2, 5.85, -2, { walkable: false, palette: 'indigo' }); // submerged pier under a3_star_wing
    const a3NorthPier = c3(-2, 7, -5, { id: 'a3_north_pier' });
    // Keep the projection of the first crown tile clear in the final view.

    // 4. Curved Escher Gravity Galleries in Act III
    b.wallTile(0, 0.5, 2.5, Z_POS, { id: 'a3_ws1', pal: marble, inlayPal: marble, walkDir: UP, railPal: gold, trimStart: 0.42, act: 3 });
    b.gravityCornerTrim(new V(0, 0, 2.5), UP, Z_POS, gold, act3.group, 3, {
      kind: 'concave', radius: 0.46, stonePal: marble, runnerPal: violet, clickTileId: 'a3_ws1'
    });

    b.wallTile(0.5, 1.5, 1, X_POS, { id: 'a3_we1', pal: marble, inlayPal: marble, walkDir: Z_NEG, railPal: gold, act: 3 });
    b.wallTile(0.5, 1.5, 0, X_POS, { id: 'a3_we2', pal: marble, inlayPal: marble, walkDir: Z_NEG, railPal: gold, act: 3 });
    for (let i=1;i<=2;i++) {
      b.wallTile(.5,1.5+i,0,X_POS,{id:'a3_we_up'+i,pal:marble,inlayPal:violet,
        walkDir:UP,railPal:gold,trimEnd:i===2?.16:0,act:3});
    }
    b.gravityCornerTrim(new V(.5,4,0),X_POS,UP,gold,act3.group,3,{
      kind:'convex',radius:.21,stonePal:marble,runnerPal:violet,clickTileId:'a3_mid'});

    // View 1 West Spire Wall Gallery (x = -2.5, normal -X)
    b.wallTile(-2.5, 5.5, 1, X_NEG, { id: 'a3_p_wall', pal: marble, inlayPal: marble, walkDir: Z_NEG, railPal: gold, act: 3 });
    b.wallTile(-2.5, 5.5, 0, X_NEG, { id: 'a3_wall_seal', pal: indigo, inlayPal: gold, walkDir: Z_NEG, railPal: gold, act: 3 });
    b.gravityCornerTrim(new V(-2, 7.0, .5), Z_POS, UP, gold, act3.group, 3, {
      kind: 'convex', radius: 0.21, stonePal: marble, clickTileId: 'a3_spire_roof'
    });

    // 5. Floating View 3 Star Crown Sanctuary (-2, 7, -5) + (0, 0, -1) + 2*(+1, +1, -1) = (0, 9, -8)
    const a3SkyTable = new THREE.Group();
    act3.group.add(a3SkyTable);
    // Measure the sanctuary at its highest stop, including when entering
    // with the wing folded down or rotating before the platform has risen.
    act3.frame.landed = [a3SkyTable];
    hangingSpire(a3SkyTable, 9);
    const a3CrownDais = b.terrain({ name: 'a3CrownDais', parent: a3SkyTable, support: 'z', palette: 'marble', grounded: false, act: 3 });
    const a3CrownOpt = a3CrownDais.cell(0, 9, -8, { id: 'a3_crown_opt' });
    const a3Goal = a3CrownDais.cell(0, 9, -9, { id: 'goal', palette: 'gold' });

    a3CrownDais.cell(0, 9, -10, { walkable: false, palette: 'indigo' });

    // 6. Rideable Gravity Cube (`a3_cube`), Astrolabe (`a3_astro`), and Folding Star Wing (`a3_star_wing`)
    const a3Cube = new Rotator({
      builder: b, id: 'a3_cube',
      position: new V(0, 1.5, 2),
      axis: 'y', steps: 4, initialStep: 0,
      carryGravity: true, noRiderMove: false,
      dial: true, dialRadius: 0.34, dialPos: new V(0.72, -0.22, 0.72),
      dialColor: 0x352b5e, trimColor: 0xebc063,
      act: 3
    }).attach(act3.group);
    a3Cube.group.add(new THREE.Mesh(facet(new THREE.CylinderGeometry(0.45, 0.45, 0.90, 16)), indigo.material));
    a3Cube.group.add(new THREE.Mesh(facet(new THREE.CylinderGeometry(0.475, 0.475, 0.14, 16)), gold.material));
    // A single input shaft has two drums. Sharing the tile owner makes
    // rotation, cancellation, rider gravity and crossing protection identical.
    const upper = new THREE.Group();
    upper.position.set(-2,6.5,0);
    act3.group.add(upper);
    // Recess the dark barrel behind the ivory shoe, frame its two docks.
    const drum = new THREE.Mesh(facet(new THREE.CylinderGeometry(.45,.45,.93,24)),indigo.material);
    upper.add(drum);
    // The lower astrolabe projects directly behind the upper drum.
    b.pickers.push({object:drum,kind:'handle',ref:drum,mechanism:a3Cube,opaque:true,act:3});
    for (const part of [upper,a3Cube.group]) {
      for (const y of [-.326,.326]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(.463,.463,.064,24),gold.material);
        band.position.y = y;
        part.add(band);
      }
    }
    function ridingShoe(parent,id) {
      // A low shoulder and a central tongue leave the rider's head
      // exposed on the return sweep. Keep the full square touch volume.
      const seat = a3Cube.addTile(0,0,.5,id,marble,{
        parent,normal:Z_POS,thickness:.12,w:.84,d:.53,inlay:false
      });
      for (const slab of seat.children) slab.position.z=.175;
      const tongue = new THREE.Mesh(new THREE.BoxGeometry(.30,.112,.18),marble.material);
      tongue.position.set(0,-.056,-.176);
      tongue.userData.ridingTongue = true;
      seat.add(tongue);
      for (const x of [-.36,.36]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(.056,.034,.51),gold.material);
        rail.position.set(x,.015,.175);
        seat.add(rail);
      }
      const target = new THREE.Mesh(new THREE.BoxGeometry(.88,.14,.88),
        new THREE.MeshBasicMaterial({visible:false,side:THREE.DoubleSide}));
      target.position.y=-.048;
      seat.add(target);
    }
    ridingShoe(a3Cube.group,'a3_cube_face');
    ridingShoe(upper,'a3_wu1');
    // Second crank on the west wall. Its two brass bands match both
    // drums. A common mechanism owns the detents and the load interlock.
    const bearing = new THREE.Group();
    bearing.position.set(-2.51,4.48,0);
    bearing.rotation.y = -Math.PI/2;
    act3.group.add(bearing);
    for (const z of [.04,.19]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.08,16),gold.material);
      ring.rotation.x = Math.PI/2;
      ring.position.z = z;
      bearing.add(ring);
    }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(.155,.155,.42,16),indigo.material);
    axle.rotation.x = Math.PI/2;
    axle.position.z = .2;
    bearing.add(axle);
    const crank = new THREE.Group();
    crank.position.z = .42;
    bearing.add(crank);
    const westGrip = a3Cube.handle.clone();
    crank.add(westGrip);
    b.pickers.push({object:westGrip,kind:'handle',ref:westGrip,mechanism:a3Cube,act:3});
    b.animators.push(()=>{
      const view = ctx.getViewIndex();
      crank.rotation.z = a3Cube.group.rotation.y;
      westGrip.scale.copy(a3Cube.handle.scale);
      westGrip.visible = !a3Cube._handleHidden && (view === 1 || view === 2);
      westGrip.userData.pickDisabled = view !== 1 && view !== 2;
    });
    // An eccentric bearing brings the inlet drum clear of the wall on
    // the back half of its revolution, even with a rider on the far side.
    const stock = new THREE.Mesh(new THREE.BoxGeometry(.46,.092,.74),indigo.material);
    stock.position.set(0,.997,2);
    act3.group.add(stock);
    for (const x of [-.207,.207]) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(.052,.096,.75),gold.material);
      rack.position.x = x;
      stock.add(rack);
    }
    // Leave room behind the spire for the rear quadrant of the rider's
    // sweep. Only the west-facing detent raises the landing onto the roof.
    const northShoe = drivenStep(b,a3Cube,a3SpireN,[-2,7,-1],'marble',1.46,()=>{
      const angle = upper.rotation.y = a3Cube.group.rotation.y;
      const rear = Math.max(0,-Math.cos(angle));
      stock.position.z = a3Cube.group.position.z = 2 + rear;
      a3Cube.updateNodes();
      // On a backwards approach the north shoe must stay low until the
      // rim and the rider have both swept past it.
      return THREE.MathUtils.smoothstep(-Math.sin(angle),rear>0 ? .97 : .28,1);
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,2.56,12),violet.material);
    stem.position.set(-2,5.59,-1);
    northShoe.add(stem);
    for (const y of [6.3,6.49]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.083,12),gold.material);
      collar.position.set(-2,y,-1);
      northShoe.add(collar);
    }
    a3Cube.updateNodes();

    const a3Astro = new Rotator({
      builder: b, id: 'a3_astro', position: new V(0, 4, -3),
      axis: 'y', steps: 4, initialStep: 0,
      dial: true, dialPos: new V(.46, -.39, .46),
      dialColor: 0x352b5e, trimColor: 0xebc063,
      noRiderMove: false, act: 3
    }).attach(act3.group);
    a3Astro.addTile(-1, 0, 0, 'a3_as_w', gold);
    a3Astro.addTile(0, 0, 0, 'a3_as_c', violet);
    a3Astro.addTile(1, 0, 0, 'a3_as_e', gold);
    const a3AstroRing = gearRing({ radius: 0.62, teeth: 8, color: 0xebc063 });
    a3AstroRing.position.y = -0.46;
    a3Astro.group.add(a3AstroRing);
    a3Astro.updateNodes();

    const syncA3Crown = () => {
      const aligned = Math.abs(Math.sin(a3Astro.group.rotation.y));
      // The folded leaf counterbalances the upper dais. Unfolding
      // it trades headroom for a bridge to the north pier.
      const raised = Math.cos(a3StarWing.leaf.rotation.x);
      a3SkyTable.position.y = -1.6 * (1 - aligned) - 1.2 * (1 - raised);
      a3CrownDais.syncNodes();
    };
    a3Astro.onChange = syncA3Crown;
    a3Astro.supportsTile = id => ['a3_as_w','a3_as_e',a3CrownOpt,a3Goal].includes(id);

    const a3StarWing = new FoldingWing({
      builder: b, id: 'a3_star_wing',
      position: new V(-2, 7, -1.5),
      axis: 'x', closedAngle: 0, openAngle: -Math.PI / 2,
      initialOpen: false,
      handlePos: new V(0.62, 0.22, 0.15),
      handleFace: 'fixed',
      hideBarrel: true,
      dialColor: 0x352b5e, trimColor: 0x7ff0dc, lockRingColor: 0x7ff0dc,
      act: 3
    }).attach(act3.group);
    buildPalaceWallWing(a3StarWing, {
      height: 3, width: 1, wallPal: indigo, trimPal: gold, floorPal: marble, roofPal: marble,
      floorPrefix: 'a3_sw'
    });
    a3StarWing.onChange = syncA3Crown;
    a3StarWing.supportsTile = id => id === a3CrownOpt || id === a3Goal;
    a3StarWing.locked = true;
    a3StarWing.updateNodes();

    let a3WingUnlocked = false;
    g.chain([a3Entry, a3S1, a3S2, 'a3_ws1']);
    g.chain(['a3_we1', 'a3_we2', 'a3_we_up1', 'a3_we_up2', a3Mid, a3MidN]);
    g.chain(['a3_as_w', 'a3_as_c', 'a3_as_e']);
    g.link('a3_p_wall', 'a3_wall_seal');
    g.rule(['a3_wall_seal','a3_wu1'],()=>a3Cube.stepIndex===3);
    g.rule(['a3_wu1',a3SpireRoof],()=>a3Cube.stepIndex===0);
    g.link(a3SpireRoof,a3SpireN);
    g.chain(['a3_sw_1', 'a3_sw_2', 'a3_sw_3']);
    g.chain([a3CrownOpt, a3Goal]);

    g.rule(['a3_ws1', 'a3_cube_face'], () => a3Cube.stepIndex === 0);
    g.rule(['a3_cube_face', 'a3_we1'], () => a3Cube.stepIndex === 1);
    g.rule([a3MidN, 'a3_as_w'], () => a3Astro.stepIndex === 1);
    g.rule(['a3_as_e', a3PortalFloor], () => a3Astro.stepIndex === 0);
    g.rule([a3MidN, 'a3_as_e'], () => a3Astro.stepIndex === 3);
    g.rule(['a3_as_w', a3PortalFloor], () => a3Astro.stepIndex === 2);
    g.portal(a3PortalFloor, 'a3_p_wall');
    g.rule([a3SpireN, 'a3_sw_1'], () => a3StarWing.isOpen && !a3StarWing.inTransit);
    g.rule(['a3_sw_3', a3NorthPier], () => a3StarWing.isOpen && !a3StarWing.inTransit);
    g.rule([a3NorthPier, a3CrownOpt], () => !a3StarWing.isOpen && !a3StarWing.inTransit && !a3Astro.inTransit && a3Astro.stepIndex % 2 === 1 && ctx.getViewIndex() === 3);

    // Act III Portals, Sideways Lamps, Crowns & Armillary
    // A pressure ring at the far bearing signals the weight transfer.
    const northRing = new THREE.Mesh(new THREE.RingGeometry(.24,.34,8).rotateX(-Math.PI/2),gold.material);
    northRing.position.set(-2,7.014,-5);
    act3.group.add(northRing);
    const a3DoorFloor = portalDoor({ color: 0xebc063, pal: ink, back: 'z-' });
    a3DoorFloor.rotation.y = -Math.PI/2;
    b.decor(a3DoorFloor, { x: 2, y: 4, z: -3, w: 0.8, h: 0.95, d: 0.8, name: 'a3DoorFloor', soft: true, act: 3 });

    const a3DoorWall = portalDoor({ color: 0xebc063, pal: ink, back: 'z+' });
    a3DoorWall.quaternion.setFromUnitVectors(UP, X_NEG);
    b.decor(a3DoorWall, { x: -2.5, y: 5.5, z: 1, w: 0.80, h: 0.80, d: 0.80, normal: X_NEG, name: 'a3DoorWall', soft: true, act: 3 });

    const a3SealProp = pressurePlate({ color: 0x7ff0dc, pal: marble });
    a3SealProp.quaternion.setFromUnitVectors(UP, X_NEG);
    b.decor(a3SealProp, { x: -2.5, y: 5.5, z: 0, w: 0.86, h: 0.16, d: 0.86, normal: X_NEG, name: 'a3SealProp', soft: true, act: 3 });

    b.decor(dome({ roof: 'star', radius: 0.42, height: 1.10, bodyPal: indigo, gold: 0xffe0a0 }),
      { x: 2, y: 0, z: 2, w: 0.86, h: 1.55, d: 0.86, name: 'a3EntryDome', act: 3 });
    b.decor(opticalMarker(), { x: -2, y: 7, z: -5, w: 0.8, h: 0.02, d: 0.8, name: 'l9Opt3_a', soft: true, act: 3 });
    b.decor(opticalMarker(), { x: 0, y: 9, z: -8, w: 0.8, h: 0.02, d: 0.8, parent: a3SkyTable, name: 'l9Opt3_b', soft: true, act: 3 });

    b.decor(goalAltar({ gem: 0xffe08a, pal: gold, halo: 0xefe8ff }),
      { x: 0, y: 9, z: -9, w: 0.9, h: 1.7, d: 0.9, parent: a3SkyTable, name: 'a3GoalAltar', soft: true, act: 3 });
    b.decor(dome({ roof: 'star', radius: 0.44, height: 1.15, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 0, y: 9, z: -10, w: 0.88, h: 1.65, d: 0.88, parent: a3SkyTable, name: 'a3GoalDome', act: 3 });
    b.decor(armillaryRing({ radius: 1.8, color: 0xebc063, accent: 0xa48ee0 }),
      { x: -9.5, y: 6.75, z: -1.5, w: 3.8, h: 3.8, d: 3.8, name: 'a3Armillary', soft: true, noFrame: true, act: 3 });

    const water3 = water({ size: 44, deep: 0x15102b, shallow: 0x2c2352, opacity: 0.92 });
    water3.position.y = -4.6;
    water3.userData.noFrame = true;
    act3.group.add(water3);

    const compass3 = orbitControl({
      style: 'floating_armillary',
      radius: 6.85,
      color: 0xebc063,
      accent: 0x745ea8,
      stoneColor: 0x352a5c
    });
    compass3.position.set(-0.5, -0.8, -1.5);
    act3.group.add(compass3);

    /* ============================================================ RUNTIME */
    const carrier = passageDeck(act1.group, 'orbit', marble, 0, 4, -6);
    const carrier2 = passageDeck(skyTable, 'orbit', marble, 0, 7, -9);
    let transitioned = false;
    let transitioned3 = false;

    const deployUpperWallSteps = () => {
      if (wallStepsOut) return;
      wallStepsOut = true;
      sound.playSwitch();
      new TWEEN.Tween(wallSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new V(.55,3.5,-2),0xebc063);
      clock.locked = true;
    };

    const unlockStarWing = () => {
      if (starWingUnlocked) return;
      starWingUnlocked = true;
      starWing.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(westSealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new V(-3.55, 3.5, 2), 0x7ff0dc);
      ctx?.spawnPulse?.(new V(0, 4.1, -2.5), 0x7ff0dc);
      ctx?.shiftAtmosphere?.({ skyTop: '#33245e', skyBottom: '#8872b8', haze: '#614e94', hazeAmount: 0.18 });
    };

    const releaseClutch = () => {
      if (!orrCoupled) return;
      orrCoupled = false;
      orrB.locked = orrCoupled;
      sound.playSwitch();
      wallClutchProp.userData.setState(!orrCoupled);
      ringOA.userData.setCoupled(orrCoupled);
      ringOB.userData.setCoupled(orrCoupled);
      collarOA.userData.setCoupled(orrCoupled);
      a2RelayProp.userData.setMode(orrCoupled ? 0 : 1);
      ctx?.spawnPulse?.(new V(-1, 2.58, 0), orrCoupled ? 0xebc063 : 0x7ff0dc);
      g.refresh();
    };

    const unlockA3Wing = () => {
      if (a3WingUnlocked) return;
      a3WingUnlocked = true;
      // The wall plate indexes the shared shaft to the west landing.
      // Once the rider is aboard the roof and north shoe are manual.
      if (!a3Cube.inTransit && a3Cube.stepIndex!==3) a3Cube.step(3-a3Cube.stepIndex);
      a3StarWing.locked = false;
      sound.playSwitch();
      new TWEEN.Tween(a3SealProp.userData.pad.position).to({ y: 0.02 }, 180).start();
      ctx?.spawnPulse?.(new V(-2.55, 5.5, 0), 0x7ff0dc);
      ctx?.spawnPulse?.(new V(-2, 7.1, -1.5), 0x7ff0dc);
      ctx?.shiftAtmosphere?.({ skyTop: '#312059', skyBottom: '#947dc4', haze: '#69539e', hazeAmount: 0.16 });
    };

    const enterInner = () => {
      if (transitioned) return;
      transitioned = true;
      syncSkyDais();
      ctx?.transitionAct({
        fromAct: 1,
        toAct: 2,
        entryNodeId: 'a2_entry',
        carrier,
        skyTop: '#241a4a',
        skyBottom: '#7862a8',
        haze: '#564385',
        hazeAmount: 0.2,
        ambientFreq: 233.08,
        ambientMode: 'celestial',
        frameOpts: act2.frame
      });
    };

    const enterAct3 = () => {
      if (transitioned3) return;
      transitioned3 = true;
      syncA3Crown();
      ctx?.transitionAct({
        fromAct: 2,
        toAct: 3,
        entryNodeId: 'a3_entry',
        carrier: carrier2,
        skyTop: '#1c1438',
        skyBottom: '#6a529a',
        haze: '#483874',
        hazeAmount: 0.19,
        ambientFreq: 261.63,
        ambientMode: 'celestial',
        frameOpts: act3.frame
      });
    };

    const handleViews = { atrium_cube:[0,3], wall_clock:[0,1], star_wing:[0,1], orr_a:[0,1], orr_b:[0,3],
      a3_cube:[0,3], a3_astro:[0,3], a3_star_wing:[1,3] };
    for (const m of b.mechanisms) m.handleViews = handleViews[m.id];
    return {
      initialAct: 1,
      rotatable: true,
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: act1.frame,

      puzzleState: () => [wallStepsOut,starWingUnlocked,orrCoupled,a3WingUnlocked],
      onEnterNode(id) {
        if (id === 'wall_e_seal') deployUpperWallSteps();
        else if (id === 'west_wall_seal') unlockStarWing();
        else if (id === 'act_portal') enterInner();
        else if (id === 'a2_wall_clutch') releaseClutch();
        else if (id === 'act2_portal') enterAct3();
        else if (id === 'a3_wall_seal') unlockA3Wing();
        else if (id === a3NorthPier && a3StarWing.isOpen && !a3StarWing.inTransit) {
          // Stepping off the leaf releases its load and lifts the far dais.
          a3StarWing.step();
        }
      }
    };
  }
};
