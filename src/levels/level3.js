// Level 3 · 错视之桥 — The Optical Chasm
// The signature Monument Valley illusion: one point and another point offset
// by t·(1,1,1) land on exactly the same screen pixel in an isometric view.
// The pivot arm's tip therefore appears to touch a landing that is really
// two units higher and two units deeper.

import { dome, minaret, pillar, lantern, arch, goalAltar, cypress, water } from '../core/props.js';
import { Rotator } from '../mechanisms.js';

export const level3 = {
  id: 3,
  title: '第三章 · 错视之桥',
  subtitle: 'The Optical Chasm',
  description: '视角即现实：看似平齐的两级石阶，其实相隔深渊。',
  theme: {
    skyTop: '#efe6fb', skyBottom: '#cbb8ea', accent: '#7a5cc4',
    haze: '#ddd0f4', hazeAmount: 0.18
  },
  ambientFreq: 174.61,

  build(b) {
    b.pal('lilac', 0x9b83cf, { top: 0xd3c4ef, lit: 0x9b83cf, shade: 0x7a63ab, core: 0x5b4884 });
    b.pal('pale', 0xd9cdf0, { top: 0xf4edff, lit: 0xd9cdf0, shade: 0xb6a4d8, core: 0x937fb8 });
    b.pal('plum', 0x7a5aa8, { top: 0xa98bd4, lit: 0x7a5aa8, shade: 0x5b4182, core: 0x402c5e });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deep', 0x6d5a96, { top: 0x9d8ac2, lit: 0x6d5a96, shade: 0x50406f, core: 0x382c50 });

    const lilac = b.get('lilac'), pale = b.get('pale'), plum = b.get('plum');

    const rock = b.terrain({ name: 'rock', palette: 'lilac', baseY: -8 });

    // ------------------------------------------------------- lower plaza
    const start = rock.cell(0, 0, 0, { id: 'start' });
    rock.cell(0, 0, 1, { walkable: false });
    rock.cell(1, 0, 1, { walkable: false });
    rock.cell(-1, 0, 0, { walkable: false });

    // The pivot: a stone drum the arm swings around
    const hub = rock.cell(2, 0, 0, { id: 'hub' });

    // -------------------------------------------------- the far citadel
    // Appears exactly one cell to the +x of the arm tip, but sits at y = 2.
    const land = rock.cell(6, 2, 2, { id: 'land' });
    const land2 = rock.cell(6, 2, 1, { id: 'land2' });
    const land3 = rock.cell(7, 2, 1, { id: 'land3' });
    const land4 = rock.cell(8, 2, 1, { id: 'land4' });
    rock.cell(7, 2, 2, { walkable: false });
    rock.cell(8, 2, 2, { walkable: false });

    // Ascent to the summit
    const stair = rock.stairs(8, 4, -1, 'z+', 2, { palette: 'pale' });
    const goalCell = rock.cell(8, 4, -2, { id: 'goal' });
    rock.cell(7, 4, -2, { walkable: false });
    rock.cell(9, 4, -1, { walkable: false });

    // Background skyline
    const sky = b.terrain({ name: 'sky', palette: 'deep', baseY: -11 });
    sky.cell(4, 4, 5, { walkable: false });
    sky.cell(-2, 2, 2, { walkable: false });

    // ---------------------------------------------------------- the arm
    const arm = new Rotator({
      builder: b, id: 'optical_arm', position: new THREE.Vector3(2, 0, 0),
      axis: 'y', steps: 4, initialStep: 1, dial: false
    }).attach();
    arm.addTile(-1, 0, 0, 'arm_l', pale);
    arm.addTile(1, 0, 0, 'arm_r', pale);
    arm.updateNodes();

    // ------------------------------------------------------------- links
    const g = b.graph;
    g.chain([land, land2, land3, land4, stair[1], stair[0], goalCell]);
    g.rule(['start', 'arm_l', 'hub', 'arm_r', 'land'], () => arm.stepIndex === 0);

    // -------------------------------------------------------------- decor
    const altar = goalAltar({ gem: 0xc9a6ff, pal: plum, halo: 0xf3ecff });
    b.decor(altar, { x: 8, y: 4, z: -2, w: 1, h: 1.7, d: 1, name: 'altar', soft: true });

    b.decor(arch({ span: 2.0, spring: 0.6, thick: 0.34, depth: 0.4, pal: pale }),
      { x: 0, y: 0.9, z: 1, w: 2.34, h: 1.77, d: 0.4, name: 'archA' });
    b.decor(pillar({ height: 0.9, radius: 0.2, pal: lilac }), { x: -1, y: 0, z: 1, w: 0.5, h: 0.9, d: 0.5, name: 'archL' });
    b.decor(pillar({ height: 0.9, radius: 0.2, pal: lilac }), { x: 1, y: 0, z: 1, w: 0.5, h: 0.9, d: 0.5, name: 'archR' });

    b.decor(dome({ radius: 0.6, height: 1.3, bodyPal: plum, gold: 0xffe0a0 }),
      { x: 4, y: 4, z: 5, w: 1.3, h: 1.85, d: 1.3, name: 'skyDome', noFrame: true });
    b.decor(minaret({ height: 1.5, radius: 0.26, pal: plum, gold: 0xffd98a }),
      { x: -2, y: 2, z: 2, w: 0.7, h: 2.1, d: 0.7, name: 'skySpire', noFrame: true });

    b.decor(dome({ radius: 0.5, height: 1.1, bodyPal: plum, gold: 0xffe0a0 }),
      { x: 7, y: 2, z: 2, w: 1.1, h: 1.6, d: 1.1, name: 'landDome' });
    b.decor(pillar({ height: 1.1, radius: 0.18, pal: pale }), { x: 9, y: 4, z: -1, w: 0.45, h: 1.1, d: 0.45, name: 'summitPillar' });

    b.decor(cypress({ height: 1.6, color: 0x7f6fae }), { x: -1, y: 0, z: 0, w: 0.7, h: 1.6, d: 0.7, name: 'tree1', soft: true });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }), { x: 0, y: 0, z: 1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }), { x: 6, y: 2, z: 2.4, w: 0.42, h: 0.95, d: 0.42, name: 'lamp2', soft: true });

    const waterMesh = water({ size: 34, deep: 0x5b4a86, shallow: 0xb9a8e0, opacity: 0.92 });
    waterMesh.position.y = -2.4;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 }
    };
  }
};
