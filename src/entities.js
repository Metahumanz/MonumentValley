import { reducedMotion } from './systems/Motion.js';
// Characters: Ida, the Totem companion, and the Crow people.
// Built from flat-shaded primitives matching the architectural language.

import { sound } from './audio.js';
import { makePalette, facet } from './core/materials.js';
import { contactShadow } from './core/props.js';

const gownPal = makePalette(0xf7f7fb, {
  top: 0xffffff, lit: 0xeef0f6, shade: 0xd6d9e4, core: 0xbcc0cf,
  aoBase: -3, aoHeight: 4, aoStrength: 0.05, plain: true
});
const hatPal = makePalette(0x186d73, {
  top: 0x38b5ae, lit: 0x187d80, shade: 0x125267, core: 0x17304f,
  aoBase: -3, aoHeight: 4, aoStrength: 0.04, plain: true
});
const hemPal = makePalette(0xffe0a0, { plain: true, aoStrength: 0.04 });

/* ------------------------------------------------------------------- Ida */

const IDA_SCALE = 0.84;

export class Ida {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Ida';
    this.group.scale.setScalar(IDA_SCALE);
    this.isMoving = false;
    this._activeTweens = [];
    this._pendingRequest = null;
    this._idlePhase = 0;
    this._lookTimer = 1.4;
    this._lookTargetY = 0;
    this._lookTargetZ = 0;
    this._greeting = false;
    this._celebrating = false;

    const dark = new THREE.MeshBasicMaterial({ color: 0x322a24 });
    const gownMat = gownPal.material;
    const hatMat = hatPal.material;

