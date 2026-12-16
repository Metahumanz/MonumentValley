// Monument-embedded architectural scene-orbit controls tailored per chapter style.
// Exposes the userData.compassRing contract consumed by CameraRig, Picker, and GameApp.

import { facet, makePalette } from './materials.js';

const STYLE_ALIAS = {
  edge_dots: 'plinth_band',
  gear_turntable: 'capstan_crank',
  equatorial_astrolabe: 'meridian_arch',
  sanctum_edge_seals: 'sanctum_spindle'
};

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

/**
 * Style 1 (Ch 4 · The Spire / Water Plinth):
 * Grounded stepped octagonal masonry plinth with a horizontal dark-bronze recessed groove
 * and 5 horizontally aligned ivory/gold dots on each of the 4 diagonal faces.
 * Horizontal dot rows unmistakably communicate horizontal rotation rather than vertical lifting.
 */
function buildPlinthBandFace({ brassPal, stonePal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  const plateMat = new THREE.MeshBasicMaterial({ color: stonePal.core.getHex() });
  const grooveMat = new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.78 });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false
  });
  const dotMat = new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.92 });

  // Horizontal bronze channel inlaid flush on the diagonal plinth face (local +Z points outward)
  const w = 2.04;
  const channel = new THREE.Mesh(facet(new THREE.BoxGeometry(w, 0.25, 0.12)), stonePal.material);
  grip.add(channel);

  const inlayPlate = new THREE.Mesh(facet(new THREE.BoxGeometry(w - 0.10, 0.18, 0.04)), plateMat);
  inlayPlate.position.z = 0.055;
  grip.add(inlayPlate);

  // Brass upper/lower moldings framing the horizontal channel
  for (const sy of [-1, 1]) {
    const rail = solid(new THREE.BoxGeometry(w + 0.10, 0.055, 0.16), brassPal);
    rail.position.set(0, sy * 0.145, 0.01);
    grip.add(rail);
  }

  // Left & right directional brass end-cheeks
  for (const sx of [-1, 1]) {
    const cheek = solid(new THREE.BoxGeometry(0.11, 0.34, 0.19), brassPal);
    cheek.position.set(sx * (w * 0.5 + 0.04), 0, 0.015);
    grip.add(cheek);
  }

  // Central horizontal luminous track line
  const groove = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.028, 0.022), grooveMat);
  groove.position.z = 0.078;
  grip.add(groove);

  // 5 horizontal inlaid circular dots across X ([-0.64 .. +0.64])
  for (let i = 0; i < 5; i++) {
    const px = ((i / 4) - 0.5) * 1.28;
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.080, 0.080, 0.030, 14).rotateX(Math.PI / 2),
      plateMat
    );
    bezel.position.set(px, 0, 0.072);

    const halo = new THREE.Mesh(new THREE.RingGeometry(0.056, 0.112, 16), haloMat);
    halo.position.set(px, 0, 0.095);

    const pip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.026, 12).rotateX(Math.PI / 2),
      dotMat
    );
    pip.position.set(px, 0, 0.090);

    grip.add(bezel, halo, pip);
  }

  const hitPoints = [];
  for (const hx of [-0.56, 0, 0.56]) {
    const hp = new THREE.Object3D();
    hp.position.set(hx, 0, 0.24);
    grip.add(hp);
    hitPoints.push(hp);
  }

  return {
    grip,
    cap: hitPoints[1],
    hitPoints,
    capMat: dotMat,
    spineMat: grooveMat,
    haloMat
  };
}

/**
 * Style 2 (Ch 5 · Clockwork Mechanism):
 * Exposed 3D protruding 4-spoke ship-capstan handwheel mounted on a stepped stone gearbox lug.
 * Spins continuously with scene orbit angle.
 */
