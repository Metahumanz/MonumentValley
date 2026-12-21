// Characters: Ida, the Totem companion, and the Crow people.
// Built from flat-shaded primitives matching the architectural language.

import { sound } from './audio.js';
import { makePalette, facet } from './core/materials.js';
import { contactShadow } from './core/props.js';

const gownPal = makePalette(0xf7f7fb, {
  top: 0xffffff, lit: 0xeef0f6, shade: 0xd6d9e4, core: 0xbcc0cf,
  aoBase: -3, aoHeight: 4, aoStrength: 0.05, plain: true
});
const hatPal = makePalette(0xfdfdff, {
  top: 0xffffff, lit: 0xf1f2f8, shade: 0xdcdfe9, core: 0xc4c8d6,
  aoBase: -3, aoHeight: 4, aoStrength: 0.04, plain: true
});
const mantlePal = makePalette(0x197478, {
  top: 0x55c7b5, lit: 0x288f8b, shade: 0x16616b, core: 0x103e51, plain: true
});
const plumePal = makePalette(0xee663f, { plain: true, top: 0xffb266, shade: 0xc93c31 });
const hemPal = makePalette(0xffe0a0, { plain: true, aoStrength: 0.04 });

/* ------------------------------------------------------------------- Ida */

const IDA_SCALE = 0.84;
const FLAT_MS = 320;

// The two outside samples describe the free foot at departure and arrival.
// Carry it across straight tile boundaries, but bring both feet together at rest.
function planFootfalls(from, to, a, b, distance, rise, continuing, through) {
  const stops = [];
  const stairs = a?.stairDir || b?.stairDir;
  const count = Math.max(2, Math.round(distance * 2));
  const half = stairs ? 0.25 / distance : 0.5 / count;
  if (stairs) {
    // Use the actual centres of the treads, in either direction of travel.
    for (const node of [a, b]) {
      if (!node?.stairDir) continue;
      const axis = node.stairDir[0], sign = node.stairDir[1] === '+' ? 1 : -1;
      const n = node.treads || 4;
      for (let j = 0; j < n; j++) {
        const coord = node.position[axis] + sign * ((j + 0.5) / n - 0.5);
        const p = (coord - from[axis]) / (to[axis] - from[axis]);
        if (p > 0.001 && p < 0.999) stops.push({ p, y: node.position.y + 0.5 - j / n - from.y });
      }
    }
    if (!a?.stairDir) stops.push({ p: half, y: 0 });
    if (!b?.stairDir) stops.push({ p: 1 - half, y: rise });
    stops.sort((u, v) => u.p - v.p);
  } else {
    for (let j = 0; j < count; j++) {
      const p = (j + 0.5) / count;
      stops.push({ p, y: p * rise });
    }
  }
  // The node on a staircase is a planted foot, not a pause with feet together.
  // Split that stance across the two edges using the adjacent tread centres.
  if (!continuing || a?.stairDir) stops.unshift({ p: 0, y: 0 });
  if (!through || b?.stairDir) stops.push({ p: 1, y: rise });
  const outside = (node, sign) => {
    const n = node?.stairDir ? (node.treads || 4) : 0;
    const offset = n ? 1 / (n * distance) : half;
    const dy = n ? Math.sign(rise) / n : 0;
    return sign < 0 ? { p: -offset, y: -dy } : { p: 1 + offset, y: rise + dy };
  };
  return [continuing ? outside(a, -1) : { p: 0, y: 0 }, ...stops,
    through ? outside(b, 1) : { p: 1, y: rise }];
}

const smooth = x => x * x * (3 - 2 * x);
const shortestTurn = angle => Math.atan2(Math.sin(angle), Math.cos(angle));
const WORLD_UP = new THREE.Vector3(0, 1, 0);

function _basisQuat(up, forward) {
  const u = up.clone().normalize();
  const f = (forward ? forward.clone() : new THREE.Vector3(0, 0, 1));
  f.addScaledVector(u, -f.dot(u));
  if (f.lengthSq() < 1e-6) {
    f.set(0, 0, 1).addScaledVector(u, -u.z);
    if (f.lengthSq() < 1e-6) f.set(1, 0, 0).addScaledVector(u, -u.x);
  }
  f.normalize();
  const r = new THREE.Vector3().crossVectors(u, f).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f));
}

export class Ida {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'Ida';
    this.group.scale.setScalar(IDA_SCALE);
    this.isMoving = false;
    this._activeTweens = [];
    this._pendingRequest = null;
    this._idlePhase = 0;
    this._stairWeight = 0;
    this._lookTimer = 1.4;
    this._lookTargetY = 0;
    this._lookTargetZ = 0;
    this._greeting = false;
    this._celebrating = false;

    const dark = new THREE.MeshBasicMaterial({ color: 0x192336 });
    const gownMat = gownPal.material;
    const hatMat = hatPal.material;

