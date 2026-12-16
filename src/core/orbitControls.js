// Architectural scene-orbit controls tailored per chapter style.
// Exposes the userData.compassRing contract consumed by CameraRig, Picker, and GameApp.

import { facet, makePalette } from './materials.js';

const goldPalCache = new Map();
function makeBrassPalette(hex = 0xe8b44a) {
  if (!goldPalCache.has(hex)) {
    goldPalCache.set(hex, makePalette(hex, { plain: true, aoStrength: 0.06 }));
  }
  return goldPalCache.get(hex);
}

function solid(geometry, palette) {
  return new THREE.Mesh(facet(geometry), palette.material);
}

function arcStrip(rInner, rOuter, spanRad, y = 0.016, segments = 24) {
  return new THREE.RingGeometry(rInner, rOuter, segments, 1, -spanRad / 2, spanRad)
    .rotateX(-Math.PI / 2)
    .translate(0, y, 0);
}

function buildGrip(style, brassPal, accentPal, capMat) {
  const grip = new THREE.Group();
  let cap;

  if (style === 'clockwork_rack') {
    const saddle = solid(new THREE.BoxGeometry(0.56, 0.14, 0.34), accentPal);
    saddle.position.y = 0.08;
    const crown = solid(new THREE.CylinderGeometry(0.22, 0.25, 0.10, 8), brassPal);
    crown.position.y = 0.19;
    cap = new THREE.Mesh(new THREE.CircleGeometry(0.18, 8).rotateX(-Math.PI / 2), capMat);
    cap.position.y = 0.245;
    grip.add(saddle, crown, cap);
    for (const side of [-1, 1]) {
      const pawl = solid(new THREE.ConeGeometry(0.08, 0.16, 4), brassPal);
      pawl.rotation.z = -side * Math.PI / 2;
      pawl.position.set(side * 0.34, 0.10, 0);
      grip.add(pawl);
    }
  } else if (style === 'astrolabe_arcs') {
    const ring = solid(new THREE.CylinderGeometry(0.28, 0.32, 0.09, 16), brassPal);
    ring.position.y = 0.06;
    const jewel = solid(new THREE.OctahedronGeometry(0.15, 0), accentPal);
    jewel.scale.set(1.1, 0.65, 1.1);
    jewel.position.y = 0.14;
    cap = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 16).rotateX(-Math.PI / 2), capMat);
    cap.position.y = 0.112;
    grip.add(ring, jewel, cap);
    for (const side of [-1, 1]) {
      const fin = solid(new THREE.BoxGeometry(0.14, 0.05, 0.06), brassPal);
      fin.position.set(side * 0.32, 0.07, 0);
      grip.add(fin);
    }
  } else if (style === 'sanctum_plinth') {
    const plinth = solid(new THREE.CylinderGeometry(0.29, 0.35, 0.12, 8), accentPal);
    plinth.position.y = 0.07;
    const bezel = solid(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 8), brassPal);
    bezel.position.y = 0.16;
    cap = new THREE.Mesh(new THREE.CircleGeometry(0.19, 8).rotateX(-Math.PI / 2), capMat);
    cap.position.y = 0.205;
    grip.add(plinth, bezel, cap);
    for (const side of [-1, 1]) {
      const wing = solid(new THREE.BoxGeometry(0.15, 0.07, 0.14), brassPal);
      wing.position.set(side * 0.31, 0.09, 0);
      grip.add(wing);
    }
  } else if (style === 'front_arc') {
    const bar = solid(new THREE.BoxGeometry(0.64, 0.11, 0.26), brassPal);
    bar.position.y = 0.07;
    const crest = solid(new THREE.CylinderGeometry(0.16, 0.20, 0.09, 12), accentPal);
    crest.position.y = 0.16;
    cap = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12).rotateX(-Math.PI / 2), capMat);
    cap.position.y = 0.21;
    grip.add(bar, crest, cap);
  } else {
    // plinth_arcs (default: sandstone & brass sundial shuttle)
    const base = solid(new THREE.BoxGeometry(0.54, 0.11, 0.30), accentPal);
    base.position.y = 0.065;
    const shuttle = solid(new THREE.CylinderGeometry(0.21, 0.25, 0.10, 12), brassPal);
    shuttle.position.y = 0.16;
    cap = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12).rotateX(-Math.PI / 2), capMat);
    cap.position.y = 0.215;
    grip.add(base, shuttle, cap);
    for (const side of [-1, 1]) {
      const tip = solid(new THREE.ConeGeometry(0.075, 0.15, 4), brassPal);
      tip.rotation.z = -side * Math.PI / 2;
      tip.position.set(side * 0.34, 0.09, 0);
      grip.add(tip);
    }
  }

  return { grip, cap };
}