function buildCapstanGrip({ brassPal, accentPal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  // Heavy masonry gearbox corbel anchored to the drum perimeter
  const corbel = solid(new THREE.BoxGeometry(0.54, 0.36, 0.42), accentPal);
  corbel.position.set(0, 0.02, -0.08);
  const collar = solid(new THREE.CylinderGeometry(0.15, 0.19, 0.22, 8).rotateX(Math.PI / 2), brassPal);
  collar.position.set(0, 0.12, 0.14);
  grip.add(corbel, collar);

  // Tilted 3D spoked handwheel facing outward & upward for crisp isometric silhouette
  const wheelPitch = new THREE.Group();
  wheelPitch.position.set(0, 0.22, 0.30);
  wheelPitch.rotation.x = -Math.PI * 0.20;
  grip.add(wheelPitch);

  const wheel = new THREE.Group();
  wheelPitch.add(wheel);

  const knobMat = new THREE.MeshBasicMaterial({ color: 0xfff3d3 });
  const rimMat = new THREE.MeshBasicMaterial({ color: baseCol });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false
  });

  // Faceted octagonal brass rim built from 8 solid chord bars
  const rimR = 0.32;
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(facet(new THREE.BoxGeometry(0.28, 0.065, 0.075)), brassPal.material);
    bar.position.set(Math.cos(a) * rimR, Math.sin(a) * rimR, 0);
    bar.rotation.z = a + Math.PI / 2;
    wheel.add(bar);
  }

  // 4 radial spokes & protruding ivory capstan peg handles
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const spoke = new THREE.Mesh(facet(new THREE.BoxGeometry(0.065, rimR * 2.55, 0.065)), brassPal.material);
    spoke.rotation.z = a;
    wheel.add(spoke);

    const peg = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.052, 0.044, 0.14, 8)), knobMat);
    peg.position.set(Math.cos(a) * (rimR + 0.13), Math.sin(a) * (rimR + 0.13), 0);
    peg.rotation.z = a - Math.PI / 2;
    wheel.add(peg);
  }

  // Central hub cap + glowing bezel ring
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.115, 0.135, 0.10, 8).rotateX(Math.PI / 2),
    rimMat
  );
  hub.position.z = 0.03;
  const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), knobMat);
  centerGem.position.z = 0.095;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.31, 16), haloMat);
  halo.position.z = 0.06;
  wheel.add(hub, centerGem, halo);

  const hitPoints = [];
  const cap = new THREE.Object3D();
  cap.position.set(0, 0.22, 0.36);
  grip.add(cap);
  hitPoints.push(cap);
  for (const hx of [-0.34, 0.34]) {
    const sidePt = new THREE.Object3D();
    sidePt.position.set(hx, 0.22, 0.32);
    grip.add(sidePt);
    hitPoints.push(sidePt);
  }

  return {
    grip,
    wheel,
    cap,
    hitPoints,
    capMat: knobMat,
    spineMat: rimMat,
    haloMat
  };
}

/**
 * Style 3 (Ch 9 · Star Observatory Meridian Cradle):
 * Grounded dark-violet water pier rising into a graceful curved 3D brass meridian arch
 * crowned by a counter-rotating faceted celestial star crystal & crescent guide fins.
 */
function buildMeridianArch({ brassPal, accentPal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  // Grounded pier rising out of the observatory basin
  const pier = solid(new THREE.BoxGeometry(0.46, 1.35, 0.46), accentPal);
  pier.position.set(0, -0.55, 0.04);
  const footCollar = solid(new THREE.BoxGeometry(0.56, 0.14, 0.56), brassPal);
  footCollar.position.set(0, 0.08, 0.04);
  grip.add(pier, footCollar);

  // Rising 3D curved brass meridian cradle arm: climbs from (z=+0.04, y=0.14) up to crest (z=-0.12, y=1.35)
  const archSteps = 7;
  for (let i = 0; i < archSteps; i++) {
    const t = i / (archSteps - 1);
    const segAngle = t * Math.PI * 0.42;
    const py = 0.16 + Math.sin(segAngle) * 1.24;
    const pz = 0.06 - (1 - Math.cos(segAngle)) * 0.52 + Math.sin(t * Math.PI) * 0.16;
    const seg = solid(new THREE.BoxGeometry(0.16, 0.28, 0.12), i % 2 === 0 ? brassPal : accentPal);
    seg.position.set(0, py, pz);
    seg.rotation.x = -0.35 + t * 0.55;
    grip.add(seg);

    // Graduated brass degree ticks along arch exterior
    if (i > 0 && i < archSteps - 1) {
      const tick = solid(new THREE.BoxGeometry(0.24, 0.035, 0.05), brassPal);
      tick.position.set(0, py, pz + 0.075);
      grip.add(tick);
    }
  }

  // Crest assembly at (0, 1.38, -0.06): gimballed celestial star crystal + horizontal crescent fins
  const crest = new THREE.Group();
  crest.position.set(0, 1.38, -0.04);
  grip.add(crest);

  const ringMat = new THREE.MeshBasicMaterial({ color: baseCol });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });

  const bezel = solid(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 12).rotateX(Math.PI / 2), brassPal);
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.21, 16), ringMat);
  innerRing.position.z = 0.042;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.135, 0), gemMat);
  star.position.z = 0.05;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.23, 0.34, 16), haloMat);
  halo.position.z = 0.045;
  crest.add(bezel, innerRing, star, halo);

  // Horizontal curved wing-fins signaling lateral celestial rotation
  for (const sx of [-1, 1]) {
    const fin = solid(new THREE.BoxGeometry(0.22, 0.055, 0.065), brassPal);
    fin.position.set(sx * 0.29, 0, 0.01);
    fin.rotation.y = sx * 0.24;
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), gemMat);
    tip.position.set(sx * 0.40, 0, 0.03);
    crest.add(fin, tip);
  }

  const hitPoints = [];
  const cap = new THREE.Object3D();
  cap.position.set(0, 1.38, 0.14);
  grip.add(cap);
  hitPoints.push(cap);
  for (const hx of [-0.34, 0.34]) {
    const sidePt = new THREE.Object3D();
    sidePt.position.set(hx, 1.38, 0.14);
    grip.add(sidePt);
    hitPoints.push(sidePt);
  }

  return {
    grip,
    crest,
    wheel: star,
    cap,
    hitPoints,
    capMat: gemMat,
    spineMat: ringMat,
    haloMat
  };
}