    // Keep the ground anchor independent of the hips, fabric and foot contacts.
    const body = this.body = new THREE.Group();
    this.group.add(body);
    const skirt = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.105, 0.203, 0.27, 22)), gownMat);
    skirt.position.y = 0.305;
    body.add(skirt);
    const hem = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.197, 0.207, 0.025, 22)), hemPal.material);
    hem.position.y = -0.129;
    skirt.add(hem);
    // Both meshes sample the same displacement field in skirt coordinates.
    this.fabric = [skirt, hem].map(mesh => {
      const position = mesh.geometry.attributes.position;
      position.setUsage(THREE.DynamicDrawUsage);
      return { position, rest: position.array.slice(), offset: mesh === hem ? hem.position.y : 0 };
    });

    const bootMat = new THREE.MeshBasicMaterial({ color: 0x243046 });
    const legMat = new THREE.MeshBasicMaterial({ color: 0x465367 });
    const limb = (top, bottom) => new THREE.Mesh(
      facet(new THREE.CylinderGeometry(top, bottom, 1, 8)), legMat
    );
    this.legs = [-1, 1].map(side => {
      const foot = new THREE.Group();
      const shoe = new THREE.Mesh(facet(new THREE.SphereGeometry(1, 10, 6)), bootMat);
      shoe.scale.set(0.054, 0.038, 0.096);
      shoe.position.set(0, 0.038, 0.024);
      foot.add(shoe);
      const thigh = limb(0.041, 0.03), shin = limb(0.031, 0.025);
      this.group.add(foot, thigh, shin);
      const arm = new THREE.Group();
      arm.position.set(side * 0.117, 0.56, 0);
      const sleeve = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.041, 0.033, 0.19, 9)), gownMat);
      sleeve.position.y = -0.088;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), dark);
      hand.position.y = -0.194;
      arm.add(sleeve, hand);
      body.add(arm);
      return { side, foot, thigh, shin, arm };
    });

    // Bodice & capelet collar
    const bodice = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.088, 0.108, 0.17, 16)), gownMat);
    bodice.position.y = 0.5;
    body.add(bodice);
    this.bodice = bodice;

    const capelet = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.105, 0.165, 0.092, 18)), mantlePal.material);
    capelet.position.y = 0.56;
    body.add(capelet);
    this.capelet = capelet;

    // Shoulders
    const shoulders = new THREE.Mesh(
      facet(new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      gownMat
    );
    shoulders.position.y = 0.575;
    body.add(shoulders);
    this.shoulders = shoulders;

    const neck = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 10)), dark);
    neck.position.y = 0.635;
    body.add(neck);

    // A scalloped travelling mantle fans out behind the shoulders (-Z).
    // Keep the front of the coat light, so facing reads even at tile scale.
    const cape = this.cape = new THREE.Group();
    cape.position.set(0, 0.57, -0.02);
    body.add(cape);
    const cloth = [];
    const edge = (i, lower) => {
      const u = i / 10 - 0.5;
      const a = u * 2.64;
      const radius = lower ? 0.238 + .006*Math.cos(6*Math.PI*u) : 0.135;
      return [Math.sin(a) * radius, lower ? -0.35 + 0.46 * u * u : 0,
        -Math.cos(a) * radius - (lower ? 0.035 : 0)];
    };
    for (let i = 0; i < 10; i++) {
      const a = edge(i, false), b = edge(i+1, false), c = edge(i, true), d = edge(i+1, true);
      cloth.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
    const clothGeo = new THREE.BufferGeometry();
    clothGeo.setAttribute('position', new THREE.Float32BufferAttribute(cloth, 3));
    const mantle = new THREE.Mesh(facet(clothGeo), mantlePal.material);
    cape.add(mantle);
    const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.052), hemPal.material);
    seal.scale.set(0.86, 1.38, 0.52);
    seal.position.set(0, -0.20, -0.225);
    cape.add(seal);

    const headGroup = this.headGroup = new THREE.Group();
    headGroup.position.y = 0.65;
    body.add(headGroup);
    // One continuous ivory head, including the crown exposed by the hat toss.
    const headGeo = new THREE.SphereGeometry(1, 24, 18);
    const points = headGeo.attributes.position;
    const colors = new THREE.BufferAttribute(new Float32Array(points.count * 3), 3);
    const shaded = new Float32Array(colors.array.length);
    const exposed = new Float32Array(colors.array.length);
    const ivory = new THREE.Color(0xffe4ba), shade = new THREE.Color(0xc58162);
    const tint = new THREE.Color();
    for (let i = 0; i < points.count; i++) {
      const y = points.getY(i), z = points.getZ(i);
      const brim = THREE.MathUtils.smoothstep(y - .07 * z, .12, .48)
        * (1 - THREE.MathUtils.smoothstep(y, .48, .94));
      const lower = 1 - THREE.MathUtils.smoothstep(y, -.98, -.28);
      const warmth = .26 * lower + .065 * (1 - z);
      tint.copy(ivory).lerp(shade, warmth).toArray(exposed, i * 3);
      tint.copy(ivory).lerp(shade, warmth + .56 * brim).toArray(shaded, i * 3);
    }
    colors.array.set(shaded);
    headGeo.setAttribute('color', colors);
    // Only the victory animation lifts the brim away from the head.
    let lastLift = 0;
    this._fadeBrimShadow = lift => {
      if (lift === lastLift) return;
      lastLift = lift;
      for (let i = 0; i < colors.array.length; i++) {
        colors.array[i] = shaded[i] + lift * (exposed[i] - shaded[i]);
      }
      colors.needsUpdate = true;
    };
    headGeo.scale(.153, .147, .158);
    this.head = new THREE.Mesh(headGeo, new THREE.MeshBasicMaterial({ vertexColors: true }));
    this.head.position.set(0, .115, .004);
    headGroup.add(this.head);

    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.04), hemPal.material);
    clasp.position.set(0, 0.55, 0.149);
    body.add(clasp);

    const hatRig = this.hatRig = new THREE.Group();
    hatRig.position.y = 0.10;
    hatRig.rotation.x = -0.06;
    headGroup.add(hatRig);
    // Curved felt cap with a swept-back, faceted sun feather.
    const cap = new THREE.Mesh(facet(new THREE.LatheGeometry([
      new THREE.Vector2(0.174, 0.086), new THREE.Vector2(0.174, 0.116),
      new THREE.Vector2(.151,.153), new THREE.Vector2(.101,.194), new THREE.Vector2(.062,.215),
      new THREE.Vector2(0, 0.218)
    ], 20)), hatMat);
    cap.position.z = -0.012;
    hatRig.add(cap);
    const band = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.177, 0.181, 0.038, 20)), mantlePal.material);
    band.position.set(0, 0.094, -0.012);
    hatRig.add(band);
    const brim=new THREE.Mesh(facet(new THREE.CylinderGeometry(.18,.203,.022,20)),hatMat);
    brim.position.set(0,.071,-.004);
    hatRig.add(brim);
    for(const side of [-1,1]){
      const eye=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6),dark);
      eye.scale.y=1.5;
      eye.position.set(side*.055,.114,.151);
      headGroup.add(eye);
    }
    const pin=new THREE.Mesh(new THREE.OctahedronGeometry(.033),hemPal.material);
    pin.position.set(.078,.096,.15);
    hatRig.add(pin);
    const plume = this.plume = new THREE.Mesh(facet(new THREE.OctahedronGeometry(1)), plumePal.material);
    plume.scale.set(0.048, 0.146, 0.069);
    plume.rotation.set(-0.89, 0, -0.25);
    plume.position.set(0.056, 0.235, -0.121);
    hatRig.add(plume);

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
    presenceRing.position.y = 0.024;
    presenceRing.renderOrder = 2;
    this.group.add(presenceRing);
    this.presenceRing = presenceRing;
    this.presenceMat = presenceMat;

    this.gown = skirt;
    this.surfaceNormal = new THREE.Vector3(0, 1, 0);
    this._surfaceForward = new THREE.Vector3(0, 0, 1);
    this.resetStride();
    this.addOcclusionSilhouette();
    this.currentTileId = null;
    this.nextTileId = null;
    this._isCrossingIllusion = false;
  }

  orientOnSurface(normal, forward = null) {
    const u = (normal || WORLD_UP).clone().normalize();
    const f = (forward ? forward.clone() : this._surfaceForward.clone());
    f.addScaledVector(u, -f.dot(u));
    if (f.lengthSq() < 1e-6) {
      f.set(0, 0, 1).addScaledVector(u, -u.z);
      if (f.lengthSq() < 1e-6) f.set(1, 0, 0).addScaledVector(u, -u.x);
    }
    f.normalize();
    this.group.quaternion.copy(_basisQuat(u, f));
    this.surfaceNormal.copy(u);
    this._surfaceForward.copy(f);
    return this.group.quaternion.clone();
  }

  // Sample the sole contacts on the same path as the hips. During the
  // support half of a stride the foot remains at a fixed world point.
  _poseSurfaceStride(p, length, sample) {
    const intervals = Math.max(2, Math.round(length/.32));
    const phase = p * intervals;
    const beat = Math.round(phase);
    const f = beat === 0 ? phase*2 : beat === intervals ? 1+(phase-intervals)*2 : phase-beat+.5;
    const swing = Math.sin(Math.PI*f);
    const side = beat % 2 ? -1 : 1;
    const sole = i => THREE.MathUtils.clamp(i/intervals,0,1);
    const inverse = this.group.quaternion.clone().invert();
    this.body.position.set(side*swing*.016, swing*.02, 0);
    this.body.rotation.set(.04*swing, side*.07*swing, -side*swing*.04);
    this.drape(side*swing, swing*.9, swing);
    this.cape.rotation.set(.16*swing, -side*.14*swing, side*.04*swing);
    this.hatRig.rotation.x = -.06 - .06*swing;
    for (const leg of this.legs) {
      const planted = leg.side === side;
      const at = planted ? sole(beat) : THREE.MathUtils.lerp(sole(beat-1), sole(beat+1), smooth(f));
      const offset = sample(at).sub(this.group.position).applyQuaternion(inverse).divideScalar(IDA_SCALE);
      this.poseLeg(leg, offset.z, offset.y + (planted ? 0 : swing*.09), planted ? 0 : swing);
    }
  }

  addOcclusionSilhouette() {
    // Draw after opaque architecture. Visible body pixels mark the stencil,
    // then only the remaining (occluded) pixels receive one translucent layer.
    const ghost = new THREE.MeshBasicMaterial({
      color: 0xffefba, transparent: true, opacity: 0.64,
      depthTest: false, depthWrite: false, stencilWrite: true,
      stencilRef: 0, stencilFunc: THREE.EqualStencilFunc,
      stencilZPass: THREE.IncrementStencilOp
    });
    const parts = [];
    this.group.traverse(o => {
      if (o.isGroup) o.renderOrder = 10;
      if (!o.isMesh || o.material.transparent) return;
      Object.assign(o.material, {
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc,
        stencilZPass: THREE.ReplaceStencilOp
      });
      parts.push(o);
    });
    for (const part of parts) {
      const mask = new THREE.Mesh(part.geometry, ghost);
      mask.renderOrder = 12;
      part.add(mask);
    }
  }

  // Two linked segments meet at a forward-facing knee. The ankle is driven
  // by the planted shoe, so torso sway never drags the support foot along.
  poseLeg(leg, z, lift, swing, footYaw = 0, width = 0.079) {
    const { foot, thigh, shin, side, arm } = leg;
    // Both legs are solved sequentially. Only the transforms copied onto
    // the meshes outlive this call, so reuse the solver's working vectors.
    const { hip, ankle, axis, knee, direction } = this._legPose ??= {
      hip: new THREE.Vector3(), ankle: new THREE.Vector3(), axis: new THREE.Vector3(),
      knee: new THREE.Vector3(), direction: new THREE.Vector3()
    };
    hip.set(side * 0.064 + this.body.position.x, 0.35 + this.body.position.y, 0);
    const stance = side * width;
    foot.position.set(stance * Math.cos(footYaw), lift, z - stance * Math.sin(footYaw));
    foot.rotation.set(swing * (0.19 - 1.05 * z), footYaw, 0, 'YXZ');
    arm.rotation.x = z * 2.9;
    arm.rotation.z = side * 0.21;
    ankle.copy(foot.position);
    ankle.y += 0.052;
    axis.subVectors(ankle, hip);
    const bend = Math.sqrt(Math.max(0, 0.181 ** 2 - axis.lengthSq() / 4));
    knee.copy(hip).lerp(ankle, 0.5)
      .addScaledVector(direction.set(0, axis.z, -axis.y).normalize(), bend);
    // Keep the bent knee inside the skirt, especially when clearing a riser.
    knee.z = Math.min(knee.z, 0.072);
    knee.x = THREE.MathUtils.lerp(knee.x, hip.x, 0.72);
    const connect = (mesh, a, b) => {
      mesh.position.lerpVectors(a, b, 0.5);
      mesh.scale.y = a.distanceTo(b) + 0.012;
      mesh.quaternion.setFromUnitVectors(mesh.up, axis.subVectors(b, a).normalize());
    };
    connect(thigh, hip, knee);
    connect(shin, knee, ankle);
  }

  drape(sway, lift, trail) {
    // Gather the uphill edge of the coat against the risers. Keep the
    // direction fixed in the world even while turning on a landing.
    const stairs = this._stairWeight;
    const angle = stairs ? this._uphillYaw - this.group.rotation.y : 0;
    const across = stairs * Math.sin(angle), along = stairs * Math.cos(angle);
    const tuck = Math.max(0, -along);
    this.cape.scale.set(1, 1 - 0.49 * tuck, 1 - 0.15 * tuck);
    for (const { position, rest, offset } of this.fabric) {
      for (let i = 0; i < rest.length; i += 3) {
        const x = rest[i], y = rest[i + 1], z = rest[i + 2];
        const free = smooth(THREE.MathUtils.clamp((0.135 - y - offset) / 0.26, 0, 1));
        const front = Math.max(0, z * 5);
        const fold = Math.max(0, across * x + along * z);
        // Bias the raised front fold toward the passing knee. Keep the waist fixed.
        position.setXYZ(i / 3, x - free * sway * 0.023,
          y + free * (0.027 * lift + front * lift * (0.026 - x * sway * 0.08) + x * sway * 0.042 + fold * 0.87),
          z + free * (front * lift * 0.025 - trail * 0.023));
      }
      position.needsUpdate = true;
    }
  }

  // Take two short pivot steps per quarter turn. Subtracting pelvis yaw
  // keeps the planted shoe fixed in world space until the other one lands.
  pivot(yaw, angle, progress, initialLook) {
    const pairs = Math.ceil(Math.abs(angle) / (Math.PI / 2 + 1e-5));
    const phase = progress * pairs * 2;
    const beat = Math.min(2 * pairs - 1, Math.floor(phase));
    const f = phase - beat;
    const swing = Math.sin(Math.PI * f);
    const facing = angle * smooth(progress);
    const support = beat % 2 ? Math.sign(angle) : -Math.sign(angle);
    const transfer = support * swing * (1 + 0.23 * Math.cos(Math.PI * f));
    const arc = Math.sin(progress * Math.PI);
    const first = Math.sign(angle);
    this.group.rotation.y = yaw + facing;
    this.headGroup.rotation.y = initialLook * (1 - progress) + first * 0.34 * Math.sin(progress * Math.PI);
    this.body.rotation.y = first * 0.16 * Math.sin(progress * Math.PI);
    this.gown.rotation.y = -this.body.rotation.y * 0.65;
    this.cape.rotation.set(0.12 * arc, -first * arc * (0.32 + 0.11 * progress), 0.06 * transfer);
    const rise = this._stairWeight ? 0.066 : -0.022;
    this.body.position.set(0.039 * transfer, 0.018 * swing + rise * arc, 0.016 * arc);
    this.body.rotation.x = 0.042 * arc;
    this.body.rotation.z = -0.047 * transfer;
    this.headGroup.rotation.z = 0.032 * transfer;
    this.drape(-first * arc, 0.46 * swing, arc);
    for (const leg of this.legs) {
      const moving = (beat % 2 === 0) === (leg.side === first);
      const plantedTurns = Math.floor(beat / 2) + (beat % 2 && !moving ? 1 : 0);
      const footAngle = angle * (plantedTurns + (moving ? smooth(f) : 0)) / pairs;
      // Draw the free toe in when turning on a narrow tread. The planted
      // shoe and the stance at either end of the turn stay fixed.
      const width = 0.079 - (moving ? this._stairWeight * 0.03 * swing : 0);
      this.poseLeg(leg, 0, moving ? swing * 0.052 : 0, moving ? swing : 0, footAngle - facing, width);
    }
  }

  poseClimb(phase, weight) {
    this.shadow.visible = this.presenceRing.visible = false;
    for (const leg of this.legs) {
      // Each half cycle advances the torso by one rung. Hold the stance
      // foot at a fixed world height while the other passes it.
      const cycle = (phase / (2*Math.PI) + (leg.side>0 ? .5 : 0)) % 1;
      const swing = Math.max(0,2*cycle-1);
      const lift = .25 - .5*cycle + .5*smooth(swing);
      const release = Math.sin(swing*Math.PI);
      this.poseLeg(leg,(.173-.086*release)*weight,lift*weight,release);
      leg.arm.rotation.x = (-2.47+4.1*lift)*weight;
      leg.arm.rotation.z = leg.side*.14;
    }
    this.body.position.x = .023*Math.sin(phase)*weight;
    this.body.rotation.x = .085*weight;
    this.hatRig.rotation.x = (-.06-.10*weight);
    this.cape.rotation.x = -.06*weight;
  }

  resetStride() {
    this.drape(0, 0, 0);
    this.headGroup.rotation.z = 0;
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    this.gown.rotation.set(0, 0, 0);
    this.cape.rotation.set(0, 0, 0);
    this.hatRig.rotation.x = -0.06;
    for (const leg of this.legs) this.poseLeg(leg, 0, 0, 0);
    this.presenceRing.visible = true;
    this.shadow.visible = true;
  }

  stopImmediate({ keepFacing = false } = {}) {
    for (const tw of this._activeTweens) {
      try { tw.stop(); } catch (_) {}
    }
    this._activeTweens = [];
    this._pendingRequest = null;
    this.isMoving = false;
    this.nextTileId = null;
    this._isCrossingIllusion = false;
    this._greeting = false;
    this._celebrating = false;
    this._stairWeight = 0;
    this.group.scale.setScalar(IDA_SCALE);
    if (!keepFacing) {
      this.group.quaternion.identity();
      this.surfaceNormal.set(0, 1, 0);
      this._surfaceForward.set(0, 0, 1);
    }
    this.gown.scale.set(1, 1, 1);
    this.gown.position.y = 0.305;
    this.resetStride();
    if (this.headGroup) {
      this.headGroup.position.y = 0.65;
      this.headGroup.rotation.set(0, 0, 0);
    }
    this.hatRig.position.y = 0.10;
    this._fadeBrimShadow(0);
    this.hatRig.rotation.set(-0.06, 0, 0);
    this.shadow.scale.set(1, 1, 1);
    this.shadow.material.opacity = 0.26;
  }

  update(t, dt = 0.016) {
    if (!this.group.visible) return;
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
    this.cape.rotation.x = 0.032 + 0.027 * breathe;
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
        this.gown.position.y = 0.305 + s * 0.07;
        if (this.headGroup) this.headGroup.position.y = 0.65 + s * 0.11;
      })
      .onComplete(() => {
        this.gown.scale.set(1, 1, 1);
        this.gown.position.y = 0.305;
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

  setPosition(x, y, z, normal = null) {
    this.stopImmediate();
    this.group.position.set(x, y, z);
    if (normal) this.orientOnSurface(normal);
  }

  /**
   * Follow a list of { id, position } steps produced by the walk graph.
   * Handles:
   *  • Isometric optical-illusion seams (zero screen jump, foreground depth sorting)
   *  • Alternating foot contacts and stair tread clearance
   *  • Mid-walk redirection if the player taps a new destination while walking
   *  • Dynamic link validation before each step
   */
  walkPath(steps, onEnter, onDone, graph = null, getViewSigns = null) {
    if (!steps || steps.length < 2) {
      if (onDone) onDone();
      return false;
    }

    if (this.isMoving) {
      this._pendingRequest = { steps, onEnter, onDone, graph, getViewSigns };
      return true;
    }

    if (this._greeting) this.stopImmediate();
    this.isMoving = true;
    let i = 0;
    let lead = -1;
    let continuing = false, rounding = false;

    const finish = (completedAll) => {
      this.isMoving = false;
      this.nextTileId = null;
      this._isCrossingIllusion = false;
      this._activeTweens = [];
      this.gown.scale.set(1, 1, 1);
      this.gown.position.y = 0.305;
      this.resetStride();
      if (this.headGroup) {
        this.headGroup.position.y = 0.65;
        this.headGroup.rotation.set(0, 0, 0);
      }
      this.hatRig.rotation.x = -0.06;
      if (this.surfaceNormal.y > 0.99) {
        const forward = new THREE.Vector3(0,0,1).applyQuaternion(this.group.quaternion);
        this.group.rotation.set(0,Math.atan2(forward.x,forward.z),0);
      }
      this.shadow.scale.set(1, 1, 1);
      this.shadow.material.opacity = 0.26;
      this.shadow.visible = this.surfaceNormal.y > 0.99;
      if (graph?.nodes?.get(this.currentTileId)?.ladder) this.poseClimb(0,1);
      if (completedAll && onDone) onDone();
    };

    const advance = previous => {
      // If player tapped a new destination while walking, switch paths smoothly at this node
      if (this._pendingRequest) {
        const req = this._pendingRequest;
        this._pendingRequest = null;
        if (req.graph) {
          const freshPath = req.graph.findPath(this.currentTileId, req.steps[req.steps.length - 1].id);
          if (freshPath && freshPath.length >= 2) {
            // Preserve the planted foot and frame time when extending a straight walk.
            graph = req.graph;
            steps = freshPath.map(id => ({ id, position: graph.pos(id).clone() }));
            onEnter = req.onEnter;
            onDone = req.onDone;
            getViewSigns = req.getViewSigns || getViewSigns;
            i = 0;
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

      // Verify connection still holds in case a mechanism or scene view changed mid-walk
      if (graph && !graph.isLinked(curStep.id, nextStep.id)) {
        const goalId = steps[steps.length - 1].id;
        const reroute = graph.findPath(curStep.id, goalId);
        if (reroute && reroute.length >= 2) {
          steps = reroute.map(id => ({ id, position: graph.pos(id).clone() }));
          i = 0;
          advance(previous);
          return;
        }
        finish(false);
        return;
      }

      const from = (graph && graph.pos(curStep.id)) ? graph.pos(curStep.id).clone() : curStep.position.clone();
      const to = (graph && graph.pos(nextStep.id)) ? graph.pos(nextStep.id).clone() : nextStep.position.clone();
      const nA = (graph?.nodes?.get(curStep.id)?.normal || WORLD_UP).clone().normalize();
      const nB = (graph?.nodes?.get(nextStep.id)?.normal || WORLD_UP).clone().normalize();

      // Handle Portal Doorway transition (physically walk INTO doorway A -> emerge OUT OF doorway B)
      if (graph && graph.isPortal && graph.isPortal(curStep.id, nextStep.id)) {
        this.nextTileId = nextStep.id;
        this._isCrossingIllusion = false;
        if (continuing) this.resetStride();
        continuing = false;
        sound.playPortal();
        const metaA = graph.getPortalMeta ? graph.getPortalMeta(curStep.id) : null;
        const metaB = graph.getPortalMeta ? graph.getPortalMeta(nextStep.id) : null;
        const intoA = metaA && metaA.intoArch ? metaA.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
        const intoB = metaB && metaB.intoArch ? metaB.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
        const enterPt = from.clone().addScaledVector(intoA, 0.92);
        const emergeStart = to.clone().addScaledVector(intoB, 0.92);

        const beforeDoor = this.group.quaternion.clone();
        const entering = _basisQuat(nA, intoA.clone().normalize());
        const inObj = { t: 0 };
        const tIn = new TWEEN.Tween(inObj)
          .to({ t: 1 }, 240 + beforeDoor.angleTo(entering)*60)
          .onUpdate(() => {
            this.group.quaternion.copy(beforeDoor).slerp(entering,smooth(Math.min(1,inObj.t*1.8)));
            const travel = inObj.t ** 2;
            this.group.position.lerpVectors(from, enterPt, travel);
            this.group.scale.setScalar(THREE.MathUtils.lerp(IDA_SCALE, 0.04, travel));
          })
          .onComplete(() => {
            this.group.position.copy(emergeStart);
            this.orientOnSurface(nB, intoB.clone().negate());
            const outObj = { t: 0 };
            const tOut = new TWEEN.Tween(outObj)
              .to({ t: 1 }, 260)
              .easing(TWEEN.Easing.Cubic.Out)
              .onUpdate(() => {
                this.group.position.lerpVectors(emergeStart, to, outObj.t);
                this.group.position.addScaledVector(nB, Math.sin(outObj.t * Math.PI) * 0.04);
                this.group.scale.setScalar(THREE.MathUtils.lerp(0.04, IDA_SCALE, outObj.t));
              })
              .onComplete(() => {
                this.group.position.copy(to);
                this.group.scale.setScalar(IDA_SCALE);
                this.surfaceNormal.copy(nB);
                this._isCrossingIllusion = false;
                this.nextTileId = null;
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

      // Rungs carry an upright climber. Clear the lip vertically before
      // stepping onto the roof, and reverse the same path on descent.
      const climbFrom = graph?.nodes?.get(curStep.id)?.ladder;
      const climbTo = graph?.nodes?.get(nextStep.id)?.ladder;
      if (climbFrom || climbTo) {
        this.resetStride();
        continuing = false;
        this.nextTileId = nextStep.id;
        this._isCrossingIllusion = false;
        this.presenceRing.visible = this.shadow.visible = false;
        const up = to.y > from.y;
        const low = up ? from : to, high = up ? to : from;
        const roof = up ? !climbTo : !climbFrom;
        const base = up ? !climbFrom : !climbTo;
        const start = this.group.quaternion.clone();
        const aim = _basisQuat(WORLD_UP,new THREE.Vector3(-1,0,0));
        const end = nB.y > .99 ? aim : _basisQuat(nB,new THREE.Vector3(0,-1,0));
        const time = {t:0};
        const move = new TWEEN.Tween(time).to({t:1},roof ? 540 : 615)
          .onUpdate(()=>{
            const t = up ? time.t : 1-time.t;
            const u = roof ? Math.min(1,t/.47) : base ? Math.max(0,(t-.32)/.68) : t;
            const step = roof ? smooth(Math.max(0,(t-.47)/.53)) : base ? smooth(Math.min(1,t/.32)) : t;
            this.group.position.lerpVectors(low,high,step);
            this.group.position.y = low.y+(high.y-low.y)*u + (roof ? .085*Math.sin(step*Math.PI) : 0);
            this.group.quaternion.copy(start).slerp(aim,smooth(Math.min(1,time.t*3)))
              .slerp(end,smooth(Math.max(0,3*time.t-2)));
            const phase = u*Math.PI*(roof ? 2 : 4);
            this.poseClimb(phase,base ? Math.min(1,t*4) : roof ? Math.min(1,(1-t)*3) : 1);
          }).onComplete(()=>{
            this.group.position.copy(to);
            this.group.quaternion.copy(end);
            this.surfaceNormal.copy(nB);
            this._surfaceForward.set(0,0,1).applyQuaternion(end);
            this.resetStride();
            this.shadow.visible = !climbTo && nB.y>.99;
            this.nextTileId = null;
            this.currentTileId = steps[++i].id;
            onEnter?.(steps[i],steps[i-1].id);
            advance(move);
          });
        if (previous) previous.chain(move);
        else move.start();
        this._activeTweens = [move];
        return;
      }

      // 90-degree Curved Gravity Ramp transition (floor <-> wall or wall <-> roof/adjacent wall)
      if (Math.abs(nA.dot(nB)) < 0.2) {
        if (continuing) this.resetStride();
        continuing = false;
        this.nextTileId = nextStep.id;
        this._isCrossingIllusion = false;
        const d = to.clone().sub(from);
        const projB = d.dot(nB);
        const sign = Math.sign(projB) || 1;
        const isConcave = sign < 0;
        const corner = from.clone().addScaledVector(nB, projB);
        const fwdA = nB.clone().multiplyScalar(sign).normalize();
        const fwdB = nA.clone().multiplyScalar(-sign).normalize();
        const qStart = this.group.quaternion.clone();
        const qA = _basisQuat(nA, fwdA);
        const qB = _basisQuat(nB, fwdB);

        const cOff = isConcave ? 0.46 : 0.14;
        const arcR = isConcave ? 0.46 : 0.215;
        const arcCenter = isConcave
          ? corner.clone().addScaledVector(nA, cOff).addScaledVector(nB, cOff)
          : corner.clone().addScaledVector(nA, -cOff).addScaledVector(nB, -cOff);
        const pEnter = arcCenter.clone().addScaledVector(nA, isConcave ? -arcR : arcR);
        const pExit = arcCenter.clone().addScaledVector(nB, isConcave ? -arcR : arcR);
        const entry = from.distanceTo(pEnter), arc = arcR*Math.PI/2;
        const length = entry + arc + pExit.distanceTo(to);
        const normalAt = d => THREE.MathUtils.clamp((d-entry)/arc,0,1);
        const sample = p => {
          const d = p*length;
          if (d < entry) return from.clone().lerp(pEnter,d/entry);
          if (d > entry+arc) return pExit.clone().lerp(to,(d-entry-arc)/(length-entry-arc));
          const theta = normalAt(d)*Math.PI/2, r = isConcave ? -arcR : arcR;
          return arcCenter.clone().addScaledVector(nA,r*Math.cos(theta)).addScaledVector(nB,r*Math.sin(theta));
        };
        const prog = { t: 0 };
        let stepped = false;
        this.presenceRing.visible = false;
        this.shadow.visible = false;
        const pivotMs = qStart.angleTo(qA)*85;
        const moveTw = new TWEEN.Tween(prog)
          .to({ t: 1 }, pivotMs + 490)
          .onUpdate(() => {
            const elapsed = prog.t*(pivotMs+490);
            if (elapsed < pivotMs) {
              this.group.quaternion.copy(qStart).slerp(qA,smooth(elapsed/pivotMs));
              return;
            }
            const linear = (elapsed-pivotMs)/490;
            const p = linear - .22*Math.sin(2*Math.PI*linear)/(2*Math.PI);
            this.group.position.copy(sample(p));
            this.group.quaternion.copy(qA).slerp(qB,normalAt(p*length));
            this._poseSurfaceStride(p,length,sample);
            if (!stepped && p>=.5) { stepped = true; sound.playStep('wall'); }
          })

          .onComplete(() => {
            this.group.position.copy(to);
            this.group.quaternion.copy(qB);
            this.surfaceNormal.copy(nB);
            this._surfaceForward.copy(fwdB);
            this.resetStride();
            this.shadow.visible = nB.y > 0.99;
            this.nextTileId = null;
            i++;
            this.currentTileId = steps[i].id;
            if (onEnter) onEnter(steps[i], steps[i - 1].id);
            advance(moveTw);
          });
        if (previous) previous.chain(moveTw);
        else moveTw.start();
        this._activeTweens = [moveTw];
        return;
      }

      // Wall or ceiling straight walk (same surface normal, not upright Y-up)
      if (nA.y <= 0.99 && nB.y <= 0.99) {
        if (continuing) this.resetStride();
        continuing = false;
        this.nextTileId = nextStep.id;
        this._isCrossingIllusion = false;
        const delta = to.clone().sub(from);
        const dist = Math.max(0.01, delta.length());
        const fwd = delta.clone().addScaledVector(nA, -delta.dot(nA));
        if (fwd.lengthSq() < 1e-6) fwd.copy(this._surfaceForward);
        fwd.normalize();
        const qStart = this.group.quaternion.clone();
        const qTarget = _basisQuat(nA, fwd);
        const dur = Math.max(220, dist * FLAT_MS);
        const pivotMs = qStart.angleTo(qTarget)*85;
        const sample = p => from.clone().lerp(to,p);
        const prog = { t: 0 };
        let stepped = false;
        this.presenceRing.visible = false;
        this.shadow.visible = false;
        const moveTw = new TWEEN.Tween(prog)
          .to({ t: 1 }, dur+pivotMs)
          .onUpdate(() => {
            const elapsed = prog.t*(dur+pivotMs);
            const p = Math.max(0,(elapsed-pivotMs)/dur);
            this.group.position.copy(sample(p));
            this.group.quaternion.copy(qStart).slerp(qTarget, pivotMs ? smooth(Math.min(1,elapsed/pivotMs)) : 1);
            this._poseSurfaceStride(p,dist,sample);
            if (!stepped && p>=.5) { stepped = true; sound.playStep('wall'); }
          })
          .onComplete(() => {
            this.group.position.copy(to);
            this.group.quaternion.copy(qTarget);
            this.surfaceNormal.copy(nB);
            this._surfaceForward.copy(fwd);
            this.resetStride();
            this.shadow.visible = false;
            this.nextTileId = null;
            i++;
            this.currentTileId = steps[i].id;
            if (onEnter) onEnter(steps[i], steps[i - 1].id);
            advance(moveTw);
          });
        if (previous) previous.chain(moveTw);
        else moveTw.start();
        this._activeTweens = [moveTw];
        return;
      }

      this.surfaceNormal.copy(nB);

      const stairAt = id => graph?.nodes?.get(id)?.stairDir;
      const fromStair = stairAt(curStep.id), toStair = stairAt(nextStep.id);
      const onStairs = !!(fromStair || toStair);
      // Graph nodes sit on riser edges. Stand at the centre of the lower tread.
      const centerTread = (point, dir, id) => {
        if (!dir) return;
        const count = graph.nodes.get(id).treads || 4;
        const offset = (Math.floor(count / 2) + 0.5) / count - 0.5;
        point[dir[0]] += dir[1] === '+' ? offset : -offset;
        point.y += 0.5 - Math.floor(count / 2) / count;
      };
      centerTread(from, fromStair, curStep.id);
      centerTread(to, toStair, nextStep.id);
      const rawDx = to.x - from.x;
      const rawDy = to.y - from.y;
      const rawDz = to.z - from.z;

      // Detect isometric optical-illusion seam: offset along view ray (sx, 1, sz)
      // Projects to (0, 0) in orthographic screen space for the active 90° view.
      const signs = (typeof getViewSigns === 'function' ? getViewSigns() : null) || { sx: 1, sz: 1 };
      const k = rawDy;
      const visDx = rawDx - k * signs.sx;
      const visDz = rawDz - k * signs.sz;
      const isIllusion = !onStairs && Math.abs(k) >= 0.9 && Math.abs(Math.abs(visDx) + Math.abs(visDz) - 1) < 0.18;

      const visDy = isIllusion ? rawDy - k : rawDy;
      this.nextTileId = nextStep.id;
      this._isCrossingIllusion = isIllusion;

      // Walk in the foreground depth plane across an illusion seam so Ida is
      // never occluded by the foreground cliff face in the Z-buffer.
      const startPos = from.clone();
      const endPos = to.clone();
      if (isIllusion) {
        if (k > 0) {
          startPos.x += k * signs.sx;
          startPos.y += k;
          startPos.z += k * signs.sz;
        } else {
          endPos.x -= k * signs.sx;
          endPos.y -= k;
          endPos.z -= k * signs.sz;
        }
      }
      this.group.position.copy(startPos);

      const dx = endPos.x - startPos.x, dz = endPos.z - startPos.z;
      const distance = Math.hypot(dx, dz);
      const yaw = this.group.rotation.y;
      const turn = distance > 1e-4 ? Math.atan2(dx, dz) - yaw : 0;
      const angle = shortestTurn(turn);
      const slope = fromStair || toStair;
      if (slope) {
        const downhill = slope[1] === '+' ? 1 : -1;
        this._uphillYaw = slope[0] === 'x' ? -downhill * Math.PI / 2 : downhill > 0 ? Math.PI : 0;
      }
      this._stairWeight = fromStair ? 1 : 0;
      if (continuing && (onStairs || Math.abs(angle) > 1.65) && Math.abs(angle) > .01) {
        continuing = false;
        this.resetStride();
      }
      const next = steps[i + 2];
      // Compare headings in the currently visible plane, including illusion joins.
      let nextDx = 0, nextDz = 0;
      if (next && !graph?.isPortal?.(nextStep.id, next.id)) {
        const point = (graph?.pos(next.id) || next.position).clone();
        const nextStair = stairAt(next.id);
        centerTread(point, nextStair, next.id);
        nextDx = point.x - to.x;
        nextDz = point.z - to.z;
        const dy = point.y - to.y;
        const sx = nextDx - dy * signs.sx, sz = nextDz - dy * signs.sz;
        if (!toStair && !nextStair && Math.abs(dy) >= 0.9 &&
            Math.abs(Math.abs(sx) + Math.abs(sz) - 1) < 0.18) {
          nextDx = sx;
          nextDz = sz;
        }
      }
      const corner = !onStairs && next && !stairAt(next.id) && Math.hypot(nextDx,nextDz) > .1 &&
        Math.abs(dx*nextDx + dz*nextDz) < .001;
      const strideThrough = corner || dx * nextDx + dz * nextDz > 0 && Math.abs(dx * nextDz - dz * nextDx) < 0.001;
      const contacts = planFootfalls(from, to, graph?.nodes?.get(curStep.id),
        graph?.nodes?.get(nextStep.id), distance, visDy, continuing, strideThrough);
      const beats = contacts.length - 2;
      // Orthographic length in units of one visible horizontal tile.
      const depth = dx * signs.sx + dz * signs.sz + visDy;
      const projected = Math.sqrt(Math.max(0, 1.5 * (distance ** 2 + visDy ** 2) - .5 * depth ** 2));
      // Keep adjacent risers at the same cadence from either camera side.
      const walkMs = Math.max(onStairs ? Math.hypot(distance,visDy)*375 : 1, projected*FLAT_MS);
      const turnMs = Math.abs(angle) > (onStairs ? 1.65 : 2.48) ? 52 + Math.abs(angle)*68 : 0;
      const duration = turnMs + walkMs;
      const initialLook = this.headGroup.rotation.y;
      const lookAhead = nextDx || nextDz
        ? THREE.MathUtils.clamp(shortestTurn(Math.atan2(nextDx, nextDz) - yaw - angle), -0.46, 0.46)
        : 0;
      const incomingCurve = continuing && rounding;
      const bend = corner ? shortestTurn(Math.atan2(nextDx,nextDz) - yaw - angle) : 0;
      const boundaries = contacts.slice(1).map((c,j) => (contacts[j].p + c.p) / 2);
      let lastContact = 0;
      this.gown.scale.setScalar(1);
      this.presenceRing.visible = false;
      this.shadow.visible = !onStairs;
      const prog = { t: 0 };
      const moveTw = new TWEEN.Tween(prog)
        .to({ t: 1 }, duration)
        .onUpdate(() => {
          const elapsed = prog.t * duration;
          if (elapsed < turnMs) {
            this.pivot(yaw, angle, elapsed / turnMs, initialLook);
            return;
          }
          const u = (elapsed - turnMs) / walkMs;
          // Ease only the start and stop of a run. Preserve unit velocity
          // through interior seams and carry the same contact phase across.
          const ease = t => t * (1 - .58*(1-4*t)**2);
          const p = !continuing && u < .25 ? ease(u)
            : !strideThrough && u > .75 ? 1-ease(1-u) : u;
          // Derive the leg phase from the hips passing each pair of contacts.
          // Short gather steps no longer consume the time of a full stride.
          let beat = 0;
          while (beat < beats - 1 && p >= boundaries[beat + 1]) beat++;
          const f = (p - boundaries[beat]) / (boundaries[beat + 1] - boundaries[beat]);
          const phase = beat + f;
          const side = beat % 2 ? -lead : lead;
          const prev = contacts[beat], support = contacts[beat + 1], target = contacts[beat + 2];
          const amplitude = Math.min(1, (target.p - prev.p) * distance / (onStairs ? 0.5 : 0.8));
          const swing = Math.sin(Math.PI * f) * amplitude;
          // Transfer the body between the actual tread heights. A straight
          // slope through the two graph nodes sinks into the top landing
          // and stretches the legs at the bottom. The two halves of the
          // planted stance share their boundary with the adjacent stance.
          const ground = onStairs
            ? (support.y + THREE.MathUtils.lerp(prev.y, target.y, f)) * 0.5
            : visDy * p;
          // One S-curve straddles the junction. Two independently eased
          // rotations both have zero angular velocity at the middle.
          const entry=incomingCurve ? 2*smooth(.5+.5*Math.min(1,u/.32))-1
            : smooth(Math.min(1,elapsed / Math.min(155,walkMs/2)));
          const bendPhase=THREE.MathUtils.clamp((u-.68)/.32,0,1);
          this.group.rotation.y=yaw+angle*(turnMs ? 1 : entry)+bend*smooth(.5*bendPhase);
          this.headGroup.rotation.y = (turnMs ? 0 : initialLook * (1 - smooth(Math.min(1, phase))))
            + lookAhead * smooth(Math.max(0, phase - beats + 1));
          this.group.position.lerpVectors(startPos, endPos, p);
          this.group.position.y = startPos.y + ground;
          this.body.position.set(side * swing * 0.018, swing * (onStairs ? 0.052 : 0.019), 0);
          this.body.rotation.set(0.045 * swing, side * 0.09 * swing, -side * swing * 0.045);
          this.headGroup.rotation.z = side * swing * 0.025;
          const lag = swing * (1 - 0.42 * Math.cos(Math.PI * f));
          if (onStairs) {
            const flatDistance = fromStair ? (1 - p) * distance : p * distance;
            this._stairWeight = fromStair && toStair ? 1 : THREE.MathUtils.smoothstep(flatDistance, 0, 0.37);
          }
          this.drape(side * lag, swing * (onStairs ? 1.45 : 1), lag);
          this.cape.rotation.set(0.18 * lag, -side * 0.16 * lag, side * 0.05 * swing);
          this.gown.rotation.set(-0.055 * swing, -side * 0.08 * lag, side * 0.04 * swing);
          this.hatRig.rotation.x = -0.06 - 0.07 * swing;
          for (const leg of this.legs) {
            const planted = leg.side === side;
            let z = support.p, lift = support.y;
            if (!planted) {
              const rise = target.y - prev.y;
              let travel = smooth(f);
              lift = prev.y + rise * travel + swing * 0.112;
              if (onStairs && Math.abs(rise) > 0.01) {
                // Sweep across the lip before lowering the heel. On ascent
                // reverse that path so the toe rises before the riser.
                const up = rise > 0;
                const high = up ? target : prev, low = up ? prev : target;
                const down = up ? 1 - f : f;
                travel += (up ? -1 : 1) * 0.5 * travel * (1 - travel);
                // A start or stop on the stairs has only one riser. The
                // trailing foot must still clear it before coming to rest.
                const second = THREE.MathUtils.smoothstep(down, 0.77, 1);
                const first = low.p === support.p
                  ? second : THREE.MathUtils.smoothstep(down, 0.31, 0.56);
                lift = high.y + swing * 0.039
                  - (high.y - support.y) * first - (support.y - low.y) * second;
              }
              z = THREE.MathUtils.lerp(prev.p, target.p, travel);
            }
            this.poseLeg(leg, (z - p) * distance / IDA_SCALE, (lift - ground) / IDA_SCALE, planted ? 0 : swing);
            if (!planted && onStairs && prev.y !== target.y) {
              leg.foot.rotation.x = swing * (prev.y < target.y ? -0.55 : 0.36);
            }
          }
          const contact = Math.floor(phase);
          if (contact > lastContact && contact < beats) {
            lastContact = contact;
            sound.playStep(onStairs ? 'stair' : 'stone');
          }
        })
        .onComplete(() => {
          this.group.position.copy(to);
          const endYaw = this.group.rotation.y;
          this._surfaceForward.set(Math.sin(endYaw), 0, Math.cos(endYaw));
          this.surfaceNormal.copy(nB);
          if ((beats - (strideThrough && toStair ? 1 : 0)) % 2) lead = -lead;
          if (strideThrough && !toStair) sound.playStep();
          rounding = !!corner;
          continuing = !!strideThrough;
          if (!continuing) this.resetStride();
          this._isCrossingIllusion = false;
          this.nextTileId = null;
          i++;
          this.currentTileId = steps[i].id;
          if (onEnter) onEnter(steps[i], steps[i - 1].id);
          advance(moveTw);
        });

      // Tween chaining preserves the remainder of a frame at tile boundaries.
      if (previous) previous.chain(moveTw);
      else moveTw.start();
      this._activeTweens = [moveTw];
    };

    advance();
    return true;
  }

  celebrate(artifact) {
    this.stopImmediate({ keepFacing: true });
    this._celebrating = true;
    sound.playWin();
    const t1 = new TWEEN.Tween(this.hatRig.position)
      .to({ y: 0.30 }, 700)
      .onUpdate(({ y }) => this._fadeBrimShadow(THREE.MathUtils.smoothstep(y, .10, .22)))
      .easing(TWEEN.Easing.Back.Out)
      .start();
    // The crown clears the lifted hat before the body floats off the dais.
    if (artifact) {
      artifact.userData.rise = 0;
      this._activeTweens.push(new TWEEN.Tween(artifact.userData)
        .to({ rise: 1.08 }, 1150)
        .easing(TWEEN.Easing.Quadratic.InOut)
        .start());
    }
    const t2 = new TWEEN.Tween(this.group.position)
      .to({ y: this.group.position.y + 0.65 }, 1500)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
    const t3 = new TWEEN.Tween(this.group.rotation)
      .to({ y: this.group.rotation.y + Math.PI * 2.5 }, 1800)
      .easing(TWEEN.Easing.Quadratic.InOut)
      .start();
    this._activeTweens.push(t1, t2, t3);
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
      new THREE.MeshBasicMaterial({ color: 0xffdf80, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false })
    );
    crownRing.position.y = blockH / 2 + 0.008;
    crownRing.renderOrder = 1;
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

  mount(ferry) {
    ferry.group.add(this.group);
    this.group.position.set(0, 0, 0);
    const last = ferry.group.position.clone();
    const drift = new THREE.Vector3(), velocity = new THREE.Vector3();
    const goal = new THREE.Vector3();
    let previousTime;
    ferry.b.animators.push(time => {
      const dt = previousTime === undefined ? 0 : Math.min(0.05, time - previousTime);
      previousTime = time;
      if (dt <= 0) {
        last.copy(ferry.group.position);
        return;
      }
      // Damped lateral lag in the two articulated middle blocks only. Neither
      // the plinth nor the rider's contact plane changes height on braking.
      goal.subVectors(last, ferry.group.position).multiplyScalar(0.011 / dt);
      goal.y = 0;
      goal.clampLength(0, 0.05);
      last.copy(ferry.group.position);
      for (let left = dt; left > 0; left -= 0.008) {
        const h = Math.min(left, 0.008);
        velocity.addScaledVector(goal, 310 * h).addScaledVector(drift, -310 * h);
        velocity.multiplyScalar(Math.exp(-21 * h));
        drift.addScaledVector(velocity, h).clampLength(0, 0.055);
      }
      for (const i of [1, 2]) {
        this.blocks[i].position.x = drift.x * (i === 1 ? 0.62 : 1);
        this.blocks[i].position.z = drift.z * (i === 1 ? 0.62 : 1);
      }
      this.eyes[0].children[0].position.x = -drift.x;
      this.eyes[1].children[0].position.z = -drift.z;
    });
  }

  settleBounce() {
    this.blink();
    this._settle?.stop();
    const state = { t: 0 };
    this._settle = new TWEEN.Tween(state).to({ t: 1 }, 370)
      .onUpdate(() => {
        const recoil = Math.sin(state.t * Math.PI * 2) * (1 - state.t) ** 2;
        this.blocks[1].rotation.y = 0.066 * recoil;
        this.blocks[2].rotation.y = -0.045 * recoil;
      })
      .onComplete(() => {
        this.blocks[1].rotation.y = this.blocks[2].rotation.y = 0;
        this._settle = null;
      }).start();
  }

  moveTo(x, y, z, duration = 620, onComplete) {
    sound.playTotemMove();
    this._move?.stop();
    this._move = new TWEEN.Tween(this.group.position)
      .to({ x, y, z }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onComplete(() => {
        this.settleBounce();
        onComplete?.();
      })
      .start();
  }

  destroy() {
    this._settle?.stop();
    this._move?.stop();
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

    this.torso = new THREE.Group();
    this.torso.name = 'CrowTorso';
    this.group.add(this.torso);
    this.wings = [];
    this.feet = [-1, 1].map(side => {
      const foot = new THREE.Group();
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.014, 0.17, 6), cloak.material);
      shank.position.y = 0.095;
      const toes = new THREE.Mesh(facet(new THREE.SphereGeometry(1, 8, 5)), beakPal.material);
      toes.scale.set(0.034, 0.022, 0.067);
      toes.position.set(0, 0.022, 0.024);
      foot.position.x = side * 0.063;
      foot.add(shank, toes);
      this.group.add(foot);
      return foot;
    });

    const body = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.1, 0.19, 0.39, 12)), cloak.material);
    body.position.y = 0.305;
    this.torso.add(body);
    this.bodyMesh = body;

    // Folded flanking wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(facet(new THREE.ConeGeometry(0.095, 0.36, 5)), cloak.material);
      wing.position.set(side * 0.14, 0.3, -0.02);
      wing.rotation.z = side * 0.22;
      wing.rotation.x = Math.PI - 0.15;
      this.torso.add(wing);
      this.wings.push(wing);
    }

    const shoulders = new THREE.Mesh(
      facet(new THREE.SphereGeometry(0.125, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)),
      cloak.material
    );
    shoulders.position.y = 0.52;
    this.torso.add(shoulders);

    const head = new THREE.Mesh(facet(new THREE.SphereGeometry(0.088, 12, 10)), cloak.material);
    head.position.y = 0.61;
    this.torso.add(head);

    const beak = new THREE.Mesh(
      facet(new THREE.ConeGeometry(0.048, 0.19, 6)),
      beakPal.material
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.005, 0.12);
    head.add(beak);
    this.head = head;
    for (const side of [-1,1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.019,8,6), beakPal.material);
      eye.position.set(side*.066,.016,.05);
      head.add(eye);
    }

    const tail = new THREE.Mesh(facet(new THREE.ConeGeometry(0.1, 0.24, 6)), cloak.material);
    tail.rotation.x = -Math.PI / 2.5;
    tail.position.set(0, 0.34, -0.19);
    this.torso.add(tail);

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

  // Lead a reversal with the beak and unfold the wings while both
  // claws are still planted. The lever remains usable for this pose.
  prepareTurn(target, amount = 0) {
    if (!amount && !this.anticipating) return;
    this.anticipating = amount > 0;
    let side = 0;
    if (target) {
      const d = this.group.position;
      side = Math.sign(shortestTurn(Math.atan2(target.x-d.x,target.z-d.z)-this.group.rotation.y));
    }
    this.head.rotation.y = side * amount * 1.19;
    this.torso.rotation.x = .12 * amount;
    this.torso.position.y = -.028 * amount;
    this.wings.forEach((wing,i) => {
      const sign = i ? 1 : -1;
      wing.position.x = sign * (.14 + .073*amount);
      wing.position.y = .30 + .12*amount;
      wing.rotation.z = sign * (.22 + .95*amount);
    });
  }

  squawk() {
    sound.playCrowSquawk();
    new TWEEN.Tween(this.head.rotation).to({ x: -0.28 }, 130).yoyo(true).repeat(1).start();
  }

  stepPatrol() {
    if (this.isMoving || this.route.length < 2) return;
    let next = this.forward ? this.index + 1 : this.index - 1;
    if (next >= this.route.length) { this.forward = false; next = this.index - 1; }
    else if (next < 0) { this.forward = true; next = this.index + 1; }

    const b = this.route[next];
    this.marchTo(b, () => {
      this.index = next;
      this.onStep?.(next, b);
      if (Math.random() < 0.25) this.squawk();
    });
  }

  marchTo(b, arrive) {
    if (this.isMoving) return;
    this.prepareTurn(null);
    const a = this.group.position.clone();
    const dx = b.x - a.x, dz = b.z - a.z;
    const distance = Math.hypot(dx, dz);
    const yaw = this.group.rotation.y;
    const turn = shortestTurn(Math.atan2(dx, dz) - yaw);
    const pivot = Math.abs(turn) * 75;
    const beats = Math.max(3, Math.round(distance * 3) + 1);
    const ms = pivot + beats * 138;
    const plant = n => THREE.MathUtils.clamp(n / (beats - 1), 0, 1);
    const floor = p => THREE.MathUtils.lerp(a.y, b.y, smooth(Math.max(0, 1 - (1 - p) * distance / 0.44)));
    const state = { elapsed: 0 };
    this.isMoving = true;
    this._tween = new TWEEN.Tween(state)
      .to({ elapsed: ms }, ms)
      .onUpdate(() => {
        const u = pivot ? Math.min(1, state.elapsed / pivot) : 1;
        this.group.rotation.y = yaw + turn * smooth(u);
        this.head.rotation.y = Math.sign(turn) * 0.52 * Math.sin(Math.PI * u);
        if (u < 1) {
          // Alternate planted claws while the head leads a reversal.
          const beats = Math.abs(turn) > 2 ? 4 : 2;
          const beat = Math.floor(u*beats), f = u*beats-beat;
          const lift = Math.sin(Math.PI*f);
          this.torso.position.set((beat%2 ? -1 : 1)*.023*lift, .018*lift, 0);
          this.feet.forEach((foot,j) => {
            const moving = beat%2 === j;
            const steps = Math.floor((beat+1-j)/2) + (moving ? smooth(f) : 0);
            const offset = turn*(steps*2/beats-smooth(u));
            const x = (j ? 1 : -1)*.063;
            foot.position.set(x*Math.cos(offset),moving ? .065*lift : 0,-x*Math.sin(offset));
            foot.rotation.y = offset;
          });
          return;
        }
        const phase = Math.max(0, (state.elapsed - pivot) / 138);
        const step = Math.min(beats - 1, Math.floor(phase));
        const f = phase - step, lift = Math.sin(Math.PI * f);
        const side = step % 2 ? 1 : -1;
        const p = (plant(step) + THREE.MathUtils.lerp(plant(step - 1), plant(step + 1), f)) / 2;
        this.group.position.lerpVectors(a, b, p);
        this.group.position.y = floor(p);
        this.torso.position.set(side * 0.023 * lift, 0.029 * lift, 0);
        this.torso.rotation.z = -side * lift * 0.07;
        this.head.position.z = 0.054 * lift;
        this.head.position.y = 0.61 - 0.022 * lift;
        this.feet.forEach((foot, j) => {
          foot.position.x = j ? .063 : -.063;
          foot.rotation.y = 0;
          const support = j === step % 2;
          const contact = support ? plant(step) : THREE.MathUtils.lerp(plant(step - 1), plant(step + 1), smooth(f));
          foot.position.z = (contact - p) * distance;
          foot.position.y = floor(contact) - floor(p) + (support ? 0 : lift * 0.074);
          this.wings[j].rotation.z = (j ? 1 : -1) * (0.22 + (support ? 0.1 : 0.26) * lift);
        });
      })
      .onComplete(() => {
        this.group.position.copy(b);
        this.isMoving = false;
        this._tween = null;
        arrive?.();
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
