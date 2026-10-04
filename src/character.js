// Characters: Ida (艾达), Totem (图腾伙伴), and Crow People (乌鸦人)
import { sound } from './audio.js';

export class Ida {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Ida';

    // Materials
    this.whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    this.faceMat = new THREE.MeshLambertMaterial({ color: 0x3d3028, flatShading: true });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.hatMat = new THREE.MeshLambertMaterial({ color: 0xfffcf5, flatShading: true });

    // Body (White triangular cloak/gown)
    const bodyGeom = new THREE.ConeGeometry(0.24, 0.65, 8);
    this.body = new THREE.Mesh(bodyGeom, this.whiteMat);
    this.body.position.y = 0.35;
    this.body.castShadow = true;
    this.group.add(this.body);

    // Head / Face
    const headGeom = new THREE.SphereGeometry(0.13, 8, 8);
    this.head = new THREE.Mesh(headGeom, this.faceMat);
    this.head.position.y = 0.72;
    this.group.add(this.head);

    // Iconic Tall Pointy Hat
    const hatGeom = new THREE.ConeGeometry(0.18, 0.7, 8);
    this.hat = new THREE.Mesh(hatGeom, this.hatMat);
    this.hat.position.y = 0.42;
    this.head.add(this.hat);

    // Soft drop shadow
    const shadowGeom = new THREE.CircleGeometry(0.25, 12);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
    this.shadow = new THREE.Mesh(shadowGeom, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.01;
    this.group.add(this.shadow);

    // State
    this.currentTileId = null;
    this.isMoving = false;
    this.walkTween = null;
    this.bobTween = null;
    this.facingAngle = 0;
  }

  setPosition(x, y, z) {
    this.group.position.set(x, y, z);
  }

