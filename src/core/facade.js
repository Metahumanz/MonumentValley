// Local +Z faces out. All cuts stay inside the original unit column so
// adjoining roofs, walk surfaces and moving decks keep their clearances.
export function facadeMaterial(palette) {
  const { uCamRightXZ, uTop, uLit, uShade, uCore, uAoBase, uAoHeight, uAoStrength, uCamDirXZ } = palette.material.uniforms;
  const material = new THREE.ShaderMaterial({
    uniforms: { uCamRightXZ, uTop, uLit, uShade, uCore, uAoBase, uAoHeight, uAoStrength, uCamDirXZ },
    vertexShader: `
      varying vec3 wall, world;
      varying vec2 carving;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        wall = mat3(modelMatrix) * normal;
        carving = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform vec3 uTop, uLit, uShade, uCore;
      uniform vec2 uCamRightXZ, uCamDirXZ;
      uniform float uAoBase, uAoHeight, uAoStrength;
      varying vec3 wall, world;
      varying vec2 carving;
      void main() {
        float tone = carving.x;
        float below = carving.y;
        vec3 stone = dot(wall.xz, uCamRightXZ) >= 0. ? uLit : uShade;
        vec3 col = mix(stone, uTop, max(tone, 0.));
        col = mix(col, uCore, clamp(-tone, 0., 1.));
        col *= 1. - max(0., -tone - 1.);
        // Cast shadow directly under the lip, then a softer penumbra.
        float shade = smoothstep(.115,.145,below) * (1. - smoothstep(.18,.41,below));
        col *= 1. - .22 * shade;
        float isoY = world.y - .5 * dot(uCamDirXZ, world.xz);
        col *= mix(1. - uAoStrength, 1., smoothstep(uAoBase,uAoBase+uAoHeight,isoY));
        gl_FragColor = vec4(col, 1.);
      }`
  });
  material.userData.carved = true;
  return material;
}

function rect(x, y, w, h) {
  return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
}

function arch(r, base, style, lift) {
  const points = [[-r,base],[r,base]];
  const segments = style === 'star' ? 2 : 12;
  for (let i = 0; i <= segments; i++) {
    const a = Math.PI * i / segments;
    const y = style === 'star' ? 1 - Math.abs(Math.cos(a)) : Math.sin(a);
    points.push([r * Math.cos(a), -0.98 + lift + r * y]);
  }
  return points;
}

export function carvedWall(height, style, visible = height) {
  const positions = [], indices = [], uv = [];
  // UV holds the bevel tone and depth below the roof, preserved by batching.
  function loop(points, depth, tone) {
    const start = positions.length / 3;
    for (const [x,y] of points) {
      positions.push(x,y,-depth);
      uv.push(tone,-y);
    }
    return start;
  }
  function face(outline, holes, depth, tone) {
    const start = loop(outline, depth, tone);
    for (const hole of holes) loop(hole, depth, tone);
    // Shear only the triangulation plane so the two level groove sills
    // cannot merge into one long edge with T-junctions at the corners.
    const vectors = points => points.map(([x,y]) => new THREE.Vector2(x,y + x * 0.1));
    const triangles = THREE.ShapeUtils.triangulateShape(vectors(outline), holes.map(vectors));
    for (const tri of triangles) for (const i of tri) indices.push(start+i);
  }
  function bevel(outer, inner, from, to, light, dark) {
    for (let i = 0; i < outer.length; i++) {
      const j = (i+1) % outer.length;
      const tone = i === 0 ? light : i === 1 ? (light+dark)*0.5 : dark;
      const a = loop([outer[i],outer[j]], from, tone);
      loop([inner[i],inner[j]], to, tone);
      indices.push(a,a+1,a+2, a+2,a+1,a+3);
    }
  }

  const lip = rect(-0.45,-0.215,0.9,0.114);
  const lipBack = rect(-0.415,-0.183,0.83,0.052);
  // Leave a plinth below the sill, including on very low island platforms.
  const lift = THREE.MathUtils.clamp(1.68 - visible, 0, 0.31);
  const rim = arch(0.224,-1.47 + lift,style,lift);
  const jamb = arch(0.165,-1.414 + lift,style,lift);
  const inset = arch(0.138,-1.39 + lift,style,lift);
  const grooves = visible > 2.35
    ? [-0.32,0.245].map(x => rect(x,-visible+0.19,0.075,visible-1.9)) : [];
  const holes = visible >= 1.28 ? [lip,rim,...grooves] : [lip];
  face(rect(-0.5,-height,1,height), holes, 0, 0);
  bevel(lip,lipBack,0,0.032,0.35,-0.68);
  face(lipBack,[],0.032,-0.36);
  if (visible >= 1.28) {
    bevel(rim,jamb,0,0.032,0.62,-0.32);
    bevel(jamb,inset,0.032,0.155,0.28,-0.88);
    face(inset,[],0.155,-1.44);
  }
  for (const groove of grooves) {
    const [x,y] = groove[0];
    const flute = rect(x+0.024,y+0.06,0.027,visible-2.02);
    bevel(groove,flute,0,0.033,0.32,-0.25);
    face(flute,[],0.033,-0.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  // Use the parent wall's lighting across the reveal, including its curved jambs.
  const normals = new Float32Array(positions.length);
  for (let i = 2; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(normals,3));
  return g;
}