/**
 * Create a styled architectural orbit control that stays compact around the monument
 * and smoothly hides rear-hemisphere segments so nothing clips or distracts.
 */
export function orbitControl({
  style = 'plinth_arcs',
  radius = 5.8,
  color = 0xe8b44a,
  accent = 0xc9663f,
  stoneColor = null
} = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  g.userData.isOrbitControl = true;

  const col = new THREE.Color(color);
  const acc = new THREE.Color(accent);
  const stoneHex = stoneColor || acc.clone().lerp(new THREE.Color(0x2d3540), 0.35).getHex();

  const brassPal = makeBrassPalette(color);
  const accentPal = makePalette(stoneHex, { plain: true, aoStrength: 0.06 });

  const trackMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.80, side: THREE.DoubleSide, depthWrite: false
  });
  const arcMat = new THREE.MeshBasicMaterial({
    color: acc, transparent: true, opacity: 0.56, side: THREE.DoubleSide, depthWrite: false
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: acc, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false
  });

  const arcSpan = style === 'front_arc'
    ? (58 * Math.PI) / 180
    : style === 'astrolabe_arcs'
      ? (54 * Math.PI) / 180
      : (48 * Math.PI) / 180;

  const detents = [];
  const count = 4;

  for (let i = 0; i < count; i++) {
    const az = i * Math.PI / 2 + Math.PI / 4;
    const dx = Math.cos(az), dz = Math.sin(az);
    const group = new THREE.Group();
    group.position.set(dx * radius, 0.03, dz * radius);
    // Orient local +Z outward radially and local +X tangentially along the arc
    group.rotation.y = Math.atan2(dx, dz);

    const railGroup = new THREE.Group();
    railGroup.position.set(-dx * radius, 0, -dz * radius);
    // Keep segment arc centered on this quadrant angle
    const segHolder = new THREE.Group();
    segHolder.rotation.y = -az;

    const rMain = radius;
    const segTrackMat = trackMat.clone();
    const segInnerMat = innerMat.clone();
    const segHaloMat = haloMat.clone();
    const segArcMat = arcMat.clone();

    const mainArc = new THREE.Mesh(arcStrip(rMain - 0.055, rMain + 0.055, arcSpan, 0.014), segTrackMat);
    mainArc.renderOrder = 1;
    segHolder.add(mainArc);

    const subArc = new THREE.Mesh(
      arcStrip(rMain - 0.18, rMain - 0.145, arcSpan * 0.82, 0.010),
      segInnerMat
    );
    subArc.renderOrder = 1;
    segHolder.add(subArc);

    if (style === 'clockwork_rack') {
      const teeth = 9;
      for (let k = 0; k < teeth; k++) {
        const ta = -arcSpan * 0.42 + (k / (teeth - 1)) * arcSpan * 0.84;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.09), segTrackMat);
        tooth.position.set(Math.cos(ta) * (rMain + 0.09), 0.015, Math.sin(ta) * (rMain + 0.09));
        tooth.rotation.y = -ta;
        tooth.renderOrder = 1;
        segHolder.add(tooth);
      }
    } else if (style === 'astrolabe_arcs') {
      const outer = new THREE.Mesh(arcStrip(rMain + 0.13, rMain + 0.16, arcSpan * 0.72, 0.012), segArcMat);
      outer.renderOrder = 1;
      segHolder.add(outer);
    } else if (style === 'sanctum_plinth') {
      const cornice = new THREE.Mesh(arcStrip(rMain - 0.12, rMain + 0.12, arcSpan * 0.9, 0.006, 8), segHaloMat);
      cornice.renderOrder = 0;
      segHolder.add(cornice);
    }

    // Subtle directional chevrons at arc tips
    const arrowGeo = new THREE.CircleGeometry(0.085, 3).rotateX(-Math.PI / 2);
    for (const sign of [-1, 1]) {
      const tipA = sign * (arcSpan * 0.52);
      const tip = new THREE.Mesh(arrowGeo, segArcMat);
      tip.position.set(Math.cos(tipA) * rMain, 0.016, Math.sin(tipA) * rMain);
      tip.rotation.y = -tipA + (sign > 0 ? -Math.PI / 2 : Math.PI / 2);
      tip.renderOrder = 1;
      segHolder.add(tip);
    }

    // Add arc segment to root group directly so its center stays at orbitControl origin
    g.add(segHolder);

    const capMat = new THREE.MeshBasicMaterial({ color: 0xfff3d3 });
    const { grip, cap } = buildGrip(style, brassPal, accentPal, capMat);

    // Subtle base socket under the grip
    const socket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.31, 0.04, 12),
      new THREE.MeshBasicMaterial({ color: stoneHex })
    );
    socket.position.y = 0.015;
    group.add(socket, grip);
    g.add(group);

    detents.push({
      group,
      grip,
      cap,
      capMat,
      dirX: dx,
      dirZ: dz,
      segHolder,
      segMats: [
        { mat: segTrackMat, baseOp: 0.80 },
        { mat: segInnerMat, baseOp: 0.48 },
        { mat: segHaloMat, baseOp: 0.22 },
        { mat: segArcMat, baseOp: 0.58 }
      ],
      visibleWeight: 1
    });
  }

  const state = {
    style,
    trackMat,
    innerMat,
    haloMat,
    arcMat,
    detents,
    baseRadius: radius,
    frontOnly: style === 'front_arc',
    lockTime: 1,
    ready: false,
    updateView({ camDir, active, ready, orbiting, held, hovered, nearestView, breathe, alpha, dt, accentColor }) {
      const lenXZ = camDir ? Math.hypot(camDir.x, camDir.z) || 1 : 1;
      const cx = camDir ? camDir.x / lenXZ : Math.SQRT1_2;
      const cz = camDir ? camDir.z / lenXZ : Math.SQRT1_2;

      const age = state.lockTime ?? 1;
      const recoil = age < 0.32 && !orbiting ? Math.exp(-14 * age) * Math.cos(36 * age) : 0;
      state.lockTime = orbiting ? 1 : Math.min(1, age + dt);

      const targetTrackOp = ready ? 0.98 : active ? 0.92 : 0.72;
      const targetArcOp = ready ? 0.92 : active ? 0.84 : (0.42 + breathe * 0.22);
      const targetInnerOp = active ? 0.68 : 0.44;
      const targetHaloOp = ready ? 0.52 : active ? 0.34 : (0.16 + breathe * 0.08);

      for (let i = 0; i < detents.length; i++) {
        const det = detents[i];
        const dot = det.dirX * cx + det.dirZ * cz;
        // front_arc only shows the single grip nearest the camera; other styles show front + side hemisphere
        const minDot = state.frontOnly ? 0.52 : -0.18;
        const fade = THREE.MathUtils.clamp((dot - minDot) / 0.35, 0, 1);
        det.visibleWeight = fade;
        const isShown = fade > 0.05;
        det.group.visible = isShown;
        det.segHolder.visible = isShown;

        const pressed = det === held;
        const focus = pressed || det === hovered;
        const scale = focus ? 1.18 : i === nearestView ? 1.07 : 1;
        det.group.scale.setScalar(THREE.MathUtils.lerp(det.group.scale.x, scale, alpha));
        det.press = THREE.MathUtils.lerp(det.press || 0, pressed ? 0.07 : 0, alpha);
        det.grip.position.y = -Math.max(-0.035, Math.min(0.085, det.press + recoil * 0.085));
        det.capMat.color.setHex(pressed ? 0xffbb53 : focus ? 0xffffff : i === nearestView ? 0xffe49e : 0xfff3d3);

        const [mTrack, mInner, mHalo, mArc] = det.segMats;
        const ops = [targetTrackOp, targetInnerOp, targetHaloOp, targetArcOp];
        det.segMats.forEach((entry, idx) => {
          const goalOp = ops[idx] * fade;
          entry.mat.opacity += (goalOp - entry.mat.opacity) * alpha;
          if (idx === 0 || idx === 3) {
            if (ready && accentColor) entry.mat.color.copy(accentColor);
            else entry.mat.color.copy(idx === 0 ? col : acc);
          }
        });
        void mTrack; void mInner; void mHalo; void mArc;
      }
    }
  };

  g.userData.compassRing = state;
  return g;
}
