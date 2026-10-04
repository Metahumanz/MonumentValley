// Characters: Ida (艾达公主), Totem (图腾伙伴), and Crow People (乌鸦人)
// Hand-crafted with authentic Monument Valley proportions and graceful animations
import { sound } from './audio.js';

export class Ida {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Ida';

    // Materials - Ustwo Games signature clean white & obsidian
    this.whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.hatMat = new THREE.MeshBasicMaterial({ color: 0xfcfcf7 });
    this.faceMat = new THREE.MeshBasicMaterial({ color: 0x2b211b });
    this.collarMat = new THREE.MeshBasicMaterial({ color: 0xeddcd2 });

    // 1. White flowing gown / cloak (Cone with base at Y=0, apex pointing UP)
    // ConeGeometry(radius, height, segments)
    const gownGeom = new THREE.ConeGeometry(0.24, 0.55, 16);
    gownGeom.translate(0, 0.275, 0); // translate so bottom is at Y=0
    this.gown = new THREE.Mesh(gownGeom, this.whiteMat);
    this.group.add(this.gown);

    // 2. Collar cowl ring
    const collarGeom = new THREE.CylinderGeometry(0.14, 0.18, 0.08, 12);
    collarGeom.translate(0, 0.54, 0);
    this.collar = new THREE.Mesh(collarGeom, this.collarMat);
    this.group.add(this.collar);

    // 3. Delicate dark head
    const headGeom = new THREE.SphereGeometry(0.105, 12, 12);
    this.head = new THREE.Mesh(headGeom, this.faceMat);
    this.head.position.y = 0.64;
    this.group.add(this.head);

    // 4. Iconic tall pointy hat
    const hatGeom = new THREE.ConeGeometry(0.15, 0.56, 16);
    hatGeom.translate(0, 0.28, 0); // translate so base rests on head
    this.hat = new THREE.Mesh(hatGeom, this.hatMat);
    this.hat.position.set(0, 0.06, -0.02);
    this.hat.rotation.x = -0.08; // subtle elegant backward tilt
    this.head.add(this.hat);

    // 5. Soft ground shadow disc
    const shadowGeom = new THREE.CircleGeometry(0.26, 16);
    const shadowMat = new THREE.MeshBasicMaterial({ 
      color: 0x000000, 
      transparent: true, 
      opacity: 0.2, 
      depthWrite: false 
    });
    this.shadow = new THREE.Mesh(shadowGeom, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.group.add(this.shadow);

    // State
    this.currentTileId = null;
    this.isMoving = false;
  }

  setPosition(x, y, z) {
    this.group.position.set(x, y, z);
  }

  // Graceful gliding walk animation along path points
  walkPath(pathPoints, onStepCallback, onCompleteCallback) {
    if (this.isMoving) return;
    if (!pathPoints || pathPoints.length <= 1) {
      if (onCompleteCallback) onCompleteCallback();
      return;
    }

    this.isMoving = true;
    let stepIdx = 0;

    const walkNextSegment = () => {
      if (stepIdx >= pathPoints.length - 1) {
        this.isMoving = false;
        this.gown.scale.set(1, 1, 1);
        this.group.rotation.z = 0;
        if (onCompleteCallback) onCompleteCallback();
        return;
      }

      const pCurrent = pathPoints[stepIdx];
      const pNext = pathPoints[stepIdx + 1];

      // Smooth facing rotation
      const dx = pNext.x - pCurrent.x;
      const dz = pNext.z - pCurrent.z;
      if (Math.abs(dx) > 0.001 || Math.abs(dz) > 0.001) {
        const targetAngle = Math.atan2(dx, dz);
        new TWEEN.Tween(this.group.rotation)
          .to({ y: targetAngle }, 120)
          .easing(TWEEN.Easing.Quadratic.Out)
          .start();
      }

      // Footstep marimba sound & callback
      sound.playStep();
      if (onStepCallback) onStepCallback(pNext);

      const dist = pCurrent.distanceTo(pNext);
      const stepDuration = Math.max(260, Math.min(dist * 290, 480));

      // Delicate vertical bobbing
      new TWEEN.Tween(this.gown.scale)
        .to({ y: 0.94, x: 1.05, z: 1.05 }, stepDuration / 2)
        .yoyo(true)
        .repeat(1)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();

      // Move along segment
      new TWEEN.Tween(this.group.position)
        .to({ x: pNext.x, y: pNext.y, z: pNext.z }, stepDuration)
        .easing(TWEEN.Easing.Linear.None)
        .onComplete(() => {
          stepIdx++;
          walkNextSegment();
        })
        .start();
    };

    walkNextSegment();
  }

  // Celebratory victory bow & hat removal
  celebrateWin() {
    this.isMoving = false;
    sound.playWin();

    // Turn gracefully to face camera
    new TWEEN.Tween(this.group.rotation)
      .to({ y: Math.PI / 4 }, 500)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();

    // Lift hat in reverence
    new TWEEN.Tween(this.hat.position)
      .to({ y: 0.45 }, 700)
      .easing(TWEEN.Easing.Back.Out)
      .start();

    // Floating celestial ascension
    new TWEEN.Tween(this.group.position)
      .to({ y: this.group.position.y + 0.6 }, 1600)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
  }
}