    // Flared conical gown + subtle golden hem band
    const skirt = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.105, 0.218, 0.42, 22)), gownMat);
    skirt.position.y = 0.22;
    this.group.add(skirt);

    const hem = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.212, 0.222, 0.032, 22)), hemPal.material);
    hem.position.y = 0.025;
    this.group.add(hem);

    // Subtle white leggings under hem
    const legL = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.024, 0.02, 0.09, 8)), gownMat);
    legL.position.set(-0.045, 0.045, 0);
    const legR = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.024, 0.02, 0.09, 8)), gownMat);
    legR.position.set(0.045, 0.045, 0);
    this.group.add(legL, legR);
    this.legL = legL;
    this.legR = legR;

    // Bodice & capelet collar
    const bodice = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.088, 0.108, 0.17, 16)), gownMat);
    bodice.position.y = 0.5;
    this.group.add(bodice);
    this.bodice = bodice;

    const capelet = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.115, 0.187, 0.13, 18)), hatMat);
    capelet.position.y = 0.56;
    this.group.add(capelet);
    this.capelet = capelet;

    // Shoulders
    const shoulders = new THREE.Mesh(
      facet(new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      gownMat
    );
    shoulders.position.y = 0.575;
    this.group.add(shoulders);
    this.shoulders = shoulders;

    const neck = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 10)), dark);
    neck.position.y = 0.635;
    this.group.add(neck);

    // Articulated head + conical hat pivot group for expressive idle looking & greeting
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.65;
    this.group.add(headGroup);
    this.headGroup = headGroup;

    // Head (local y = 0.05 -> world y = 0.70)
    const head = new THREE.Mesh(facet(new THREE.SphereGeometry(0.082, 14, 12)), dark);
    head.position.y = 0.05;
    headGroup.add(head);
    this.head = head;

    // Surveyor's cap, brass sight and a forked vermilion scarf.
    const hatRig = new THREE.Group();
    hatRig.position.y = 0.10;
    hatRig.rotation.x = -0.06;
    headGroup.add(hatRig);
    this.hatRig = hatRig;

    const brim = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.18, 0.17, 0.035, 12)), hatMat);
    brim.position.y = 0.017;
    hatRig.add(brim);

    const hat = new THREE.Mesh(facet(new THREE.CylinderGeometry(.098,.146,.154,8)), hatMat);
    hat.position.y = .107;
    const sight = new THREE.Mesh(new THREE.TorusGeometry(.078,.018,5,12), hemPal.material);
    sight.position.set(0,.245,0);
    hatRig.add(hat, sight);
    const silk = new THREE.MeshBasicMaterial({color:0xe45127});
    this.scarf = new THREE.Group();
    this.scarf.position.set(0,.59,-.09);
    for (const side of [-1,1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(.07,.24+side*.04,.032), silk);
      strip.position.set(side*.052,-.114,0);
      strip.rotation.z = side*.22;
      this.scarf.add(strip);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.015,6,4),hemPal.material);
      eye.position.set(side*.037,.052,.072);
      headGroup.add(eye);
    }
    this.group.add(this.scarf);

    const shadow = contactShadow(0.29, 0.26);
    shadow.position.y = 0.014;
    this.group.add(shadow);
    this.shadow = shadow;

    // Delicate luminous foot presence ring so Ida stands out clearly on light/white tiles
    const presenceMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e6,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const presenceRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.285, 24).rotateX(-Math.PI / 2),
      presenceMat
    );
    presenceRing.position.y = 0.018;
    presenceRing.renderOrder = 2;
    this.group.add(presenceRing);
    this.presenceRing = presenceRing;
    this.presenceMat = presenceMat;

    this.gown = skirt;
    this.body = this.group;
    this.currentTileId = null;
  }

  stopImmediate() {
    for (const tw of this._activeTweens) {
      try { tw.stop(); } catch (_) {}
    }
    this._activeTweens = [];
    this._pendingRequest = null;
    this.isMoving = false;
    this._greeting = false;
    this._celebrating = false;
    this.group.scale.setScalar(IDA_SCALE);
    this.gown.scale.set(1, 1, 1);
    this.gown.position.y = 0.22;
    if (this.legL && this.legR) {
      this.legL.position.z = 0;
      this.legR.position.z = 0;
    }
    if (this.headGroup) {
      this.headGroup.position.y = 0.65;
      this.headGroup.rotation.set(0, 0, 0);
    }
    this.hatRig.position.y = 0.10;
    this.hatRig.rotation.set(-0.06, 0, 0);
    this.shadow.scale.set(1, 1, 1);
    this.shadow.material.opacity = 0.26;
  }

  update(t, dt = 0.016) {
    if (!this.group.visible) return;
    this.scarf.rotation.x = this.isMoving && !reducedMotion() ? .85 + Math.sin(t*16)*.16 : .42;
    this.presenceMat.color.setHex(this.isMoving ? 0xffab46 : 0xfff8e6);
    if (this.presenceRing && this.presenceMat) {
      const pulse = Math.sin(t * 2.8);
      this.presenceMat.opacity = 0.42 + 0.22 * pulse;
      const s = 1 + 0.04 * pulse;
      this.presenceRing.scale.set(s, 1, s);
    }
    if (this.isMoving || this._celebrating || this._greeting) return;

    const breathe = Math.sin(t * 2.5);
    this.gown.scale.set(1 - breathe * 0.01, 1 + breathe * 0.02, 1 - breathe * 0.01);
    if (this.headGroup) {
      this.headGroup.position.y = 0.65 + breathe * 0.014;
      this._lookTimer -= Math.min(dt, 0.1);
      if (this._lookTimer <= 0) {
        this._lookTimer = 2.0 + Math.random() * 1.6;
        if (Math.random() < 0.28) {
          this._lookTargetY = 0;
          this._lookTargetZ = 0;
        } else {
          this._lookTargetY = (Math.random() * 2 - 1) * 0.62;
          this._lookTargetZ = (Math.random() * 2 - 1) * 0.09;
        }
      }
      const alpha = 1 - Math.exp(-5.5 * Math.min(dt, 0.05));
      this.headGroup.rotation.y += (this._lookTargetY - this.headGroup.rotation.y) * alpha;
      this.headGroup.rotation.z += (this._lookTargetZ - this.headGroup.rotation.z) * alpha;
    }
    this.hatRig.rotation.x = -0.06 + Math.sin(t * 2.5 - 0.5) * 0.025;
  }

  greet() {
    if (this.isMoving || this._celebrating || !this.group.visible) return;
    this._greeting = true;
    this._lookTargetY = 0;
    this._lookTargetZ = 0;

    const hop = { t: 0 };
    const hopTw = new TWEEN.Tween(hop)
      .to({ t: 1 }, 420)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onUpdate(() => {
        const s = Math.sin(hop.t * Math.PI);
        this.gown.scale.set(1 - s * 0.05, 1 + s * 0.09, 1 - s * 0.05);
        this.gown.position.y = 0.22 + s * 0.07;
        if (this.headGroup) this.headGroup.position.y = 0.65 + s * 0.11;
      })
      .onComplete(() => {
        this.gown.scale.set(1, 1, 1);
        this.gown.position.y = 0.22;
        if (this.headGroup) this.headGroup.position.y = 0.65;
      })
      .start();

    if (this.headGroup) {
      const look = { y: this.headGroup.rotation.y };
      const t1 = new TWEEN.Tween(look)
        .to({ y: 0.42 }, 220)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onUpdate(() => { if (this.headGroup) this.headGroup.rotation.y = look.y; });
      const t2 = new TWEEN.Tween(look)
        .to({ y: -0.38 }, 300)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .onUpdate(() => { if (this.headGroup) this.headGroup.rotation.y = look.y; });
      const t3 = new TWEEN.Tween(look)
        .to({ y: 0 }, 240)
        .easing(TWEEN.Easing.Quadratic.Out)
        .onUpdate(() => { if (this.headGroup) this.headGroup.rotation.y = look.y; })
        .onComplete(() => {
          this._greeting = false;
          this._lookTimer = 1.6;
        });
      t1.chain(t2);
      t2.chain(t3);
      t1.start();
      this._activeTweens = [hopTw, t1, t2, t3];
    } else {
      this._greeting = false;
      this._activeTweens = [hopTw];
    }
  }

  setPosition(x, y, z) {
    this.stopImmediate();
    this.group.position.set(x, y, z);
  }

  /**
   * Follow a list of { id, position } steps produced by the walk graph.
   * Handles:
   *  • Isometric optical-illusion seams (zero screen jump, foreground depth sorting)
   *  • Stair tread clearance (smooth arc over stair edges)
   *  • Mid-walk redirection if the player taps a new destination while walking
   *  • Dynamic link validation before each step
   */
  walkPath(steps, onEnter, onDone, graph = null) {
    if (!steps || steps.length < 2) {
      if (onDone) onDone();
      return false;
    }

    if (this.isMoving) {
      this._pendingRequest = { steps, onEnter, onDone, graph };
      return true;
    }

    this.isMoving = true;
    let i = 0;

    const finish = (completedAll) => {
      this.isMoving = false;
      this._activeTweens = [];
      this.gown.scale.set(1, 1, 1);
      this.gown.position.y = 0.22;
      if (this.headGroup) {
        this.headGroup.position.y = 0.65;
        this.headGroup.rotation.set(0, 0, 0);
      }
      this.group.rotation.z = 0;
      this.shadow.scale.set(1, 1, 1);
      this.shadow.material.opacity = 0.26;
      if (completedAll && onDone) onDone();
    };

    const advance = () => {
      // If player tapped a new destination while walking, switch paths smoothly at this node
      if (this._pendingRequest) {
        const req = this._pendingRequest;
        this._pendingRequest = null;
        if (req.graph) {
          const freshPath = req.graph.findPath(this.currentTileId, req.steps[req.steps.length - 1].id);
          if (freshPath && freshPath.length >= 2) {
            const freshSteps = freshPath.map(id => ({ id, position: req.graph.pos(id).clone() }));
            this.isMoving = false;
            this.walkPath(freshSteps, req.onEnter, req.onDone, req.graph);
            return;
          }
          if (freshPath?.length === 1) {
            finish(true);
            return;
          }
        }
      }

      if (i >= steps.length - 1) {
        finish(true);
        return;
      }

      const curStep = steps[i];
      const nextStep = steps[i + 1];

      // Verify connection still holds in case a mechanism moved mid-walk
      if (graph && !graph.isLinked(curStep.id, nextStep.id)) {
        finish(false);
        return;
      }

      const from = (graph && graph.pos(curStep.id)) ? graph.pos(curStep.id).clone() : curStep.position.clone();
      const to = (graph && graph.pos(nextStep.id)) ? graph.pos(nextStep.id).clone() : nextStep.position.clone();

      // Handle Portal Doorway transition (physically walk INTO doorway A -> emerge OUT OF doorway B)
      if (graph && graph.isPortal && graph.isPortal(curStep.id, nextStep.id)) {
        sound.playPortal();
        const metaA = graph.getPortalMeta ? graph.getPortalMeta(curStep.id) : null;
        const metaB = graph.getPortalMeta ? graph.getPortalMeta(nextStep.id) : null;
        const intoA = metaA && metaA.intoArch ? metaA.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
        const intoB = metaB && metaB.intoArch ? metaB.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
        const enterPt = from.clone().addScaledVector(intoA, 0.92);
        const emergeStart = to.clone().addScaledVector(intoB, 0.92);

        this.group.rotation.y = Math.atan2(intoA.x, intoA.z);
        const inObj = { t: 0 };
        const tIn = new TWEEN.Tween(inObj)
          .to({ t: 1 }, 210)
          .easing(TWEEN.Easing.Quadratic.In)
          .onUpdate(() => {
            this.group.position.lerpVectors(from, enterPt, inObj.t);
            this.group.scale.setScalar(THREE.MathUtils.lerp(IDA_SCALE, 0.14, inObj.t));
          })
          .onComplete(() => {
            this.group.position.copy(emergeStart);
            this.group.rotation.y = Math.atan2(-intoB.x, -intoB.z);
            const outObj = { t: 0 };
            const tOut = new TWEEN.Tween(outObj)
              .to({ t: 1 }, 260)
              .easing(TWEEN.Easing.Cubic.Out)
              .onUpdate(() => {
                this.group.position.lerpVectors(emergeStart, to, outObj.t);
                this.group.position.y += Math.sin(outObj.t * Math.PI) * 0.04;
                this.group.scale.setScalar(THREE.MathUtils.lerp(0.14, IDA_SCALE, outObj.t));
              })
              .onComplete(() => {
                this.group.position.copy(to);
                this.group.scale.setScalar(IDA_SCALE);
                i++;
                this.currentTileId = steps[i].id;
                if (onEnter) onEnter(steps[i], steps[i - 1].id);
                advance();
              })
              .start();
            this._activeTweens = [tOut];
          })
          .start();
        this._activeTweens = [tIn];
        return;
      }

      const rawDx = to.x - from.x;
      const rawDy = to.y - from.y;
      const rawDz = to.z - from.z;

      // Detect isometric optical-illusion seam: offset along CAM_DIR = (1, 1, 1)
      // Projects to (0, 0) in orthographic screen space.
      const k = rawDy;
      const isIllusion = Math.abs(k) >= 0.9 && Math.abs(Math.abs(rawDx - k) + Math.abs(rawDz - k) - 1) < 0.18;

      const visDx = isIllusion ? rawDx - k : rawDx;
      const visDy = isIllusion ? rawDy - k : rawDy;
      const visDz = isIllusion ? rawDz - k : rawDz;

      // Walk in the foreground depth plane across an illusion seam so Ida is
      // never occluded by the foreground cliff face in the Z-buffer.
      const startPos = from.clone();
      const endPos = to.clone();
      if (isIllusion) {
        if (k > 0) {
          startPos.addScalar(k);
        } else {
          endPos.subScalar(k);
        }
      }
      this.group.position.copy(startPos);

      // Facing direction follows the visual step direction
      if (Math.abs(visDx) > 1e-4 || Math.abs(visDz) > 1e-4) {
        let targetAngle = Math.atan2(visDx, visDz);
        let curAngle = this.group.rotation.y;
        while (targetAngle - curAngle > Math.PI) targetAngle -= Math.PI * 2;
        while (targetAngle - curAngle < -Math.PI) targetAngle += Math.PI * 2;
        const rotTw = new TWEEN.Tween(this.group.rotation)
          .to({ y: targetAngle }, 130)
          .easing(TWEEN.Easing.Quadratic.Out)
          .start();
        this._activeTweens.push(rotTw);
      }

      const stepDist = Math.hypot(visDx, visDz) + Math.abs(visDy) * 0.35;
      const dur = reducedMotion() ? 100 : THREE.MathUtils.clamp(stepDist * 265, 220, 380);
      sound.playStep();

      // Subtle stair-clearance arc so Ida's skirt glides cleanly over stair treads
      const stairArc = reducedMotion() ? 0 : Math.abs(visDy) > 0.1 ? Math.abs(visDy) * 0.24 : 0.035;

      this.gown.scale.set(1, 1, 1);
      const gownTw = new TWEEN.Tween(this.gown.scale)
        .to({ y: 0.94, x: 1.05, z: 1.05 }, dur * 0.45)
        .yoyo(true).repeat(1)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();
      const hatTw = new TWEEN.Tween(this.hatRig.rotation)
        .to({ x: -0.14 }, dur * 0.45)
        .yoyo(true).repeat(1)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start();
      const shTw = new TWEEN.Tween(this.shadow.scale)
        .to({ x: 0.85, z: 0.85 }, dur * 0.45)
        .yoyo(true).repeat(1)
        .start();

      const prog = { t: 0 };
      const moveTw = new TWEEN.Tween(prog)
        .to({ t: 1 }, dur)
        .easing(TWEEN.Easing.Linear.None)
        .onUpdate(() => {
          const t = prog.t;
          this.group.position.x = THREE.MathUtils.lerp(startPos.x, endPos.x, t);
          this.group.position.z = THREE.MathUtils.lerp(startPos.z, endPos.z, t);
          this.group.position.y = THREE.MathUtils.lerp(startPos.y, endPos.y, t) + Math.sin(t * Math.PI) * stairArc;
          if (this.legL && this.legR) {
            const stride = Math.sin(t * Math.PI * 2) * 0.055;
            this.legL.position.z = stride;
            this.legR.position.z = -stride;
          }
        })
        .onComplete(() => {
          this.group.position.copy(to);
          i++;
          this.currentTileId = steps[i].id;
          if (onEnter) onEnter(steps[i], steps[i - 1].id);
          advance();
        })
        .start();

      this._activeTweens = [gownTw, hatTw, shTw, moveTw];
    };

    advance();
    return true;
  }

  celebrate() {
    this.stopImmediate();
    this._celebrating = true;
    sound.playWin();
    const t1 = new TWEEN.Tween(this.hatRig.position)
      .to({ y: 0.30 }, 700)
      .easing(TWEEN.Easing.Back.Out)
      .start();
    const t2 = new TWEEN.Tween(this.group.position)
      .to({ y: this.group.position.y + 0.65 }, 1500)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
    const t3 = new TWEEN.Tween(this.group.rotation)
      .to({ y: this.group.rotation.y + Math.PI * 2.5 }, 1800)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
    this._activeTweens = [t1, t2, t3];
  }
}

