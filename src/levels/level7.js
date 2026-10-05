// Level 7 · 友谊图腾 — The Helpful Totem
// Ida meets the Totem. The totem-pillar ferries her across the channel: the
// brass winch on the quay calls it from one landing to the other, and a lift
// of singing stone raises her to the sanctuary.

import {
  dome, minaret, pillar, lantern, arch, pressurePlate, goalAltar, cypress,
  banner, water, contactShadow, dial, sliderHandle
} from '../core/props.js';
import { Rotator, Elevator, Ferry, faceCamera } from '../mechanisms.js';
import { Totem } from '../entities.js';
import { sound } from '../audio.js';

export const level7 = {
  id: 7,
  title: '第七章 · 友谊图腾',
  subtitle: 'The Helpful Totem',
  description: '转动码头的绞轮唤来图腾，与它一同渡过水道，再乘升降石登上圣所。',
  theme: {
    skyTop: '#eefcf8', skyBottom: '#a9e7d9', accent: '#0f9c8c',
    haze: '#d6f6ef', hazeAmount: 0.14
  },
  ambientFreq: 174.61,

  build(b) {
    b.pal('aqua', 0x8ed8cb, { top: 0xd8f8f0, lit: 0x8ed8cb, shade: 0x63ada0, core: 0x3f7c70 });
    b.pal('deep', 0x4e968b, { top: 0x82cabe, lit: 0x4e968b, shade: 0x376e66, core: 0x254f49 });
    b.pal('gold', 0xe8b44a, { top: 0xffe39c, lit: 0xe8b44a, shade: 0xbd8c2c, core: 0x936a1c });
    b.pal('sand', 0xf0d79c, { top: 0xffeec4, lit: 0xf0d79c, shade: 0xccb077, core: 0x9e8757 });
    b.pal('jade', 0x4f9d92, { top: 0x83cdc1, lit: 0x4f9d92, shade: 0x376e66, core: 0x27524c });

    const aqua = b.get('aqua'), deep = b.get('deep'), gold = b.get('gold');
    const sand = b.get('sand'), jade = b.get('jade');

    /* ----------------------------------------------------------- terrain */
    const shore = b.terrain({ name: 'shore', palette: 'aqua', baseY: -6 });
    const pad = (x, y, z, pal) => shore.cell(x, y, z, { walkable: false, palette: pal || 'deep' });

    // ---- east quay: the home terrace, one level above the water
    const start = shore.cell(5, 1, 3, { id: 'start' });
    shore.cell(4, 1, 3, { id: 'quay_a' });
    shore.cell(4, 1, 2, { id: 'dock_east' });
    shore.cell(5, 1, 2, { id: 'quay_b' });
    shore.cell(4, 1, 1, { id: 'quay_c' });
    shore.cell(5, 1, 1, { id: 'quay_d' });
    const callPlate = shore.cell(6, 1, 2, { id: 'call_plate' });
    const quayN = shore.cell(4, 1, 0, { id: 'quay_n' });   // head of the causeway
    pad(5, 1, 0);                     // pavilion
    pad(6, 1, 0);                     // tree
    pad(6, 1, 1);                     // winch pedestal
    pad(6, 1, 3);                     // lamp

    // ---- west island: three terraces with a walk straight through
    const isleN = shore.cell(-3, 1, 0, { id: 'isle_n' });  // far head of the causeway
    shore.cell(-3, 1, 1, { id: 'isle_c' });
    const dockWest = shore.cell(-3, 1, 2, { id: 'dock_west' });
    shore.cell(-4, 1, 2, { id: 'isle_a' });
    const liftLanding = shore.cell(-5, 1, 2, { id: 'isle_b' });
    pad(-3, 1, 3);
    pad(-4, 1, 0); pad(-4, 1, 1); pad(-4, 1, 3);
    pad(-5, 1, 0); pad(-5, 1, 1); pad(-5, 1, 3);

    // ---- the sunken causeway: asleep under the water until the totem wakes it
    const stones = new THREE.Group();
    stones.position.y = -2.7;
    stones.name = 'causeway';
    b.group.add(stones);
    const causewayTerrain = b.terrain({ name: 'causeway', palette: 'gold', baseY: -2, parent: stones });
    const stonesIds = [];
    for (let i = 0; i < 6; i++) {
      stonesIds.push(causewayTerrain.cell(3 - i, 0, 0, { id: 'stone' + i }));
    }

    // ---- sanctuary: the cream terrace over the water
    const goal = shore.cell(-7, 3, 1, { id: 'goal', palette: 'sand' });
    shore.cell(-7, 3, 2, { id: 'sanc_a', palette: 'sand' });
    pad(-7, 3, 0, 'deep');            // arch foot / dome
    pad(-8, 3, 1, 'deep');            // arch foot
    pad(-6, 3, 1, 'deep');            // arch foot
    pad(-6, 3, 3, 'deep');            // spire
    pad(-8, 3, 3, 'deep');            // banner

    // ---- lift shaft: the pillar of singing stone
    pad(-6, 0, 2, 'jade');

    /* ------------------------------------------------------- the totem */
    const totem = new Totem('totem');

    const ferry = new Ferry({
      builder: b, id: 'totem_ferry',
      position: new THREE.Vector3(2.2, 1, 2),
      stations: [new THREE.Vector3(2.2, 1, 2), new THREE.Vector3(-1.2, 1, 2)]
    }).attach();
    const deck = ferry.addTile(0, 0, 0, 'totem_top', gold, { w: 2, d: 2 });
    // The Ferry has no drag behaviour of its own: give it no-op hooks so a
    // stray drag on the deck cannot reach the input layer.
    ferry.beginDrag = () => {};
    ferry.dragBy = () => {};
    ferry.endDrag = () => {};
    ferry.group.add(totem.group);
    totem.group.position.set(-0.62, 0, -0.5);

    /* ------------------------------------------------------ the winch */
    const lever = new Rotator({
      builder: b, id: 'quay_winch', position: new THREE.Vector3(6, 1.5, 1),
      axis: 'y', steps: 4, initialStep: 0, dial: false
    }).attach();
    {
      // Brass wheel, mounted so it always faces the camera.
      const spin = new THREE.Group();
      lever.group.add(spin);
      const root = new THREE.Group();
      faceCamera(root, new THREE.Vector3(0, 0, 0));
      spin.add(root);
      const wheel = dial({ radius: 0.3, dialColor: 0x2f7d72, trimColor: 0xffd54f, spokes: 4 });
      root.add(wheel);
      lever.spin = spin;
      b.pickers.push({ object: wheel, kind: 'handle', ref: lever, mechanism: lever });
    }

    /* ------------------------------------------------------- the lift */
    const lift = new Elevator({
      builder: b, id: 'sanctuary_lift', position: new THREE.Vector3(-6, 1, 2),
      axis: 'y', positions: [1, 3], initialIndex: 0, handle: false
    }).attach();
    lift.addTile(0, 0, 0, 'lift_top', gold);
    {
      const grip = sliderHandle({ pal: gold, color: 0xffd54f });
      grip.position.set(0, 0.06, 0.52);
      lift.group.add(grip);
      lift.handle = grip;
      b.pickers.push({ object: grip, kind: 'handle', ref: lift, mechanism: lift });
    }

    /* ------------------------------------------------------------ graph */
    // State the illusion rules read; declared before the rules are registered
    // because graph.rule() evaluates them once immediately.
    let requested = 0;
    let causewayUp = false;

    const g = b.graph;
    g.chain(['quay_a', 'quay_c', 'quay_d', 'start']);
    g.chain(['quay_a', 'dock_east', 'quay_b', 'quay_d']);
    g.chain(['quay_b', 'start']);
    g.chain(['quay_b', 'call_plate']);
    g.chain(['quay_c', 'quay_n']);
    g.chain(['dock_west', 'isle_a', 'isle_b', 'lift_top']);
    g.chain(['dock_west', 'isle_c', 'isle_n']);
    g.chain(['sanc_a', 'goal']);

    // The totem deck is a landing only while it is moored on that side.
    g.rule(['dock_east', 'totem_top'], () => ferry.index === 0);
    g.rule(['totem_top', 'dock_west'], () => ferry.index === 1);
    g.rule(['lift_top', 'sanc_a'], () => lift.index === 1);
    // The helpful totem lifts the drowned stones once Ida has come ashore.
    g.rule(['quay_n', 'stone0', 'stone1', 'stone2', 'stone3', 'stone4', 'stone5', 'isle_n'],
      () => causewayUp);

    /* ----------------------------------------------------------- decor */
    // Quay dressing.
    b.decor(dome({ radius: 0.52, height: 1.3, bodyPal: jade, gold: 0xffe0a0 }),
      { x: 5, y: 1, z: 0, w: 1.1, h: 1.8, d: 1.1, name: 'quayDome' });
    b.decor(cypress({ height: 1.5, color: 0x5aa88a }), { x: 6, y: 1, z: 0, w: 0.6, h: 1.5, d: 0.6, name: 'quayTree', soft: true });
    b.decor(pillar({ height: 0.5, radius: 0.16, pal: jade }), { x: 6, y: 1, z: 1, w: 0.5, h: 0.5, d: 0.5, name: 'winchPost' });
    b.decor(lantern({ color: 0x9ff0e0, post: 0.5 }), { x: 6, y: 1, z: 3, w: 0.42, h: 0.9, d: 0.42, name: 'lamp1', soft: true });
    b.decor(lantern({ color: 0x9ff0e0, post: 0.5 }), { x: -3, y: 1, z: 3, w: 0.42, h: 0.9, d: 0.42, name: 'lamp2', soft: true });
    b.decor(lantern({ color: 0x9ff0e0, post: 0.5 }), { x: -5, y: 1, z: 3, w: 0.42, h: 0.9, d: 0.42, name: 'lamp3', soft: true });

    // Gate on the island: the walk to the lift passes straight through it.
    b.decor(pillar({ height: 0.8, radius: 0.19, pal: deep }),
      { x: -4, y: 1, z: 1, w: 0.5, h: 0.8, d: 0.5, name: 'isleGateL' });
    b.decor(pillar({ height: 0.8, radius: 0.19, pal: deep }),
      { x: -4, y: 1, z: 3, w: 0.5, h: 0.8, d: 0.5, name: 'isleGateR' });
    const isleArch = arch({ span: 2.0, spring: 0.56, thick: 0.28, depth: 0.38, pal: deep });
    isleArch.rotation.y = Math.PI / 2;
    b.decor(isleArch, { x: -4, y: 1.8, z: 2, w: 0.38, h: 1.7, d: 2.28, name: 'isleArch' });

    // Sanctuary: gate of triumph over the altar, dome, spire, banner.
    b.decor(pillar({ height: 0.8, radius: 0.19, pal: deep }),
      { x: -8, y: 3, z: 1, w: 0.5, h: 0.8, d: 0.5, name: 'sancGateL' });
    b.decor(pillar({ height: 0.8, radius: 0.19, pal: deep }),
      { x: -6, y: 3, z: 1, w: 0.5, h: 0.8, d: 0.5, name: 'sancGateR' });
    b.decor(arch({ span: 2.0, spring: 0.56, thick: 0.28, depth: 0.38, pal: gold }),
      { x: -7, y: 3.8, z: 1, w: 2.28, h: 1.7, d: 0.38, name: 'sancArch' });
    b.decor(dome({ radius: 0.5, height: 1.35, bodyPal: jade, gold: 0xffe0a0 }),
      { x: -7, y: 3, z: 0, w: 1.05, h: 1.85, d: 1.05, name: 'sancDome' });
    b.decor(minaret({ height: 1.3, radius: 0.21, pal: jade, gold: 0xffd98a }),
      { x: -6, y: 3, z: 3, w: 0.58, h: 1.85, d: 0.58, name: 'sancSpire' });
    b.decor(banner({ height: 1.4, color: 0xffd06a, pal: jade }),
      { x: -8, y: 3, z: 3, w: 0.5, h: 1.4, d: 0.5, name: 'sancBanner', soft: true });
    b.decor(goalAltar({ gem: 0x7ff0dc, pal: sand, halo: 0xffffff }),
      { x: -7, y: 3, z: 1, w: 1, h: 1.7, d: 1, name: 'goalAltar', soft: true });

    // The call plate on the quay.
    const plateProp = pressurePlate({ color: 0x0f9c8c, pal: gold });
    b.decor(plateProp, { x: 6, y: 1, z: 2, w: 0.95, h: 0.4, d: 0.95, name: 'plateProp', soft: true });

    // Soft decals under the two landings.
    for (const [x, z] of [[4, 2], [-3, 2]]) {
      const sh = contactShadow(0.5, 0.14);
      sh.position.set(x, 1.012, z);
      sh.userData.noFrame = true;
      b.group.add(sh);
    }

    /* ----------------------------------------------------------- water */
    const waterMesh = water({ size: 44, deep: 0x0d4a4f, shallow: 0x3fa79f, opacity: 0.96 });
    waterMesh.position.y = -2.45;
    waterMesh.userData.noFrame = true;
    b.group.add(waterMesh);

    /* ------------------------------------------------------- behaviour */
    const totemHop = () => {
      totem.moveTo(-0.62, 0.16, -0.5, 260, () => totem.moveTo(-0.62, 0, -0.5, 280));
    };

    const drive = () => {
      if (lever.isBusy) return;
      const want = lever.stepIndex < 2 ? 0 : 1;
      if (want === requested) return;
      requested = want;
      ferry.goTo(want, 900, totemHop);
    };
    lever.onChange = drive;

    const callTotem = () => {
      if (ferry.index === 0 && !ferry.moving) return;
      requested = 0;
      sound.playSwitch();
      new TWEEN.Tween(plateProp.userData.pad.position).to({ y: -0.06 }, 160)
        .delay(180)
        .onComplete(() => new TWEEN.Tween(plateProp.userData.pad.position).to({ y: 0.1 }, 220).start())
        .start();
      ferry.goTo(0, 900, totemHop);
    };

    // Stepping ashore on the far bank is what wakes the drowned causeway:
    // the totem's parting gift, and the way home.
    const raiseCauseway = () => {
      if (causewayUp) return;
      causewayUp = true;
      sound.playTotemMove();
      new TWEEN.Tween(stones.position)
        .to({ y: 0 }, 1300)
        .easing(TWEEN.Easing.Back.Out)
        .onComplete(() => {
          sound.playRotateSnap();
          b.graph.refresh();
        })
        .start();
      b.graph.refresh();
    };

    const lastFerry = ferry.group.position.clone();
    const lastLift = lift.group.position.clone();

    return {
      startNodeId: 'start',
      goalNodeId: 'goal',
      frame: { floorY: 0.45 },

      onEnterNode(id) {
        if (id === 'call_plate') callTotem();
        else if (id === 'dock_west') raiseCauseway();
      },

      update(time, dt) {
        const game = window.gameInstance;
        const ida = game && game.ida;
        if (!ida) return;
        const fp = ferry.group.position, lp = lift.group.position;
        if (ida.isMoving) {
          lastFerry.copy(fp);
          lastLift.copy(lp);
          return;
        }
        // Ride along whenever Ida is standing on a moving platform.
        if (ida.currentTileId === 'totem_top') {
          ida.group.position.x += fp.x - lastFerry.x;
          ida.group.position.y += fp.y - lastFerry.y;
          ida.group.position.z += fp.z - lastFerry.z;
        }
        if (ida.currentTileId === 'lift_top') {
          ida.group.position.x += lp.x - lastLift.x;
          ida.group.position.y += lp.y - lastLift.y;
          ida.group.position.z += lp.z - lastLift.z;
        }
        lastFerry.copy(fp);
        lastLift.copy(lp);
      },

      destroy() {
        totem.destroy();
      }
    };
  }
};