// Totem Companion (Friendly yellow carved totem pillar)
export class Totem {
  constructor(id = 'totem') {
    this.id = id;
    this.group = new THREE.Group();
    this.group.name = 'Totem';
    this.group.userData = { isTotem: true };
    this.userData = this.group.userData;

    const yellowMat = new THREE.MeshLambertMaterial({ color: 0xf5b041, flatShading: true });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x795548, flatShading: true });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x212121 });

    // 3 vertically stacked blocks with carved rims
    this.blocks = [];
    for (let i = 0; i < 3; i++) {
      const blockGeom = new THREE.BoxGeometry(0.85, 0.7, 0.85);
      const block = new THREE.Mesh(blockGeom, yellowMat);
      block.position.y = 0.45 + i * 0.72;
      this.group.add(block);
      this.blocks.push(block);

      const rimGeom = new THREE.BoxGeometry(0.9, 0.1, 0.9);
      const rim = new THREE.Mesh(rimGeom, woodMat);
      rim.position.y = block.position.y - 0.35;
      this.group.add(rim);
    }

    // Top block has cute expressive eyes
    const topBlock = this.blocks[2];
    this.eyes = [];
    [-0.2, 0.2].forEach(x => {
      const eyeGeom = new THREE.BoxGeometry(0.14, 0.14, 0.05);
      const eye = new THREE.Mesh(eyeGeom, eyeWhiteMat);
      eye.position.set(x, 0.05, 0.43);
      topBlock.add(eye);

      const pupilGeom = new THREE.BoxGeometry(0.06, 0.06, 0.06);
      const pupil = new THREE.Mesh(pupilGeom, pupilMat);
      pupil.position.set(0, 0, 0.02);
      eye.add(pupil);
      this.eyes.push(eye);
    });

    this.topHeight = 0.45 + 2 * 0.72 + 0.35;
    this.passenger = null;
    this.blinkTimer = setInterval(() => this.blink(), 3500 + Math.random() * 2000);
  }

  blink() {
    this.eyes.forEach(eye => {
      new TWEEN.Tween(eye.scale)
        .to({ y: 0.1 }, 120)
        .yoyo(true)
        .repeat(1)
        .start();
    });
  }

  moveTo(x, y, z, duration = 380, onComplete) {
    sound.playTotemMove();

    new TWEEN.Tween(this.group.scale)
      .to({ y: 1.12, x: 0.94, z: 0.94 }, duration * 0.4)
      .yoyo(true)
      .repeat(1)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();

    new TWEEN.Tween(this.group.position)
      .to({ x, y, z }, duration)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onUpdate(() => {
        if (this.passenger) {
          this.passenger.group.position.set(
            this.group.position.x,
            this.group.position.y + this.topHeight,
            this.group.position.z
          );
        }
      })
      .onComplete(() => {
        if (onComplete) onComplete();
      })
      .start();
  }

  destroy() {
    if (this.blinkTimer) clearInterval(this.blinkTimer);
  }
}

// Crow Person (Dark cloaked feathered sentry)
export class Crow {
  constructor(patrolNodes = [], initialIndex = 0) {
    this.group = new THREE.Group();
    this.group.name = 'Crow';
    this.patrolNodes = patrolNodes;
    this.currentIndex = initialIndex;
    this.forward = true;
    this.isMoving = false;

    const darkMat = new THREE.MeshBasicMaterial({ color: 0x263238 });
    const beakMat = new THREE.MeshBasicMaterial({ color: 0xffb300 });

    const bodyGeom = new THREE.ConeGeometry(0.24, 0.65, 8);
    bodyGeom.translate(0, 0.325, 0);
    this.body = new THREE.Mesh(bodyGeom, darkMat);
    this.group.add(this.body);

    const headGeom = new THREE.SphereGeometry(0.12, 8, 8);
    this.head = new THREE.Mesh(headGeom, darkMat);
    this.head.position.y = 0.68;
    this.group.add(this.head);

    const beakGeom = new THREE.ConeGeometry(0.06, 0.22, 6);
    this.beak = new THREE.Mesh(beakGeom, beakMat);
    this.beak.rotation.x = Math.PI / 2;
    this.beak.position.set(0, 0, 0.16);
    this.head.add(this.beak);

    if (patrolNodes.length > 0) {
      const p = patrolNodes[initialIndex];
      this.group.position.set(p.x, p.y, p.z);
    }
  }

  squawk() {
    sound.playCrowSquawk();
    new TWEEN.Tween(this.head.rotation)
      .to({ x: -0.25 }, 140)
      .yoyo(true)
      .repeat(1)
      .start();
  }

  stepPatrol() {
    if (this.isMoving || this.patrolNodes.length <= 1) return;

    let nextIdx = this.forward ? this.currentIndex + 1 : this.currentIndex - 1;
    if (nextIdx >= this.patrolNodes.length) {
      this.forward = false;
      nextIdx = this.currentIndex - 1;
    } else if (nextIdx < 0) {
      this.forward = true;
      nextIdx = this.currentIndex + 1;
    }

    const pCurrent = this.patrolNodes[this.currentIndex];
    const pNext = this.patrolNodes[nextIdx];

    const dx = pNext.x - pCurrent.x;
    const dz = pNext.z - pCurrent.z;
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
      this.group.rotation.y = Math.atan2(dx, dz);
    }

    this.isMoving = true;
    new TWEEN.Tween(this.group.position)
      .to({ x: pNext.x, y: pNext.y, z: pNext.z }, 650)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onComplete(() => {
        this.currentIndex = nextIdx;
        this.isMoving = false;
        if (Math.random() < 0.3) this.squawk();
      })
      .start();
  }
}
