// Decoration & architectural prop library.
// Every prop is built around its local origin with well-defined bounds so
// Builder.validate() can guarantee zero interpenetration.

import { facet, makePalette, getSharedAtmosphere } from './materials.js';

function solid(geometry, palette) {
  return new THREE.Mesh(facet(geometry), palette.material);
}

const goldPalCache = new Map();
function goldPalette(hex = 0xffd54f) {
  if (!goldPalCache.has(hex)) {
    goldPalCache.set(hex, makePalette(hex, { plain: true, aoStrength: 0.06 }));
  }
  return goldPalCache.get(hex);
}

/* ------------------------------------------------------------------ domes */

// Adjacent steps share one profile. Square drums turn half a facet so
// their eaves line up with the roof edges instead of pointing at the paths.
function roofProfile(profile, sides, radius, height, pal) {
  const points = profile.map(([r,y]) => new THREE.Vector2(r * radius, y * height));
  const geometry = new THREE.LatheGeometry(points, sides, Math.PI / sides);
  return solid(geometry, pal);
}

// Radial sections of the local roof traditions. Each starts at the
// drum's collar and meets the same finial so the skyline bounds stay fixed.
const roofSections = {
  kiln: [8, [[.89,0],[1,.12],[.98,.26],[.72,.65],[.43,.78],[.26,.94],[0,1]]],
  lotus: [12, [[.9,0],[1,.13],[.67,.29],[.87,.39],[.51,.54],[.65,.61],[.22,.85],[0,1]]],
  crystal: [6, [[.85,0],[1,.24],[.54,.72],[0,1]]],
  bell: [8, [[1,0],[.75,.24],[.64,.6],[.48,.72],[.46,.85],[0,1]]],
  turbine: [12, [[.92,0],[.95,.19],[.7,.25],[.7,.43],[.85,.48],[.51,.65],[.37,.89],[0,1]]],
  rook: [8, [[1,0],[.82,.24],[.58,.4],[.34,.75],[0,1]]],
  fold: [4, [[1,0],[.65,.36],[.73,.48],[.32,.77],[0,1]]],
  shell: [16, [[.84,0],[1,.24],[.93,.48],[.76,.67],[.58,.8],[.29,.9],[0,1]]],
  star: [8, [[.85,0],[1,.35],[.54,.69],[.24,.78],[0,1]]]
};

/** Sculpted Mughal onion dome with lathe ogee silhouette, ribs, stepped collar, and gold finial. */
export function dome({ radius = 0.7, height = 1.5, body = 0x000000, bodyPal = null, roof = null, gold = 0xffd54f } = {}) {
  const g = new THREE.Group();
  g.userData.rigidParts = true;
  const pal = bodyPal || { material: new THREE.MeshBasicMaterial({ color: body }) };
  const gPal = goldPalette(gold);

  const square = pal.masonry === 'sandstone';
  const sides = square ? 4 : pal.masonry === 'star' ? 8 : 12;
  const drumRadius = radius / Math.cos(Math.PI / sides);
  const steps = square
    ? [[0.99,0],[0.99,0.07],[0.86,0.07],[0.86,0.15],[0.73,0.15],[0.73,0.26]]
    : [[0.97,0],[0.97,0.065],[0.81,0.11],[0.76,0.11],[0.76,0.26]];
  g.add(roofProfile([...steps, [0.89,0.31],[1,0.32],[1,0.36],[0,0.36]],
    sides, drumRadius, height, pal));

  // Ogee Mughal dome profile via LatheGeometry
  const domeH = height * 0.52;
  const pts = [
    new THREE.Vector2(radius * 0.88, 0),
    new THREE.Vector2(radius * 0.96, domeH * 0.22),
    new THREE.Vector2(radius * 0.9, domeH * 0.46),
    new THREE.Vector2(radius * 0.74, domeH * 0.70),
    new THREE.Vector2(radius * 0.36, domeH * 0.88),
    new THREE.Vector2(0.0, domeH)
  ];
  const section = roofSections[roof];
  const cap = section ? roofProfile(section[1], section[0], radius, domeH, pal)
    : solid(new THREE.LatheGeometry(pts, 14), pal);
  cap.position.y = height * 0.4;
  g.add(cap);

  // Decorative gold collar ring
  const trimRing = solid(new THREE.CylinderGeometry(radius * 0.88, radius * 0.91, height * 0.04, 14, 1, true), gPal);
  trimRing.position.y = height * 0.38;
  g.add(trimRing);

  // Faceted gold finial + double orb spire
  const finialBaseY = height * 0.92;
  const orbLow = solid(new THREE.SphereGeometry(0.068, 8, 8), gPal);
  orbLow.position.y = finialBaseY + height * 0.04;
  g.add(orbLow);

  const finial = solid(new THREE.CylinderGeometry(0.025, 0.052, height * 0.22, 8), gPal);
  finial.position.y = finialBaseY + height * 0.16;
  g.add(finial);

  const orb = solid(new THREE.SphereGeometry(0.055, 8, 8), gPal);
  orb.position.y = finialBaseY + height * 0.28;
  g.add(orb);

  const tip = solid(new THREE.ConeGeometry(0.028, height * 0.14, 6), gPal);
  tip.position.y = finialBaseY + height * 0.37;
  g.add(tip);
  return g;
}

/** Pointed minaret spire with balcony gallery, corbel collar, and faceted gold pinnacle. */
export function minaret({ height = 1.6, radius = 0.26, pal, gold = 0xffd54f }) {
  const g = new THREE.Group();
  const gPal = goldPalette(gold);

  const base = solid(new THREE.CylinderGeometry(radius * 1.04, radius * 1.16, height * 0.14, 8), pal);
  base.position.y = height * 0.07;
  g.add(base);

  const shaft = solid(new THREE.CylinderGeometry(radius * 0.68, radius * 0.95, height * 0.68, 8), pal);
  shaft.position.y = height * 0.48;
  shaft.rotation.y = Math.PI / 8;
  g.add(shaft);

  // Two overhanging tiers, recessed neck and a small lantern roof.
  g.add(roofProfile([
    [0.68,0.82],[0.91,0.85],[1.24,0.87],[1.24,0.905],[0.61,0.905],
    [0.61,0.98],[0.98,0.99],[0.98,1.015],[0.34,1.05],[0,1.05]
  ], 8, radius, height, pal));

  const orb = solid(new THREE.SphereGeometry(radius * 0.56, 8, 8), gPal);
  orb.position.y = height * 1.04 + radius * 0.42;
  g.add(orb);

  const tip = solid(new THREE.ConeGeometry(radius * 0.22, radius * 1.5, 6), gPal);
  tip.position.y = height * 1.04 + radius * 1.35;
  g.add(tip);
  return g;
}

/* ------------------------------------------------------------------ arches */

/**
 * Masonry arch ring that a walkway passes cleanly through.
 * Built as a single closed U-profile contour (no bottom hole membrane), so the
 * doorway between -ri and +ri is 100% open from y = 0 up to the crown.
 */
export function arch({ span = 2.0, spring = 0.85, thick = 0.34, depth = 0.42, pal }) {
  const r = span / 2;
  const R = r + thick / 2;
  const ri = Math.max(0.08, r - thick / 2);
  const totalH = spring + R;

  // Offset the profile inward before beveling to preserve the opening and footprint.
  const bevel = Math.min(0.058, thick * 0.22, depth * 0.2);
  const outer = R - bevel, inner = ri + bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-outer, bevel);
  shape.lineTo(-outer, spring);
  shape.absarc(0, spring, outer, Math.PI, 0, true);
  shape.lineTo(outer, bevel);
  shape.lineTo(inner, bevel);
  shape.lineTo(inner, spring);
  shape.absarc(0, spring, inner, 0, Math.PI, false);
  shape.lineTo(-inner, bevel);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelEnabled: true, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: 2, curveSegments: 20
  });
  geom.translate(0, 0, -depth / 2 + bevel);
  const mesh = new THREE.Mesh(facet(geom), pal.material);
  mesh.userData.archSize = { span, spring, thick, depth, width: 2 * R, height: totalH, ri, R };
  return mesh;
}

