// Interactive Monument Valley mechanisms: Rotators, Sliders, and Switches
import { sound } from './audio.js';
import { createRotatorWheel } from './geometry.js';

export class Rotator {
  constructor(options = {}) {
    this.id = options.id || 'rotator_' + Math.random().toString(36).substr(2, 6);
    this.group = new THREE.Group();
    this.group.name = this.id;
    this.group.userData = { isRotator: true, rotatorInstance: this };

    this.axis = options.axis || 'y'; // 'x', 'y', or 'z'
    this.snapAngles = options.snapAngles || [0, 90, 180, 270]; // in degrees
    this.currentAngleIndex = options.initialAngleIndex || 0;
    this.currentAngle = this.snapAngles[this.currentAngleIndex];
    this.isRotating = false;
    this.onChange = options.onChange || null;

    // Apply initial rotation
    const rad = THREE.MathUtils.degToRad(this.currentAngle);
    this.group.rotation[this.axis] = rad;

    // Optional attached handle crank wheel
    if (options.hasHandle) {
      const handlePos = options.handlePosition || new THREE.Vector3(0, -1, 0);
      const handlePegs = options.handlePegs || 3;
      this.wheel = createRotatorWheel(handlePegs, options.handleRadius || 0.6);
      this.wheel.position.copy(handlePos);
      if (options.handleRotation) {
        this.wheel.rotation.set(options.handleRotation.x, options.handleRotation.y, options.handleRotation.z);
      }
      this.group.add(this.wheel);
    }
  }

  // Rotate to next snap angle (delta: +1 or -1)
  rotateStep(direction = 1, onComplete) {
    if (this.isRotating) return;
    this.isRotating = true;

    this.currentAngleIndex = (this.currentAngleIndex + direction + this.snapAngles.length) % this.snapAngles.length;
    const targetDeg = this.snapAngles[this.currentAngleIndex];
    const targetRad = THREE.MathUtils.degToRad(targetDeg);

    sound.playRotate();

    const targetObj = {};
    targetObj[this.axis] = targetRad;

    new TWEEN.Tween(this.group.rotation)
      .to(targetObj, 450)
      .easing(TWEEN.Easing.Back.Out)
      .onUpdate(() => {
        if (Math.random() < 0.25) sound.playRotate();
      })
      .onComplete(() => {
        this.currentAngle = targetDeg;
        this.isRotating = false;
        sound.playRotateSnap();
        if (this.onChange) this.onChange(this.currentAngle);
        if (onComplete) onComplete(this.currentAngle);
      })
      .start();
  }

  getAngle() {
    return this.currentAngle;
  }
}

export class Slider {
  constructor(options = {}) {
    this.id = options.id || 'slider_' + Math.random().toString(36).substr(2, 6);
    this.group = new THREE.Group();
    this.group.name = this.id;
    this.group.userData = { isSlider: true, sliderInstance: this };

    this.axis = options.axis || 'y'; // 'x', 'y', or 'z'
    this.positions = options.positions || [0, 2]; // discrete positions
    this.currentIndex = options.initialIndex || 0;
    this.currentValue = this.positions[this.currentIndex];
    this.isMoving = false;
    this.onChange = options.onChange || null;

    this.group.position[this.axis] = this.currentValue;

    // Optional decorative slider handles
    const handleMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63, flatShading: true });
    const pegMat = new THREE.MeshLambertMaterial({ color: 0xffd54f, flatShading: true });

    // Slider tab handle mesh
    const tabGeom = new THREE.BoxGeometry(0.3, 0.4, 0.3);
    const tab = new THREE.Mesh(tabGeom, handleMat);
    tab.position.set(0.6, 0, 0);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), pegMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.x = 0.2;
    tab.add(peg);
    this.group.add(tab);
    tab.userData = { isSliderHandle: true, sliderInstance: this };
  }

  step(direction = 1, onComplete) {
    if (this.isMoving) return;
    this.isMoving = true;

    this.currentIndex = (this.currentIndex + direction + this.positions.length) % this.positions.length;
    const targetVal = this.positions[this.currentIndex];

    sound.playRotate();

    const targetObj = {};
    targetObj[this.axis] = targetVal;

    new TWEEN.Tween(this.group.position)
      .to(targetObj, 500)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onComplete(() => {
        this.currentValue = targetVal;
        this.isMoving = false;
        sound.playRotateSnap();
        if (this.onChange) this.onChange(this.currentValue);
        if (onComplete) onComplete(this.currentValue);
      })
      .start();
  }

  getValue() {
    return this.currentValue;
  }
}
