// Characters: Ida, the Totem companion and the Crow people.
// All three are built from flat-shaded primitives so they sit in the same
// visual language as the architecture.

import { sound } from './audio.js';
import { makePalette, facet } from './core/materials.js';
import { contactShadow } from './core/props.js';

const gownPal = makePalette(0xf7f7fb, {
  top: 0xffffff, lit: 0xeef0f6, shade: 0xd6d9e4, core: 0xbcc0cf,
  aoBase: -3, aoHeight: 4, aoStrength: 0.06
});
const hatPal = makePalette(0xfdfdff, {
  top: 0xffffff, lit: 0xf1f2f8, shade: 0xdcdfe9, core: 0xc4c8d6,
  aoBase: -3, aoHeight: 4, aoStrength: 0.05
});

/* ------------------------------------------------------------------- Ida */

const IDA_SCALE = 0.84;

export class Ida {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Ida';
    this.group.scale.setScalar(IDA_SCALE);
    this.isMoving = false;

    const dark = new THREE.MeshBasicMaterial({ color: 0x322a24 });
    const gownMat = gownPal.material;
    const hatMat = hatPal.material;

    // Flared gown
    const skirt = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.105, 0.215, 0.42, 16)), gownMat);
    skirt.position.y = 0.21;
    this.group.add(skirt);

    // Bodice
    const bodice = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.088, 0.106, 0.17, 14)), gownMat);
    bodice.position.y = 0.5;
    this.group.add(bodice);

    // Cowl / shoulders
    const shoulders = new THREE.Mesh(
      facet(new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), gownMat);
    shoulders.position.y = 0.575;
    this.group.add(shoulders);

    const neck = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 10)), dark);
    neck.position.y = 0.635;
    this.group.add(neck);

    // Head (dark, so it reads against the white gown and pale skies)
    const head = new THREE.Mesh(facet(new THREE.SphereGeometry(0.082, 14, 12)), dark);
    head.position.y = 0.7;
    this.group.add(head);
    this.head = head;

    // Tall conical hat, resting on top of the head
    const hatRig = new THREE.Group();
    hatRig.position.y = 0.75;
    hatRig.rotation.x = -0.06;
    this.group.add(hatRig);
    this.hatRig = hatRig;

    const brim = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.118, 0.104, 0.035, 16)), hatMat);
    brim.position.y = 0.017;
    hatRig.add(brim);

    const hat = new THREE.Mesh(facet(new THREE.ConeGeometry(0.104, 0.4, 16)), hatMat);
    hat.position.y = 0.2;
    hatRig.add(hat);

    const shadow = contactShadow(0.29, 0.18);
    shadow.position.y = 0.012;
    this.group.add(shadow);
    this.shadow = shadow;

    this.gown = skirt;
    this.body = this.group;
    this.currentTileId = null;
    this._idle = Math.random() * Math.PI * 2;
  }

  setPosition(x, y, z) {
    this.group.position.set(x, y, z);
  }

  /** Follow a list of { id, position } steps produced by the walk graph. */
  walkPath(steps, onEnter, onDone) {
    if (this.isMoving) return false;
    if (!steps || steps.length < 2) { if (onDone) onDone(); return false; }

    this.isMoving = true;
    let i = 0;

    const advance = () => {
      if (i >= steps.length - 1) {
        this.isMoving = false;
        this.gown.scale.set(1, 1, 1);
        this.group.rotation.z = 0;
        this.shadow.material.opacity = 0.18;
        if (onDone) onDone();
        return;
      }
      const from = steps[i].position;
      const to = steps[i + 1].position;

      const dx = to.x - from.x, dz = to.z - from.z;
      if (Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4) {
        const target = Math.atan2(dx, dz);
        new TWEEN.Tween(this.group.rotation)
          .to({ y: target }, 150)
          .easing(TWEEN.Easing.Quadratic.Out)
          .start();
      }

      const dist = Math.hypot(dx, dz) + Math.abs(to.y - from.y) * 0.6;
      const dur = THREE.MathUtils.clamp(dist * 300, 260, 620);
      sound.playStep();

      // Gown squash-and-stretch plus a small lean into the step.
      this.gown.scale.set(1, 1, 1);
      new TWEEN.Tween(this.gown.scale)
        .to({ y: 0.93, x: 1.06, z: 1.06 }, dur * 0.45)
        .yoyo(true).repeat(1)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();
      new TWEEN.Tween(this.hatRig.rotation)
        .to({ x: -0.05 - 0.11 }, dur * 0.45)
        .yoyo(true).repeat(1)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();
      new TWEEN.Tween(this.shadow.scale)
        .to({ x: 0.82, z: 0.82 }, dur * 0.45)
        .yoyo(true).repeat(1)
        .start();

      new TWEEN.Tween(this.group.position)
        .to({ x: to.x, y: to.y, z: to.z }, dur)
        .easing(TWEEN.Easing.Linear.None)
        .onComplete(() => {
          i++;
          this.currentTileId = steps[i].id;
          if (onEnter) onEnter(steps[i]);
          advance();
        })
        .start();
    };

    advance();
    return true;
  }

  celebrate() {
    this.isMoving = false;
    sound.playWin();
    new TWEEN.Tween(this.group.rotation)
      .to({ y: this.group.rotation.y + Math.PI * 0.5 }, 700)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();
    new TWEEN.Tween(this.hatRig.position)
      .to({ y: 0.95 }, 700)
      .easing(TWEEN.Easing.Back.Out)
      .start();
    new TWEEN.Tween(this.group.position)
      .to({ y: this.group.position.y + 0.75 }, 1700)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
    new TWEEN.Tween(this.group.rotation)
      .to({ y: this.group.rotation.y + Math.PI * 2.5 }, 2200)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
  }
}

