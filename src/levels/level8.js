// Level 8 · 幽谷水榭 — The Cascade Waterway
//
// A jade water garden climbing three reaches out of a lake. Ida crosses a
// stone arch bridge over the spillway, then works her way up the cascade on
// sluice platforms that have to be lifted out of the water. The last gate is
// jammed until a stone pressure plate releases it — and locks it in place.

import {
  dome, minaret, pillar, arch, lantern, cypress, banner,
  pressurePlate, goalAltar, water, contactShadow
} from '../core/props.js';
import { Elevator } from '../mechanisms.js';
import { Totem } from '../entities.js';
import { sound } from '../audio.js';

export const level8 = {
  id: 8,
  title: '第八章 · 幽谷水榭',
  subtitle: 'The Cascade Waterway',
  description: '拖动闸台上的铜柄，把沉在水下的闸门升起；踩下石砖，锁住通往水榭的最后一道水关。',
  theme: {
    skyTop: '#e9f8f0', skyBottom: '#9bd2c3', accent: '#2f8f7a',
    haze: '#c9e9dd', hazeAmount: 0.18
  },
  ambientFreq: 174.61,

  build(b) {
    /* ---------------------------------------------------------- palettes */
    b.pal('stone', 0xa9c9b4, { top: 0xe9f6e7, lit: 0xa9c9b4, shade: 0x7ba189, core: 0x557a68 });
    b.pal('moss', 0x6f9f88, { top: 0xabd0ba, lit: 0x6f9f88, shade: 0x527a68, core: 0x395c4c });
    b.pal('warm', 0xd9c096, { top: 0xf7ebcf, lit: 0xd9c096, shade: 0xb09a72, core: 0x857050 });
    b.pal('teak', 0xb07d5a, { top: 0xe0b48c, lit: 0xb07d5a, shade: 0x8a5f41, core: 0x66432c });
    b.pal('gold', 0xe8b44a, { top: 0xffdd8a, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('brass', 0xc08a4e, { top: 0xe8bb85, lit: 0xc08a4e, shade: 0x94683a, core: 0x6b4a28 });
    b.pal('deep', 0x4d7d70, { top: 0x7fa79b, lit: 0x4d7d70, shade: 0x3a6257, core: 0x27443c });
    b.pal('bloom', 0xe98fa8, { top: 0xffc2d4, lit: 0xe98fa8, shade: 0xc06b83, core: 0x944f63 });

    const stone = b.get('stone'), warm = b.get('warm'), teak = b.get('teak');
    const gold = b.get('gold'), moss = b.get('moss'), deep = b.get('deep');
    const bloom = b.get('bloom');
    const g = b.graph;

    /* -------------------------------------------------------------- rock */
    const rock = b.terrain({ name: 'rock', palette: 'stone', baseY: -9 });

    // --- lower jetty: the start terrace (top y = 0) ---------------------
    rock.slab(4, 2, 2, 3, 0, { walkable: false });
    const start = rock.cell(5, 0, 3, { id: 'start' });
    const t1 = rock.cell(4, 0, 3, { id: 't1' });
    const t2 = rock.cell(5, 0, 4, { id: 't2' });
    const t3 = rock.cell(5, 0, 2, { id: 't3' });
    const t4 = rock.cell(4, 0, 2, { id: 't4' });
    const t5 = rock.cell(4, 0, 4, { id: 't5' });
    rock.cell(6, 0, 2, { walkable: false });            // totem plinth

    // --- two chiselled steps up onto the bridge (nodes at y = 0.5) ------
    const up1 = rock.stairs(3, 1, 3, 'x+', 1)[0];
    const up2 = rock.stairs(3, 1, 4, 'x+', 1)[0];

    // --- the arch bridge deck: a 1-thick slab over the spillway ---------
    const deck = b.terrain({ name: 'deck', palette: 'warm', baseY: -9, grounded: false });
    const dk1 = deck.cell(2, 1, 3, { id: 'deck_a' });
    const dk2 = deck.cell(2, 1, 4, { id: 'deck_b' });

    // --- landing beyond the first sluice (top y = 1) --------------------
    rock.slab(0, 0, 1, 5, 1, { walkable: false });
    const l1 = rock.cell(0, 1, 3, { id: 'l1' });
    const l2 = rock.cell(0, 1, 4, { id: 'l2' });
    const l3 = rock.cell(0, 1, 2, { id: 'l3' });

    // --- middle terrace (top y = 1) — carries the pressure plate --------
    rock.slab(-3, 0, 2, 5, 1, { walkable: false });
    const m1 = rock.cell(-2, 1, 3, { id: 'm1' });
    const m2 = rock.cell(-2, 1, 4, { id: 'm2' });
    const m3 = rock.cell(-2, 1, 2, { id: 'm3' });
    const plate = rock.cell(-3, 1, 2, { id: 'plate' });

    // --- chiselled steps up to the last sluice (nodes at y = 1.5) -------
    const upTop1 = rock.stairs(-3, 2, 3, 'x+', 1)[0];
    const upTop2 = rock.stairs(-3, 2, 4, 'x+', 1)[0];

    // --- upper terrace with the water pavilion (top y = 2) --------------
    for (let x = -6; x <= -5; x++) {
      for (let z = -1; z <= 4; z++) {
        if (x === -6 && z >= 3) continue;                 // lotus basin
        rock.cell(x, 2, z, { walkable: false });
      }
    }
    const goal = rock.cell(-6, 2, 1, { id: 'goal' });
    const u1 = rock.cell(-6, 2, 2, { id: 'u1' });
    const u2 = rock.cell(-5, 2, 1, { id: 'u2' });
    const u3 = rock.cell(-5, 2, 2, { id: 'u3' });
    const u4 = rock.cell(-5, 2, 3, { id: 'u4' });
    const u5 = rock.cell(-5, 2, 4, { id: 'u5' });
    // (-6, 2, 3) / (-6, 2, 4) are the basin; (-6, 0) and (-5, 0) carry the
    // pavilion pillars and stay unwalkable.

    /* ------------------------------------------------- rear garden wall */
    // Far bank of the valley: always behind the walk, so it never occludes.
    const back = b.terrain({ name: 'back', palette: 'deep', baseY: -9 });
        back.cell(-3, 3, -1, { walkable: false });
    back.cell(0, 2, -1, { walkable: false });
    back.cell(3, 3, -1, { walkable: false });

    /* --------------------------------------------------------- waterways */
    const waterTime = { value: 0 };

    const lake = water({ size: 34, deep: 0x1a6562, shallow: 0x83d3c6, opacity: 0.95, timeUniform: waterTime });
    lake.position.set(0, -1.5, 2);
    lake.renderOrder = -3;
    lake.userData.noFrame = true;
    b.group.add(lake);

    // Lotus basin in the upper terrace, spilling off its western lip.
    const pond = water({ size: 2.1, deep: 0x2c8a80, shallow: 0xa8e6d8, opacity: 0.92, timeUniform: waterTime });
    pond.position.set(-6, 1.6, 3.5);
    pond.renderOrder = -2;
    pond.userData.noFrame = true;
    b.group.add(pond);

    const fall = water({ size: 1, deep: 0x86dbcf, shallow: 0xe8fcf7, opacity: 1, timeUniform: waterTime });
    fall.rotation.x = Math.PI / 2;
    fall.scale.set(1.06, 1, 3.05);
    fall.position.set(-6, 0.09, 4.57);
    fall.renderOrder = -1;
    fall.userData.noFrame = true;
    b.group.add(fall);

    /* ------------------------------------------------------- sluice gates */
    const sluice = (id, x, z, positions, index, pal, handle) => {
      const e = new Elevator({
        builder: b, id,
        position: new THREE.Vector3(x, positions[index], z),
        axis: 'y', positions, initialIndex: index,
        handlePalette: 'brass', handle,
        handleOffset: { x: 0, z: -0.94 }
      }).attach();
      const a = e.addTile(0, 0, -0.5, `${id}_a`, pal, { thickness: 0.8 });
      const c = e.addTile(0, 0, 0.5, `${id}_b`, pal, { thickness: 0.8 });
      // Brass bollards: a sunken gate is still readable through the water.
      [a, c].forEach(tile => {
        [-0.42, 0.42].forEach(ox => {
          const post = pillar({ height: 0.34, radius: 0.075, pal: gold, plinth: false });
          post.position.set(ox, 0.02, 0);
          tile.add(post);
        });
      });
      return e;
    };

    const gateBridge = sluice('gate_bridge', 1, 3.5, [-1.7, 1], 0, warm, true);
    const gateMid = sluice('gate_mid', -1, 3.5, [-1.7, 1], 0, stone, true);
    const gateTop = sluice('gate_top', -4, 3.5, [-0.7, 2], 0, warm, false);

    // The last sluice is jammed until the plate releases it.
    const noop = () => {};
    const jam = on => {
      if (on) {
        gateTop.step = noop; gateTop.beginDrag = noop;
        gateTop.dragBy = noop; gateTop.endDrag = noop;
      } else {
        gateTop.step = Elevator.prototype.step.bind(gateTop);
        gateTop.beginDrag = Elevator.prototype.beginDrag.bind(gateTop);
        gateTop.dragBy = Elevator.prototype.dragBy.bind(gateTop);
        gateTop.endDrag = Elevator.prototype.endDrag.bind(gateTop);
      }
    };
    jam(true);

    /* -------------------------------------------------------- graph links */
    // Lower jetty
    g.chain([t3, start, t2]);
    g.chain([t4, t1, t5]);
    g.link(t3, t4); g.link(start, t1); g.link(t2, t5);

    // Steps up to the bridge
    g.link(t1, up1); g.link(t5, up2); g.link(up1, up2);
    g.link(up1, dk1); g.link(up2, dk2); g.link(dk1, dk2);

    // First sluice: the deck only reaches the landing when the gate is up.
    g.rule([dk1, 'gate_bridge_a', l1], () => gateBridge.index === 1);
    g.rule([dk2, 'gate_bridge_b', l2], () => gateBridge.index === 1);
    g.link('gate_bridge_a', 'gate_bridge_b');

    // Landing
    g.link(l1, l2); g.link(l1, l3); g.link(l3, l2);

    // Second sluice
    g.link(l1, 'gate_mid_a'); g.link(l2, 'gate_mid_b'); g.link('gate_mid_a', 'gate_mid_b');
    g.rule(['gate_mid_a', m1], () => gateMid.index === 1);
    g.rule(['gate_mid_b', m2], () => gateMid.index === 1);

    // Middle terrace
    g.link(m1, m2); g.link(m1, m3); g.link(m3, m2);
    g.link(m3, plate);

    // Steps up to the last sluice
    g.link(m1, upTop1); g.link(m2, upTop2); g.link(upTop1, upTop2);

    // Third sluice — plate driven
    g.rule([upTop1, 'gate_top_a', u4], () => gateTop.index === 1);
    g.rule([upTop2, 'gate_top_b', u5], () => gateTop.index === 1);
    g.link('gate_top_a', 'gate_top_b');

    // Upper terrace and the shrine walk
    g.link(u4, u5); g.link(u4, u3); g.link(u5, u3);
    g.link(u3, u2); g.link(u3, u1); g.link(u2, u1);
    g.link(u2, goal); g.link(u1, goal);

    /* -------------------------------------------------------------- decor */
    // Stone arch under the bridge deck (deliberately embedded → soft).
    b.decor(arch({ span: 2.0, spring: 0.6, thick: 0.46, depth: 0.9, pal: warm }),
      { x: 1.5, y: -1.66, z: 3.5, w: 2.46, h: 1.83, d: 0.9, name: 'archBridge', soft: true });

    // Gateway arch straddling the bridge deck
    const gateArch = arch({ span: 1.78, spring: 0.72, thick: 0.32, depth: 0.38, pal: warm });
    gateArch.rotation.y = Math.PI / 2;
    b.decor(gateArch, { x: 2, y: 1, z: 3.5, w: 0.38, h: 1.83, d: 2.1, name: 'bridgeArch' });

    // Bridge parapet posts
    [[1.62, 2.62], [2.38, 2.62], [1.62, 4.38], [2.38, 4.38]].forEach(([x, z], i) => {
      b.decor(pillar({ height: 0.44, radius: 0.1, pal: warm, plinth: false }),
        { x, y: 1, z, w: 0.22, h: 0.44, d: 0.22, name: 'deckPost' + i });
    });

    // Start jetty dressing
    b.decor(dome({ radius: 0.52, height: 1.12, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -2.5, y: 1, z: 0.55, w: 1.12, h: 1.6, d: 1.12, name: 'midDome' });
    b.decor(cypress({ height: 1.55, color: 0x5f9c86 }),
      { x: 3.5, y: 0, z: 4.4, w: 0.66, h: 1.55, d: 0.66, name: 'cyp1', soft: true });
    b.decor(cypress({ height: 1.15, color: 0x74ab94 }),
      { x: 3.5, y: 0, z: 1.6, w: 0.56, h: 1.15, d: 0.56, name: 'cyp2', soft: true });
    b.decor(lantern({ color: 0xffe6a8, post: 0.45 }),
      { x: 5.6, y: 0, z: 4.4, w: 0.4, h: 0.9, d: 0.4, name: 'lamp1', soft: true });

    // Landing and middle terrace
    b.decor(lantern({ color: 0xffe6a8, post: 0.45 }),
      { x: 0.62, y: 1, z: 2.6, w: 0.4, h: 0.9, d: 0.4, name: 'lamp2', soft: true });
    b.decor(lantern({ color: 0xffe6a8, post: 0.45 }),
      { x: 0.62, y: 1, z: 4.4, w: 0.4, h: 0.9, d: 0.4, name: 'lamp2b', soft: true });
    b.decor(cypress({ height: 1.1, color: 0x74ab94 }),
      { x: 0.62, y: 1, z: 1.4, w: 0.54, h: 1.1, d: 0.54, name: 'cyp5', soft: true });
    b.decor(banner({ height: 1.45, color: 0xe98fa8, pal: teak }),
      { x: 0.6, y: 1, z: 3.5, w: 0.5, h: 1.45, d: 0.2, name: 'banner1', soft: true });
    b.decor(banner({ height: 1.5, color: 0xf2a6bd, pal: teak }),
      { x: -2.6, y: 1, z: 3.5, w: 0.5, h: 1.5, d: 0.2, name: 'banner2', soft: true });
    b.decor(lantern({ color: 0xffe6a8, post: 0.5 }),
      { x: -2.6, y: 1, z: 1.6, w: 0.4, h: 0.95, d: 0.4, name: 'lamp3', soft: true });

    // The water pavilion crowning the cascade
    b.decor(pillar({ height: 1.6, radius: 0.17, pal: teak }),
      { x: -6, y: 2, z: 0, w: 0.56, h: 1.25, d: 0.56, name: 'pavL' });
    b.decor(pillar({ height: 1.6, radius: 0.17, pal: teak }),
      { x: -5, y: 2, z: 0, w: 0.56, h: 1.25, d: 0.56, name: 'pavR' });
    b.decor(dome({ radius: 0.9, height: 1.72, bodyPal: moss, gold: 0xffe0a0 }),
      { x: -5.5, y: 3.25, z: 0, w: 1.95, h: 2.2, d: 1.95, name: 'pavilion' });

    const altar = goalAltar({ gem: 0xa8f0dc, pal: stone, halo: 0xe8fffb });
    b.decor(altar, { x: -6, y: 2, z: 1, w: 1, h: 1.7, d: 1, name: 'goalAltar', soft: true });
    b.decor(contactShadow(0.95, 0.12),
      { x: -5.5, y: 2.01, z: 0.5, w: 1.9, h: 0.02, d: 1.9, name: 'pavShadow', soft: true });

    b.decor(cypress({ height: 1.5, color: 0x5f9c86 }),
      { x: -5, y: 2, z: 1.5, w: 0.64, h: 1.5, d: 0.64, name: 'cyp3', soft: true });
    b.decor(lantern({ color: 0xa8f0e2, post: 0.45 }),
      { x: -5.6, y: 2, z: 2.4, w: 0.4, h: 0.9, d: 0.4, name: 'lamp4', soft: true });

    // Lotus on the basin (petal domes sitting on the water surface)
    [[-6.3, 3.2], [-5.75, 3.75], [-6.25, 4.25]].forEach(([x, z], i) => {
      b.decor(dome({ radius: 0.15, height: 0.3, bodyPal: bloom, gold: 0xffe6b0 }),
        { x, y: 1.6, z, w: 0.34, h: 0.38, d: 0.34, name: 'lotus' + i, soft: true });
    });

    // Valley reeds standing in the water
    const reeds = [
      [1.5, 2.2], [0.9, 1.4], [2.2, 1.1], [-1.4, 2.3], [-0.7, 1.2],
      [-4.5, 2.4], [-3.4, 1.3], [-5.6, 4.9], [-2.4, 4.9], [2.6, 4.9]
    ];
    reeds.forEach(([x, z], i) => {
      const h = 1.0 + (i % 3) * 0.32;
      b.decor(pillar({ height: h, radius: 0.055, pal: moss, plinth: false }),
        { x, y: -1.5, z, w: 0.18, h, d: 0.18, name: 'reed' + i, soft: true });
    });

    // Far bank skyline
    b.decor(minaret({ height: 1.35, radius: 0.22, pal: moss, gold: 0xffd98a }),
      { x: -3, y: 3, z: -1, w: 0.62, h: 1.85, d: 0.62, name: 'backSpire1' });
    b.decor(dome({ radius: 0.46, height: 1.0, bodyPal: moss, gold: 0xffe0a0 }),
      { x: 0, y: 2, z: -1, w: 1.0, h: 1.45, d: 1.0, name: 'backDome2' });
    b.decor(minaret({ height: 1.2, radius: 0.2, pal: deep, gold: 0xffd98a }),
      { x: 3, y: 3, z: -1, w: 0.56, h: 1.65, d: 0.56, name: 'backSpire2' });

    /* ------------------------------------------------------- control posts */
    // The core picker raycasts non-recursively, so a mechanism's girder/dial
    // Group can never be hit. Each sluice therefore gets an invisible Mesh
    // control pad (a contact shadow at zero opacity) wired straight to it.
    const controlPad = (x, y, z, mech, name, step) => {
      const pad = contactShadow(0.6, 0);
      pad.scale.set(1.5, 1, 1.5);
      b.decor(pad, { x, y: y + 0.02, z, w: 1.8, h: 0.02, d: 1.8, name, soft: true });
      b.picker(pad, 'handle', { group: mech.group, step: () => mech.step(step) });
      b.decor(lantern({ color: 0xfff0c0, post: 0.42 }),
        { x, y, z, w: 0.42, h: 0.85, d: 0.42, name: name + 'Lamp', soft: true });
      return pad;
    };
    controlPad(0, 1, 1, gateBridge, 'padBridge', 1);
    controlPad(-2, 1, 1, gateMid, 'padMid', 1);
    controlPad(-3, 1, 0, gateTop, 'padTop', 1);

    /* ------------------------------------------------------------- puzzle */
    const plateProp = pressurePlate({ color: 0xffd54f, pal: stone });
    b.decor(plateProp, { x: -3, y: 1, z: 2, w: 0.95, h: 0.4, d: 0.95, name: 'plateProp', soft: true });

    const totem = new Totem('totem');
    totem.group.position.set(6, 0, 2);
    b.group.add(totem.group);

    let locked = false;
    let opening = false;

    const releaseGate = () => {
      if (locked || opening) return;
      opening = true;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: -0.06 }, 180).start();
      jam(false);
      gateTop.step(1);
      // Once lifted the sluice latches: it can never be worked again.
      setTimeout(() => {
        jam(true);
        locked = true;
        opening = false;
        sound.playRotateSnap();
        g.refresh();
      }, 560);
    };

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: -1.9 },
      onEnterNode(id) {
        if (id === 'plate') releaseGate();
      },
      update(time) {
        waterTime.value = time;
        const artifact = altar.userData.artifact;
        if (artifact) {
          artifact.rotation.y = time * 0.6;
          artifact.position.y = 1.05 + Math.sin(time * 1.4) * 0.08;
        }
      },
      destroy() {
        totem.destroy();
      }
    };
  }
};
