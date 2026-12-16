// Monument-embedded architectural scene-orbit controls tailored per chapter style.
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

/** Build a vertical corner strip inlaid with glowing circular edge dots (Ch 4 / Ch 10). */
function buildEdgeStrip({ nx, nz, h = 2.4, dots = 4, sanctum = false, brassPal, stonePal, baseCol, glowCol }) {
  const group = new THREE.Group();
  const grip = new THREE.Group();
  group.add(grip);

  // Align local +Z radially outward along diagonal corner (nx, nz)
  group.rotation.y = Math.atan2(nx, nz);

  const plateMat = new THREE.MeshBasicMaterial({ color: stonePal.core.getHex() });
  const spineMat = new THREE.MeshBasicMaterial({
    color: baseCol, transparent: true, opacity: 0.72, depthWrite: false
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });
  const dotMat = new THREE.MeshBasicMaterial({
    color: baseCol, transparent: true, opacity: 0.88
  });

  // Recessed chamfered corner pilaster flush on the tower corner
  const pilaster = new THREE.Mesh(facet(new THREE.BoxGeometry(0.20, h, 0.13)), stonePal.material);
  pilaster.position.set(0, 0, -0.02);
  grip.add(pilaster);

  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.038, h * 0.88, 0.058), spineMat);
  spine.position.set(0, 0, 0.044);
  grip.add(spine);

  // Top & bottom architectural moldings
  for (const s of [-1, 1]) {
    const capTrim = solid(new THREE.BoxGeometry(0.26, 0.075, 0.17), brassPal);
    capTrim.position.set(0, s * (h * 0.5 - 0.02), -0.005);
    grip.add(capTrim);
  }

  const hitPoints = [];
  const dotsList = [];
  const stepSpan = Math.min(h * 0.66, (dots - 1) * 0.36);

  for (let i = 0; i < dots; i++) {
    const t = dots > 1 ? (i / (dots - 1) - 0.5) : 0;
    const py = t * stepSpan;

    const bezel = new THREE.Mesh(
      sanctum ? new THREE.BoxGeometry(0.155, 0.155, 0.04) : new THREE.CylinderGeometry(0.082, 0.082, 0.038, 14).rotateX(Math.PI / 2),
      plateMat
    );
    if (sanctum) bezel.rotation.z = Math.PI / 4;
    bezel.position.set(0, py, 0.050);
    grip.add(bezel);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.058, 0.115, 16),
      haloMat
    );
    halo.position.set(0, py, 0.073);
    grip.add(halo);

    const pip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.030, 12).rotateX(Math.PI / 2),
      dotMat
    );
    pip.position.set(0, py, 0.071);
    grip.add(pip);
    dotsList.push(pip);
  }

  // Pickable hit anchors placed just outside the corner surface so facing rays never clip walls
  for (const hy of [-stepSpan * 0.48, 0, stepSpan * 0.48]) {
    const hp = new THREE.Object3D();
    hp.position.set(0, hy, 0.22);
    grip.add(hp);
    hitPoints.push(hp);
  }

  const cap = hitPoints[1];
  const segHolder = new THREE.Group(); // compatibility placeholder

  return {
    group,
    grip,
    cap,
    hitPoints,
    capMat: dotMat,
    spineMat,
    haloMat,
    segHolder,
    segMats: [
      { mat: spineMat, baseOp: 0.72 },
      { mat: dotMat, baseOp: 0.88 },
      { mat: haloMat, baseOp: 0.28 }
    ]
  };
}

/** Build a solid stepped gear lug for Chapter 5's clockwork turntable. */
function buildTurntableGrip(brassPal, accentPal, capMat) {
  const grip = new THREE.Group();
  const base = solid(new THREE.BoxGeometry(0.56, 0.16, 0.38), accentPal);
  base.position.y = 0.08;
  const collar = solid(new THREE.CylinderGeometry(0.22, 0.26, 0.11, 8), brassPal);
  collar.position.y = 0.21;
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.17, 8).rotateX(-Math.PI / 2), capMat);
  cap.position.y = 0.27;
  grip.add(base, collar, cap);
  for (const side of [-1, 1]) {
    const lug = solid(new THREE.BoxGeometry(0.14, 0.08, 0.12), brassPal);
    lug.position.set(side * 0.30, 0.10, 0);
    grip.add(lug);
  }
  return { grip, cap };
}