/* ----------------------------------------------------------------- Totem */

export class Totem {
  constructor(id = 'totem') {
    this.id = id;
    this.group = new THREE.Group();
    this.group.name = 'Totem';
    this.group.userData = { isTotem: true };
    this.userData = this.group.userData;

    const bodyPal = makePalette(0xf5b041, {
      top: 0xffd970, lit: 0xf5b041, shade: 0xd18d24, core: 0xa96c14,
      aoStrength: 0.1
    });
    const woodMat = new THREE.MeshBasicMaterial({ color: 0x7a5230 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfffdf5 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x241a12 });

    this.blocks = [];
    const blockH = 0.68, gap = 0.05;
    for (let i = 0; i < 3; i++) {
      const y = 0.36 + i * (blockH + gap);
      const block = new THREE.Mesh(facet(new THREE.BoxGeometry(0.78, blockH, 0.78)), bodyPal.material);
      block.position.y = y;
      this.group.add(block);
      this.blocks.push(block);

      const collar = new THREE.Mesh(facet(new THREE.BoxGeometry(0.86, 0.08, 0.86)), woodMat);
      collar.position.y = y - blockH / 2 - gap / 2;
      this.group.add(collar);
    }

    const top = this.blocks[2];
    this.eyes = [];
    [-0.19, 0.19].forEach(x => {
      const eye = new THREE.Mesh(facet(new THREE.BoxGeometry(0.15, 0.16, 0.06)), eyeMat);
      eye.position.set(x, 0.02, 0.4);
      top.add(eye);
      const pupil = new THREE.Mesh(facet(new THREE.BoxGeometry(0.07, 0.07, 0.05)), pupilMat);
      pupil.position.set(0, 0, 0.03);
      eye.add(pupil);
      this.eyes.push(eye);
    });

    const shadow = contactShadow(0.5, 0.2);
    shadow.position.y = 0.01;
    this.group.add(shadow);

    this.topHeight = 0.36 + 2 * (blockH + gap) + blockH / 2;
    this.passenger = null;
    this.blinkTimer = setInterval(() => this.blink(), 3200 + Math.random() * 2600);
  }

  blink() {
    this.eyes.forEach((eye, i) => {
      setTimeout(() => {
        new TWEEN.Tween(eye.scale).to({ y: 0.08 }, 110).yoyo(true).repeat(1).start();
      }, i * 60);
    });
  }

  moveTo(x, y, z, duration = 620, onComplete) {
    sound.playTotemMove();
    new TWEEN.Tween(this.group.scale)
      .to({ y: 1.08, x: 0.95, z: 0.95 }, duration * 0.35)
      .yoyo(true).repeat(1)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();

    new TWEEN.Tween(this.group.position)
      .to({ x, y, z }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onComplete(() => { if (onComplete) onComplete(); })
      .start();
  }

  destroy() { if (this.blinkTimer) clearInterval(this.blinkTimer); }
}

/* ------------------------------------------------------------------ Crow */

export class Crow {
  constructor(route = []) {
    this.group = new THREE.Group();
    this.group.name = 'Crow';
    this.route = route;
    this.index = 0;
    this.forward = true;
    this.isMoving = false;

    const cloak = makePalette(0x37474f, {
      top: 0x4d6470, lit: 0x37474f, shade: 0x27343b, core: 0x1b262b, aoStrength: 0.05
    });

    const body = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.1, 0.22, 0.52, 10)), cloak.material);
    body.position.y = 0.26;
    this.group.add(body);

    const shoulders = new THREE.Mesh(facet(new THREE.SphereGeometry(0.13, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)), cloak.material);
    shoulders.position.y = 0.54;
    this.group.add(shoulders);

    const head = new THREE.Mesh(facet(new THREE.SphereGeometry(0.09, 10, 10)), cloak.material);
    head.position.y = 0.63;
    this.group.add(head);

    const beak = new THREE.Mesh(
      facet(new THREE.ConeGeometry(0.05, 0.19, 6)),
      new THREE.MeshBasicMaterial({ color: 0xffb300 })
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.005, 0.13);
    head.add(beak);
    this.head = head;

    const tail = new THREE.Mesh(facet(new THREE.ConeGeometry(0.11, 0.26, 6)), cloak.material);
    tail.rotation.x = -Math.PI / 2.5;
    tail.position.set(0, 0.36, -0.2);
    this.group.add(tail);

    const shadow = contactShadow(0.28, 0.18);
    shadow.position.y = 0.01;
    this.group.add(shadow);

    if (route.length) this.group.position.copy(route[0]);
  }

  squawk() {
    sound.playCrowSquawk();
    new TWEEN.Tween(this.head.rotation).to({ x: -0.3 }, 130).yoyo(true).repeat(1).start();
  }

  stepPatrol() {
    if (this.isMoving || this.route.length < 2) return;
    let next = this.forward ? this.index + 1 : this.index - 1;
    if (next >= this.route.length) { this.forward = false; next = this.index - 1; }
    else if (next < 0) { this.forward = true; next = this.index + 1; }

    const a = this.route[this.index], b = this.route[next];
    const dx = b.x - a.x, dz = b.z - a.z;
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) this.group.rotation.y = Math.atan2(dx, dz);

    this.isMoving = true;
    new TWEEN.Tween(this.group.position)
      .to({ x: b.x, y: b.y, z: b.z }, 680)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onComplete(() => {
        this.index = next;
        this.isMoving = false;
        if (Math.random() < 0.3) this.squawk();
      })
      .start();
  }

  destroy() {}
}