/* ----------------------------------------------------------------- Totem */

/**
 * The Totem — Ida's four-cube chunky golden monolith friend.
 * Four solid near-cubic blocks stacked with dark recessed seam collars
 * (4 * 0.72 + 3 * 0.04 = 3.00 total height). When `opts.rideable = true`,
 * the blocks span y = -3.00 .. 0.00 so its head sits flush at y = 0 and its
 * weighted base sits squarely on the channel floor & pressure plates.
 */
export class Totem {
  constructor(id = 'totem', opts = {}) {
    this.id = id;
    this.group = new THREE.Group();
    this.group.name = 'Totem';
    this.group.userData = { isTotem: true };
    this.userData = this.group.userData;

    const bodyPal = makePalette(0xf5b041, {
      top: 0xffe082, lit: 0xf5b041, shade: 0xd18d24, core: 0xa96c14,
      aoStrength: 0.08, plain: true
    });
    const glyphMat = new THREE.MeshBasicMaterial({ color: 0xffe29a });
    const seamMat = new THREE.MeshBasicMaterial({ color: 0x6b4526 });
    const plinthMat = new THREE.MeshBasicMaterial({ color: 0x80542c });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfffdf5 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x241a12 });

    const blockH = 0.72, gap = 0.04;
    const totalH = 4 * blockH + 3 * gap; // 3.00
    const yOffset = opts.rideable ? -totalH : 0;

    this.blocks = [];
    for (let i = 0; i < 4; i++) {
      const y = yOffset + blockH / 2 + i * (blockH + gap);
      const block = new THREE.Mesh(facet(new THREE.BoxGeometry(0.84, blockH, 0.84)), bodyPal.material);
      block.position.y = y;
      this.group.add(block);
      this.blocks.push(block);

      if (i < 3) {
        const seamY = yOffset + (i + 1) * blockH + (i + 0.5) * gap;
        const collar = new THREE.Mesh(facet(new THREE.BoxGeometry(0.74, gap, 0.74)), seamMat);
        collar.position.y = seamY;
        this.group.add(collar);
      }

      // Middle cubes get subtle carved vertical-axis diamond reliefs (not flat horizontal slices)
      if (i === 1 || i === 2) {
        const diaZ = new THREE.Mesh(facet(new THREE.BoxGeometry(0.18, 0.18, 0.024)), glyphMat);
        diaZ.position.set(0, 0, 0.422);
        diaZ.rotation.z = Math.PI / 4;
        block.add(diaZ);

        const diaX = new THREE.Mesh(facet(new THREE.BoxGeometry(0.024, 0.18, 0.18)), glyphMat);
        diaX.position.set(0.422, 0, 0);
        diaX.rotation.x = Math.PI / 4;
        block.add(diaX);
      }
    }

    // Crisp recessed dark-bronze plinth rim at bottom base so Totem looks grounded
    const plinth = new THREE.Mesh(facet(new THREE.BoxGeometry(0.86, 0.06, 0.86)), plinthMat);
    plinth.position.y = yOffset + 0.03;
    this.group.add(plinth);

    const top = this.blocks[3];
    // Flush golden sun-ring inlay on the top face
    const crownRing = new THREE.Mesh(
      new THREE.RingGeometry(0.20, 0.28, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffdf80, side: THREE.DoubleSide })
    );
    crownRing.position.y = blockH / 2 + 0.004;
    top.add(crownRing);

    this.eyes = [];
    // Iconic framed square cyclops eye on both visible isometric faces (+Z and +X)
    const frameZ = new THREE.Mesh(facet(new THREE.BoxGeometry(0.31, 0.31, 0.02)), seamMat);
    frameZ.position.set(0, 0.02, 0.422);
    const eyeZ = new THREE.Mesh(facet(new THREE.BoxGeometry(0.26, 0.26, 0.026)), eyeMat);
    eyeZ.position.set(0, 0, 0.008);
    const pupilZ = new THREE.Mesh(facet(new THREE.BoxGeometry(0.12, 0.12, 0.024)), pupilMat);
    pupilZ.position.set(0, 0, 0.012);
    eyeZ.add(pupilZ);
    frameZ.add(eyeZ);
    top.add(frameZ);

    const frameX = new THREE.Mesh(facet(new THREE.BoxGeometry(0.02, 0.31, 0.31)), seamMat);
    frameX.position.set(0.422, 0.02, 0);
    const eyeX = new THREE.Mesh(facet(new THREE.BoxGeometry(0.026, 0.26, 0.26)), eyeMat);
    eyeX.position.set(0.008, 0, 0);
    const pupilX = new THREE.Mesh(facet(new THREE.BoxGeometry(0.024, 0.12, 0.12)), pupilMat);
    pupilX.position.set(0.012, 0, 0);
    eyeX.add(pupilX);
    frameX.add(eyeX);
    top.add(frameX);

    this.eyes.push(eyeZ, eyeX);

    const shadow = contactShadow(0.50, 0.22);
    shadow.position.y = yOffset + 0.008;
    this.group.add(shadow);

    this.topHeight = yOffset + totalH;
    this.blinkTimer = setInterval(() => this.blink(), 3400 + Math.random() * 2400);
    if (this.blinkTimer && this.blinkTimer.unref) this.blinkTimer.unref();
  }

  blink() {
    this.eyes.forEach(eye => {
      new TWEEN.Tween(eye.scale).to({ y: 0.08 }, 110).yoyo(true).repeat(1).start();
    });
  }

  settleBounce() {
    this.blink();
    new TWEEN.Tween(this.group.scale)
      .to({ x: 1.05, y: 0.94, z: 1.05 }, 120)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onComplete(() => {
        new TWEEN.Tween(this.group.scale)
          .to({ x: 1, y: 1, z: 1 }, 160)
          .easing(TWEEN.Easing.Back.Out)
          .start();
      })
      .start();
  }

  moveTo(x, y, z, duration = 620, onComplete) {
    sound.playTotemMove();
    new TWEEN.Tween(this.group.scale)
      .to({ y: 1.06, x: 0.96, z: 0.96 }, duration * 0.35)
      .yoyo(true).repeat(1)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();

    new TWEEN.Tween(this.group.position)
      .to({ x, y, z }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onComplete(() => { if (onComplete) onComplete(); })
      .start();
  }

  destroy() {
    if (this.blinkTimer) {
      clearInterval(this.blinkTimer);
      this.blinkTimer = null;
    }
  }
}