/** Blind arch / niche carved as a recess on a wall face. */
export function archNiche({ width = 0.7, height = 1.1, pal, face = 'z+', tone = 0.22 }) {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, height - r);
  shape.absarc(0, height - r, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.closePath();
  const geom = new THREE.ShapeGeometry(shape, 18);
  const mat = new THREE.MeshBasicMaterial({
    color: pal.core.clone().multiplyScalar(1 - tone),
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const m = new THREE.Mesh(geom, mat);
  m.renderOrder = 1;
  if (face === 'z+') m.position.z = 0.012;
  else if (face === 'z-') { m.rotation.y = Math.PI; m.position.z = -0.012; }
  else if (face === 'x+') { m.rotation.y = Math.PI / 2; m.position.x = 0.012; }
  else if (face === 'x-') { m.rotation.y = -Math.PI / 2; m.position.x = -0.012; }
  return m;
}

/* --------------------------------------------------------------- furniture */

/** Column with stepped base, fluted shaft, astragal ring, and stepped capital. */
export function pillar({ height = 2, radius = 0.22, pal, plinth = true }) {
  const g = new THREE.Group();
  g.userData.rigidParts = true;
  const shaft = solid(new THREE.CylinderGeometry(radius * 0.92, radius * 1.04, height, 10), pal);
  shaft.position.y = height / 2;
  g.add(shaft);
  if (plinth) {
    const cap = solid(new THREE.BoxGeometry(radius * 2.55, 0.12, radius * 2.55), pal);
    cap.position.y = height - 0.06;
    g.add(cap);
    const neck = solid(new THREE.CylinderGeometry(radius * 1.12, radius * 0.96, 0.09, 10), pal);
    neck.position.y = height - 0.16;
    g.add(neck);
    const base = solid(new THREE.BoxGeometry(radius * 2.75, 0.14, radius * 2.75), pal);
    base.position.y = 0.07;
    g.add(base);
    const step = solid(new THREE.BoxGeometry(radius * 2.35, 0.09, radius * 2.35), pal);
    step.position.y = 0.18;
    g.add(step);
  }
  return g;
}

/** Stone lantern / brazier with pierced cage, faceted crystal flame, and soft aura. */
export function lantern({ color = 0xffca28, post = 0.7, scale = 1 }) {
  const g = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0x3b3230 });
  const glow = new THREE.MeshBasicMaterial({ color });

  const plinth = new THREE.Mesh(facet(new THREE.BoxGeometry(0.18 * scale, 0.07, 0.18 * scale)), dark);
  plinth.position.y = 0.035;
  g.add(plinth);

  const stem = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.042, 0.062, post, 8)), dark);
  stem.position.y = post / 2;
  g.add(stem);

  const collar = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.14 * scale, 0.08 * scale, 0.06, 6)), dark);
  collar.position.y = post + 0.03;
  g.add(collar);

  const body = new THREE.Mesh(facet(new THREE.OctahedronGeometry(0.145 * scale, 0)), glow);
  body.position.y = post + 0.18 * scale;
  g.add(body);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.16 * scale, 0.24 * scale, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    })
  );
  halo.position.y = post + 0.18 * scale;
  g.add(halo);

  const hood = new THREE.Mesh(facet(new THREE.ConeGeometry(0.20 * scale, 0.16, 6)), dark);
  hood.position.y = post + 0.35 * scale;
  g.add(hood);
  g.userData.glow = body;
  g.userData.baseY = body.position.y;
  return g;
}

/** Stylised 4-tier faceted cypress / juniper tree with gentle wind sway. */
export function cypress({ height = 1.5, color = 0x4e7a5e, trunkColor = 0x6d4c41 }) {
  const g = new THREE.Group();
  g.userData.rigidParts = true;
  const trunkPal = makePalette(trunkColor, { plain: true, aoStrength: 0.08 });
  const leafPal = makePalette(color, { plain: true, aoStrength: 0.10 });

  const trunk = solid(new THREE.CylinderGeometry(0.052, 0.088, height * 0.28, 7), trunkPal);
  trunk.position.y = height * 0.14;
  g.add(trunk);

  const foliage = new THREE.Group();
  foliage.position.y = height * 0.24;
  g.add(foliage);

  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const s = 1 - i * 0.22;
    const cone = solid(new THREE.ConeGeometry(0.28 * s, height * 0.38, 7), leafPal);
    cone.position.y = height * (i * 0.175) + height * 0.16;
    cone.rotation.y = i * 0.48;
    foliage.add(cone);
  }
  g.userData.treeSway = foliage;
  return g;
}

/** Hanging banner / prayer flag on a pole. */
export function banner({ height = 1.6, color = 0xff7043, pal }) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.032, 0.032, height, 6)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x5d4037 })
  );
  pole.position.y = height / 2;
  g.add(pole);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, height * 0.48),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
  );
  cloth.position.set(0.17, height * 0.68, 0);
  g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}

/** Ornate pressure plate: a grounded pedestal carrying a depressible pad. */
export function pressurePlate({ color = 0xff7043, pal }) {
  const g = new THREE.Group();
  g.userData = { isButton: true, pressed: false };
  const ring = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.4, 0.44, 0.044, 16)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0xbcaaa4 })
  );
  ring.position.y = 0.024;
  g.add(ring);
  const pad = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.31, 0.33, 0.08, 16)),
    new THREE.MeshBasicMaterial({ color })
  );
  // The enamel insert travels down with the plunger.
  const insert = new THREE.Mesh(new THREE.RingGeometry(.213, .249, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffedbd }));
  insert.position.y = .041;
  pad.add(insert);
  pad.position.y = 0.082;
  g.add(pad);
  g.userData.pad = pad;
  return g;
}

/**
 * Momentary Weight Plate (holds active only while occupied by Ida, a Crow, or the Totem).
 * Features a double-ring octagonal bezel and a spring-loaded glowing core.
 */
export function holdPlate({ color = 0xffb454, pal }) {
  const g = new THREE.Group();
  g.userData = { isButton: true, isHoldPlate: true, pressed: false };
  const outer = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.44, 0.46, 0.046, 8)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x8d6e63 })
  );
  outer.position.y = 0.025;
  g.add(outer);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.4, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
  );
  innerRing.position.y = 0.056;
  innerRing.renderOrder = 1;
  g.add(innerRing);

  const pad = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.28, 0.3, 0.08, 8)),
    new THREE.MeshBasicMaterial({ color })
  );
  pad.position.y = 0.09;
  g.add(pad);
  g.userData.pad = pad;

  g.userData.setPressed = (down) => {
    if (g.userData.pressed === down) return;
    g.userData.pressed = down;
    new TWEEN.Tween(pad.position)
      .to({ y: down ? 0.032 : 0.09 }, 160)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();
  };
  return g;
}

/**
 * Monument Valley Portal Doorway: sculpted Moorish arched threshold with a
 * glowing dual-ring floor sigil mounted on the rear edge of a tile.
 */
export function portalDoor({ color = 0xffd54f, pal, back = 'z-', initialOpen = true } = {}) {
  const g = new THREE.Group();
  const intoVec = back === 'z-' ? new THREE.Vector3(0, 0, -0.44)
    : back === 'x-' ? new THREE.Vector3(-0.44, 0, 0)
    : back === 'z+' ? new THREE.Vector3(0, 0, 0.44)
    : new THREE.Vector3(0.44, 0, 0);
  g.userData = {
    isPortal: true,
    soft: true,
    isOpen: !!initialOpen,
    portalActive: !!initialOpen,
    back,
    intoArch: intoVec,
    doorColor: color
  };

  // Dual concentric glowing floor threshold runes at tile center
  const sigil = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.33, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthWrite: false })
  );
  sigil.position.y = 0.015;
  sigil.renderOrder = 1;
  g.add(sigil);

  const innerSigil = new THREE.Mesh(
    new THREE.RingGeometry(0.11, 0.16, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.65, depthWrite: false })
  );
  innerSigil.position.y = 0.022;
  innerSigil.renderOrder = 2;
  g.add(innerSigil);

  const frameGroup = new THREE.Group();
  const frameMat = pal ? pal.material : new THREE.MeshBasicMaterial({ color: 0x5d4037 });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x120e20 });
  const glowMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, depthWrite: false });
  const shutterMat = new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x45355a });
  const shutterTrimMat = new THREE.MeshBasicMaterial({ color: 0x7a6988 });

  // Extruded arched portal frame
  const ow = 0.36, oh = 0.92, iw = 0.21, spring = 0.56;
  const outer = new THREE.Shape();
  outer.moveTo(-ow, 0);
  outer.lineTo(-ow, spring);
  outer.absarc(0, spring, oh - spring, Math.PI, 0, true);
  outer.lineTo(ow, 0);
  outer.lineTo(iw, 0);
  outer.lineTo(iw, spring);
  outer.absarc(0, spring, iw, 0, Math.PI, false);
  outer.lineTo(-iw, 0);
  outer.closePath();

  const frameGeom = new THREE.ExtrudeGeometry(outer, { depth: 0.19, bevelEnabled: false, curveSegments: 16 });
  frameGeom.translate(0, 0, -0.07);
  frameGroup.add(new THREE.Mesh(facet(frameGeom), frameMat));

  // The arch springs from the impost blocks. A contrasting tapered
  // keystone is visible from both sides, including the wall entrances.
  const key = new THREE.Mesh(facet(new THREE.CylinderGeometry(.126, .079, .154, 4)
    .rotateY(Math.PI / 4).scale(1, 1, 1.68)), goldPalette(0xe5b665).material);
  key.position.set(0, .862, .025);
  frameGroup.add(key);
  for (const sign of [-1, 1]) {
    const impost = new THREE.Mesh(facet(new THREE.BoxGeometry(.185, .064, .242)), frameMat);
    impost.position.set(sign * .298, spring, .025);
    frameGroup.add(impost);
  }

  // Inner dark cosmic arch void
  const voidShape = new THREE.Shape();
  voidShape.moveTo(-iw, 0);
  voidShape.lineTo(-iw, spring);
  voidShape.absarc(0, spring, iw, Math.PI, 0, true);
  voidShape.lineTo(iw, 0);
  voidShape.closePath();
  const voidGeom = new THREE.ExtrudeGeometry(voidShape, { depth: 0.06, bevelEnabled: false, curveSegments: 16 });
  voidGeom.translate(0, 0, -0.05);
  frameGroup.add(new THREE.Mesh(voidGeom, voidMat));

  // Solid arched stone shutter leaf that visibly slides open/closed when active state switches
  const shutterGeom = new THREE.ExtrudeGeometry(voidShape, { depth: 0.05, bevelEnabled: false, curveSegments: 16 });
  shutterGeom.translate(0, 0, -0.025);
  const doorLeaf = new THREE.Group();
  doorLeaf.position.z = 0.022;
  const leafBody = new THREE.Mesh(facet(shutterGeom), shutterMat);
  const seamBar = new THREE.Mesh(new THREE.BoxGeometry(0.032, spring + iw * 0.7, 0.065), shutterTrimMat);
  seamBar.position.set(0, (spring + iw * 0.7) * 0.5, 0);
  leafBody.raycast = () => {};
  seamBar.raycast = () => {};
  doorLeaf.add(leafBody);
  doorLeaf.add(seamBar);
  doorLeaf.visible = !initialOpen;
  doorLeaf.scale.x = initialOpen ? 0.001 : 1;
  frameGroup.add(doorLeaf);

  // Glowing arch keystone rim
  const archGlowShape = new THREE.Shape();
  archGlowShape.absarc(0, spring, iw + 0.04, 0, Math.PI, false);
  archGlowShape.absarc(0, spring, iw, Math.PI, 0, true);
  const archGlowGeom = new THREE.ShapeGeometry(archGlowShape, 16);
  const archGlow = new THREE.Mesh(archGlowGeom, glowMat);
  archGlow.position.z = 0.128;
  archGlow.renderOrder = 2;
  frameGroup.add(archGlow);

  if (back === 'z-') {
    frameGroup.position.set(0, 0, -0.42);
  } else if (back === 'x-') {
    frameGroup.rotation.y = Math.PI / 2;
    frameGroup.position.set(-0.42, 0, 0);
  } else if (back === 'z+') {
    frameGroup.rotation.y = Math.PI;
    frameGroup.position.set(0, 0, 0.42);
  } else if (back === 'x+') {
    frameGroup.rotation.y = -Math.PI / 2;
    frameGroup.position.set(0.42, 0, 0);
  }
  g.add(frameGroup);
  g.userData.portalRing = sigil;
  g.userData.doorLeaf = doorLeaf;

  g.userData.setColor = (hex) => {
    sigil.material.color.set(hex);
    innerSigil.material.color.set(hex);
    archGlow.material.color.set(hex);
  };

  let shutterTween = null;
  g.userData.setActive = (active, animate = true) => {
    const on = !!active;
    g.userData.isOpen = on;
    g.userData.portalActive = on;
    if (shutterTween) { shutterTween.stop(); shutterTween = null; }
    if (!animate) {
      doorLeaf.visible = !on;
      doorLeaf.scale.x = on ? 0.001 : 1;
      sigil.material.opacity = on ? 0.92 : 0.16;
      innerSigil.material.opacity = on ? 0.65 : 0.10;
      archGlow.material.opacity = on ? 0.92 : 0.16;
      if (!on) sigil.scale.set(1, 1, 1);
      return;
    }
    doorLeaf.visible = true;
    const obj = {
      sx: doorLeaf.scale.x,
      o1: sigil.material.opacity,
      o2: innerSigil.material.opacity,
      o3: archGlow.material.opacity
    };
    shutterTween = new TWEEN.Tween(obj)
      .to({
        sx: on ? 0.001 : 1,
        o1: on ? 0.92 : 0.16,
        o2: on ? 0.65 : 0.10,
        o3: on ? 0.92 : 0.16
      }, 420)
      .easing(on ? TWEEN.Easing.Cubic.Out : TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        doorLeaf.scale.x = Math.max(0.001, obj.sx);
        sigil.material.opacity = obj.o1;
        innerSigil.material.opacity = obj.o2;
        archGlow.material.opacity = obj.o3;
      })
      .onComplete(() => {
        doorLeaf.visible = !on;
        doorLeaf.scale.x = on ? 0.001 : 1;
        if (!on) sigil.scale.set(1, 1, 1);
        shutterTween = null;
      })
      .start();
  };

  if (!initialOpen) {
    g.userData.setActive(false, false);
  }
  return g;
}

