// Level 6 · 乌鸦栖木 — The Crow's Roost
// A twilight rampart. Crow sentries pace the wall-walk; the far half of the
// north wall is broken away, and the only way across is the roost arm — a
// rotating bridge that the stone plate at the head of the side gallery swings
// back into line.

import {
  dome, minaret, pillar, lantern, arch, pressurePlate, goalAltar, banner, water
} from '../core/props.js';
import { Rotator } from '../mechanisms.js';
import { Crow } from '../entities.js';
import { sound } from '../audio.js';

export const level6 = {
  id: 6,
  title: '第六章 · 乌鸦栖木',
  subtitle: "The Crow's Roost",
  description: '沿城垛前行，登上侧廊踩下石砖——栖木旋臂会替你在断墙上架起通路。',
  theme: {
    skyTop: '#241d3c', skyBottom: '#6b4870', accent: '#ffb454',
    haze: '#3c2c55', hazeAmount: 0.24
  },
  ambientFreq: 130.81,

  build(b) {
    // Pale lavender walkway against a much darker structural mass: the route
    // has to read at a glance from the isometric camera.
    b.pal('night', 0x6a61a0, { top: 0x9d95cc, lit: 0x6a61a0, shade: 0x4a4278, core: 0x2e2a52 });
    b.pal('shadow', 0x413a68, { top: 0x5a5388, lit: 0x413a68, shade: 0x2e2a52, core: 0x1d1a38 });
    b.pal('plum', 0x764f77, { top: 0xa87ba8, lit: 0x764f77, shade: 0x553a56, core: 0x392739 });
    b.pal('amber', 0xd99a44, { top: 0xffd489, lit: 0xd99a44, shade: 0xac7526, core: 0x7f5617 });
    b.pal('gold', 0xe8b44a, { top: 0xffe39c, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });

    const night = b.get('night'), shadow = b.get('shadow'), plum = b.get('plum');
    const amber = b.get('amber'), gold = b.get('gold');

    /* ----------------------------------------------------------- terrain */
    const rock = b.terrain({ name: 'rampart', palette: 'night', baseY: -6 });
    const ledge = (x, y, z) => rock.cell(x, y, z, { walkable: false, palette: 'shadow' });

    // Start plaza — the fat east end of the rampart.
    const start = rock.cell(5, 0, 1, { id: 'start' });
    const plazaA = rock.cell(4, 0, 1, { id: 'plaza_a' });
    const plazaB = rock.cell(4, 0, 0, { id: 'plaza_b' });
    const plazaC = rock.cell(5, 0, 0, { id: 'plaza_c' });
    ledge(5, 0, -1);                              // pavilion
    ledge(4, 0, -1);                              // spire

    // East arm of the wall-walk — patrolled by the crows.
    const east = [];
    for (let z = 0; z <= 6; z++) east.push(rock.cell(3, 0, z, { id: 'east' + z }));

    // Gate arch over the wall-walk, plus two lamp ledges one step lower.
    ledge(2, 0, 4);
    ledge(4, 0, 4);
    ledge(4, -1, 2);
    ledge(4, -1, 5);

    // North wall — broken in the middle (x = 2, 1, 0) by the roost arm.
    const nwWest = rock.cell(-1, 0, 6, { id: 'nw_west' });
    const nwCorner = rock.cell(-2, 0, 6, { id: 'nw_corner' });

    // West arm, climbing to the roost.
    const west = [];
    for (let z = 5; z >= 2; z--) west.push(rock.cell(-2, 0, z, { id: 'west' + z }));
    ledge(-2, 0, 1);                              // under the roost stair
    ledge(-2, 0, 0);                              // under the roost
    ledge(-1, 0, 3);                              // arch foot
    ledge(-3, 0, 3);                              // arch foot
    ledge(-1, -1, 5);                             // lamp ledge
    ledge(-3, -1, 2);                             // lamp ledge

    // The roost itself, one level up at the head of the west arm.
    const roostStep = rock.stairs(-2, 1, 1, 'z+', 1, { id: 'roost_step' })[0];
    const roostA = rock.cell(-2, 1, 0, { id: 'roost_a' });
    const roostB = rock.cell(-2, 1, -1, { id: 'roost_b' });
    const roostC = rock.cell(-3, 1, 0, { id: 'roost_c' });
    const goal = rock.cell(-3, 1, -1, { id: 'goal' });
    ledge(-4, 1, -1);                             // banner
    ledge(-3, 1, -2);                             // roost dome
    ledge(-1, 1, -1);                             // spire

    // Side gallery — a two-stage climb out of the courtyard to the plate.
    const galStep = rock.stairs(2, 1, 3, 'x+', 1, { id: 'gal_step' })[0];
    ledge(2, 0, 3);                               // pier under the first flight
    const galA = rock.cell(1, 1, 3, { id: 'gal_a' });
    const galStep2 = rock.stairs(1, 2, 2, 'z+', 1, { id: 'gal_step2' })[0];
    ledge(1, 1, 2);                               // pier under the second flight
    const plate = rock.cell(1, 2, 1, { id: 'plate' });
    ledge(0, 1, 2);                               // courtyard shrine
    ledge(0, 2, 1);                               // lamp at the head of the stair
    ledge(2, 2, 1);                               // banner beside the plate

    /* --------------------------------------------------------- the arm */
    const arm = new Rotator({
      builder: b, id: 'roost_arm', position: new THREE.Vector3(1, 0, 6),
      axis: 'y', steps: 4, initialStep: 3, dial: false
    }).attach();
    arm.addTile(-1, 0, 0, 'arm_w', amber);
    arm.addTile(0, 0, 0, 'arm_c', amber);
    arm.addTile(1, 0, 0, 'arm_e', amber);
    // Brass crank so the grab target reads as something you can swing.
    const crank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xd9a05a })
    );
    crank.position.y = 0.28;
    arm.tiles[1].object.add(crank);
    const knob = new THREE.Mesh(
      new THREE.TorusGeometry(0.17, 0.05, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd54f })
    );
    knob.position.y = 0.6;
    knob.rotation.y = Math.PI / 4;
    arm.tiles[1].object.add(knob);
    // Plinth under the pivot so the arm is not hanging in the void.
    ledge(1, -1, 6);

    /* ------------------------------------------------------------ graph */
    const g = b.graph;
    g.chain(['plaza_c', 'start']);
    g.chain(['plaza_c', 'plaza_b']);
    g.chain(['start', 'plaza_a', 'plaza_b', 'east0']);
    g.chain(east.map((_, i) => 'east' + i));
    g.chain(['nw_west', 'nw_corner', 'west5', 'west4', 'west3', 'west2',
      'roost_step', 'roost_a', 'roost_b', 'goal']);
    g.chain(['roost_a', 'roost_c', 'goal']);
    g.chain(['east3', 'gal_step', 'gal_a', 'gal_step2', 'plate']);

    // The arm is the bridge: it only joins the two halves of the north wall
    // once it has been swung back into line with the wall.
    g.rule(['east6', 'arm_e', 'arm_c', 'arm_w', 'nw_west'], () => arm.stepIndex % 2 === 0);
    arm.updateNodes();

    /* ----------------------------------------------------------- decor */
    // Pavilion + spire on the terrace behind the start plaza.
    b.decor(dome({ radius: 0.56, height: 1.35, bodyPal: plum, gold: 0xffd489 }),
      { x: 5, y: 0, z: -1, w: 1.25, h: 1.9, d: 1.25, name: 'startDome' });
    b.decor(minaret({ height: 1.5, radius: 0.24, pal: plum, gold: 0xffd98a }),
      { x: 4, y: 0, z: -1, w: 0.6, h: 2.1, d: 0.6, name: 'startSpire' });

    // Big gate over the wall-walk.
    b.decor(pillar({ height: 0.95, radius: 0.24, pal: shadow }),
      { x: 2, y: 0, z: 4, w: 0.6, h: 0.95, d: 0.6, name: 'gateL1' });
    b.decor(pillar({ height: 0.95, radius: 0.24, pal: shadow }),
      { x: 4, y: 0, z: 4, w: 0.6, h: 0.95, d: 0.6, name: 'gateR1' });
    b.decor(arch({ span: 2.0, spring: 0.72, thick: 0.36, depth: 0.44, pal: shadow }),
      { x: 3, y: 0.95, z: 4, w: 2.36, h: 1.9, d: 0.44, name: 'gateArch1' });

    // Narrower gate over the west arm.
    b.decor(pillar({ height: 0.78, radius: 0.19, pal: shadow }),
      { x: -1, y: 0, z: 3, w: 0.5, h: 0.78, d: 0.5, name: 'gateL2' });
    b.decor(pillar({ height: 0.78, radius: 0.19, pal: shadow }),
      { x: -3, y: 0, z: 3, w: 0.5, h: 0.78, d: 0.5, name: 'gateR2' });
    b.decor(arch({ span: 2.0, spring: 0.56, thick: 0.28, depth: 0.38, pal: shadow }),
      { x: -2, y: 0.78, z: 3, w: 2.28, h: 1.7, d: 0.38, name: 'gateArch2' });

    // Amber lamps. The ledges sit one step below the walk so they never crowd
    // the route.
    b.decor(lantern({ color: 0xffb454, post: 0.55 }), { x: 4, y: -1, z: 2, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }), { x: 4, y: -1, z: 5, w: 0.42, h: 0.95, d: 0.42, name: 'lamp2', soft: true });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }), { x: -1, y: -1, z: 5, w: 0.42, h: 0.95, d: 0.42, name: 'lamp3', soft: true });
    b.decor(lantern({ color: 0xffb454, post: 0.55 }), { x: -3, y: -1, z: 2, w: 0.42, h: 0.95, d: 0.42, name: 'lamp4', soft: true });
    b.decor(lantern({ color: 0xffd68a, post: 0.6 }), { x: 0, y: 2, z: 1, w: 0.44, h: 1.0, d: 0.44, name: 'lamp5', soft: true });

    // Courtyard shrine, tucked under the gallery.
    b.decor(dome({ radius: 0.46, height: 1.2, bodyPal: plum, gold: 0xffd489 }),
      { x: 0, y: 1, z: 2, w: 1.0, h: 1.72, d: 1.0, name: 'courtDome' });

    // The roost: dome, spire, banner and the sacred altar.
    b.decor(dome({ radius: 0.62, height: 1.5, bodyPal: plum, gold: 0xffe0a0 }),
      { x: -3, y: 1, z: -2, w: 1.35, h: 2.1, d: 1.35, name: 'roostDome' });
    b.decor(minaret({ height: 1.35, radius: 0.22, pal: plum, gold: 0xffd98a }),
      { x: -1, y: 1, z: -1, w: 0.6, h: 1.9, d: 0.6, name: 'roostSpire' });
    b.decor(banner({ height: 1.5, color: 0xffb454, pal: plum }),
      { x: -4, y: 1, z: -1, w: 0.5, h: 1.5, d: 0.5, name: 'roostBanner', soft: true });
    b.decor(goalAltar({ gem: 0xffc266, pal: amber, halo: 0xfff0d0 }),
      { x: -3, y: 1, z: -1, w: 1, h: 1.7, d: 1, name: 'goalAltar', soft: true });

    // Banner beside the plate, and the stone plate itself.
    b.decor(banner({ height: 1.45, color: 0xffd06a, pal: plum }),
      { x: 2, y: 2, z: 1, w: 0.5, h: 1.45, d: 0.5, name: 'plateBanner', soft: true });
    const plateProp = pressurePlate({ color: 0xffb454, pal: gold });
    b.decor(plateProp, { x: 1, y: 2, z: 1, w: 0.95, h: 0.4, d: 0.95, name: 'plateProp', soft: true });

    /* -------------------------------------------------------- the crows */
    const crows = [
      new Crow([new THREE.Vector3(3, 0, 1), new THREE.Vector3(3, 0, 5)]),
      new Crow([new THREE.Vector3(-2, 0, 5), new THREE.Vector3(-2, 0, 2)]),
      new Crow([new THREE.Vector3(1, 1, 3), new THREE.Vector3(2, 0.5, 3)])
    ];
    crows.forEach(c => b.group.add(c.group));

    /* ----------------------------------------------------------- water */
    const waterMesh = water({ size: 40, deep: 0x1d1836, shallow: 0x4c3a6a, opacity: 0.95 });
    waterMesh.position.y = -2.7;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    /* ------------------------------------------------------- mechanism */
    let tripped = false;

    const tripPlate = () => {
      if (tripped) return;
      tripped = true;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: -0.06 }, 180).start();
      if (arm.stepIndex % 2 !== 0) arm.step(1);
      else { sound.playRotateSnap(); b.graph.refresh(); }
    };

    let crowClock = 0;

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 },

      onEnterNode(id) {
        if (id === 'plate') tripPlate();
      },

      update(time, dt) {
        crowClock += dt;
        if (crowClock > 1.05) {
          crowClock = 0;
          for (const c of crows) c.stepPatrol();
        }
      },

      destroy() {
        for (const c of crows) c.destroy();
      }
    };
  }
};
