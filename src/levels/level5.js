// Level 5 · 潘洛斯回梯 — The Penrose Steps
// The goal tower's top face lands on exactly the same screen pixels as the
// tile beside the start plaza — a four-unit climb that looks like one step.
// The real route is a long stair that secretly returns to where it began.

import { dome, minaret, pillar, lantern, arch, goalAltar, cypress, banner, water } from '../core/props.js';
import { Rotator } from '../mechanisms.js';

export const level5 = {
  id: 5,
  title: '第五章 · 潘洛斯回梯',
  subtitle: 'The Penrose Steps',
  description: '永无止境的阶梯：你以为近在咫尺的顶端，其实高悬四丈。',
  theme: {
    skyTop: '#e7f3ea', skyBottom: '#b6d9c6', accent: '#2f7d5c',
    haze: '#d3ead9', hazeAmount: 0.16
  },
  ambientFreq: 196.00,

  build(b) {
    b.pal('moss', 0x6f9e7c, { top: 0xa8ccae, lit: 0x6f9e7c, shade: 0x517a5c, core: 0x395a42 });
    b.pal('ivory', 0xe4e0cf, { top: 0xfbf8ee, lit: 0xe4e0cf, shade: 0xc2bda9, core: 0x9e9a88 });
    b.pal('jade', 0x4f8f78, { top: 0x86bfa5, lit: 0x4f8f78, shade: 0x3a6d5b, core: 0x284f41 });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deep', 0x4a7358, { top: 0x7aa287, lit: 0x4a7358, shade: 0x35553f, core: 0x24392b });

    const moss = b.get('moss'), ivory = b.get('ivory'), jade = b.get('jade'), deep = b.get('deep');

    const rock = b.terrain({ name: 'rock', palette: 'ivory', baseY: -9 });

    // ------------------------------------------------------ lower gallery
    const start = rock.cell(0, 0, 0, { id: 'start' });
    const a = rock.cell(0, 0, 1, { id: 'a' });
    const bb = rock.cell(0, 0, 2, { id: 'b' });
    const c = rock.cell(0, 0, 3, { id: 'c' });
    const d = rock.cell(0, 0, 4, { id: 'd' });
    rock.cell(0, 0, -1, { walkable: false });
    rock.cell(-1, 0, 0, { walkable: false });
    rock.cell(1, 0, 2, { walkable: false });

    // ------------------------------------------------- the endless stairs
    const stair = rock.stairs(4, 4, 4, 'x-', 4, { palette: 'moss' });
    const top = rock.cell(5, 4, 4, { id: 'top' });
    rock.cell(4, 4, 5, { walkable: false });

    // The pivot terrace for the last arm
    const mid = rock.cell(5, 4, 3, { id: 'mid' });
    const pivot = rock.cell(5, 4, 1, { id: 'pivot' });
    const goalCell = rock.cell(5, 4, -1, { id: 'goal' });
    rock.cell(6, 4, 2, { walkable: false });
    rock.cell(4, 4, 2, { walkable: false });
    rock.cell(5, 4, 5, { walkable: false });

    // Background skyline
    const sky = b.terrain({ name: 'sky', palette: 'deep', baseY: -12 });
    sky.cell(2, 5, 6, { walkable: false });
    sky.cell(-3, 3, 3, { walkable: false });

    // --------------------------------------------------------------- arm
    const arm = new Rotator({
      builder: b, id: 'summit_arm', position: new THREE.Vector3(5, 4, 1),
      axis: 'y', steps: 4, initialStep: 1, dial: false
    }).attach();
    arm.addTile(0, 0, 1, 'arm_up', moss);
    arm.addTile(0, 0, -1, 'arm_dn', moss);
    arm.updateNodes();

    // -------------------------------------------------------------- links
    const g = b.graph;
    g.chain([start, a, bb, c, d, stair[3], stair[2], stair[1], stair[0], top, mid]);
    g.rule([mid, 'arm_up', pivot, 'arm_dn', goalCell], () => arm.stepIndex === 0);

    // -------------------------------------------------------------- decor
    const altar = goalAltar({ gem: 0x9fe8c2, pal: jade, halo: 0xeefff4 });
    b.decor(altar, { x: 5, y: 4, z: 0, w: 1, h: 1.7, d: 1, name: 'altar', soft: true });

    b.decor(arch({ span: 2.0, spring: 0.7, thick: 0.34, depth: 0.4, pal: ivory }),
      { x: 0, y: 0, z: 5, w: 2.34, h: 1.87, d: 0.4, name: 'arch1' });
    rock.cell(-1, 0, 5, { walkable: false });
    rock.cell(1, 0, 5, { walkable: false });

    b.decor(dome({ radius: 0.62, height: 1.3, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 2, y: 5, z: 6, w: 1.3, h: 1.85, d: 1.3, name: 'skyDome', noFrame: true });
    b.decor(minaret({ height: 1.6, radius: 0.26, pal: jade, gold: 0xffd98a }),
      { x: -3, y: 3, z: 3, w: 0.7, h: 2.2, d: 0.7, name: 'skySpire', noFrame: true });

    b.decor(dome({ radius: 0.44, height: 1.0, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 6, y: 4, z: 4, w: 1.0, h: 1.5, d: 1.0, name: 'topDome' });
    b.decor(pillar({ height: 1.6, radius: 0.22, pal: moss }), { x: 6, y: 4, z: 2, w: 0.55, h: 1.6, d: 0.55, name: 'pivotPillar' });
    b.decor(pillar({ height: 1.6, radius: 0.22, pal: moss }), { x: 4, y: 4, z: 2, w: 0.55, h: 1.6, d: 0.55, name: 'pivotPillar2' });

    b.decor(cypress({ height: 1.6, color: 0x5f8f6c }), { x: 1, y: 0, z: 2, w: 0.7, h: 1.6, d: 0.7, name: 'tree1', soft: true });
    b.decor(cypress({ height: 1.2, color: 0x74a37f }), { x: -1, y: 0, z: 3, w: 0.6, h: 1.2, d: 0.6, name: 'tree2', soft: true });
    b.decor(banner({ height: 1.4, color: 0x2f7d5c, pal: moss }), { x: 0, y: 4, z: 4, w: 0.4, h: 1.4, d: 0.4, name: 'banner1', soft: true });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.5 }), { x: 4, y: 4, z: 3.4, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xbdf0d2, post: 0.5 }), { x: -1, y: 0, z: 1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp2', soft: true });

    const waterMesh = water({ size: 36, deep: 0x2f6f66, shallow: 0x9fd8c8, opacity: 0.9 });
    waterMesh.position.y = -3.6;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 }
    };
  }
};