/** Build a celestial star clasp for Chapter 9's equatorial astrolabe. */
function buildAstrolabeGrip(brassPal, accentPal, capMat) {
  const grip = new THREE.Group();
  const frame = solid(new THREE.CylinderGeometry(0.26, 0.30, 0.10, 8), brassPal);
  frame.position.y = 0.05;
  const bezel = solid(new THREE.OctahedronGeometry(0.15, 0), accentPal);
  bezel.scale.set(1.15, 0.55, 1.15);
  bezel.position.y = 0.12;
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16).rotateX(-Math.PI / 2), capMat);
  cap.position.y = 0.105;
  grip.add(frame, bezel, cap);
  for (const side of [-1, 1]) {
    const arm = solid(new THREE.BoxGeometry(0.18, 0.045, 0.06), brassPal);
    arm.position.set(side * 0.26, 0.06, 0);
    grip.add(arm);
  }
  return { grip, cap };
}

/**
 * Create a monument-integrated scene orbit control.
 * - edge_dots / sanctum_edge_seals: vertical chamfered corner pilasters with 4 inlaid dots that glow on hover/press/orbit.
 * - gear_turntable: stepped stone & machined gear turntable collar hugging central clockwork piers.
 * - equatorial_astrolabe: elevated 3D double-ring celestial astrolabe locked onto observatory waist.
 */
