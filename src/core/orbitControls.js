// Monument-embedded architectural scene-orbit controls tailored per chapter style.
// Exposes the userData.compassRing contract consumed by CameraRig, Picker, and GameApp.

import { facet, makePalette } from './materials.js';

const STYLE_ALIAS = {
  edge_dots: 'plinth_band',
  gear_turntable: 'capstan_crank',
  equatorial_astrolabe: 'meridian_cradle',
  meridian_arch: 'meridian_cradle',
  sanctum_edge_seals: 'cruciform_sanctum',
  sanctum_spindle: 'cruciform_sanctum'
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
 */
function buildPlinthBandFace({ brassPal, stonePal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  const plateMat = new THREE.MeshBasicMaterial({ color: stonePal.core.getHex() });
  const grooveMat = new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.78 });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false
  });
  const dotMat = new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.92 });

  const w = 2.04;
  const channel = new THREE.Mesh(facet(new THREE.BoxGeometry(w, 0.25, 0.12)), stonePal.material);
  grip.add(channel);

  const inlayPlate = new THREE.Mesh(facet(new THREE.BoxGeometry(w - 0.10, 0.18, 0.04)), plateMat);
  inlayPlate.position.z = 0.055;
  grip.add(inlayPlate);

  for (const sy of [-1, 1]) {
    const rail = solid(new THREE.BoxGeometry(w + 0.10, 0.055, 0.16), brassPal);
    rail.position.set(0, sy * 0.145, 0.01);
    grip.add(rail);
  }

  for (const sx of [-1, 1]) {
    const cheek = solid(new THREE.BoxGeometry(0.11, 0.34, 0.19), brassPal);
    cheek.position.set(sx * (w * 0.5 + 0.04), 0, 0.015);
    grip.add(cheek);
  }

  const groove = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.028, 0.022), grooveMat);
  groove.position.z = 0.078;
  grip.add(groove);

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
 * 3D cylindrical gear drum directly supporting the central towers + protruding 4-spoke capstan wheels.
 */
function buildCapstanGrip({ brassPal, accentPal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  const corbel = solid(new THREE.BoxGeometry(0.54, 0.36, 0.42), accentPal);
  corbel.position.set(0, 0.02, -0.08);
  const collar = solid(new THREE.CylinderGeometry(0.15, 0.19, 0.22, 8).rotateX(Math.PI / 2), brassPal);
  collar.position.set(0, 0.12, 0.14);
  grip.add(corbel, collar);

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

  const rimR = 0.32;
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    const bar = new THREE.Mesh(facet(new THREE.BoxGeometry(0.28, 0.065, 0.075)), brassPal.material);
    bar.position.set(Math.cos(a) * rimR, Math.sin(a) * rimR, 0);
    bar.rotation.z = a + Math.PI / 2;
    wheel.add(bar);
  }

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
 * Flush equatorial star-wheel clasp inlaid on a curved brass arc saddle on the
 * unified observatory hull's diagonal waist face.
 */
function buildMeridianClaspFace({ brassPal, stonePal, capPal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  const plateMat = new THREE.MeshBasicMaterial({ color: stonePal.core.getHex() });
  const arcMat = new THREE.MeshBasicMaterial({ color: baseCol, transparent: true, opacity: 0.85 });
  const gemMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });

  // Recessed celestial saddle housing integrated into the hull waist
  const housing = solid(new THREE.BoxGeometry(1.78, 0.40, 0.24), stonePal);
  housing.position.z = 0.04;
  const topTrim = solid(new THREE.BoxGeometry(1.90, 0.07, 0.28), brassPal);
  topTrim.position.set(0, 0.22, 0.06);
  const botTrim = solid(new THREE.BoxGeometry(1.90, 0.07, 0.28), brassPal);
  botTrim.position.set(0, -0.22, 0.06);
  grip.add(housing, topTrim, botTrim);

  // Horizontal brass equatorial guide rail + flanking degree pips
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.04, 0.04), arcMat);
  rail.position.z = 0.17;
  grip.add(rail);

  for (const sx of [-1, 1]) {
    const cheek = solid(new THREE.BoxGeometry(0.12, 0.48, 0.22), capPal);
    cheek.position.set(sx * 0.88, 0, 0.08);
    grip.add(cheek);

    for (const dx of [0.46, 0.64]) {
      const pip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.03, 10).rotateX(Math.PI / 2),
        gemMat
      );
      pip.position.set(sx * dx, 0, 0.19);
      grip.add(pip);
    }
  }

  // Central gimballed brass bezel + counter-rotating octahedral star crystal + crescent wings
  const bezel = solid(new THREE.CylinderGeometry(0.25, 0.28, 0.11, 12).rotateX(Math.PI / 2), brassPal);
  bezel.position.z = 0.20;
  const recess = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.04, 12).rotateX(Math.PI / 2),
    plateMat
  );
  recess.position.z = 0.24;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 18), haloMat);
  halo.position.z = 0.265;
  grip.add(bezel, recess, halo);

  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), gemMat);
  star.position.z = 0.28;
  grip.add(star);

  const hitPoints = [];
  const cap = new THREE.Object3D();
  cap.position.set(0, 0, 0.34);
  grip.add(cap);
  hitPoints.push(cap);
  for (const hx of [-0.52, 0.52]) {
    const pt = new THREE.Object3D();
    pt.position.set(hx, 0, 0.28);
    grip.add(pt);
    hitPoints.push(pt);
  }

  return {
    grip,
    wheel: star,
    cap,
    hitPoints,
    capMat: gemMat,
    spineMat: arcMat,
    haloMat
  };
}

