// Level 9 · 方宇倒转 — The Inverted Monolith
// A colossal slab turns head over heels about the screen axis. Ida rides it,
// tumbling with the stone, and is set down on the far side of the chasm.

import { dome, minaret, pillar, lantern, arch, goalAltar, cypress, water } from '../core/props.js';
import { Rotator } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level9 = {
  id: 9,
  title: '第九章 · 方宇倒转',
  subtitle: 'The Inverted Monolith',
  description: '踏上引力之石，整座方碑会翻转过来——你也会跟着一起倒转。',
  theme: {
    skyTop: '#efe4ff', skyBottom: '#b9a3e8', accent: '#6a3fb5',
    haze: '#dccdf7', hazeAmount: 0.2
  },
  ambientFreq: 207.65,

  build(b) {
    b.pal('violet', 0x8a6fc4, { top: 0xc3aef0, lit: 0x8a6fc4, shade: 0x6a51a0, core: 0x4c3878 });
    b.pal('ink', 0x5b47a0, { top: 0x8f79d6, lit: 0x5b47a0, shade: 0x43327a, core: 0x2c2054 });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('bone', 0xded6f2, { top: 0xf7f2ff, lit: 0xded6f2, shade: 0xb9aede, core: 0x9689bf });
    b.pal('deep', 0x6a58a8, { top: 0x9c89d0, lit: 0x6a58a8, shade: 0x4d3e7e, core: 0x33285a });

    const violet = b.get('violet'), ink = b.get('ink'), bone = b.get('bone'), deep = b.get('deep');

    const rock = b.terrain({ name: 'rock', palette: 'violet', baseY: -9 });

    // -------------------------------------------------- east (start) terrace
    const start = rock.cell(5, 3, 0, { id: 'start' });
    rock.cell(6, 3, 0, { walkable: false });
    rock.cell(5, 3, 1, { walkable: false });
    rock.cell(5, 3, -1, { walkable: false });
    rock.cell(7, 3, 0, { walkable: false });
    rock.cell(8, 3, 0, { walkable: false });
    rock.cell(6, 3, -1, { walkable: false });

    // --------------------------------------------------- west (goal) terrace
    const goalCell = rock.cell(1, 2, 0, { id: 'goal' });
    rock.cell(0, 2, 0, { walkable: false });
    rock.cell(0, 2, 1, { walkable: false });
    rock.cell(1, 2, -1, { walkable: false });
    rock.cell(-1, 2, 0, { walkable: false });
    rock.cell(-2, 2, 0, { walkable: false });
    rock.cell(-2, 2, 1, { walkable: false });

    // Background skyline
    const sky = b.terrain({ name: 'sky', palette: 'deep', baseY: -13 });
    sky.cell(3, 6, 4, { walkable: false });
    sky.cell(-2, 5, -2, { walkable: false });

    // ------------------------------------------------------ the monolith
    let flipped = false;
    const mono = new Rotator({
      builder: b, id: 'monolith', position: new THREE.Vector3(3, 2.5, 0),
      axis: 'z', steps: 2, initialStep: 0, dial: false
    }).attach();

    const slab = new THREE.Mesh(new THREE.BoxGeometry(3, 0.7, 1.7), ink.material);
    slab.name = 'monolithBody';
    mono.group.add(slab);
    for (const s of [-1, 1]) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.14, 1.9), bone.material);
      trim.position.y = s * 0.42;
      mono.group.add(trim);
    }
    // Gold rune inlays on both faces
    for (const s of [-1, 1]) {
      const rune = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 26).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide })
      );
      rune.position.set(0, s * 0.36, 0);
      mono.group.add(rune);
    }

    // The gravity stone: the only walkable tile, at the +x end of the slab
    const gravTile = mono.addTile(1, 0.5, 0, 'grav', violet, { thickness: 0.3, w: 1, d: 1 });
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.36, 0.14, 20),
      new THREE.MeshBasicMaterial({ color: 0xffd54f })
    );
    stone.position.set(0, 0.08, 0);
    gravTile.add(stone);
    mono.updateNodes();

    // -------------------------------------------------------------- links
    const g = b.graph;
    g.rule([start, 'grav'], () => !flipped);
    g.rule(['grav', goalCell], () => flipped);

    mono.onChange = () => {
      flipped = mono.stepIndex === 1;
      g.refresh();
      sound.playRotateSnap();
      if (window.gameInstance) {
        window.gameInstance.rightIda(560);
        if (flipped) window.gameInstance.celebrateTint = true;
      }
    };

    // -------------------------------------------------------------- decor
    const altar = goalAltar({ gem: 0xc0a6ff, pal: ink, halo: 0xf4eeff });
    b.decor(altar, { x: 1, y: 2, z: 0, w: 1, h: 1.7, d: 1, name: 'altar', soft: true });

    b.decor(dome({ radius: 0.62, height: 1.3, bodyPal: ink, gold: 0xffe0a0 }),
      { x: 3, y: 6, z: 4, w: 1.3, h: 1.85, d: 1.3, name: 'skyDome', noFrame: true });
    b.decor(minaret({ height: 1.8, radius: 0.28, pal: violet, gold: 0xffd98a }),
      { x: -2, y: 5, z: -2, w: 0.75, h: 2.4, d: 0.75, name: 'skySpire', noFrame: true });

    b.decor(pillar({ height: 1.6, radius: 0.24, pal: bone }), { x: 5, y: 3, z: 1, w: 0.6, h: 1.6, d: 0.6, name: 'eastPillar' });
    b.decor(pillar({ height: 1.6, radius: 0.24, pal: bone }), { x: 6, y: 3, z: 0, w: 0.6, h: 1.6, d: 0.6, name: 'eastPillar2' });
    b.decor(pillar({ height: 1.6, radius: 0.24, pal: bone }), { x: 0, y: 2, z: 0, w: 0.6, h: 1.6, d: 0.6, name: 'westPillar' });
    b.decor(pillar({ height: 1.6, radius: 0.24, pal: bone }), { x: 0, y: 2, z: 1, w: 0.6, h: 1.6, d: 0.6, name: 'westPillar2' });

    b.decor(cypress({ height: 1.6, color: 0x6f5f9e }), { x: 7, y: 3, z: 0, w: 0.7, h: 1.6, d: 0.7, name: 'tree1', soft: true });
    b.decor(cypress({ height: 1.3, color: 0x7f6fae }), { x: 6, y: 3, z: -1, w: 0.6, h: 1.3, d: 0.6, name: 'tree2', soft: true });
    b.decor(cypress({ height: 1.5, color: 0x6f5f9e }), { x: -1, y: 2, z: 0, w: 0.7, h: 1.5, d: 0.7, name: 'tree3', soft: true });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }), { x: 1, y: 2, z: 1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0xd8c2ff, post: 0.5 }), { x: -2, y: 2, z: 1, w: 0.42, h: 0.95, d: 0.42, name: 'lamp3', soft: true });
    b.decor(dome({ radius: 0.5, height: 1.1, bodyPal: violet, gold: 0xffe0a0 }),
      { x: 8, y: 3, z: 0, w: 1.1, h: 1.6, d: 1.1, name: 'eastDome' });
    b.decor(dome({ radius: 0.48, height: 1.05, bodyPal: ink, gold: 0xffe0a0 }),
      { x: -2, y: 2, z: 0, w: 1.05, h: 1.55, d: 1.05, name: 'westDome' });

    const waterMesh = water({ size: 40, deep: 0x3b2f70, shallow: 0xa294d8, opacity: 0.92 });
    waterMesh.position.y = -3.4;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: 1.0 },
      onEnterNode(id) {
        if (id === 'grav' && !flipped && !mono.isBusy) {
          sound.playSwitch();
          mono.step(1);
        }
      }
    };
  }
};