/**
 * Toggle Crystal Pedestal: a bi-state crystal switch (clutch release, tide toggle,
 * or portal router) that pulses and changes hue when stepped on.
 */
export function toggleCrystal({ colorA = 0xffd54f, colorB = 0x52e0d4, pal } = {}) {
  const g = new THREE.Group();
  g.userData = { isButton: true, isToggle: true, state: false };

  const base = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.4, 0.44, 0.08, 8)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x8d6e63 })
  );
  base.position.y = 0.04;
  g.add(base);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.34, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: colorA, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ring.position.y = 0.089;
  ring.renderOrder = 1;
  g.add(ring);
  g.userData.tapSurface = ring;

  const crystalMat = new THREE.MeshBasicMaterial({ color: colorA });
  const crystal = new THREE.Mesh(facet(new THREE.OctahedronGeometry(0.18, 0)), crystalMat);
  crystal.position.y = 0.42;
  g.add(crystal);

  g.userData.toggleCrystal = crystal;
  g.userData.baseY = 0.42;
  g.userData.setState = (on) => {
    g.userData.state = !!on;
    const hex = on ? colorB : colorA;
    crystalMat.color.set(hex);
    ring.material.color.set(hex);
    new TWEEN.Tween(crystal.scale)
      .to({ x: 1.28, y: 1.28, z: 1.28 }, 150)
      .yoyo(true).repeat(1)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();
  };
  return g;
}

/**
 * A rotating prism over a stone seat. A split prism can also indicate a
 * portal destination by the number of crystals suspended above the seat.
 */
export function prismRelay({ colors = [0xffd54f, 0xc9a6ff], pal, split=false, mode=0 } = {}) {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x6d5a96 });
  const base = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.28, 0.34, 0.22, 6)), frameMat);
  base.position.y = 0.11;
  g.add(base);

  const coreMat = new THREE.MeshBasicMaterial({ color: colors[mode] });
  const core = new THREE.Mesh(facet(new THREE.OctahedronGeometry(0.22, 0)), coreMat);
  core.position.y = 0.62;
  g.add(core);

  const haloMat = new THREE.MeshBasicMaterial({ color: colors[mode], wireframe: true, transparent: true, opacity: 0.7 });
  const halo = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), haloMat);
  halo.position.y = 0.62;
  g.add(halo);

  let divide;
  if (split) {
    const twin = core.clone(), shell = halo.clone();
    core.name = twin.name = 'routeCrystal';
    g.add(twin,shell);
    const state = {t:mode};
    const pose = () => {
      const t = state.t;
      for (const part of [core,halo,twin,shell]) {
        const other = part===twin || part===shell;
        const s = other ? .74*t : 1-.26*t;
        const x = (other ? 1 : -1)*.193*t;
        part.visible = s>0;
        part.position.set(x,.62,-x);
        part.scale.set(s,s*1.22,s);
      }
    };
    pose();
    let spread;
    divide = target => {
      spread?.stop();
      spread = new TWEEN.Tween(state).to({t:target},420)
        .easing(TWEEN.Easing.Cubic.InOut).onUpdate(pose).start();
    };
  }
  g.userData = {
    prismCore: core,
    mode,
    setMode(idx) {
      this.mode = idx % colors.length;
      const hex = colors[this.mode];
      coreMat.color.set(hex);
      haloMat.color.set(hex);
      divide?.(this.mode);
      new TWEEN.Tween(halo.rotation).to({ y: halo.rotation.y + Math.PI / 2 }, 320).easing(TWEEN.Easing.Back.Out).start();
    }
  };
  return g;
}

/**
 * Brass Gear Ring mounted beneath coupled rotators to visually signal mechanical gearing.
 */
export function gearRing({ radius = 0.72, teeth = 10, color = 0xd9a84e, offColor = 0x54687a } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color });
  const ring = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(radius, radius, 0.08, teeth * 2)),
    mat
  );
  g.add(ring);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const tooth = new THREE.Mesh(facet(new THREE.BoxGeometry(0.14, 0.068, 0.14)), mat);
    tooth.position.set(Math.cos(a) * (radius + 0.04), 0, Math.sin(a) * (radius + 0.04));
    tooth.rotation.y = -a;
    g.add(tooth);
  }

  let baseY = null;
  let gearTween = null;
  const colOn = new THREE.Color(color);
  const colOff = new THREE.Color(offColor);
  g.userData.coupled = true;
  g.userData.setCoupled = (coupled, animate = true) => {
    const on = !!coupled;
    g.userData.coupled = on;
    if (baseY === null) baseY = g.position.y;
    if (gearTween) { gearTween.stop(); gearTween = null; }
    const targetScale = on ? 1.0 : 0.72;
    const targetY = on ? baseY : baseY - 0.18;
    const targetMix = on ? 0 : 1;
    if (!animate) {
      g.scale.setScalar(targetScale);
      g.position.y = targetY;
      mat.color.copy(on ? colOn : colOff);
      return;
    }
    const obj = {
      s: g.scale.x,
      y: g.position.y,
      m: g._mix || 0
    };
    gearTween = new TWEEN.Tween(obj)
      .to({ s: targetScale, y: targetY, m: targetMix }, 380)
      .easing(on ? TWEEN.Easing.Back.Out : TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        g.scale.setScalar(obj.s);
        g.position.y = obj.y;
        g._mix = obj.m;
        mat.color.copy(colOn).lerp(colOff, obj.m);
      })
      .onComplete(() => { gearTween = null; })
      .start();
  };
  return g;
}

/**
 * Illuminated counterweight collar around coupled elevator shafts.
 */