/**
 * Style 4 (Ch 10 · Grand Sanctum Gate-Pylons with Horizontal Rotating Spindles):
 * Four freestanding stepped sanctuary pylons pierced horizontally by a brass turnstile
 * bar with twin ivory-gold horizontal turn-knobs and a central diamond solar seal.
 */
function buildSanctumSpindle({ brassPal, accentPal, capPal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  // Tall stepped sanctuary pylon extending cleanly down into the void sea
  const shaft = solid(new THREE.BoxGeometry(0.50, 2.20, 0.50), accentPal);
  shaft.position.y = -0.68;
  const collar = solid(new THREE.BoxGeometry(0.58, 0.12, 0.58), brassPal);
  collar.position.y = 0.04;
  const capital = solid(new THREE.BoxGeometry(0.56, 0.22, 0.56), capPal);
  capital.position.y = 0.52;
  const finial = solid(new THREE.OctahedronGeometry(0.14, 0), brassPal);
  finial.position.y = 0.74;
  grip.add(shaft, collar, capital, finial);

  // Horizontal brass turnstile spindle piercing tangentially through pylon at y = 0.30
  const spindlePivot = new THREE.Group();
  spindlePivot.position.set(0, 0.28, 0.18);
  grip.add(spindlePivot);

  const knobMat = new THREE.MeshBasicMaterial({ color: 0xfff4cf });
  const sealMat = new THREE.MeshBasicMaterial({ color: baseCol });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });

  const bar = solid(new THREE.CylinderGeometry(0.055, 0.055, 1.34, 8).rotateZ(Math.PI / 2), brassPal);
  spindlePivot.add(bar);

  // Central diamond solar medallion on front face
  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.09), sealMat);
  seal.rotation.z = Math.PI / 4;
  seal.position.z = 0.08;
  const sealCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), knobMat);
  sealCore.position.z = 0.14;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.26, 16), haloMat);
  halo.position.z = 0.13;
  spindlePivot.add(seal, sealCore, halo);

  // Twin protruding horizontal end-knobs
  for (const sx of [-1, 1]) {
    const sleeve = solid(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 8).rotateZ(Math.PI / 2), brassPal);
    sleeve.position.x = sx * 0.50;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.13, 10).rotateZ(Math.PI / 2), knobMat);
    knob.position.x = sx * 0.67;
    spindlePivot.add(sleeve, knob);
  }

  const hitPoints = [];
  const cap = new THREE.Object3D();
  cap.position.set(0, 0.28, 0.36);
  grip.add(cap);
  hitPoints.push(cap);
  for (const hx of [-0.62, 0.62]) {
    const sidePt = new THREE.Object3D();
    sidePt.position.set(hx, 0.28, 0.30);
    grip.add(sidePt);
    hitPoints.push(sidePt);
  }

  return {
    grip,
    wheel: spindlePivot,
    cap,
    hitPoints,
    capMat: knobMat,
    spineMat: sealMat,
    haloMat
  };
}

/**
 * Create a non-homogeneous architectural scene orbit control tailored per chapter:
 * - plinth_band (Ch 4): horizontal recessed groove + 5 horizontal dots on stepped masonry plinth
 * - capstan_crank (Ch 5): 3D toothed drum + protruding 4-spoke brass capstan handwheels
 * - meridian_arch (Ch 9): 4 rising curved brass meridian arches topped with star-knobs
 * - sanctum_spindle (Ch 10): 4 freestanding gate-pylons pierced by horizontal brass turnstiles
 */