/**
 * Style 4 (Ch 10 · Grand Sanctum Cruciform Terrace):
 * Heavy horizontal brass turnstile crossbar & solar-seal medallion inlaid flush on the
 * vertical front facade of each of the 4 projecting cruciform temple wings.
 */
function buildCruciformTurnstileFace({ brassPal, accentPal, capPal, baseCol, glowCol }) {
  const grip = new THREE.Group();

  const knobMat = new THREE.MeshBasicMaterial({ color: 0xfff4cf });
  const sealMat = new THREE.MeshBasicMaterial({ color: baseCol });
  const haloMat = new THREE.MeshBasicMaterial({
    color: glowCol, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false
  });

  // Carved bronze & obsidian cornice pocket recessed on wing end wall
  const pocket = solid(new THREE.BoxGeometry(1.92, 0.36, 0.18), accentPal);
  pocket.position.z = 0.04;
  const upperBar = solid(new THREE.BoxGeometry(2.04, 0.065, 0.22), capPal);
  upperBar.position.set(0, 0.20, 0.06);
  const lowerBar = solid(new THREE.BoxGeometry(2.04, 0.065, 0.22), brassPal);
  lowerBar.position.set(0, -0.20, 0.06);
  grip.add(pocket, upperBar, lowerBar);

  // Rotating horizontal turnstile spindle + central diamond solar seal
  const spindlePivot = new THREE.Group();
  spindlePivot.position.set(0, 0, 0.22);
  grip.add(spindlePivot);

  const bar = solid(new THREE.CylinderGeometry(0.065, 0.065, 1.56, 8).rotateZ(Math.PI / 2), brassPal);
  spindlePivot.add(bar);

  const seal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.10), sealMat);
  seal.rotation.z = Math.PI / 4;
  seal.position.z = 0.06;
  const sealCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), knobMat);
  sealCore.position.z = 0.13;
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.30, 16), haloMat);
  halo.position.z = 0.12;
  spindlePivot.add(seal, sealCore, halo);

  for (const sx of [-1, 1]) {
    const collar = solid(new THREE.CylinderGeometry(0.10, 0.10, 0.16, 8).rotateZ(Math.PI / 2), brassPal);
    collar.position.x = sx * 0.54;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.15, 10).rotateZ(Math.PI / 2), knobMat);
    knob.position.x = sx * 0.74;
    spindlePivot.add(collar, knob);
  }

  const hitPoints = [];
  const cap = new THREE.Object3D();
  cap.position.set(0, 0, 0.34);
  grip.add(cap);
  hitPoints.push(cap);
  for (const hx of [-0.66, 0.66]) {
    const pt = new THREE.Object3D();
    pt.position.set(hx, 0, 0.30);
    grip.add(pt);
    hitPoints.push(pt);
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
 * Create a unified architectural scene-orbit base per chapter:
 * - plinth_band (Ch 4): grounded octagonal sandstone plinth with horizontal 5-dot bands
 * - capstan_crank (Ch 5): 3D toothed clockwork drum with protruding 4-spoke ship-capstans
 * - meridian_cradle (Ch 9): grounded octagonal-star observatory hull cradled by sweeping brass meridian arcs
 * - cruciform_sanctum (Ch 10): stepped cruciform obsidian-marble temple terrace with horizontal facade turnstiles
 */
export function orbitControl({
  style = 'plinth_band',
  radius = 5.4,
  color = 0xe8b44a,
  accent = 0xc9663f,
  stoneColor = null,
  wingBoost = 0.0,
  terraceTop = 0.14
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
  const darkSlatePal = makePalette(acc.clone().lerp(new THREE.Color(0x1b1536), 0.60).getHex(), { plain: true, aoStrength: 0.06 });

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

  // Recessed paving on the two solid turntables. Preserve the outer lip
  // and leave the moving knobs as the only bright accents on the rim.
  function paving(edges, r, y, fill, inlay) {
    function band(inner, outer, lift, palette) {
      const geo = new THREE.RingGeometry(inner, outer, edges, 1, Math.PI / edges);
      const ring = solid(geo.rotateX(-Math.PI / 2), palette);
      ring.position.y = y + lift;
      g.add(ring);
    }
    band(0, r * .965, .008, fill);
    band(r * .886, r * .91, .014, inlay);
    band(r * .59, r * .604, .014, inlay);
  }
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
    paving(8, octR, .47, warmStonePal, accentPal);
  } else if (resolvedStyle === 'capstan_crank') {
    const drumOuterR = radius;
    const drum = solid(new THREE.CylinderGeometry(drumOuterR, drumOuterR + 0.18, 1.04, 16), accentPal);
    drum.position.y = -0.32;
    const rimCap = solid(new THREE.CylinderGeometry(drumOuterR - 0.10, drumOuterR - 0.04, 0.14, 16), brassPal);
    rimCap.position.y = 0.24;
    g.add(drum, rimCap);
    paving(16, radius - .16, .31, accentPal, warmStonePal);

    const teethCount = 24;
    for (let t = 0; t < teethCount; t++) {
      const a = (t / teethCount) * Math.PI * 2;
      const tooth = solid(new THREE.BoxGeometry(0.20, 0.18, 0.24), brassPal);
      tooth.position.set(Math.cos(a) * (drumOuterR + 0.08), 0.12, Math.sin(a) * (drumOuterR + 0.08));
      tooth.rotation.y = -a;
      g.add(tooth);
    }
  } else if (resolvedStyle === 'meridian_cradle') {
    // Unified dark-indigo stepped octagonal observatory hull supporting all towers underneath
    const octR = radius / Math.cos(Math.PI / 8);
    const skirt = solid(new THREE.CylinderGeometry(octR + 0.22, octR + 0.48, 1.25, 8), accentPal);
    skirt.rotation.y = Math.PI / 8;
    skirt.position.y = -0.58;

    const hull = solid(new THREE.CylinderGeometry(octR - 0.06, octR + 0.08, 0.36, 8), makePalette(acc.clone().lerp(new THREE.Color(0x281e4d), 0.45).getHex(), { plain: true, aoStrength: 0.06 }));
    hull.rotation.y = Math.PI / 8;
    hull.position.y = 0.16;

    const innerDeck = solid(new THREE.CylinderGeometry(octR - 0.34, octR - 0.34, 0.08, 8), warmStonePal);
    innerDeck.rotation.y = Math.PI / 8;
    innerDeck.position.y = 0.34;
    g.add(skirt, hull, innerDeck);

    // 4 sweeping 3D brass meridian cradle-ribs wrapping the 4 cardinal observatory corners (0, 90, 180, 270 deg)
    for (let c = 0; c < 4; c++) {
      const ca = c * (Math.PI / 2);
      const ribHolder = new THREE.Group();
      ribHolder.rotation.y = ca;
      for (let s = 0; s < 5; s++) {
        const t = s / 4;
        const arcA = t * 0.68;
        const rad = octR + 0.24 - Math.sin(arcA) * 0.58;
        const py = -0.15 + t * 1.15;
        const seg = solid(new THREE.BoxGeometry(0.18, 0.28, 0.14), s % 2 === 0 ? brassPal : warmStonePal);
        seg.position.set(rad, py, 0);
        seg.rotation.z = 0.24 + t * 0.34;
        ribHolder.add(seg);
      }
      g.add(ribHolder);
    }
  } else if (resolvedStyle === 'cruciform_sanctum') {
    // Stepped cruciform obsidian-and-marble sanctuary foundation terrace directly carrying all temple piers
    const wingLen = radius * 2.04;
    const wingW = 2.38;
    const coreS = radius * 1.14;
    const lowerCoreH = 0.90;

    const coreLower = solid(new THREE.BoxGeometry(coreS + 0.4, lowerCoreH, coreS + 0.4), accentPal);
    coreLower.rotation.y = Math.PI / 4;
    coreLower.position.y = terraceTop - lowerCoreH * 0.5;

    const coreRim = solid(new THREE.BoxGeometry(coreS * 0.94, 0.08, coreS * 0.94), darkSlatePal);
    coreRim.rotation.y = Math.PI / 4;
    coreRim.position.y = terraceTop - 0.04;
    g.add(coreLower, coreRim);

    // Two orthogonal diagonal cruciform wing bars (+45 deg and -45 deg)
    const wingLowerH = 0.88;
    const wingTopY = terraceTop + wingBoost;
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      const arm = solid(new THREE.BoxGeometry(wingLen, wingLowerH, wingW), accentPal);
      arm.rotation.y = rot;
      arm.position.y = wingTopY - wingLowerH * 0.5;

      const armCap = solid(new THREE.BoxGeometry(wingLen - 0.14, 0.10, wingW - 0.18), darkSlatePal);
      armCap.rotation.y = rot;
      armCap.position.y = wingTopY + 0.03;

      const armTrim = solid(new THREE.BoxGeometry(wingLen + 0.04, 0.055, wingW + 0.06), brassPal);
      armTrim.rotation.y = rot;
      armTrim.position.y = wingTopY - 0.05;
      g.add(arm, armCap, armTrim);
    }
  } else if (resolvedStyle === 'floating_armillary') {
    // Open floating astrolabe ring (zero solid base slab): fine brass/stone meridian rings + ticks
    const outerBand = solid(new THREE.TorusGeometry(radius, 0.068, 8, 48).rotateX(Math.PI / 2), brassPal);
    const innerBand = solid(new THREE.TorusGeometry(radius * 0.94, 0.048, 8, 48).rotateX(Math.PI / 2), accentPal);
    g.add(outerBand, innerBand);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const tick = solid(new THREE.BoxGeometry(radius * 0.07, 0.035, 0.045), brassPal);
      tick.position.set(Math.cos(a) * radius * 0.97, 0, Math.sin(a) * radius * 0.97);
      tick.rotation.y = -a;
      g.add(tick);
    }
  }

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
    } else if (resolvedStyle === 'meridian_cradle' || resolvedStyle === 'floating_armillary') {
      group.position.set(dx * radius, resolvedStyle === 'floating_armillary' ? 0 : 0.18, dz * radius);
      built = buildMeridianClaspFace({ brassPal, stonePal: accentPal, capPal: warmStonePal, baseCol: col, glowCol });
      if (resolvedStyle === 'floating_armillary') group.scale.setScalar(0.84);
    } else {
      const wingY = terraceTop + wingBoost - 0.18;
      group.position.set(dx * (radius + 0.02), wingY, dz * (radius + 0.02));
      built = buildCruciformTurnstileFace({ brassPal, accentPal, capPal: warmStonePal, baseCol: col, glowCol });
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
          const scale = pressed ? 1.08 : focus ? 1.04 : i === nearestView ? 1.015 : 1.0;
          det.grip.scale.setScalar(THREE.MathUtils.lerp(det.grip.scale.x, scale, alpha));
          det.press = THREE.MathUtils.lerp(det.press || 0, det === held ? 0.04 : 0, alpha);
          det.grip.position.y = -Math.max(-0.02, Math.min(0.06, det.press + recoil * 0.05));
          det.capMat.color.lerp(ready || pressed ? glowCol : focus ? brightCream : idleCream, alpha);
          if (det.spineMat) det.spineMat.color.lerp(focus || ready ? glowCol : col, alpha);
          if (det.wheel && orbitAngle !== undefined) {
            if (resolvedStyle === 'capstan_crank') {
              det.wheel.rotation.z = orbitAngle * 2.5;
            } else if (resolvedStyle === 'meridian_cradle') {
              det.wheel.rotation.y = orbitAngle * 3.0;
              det.wheel.rotation.z = orbitAngle * 1.5;
            } else if (resolvedStyle === 'cruciform_sanctum') {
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