export function couplingCollar({ radius = 0.54, color = 0xffd54f, offColor = 0x54687a } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color });
  const rim = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(radius, radius + 0.03, 0.09, 8)),
    mat
  );
  g.add(rim);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.85, radius * 1.15, 8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.75, depthWrite: false })
  );
  glowRing.position.y = 0.056;
  glowRing.renderOrder = 1;
  g.add(glowRing);

  let baseY = null;
  let collarTween = null;
  const colOn = new THREE.Color(color);
  const colOff = new THREE.Color(offColor);
  g.userData.coupled = true;
  g.userData.setCoupled = (coupled, animate = true) => {
    const on = !!coupled;
    g.userData.coupled = on;
    if (baseY === null) baseY = g.position.y;
    if (collarTween) { collarTween.stop(); collarTween = null; }
    const targetScale = on ? 1.0 : 0.76;
    const targetY = on ? baseY : baseY - 0.14;
    const targetOp = on ? 0.75 : 0.16;
    const targetMix = on ? 0 : 1;
    if (!animate) {
      g.scale.setScalar(targetScale);
      g.position.y = targetY;
      mat.color.copy(on ? colOn : colOff);
      glowRing.material.color.copy(on ? colOn : colOff);
      glowRing.material.opacity = targetOp;
      return;
    }
    const obj = { s: g.scale.x, y: g.position.y, m: g._mix || 0, op: glowRing.material.opacity };
    collarTween = new TWEEN.Tween(obj)
      .to({ s: targetScale, y: targetY, m: targetMix, op: targetOp }, 360)
      .easing(on ? TWEEN.Easing.Back.Out : TWEEN.Easing.Cubic.InOut)
      .onUpdate(() => {
        g.scale.setScalar(obj.s);
        g.position.y = obj.y;
        g._mix = obj.m;
        mat.color.copy(colOn).lerp(colOff, obj.m);
        glowRing.material.color.copy(mat.color);
        glowRing.material.opacity = obj.op;
      })
      .onComplete(() => { collarTween = null; })
      .start();
  };
  return g;
}

/** Goal altar: stepped octagonal dais, sacred light beam, and floating polyhedral gem. */
export function goalAltar({ gem = 0xffd54f, pal, halo = 0xffffff, flush = true }) {
  const g = new THREE.Group();
  g.userData = { isGoal: true };
  const gemPal = goldPalette(gem);

  const daisBase = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.42, 0.46, 0.055, 8)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0xbfaea4 })
  );
  daisBase.position.y = 0.028;
  g.add(daisBase);

  const daisTop = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.32, 0.36, 0.045, 8)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.lit.getHex() : 0xd7ccc8 })
  );
  daisTop.position.y = 0.075;
  g.add(daisTop);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.22, 0.30, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: gem, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ring.position.y = 0.106;
  if (flush) {
    // Recess only the stone, keeping the floating gem above the hat.
    daisBase.position.y -= .095;
    daisTop.position.y -= .095;
    ring.position.y -= .095;
  }
  ring.renderOrder = 1;
  g.add(ring);
  g.userData.tapSurface = ring;

  // Subtle translucent light beam rising from the altar dais
  const beamMat = new THREE.MeshBasicMaterial({
    color: halo, transparent: true, opacity: 0.14, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.08, 1.55, 12, 1, true), beamMat);
  beam.position.y = 0.88;
  g.add(beam);
  g.userData.beamPulse = beam;

  const swing = new THREE.Group();
  // Keep the entire shell above the hat at the low point of its bob.
  swing.position.y = 1.65;
  g.add(swing);

  const core = solid(new THREE.OctahedronGeometry(0.24, 0), gemPal);
  swing.add(core);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.38, 0),
    new THREE.MeshBasicMaterial({ color: halo, wireframe: true, transparent: true, opacity: 0.7 })
  );
  swing.add(shell);

  for (let i = 0; i < 4; i++) {
    const shard = solid(new THREE.OctahedronGeometry(0.075, 0), gemPal);
    const a = (i / 4) * Math.PI * 2;
    shard.position.set(Math.cos(a) * 0.46, Math.sin(a * 2) * 0.11, Math.sin(a) * 0.46);
    swing.add(shard);
  }

  g.userData.artifact = swing;
  return g;
}

/* ---------------------------------------------------------------- water */

const WATER_VERT = `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main(){
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position,1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = `
  uniform vec3 uDeep;
  uniform vec3 uShallow;
  uniform vec3 uHorizon;
  uniform float uSeaStyle;
  uniform vec2 uCenter;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorld;
  uniform vec2 uShift;
  uniform vec2 uNextShift;
  uniform vec2 uNextCenter;
  uniform vec3 uNextDeep;
  uniform vec3 uNextShallow;
  uniform float uPassage;

  vec3 surface(vec2 point, vec2 center, vec3 deep, vec3 shallow) {
    float w1 = sin(point.x * 1.15 + uTime * 0.55);
    float w2 = sin(point.y * 0.95 - uTime * 0.42);
    float w3 = sin((point.x + point.y) * 0.62 + uTime * 0.34);
    float w4 = cos((point.x - point.y) * 1.4 - uTime * 0.52);
    float ripple = (w1 + w2 + w3 + w4 * 0.5) / 3.5;
    float band = smoothstep(-0.52, 0.90, ripple);
    float glint = smoothstep(0.68, 0.92, ripple);
    float sheenBand = smoothstep(0.55, 0.96, sin((point.x - point.y) * 0.28 + uTime * 0.14));

    vec3 col = mix(deep, shallow, band * 0.105 + 0.18);
    col = mix(col, min(shallow * 1.18, vec3(1.0)), glint * 0.07 + sheenBand * 0.045);
    if (uSeaStyle > 1.5) {
      // Sparse reflections anchored to the court. Each flickers at its own phase.
      vec2 cell = point * 0.38;
      float seed = fract(sin(dot(floor(cell), vec2(37.21, 61.17))) * 4125.77);
      vec2 star = fract(cell) - vec2(0.2 + 0.6 * seed, 0.2 + 0.6 * fract(seed * 11.3));
      float blink = smoothstep(0.25, 1.0, sin(uTime * 1.4 + seed * 53.0));
      float spark = 1.0 - smoothstep(0.0, 0.037, length(star));
      col += vec3(0.53, 0.45, 0.32) * spark * blink * step(0.54, seed);
    } else if (uSeaStyle > 0.5) {
      float crest = sin((point.x + point.y) * 3.4 + w4 * 0.52 - uTime * 0.63);
      float lace = smoothstep(0.94, 1.0, crest) * smoothstep(0.32, 0.72, ripple);
      col = mix(col, shallow, 0.34 * lace);
    }

    vec2 rel = point - center;
    float dist = length(rel);
    float radialGlow = exp(-dist * 0.085) * 0.24;
    col = mix(col, min(shallow * 1.12, vec3(1.0)), radialGlow);
    float d = dist * 0.055;
    col = mix(col, shallow, clamp(d, 0.0, 0.36));
    float farBlend = smoothstep(16.0, 72.0, dist) * 0.72;
    col = mix(col, uHorizon, farBlend);
    return col;
  }
  void main(){
    vec3 col = surface(vWorld.xz - uShift, uCenter, uDeep, uShallow);
    if (uPassage > 0.0) {
      vec3 incoming = surface(vWorld.xz - uNextShift, uNextCenter, uNextDeep, uNextShallow);
      col = mix(col, incoming, uPassage);
    }
    gl_FragColor = vec4(col, uOpacity);
  }