/* ------------------------------------------------------------------ Crow */

export class Crow {
  constructor(route = [], onStep = null) {
    this.group = new THREE.Group();
    this.group.name = 'Crow';
    this.route = route;
    this.onStep = onStep;
    this.index = 0;
    this.forward = true;
    this.isMoving = false;
    this._tween = null;

    const cloak = makePalette(0x37474f, {
      top: 0x4d6470, lit: 0x37474f, shade: 0x27343b, core: 0x1b262b, aoStrength: 0.05, plain: true
    });
    const beakPal = makePalette(0xffb300, { plain: true, aoStrength: 0.04 });

    const body = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.1, 0.21, 0.5, 12)), cloak.material);
    body.position.y = 0.25;
    this.group.add(body);
    this.bodyMesh = body;

    // Folded flanking wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(facet(new THREE.ConeGeometry(0.095, 0.36, 5)), cloak.material);
      wing.position.set(side * 0.14, 0.3, -0.02);
      wing.rotation.z = side * 0.22;
      wing.rotation.x = Math.PI - 0.15;
      this.group.add(wing);
    }

    const shoulders = new THREE.Mesh(
      facet(new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)),
      cloak.material
    );
    shoulders.position.y = 0.52;
    this.group.add(shoulders);

    const head = new THREE.Mesh(facet(new THREE.SphereGeometry(0.088, 12, 10)), cloak.material);
    head.position.y = 0.61;
    this.group.add(head);

    const beak = new THREE.Mesh(
      facet(new THREE.ConeGeometry(0.048, 0.19, 6)),
      beakPal.material
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.005, 0.12);
    head.add(beak);
    this.head = head;
    const plumage = new THREE.MeshBasicMaterial({color:0x73dfd5});
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.117,.149,.063,8),plumage);
    band.position.y = .47;
    this.group.add(band);
    for (const side of [-1,1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.022,6,4),beakPal.material);
      eye.position.set(side*.069,.02,.052);
      head.add(eye);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(.039,.15,5),plumage);
      crest.position.set(side*.041,.108,-.034);
      crest.rotation.z = -side*.34;
      head.add(crest);
    }

    const tail = new THREE.Mesh(facet(new THREE.ConeGeometry(0.1, 0.24, 6)), cloak.material);
    tail.rotation.x = -Math.PI / 2.5;
    tail.position.set(0, 0.34, -0.19);
    this.group.add(tail);

    const shadow = contactShadow(0.26, 0.18);
    shadow.position.y = 0.012;
    this.group.add(shadow);

    if (route.length) {
      this.group.position.copy(route[0]);
      if (route.length > 1) {
        const dx = route[1].x - route[0].x, dz = route[1].z - route[0].z;
        if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
          this.group.rotation.y = Math.atan2(dx, dz);
        }
      }
    }
  }

  squawk() {
    sound.playCrowSquawk();
    if (reducedMotion()) return;
    new TWEEN.Tween(this.head.rotation).to({ x: -0.28 }, 130).yoyo(true).repeat(1).start();
  }

  stepPatrol() {
    if (this.isMoving || this.route.length < 2) return;
    let next = this.forward ? this.index + 1 : this.index - 1;
    if (next >= this.route.length) { this.forward = false; next = this.index - 1; }
    else if (next < 0) { this.forward = true; next = this.index + 1; }

    const a = this.route[this.index], b = this.route[next];
    const dx = b.x - a.x, dz = b.z - a.z;
    if (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01) {
      this.group.rotation.y = Math.atan2(dx, dz);
    }

    this.isMoving = true;
    const prog = { t: 0 };
    this._tween = new TWEEN.Tween(prog)
      .to({ t: 1 }, 620)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .onUpdate(() => {
        const t = prog.t;
        this.group.position.lerpVectors(a, b, t);
        this.group.position.y += Math.sin(t * Math.PI) * 0.06;
      })
      .onComplete(() => {
        this.group.position.copy(b);
        this.index = next;
        this.isMoving = false;
        if (this.onStep) this.onStep(this.index, b);
        if (Math.random() < 0.25) this.squawk();
      })
      .start();
  }

  destroy() {
    if (this._tween) {
      try { this._tween.stop(); } catch (_) {}
      this._tween = null;
    }
  }
}