export function orbitControl({
  style = 'plinth_band',
  radius = 5.4,
  color = 0xe8b44a,
  accent = 0xc9663f,
  stoneColor = null
} = {}) {
  const resolvedStyle = STYLE_ALIAS[style] || style;
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  g.userData.isOrbitControl = true;

  const col = new THREE.Color(color);
  const acc = new THREE.Color(accent);
  const glowCol = col.clone().lerp(new THREE.Color(0xffffff), 0.72);
  const stoneHex = stoneColor || acc.clone().lerp(new THREE.Color(0x2d3540), 0.35).getHex();

  const brassPal = makeBrassPalette(color);
  const accentPal = makePalette(stoneHex, { plain: true, aoStrength: 0.06 });
  const warmStonePal = makePalette(acc.clone().lerp(new THREE.Color(0xf4e8d8), 0.38).getHex(), { plain: true, aoStrength: 0.06 });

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

  // Base architecture per style (no flat homogeneous floor rings)
  if (resolvedStyle === 'plinth_band') {
    const octR = radius / Math.cos(Math.PI / 8);
    const apron = solid(new THREE.CylinderGeometry(octR + 0.28, octR + 0.56, 1.30, 8), accentPal);
    apron.rotation.y = Math.PI / 8;
    apron.position.y = -0.58;

    const upperPlinth = solid(new THREE.CylinderGeometry(octR + 0.02, octR + 0.14, 0.36, 8), warmStonePal);
    upperPlinth.rotation.y = Math.PI / 8;
    upperPlinth.position.y = 0.24;

    const cornice = solid(new THREE.CylinderGeometry(octR + 0.08, octR + 0.08, 0.06, 8), brassPal);
    cornice.rotation.y = Math.PI / 8;
    cornice.position.y = 0.44;
    g.add(apron, upperPlinth, cornice);
  } else if (resolvedStyle === 'capstan_crank') {
    const drumOuterR = radius;
    const drum = solid(new THREE.CylinderGeometry(drumOuterR, drumOuterR + 0.18, 1.04, 16), accentPal);
    drum.position.y = -0.32;
    const rimCap = solid(new THREE.CylinderGeometry(drumOuterR - 0.10, drumOuterR - 0.04, 0.14, 16), brassPal);
    rimCap.position.y = 0.24;
    g.add(drum, rimCap);

    // 24 thick 3D machined brass teeth around the cylindrical waist
    const teethCount = 24;
    for (let t = 0; t < teethCount; t++) {
      const a = (t / teethCount) * Math.PI * 2;
      const tooth = solid(new THREE.BoxGeometry(0.20, 0.18, 0.24), brassPal);
      tooth.position.set(Math.cos(a) * (drumOuterR + 0.08), 0.12, Math.sin(a) * (drumOuterR + 0.08));
      tooth.rotation.y = -a;
      g.add(tooth);
    }
  } else if (resolvedStyle === 'meridian_arch') {
    // Subtle submerged structural cross-tie arms below water connecting the 4 diagonal observatory cradles
    for (let i = 0; i < 2; i++) {
      const tie = solid(new THREE.BoxGeometry(radius * 1.92, 0.12, 0.20), accentPal);
      tie.position.y = -0.96;
      tie.rotation.y = i * Math.PI / 2 + Math.PI / 4;
      g.add(tie);
    }
  }
  // sanctum_spindle uses 4 freestanding monumental gate-pylons with no floor ring

  const detents = [];
  for (let i = 0; i < 4; i++) {
    const az = i * Math.PI / 2 + Math.PI / 4;
    const dx = Math.cos(az);
    const dz = Math.sin(az);
    const group = new THREE.Group();

    let built;
    if (resolvedStyle === 'plinth_band') {
      group.position.set(dx * (radius + 0.02), 0.22, dz * (radius + 0.02));
      built = buildPlinthBandFace({ brassPal, stonePal: accentPal, baseCol: col, glowCol });
    } else if (resolvedStyle === 'capstan_crank') {
      group.position.set(dx * (radius + 0.18), 0.04, dz * (radius + 0.18));
      built = buildCapstanGrip({ brassPal, accentPal, baseCol: col, glowCol });
    } else if (resolvedStyle === 'meridian_arch') {
      group.position.set(dx * radius, -0.05, dz * radius);
      built = buildMeridianArch({ brassPal, accentPal, baseCol: col, glowCol });
    } else {
      group.position.set(dx * radius, 0.15, dz * radius);
      built = buildSanctumSpindle({ brassPal, accentPal, capPal: warmStonePal, baseCol: col, glowCol });
    }

    group.rotation.y = Math.atan2(dx, dz);
    group.add(built.grip);
    g.add(group);

    const segHolder = new THREE.Group();
    g.add(segHolder);

    detents.push({
      group,
      grip: built.grip,
      wheel: built.wheel || null,
      crest: built.crest || null,
      cap: built.cap,
      hitPoints: built.hitPoints,
      capMat: built.capMat,
      spineMat: built.spineMat,
      haloMat: built.haloMat,
      dirX: dx,
      dirZ: dz,
      segHolder,
      visibleWeight: 1
    });
  }

  const idleCream = new THREE.Color(0xfff3d3);
  const brightCream = new THREE.Color(0xffffff);

  const state = {
    style: resolvedStyle,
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
    updateView({ camDir, active, ready, orbiting, held, hovered, pressingOrbit, nearestView, breathe, alpha, dt, accentColor, orbitAngle }) {
      const lenXZ = camDir ? Math.hypot(camDir.x, camDir.z) || 1 : 1;
      const cx = camDir ? camDir.x / lenXZ : Math.SQRT1_2;
      const cz = camDir ? camDir.z / lenXZ : Math.SQRT1_2;

      const age = state.lockTime ?? 1;
      const recoil = age < 0.32 && !orbiting ? Math.exp(-14 * age) * Math.cos(36 * age) : 0;
      state.lockTime = orbiting ? 1 : Math.min(1, age + dt);

      const lit = !!(active || pressingOrbit || orbiting || ready);
      trackMat.opacity += ((ready ? 0.98 : lit ? 0.94 : 0.72) - trackMat.opacity) * alpha;
      arcMat.opacity += ((ready ? 0.94 : lit ? 0.88 : (0.48 + breathe * 0.16)) - arcMat.opacity) * alpha;
      innerMat.opacity += ((lit ? 0.74 : 0.44) - innerMat.opacity) * alpha;
      haloMat.opacity += ((ready ? 0.78 : lit ? 0.64 : (0.14 + breathe * 0.10)) - haloMat.opacity) * alpha;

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

        if (resolvedStyle === 'plinth_band') {
          const scale = pressed ? 1.05 : focus ? 1.03 : 1.0;
          det.grip.scale.setScalar(THREE.MathUtils.lerp(det.grip.scale.x, scale, alpha));
          det.grip.position.y = -Math.max(-0.02, Math.min(0.06, (det === held ? 0.015 : 0) + recoil * 0.035));
          const targetDot = ready || pressed ? glowCol : focus ? brightCream : (i === nearestView ? col.clone().lerp(glowCol, 0.4) : col);
          det.capMat.color.lerp(targetDot, alpha);
          det.capMat.opacity = (focus || ready ? 0.98 : (0.78 + breathe * 0.14)) * fade;
          if (det.spineMat) {
            det.spineMat.color.lerp(focus || ready ? glowCol : col, alpha);
            det.spineMat.opacity = (focus || ready ? 0.95 : 0.64) * fade;
          }
        } else {
          const scale = pressed ? 1.09 : focus ? 1.05 : i === nearestView ? 1.02 : 1.0;
          det.grip.scale.setScalar(THREE.MathUtils.lerp(det.grip.scale.x, scale, alpha));
          det.press = THREE.MathUtils.lerp(det.press || 0, det === held ? 0.045 : 0, alpha);
          det.grip.position.y = -Math.max(-0.025, Math.min(0.07, det.press + recoil * 0.06));
          det.capMat.color.lerp(ready || pressed ? glowCol : focus ? brightCream : idleCream, alpha);
          if (det.spineMat) det.spineMat.color.lerp(focus || ready ? glowCol : col, alpha);
          if (det.wheel && orbitAngle !== undefined) {
            if (resolvedStyle === 'capstan_crank') {
              det.wheel.rotation.z = orbitAngle * 2.5;
            } else if (resolvedStyle === 'meridian_arch') {
              det.wheel.rotation.y = orbitAngle * 3.0;
              det.wheel.rotation.z = orbitAngle * 1.5;
            } else if (resolvedStyle === 'sanctum_spindle') {
              det.wheel.rotation.x = orbitAngle * 2.0;
            }
          }
        }

        if (det.haloMat) {
          const goalOp = (ready ? 0.78 : focus ? 0.62 : (0.14 + breathe * 0.08)) * fade;
          det.haloMat.opacity += (goalOp - det.haloMat.opacity) * alpha;
          if (ready && accentColor) det.haloMat.color.copy(accentColor);
          else det.haloMat.color.copy(glowCol);
        }
      }
    }
  };

  g.userData.compassRing = state;
  return g;
}
