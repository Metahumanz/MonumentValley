// Level 4 · 浮升回廊 — The Floating Terrace
// Two stone lifts. Grab a lift and drag it up or down; it settles on the
// nearest floor. Ride them to climb the terrace stack.

import { dome, minaret, pillar, lantern, arch, goalAltar, cypress, banner, water } from '../core/props.js';
import { Elevator } from '../mechanisms.js';

export const level4 = {
  id: 4,
  title: '第四章 · 浮升回廊',
  subtitle: 'The Floating Terrace',
  description: '拖动石台上的铜环，让升降石阶停在你要去的那一层。',
  theme: {
    skyTop: '#fdeee2', skyBottom: '#f3c9a8', accent: '#c9663f',
    haze: '#f7dcc6', hazeAmount: 0.15
  },
  ambientFreq: 155.56,

  build(b) {
    b.pal('clay', 0xd9a183, { top: 0xf6d6c0, lit: 0xd9a183, shade: 0xb37e62, core: 0x8d5f47 });
    b.pal('sand', 0xe8d2b0, { top: 0xfdf3e0, lit: 0xe8d2b0, shade: 0xc3a883, core: 0x9c8464 });
    b.pal('rust', 0xc0603c, { top: 0xe89a72, lit: 0xc0603c, shade: 0x9a4a2c, core: 0x71351e });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('deep', 0xbf9678, { top: 0xdcb99c, lit: 0xbf9678, shade: 0x9c775c, core: 0x775942 });

    const clay = b.get('clay'), sand = b.get('sand'), rust = b.get('rust'), deep = b.get('deep');

    const rock = b.terrain({ name: 'rock', palette: 'sand', baseY: -8 });

    // -------------------------------------------------------- ground floor
    const start = rock.cell(0, 0, 0, { id: 'start' });
    const a = rock.cell(1, 0, 0, { id: 'a' });
    const bb = rock.cell(2, 0, 0, { id: 'b' });
    rock.cell(0, 0, 1, { walkable: false });
    rock.cell(1, 0, 1, { walkable: false });
    rock.cell(2, 0, -1, { walkable: false });

    // ------------------------------------------------------- mid terrace
    const m1 = rock.cell(4, 2, 0, { id: 'm1' });
    const m2 = rock.cell(4, 2, -1, { id: 'm2' });
    const m3 = rock.cell(5, 2, -1, { id: 'm3' });
    rock.cell(5, 2, -2, { walkable: false });
    rock.cell(3, 2, -1, { walkable: false });

    // -------------------------------------------------------- top terrace
    const c = rock.cell(6, 4, 0, { id: 'c' });
    const t1 = rock.cell(6, 4, -1, { id: 't1' });
    const t2 = rock.cell(7, 4, -1, { id: 't2' });
    const goalCell = rock.cell(7, 4, -2, { id: 'goal' });
    rock.cell(8, 4, -1, { walkable: false });
    rock.cell(6, 4, -2, { walkable: false });

    // Background skyline
    const sky = b.terrain({ name: 'sky', palette: 'deep', baseY: -11 });
    sky.cell(9, 3, 1, { walkable: false });
    sky.cell(-3, 5, 0, { walkable: false });

    // ------------------------------------------------------------- lifts
    const liftA = new Elevator({
      builder: b, id: 'lift_a', position: new THREE.Vector3(3, 0, 0),
      axis: 'y', positions: [0, 2], initialIndex: 0,
      handlePalette: 'gold', handleOffset: { x: 0, y: -0.05, z: 0.4 }, handleColor: 0xffd54f
    }).attach();
    liftA.addTile(0, 0, 0, 'lift_a_top', clay, { thickness: 0.55 });

    const liftB = new Elevator({
      builder: b, id: 'lift_b', position: new THREE.Vector3(5, 2, 0),
      axis: 'y', positions: [2, 4], initialIndex: 0,
      handlePalette: 'gold', handleOffset: { x: 0, y: -0.05, z: 0.4 }, handleColor: 0xffd54f
    }).attach();
    liftB.addTile(0, 0, 0, 'lift_b_top', clay, { thickness: 0.55 });

    // ------------------------------------------------------------- links
    const g = b.graph;
    g.chain([start, a, bb]);
    g.chain([m1, m2, m3]);
    g.chain([c, t1, t2, goalCell]);
    g.rule([bb, 'lift_a_top'], () => liftA.index === 0);
    g.rule(['lift_a_top', m1], () => liftA.index === 1);
    g.rule([m1, 'lift_b_top'], () => liftB.index === 0);
    g.rule(['lift_b_top', c], () => liftB.index === 1);

    // -------------------------------------------------------------- decor
    const altar = goalAltar({ gem: 0xffc061, pal: rust, halo: 0xfff0d8 });
    b.decor(altar, { x: 7, y: 4, z: -2, w: 1, h: 1.7, d: 1, name: 'altar', soft: true });

    b.decor(dome({ radius: 0.42, height: 1.0, bodyPal: rust, gold: 0xffe0a0 }),
      { x: 5, y: 2, z: -2, w: 0.9, h: 1.5, d: 0.9, name: 'colDome' });

    b.decor(dome({ radius: 0.6, height: 1.25, bodyPal: rust, gold: 0xffe0a0 }),
      { x: 9, y: 3, z: 1, w: 1.2, h: 1.8, d: 1.2, name: 'skyDome', noFrame: true });
    b.decor(minaret({ height: 1.4, radius: 0.24, pal: rust, gold: 0xffd98a }),
      { x: -3, y: 5, z: 0, w: 0.7, h: 2.0, d: 0.7, name: 'skySpire', noFrame: true });

    // A free-standing gate behind the ground walkway
    rock.cell(0, 0, -1, { walkable: false });
    b.decor(arch({ span: 2.0, spring: 0.7, thick: 0.34, depth: 0.4, pal: sand }),
      { x: 1, y: 0, z: -1, w: 2.34, h: 1.87, d: 0.4, name: 'arch1' });

    b.decor(banner({ height: 1.5, color: 0xe07a4f, pal: clay }), { x: 6, y: 4, z: 1, w: 0.4, h: 1.5, d: 0.4, name: 'banner1', soft: true });
    b.decor(banner({ height: 1.5, color: 0xe07a4f, pal: clay }), { x: 8, y: 4, z: 0, w: 0.4, h: 1.5, d: 0.4, name: 'banner2', soft: true });
    b.decor(cypress({ height: 1.5, color: 0x8aa06a }), { x: 0, y: 0, z: 1, w: 0.7, h: 1.5, d: 0.7, name: 'tree1', soft: true });
    b.decor(cypress({ height: 1.2, color: 0x9ab077 }), { x: 5, y: 2, z: -2, w: 0.6, h: 1.2, d: 0.6, name: 'tree2', soft: true });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }), { x: 3, y: 2, z: -1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xffce6b, post: 0.5 }), { x: 2, y: 0, z: -1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp2', soft: true });

    const waterMesh = water({ size: 34, deep: 0x3f8f92, shallow: 0xa8ded2, opacity: 0.9 });
    waterMesh.position.y = -3.4;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.6 }
    };
  }
};
