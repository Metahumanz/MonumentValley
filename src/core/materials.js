// Monument Valley — Flat Shading Material System
//
// Every surface is drawn with a single, unlit, world-space flat tone:
//   • +Y faces  -> highlight
//   • +X faces  -> lit side
//   • +Z faces  -> shade side
//   • -Y faces  -> core shadow
// A gentle vertical gradient fakes ambient occlusion toward the base of the
// architecture, and an optional depth haze mixes toward the sky colour.
//
// Because the tone depends on the WORLD normal, rotating / moving mechanisms
// stay correctly lit without any CPU-side bookkeeping.

const shared = {
  uCamPos: { value: new THREE.Vector3() },
  uCamDirXZ: { value: new THREE.Vector2(1, 1) },
  uCamRightXZ: { value: new THREE.Vector2(1, -1) },
  uFogColor: { value: new THREE.Color(0xffffff) },
  uFogNear: { value: 64.0 },
  uFogFar: { value: 120.0 },
  uFogAmount: { value: 0.0 },
  uTime: { value: 0.0 }
};

export function updateSharedTime(t) {
  shared.uTime.value = t;
}

export function updateCameraPosition(camera) {
  shared.uCamPos.value.copy(camera.position);
}

export function updateCameraBasis(dirX, dirZ, rightX, rightZ) {
  shared.uCamDirXZ.value.set(dirX, dirZ);
  shared.uCamRightXZ.value.set(rightX, rightZ);
}

export function getSharedAtmosphere() {
  return { uFogColor: shared.uFogColor, uFogAmount:shared.uFogAmount };
}

export function setAtmosphere({ color, near, far, amount } = {}) {
  if (color !== undefined) shared.uFogColor.value.set(color);
  if (near !== undefined) shared.uFogNear.value = near;
  if (far !== undefined) shared.uFogFar.value = far;
  if (amount !== undefined) shared.uFogAmount.value = amount;
}

const VERT = /* glsl */`
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vDepth;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 vp = viewMatrix * wp;
    vDepth = -vp.z;
    gl_Position = projectionMatrix * vp;
  }
`;

const FRAG = /* glsl */`
  uniform vec3 uTop;
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform vec3 uCore;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uFogAmount;
  uniform float uAoBase;
  uniform float uAoHeight;
  uniform float uAoStrength;
  uniform float uDetail;
  uniform float uMasonry;
  uniform vec2 uCamDirXZ;
  uniform vec2 uCamRightXZ;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  varying float vDepth;

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 ax = abs(n);
    vec3 col;
    if (ax.y >= ax.x && ax.y >= ax.z) {
      col = n.y > 0.0 ? uTop : uCore;
    } else {
      vec2 horiz = ax.x >= ax.z ? vec2(sign(n.x), 0.0) : vec2(0.0, sign(n.z));
      col = dot(horiz, uCamRightXZ) >= 0.0 ? uLit : uShade;
    }

    // Architectural stone paving, inlaid tile frames, and ashlar course lines
    // (100% invariant across integer +k*(1,1,1) optical illusion seams!)
    if (uDetail > 0.5) {
      if (ax.y >= ax.x && ax.y >= ax.z && n.y > 0.0) {
        vec2 tileUv = abs(fract(vWorldPos.xz + 0.5) - 0.5);
        float edgeDist = max(tileUv.x, tileUv.y);
        float seam = smoothstep(0.465, 0.496, edgeDist);
        float inlay = smoothstep(0.36, 0.38, edgeDist) * (1.0 - smoothstep(0.39, 0.41, edgeDist));
        col *= 1.0 - seam * 0.068;
        col = mix(col, min(col * 1.045, vec3(1.0)), inlay * 0.65);
      } else if (ax.y < 0.5) {
        float cy = fract(vWorldPos.y);
        float courseLine = 1.0 - smoothstep(0.0, 0.032, min(cy, 1.0 - cy));
        float topRim = smoothstep(0.90, 0.99, cy);
        col *= 1.0 - courseLine * 0.035;
        // Repeat once per world unit so optical joins share the same ornament.
        if (uMasonry > 0.5) {
          float along = ax.x >= ax.z ? vWorldPos.z : vWorldPos.x;
          float x = abs(fract(along + 0.5) - 0.5);
          float relief;
          if (uMasonry < 1.5) {
            // Recessed rectangular sandstone panels.
            relief = max(x - 0.39, abs(cy - 0.5) - 0.37);
          } else if (uMasonry < 2.5) {
            // Scalloped lintels.
            relief = length(vec2(x, max(cy - 0.42, 0.0))) - 0.38;
          } else {
            // Diamond frieze beneath the cornice.
            relief = x + abs(cy - 0.72) - 0.14;
          }
          float aa = clamp(fwidth(relief), 0.018, 0.18);
          float line = (1.0 - smoothstep(0.0, aa, abs(relief))) * min(1.0, 0.036 / aa);
          col = mix(col, uCore, line * 0.36);
          col = mix(col, uTop, 0.085 * smoothstep(0.82, 0.92, cy));
        }
        col = mix(col, min(col * 1.05, vec3(1.0)), topRim * 0.35);
      }
      // Ultra-subtle screen-printed gouache / sandstone paper grain
      float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
      col *= 0.990 + grain * 0.020;
    }

    // Screen-ray-invariant vertical ambient-occlusion gradient so isometric
    // optical-illusion seams (offset along (sx, 1, sz)) have zero colour delta.
    float isoY = vWorldPos.y - 0.5 * (uCamDirXZ.x * vWorldPos.x + uCamDirXZ.y * vWorldPos.z);
    float h = clamp((isoY - uAoBase) / max(uAoHeight, 0.001), 0.0, 1.0);
    col *= mix(1.0 - uAoStrength, 1.0, h * h * (3.0 - 2.0 * h));

    // Atmospheric depth haze
    float f = smoothstep(uFogNear, uFogFar, vDepth) * uFogAmount;
    col = mix(col, uFogColor, f);

    gl_FragColor = vec4(col, 1.0);
  }
`;

