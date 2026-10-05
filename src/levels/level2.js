// Level 2 · 旋轴之径 — Path of the Pivot
// Teaches: grab the arm and drag it (or click it) to swing the bridge into
// place. The arm is a real object in the world — nothing else turns.

import { dome, minaret, pillar, lantern, goalAltar, cypress, water } from '../core/props.js';
import { Rotator } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level2 = {
  id: 2,
  title: '第二章 · 旋轴之径',
  subtitle: 'Path of the Pivot',
  description: '拖动中央的铜制旋臂，把浮桥对准两岸。',
  theme: {
    skyTop: '#dff3ee', skyBottom: '#9fd9d0', accent: '#0f8f83',
    haze: '#c7ece5', hazeAmount: 0.16
  },
  ambientFreq: 164.81,

  build(b) {
    b.pal('jade', 0x64b3a8, { top: 0xa9e0d6, lit: 0x64b3a8, shade: 0x459184, core: 0x2f6d63 });
    b.pal('teak', 0xb07d5a, { top: 0xe0b48c, lit: 0xb07d5a, shade: 0x8a5f41, core: 0x66432c });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deepjade', 0x4d9187, { top: 0x7fc0b5, lit: 0x4d9187, shade: 0x376e66, core: 0x27524c });

    const jade = b.get('jade'), teak = b.get('teak');

    // ------------------------------------------------------------ islands
    const banks = b.terrain({ name: 'banks', palette: 'jade', baseY: -7 });
    const start = banks.cell(0, 1, 0, { id: 'start' });
    const left = banks.cell(1, 1, 0, { id: 'left' });
    banks.cell(0, 1, -1, { walkable: false });
    banks.cell(1, 1, 1, { walkable: false });

    const right = banks.cell(5, 1, 0, { id: 'right' });
    const r2 = banks.cell(5, 1, -1, { id: 'r2' });
    const goalCell = banks.cell(5, 1, -2, { id: 'goal' });
    banks.cell(6, 1, 0, { walkable: false });
    banks.cell(4, 1, 0, { walkable: false });

    // Background skyline
    const sky = b.terrain({ name: 'sky', palette: 'deepjade', baseY: -10 });
    sky.cell(3, 3, 2, { walkable: false });
    sky.cell(-2, 2, 1, { walkable: false });

    // ---------------------------------------------------------- the pivot
    banks.cell(3, 0, 0, { walkable: false });

    const arm = new Rotator({
      builder: b, id: 'pivot_arm', position: new THREE.Vector3(3, 1, 0),
      axis: 'y', steps: 4, initialStep: 1, dial: false
    }).attach();
    const a1 = arm.addTile(-1, 0, 0, 'arm_a', teak);
    const a2 = arm.addTile(0, 0, 0, 'arm_b', teak);
    const a3 = arm.addTile(1, 0, 0, 'arm_c', teak);
    const A1 = 'arm_a', A2 = 'arm_b', A3 = 'arm_c';

    // Brass crank on the hub so the grab target reads clearly.
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 0.62, 8),
      new THREE.MeshBasicMaterial({ color: 0xc98f5e })
    );
    post.position.y = 0.31;
    a2.add(post);
    const knob = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.055, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd54f })
    );
    knob.position.y = 0.66;
    knob.rotation.y = Math.PI / 4;
    a2.add(knob);
    arm.update();

    // ------------------------------------------------------------- links
    const g = b.graph;
    g.chain([start, left]);
    g.chain([right, r2, goalCell]);
    g.rule([left, A1, A2, A3, right], () => arm.stepIndex === 0);
    arm.updateNodes();

    // -------------------------------------------------------------- decor
    b.decor(pillar({ height: 0.9, radius: 0.2, pal: jade }), { x: 0, y: 1, z: -1, w: 0.5, h: 0.9, d: 0.5, name: 'post1' });
    b.decor(dome({ radius: 0.55, height: 1.2, bodyPal: teak, gold: 0xffe0a0 }), { x: 6, y: 1, z: 0, w: 1.2, h: 1.7, d: 1.2, name: 'rDome' });
    b.decor(dome({ radius: 0.62, height: 1.3, bodyPal: jade, gold: 0xffe0a0 }), { x: 3, y: 3, z: 2, w: 1.3, h: 1.85, d: 1.3, name: 'skyDome', noFrame: true });
    b.decor(minaret({ height: 1.4, radius: 0.24, pal: teak, gold: 0xffd98a }), { x: -2, y: 2, z: 1, w: 0.7, h: 2.0, d: 0.7, name: 'skySpire', noFrame: true });

    const altar = goalAltar({ gem: 0x7ff0dc, pal: jade, halo: 0xe8fffb });
    b.decor(altar, { x: 5, y: 1, z: -2, w: 1, h: 1.7, d: 1, name: 'altar', soft: true });

    b.decor(cypress({ height: 1.6, color: 0x5f9c86 }), { x: 4, y: 1, z: 0, w: 0.7, h: 1.6, d: 0.7, name: 'tree1', soft: true });
    b.decor(cypress({ height: 1.25, color: 0x74ab94 }), { x: 0, y: 1, z: 1, w: 0.6, h: 1.25, d: 0.6, name: 'tree2', soft: true });
    b.decor(lantern({ color: 0xa8f0e2, post: 0.5 }), { x: 1, y: 1, z: 1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xa8f0e2, post: 0.5 }), { x: 6, y: 1, z: -1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp2', soft: true });

    const waterMesh = water({ size: 34, deep: 0x2f8f88, shallow: 0x9fe4da, opacity: 0.93 });
    waterMesh.position.y = -1.7;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: 0.4 }
    };
  }
};