export function orbitControl({
  style = 'edge_dots',
  radius = 4.6,
  color = 0xe8b44a,
  accent = 0xc9663f,
  stoneColor = null,
  corners = null
} = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  g.userData.isOrbitControl = true;

  const col = new THREE.Color(color);
  const acc = new THREE.Color(accent);
  const glowCol = col.clone().lerp(new THREE.Color(0xffffff), 0.72);
  const stoneHex = stoneColor || acc.clone().lerp(new THREE.Color(0x2d3540), 0.35).getHex();

  const brassPal = makeBrassPalette(color);
  const accentPal = makePalette(stoneHex, { plain: true, aoStrength: 0.06 });

  const isEdgeMode = (style === 'edge_dots' || style === 'sanctum_edge_seals') && Array.isArray(corners) && corners.length === 4;

  const trackMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.80, side: THREE.DoubleSide, depthWrite: false
  });
  const arcMat = new THREE.MeshBasicMaterial({
    color: acc, transparent: true, opacity: 0.56, side: THREE.DoubleSide, depthWrite: false
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: acc, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false
  });

  const detents = [];
  const sharedMats = [];

  if (isEdgeMode) {
    for (const c of corners) {
      const strip = buildEdgeStrip({
        nx: c.nx,
        nz: c.nz,
        h: c.h || 2.4,
        dots: c.dots || 4,
        sanctum: style === 'sanctum_edge_seals',
        brassPal,
        stonePal: accentPal,
        baseCol: col,
        glowCol
      });
      strip.group.position.set(c.x, c.y, c.z);
      g.add(strip.group);
      detents.push({
        ...strip,
        dirX: c.nx * Math.SQRT1_2,
        dirZ: c.nz * Math.SQRT1_2,
        visibleWeight: 1
      });
    }
  } else {
    const isTurntable = style === 'gear_turntable';
    const isAstrolabe = style === 'equatorial_astrolabe';
    const ringMat = new THREE.MeshBasicMaterial({ color: stoneHex, transparent: true, opacity: 0.88, side: THREE.DoubleSide });

    if (isTurntable) {
      // Grounded stepped clockwork collar with radial buttress ribs tying directly to center piers
      const collar = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(1.1, radius - 0.55), radius + 0.16, 48).rotateX(-Math.PI / 2),
        ringMat
      );
      collar.position.y = 0.01;
      g.add(collar);
      sharedMats.push({ mat: ringMat, base: 0.88 });

      const brassRim = new THREE.Mesh(arcStrip(radius - 0.16, radius + 0.08, Math.PI * 2, 0.032, 48), trackMat);
      g.add(brassRim);

      const teethCount = 24;
      for (let t = 0; t < teethCount; t++) {
        const a = (t / teethCount) * Math.PI * 2;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), trackMat);
        tooth.position.set(Math.cos(a) * (radius + 0.14), 0.05, Math.sin(a) * (radius + 0.14));
        tooth.rotation.y = -a;
        g.add(tooth);
      }

      for (let i = 0; i < 4; i++) {
        const az = i * Math.PI / 2 + Math.PI / 4;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.92, 0.11, 0.24), ringMat);
        spoke.position.set(Math.cos(az) * radius * 0.46, 0.04, Math.sin(az) * radius * 0.46);
        spoke.rotation.y = -az;
        g.add(spoke);
      }
    } else if (isAstrolabe) {
      // Elevated equatorial double brass ring with inward meridian struts
      const mainRing = new THREE.Mesh(arcStrip(radius - 0.11, radius + 0.11, Math.PI * 2, 0.02, 56), trackMat);
      const subRing = new THREE.Mesh(arcStrip(radius - 0.34, radius - 0.26, Math.PI * 2, 0.015, 56), innerMat);
      const haloRing = new THREE.Mesh(arcStrip(radius - 0.24, radius + 0.24, Math.PI * 2, 0.008, 56), haloMat);
      g.add(mainRing, subRing, haloRing);

      for (let i = 0; i < 4; i++) {
        const az = i * Math.PI / 2 + Math.PI / 4;
        const strut = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.72, 0.06, 0.12), arcMat);
        strut.position.set(Math.cos(az) * radius * 0.56, 0.015, Math.sin(az) * radius * 0.56);
        strut.rotation.y = -az;
        g.add(strut);
      }
      for (let t = 0; t < 16; t++) {
        const a = (t / 16) * Math.PI * 2;
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.045), trackMat);
        tick.position.set(Math.cos(a) * (radius - 0.18), 0.022, Math.sin(a) * (radius - 0.18));
        tick.rotation.y = -a;
        g.add(tick);
      }
    }

    const arcSpan = (44 * Math.PI) / 180;
    for (let i = 0; i < 4; i++) {
      const az = i * Math.PI / 2 + Math.PI / 4;
      const dx = Math.cos(az), dz = Math.sin(az);
      const group = new THREE.Group();
      group.position.set(dx * radius, 0.04, dz * radius);
      group.rotation.y = Math.atan2(dx, dz);

      const segHolder = new THREE.Group();
      segHolder.rotation.y = -az;
      const segGlowMat = haloMat.clone();
      const arcGlow = new THREE.Mesh(arcStrip(radius - 0.22, radius + 0.22, arcSpan, 0.036), segGlowMat);
      arcGlow.renderOrder = 2;
      segHolder.add(arcGlow);
      g.add(segHolder);

      const capMat = new THREE.MeshBasicMaterial({ color: 0xfff3d3 });
      const { grip, cap } = isAstrolabe
        ? buildAstrolabeGrip(brassPal, accentPal, capMat)
        : buildTurntableGrip(brassPal, accentPal, capMat);

      group.add(grip);
      g.add(group);
      detents.push({
        group,
        grip,
        cap,
        hitPoints: [cap],
        capMat,
        haloMat: segGlowMat,
        dirX: dx,
        dirZ: dz,
        segHolder,
        segMats: [{ mat: segGlowMat, baseOp: 0.45 }],
        visibleWeight: 1
      });
    }
  }

  const state = {
    style,
    isEmbedded: true,
    trackMat,
    innerMat,
    haloMat,
    arcMat,
    detents,
    baseRadius: radius,
    frontOnly: false,
    lockTime: 1,
    ready: false,
    updateView({ camDir, active, ready, orbiting, held, hovered, pressingOrbit, nearestView, breathe, alpha, dt, accentColor }) {
      const lenXZ = camDir ? Math.hypot(camDir.x, camDir.z) || 1 : 1;
      const cx = camDir ? camDir.x / lenXZ : Math.SQRT1_2;
      const cz = camDir ? camDir.z / lenXZ : Math.SQRT1_2;

      const age = state.lockTime ?? 1;
      const recoil = age < 0.32 && !orbiting ? Math.exp(-14 * age) * Math.cos(36 * age) : 0;
      state.lockTime = orbiting ? 1 : Math.min(1, age + dt);

      const lit = !!(active || pressingOrbit || orbiting || ready);
      const targetTrackOp = ready ? 0.98 : lit ? 0.94 : 0.72;
      const targetArcOp = ready ? 0.94 : lit ? 0.88 : (0.48 + breathe * 0.16);
      const targetInnerOp = lit ? 0.74 : 0.44;
      const targetHaloOp = ready ? 0.78 : lit ? 0.64 : (0.14 + breathe * 0.10);

      trackMat.opacity += (targetTrackOp - trackMat.opacity) * alpha;
      arcMat.opacity += (targetArcOp - arcMat.opacity) * alpha;
      innerMat.opacity += (targetInnerOp - innerMat.opacity) * alpha;
      haloMat.opacity += (targetHaloOp - haloMat.opacity) * alpha;

      for (let i = 0; i < detents.length; i++) {
        const det = detents[i];
        const dot = det.dirX * cx + det.dirZ * cz;
        const minDot = -0.18;
        const fade = THREE.MathUtils.clamp((dot - minDot) / 0.35, 0, 1);
        det.visibleWeight = fade;
        const isShown = fade > 0.05;
        det.group.visible = isShown;
        det.segHolder.visible = isShown;

        const pressed = det === held || (pressingOrbit && fade > 0.35);
        const focus = pressed || det === hovered || (orbiting && fade > 0.35);

        if (isEdgeMode) {
          // Corner pilasters stay anchored flush to their tower corner; brighten dots + spine cleanly
          const scale = pressed ? 1.07 : focus ? 1.04 : 1.0;
          det.grip.scale.setScalar(THREE.MathUtils.lerp(det.grip.scale.x, scale, alpha));
          det.grip.position.y = -Math.max(-0.03, Math.min(0.08, (det === held ? 0.015 : 0) + recoil * 0.045));
          const targetDot = ready || pressed ? glowCol : focus ? new THREE.Color(0xfff4d0) : (i === nearestView ? col.clone().lerp(glowCol, 0.35) : col);
          det.capMat.color.lerp(targetDot, alpha);
          det.capMat.opacity = (focus || ready ? 0.98 : (0.72 + breathe * 0.14)) * fade;
          if (det.spineMat) {
            det.spineMat.color.lerp(focus || ready ? glowCol : col, alpha);
            det.spineMat.opacity = (focus || ready ? 0.92 : 0.56) * fade;
          }
          if (det.haloMat) {
            det.haloMat.opacity = (ready ? 0.75 : focus ? 0.58 : (0.14 + breathe * 0.08)) * fade;
          }
        } else {
          const scale = pressed ? 1.18 : focus ? 1.12 : i === nearestView ? 1.06 : 1;
          det.group.scale.setScalar(THREE.MathUtils.lerp(det.group.scale.x, scale, alpha));
          det.press = THREE.MathUtils.lerp(det.press || 0, det === held ? 0.065 : 0, alpha);
          det.grip.position.y = -Math.max(-0.03, Math.min(0.08, det.press + recoil * 0.08));
          const capHex = pressed ? 0xffdf80 : focus ? 0xffffff : i === nearestView ? 0xffe49e : 0xfff3d3;
          det.capMat.color.setHex(capHex);
          if (det.haloMat) {
            const goalOp = (ready ? 0.75 : focus ? 0.55 : 0.16) * fade;
            det.haloMat.opacity += (goalOp - det.haloMat.opacity) * alpha;
            if (ready && accentColor) det.haloMat.color.copy(accentColor);
            else det.haloMat.color.copy(glowCol);
          }
        }
      }
    }
  };

  g.userData.compassRing = state;
  return g;
}
