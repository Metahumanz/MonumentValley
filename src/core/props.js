// Decoration library — the pieces that turn a grid of boxes into a monument.
// Everything here returns a THREE.Object3D built around the origin, with its
// footprint contained inside the caller-declared bounding box.

import { facet } from './materials.js';
import { DIRS } from './builder.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function solid(geometry, palette) {
  return new THREE.Mesh(facet(geometry), palette.material);
}

/* ------------------------------------------------------------------ domes */

/** Onion dome with a drum, a swelling cap and a gold finial. */
export function dome({ radius = 0.7, height = 1.5, body = 0x000000, bodyPal = null, gold = 0xffd54f } = {}) {
  const g = new THREE.Group();
  const pal = bodyPal || { material: new THREE.MeshBasicMaterial({ color: body }) };
  const goldMat = new THREE.MeshBasicMaterial({ color: gold });

  const drum = solid(new THREE.CylinderGeometry(radius * 0.92, radius * 0.98, height * 0.3, 12), pal);
  drum.position.y = height * 0.15;
  g.add(drum);

  const cap = solid(new THREE.SphereGeometry(radius, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), pal);
  cap.scale.y = height * 0.62 / radius;
  cap.position.y = height * 0.3;
  g.add(cap);

  const collar = solid(new THREE.CylinderGeometry(radius * 0.98, radius * 1.02, height * 0.08, 12), pal);
  collar.position.y = height * 0.32;
  g.add(collar);

  const finial = solid(new THREE.CylinderGeometry(0.035, 0.06, height * 0.34, 6), { material: goldMat });
  finial.position.y = height * 0.3 + height * 0.62 * 0.85 + height * 0.1;
  g.add(finial);

  const orb = solid(new THREE.SphereGeometry(0.075, 8, 8), { material: goldMat });
  orb.position.y = finial.position.y + height * 0.24;
  g.add(orb);
  return g;
}

/** Pointed minaret spire (a tapered cone with a globe and a crescent-less tip). */
export function minaret({ height = 1.6, radius = 0.26, pal, gold = 0xffd54f }) {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshBasicMaterial({ color: gold });
  const shaft = solid(new THREE.CylinderGeometry(radius * 0.55, radius, height, 8), pal);
  shaft.position.y = height / 2;
  g.add(shaft);
  const orb = solid(new THREE.SphereGeometry(radius * 0.7, 8, 8), { material: goldMat });
  orb.position.y = height + radius * 0.6;
  g.add(orb);
  const tip = solid(new THREE.ConeGeometry(radius * 0.22, radius * 1.6, 6), { material: goldMat });
  tip.position.y = height + radius * 1.6;
  g.add(tip);
  return g;
}

/* ------------------------------------------------------------------ arches */

/**
 * A masonry arch ring that the walkway passes through.
 * `span` is the distance between the two leg centres, `spring` the height of
 * the springing line. Total height = spring + span/2 + thick/2 and the
 * footprint is exactly (span + thick) wide.
 */
export function arch({ span = 2.0, spring = 0.85, thick = 0.34, depth = 0.42, pal }) {
  const r = span / 2;
  const R = r + thick / 2;
  const ri = Math.max(0.06, r - thick / 2);
  const totalH = spring + R;

  const shape = new THREE.Shape();
  shape.moveTo(-R, 0);
  shape.lineTo(-R, spring);
  shape.absarc(0, spring, R, Math.PI, 0, true);
  shape.lineTo(R, 0);
  shape.lineTo(R - 0.0001, 0);

  const hole = new THREE.Path();
  hole.moveTo(-ri, 0.02);
  hole.lineTo(-ri, spring);
  hole.absarc(0, spring, ri, Math.PI, 0, true);
  hole.lineTo(ri, 0.02);
  hole.lineTo(ri - 0.0001, 0.02);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 20 });
  geom.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(facet(geom), pal.material);
  mesh.userData.archSize = { width: 2 * R, height: totalH, depth };
  return mesh;
}

/** Blind arch / niche carved as a recess on a wall face (pure decoration, flat). */
export function archNiche({ width = 0.7, height = 1.1, pal, face = 'z+', tone = 0.22 }) {
  const r = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, height - r);
  shape.absarc(0, height - r, r, Math.PI, 0, true);
  shape.lineTo(r, 0);
  shape.lineTo(r - 0.0001, 0);
  const geom = new THREE.ShapeGeometry(shape, 18);
  const mat = new THREE.MeshBasicMaterial({
    color: pal.core.clone().multiplyScalar(1 - tone),
    transparent: true,
    opacity: 0.9
  });
  const m = new THREE.Mesh(geom, mat);
  if (face === 'z+') m.position.z = 0.006;
  else if (face === 'z-') { m.rotation.y = Math.PI; m.position.z = -0.006; }
  else if (face === 'x+') { m.rotation.y = Math.PI / 2; m.position.x = 0.006; }
  else if (face === 'x-') { m.rotation.y = -Math.PI / 2; m.position.x = -0.006; }
  return m;
}

