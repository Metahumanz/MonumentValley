// Level 10 · 几何圣殿 — The Sacred Geometry
//
// The finale. A ceremonial way climbs a violet causeway: a pivot arm swings
// the first span into place, a golden barge ferries Ida across the void, and
// twin lifts raise her onto the high dais where the sacred core burns under
// the great dome. Every piece is mirrored about the x = z diagonal, so the
// monument reads as one perfectly symmetric figure in the isometric view.

import {
  dome, minaret, pillar, arch, lantern, banner,
  pressurePlate, goalAltar, water, contactShadow
} from '../core/props.js';
import { Rotator, Elevator, Ferry } from '../mechanisms.js';
import { Totem } from '../entities.js';
import { sound } from '../audio.js';

export const level10 = {
  id: 10,
  title: '第十章 · 几何圣殿',
  subtitle: 'The Sacred Geometry',
  description: '转动枢轴接上桥面，唤来渡船越过虚空，再升起双台，把圣坛托上高台。',
  theme: {
    skyTop: '#2b2055', skyBottom: '#7a5fb8', accent: '#f0c14b',
    haze: '#493a7d', hazeAmount: 0.22
  },
  ambientFreq: 130.81,

  build(b) {
    /* ---------------------------------------------------------- palettes */
    b.pal('indigo', 0x4b3f86, { top: 0x8c7fc4, lit: 0x4b3f86, shade: 0x352c63, core: 0x241d47 });
    b.pal('violet', 0x6f56b0, { top: 0xa893e2, lit: 0x6f56b0, shade: 0x513d87, core: 0x382a5f });
    b.pal('marble', 0xbcb1e2, { top: 0xece6ff, lit: 0xbcb1e2, shade: 0x8f83b8, core: 0x665c8d });
    b.pal('gold', 0xf0c14b, { top: 0xffe08a, lit: 0xf0c14b, shade: 0xc4952c, core: 0x8f6a18 });
    b.pal('brass', 0xc9924a, { top: 0xefc489, lit: 0xc9924a, shade: 0x9a6c33, core: 0x6d4b22 });
    b.pal('obsidian', 0x2e2650, { top: 0x574c86, lit: 0x2e2650, shade: 0x201a3a, core: 0x141026 });

    const violet = b.get('violet'), marble = b.get('marble');
    const gold = b.get('gold'), obsidian = b.get('obsidian');
    const g = b.graph;

    /* -------------------------------------------------------------- rock */
    const rock = b.terrain({ name: 'rock', palette: 'indigo', baseY: -9 });

    // --- outer plaza (walk surface y = 0) -------------------------------
    rock.slab(3, 3, 2, 2, 0, { walkable: false });
    const start = rock.cell(4, 0, 4, { id: 'start' });
    const q1 = rock.cell(3, 0, 3, { id: 'q1' });
    const q2 = rock.cell(3, 0, 4, { id: 'q2' });
    const q3 = rock.cell(4, 0, 3, { id: 'q3' });

    // --- the pivot pier -------------------------------------------------
    rock.cell(2, -1, 2, { walkable: false });

    // --- landing across the first span (walk surface y = 1) -------------
    const t1 = rock.cell(0, 1, 0, { id: 't1' });
    const t2 = rock.cell(1, 1, 0, { id: 't2' });
    const plate = rock.cell(0, 1, 1, { id: 'plate' });

    // --- the temple court (walk surface y = 2) --------------------------
    // A 3 x 3 ring mirrored about the diagonal: the centre carries the dais,
    // the near corner is the barge dock, the two flanking cells are lifts.
    const cA = rock.cell(-4, 2, -4, { id: 'cA' });
    const cB = rock.cell(-3, 2, -4, { id: 'cB' });
    const cC = rock.cell(-2, 2, -4, { id: 'cC' });
    const cD = rock.cell(-4, 2, -3, { id: 'cD' });
    const cG = rock.cell(-4, 2, -2, { id: 'cG' });

    // Dais tower at the sacred centre (its top, y = 4, is the goal)
    rock.cell(-3, 2, -3, { walkable: false });
    rock.cell(-3, 3, -3, { walkable: false });
    const goal = rock.cell(-3, 4, -3, { id: 'goal', walkable: true });

    // Flanking islets in the void: they occupy the (empty) corners of the
    // auto-framing box, so the symmetric figure actually fills the frame.
    const isle = b.terrain({ name: 'isle', palette: 'obsidian', baseY: -9 });
    isle.cell(4, 1, -4, { walkable: false });
    isle.cell(-4, 1, 4, { walkable: false });
    isle.cell(3, -1, -3, { walkable: false });
    isle.cell(-3, -1, 3, { walkable: false });
    isle.cell(2, -2, -4, { walkable: false });
    isle.cell(-4, -2, 2, { walkable: false });
    isle.cell(3, 0, -2, { walkable: false });
    isle.cell(-2, 0, 3, { walkable: false });
    isle.cell(1, 0, -4, { walkable: false });
    isle.cell(-4, 0, 1, { walkable: false });

    // Lift shafts (their floors catch the lowered platforms)
    rock.cell(-2, 1, -3, { walkable: false });
    rock.cell(-3, 1, -2, { walkable: false });

    /* --------------------------------------------------------- void water */
    const waterTime = { value: 0 };
    const voidSea = water({ size: 40, deep: 0x140f30, shallow: 0x453a86, opacity: 0.96, timeUniform: waterTime });
    voidSea.position.set(0, -1.5, 0);
    voidSea.userData.noFrame = true;
    b.group.add(voidSea);

    /* --------------------------------------------------------- controls */
    // The picker raycasts non-recursively, so the Group-backed girders can
    // never be hit directly. Every mechanism tile therefore carries an
    // invisible Mesh pad (a zero-opacity contact shadow) plus a control lamp.
    const tileControl = (tile, nodeId, mech, fire) => {
      // centre pad — tapping the platform itself walks Ida onto it
      const walk = contactShadow(0.45, 0);
      walk.position.set(0, 0.03, 0);
      walk.userData.tileId = nodeId;
      tile.add(walk);
      b.picker(walk, 'both', walk);
      // corner lamp — the control you actually grab
      const lamp = lantern({ color: 0xfff0c0, post: 0.36 });
      lamp.position.set(0.34, 0, 0.34);
      tile.add(lamp);
      const ctrl = contactShadow(0.34, 0);
      ctrl.position.set(0.34, 0.03, 0.34);
      tile.add(ctrl);
      b.picker(ctrl, 'handle', { group: mech.group, step: fire });
    };

    /* --------------------------------------------------------- mechanisms */
    // 1 — the pivot arm that spans the first gap
    const arm = new Rotator({
      builder: b, id: 'pivot', position: new THREE.Vector3(2, 0, 2),
      axis: 'y', steps: 4, initialStep: 1, dial: false
    }).attach();
    const armHub = arm.addTile(0, 0, 0, 'arm_hub', marble, { thickness: 1 });
    const armTip = arm.addTile(-1, 0, -1, 'arm_tip', marble, { thickness: 1 });
    [armHub, armTip].forEach(tile => {
      [-0.4, 0.4].forEach(oz => {
        const post = pillar({ height: 0.3, radius: 0.06, pal: gold, plinth: false });
        post.position.set(0.42, 0.02, oz);
        tile.add(post);
      });
    });
    tileControl(armTip, 'arm_tip', arm, () => arm.step(1));
    arm.update();

    // 2 — the barge that crosses the void
    const ferry = new Ferry({
      builder: b, id: 'barge',
      position: new THREE.Vector3(-1, 1, -1),
      stations: [new THREE.Vector3(-1, 1, -1), new THREE.Vector3(-2, 2, -2)]
    }).attach();
    const barge = ferry.addTile(0, 0, 0, 'barge', gold, { thickness: 1 });
    tileControl(barge, 'barge', ferry, () => ferry.toggle());
    ferry.updateNodes();

    // 3 — twin lifts that raise the pilgrim to the dais
    const lift = (id, x, z) => {
      const e = new Elevator({
        builder: b, id, position: new THREE.Vector3(x, 2, z),
        axis: 'y', positions: [2, 4], initialIndex: 0,
        handlePalette: 'brass', handle: false
      }).attach();
      const tile = e.addTile(0, 0, 0, id, gold, { thickness: 1 });
      tileControl(tile, id, e, () => e.step(1));
      return e;
    };
    const liftA = lift('lift_a', -2, -3);
    const liftB = lift('lift_b', -3, -2);

    /* ------------------------------------------------------------- graph */
    g.chain([q1, q2, start, q3]);
    g.link(q1, q3); g.link(q2, q3);

    // the pivot always carries its hub; its tip only lands when aligned
    g.link(q1, 'arm_hub');
    g.link('arm_hub', 'arm_tip');
    g.rule(['arm_tip', t1, t2, plate], () => arm.stepIndex === 0);

    // board the barge from the landing
    g.rule([t1, 'barge'], () => ferry.index === 0);
    g.rule([plate, 'barge'], () => ferry.index === 0);

    // the court ring
    g.link(cA, cB); g.link(cA, cD); g.link(cB, cC); g.link(cD, cG);

    // step off the barge onto a lift, or into the court
    g.rule(['barge', cC], () => ferry.index === 1);
    g.rule(['barge', cG], () => ferry.index === 1);
    g.rule([cC, 'lift_a'], () => liftA.index === 0);
    g.rule([cG, 'lift_b'], () => liftB.index === 0);
    g.rule(['barge', 'lift_a'], () => ferry.index === 1 && liftA.index === 0);
    g.rule(['barge', 'lift_b'], () => ferry.index === 1 && liftB.index === 0);

    // raised lifts open the dais
    g.rule(['lift_a', goal], () => liftA.index === 1);
    g.rule(['lift_b', goal], () => liftB.index === 1);

    /* -------------------------------------------------------------- decor */
    // Arches straddling the ceremonial way (turned 45° to face the diagonal)
    const wayArch = (x, y, z, name) => {
      const a = arch({ span: 1.86, spring: 0.78, thick: 0.32, depth: 0.42, pal: marble });
      a.rotation.y = Math.PI / 4;
      b.decor(a, { x, y, z, w: 1.75, h: 1.97, d: 1.75, name, soft: true });
    };
    wayArch(3.5, 0, 3.5, 'archPlaza');
    wayArch(0.5, 1, 0.5, 'archLanding');

    // Far towers rising out of the void, framing the whole figure
    [['farTowerA', 4, -4], ['farTowerB', -4, 4]].forEach(([name, x, z]) => {
      b.decor(minaret({ height: 2.5, radius: 0.26, pal: violet, gold: 0xffe08a }),
        { x, y: 1, z, w: 0.7, h: 3.1, d: 0.7, name });
    });
    [['farIsleA', 3, -3], ['farIsleB', -3, 3]].forEach(([name, x, z]) => {
      b.decor(pillar({ height: 0.6, radius: 0.13, pal: marble, plinth: false }),
        { x, y: -1, z, w: 0.34, h: 0.6, d: 0.34, name: name + 'P', soft: true });
    });
    b.decor(dome({ radius: 0.34, height: 0.7, bodyPal: marble, gold: 0xffe08a }),
      { x: 3, y: 0, z: -3, w: 0.72, h: 0.95, d: 0.72, name: 'farDomeA' });
    b.decor(dome({ radius: 0.34, height: 0.7, bodyPal: marble, gold: 0xffe08a }),
      { x: -3, y: 0, z: 3, w: 0.72, h: 0.95, d: 0.72, name: 'farDomeB' });
    b.decor(dome({ radius: 0.3, height: 0.62, bodyPal: violet, gold: 0xffe08a }),
      { x: 2, y: -1, z: -4, w: 0.64, h: 0.85, d: 0.64, name: 'farDomeC' });
    b.decor(dome({ radius: 0.3, height: 0.62, bodyPal: violet, gold: 0xffe08a }),
      { x: -4, y: -1, z: 2, w: 0.64, h: 0.85, d: 0.64, name: 'farDomeD' });
    b.decor(dome({ radius: 0.42, height: 0.9, bodyPal: marble, gold: 0xffe08a }),
      { x: 3, y: 0, z: -2, w: 0.9, h: 1.2, d: 0.9, name: 'farDomeE' });
    b.decor(dome({ radius: 0.42, height: 0.9, bodyPal: marble, gold: 0xffe08a }),
      { x: -2, y: 0, z: 3, w: 0.9, h: 1.2, d: 0.9, name: 'farDomeF' });
    b.decor(minaret({ height: 1.7, radius: 0.2, pal: obsidian, gold: 0xffe08a }),
      { x: 1, y: 0, z: -4, w: 0.54, h: 2.1, d: 0.54, name: 'farSpireA' });
    b.decor(minaret({ height: 1.7, radius: 0.2, pal: obsidian, gold: 0xffe08a }),
      { x: -4, y: 0, z: 1, w: 0.54, h: 2.1, d: 0.54, name: 'farSpireB' });

    // Plaza dressing (mirrored in pairs)
    b.decor(lantern({ color: 0xffe08a, post: 0.5 }),
      { x: 4.35, y: 0, z: 3.35, w: 0.4, h: 1.0, d: 0.4, name: 'plazaLamp', soft: true });
    b.decor(banner({ height: 1.5, color: 0xf0c14b, pal: violet }),
      { x: 3.45, y: 0, z: 3.15, w: 0.5, h: 1.5, d: 0.2, name: 'plazaBannerA', soft: true });
    b.decor(banner({ height: 1.5, color: 0xf0c14b, pal: violet }),
      { x: 3.15, y: 0, z: 3.45, w: 0.5, h: 1.5, d: 0.2, name: 'plazaBannerB', soft: true });
    b.decor(minaret({ height: 1.55, radius: 0.2, pal: gold, gold: 0xfff0c0 }),
      { x: 2, y: -1, z: 2, w: 0.58, h: 2.0, d: 0.58, name: 'pierSpire' });

    // Landing dressing
    b.decor(lantern({ color: 0xffe08a, post: 0.45 }),
      { x: -0.3, y: 1, z: -0.25, w: 0.4, h: 0.9, d: 0.4, name: 'landLamp', soft: true });
    b.decor(banner({ height: 1.4, color: 0xd06a9a, pal: violet }),
      { x: 0.3, y: 1, z: 0.3, w: 0.5, h: 1.4, d: 0.2, name: 'landBanner', soft: true });
    const plateProp = pressurePlate({ color: 0xffd76b, pal: marble });
    b.decor(plateProp, { x: 0, y: 1, z: 1, w: 0.95, h: 0.4, d: 0.95, name: 'plateProp', soft: true });

    // Colonnade around the court rim (two mirrored pairs)
    [[-4.42, -3.4], [-3.4, -4.42], [-4.42, -1.6], [-1.6, -4.42]].forEach(([x, z], i) => {
      b.decor(pillar({ height: 1.5, radius: 0.11, pal: marble, plinth: false }),
        { x, y: 2, z, w: 0.3, h: 1.5, d: 0.3, name: 'col' + i, soft: true });
    });
    // Flanking obelisks on the far bank of the void
    b.decor(minaret({ height: 1.9, radius: 0.22, pal: obsidian, gold: 0xffe08a }),
      { x: -4.3, y: 2, z: -2.3, w: 0.6, h: 2.4, d: 0.6, name: 'obeliskA' });
    b.decor(minaret({ height: 1.9, radius: 0.22, pal: obsidian, gold: 0xffe08a }),
      { x: -2.3, y: 2, z: -4.3, w: 0.6, h: 2.4, d: 0.6, name: 'obeliskB' });

    // The dais canopy: four slender columns and the great dome
    [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]].forEach(([ox, oz], i) => {
      b.decor(pillar({ height: 2.6, radius: 0.075, pal: gold, plinth: false }),
        { x: -3 + ox, y: 4, z: -3 + oz, w: 0.22, h: 2.6, d: 0.22, name: 'canopy' + i });
    });
    b.decor(dome({ radius: 0.92, height: 1.5, bodyPal: violet, gold: 0xffe08a }),
      { x: -3, y: 6.6, z: -3, w: 1.9, h: 2.0, d: 1.9, name: 'greatDome' });

    const altar = goalAltar({ gem: 0xffd76b, pal: marble, halo: 0xfff4d0 });
    b.decor(altar, { x: -3, y: 4, z: -3, w: 1, h: 1.7, d: 1, name: 'goalAltar', soft: true });
    b.decor(contactShadow(1.0, 0.14),
      { x: -3, y: 4.01, z: -3, w: 2, h: 0.02, d: 2, name: 'daisShadow', soft: true });

    const totem = new Totem('totem');
    totem.group.position.set(3.25, 0, 4.25);
    b.group.add(totem.group);

    /* ------------------------------------------------------------ runtime */
    let summoned = false;

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -0.7, padding: 1.12 },
      onEnterNode(id) {
        if (id === 'plate' && !summoned) {
          summoned = true;
          sound.playSwitch();
          new TWEEN.Tween(plateProp.userData.pad.position).to({ y: -0.06 }, 180).start();
          ferry.goTo(0);
        }
      },
      update(time) {
        waterTime.value = time;
        const artifact = altar.userData.artifact;
        if (artifact) {
          artifact.rotation.y = time * 0.5;
          artifact.position.y = 1.05 + Math.sin(time * 1.1) * 0.1;
        }
      },
      destroy() {
        totem.destroy();
      }
    };
  }
};