  // Follow a sequence of 3D points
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
        // Reset bob
        this.body.position.y = 0.35;
        this.body.rotation.z = 0;
        if (onCompleteCallback) onCompleteCallback();
        return;
      }

      const pCurrent = pathPoints[stepIdx];
      const pNext = pathPoints[stepIdx + 1];

      // Calculate direction and rotate Ida
      const dx = pNext.x - pCurrent.x;
      const dz = pNext.z - pCurrent.z;
      if (Math.abs(dx) > 0.001 || Math.abs(dz) > 0.001) {
        const targetAngle = Math.atan2(dx, dz);
        this.group.rotation.y = targetAngle;
      }

      // Footstep sound & callback
      sound.playStep();
      if (onStepCallback) onStepCallback(pNext);

      // Duration based on distance
      const dist = pCurrent.distanceTo(pNext);
      const stepDuration = Math.max(240, Math.min(dist * 280, 480));

      // Bobbing walking motion
      new TWEEN.Tween(this.body.position)
        .to({ y: 0.42 }, stepDuration / 2)
        .yoyo(true)
        .repeat(1)
        .easing(TWEEN.Easing.Quadratic.Out)
        .start();

      // Subtle wobble tilt
      const tilt = (stepIdx % 2 === 0 ? 1 : -1) * 0.1;
      new TWEEN.Tween(this.body.rotation)
        .to({ z: tilt }, stepDuration / 2)
        .yoyo(true)
        .repeat(1)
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

  // Celebratory bow / hat lift at goal
  celebrateWin() {
    this.isMoving = false;
    sound.playWin();

    // Turn to camera
    new TWEEN.Tween(this.group.rotation)
      .to({ y: Math.PI / 4 }, 600)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();

    // Lift hat
    new TWEEN.Tween(this.hat.position)
      .to({ y: 0.8 }, 800)
      .easing(TWEEN.Easing.Back.Out)
      .start();

    // Gentle floating ascension
    new TWEEN.Tween(this.group.position)
      .to({ y: this.group.position.y + 0.6 }, 1400)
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

    const yellowMat = new THREE.MeshLambertMaterial({ color: 0xffca28, flatShading: true });
    const woodMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63, flatShading: true });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x212121 });

    // 3 vertically stacked blocks
    this.blocks = [];
    for (let i = 0; i < 3; i++) {
      const blockGeom = new THREE.BoxGeometry(0.85, 0.7, 0.85);
      const block = new THREE.Mesh(blockGeom, yellowMat);
      block.position.y = 0.45 + i * 0.72;
      block.castShadow = true;
      block.receiveShadow = true;
      this.group.add(block);
      this.blocks.push(block);

      // Carved wooden joint rim
      const rimGeom = new THREE.BoxGeometry(0.9, 0.1, 0.9);
      const rim = new THREE.Mesh(rimGeom, woodMat);
      rim.position.y = block.position.y - 0.35;
      this.group.add(rim);
    }

    // Top block has cute eyes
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

    // Top surface is walkable for Ida!
    this.topHeight = 0.45 + 2 * 0.72 + 0.35; // ~2.24
    this.passenger = null;

    // Start idle eye blink timer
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

  moveTo(x, y, z, duration = 350, onComplete) {
    sound.playTotemMove();

    // Squash & stretch jump animation
    new TWEEN.Tween(this.group.scale)
      .to({ y: 1.15, x: 0.92, z: 0.92 }, duration * 0.4)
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

// Crow Person (Dark feathered obstacles with squawk)
export class Crow {
  constructor(patrolNodes = [], initialIndex = 0) {
    this.group = new THREE.Group();
    this.group.name = 'Crow';
    this.patrolNodes = patrolNodes;
    this.currentIndex = initialIndex;
    this.forward = true;
    this.isMoving = false;

    const darkMat = new THREE.MeshLambertMaterial({ color: 0x263238, flatShading: true });
    const beakMat = new THREE.MeshLambertMaterial({ color: 0xffb300, flatShading: true });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Cloaked body
    const bodyGeom = new THREE.ConeGeometry(0.24, 0.68, 7);
    this.body = new THREE.Mesh(bodyGeom, darkMat);
    this.body.position.y = 0.35;
    this.body.castShadow = true;
    this.group.add(this.body);

    // Crow Head
    const headGeom = new THREE.SphereGeometry(0.14, 7, 7);
    this.head = new THREE.Mesh(headGeom, darkMat);
    this.head.position.y = 0.72;
    this.group.add(this.head);

    // Beak
    const beakGeom = new THREE.ConeGeometry(0.07, 0.22, 5);
    this.beak = new THREE.Mesh(beakGeom, beakMat);
    this.beak.rotation.x = Math.PI / 2;
    this.beak.position.set(0, 0, 0.18);
    this.head.add(this.beak);

    // Small eyes
    [-0.08, 0.08].forEach(x => {
      const eyeGeom = new THREE.SphereGeometry(0.025, 4, 4);
      const eye = new THREE.Mesh(eyeGeom, eyeMat);
      eye.position.set(x, 0.04, 0.1);
      this.head.add(eye);
    });

    if (patrolNodes.length > 0) {
      const p = patrolNodes[initialIndex];
      this.group.position.set(p.x, p.y, p.z);
    }
  }

  // Squawk and head gesture
  squawk() {
    sound.playCrowSquawk();
    new TWEEN.Tween(this.head.rotation)
      .to({ x: -0.3 }, 150)
      .yoyo(true)
      .repeat(1)
      .start();
  }

  // Patrol to next node
  stepPatrol() {
    if (this.isMoving || this.patrolNodes.length <= 1) return;

    let nextIdx;
    if (this.forward) {
      if (this.currentIndex + 1 < this.patrolNodes.length) {
        nextIdx = this.currentIndex + 1;
      } else {
        this.forward = false;
        nextIdx = this.currentIndex - 1;
      }
    } else {
      if (this.currentIndex - 1 >= 0) {
        nextIdx = this.currentIndex - 1;
      } else {
        this.forward = true;
        nextIdx = this.currentIndex + 1;
      }
    }

    const pCurrent = this.patrolNodes[this.currentIndex];
    const pNext = this.patrolNodes[nextIdx];

    // Face destination
    const dx = pNext.x - pCurrent.x;
    const dz = pNext.z - pCurrent.z;
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
      this.group.rotation.y = Math.atan2(dx, dz);
    }

    this.isMoving = true;
    new TWEEN.Tween(this.group.position)
      .to({ x: pNext.x, y: pNext.y, z: pNext.z }, 700)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onComplete(() => {
        this.currentIndex = nextIdx;
        this.isMoving = false;
        if (Math.random() < 0.3) {
          this.squawk();
        }
      })
      .start();
  }
}