/* --------------------------------------------------------------- furniture */

/** Column with base and capital. */
export function pillar({ height = 2, radius = 0.22, pal, plinth = true }) {
  const g = new THREE.Group();
  const shaft = solid(new THREE.CylinderGeometry(radius, radius * 1.06, height, 10), pal);
  shaft.position.y = height / 2;
  g.add(shaft);
  if (plinth) {
    const cap = solid(new THREE.BoxGeometry(radius * 2.9, 0.16, radius * 2.9), pal);
    cap.position.y = height - 0.08;
    g.add(cap);
    const base = solid(new THREE.BoxGeometry(radius * 3.1, 0.2, radius * 3.1), pal);
    base.position.y = 0.1;
    g.add(base);
  }
  return g;
}

/** Stone lantern / brazier that glows. */
export function lantern({ color = 0xffca28, post = 0.7, scale = 1 }) {
  const g = new THREE.Group();
  const dark = new THREE.MeshBasicMaterial({ color: 0x3b3230 });
  const glow = new THREE.MeshBasicMaterial({ color });
  const stem = new THREE.Mesh(facet(new THREE.CylinderGeometry(0.045, 0.06, post, 6)), dark);
  stem.position.y = post / 2;
  g.add(stem);
  const body = new THREE.Mesh(facet(new THREE.OctahedronGeometry(0.16 * scale, 0)), glow);
  body.position.y = post + 0.18 * scale;
  g.add(body);
  const hood = new THREE.Mesh(facet(new THREE.ConeGeometry(0.2 * scale, 0.16, 6)), dark);
  hood.position.y = post + 0.34 * scale;
  g.add(hood);
  g.userData.glow = body;
  return g;
}

/** Stylised cypress / juniper tree. */
export function cypress({ height = 1.5, color = 0x4e7a5e, trunkColor = 0x6d4c41 }) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.06, 0.09, height * 0.28, 6)),
    new THREE.MeshBasicMaterial({ color: trunkColor })
  );
  trunk.position.y = height * 0.14;
  g.add(trunk);
  const leafMat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < 3; i++) {
    const s = 1 - i * 0.28;
    const cone = new THREE.Mesh(facet(new THREE.ConeGeometry(0.3 * s, height * 0.45, 7)), leafMat);
    cone.position.y = height * (0.28 + i * 0.22) + height * 0.2;
    g.add(cone);
  }
  return g;
}

/** Hanging banner / prayer flag on a pole. */
export function banner({ height = 1.6, color = 0xff7043, pal }) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.035, 0.035, height, 6)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x5d4037 })
  );
  pole.position.y = height / 2;
  g.add(pole);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, height * 0.5),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
  );
  cloth.position.set(0.18, height * 0.68, 0);
  g.add(cloth);
  return g;
}

/** Ornate pressure plate: a grounded pedestal carrying a depressible pad. */
export function pressurePlate({ color = 0xff7043, pal }) {
  const g = new THREE.Group();
  g.userData = { isButton: true, pressed: false };
  const ring = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 16)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0xbcaaa4 })
  );
  ring.position.y = 0.04;
  g.add(ring);
  const pad = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.33, 0.35, 0.1, 16)),
    new THREE.MeshBasicMaterial({ color })
  );
  pad.position.y = 0.1;
  g.add(pad);
  g.userData.pad = pad;
  return g;
}