`;

export function water({ size = 30, deep = 0x2f9c96, shallow = 0x8fe2d8, opacity = 0.92, timeUniform }) {
  const isSea = size >= 10;
  const span = isSea ? Math.max(size, 260) : size;
  const sharedAtmo = getSharedAtmosphere();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color(deep) },
      uShallow: { value: new THREE.Color(shallow) },
      uHorizon: sharedAtmo.uFogColor,
      uSeaStyle: { value: 0 },
      uCenter: { value: new THREE.Vector2() },
      uShift: { value: new THREE.Vector2() },
      uNextShift: { value: new THREE.Vector2() },
      uNextCenter: { value: new THREE.Vector2() },
      uNextDeep: { value: new THREE.Color() },
      uNextShallow: { value: new THREE.Color() },
      uPassage: { value: 0 },
      uTime: timeUniform || { value: 0 },
      uOpacity: { value: opacity }
    },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    transparent: false,
    depthWrite: true
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(span, span).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = -1;
  mesh.userData.waterMat = mat;
  mesh.userData.isSea = isSea;
  return mesh;
}

// Two battered masonry courses, with a narrow reveal above the waterline.
// Leave the shaft itself exposed. The sloping shoulders have no walkable ledge.
export function towerFoot(parent, x, waterY, z, stone, cap, scale = 1) {
  const base = new THREE.Group();
  base.position.set(x, waterY, z);
  base.scale.setScalar(scale);
  const course = (bottom, top, y, height, palette) => {
    const part = solid(new THREE.CylinderGeometry(top, bottom, height, 8), palette);
    part.rotation.y = Math.PI / 8;
    part.position.y = y + height / 2;
    base.add(part);
  };
  course(1.16, 1.05, -.18, .47, stone);
  course(1.065, 1.065, .29, .08, cap);
  course(1.01, .77, .37, .46, stone);
  parent.add(base);
  return base;
}

/* ------------------------------------------------------------- mechanism */

/** A solid walkable girder tile used by rotating arms, elevators and rafts. */
export function girder({ pal, thickness = 0.7, w = 1, d = 1, inlay = true, rideable = true }) {
  const g = new THREE.Group();
  // The collision audit and the moving deck use the slab and moulding separately.
  g.userData.rigidParts = true;
  g.userData.rideable = rideable;
  const geom = new THREE.BoxGeometry(w, thickness, d);
  geom.translate(0, -thickness / 2, 0);
  g.add(new THREE.Mesh(facet(geom), pal.material));

  // Stepped underside molding for sculptural mechanism depth
  const trimHeight = .07;
  const trim = new THREE.Mesh(
    facet(new THREE.BoxGeometry(w * 0.82, trimHeight, d * 0.82)),
    pal.material
  );
  trim.position.y = -thickness - 0.032;
  g.userData.undersideDepth = trimHeight / 2 - trim.position.y;
  g.add(trim);
  g.children[0].userData.deckPart = trim.userData.deckPart = true;

  if (inlay) {
    if (rideable) {
      const frame = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.72, d * 0.72).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: pal.top, transparent: true, opacity: 0.88, depthWrite: false })
      );
      frame.position.y = 0.005;
      frame.renderOrder = 1;
      g.add(frame);

      // Luminous golden medallion indicating Ida can safely ride while active
      const medal = new THREE.Mesh(
        new THREE.RingGeometry(Math.min(w, d) * 0.20, Math.min(w, d) * 0.27, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd54f, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false })
      );
      medal.position.y = 0.011;
      medal.renderOrder = 2;
      g.add(medal);

      const coreDot = new THREE.Mesh(
        new THREE.CircleGeometry(Math.min(w, d) * 0.095, 16).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.98, depthWrite: false })
      );
      coreDot.position.y = 0.015;
      coreDot.renderOrder = 3;
      g.add(coreDot);

      const studMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.9, depthWrite: false });
      const sx = w * 0.34, sz = d * 0.34;
      for (const [cx, cz] of [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]]) {
        const stud = new THREE.Mesh(new THREE.CircleGeometry(0.036, 8).rotateX(-Math.PI / 2), studMat);
        stud.position.set(cx, 0.015, cz);
        stud.renderOrder = 3;
        g.add(stud);
      }
    } else {
      // Cool dark slate-iron structural deck indicating Ida must step off before moving
      const frame = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 0.74, d * 0.74).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: pal.shade, transparent: true, opacity: 0.72, depthWrite: false })
      );
      frame.position.y = 0.005;
      frame.renderOrder = 1;
      g.add(frame);

      const ironMat = new THREE.MeshBasicMaterial({ color: 0x445063 });
      const brassTrim = new THREE.MeshBasicMaterial({ color: 0xffcf71 });
      const span = Math.min(w, d) * 0.56;
      const barAngles = [Math.PI / 4, -Math.PI / 4];
      for (let bi = 0; bi < barAngles.length; bi++) {
        const barH = bi === 0 ? 0.010 : 0.013;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(span, barH, 0.065), ironMat);
        bar.position.y = 0.001 + barH * 0.5;
        bar.rotation.y = barAngles[bi];
        g.add(bar);
      }
      const centerLock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.16), brassTrim);
      centerLock.position.y = 0.011;
      g.add(centerLock);

      const sx = w * 0.34, sz = d * 0.34;
      for (const [cx, cz] of [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]]) {
        const rivet = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.014, 0.065), brassTrim);
        rivet.position.set(cx, 0.009, cz);
        g.add(rivet);
      }
    }
  }
  return g;
}

/**
 * Axle controls:
 *   • rideable: warm bronze drum, glowing golden brass collar, spherical tips
 *   • non-rideable: inset enamel bearing with brass index marks (step off to turn)
 */
export function dial({ radius = 0.42, dialColor = 0xa1664b, trimColor = 0xffd54f, spokes = 4, rideable = true, grip = 'round' }) {
  const g = new THREE.Group();
  g.userData = { isHandle: true, rideable, rigidParts: true };

  // Keep the four grasp points in the same places on every mechanism.
  const tip = r => {
    switch (grip) {
      case 'petal': return new THREE.SphereGeometry(r,8,6).scale(.78,1.32,1);
      case 'gem': return new THREE.OctahedronGeometry(r*1.35);
      case 'barrel': return new THREE.CylinderGeometry(r,r,.15,8);
      case 'cog': return new THREE.BoxGeometry(.128,.128,.128);
      case 'fold': return new THREE.TetrahedronGeometry(r*1.42);
      case 'star': return new THREE.IcosahedronGeometry(r*1.13);
      default: return new THREE.SphereGeometry(r,10,6);
    }
  };
  if (rideable) {
    const drumPal = makePalette(dialColor, { plain: true, aoStrength: 0.06 });
    const backingPal = makePalette(0x523628, { plain: true, aoStrength: 0.06 });
    const brassPal = goldPalette(trimColor);

    const backing = solid(new THREE.CylinderGeometry(radius * 0.66, radius * 0.72, 0.12, 20), backingPal);
    backing.rotation.x = Math.PI / 2;
    backing.position.z = -0.05;
    g.add(backing);

    const plate = solid(new THREE.CylinderGeometry(radius * 0.6, radius * 0.6, 0.14, 20), drumPal);
    plate.rotation.x = Math.PI / 2;
    g.add(plate);

    const innerBoss = solid(new THREE.CylinderGeometry(radius * 0.42, radius * 0.46, 0.16, 16), drumPal);
    innerBoss.rotation.x = Math.PI / 2;
    g.add(innerBoss);

    const trim = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.68, radius * 0.94, 28),
      new THREE.MeshBasicMaterial({ color: trimColor, side: THREE.DoubleSide })
    );
    trim.position.z = 0.078;
    g.add(trim);

    const bezel = solid(new THREE.TorusGeometry(radius * 0.80, 0.028, 8, 28), brassPal);
    bezel.position.z = 0.072;
    g.add(bezel);

    const hub = solid(new THREE.CylinderGeometry(radius * 0.24, radius * 0.26, 0.19, 12), brassPal);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = 0.06;
    g.add(hub);

    const jewel = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.13, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide })
    );
    jewel.position.z = 0.162;
    g.add(jewel);

    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const armLen = radius * 1.15;
      const spoke = solid(new THREE.CylinderGeometry(0.036, 0.048, armLen, 8), brassPal);
      spoke.position.set(Math.cos(a) * armLen * 0.5, Math.sin(a) * armLen * 0.5, 0.076);
      spoke.rotation.z = a - Math.PI / 2;
      g.add(spoke);

      const knob = solid(tip(.074), drumPal);
      knob.rotation.z = a;
      knob.position.set(Math.cos(a) * armLen, Math.sin(a) * armLen, 0.076);
      g.add(knob);
    }
  } else {
    // Flush enamel bearing with two opposed ivory index marks.
    const enamel = makePalette(dialColor, {plain:true});
    const brass = goldPalette(trimColor);
    const r = radius * .78;
    const disk = solid(new THREE.CylinderGeometry(r,r,.08,24),enamel);
    disk.rotation.x = Math.PI / 2;
    const rim = solid(new THREE.TorusGeometry(r,.023,8,32),brass);
    rim.position.z = .04;
    g.add(disk,rim);
    for (const side of [-1,1]) {
      const index = solid(new THREE.BoxGeometry(.058,.058,.025),brass);
      index.position.set(0,side*r*.67,.052);
      index.rotation.z = Math.PI/4;
      g.add(index);
    }
    const pin = solid(new THREE.CylinderGeometry(.063,.063,.035,8),brass);
    pin.rotation.x = Math.PI/2;
    pin.position.z = .055;
    g.add(pin);
  }
  return g;
}

/**
 * Slider handle:
 *   • rideable: warm gold 3-dot brass bar + luminous ring grip
 *   • non-rideable: teal enamel 3-bolt plate + brass T-bar handle
 */
export function sliderHandle({ pal, color = 0xffd54f, rideable = true, insetRing = false }) {
  const g = new THREE.Group();
  g.userData = { isHandle: true, rideable, rigidParts: true };

  if (insetRing) {
    const brass = goldPalette(color);
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(.181, .206, .035, 12),
      new THREE.MeshBasicMaterial({ color: 0x574283 }));
    socket.rotation.x = Math.PI / 2;
    socket.position.set(0, -.18, .018);
    const loop = solid(new THREE.TorusGeometry(.136, .032, 8, 24), brass);
    loop.position.set(0, -.18, .073);
    const hinge = solid(new THREE.BoxGeometry(.105, .072, .09), brass);
    hinge.position.set(0, -.043, .053);
    g.add(socket, loop, hinge);
    return g;
  }

  if (rideable) {
    const brassPal = goldPalette(color);
    const body = new THREE.Mesh(
      facet(new THREE.BoxGeometry(0.42, 0.26, 0.20)),
      new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x8d6e63 })
    );
    body.position.y = -0.18;
    g.add(body);

    for (const ox of [-0.11, 0, 0.11]) {
      const dot = solid(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), brassPal);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(ox, -0.18, 0.105);
      g.add(dot);
    }

    const grip = solid(new THREE.TorusGeometry(0.135, 0.042, 8, 18), brassPal);
    grip.position.set(0, -0.18, 0.135);
    g.add(grip);
  } else {
    const enamelPal = makePalette(0x126477, { plain: true, aoStrength: 0.06 });
    const brassTrim = makePalette(0xffcf71, { plain: true, aoStrength: 0.05 });

    const body = solid(new THREE.BoxGeometry(0.42, 0.26, 0.20), enamelPal);
    body.position.y = -0.18;
    g.add(body);

    for (const ox of [-0.11, 0, 0.11]) {
      const bolt = solid(new THREE.BoxGeometry(0.055, 0.055, 0.04), brassTrim);
      bolt.position.set(ox, -0.18, 0.105);
      g.add(bolt);
    }

    const stem = solid(new THREE.BoxGeometry(0.075, 0.075, 0.10), brassTrim);
    stem.position.set(0, -0.18, 0.145);
    g.add(stem);

    const tbar = solid(new THREE.BoxGeometry(0.30, 0.075, 0.075), brassTrim);
    tbar.position.set(0, -0.18, 0.19);
    g.add(tbar);
  }

  return g;
}

/**
 * Architectural recessed bezel inlaid with circular brass dots (vertical or horizontal slide rail).
 * Supports idle/hover/drag illumination without extra overlays or hints.
 */
export function dotRailGrip({ count = 4, axis = 'y', pal, color = 0xffd54f, glowColor = 0xfff6d2, rideable = true } = {}) {
  const g = new THREE.Group();
  g.userData = { isHandle: true, rideable, rigidParts: true };

  const baseHex = rideable ? 0x683e2e : 0x135465;
  const trimHex = color;
  const isVert = axis === 'y';
  const span = Math.max(0.54, (count - 1) * 0.22 + 0.22);

  const plateMat = new THREE.MeshBasicMaterial({ color: baseHex });
  const rimMat = new THREE.MeshBasicMaterial({ color: pal ? pal.core.getHex() : 0x352c63 });
  const slotMat = new THREE.MeshBasicMaterial({ color: trimHex, transparent: true, opacity: 0.65 });
  const haloMat = new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const dotMat = new THREE.MeshBasicMaterial({ color: trimHex });

  const body = new THREE.Mesh(
    facet(new THREE.BoxGeometry(isVert ? 0.26 : span, isVert ? span : 0.26, 0.12)),
    rimMat
  );
  const facePlate = new THREE.Mesh(
    facet(new THREE.BoxGeometry(isVert ? 0.21 : span - 0.05, isVert ? span - 0.05 : 0.21, 0.04)),
    plateMat
  );
  facePlate.position.z = 0.055;
  const groove = new THREE.Mesh(
    new THREE.BoxGeometry(isVert ? 0.026 : span - 0.18, isVert ? span - 0.18 : 0.026, 0.02),
    slotMat
  );
  groove.position.z = 0.072;
  g.add(body, facePlate, groove);

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? (i / (count - 1) - 0.5) * (span - 0.24) : 0;
    const x = isVert ? 0 : t;
    const y = isVert ? t : 0;

    const halo = new THREE.Mesh(new THREE.RingGeometry(0.042, 0.078, 14), haloMat);
    halo.position.set(x, y, 0.082);
    const pip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.063, 0.071, 0.046, 10).rotateX(Math.PI / 2),
      dotMat
    );
    pip.position.set(x, y, 0.092);
    g.add(halo, pip);

  }

  const idleCol = new THREE.Color(trimHex);
  const hoverCol = new THREE.Color(trimHex).lerp(new THREE.Color(glowColor), 0.55);
  const dragCol = new THREE.Color(glowColor);

  g.userData.setState = (state = 'idle') => {
    const active = state === 'drag';
    const hov = state === 'hover';
    dotMat.color.copy(active ? dragCol : hov ? hoverCol : idleCol);
    slotMat.color.copy(active ? dragCol : hov ? hoverCol : idleCol);
    slotMat.opacity = active ? 0.96 : hov ? 0.86 : 0.62;
    haloMat.opacity = active ? 0.65 : hov ? 0.40 : 0.16;
  };

  return g;
}

/**
 * Grounded 2-bay sliding arch-tower housing a walk-through gallery at y_local=0,
 * a deep subterranean shaft into water, and a carved arched stone superstructure above.
 */
export function slidingArchTower({
  lengthZ = 2,
  shaftDepth = 6.5,
  roofHeight = 1.9,
  pal,
  roofPal,
  trimPal,
  pilaster = 'x+'
} = {}) {
  const g = new THREE.Group();
  g.userData.rigidParts = true;
  const baseP = pal || makePalette(0x513d87);
  const topP = roofPal || baseP;
  const trimP = trimPal || goldPalette(0xf0c14b);
  const zCenter = (lengthZ - 1) * 0.5;
  const deckBottom = -0.34;
  const deckTop = 0.0;

  // Deep subterranean stone shaft anchored below water (zero floating)
  const shaft = solid(new THREE.BoxGeometry(0.88, shaftDepth, lengthZ - 0.12), baseP);
  shaft.position.set(0, deckBottom - shaftDepth / 2, zCenter);
  g.add(shaft);

  // Brass vertical corner slide rails along the shaft flanks
  for (const sx of [-0.45, 0.45]) {
    for (const sz of [zCenter - (lengthZ * 0.5 - 0.14), zCenter + (lengthZ * 0.5 - 0.14)]) {
      const rib = solid(new THREE.BoxGeometry(0.05, shaftDepth * 0.72, 0.05), trimP);
      rib.position.set(sx, deckBottom - shaftDepth * 0.36, sz);
      g.add(rib);
    }
  }

  // Three piers support a corner canopy. A short corbel on each
  // shoulder leaves the near corner open so both riders stay visible.
  const clearH = Math.max(1.25, roofHeight - 0.45);
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [zCenter - (lengthZ * 0.5 - 0.16), zCenter + (lengthZ * 0.5 - 0.16)]) {
      if (sx > 0 && sz > zCenter) continue;
      const pier = solid(new THREE.BoxGeometry(0.14, clearH, 0.18), baseP);
      pier.position.set(sx, deckTop + clearH / 2, sz);
      g.add(pier);
      const cap = solid(new THREE.BoxGeometry(.174,.072,.214),trimP);
      cap.position.set(sx,clearH-.17,sz);
      g.add(cap);
      if (sx > 0 || sz > zCenter) {
        const brace = solid(new THREE.BoxGeometry(.124,.42,.124),baseP);
        if (sx > 0) brace.rotation.x = Math.PI/4;
        else brace.rotation.z = -Math.PI/4;
        brace.position.set(sx + (sx < 0 ? .14 : 0), clearH-.145, sz + (sx > 0 ? .14 : 0));
        g.add(brace);
      }
    }
  }

  // Arched roof canopy + brass frieze + stepped battlement cap
  const crownH = 0.42;
  const roof = solid(new THREE.BoxGeometry(0.86, crownH, lengthZ - 0.12), topP);
  roof.position.set(0, deckTop + clearH + crownH / 2, zCenter);
  const cornice = solid(new THREE.BoxGeometry(0.90, 0.08, lengthZ - 0.08), trimP);
  cornice.position.set(0, deckTop + clearH + crownH + 0.04, zCenter);
  const turret = solid(new THREE.BoxGeometry(0.56, 0.22, 0.56), topP);
  turret.position.set(0, deckTop + clearH + crownH + 0.19, zCenter);
  g.add(roof, cornice, turret);

  if (pilaster === 'x+' || pilaster === 'z+') {
    const isX = pilaster === 'x+';
    const wall = solid(new THREE.BoxGeometry(isX ? 0.08 : 0.26, clearH + 0.1, isX ? 0.26 : 0.08), baseP);
    wall.position.set(isX ? 0.39 : 0, deckTop + (clearH + 0.1) / 2 - 0.05, isX ? 0 : 0.39);
    g.add(wall);
  }

  return g;
}

/**
 * Ch 2 · Carved stepped garden masonry plinth lift with recessed blind-arch stone panels
 * and brass cornice moldings (solid shaft with zero overhead cage).
 */
export function steppedPlinthLift({ shaftDepth = 5.5, pal, capPal, trimPal } = {}) {
  const g = new THREE.Group();
  const baseP = pal || makePalette(0x9a6d4b);
  const accP = capPal || baseP;
  const trimP = trimPal || goldPalette(0xffd54f);
  const deckBottom = -0.34;

  const shaft = solid(new THREE.BoxGeometry(0.88, shaftDepth, 0.88), baseP);
  shaft.position.y = deckBottom - shaftDepth / 2;
  const collar = solid(new THREE.BoxGeometry(0.95, 0.11, 0.95), accP);
  collar.position.y = deckBottom - 0.02;
  const brassBand = solid(new THREE.BoxGeometry(0.92, 0.07, 0.92), trimP);
  brassBand.position.y = deckBottom - 0.88;
  const lowerStep = solid(new THREE.BoxGeometry(0.96, 0.22, 0.96), accP);
  lowerStep.position.y = deckBottom - 1.05;
  g.add(shaft, collar, brassBand, lowerStep);

  for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const inset = solid(new THREE.BoxGeometry(0.46, 0.62, 0.06), accP);
    inset.position.set(Math.sin(ang) * 0.43, deckBottom - 0.45, Math.cos(ang) * 0.43);
    inset.rotation.y = ang;
    g.add(inset);
  }
  return g;
}

/**
 * Ch 3 · Fluted Water Palace hydraulic pier with stepped stone base & twin brass gauge rings.
 */
export function aqueductPierLift({ shaftDepth = 5.5, pal, accentPal, trimPal } = {}) {
  const g = new THREE.Group();
  const baseP = pal || makePalette(0x6c4fa6);
  const paleP = accentPal || makePalette(0xe8defa);
  const trimP = trimPal || goldPalette(0xffd54f);
  const deckBottom = -0.34;

  const shaft = solid(new THREE.BoxGeometry(0.88, shaftDepth, 0.88), baseP);
  shaft.position.y = deckBottom - shaftDepth / 2;
  const plinthCap = solid(new THREE.BoxGeometry(0.94, 0.10, 0.94), paleP);
  plinthCap.position.y = deckBottom - 0.03;
  g.add(shaft, plinthCap);

  for (const ry of [-0.14, -0.84, -1.52]) {
    const ring = solid(new THREE.BoxGeometry(0.93, 0.065, 0.93), trimP);
    ring.position.y = deckBottom + ry;
    g.add(ring);
  }
  for (const sx of [-0.44, 0.44]) {
    for (const sz of [-0.26, 0.26]) {
      const flute = solid(new THREE.BoxGeometry(0.055, shaftDepth * 0.68, 0.08), paleP);
      flute.position.set(sx, deckBottom - shaftDepth * 0.34, sz);
      g.add(flute);
    }
  }
  return g;
}

/**
 * Ch 7 · Heavy carved monolith counterweight pier echoing Totem's geometric block craft.
 */
export function monolithCounterweightLift({ shaftDepth = 5.5, pal, trimPal } = {}) {
  const g = new THREE.Group();
  g.userData.rigidParts = true;
  const baseP = pal || makePalette(0x2a6663);
  const trimP = trimPal || goldPalette(0xffd54f);
  const deckBottom = -0.34;

  const shaft = solid(new THREE.BoxGeometry(0.88, shaftDepth, 0.88), baseP);
  shaft.position.y = deckBottom - shaftDepth / 2;
  g.add(shaft);

  for (const gy of [-0.10, -0.78, -1.48]) {
    const band = solid(new THREE.BoxGeometry(0.94, 0.08, 0.94), trimP);
    band.position.y = deckBottom + gy;
    g.add(band);
  }
  // Carved stepped diamond Totem relief along cardinal faces
  for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const diamond = solid(new THREE.BoxGeometry(0.24, 0.24, 0.06), trimP);
    diamond.position.set(Math.sin(ang) * 0.44, deckBottom - 0.44, Math.cos(ang) * 0.44);
    diamond.rotation.y = ang;
    diamond.rotation.z = Math.PI / 4;
    g.add(diamond);
  }
  return g;
}

/**
 * Ch 8 · Weathered tidal aqueduct ruin pier with stone courses, brass tide ring & deck bollards.
 */
export function tidalRuinLift({ shaftDepth = 5.5, pal, stonePal, trimPal } = {}) {
  const g = new THREE.Group();
  const baseP = pal || makePalette(0x9a6d4b);
  const stoneP = stonePal || makePalette(0xc7dad2);
  const trimP = trimPal || goldPalette(0xffd54f);
  const deckBottom = -0.34;

  const shaft = solid(new THREE.BoxGeometry(0.88, shaftDepth, 0.88), stoneP);
  shaft.position.y = deckBottom - shaftDepth / 2;
  const collar = solid(new THREE.BoxGeometry(0.94, 0.14, 0.94), baseP);
  collar.position.y = deckBottom - 0.05;
  const tideRing = solid(new THREE.BoxGeometry(0.95, 0.08, 0.95), trimP);
  tideRing.position.y = deckBottom - 0.68;
  const course = solid(new THREE.BoxGeometry(0.96, 0.20, 0.96), baseP);
  course.position.y = deckBottom - 0.92;
  g.add(shaft, collar, tideRing, course);

  for (const sx of [-0.36, 0.36]) {
    const bollard = solid(new THREE.CylinderGeometry(0.05, 0.065, 0.18, 6), trimP);
    bollard.position.set(sx, 0.08, -0.36);
    g.add(bollard);
  }
  return g;
}

/* -------------------------------------------------------------- ambience */

/** Soft contact-shadow decal used under characters and mechanisms. */
export function contactShadow(radius = 0.42, opacity = 0.16) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity, depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 20).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = 1;
  return mesh;
}

/** Slowly drifting dust motes for depth. */
export function dustMotes(count = 46, extent = 14, height = 10, color = 0xffffff) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * extent;
    positions[i * 3 + 1] = Math.random() * height - 2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * extent;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('phase', new THREE.BufferAttribute(phases, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uSize: { value: 0.09 } },
    vertexShader: `
      attribute float phase;
      uniform float uTime; uniform float uSize;
      varying float vAlpha;
      void main(){
        vec3 p = position;
        p.y += sin(uTime * 0.35 + phase) * 0.6;
        p.x += sin(uTime * 0.22 + phase * 1.7) * 0.5;
        p.z += cos(uTime * 0.19 + phase * 1.3) * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vAlpha = 0.35 + 0.35 * sin(uTime * 0.6 + phase * 2.0);
        gl_PointSize = uSize * 320.0 / max(-mv.z, 1.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying float vAlpha;
      void main(){
        vec2 d = gl_PointCoord - vec2(0.5);
        float a = smoothstep(0.5, 0.05, length(d)) * vAlpha;
        gl_FragColor = vec4(uColor, a);
      }`,
    transparent: true,
    depthWrite: false
  });
  const points = new THREE.Points(geom, mat);
  points.userData.motes = mat;
  return points;
}

/* ----------------------------------------------------- atmospheric props */

/** Floating geometric lotus beacon for sea & twilight water depth cues. */
export function lotusBeacon({ color = 0xffd54f, petalColor = 0xfdf2e9, scale = 1 } = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  const baseMat = new THREE.MeshBasicMaterial({ color: 0x2a3b47 });
  const pad = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.32 * scale, 0.36 * scale, 0.04, 8)), baseMat);
  g.add(pad);

  const petalPal = makePalette(petalColor, { plain: true, aoStrength: 0.06 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = solid(new THREE.ConeGeometry(0.11 * scale, 0.24 * scale, 4), petalPal);
    petal.position.set(Math.cos(a) * 0.16 * scale, 0.09 * scale, Math.sin(a) * 0.16 * scale);
    petal.rotation.z = -Math.cos(a) * 0.55;
    petal.rotation.x = Math.sin(a) * 0.55;
    g.add(petal);
  }

  const core = new THREE.Mesh(
    facet(new THREE.OctahedronGeometry(0.10 * scale, 0)),
    new THREE.MeshBasicMaterial({ color })
  );
  core.position.y = 0.16 * scale;
  g.add(core);
  g.userData.bob = g;
  return g;
}

/** Celestial armillary sphere framing sky sanctuaries. */
export function armillaryRing({ radius = 1.6, color = 0xffd54f, accent = 0xc9a6ff } = {}) {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 });
  const accentMat = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55 });

  const r1 = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.032, 6, 36), goldMat);
  r1.rotation.set(0.45, 0.3, 0);
  g.add(r1);

  const r2 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.025, 6, 32), accentMat);
  r2.rotation.set(-0.6, 0.8, 0.4);
  g.add(r2);

  const r3 = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.56, 0.022, 6, 28), goldMat);
  r3.rotation.set(0.9, -0.4, 0.5);
  g.add(r3);

  const star = new THREE.Mesh(
    facet(new THREE.OctahedronGeometry(radius * 0.15, 0)),
    new THREE.MeshBasicMaterial({ color })
  );
  g.add(star);

  g.userData.armillary = { r1, r2, r3, star };
  return g;
}

/** Submerged brass guide track & station medallions showing Totem/ferry routes cleanly. */
export function waterChannelTrack({ points = [], color = 0xffd54f, railColor = 0x2c6e68 } = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  const railMat = new THREE.MeshBasicMaterial({ color: railColor, transparent: true, opacity: 0.72, depthWrite: false });
  const nodeMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) continue;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const angle = Math.atan2(dir.x, dir.z);
    for (const side of [-0.18, 0.18]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.024, len), railMat);
      beam.position.set(mid.x + Math.cos(angle) * side, mid.y + 0.012, mid.z - Math.sin(angle) * side);
      beam.rotation.y = angle;
      g.add(beam);
    }
  }

  for (const pt of points) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.34, 8).rotateX(-Math.PI / 2), nodeMat);
    ring.position.set(pt.x, pt.y + 0.022, pt.z);
    ring.renderOrder = 1;
    g.add(ring);
  }
  return g;
}

/** Vertical brass counterweight guide column & plumb bob beside coupled elevators. */
export function counterweightChain({ height = 4.6, color = 0xe8b44a } = {}) {
  const g = new THREE.Group();
  const pal = goldPalette(color);
  const rod = solid(new THREE.CylinderGeometry(0.028, 0.028, height, 6), pal);
  rod.position.y = height * 0.5;
  g.add(rod);

  const cap = solid(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 8), pal);
  cap.position.y = height;
  g.add(cap);

  const plumb = solid(new THREE.OctahedronGeometry(0.14, 0), pal);
  plumb.position.y = height * 0.45;
  g.add(plumb);
  g.userData.plumb = plumb;
  return g;
}

/** Cascading translucent Monument Valley waterfall ribbon with animated foam & base ripple. */
export function waterfallRibbon({ height = 3.4, width = 0.58, color = 0x76d6ca, foam = 0xeffffc } = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;

  const sheetH = Math.max(0.2, height - 0.03);
  const sheetMat = new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false
  });
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(width, sheetH, 0.10), sheetMat);
  sheet.position.set(0, -0.03 - sheetH * 0.5, 0.01);
  sheet.renderOrder = 1;
  g.add(sheet);

  const lipMat = new THREE.MeshBasicMaterial({ color: foam, transparent: true, opacity: 0.88, depthWrite: false });
  const lip = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, 0.07, 0.14), lipMat);
  lip.position.set(0, -0.045, 0.02);
  lip.renderOrder = 3;
  g.add(lip);

  const bandHeight = Math.min(height * 0.14, 0.72);
  const bands = [];
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.72, bandHeight, 0.022),
      new THREE.MeshBasicMaterial({ color: foam, transparent: true, opacity: 0.55, depthWrite: false })
    );
    b.position.set(0, -0.10 - bandHeight * 0.5 - (i / 4) * Math.max(0.1, height - bandHeight - 0.2), 0.074);
    b.renderOrder = 2;
    g.add(b);
    bands.push({ mesh: b, phase: i / 4 });
  }

  const ripple = new THREE.Mesh(
    new THREE.RingGeometry(width * 0.35, width * 0.75, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: foam, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
  );
  ripple.position.y = -height + 0.05;
  ripple.renderOrder = 2;
  g.add(ripple);

  g.userData.waterfall = { bands, ripple, height, bandHeight };
  return g;
}

/** Turning architectural windwheel / waterwheel with sculpted sails. */
export function windmillSail({ radius = 1.15, pal, accent = 0xffd54f, spokes = 4 } = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  const wheel = new THREE.Group();
  g.add(wheel);

  const rimPal = pal || makePalette(0xb07d5a, { plain: true, aoStrength: 0.06 });
  const accentMat = new THREE.MeshBasicMaterial({ color: accent });

  const hub = solid(new THREE.CylinderGeometry(0.16, 0.18, 0.24, 10), rimPal);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.035, 6, 24), accentMat);
  wheel.add(ring);

  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.z = a;
    const spar = solid(new THREE.BoxGeometry(0.06, radius, 0.05), rimPal);
    spar.position.y = radius * 0.5;
    arm.add(spar);

    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, radius * 0.48, 0.03),
      new THREE.MeshBasicMaterial({ color: 0xfef8ec, transparent: true, opacity: 0.88 })
    );
    blade.position.set(0.14, radius * 0.7, 0.02);
    blade.rotation.y = 0.22;
    arm.add(blade);
    wheel.add(arm);
  }

  g.userData.spinWheel = wheel;
  return g;
}

/** Levitating faceted obelisk spire with orbiting halo ring. */
export function floatingObelisk({ height = 1.5, pal, gemColor = 0xffd54f } = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  const bodyPal = pal || goldPalette(gemColor);

  const upper = solid(new THREE.ConeGeometry(0.24, height * 0.72, 4), bodyPal);
  upper.position.y = height * 0.36;
  upper.rotation.y = Math.PI / 4;
  g.add(upper);

  const lower = solid(new THREE.ConeGeometry(0.24, height * 0.28, 4), bodyPal);
  lower.position.y = -height * 0.14;
  lower.rotation.x = Math.PI;
  lower.rotation.y = Math.PI / 4;
  g.add(lower);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.38, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: gemColor, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false })
  );
  g.add(halo);

  g.userData.levitate = { body: g, halo };
  return g;
}

/** Split-ring optical beacon lens whose brass iris stands upright when illuminated. */
export function opticalLens({ pal, color = 0x52647c, litColor = 0xfff2ac, rimColor = 0xffc365 } = {}) {
  const g = new THREE.Group();
  const bodyPal = pal || goldPalette(rimColor);
  const base = solid(new THREE.CylinderGeometry(0.22, 0.34, 1.35, 8), bodyPal);
  base.position.y = 0.675;
  g.add(base);

  const coreMat = new THREE.MeshBasicMaterial({ color });
  const core = new THREE.Mesh(facet(new THREE.OctahedronGeometry(0.25, 0)), coreMat);
  core.position.y = 1.78;
  g.add(core);

  const iris = new THREE.Group();
  iris.position.y = 1.78;
  iris.rotation.y = Math.PI / 4;
  iris.rotation.x = Math.PI / 2;
  const rimMat = new THREE.MeshBasicMaterial({ color: rimColor });
  for (const sign of [-1, 1]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 5, 20, Math.PI - 0.26), rimMat);
    arc.rotation.z = sign * (Math.PI / 2) + 0.13;
    iris.add(arc);
  }
  g.add(iris);

  g.userData.light = () => {
    coreMat.color.setHex(litColor);
    new TWEEN.Tween(iris.rotation).to({ x: 0 }, 420).easing(TWEEN.Easing.Cubic.Out).start();
  };
  return g;
}

/**
 * Monument Valley astrolabe / turntable ring signaling that the monument can be orbited 90°.
 * Renders crisp concentric brass tracks, radial degree ticks, four draggable brass grips,
 * and curved rotation arcs with arrow tips.
 */
export function compassRing({ radius = 6.2, color = 0xffd54f, accent = 0xffffff } = {}) {
  const g = new THREE.Group();
  g.userData.isWaterDecor = true;
  const col = new THREE.Color(color);
  const acc = new THREE.Color(accent);

  const haloMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.20, side: THREE.DoubleSide, depthWrite: false
  });
  const trackMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: acc, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false
  });
  const tickMat = new THREE.MeshBasicMaterial({
    color: col, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false
  });
  const arcMat = new THREE.MeshBasicMaterial({
    color: acc, transparent: true, opacity: 0.54, side: THREE.DoubleSide, depthWrite: false
  });

  // A brass socket stays on the track while the porcelain grip presses down.
  const brass = goldPalette(color);
  const enamel = makePalette(0x24616b, { plain: true, top: 0x387984, shade: 0x153945 });
  const detents = [];
  const count = 4;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const group = new THREE.Group();
    group.position.set(Math.cos(a) * radius, 0.035, Math.sin(a) * radius);
    group.rotation.y = -a;
    const grip = new THREE.Group();
    const capMat = new THREE.MeshBasicMaterial({color: 0xfff3d3});
    const base = solid(new THREE.CylinderGeometry(0.51, 0.59, 0.13, 24), brass);
    base.position.y = 0.065;
    const drum = solid(new THREE.CylinderGeometry(0.435, 0.465, 0.245, 20), enamel);
    drum.position.y = 0.23;
    const crown = solid(new THREE.CylinderGeometry(0.395, 0.46, 0.075, 24), brass);
    crown.position.y = 0.374;
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.367, 24).rotateX(-Math.PI / 2), capMat);
    cap.position.y = 0.418;
    grip.add(drum, crown, cap);
    for (const x of [-0.185, 0, 0.185]) {
      const rivet = solid(new THREE.SphereGeometry(0.065, 10, 6), enamel);
      rivet.position.set(x, 0.424, 0);
      grip.add(rivet);
    }
    for (const side of [-1, 1]) {
      const tip = solid(new THREE.ConeGeometry(0.147, 0.26, 4), brass);
      tip.rotation.x = side * Math.PI / 2;
      tip.position.set(-0.038, 0.155, side * 0.747);
      group.add(tip);
    }
    group.add(base, grip);
    g.add(group);
    detents.push({ group, grip, cap, capMat });
  }

  g.userData.compassRing = {
    trackMat,
    innerMat,
    haloMat,
    tickMat,
    arcMat,
    detents,
    baseRadius: radius
  };

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.32, radius + 0.36, 64).rotateX(-Math.PI / 2),
    haloMat
  );
  halo.position.y = 0.004;
  halo.renderOrder = 0;

  const track = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.10, radius + 0.10, 64).rotateX(-Math.PI / 2),
    trackMat
  );
  track.position.y = 0.016;
  track.renderOrder = 1;

  const inner = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.42, radius - 0.36, 64).rotateX(-Math.PI / 2),
    innerMat
  );
  inner.position.y = 0.010;
  inner.renderOrder = 1;

  g.add(halo, track, inner);

  // Keep the degree marks clear of the four physical grips.
  // All twenty marks share one immutable mesh and one draw call.
  const marks = [];
  const indices = [];
  for (let i = 0; i < 24; i++) {
    if (i % 6 === 3) continue;
    const a = i * Math.PI / 12;
    const x = Math.cos(a), z = Math.sin(a);
    const n = marks.length / 3;
    for (const r of [radius - .325, radius - .115]) {
      for (const t of [-.0225, .0225]) marks.push(r*x - t*z, .022, r*z + t*x);
    }
    indices.push(n, n+1, n+2, n+1, n+3, n+2);
  }
  const ticks = new THREE.BufferGeometry();
  ticks.setAttribute('position', new THREE.Float32BufferAttribute(marks, 3));
  ticks.setIndex(indices);
  const tickMesh = new THREE.Mesh(ticks, tickMat);
  tickMesh.renderOrder = 1;
  g.add(tickMesh);

  // 4 curved directional rotation arcs midway between cardinal detents (at i * π/2)
  const arcSpan = (34 * Math.PI) / 180;
  const arcRadius = radius + 0.30;
  const arcGeo = new THREE.RingGeometry(arcRadius - 0.045, arcRadius + 0.045, 24, 1, -arcSpan / 2, arcSpan).rotateX(-Math.PI / 2);
  const arrowGeo = new THREE.CircleGeometry(0.11, 3).rotateX(-Math.PI / 2);

  for (let i = 0; i < 4; i++) {
    const midA = (i * Math.PI) / 2;
    const arcGroup = new THREE.Group();
    arcGroup.position.y = 0.026;
    arcGroup.rotation.y = -midA;

    const arcMesh = new THREE.Mesh(arcGeo, arcMat);
    arcMesh.renderOrder = 1;
    arcGroup.add(arcMesh);

    for (const sign of [-1, 1]) {
      const tipA = sign * (arcSpan / 2);
      const tip = new THREE.Mesh(arrowGeo, arcMat);
      tip.position.set(Math.cos(tipA) * arcRadius, 0.003, Math.sin(tipA) * arcRadius);
      tip.rotation.y = -tipA + (sign > 0 ? -Math.PI / 2 : Math.PI / 2);
      tip.renderOrder = 1;
      arcGroup.add(tip);
    }
    g.add(arcGroup);
  }

  return g;
}

/** Inlaid golden diamond marker denoting a non-Euclidean optical seam endpoint. */
export function opticalMarker({ color = 0xffd54f, accent = 0xfff5d6 } = {}) {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 4).rotateX(-Math.PI / 2), ringMat);
  ring.position.y = 0.009;
  ring.renderOrder = 1;
  g.add(ring);

  const innerMat = new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.98, depthWrite: false });
  const inner = new THREE.Mesh(new THREE.CircleGeometry(0.09, 4).rotateX(-Math.PI / 2), innerMat);
  inner.position.y = 0.016;
  inner.renderOrder = 3;
  g.add(inner);

  const studGeo = new THREE.CircleGeometry(0.032, 8).rotateX(-Math.PI / 2);
  for (const [sx, sz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]]) {
    const stud = new THREE.Mesh(studGeo, ringMat);
    stud.position.set(sx, 0.012, sz);
    stud.renderOrder = 2;
    g.add(stud);
  }
  return g;
}
