// Level 1 · 起步之谷 — The Valley of Beginnings
// Teaches: tap a stone to walk, and the first mechanism — a pressure plate
// that raises a flight of pillars out of the void.

import {
  dome, minaret, pillar, lantern, arch, pressurePlate, goalAltar, cypress, water
} from '../core/props.js';
import { sound } from '../audio.js';

export const level1 = {
  id: 1,
  title: '第一章 · 起步之谷',
  subtitle: 'The Valley of Beginnings',
  description: '轻触石阶前行；踩下地砖机关，唤醒沉睡的石柱。',
  theme: {
    skyTop: '#ffeecd', skyBottom: '#f7c489', accent: '#d96a3f',
    haze: '#ffdcb0', hazeAmount: 0.15
  },
  ambientFreq: 146.83,

  build(b) {
    b.pal('stone', 0xe6d3b6, { top: 0xfdf5e6, lit: 0xe6d3b6, shade: 0xc4a985, core: 0xa08a6c });
    b.pal('terra', 0xd2704a, { top: 0xef9d76, lit: 0xd2704a, shade: 0xac5735, core: 0x844026 });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deeprock', 0xcdb694, { top: 0xe8d6b6, lit: 0xcdb694, shade: 0xac9271, core: 0x8a7458 });

    const stone = b.get('stone'), terra = b.get('terra'), gold = b.get('gold');

    // ------------------------------------------------------------ terrain
    const rock = b.terrain({ name: 'rock', palette: 'stone', baseY: -6 });

    // Start terrace
    const start = rock.cell(0, 2, 2, { id: 'start' });
    const startB = rock.cell(1, 2, 2, { id: 'start_b' });
    rock.cell(0, 2, 1, { walkable: false });
    rock.cell(1, 2, 1, { walkable: false });
    rock.cell(2, 2, 2, { walkable: false });

    // Staircase down
    const stair = rock.stairs(3, 2, 2, 'x+', 2);

    // Plaza plateau (the walk is carved into a solid mass)
    rock.slab(5, -1, 2, 4, 0, { walkable: false });
    rock.cell(8, 0, 1, { walkable: false });
    const p1 = rock.cell(5, 0, 2, { id: 'p1' });
    const p2 = rock.cell(6, 0, 2, { id: 'p2' });
    const p3 = rock.cell(7, 0, 2, { id: 'p3' });
    const p4 = rock.cell(7, 0, 1, { id: 'p4' });
    const plate = rock.cell(7, 0, 0, { id: 'plate' });
    rock.slab(5, -1, 2, 4, -1, { walkable: false });

    // ------------------------------------------------------- rising steps
    const risers = new THREE.Group();
    risers.position.y = -9;
    b.group.add(risers);
    const riseTerrain = b.terrain({ name: 'risers', palette: 'terra', baseY: -16, parent: risers });
    const r1 = riseTerrain.cell(7, 1, -1, { id: 'rise1' });
    const r2 = riseTerrain.cell(7, 2, -2, { id: 'rise2' });
    const goalCell = riseTerrain.cell(7, 3, -3, { id: 'goal' });

    b.decor(goalAltar({ gem: 0xffc857, pal: terra, halo: 0xfff3d6 }),
      { x: 7, y: 3, z: -3, w: 1, h: 1.7, d: 1, name: 'goalAltar', parent: risers, soft: true });

    // ------------------------------------------------------------- links
    let platePressed = false;
    let rising = false;

    const g = b.graph;
    g.chain([start, startB, stair[0], stair[1], p1, p2, p3, p4, plate]);
    g.rule([plate, r1, r2, goalCell], () => platePressed);

    // ------------------------------------------------ background skyline
    const sky = b.terrain({ name: 'skyline', palette: 'deeprock', baseY: -9 });
    sky.cell(2, 1, -2, { walkable: false });
    sky.cell(-2, 0, -1, { walkable: false });

    // -------------------------------------------------------------- decor
    // Gateway arch over the plaza walkway
    b.decor(pillar({ height: 0.95, radius: 0.24, pal: stone }), { x: 6, y: 0, z: 1, w: 0.6, h: 0.95, d: 0.6, name: 'gateL' });
    b.decor(pillar({ height: 0.95, radius: 0.24, pal: stone }), { x: 8, y: 0, z: 1, w: 0.6, h: 0.95, d: 0.6, name: 'gateR' });
    b.decor(arch({ span: 2.0, spring: 0.72, thick: 0.36, depth: 0.44, pal: stone }),
      { x: 7, y: 0.95, z: 1, w: 2.36, h: 1.9, d: 0.44, name: 'gateArch' });

    // Pavilion on the start terrace
    b.decor(dome({ radius: 0.58, height: 1.2, bodyPal: terra, gold: 0xffe0a0 }),
      { x: 2, y: 2, z: 2, w: 1.25, h: 1.75, d: 1.25, name: 'startDome' });

    // Skyline (background only — never occludes the path)
    b.decor(dome({ radius: 0.6, height: 1.25, bodyPal: stone, gold: 0xffe0a0 }),
      { x: 2, y: 1, z: -2, w: 1.25, h: 1.8, d: 1.25, name: 'farDome', noFrame: true });
    b.decor(minaret({ height: 1.5, radius: 0.26, pal: terra, gold: 0xffd98a }),
      { x: -2, y: 0, z: -1, w: 0.7, h: 2.1, d: 0.7, name: 'farSpire', noFrame: true });

    // Ground dressing
    b.decor(cypress({ height: 1.75, color: 0x76a06b }), { x: 5, y: 0, z: 1, w: 0.7, h: 1.75, d: 0.7, name: 'tree1', soft: true });
    b.decor(cypress({ height: 1.35, color: 0x86ad78 }), { x: 6, y: 0, z: -1, w: 0.6, h: 1.35, d: 0.6, name: 'tree2', soft: true });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }), { x: 5, y: 0, z: -1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }), { x: 6, y: 0, z: 0, w: 0.42, h: 0.95, d: 0.42, name: 'lamp2', soft: true });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }), { x: 1, y: 2, z: 1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp3', soft: true });

    // ---------------------------------------------------------- mechanism
    const plateProp = pressurePlate({ color: 0xd96a3f, pal: gold });
    b.decor(plateProp, { x: 7, y: 0, z: 0, w: 0.95, h: 0.4, d: 0.95, name: 'plateProp', soft: true });

    const waterMesh = water({ size: 30, deep: 0x4aa79b, shallow: 0xa9e6dc, opacity: 0.94 });
    waterMesh.position.y = -3.4;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    const press = () => {
      if (platePressed || rising) return;
      rising = true;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: -0.06 }, 180).start();
      new TWEEN.Tween(risers.position)
        .to({ y: 0 }, 1300)
        .easing(TWEEN.Easing.Back.Out)
        .onComplete(() => {
          platePressed = true;
          rising = false;
          sound.playRotateSnap();
          b.graph.refresh();
        })
        .start();
    };

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -1.4 },
      onEnterNode(id) {
        if (id === 'plate') press();
      }
    };
  }
};