/** Goal altar: paved dais, glowing ring and a floating sacred-geometry gem. */
export function goalAltar({ gem = 0xffd54f, pal, halo = 0xffffff }) {
  const g = new THREE.Group();
  g.userData = { isGoal: true };

  const dais = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.46, 0.5, 0.12, 16)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0xbfaea4 })
  );
  dais.position.y = 0.06;
  g.add(dais);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.36, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: gem, side: THREE.DoubleSide, transparent: true, opacity: 0.95 })
  );
  ring.position.y = 0.125;
  g.add(ring);

  const swing = new THREE.Group();
  swing.position.y = 1.05;
  g.add(swing);

  const core = new THREE.Mesh(
    facet(new THREE.OctahedronGeometry(0.26, 0)),
    new THREE.MeshBasicMaterial({ color: gem })
  );
  swing.add(core);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 0),
    new THREE.MeshBasicMaterial({ color: halo, wireframe: true, transparent: true, opacity: 0.65 })
  );
  swing.add(shell);

  const shardMat = new THREE.MeshBasicMaterial({ color: gem, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 3; i++) {
    const shard = new THREE.Mesh(facet(new THREE.TetrahedronGeometry(0.1, 0)), shardMat);
    const a = (i / 3) * Math.PI * 2;
    shard.position.set(Math.cos(a) * 0.55, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.55);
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
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vWorld;
  void main(){
    float w1 = sin(vWorld.x * 1.15 + uTime * 0.55);
    float w2 = sin(vWorld.z * 0.95 - uTime * 0.42);
    float w3 = sin((vWorld.x + vWorld.z) * 0.6 + uTime * 0.3);
    float ripple = (w1 + w2 + w3) / 3.0;
    float band = smoothstep(0.15, 0.9, ripple);
    vec3 col = mix(uDeep, uShallow, band * 0.55 + 0.15);
    float d = length(vWorld.xz) * 0.06;
    col = mix(col, uShallow, clamp(d, 0.0, 0.35));
    gl_FragColor = vec4(col, uOpacity);
  }
`;

export function water({ size = 30, deep = 0x2f9c96, shallow = 0x8fe2d8, opacity = 0.92, timeUniform }) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color(deep) },
      uShallow: { value: new THREE.Color(shallow) },
      uTime: timeUniform || { value: 0 },
      uOpacity: { value: opacity }
    },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    // Kept opaque on purpose: an opaque water plane hides everything below the
    // waterline (sunken mechanisms, rock skirts) the way real water does.
    transparent: false,
    depthWrite: true
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  mesh.renderOrder = -1;
  return mesh;
}

/* ------------------------------------------------------------- mechanism */

/** A solid walkable girder tile used by rotating arms, elevators and rafts. */
export function girder({ pal, thickness = 0.7, w = 1, d = 1, inlay = true }) {
  const g = new THREE.Group();
  const geom = new THREE.BoxGeometry(w, thickness, d);
  geom.translate(0, -thickness / 2, 0);
  g.add(new THREE.Mesh(facet(geom), pal.material));

  if (inlay) {
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.72, d * 0.72).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: pal.top, transparent: true, opacity: 0.85 })
    );
    frame.position.y = 0.004;
    g.add(frame);
  }
  return g;
}

/** Brass control dial: the thing the player actually grabs. */
export function dial({ radius = 0.42, dialColor = 0xa1664b, trimColor = 0xffd54f, spokes = 3 }) {
  const g = new THREE.Group();
  g.userData = { isHandle: true };

  const plate = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(radius, radius, 0.1, 24)),
    new THREE.MeshBasicMaterial({ color: dialColor })
  );
  plate.rotation.x = Math.PI / 2;
  g.add(plate);

  const trim = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.82, radius * 0.98, 28),
    new THREE.MeshBasicMaterial({ color: trimColor, side: THREE.DoubleSide })
  );
  trim.position.z = 0.056;
  g.add(trim);

  const hub = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, 0.14, 12)),
    new THREE.MeshBasicMaterial({ color: trimColor })
  );
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.05;
  g.add(hub);

  const spokeMat = new THREE.MeshBasicMaterial({ color: trimColor });
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const spoke = new THREE.Mesh(facet(new THREE.BoxGeometry(radius * 0.44, 0.07, 0.07)), spokeMat);
    spoke.position.set(Math.cos(a) * radius * 0.5, Math.sin(a) * radius * 0.5, 0.07);
    spoke.rotation.z = a;
    g.add(spoke);
  }
  // A visible notch so the player can read the dial's rotation.
  const notch = new THREE.Mesh(
    facet(new THREE.BoxGeometry(0.09, radius * 0.5, 0.05)),
    new THREE.MeshBasicMaterial({ color: 0x33261f })
  );
  notch.position.set(0, radius * 0.62, 0.09);
  g.add(notch);
  return g;
}

/** Slider handle: chunky grip the player drags along a rail. */
export function sliderHandle({ pal, color = 0xffd54f }) {
  const g = new THREE.Group();
  g.userData = { isHandle: true };
  const body = new THREE.Mesh(
    facet(new THREE.BoxGeometry(0.3, 0.34, 0.3)),
    new THREE.MeshBasicMaterial({ color: pal ? pal.shade.getHex() : 0x8d6e63 })
  );
  g.add(body);
  const grip = new THREE.Mesh(
    facet(new THREE.CylinderGeometry(0.055, 0.055, 0.44, 8).rotateZ(Math.PI / 2)),
    new THREE.MeshBasicMaterial({ color })
  );
  grip.position.y = 0.19;
  g.add(grip);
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