/**
 * Build a 4-tone palette from a single base colour.
 * Returns { top, lit, shade, core, hex } plus a factory for the material.
 */
export function makePalette(baseHex, opts = {}) {
  const base = new THREE.Color(baseHex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);

  const shift = (dl, ds = 0) => {
    const c = base.clone();
    const h2 = { h: hsl.h, s: THREE.MathUtils.clamp(hsl.s + ds, 0, 1), l: THREE.MathUtils.clamp(hsl.l + dl, 0, 1) };
    c.setHSL(h2.h, h2.s, h2.l);
    return c;
  };

  const pal = {
    masonry: opts.masonry,
    top: opts.top !== undefined ? new THREE.Color(opts.top) : shift(0.17, -0.06),
    lit: opts.lit !== undefined ? new THREE.Color(opts.lit) : shift(0.03, -0.02),
    shade: opts.shade !== undefined ? new THREE.Color(opts.shade) : shift(-0.13, 0.03),
    core: opts.core !== undefined ? new THREE.Color(opts.core) : shift(-0.24, 0.02),
    aoBase: opts.aoBase !== undefined ? opts.aoBase : -4.0,
    aoHeight: opts.aoHeight !== undefined ? opts.aoHeight : 6.0,
    aoStrength: opts.aoStrength !== undefined ? opts.aoStrength : 0.12,
    plain: !!opts.plain
  };

  pal.material = new THREE.ShaderMaterial({
    extensions: { derivatives: true },
    uniforms: {
      uTop: { value: pal.top },
      uLit: { value: pal.lit },
      uShade: { value: pal.shade },
      uCore: { value: pal.core },
      uAoBase: { value: pal.aoBase },
      uAoHeight: { value: pal.aoHeight },
      uAoStrength: { value: pal.aoStrength },
      uMasonry: { value: ({ sandstone: 1, tide: 2, star: 3 })[opts.masonry] || 0 },
      uDetail: { value: pal.plain ? 0.0 : 1.0 },
      uCamPos: shared.uCamPos,
      uCamDirXZ: shared.uCamDirXZ,
      uCamRightXZ: shared.uCamRightXZ,
      uFogColor: shared.uFogColor,
      uFogNear: shared.uFogNear,
      uFogFar: shared.uFogFar,
      uFogAmount: shared.uFogAmount
    },
    vertexShader: VERT,
    fragmentShader: FRAG
  });

  // Convenience aliases used when composing multi-material objects.
  pal.matTop = pal.material;
  pal.matLit = pal.material;
  pal.matShade = pal.material;
  return pal;
}

/** Convert any geometry to flat (per-face) normals so carved shapes stay crisp. */
export function facet(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  return g;
}

/** Fresh mesh bound to a palette's flat material. */
export function meshOf(geometry, palette, opts = {}) {
  const mat = opts.material || palette.material;
  const m = new THREE.Mesh(opts.flat === false ? geometry : facet(geometry), mat);
  m.matrixAutoUpdate = true;
  return m;
}

/** Unlit helper material (water, glows, decals…). */
export function basicMaterial(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opts.transparent || false,
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side || THREE.FrontSide,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : true,
    blending: opts.blending || THREE.NormalBlending
  });
}
