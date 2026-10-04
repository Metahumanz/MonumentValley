// Architectural low-poly components in the iconic Monument Valley style

export function createBlock(width = 1, height = 1, depth = 1, color = 0xe0d6c8, topColor = null) {
  const group = new THREE.Group();
  
  // Base geometry
  const geom = new THREE.BoxGeometry(width, height, depth);
  
  let mat;
  if (topColor) {
    // Multi-material: top face has distinct accent
    // Box materials order: +X, -X, +Y, -Y, +Z, -Z
    const sideMat = new THREE.MeshLambertMaterial({ color: color, flatShading: true });
    const topMat = new THREE.MeshLambertMaterial({ color: topColor, flatShading: true });
    mat = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
  } else {
    mat = new THREE.MeshLambertMaterial({ color: color, flatShading: true });
  }

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  return group;
}

// Walkable surface tile with optional inlay border
export function createWalkTile(x, y, z, id, baseColor = 0xded1c1, surfaceColor = 0xfffcf5) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isTile: true, tileId: id, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Main block
  const blockGeom = new THREE.BoxGeometry(1, 1, 1);
  const sideMat = new THREE.MeshLambertMaterial({ color: baseColor, flatShading: true });
  const topMat = new THREE.MeshLambertMaterial({ color: surfaceColor, flatShading: true });
  const mats = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

  const blockMesh = new THREE.Mesh(blockGeom, mats);
  blockMesh.castShadow = true;
  blockMesh.receiveShadow = true;
  blockMesh.userData = { parentTile: group };
  group.add(blockMesh);

  // Subtle inlay square on top for that delicate Monument Valley detailing
  const inlayGeom = new THREE.PlaneGeometry(0.72, 0.72);
  const inlayMat = new THREE.MeshBasicMaterial({ 
    color: baseColor, 
    transparent: true, 
    opacity: 0.22,
    depthWrite: false 
  });
  const inlay = new THREE.Mesh(inlayGeom, inlayMat);
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.502;
  group.add(inlay);

  return group;
}

// 1-unit rise stairs (oriented along +X or +Z)
export function createStairs(x, y, z, direction = 'X+', steps = 3, color = 0xded1c1, topColor = 0xfffcf5) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const stepHeight = 1 / steps;
  const stepDepth = 1 / steps;

  for (let i = 0; i < steps; i++) {
    const w = direction === 'X+' || direction === 'X-' ? stepDepth : 1;
    const h = stepHeight * (i + 1);
    const d = direction === 'Z+' || direction === 'Z-' ? stepDepth : 1;

    const geom = new THREE.BoxGeometry(w, h, d);
    const sideMat = new THREE.MeshLambertMaterial({ color: color, flatShading: true });
    const stepTopMat = new THREE.MeshLambertMaterial({ color: topColor, flatShading: true });
    const mats = [sideMat, sideMat, stepTopMat, sideMat, sideMat, sideMat];

    const mesh = new THREE.Mesh(geom, mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Positioning based on direction
    let offsetX = 0;
    let offsetZ = 0;
    const offsetY = -0.5 + h / 2;

    if (direction === 'X+') {
      offsetX = -0.5 + (i + 0.5) * stepDepth;
    } else if (direction === 'X-') {
      offsetX = 0.5 - (i + 0.5) * stepDepth;
    } else if (direction === 'Z+') {
      offsetZ = -0.5 + (i + 0.5) * stepDepth;
    } else if (direction === 'Z-') {
      offsetZ = 0.5 - (i + 0.5) * stepDepth;
    }

    mesh.position.set(offsetX, offsetY, offsetZ);
    group.add(mesh);
  }

  return group;
}

// Column / Pillar
export function createPillar(height = 3, radius = 0.25, color = 0xc8b8a6) {
  const group = new THREE.Group();
  
  // Octagonal cylinder (classic low-poly look)
  const geom = new THREE.CylinderGeometry(radius, radius, height, 8);
  const mat = new THREE.MeshLambertMaterial({ color: color, flatShading: true });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Capital / Base rings
  const ringGeom = new THREE.BoxGeometry(radius * 2.6, 0.2, radius * 2.6);
  const baseMesh = new THREE.Mesh(ringGeom, mat);
  baseMesh.position.y = -height / 2 + 0.1;
  group.add(baseMesh);

  const topMesh = new THREE.Mesh(ringGeom, mat);
  topMesh.position.y = height / 2 - 0.1;
  group.add(topMesh);

  return group;
}

// Archway
export function createArch(width = 2, height = 3, depth = 1, color = 0xded1c1) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: color, flatShading: true });

  // Left pillar
  const pillarW = 0.35;
  const leftGeom = new THREE.BoxGeometry(pillarW, height, depth);
  const left = new THREE.Mesh(leftGeom, mat);
  left.position.x = -width / 2 + pillarW / 2;
  left.castShadow = true;
  left.receiveShadow = true;
  group.add(left);

  // Right pillar
  const right = left.clone();
  right.position.x = width / 2 - pillarW / 2;
  group.add(right);

  // Top lintel / arch curve
  const topGeom = new THREE.BoxGeometry(width, 0.4, depth);
  const topMesh = new THREE.Mesh(topGeom, mat);
  topMesh.position.y = height / 2 + 0.2;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  return group;
}

// Monument Valley Onion Dome / Minaret Finial
export function createDome(radius = 0.6, height = 1.2, color = 0xffab91) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: color, flatShading: true });

  // Lower hemisphere / cylinder
  const baseGeom = new THREE.CylinderGeometry(radius, radius * 0.9, height * 0.4, 8);
  const base = new THREE.Mesh(baseGeom, mat);
  base.position.y = height * 0.2;
  group.add(base);

  // Middle swelling dome
  const domeGeom = new THREE.ConeGeometry(radius * 1.05, height * 0.7, 8);
  const dome = new THREE.Mesh(domeGeom, mat);
  dome.position.y = height * 0.65;
  group.add(dome);

  // Golden spire tip
  const spireMat = new THREE.MeshLambertMaterial({ color: 0xffd54f, flatShading: true });
  const spireGeom = new THREE.CylinderGeometry(0.04, 0.1, 0.5, 6);
  const spire = new THREE.Mesh(spireGeom, spireMat);
  spire.position.y = height + 0.2;
  group.add(spire);

  const sphereGeom = new THREE.SphereGeometry(0.12, 8, 8);
  const sphere = new THREE.Mesh(sphereGeom, spireMat);
  sphere.position.y = height + 0.45;
  group.add(sphere);

  return group;
}

// Goal Pedestal with Sacred Geometry Artifact
export function createGoal(x, y, z, id = 'goal', accentColor = 0xffca28) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isGoal: true, isTile: true, tileId: id, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Base tile
  const tile = createWalkTile(0, 0, 0, id, 0xd0c4b4, 0xfffcf5);
  group.add(tile);

  // Glowing sacred geometry ring on floor
  const ringGeom = new THREE.RingGeometry(0.25, 0.38, 16);
  const ringMat = new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeom, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.51;
  group.add(ring);

  // Floating Sacred Geometry polyhedral crown
  const artifactGroup = new THREE.Group();
  artifactGroup.position.set(0, 1.4, 0);

  const octaGeom = new THREE.OctahedronGeometry(0.3, 0);
  const octaMat = new THREE.MeshLambertMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 0.35, flatShading: true });
  const artifact = new THREE.Mesh(octaGeom, octaMat);
  artifactGroup.add(artifact);

  // Outer wireframe dodecahedron
  const wireGeom = new THREE.IcosahedronGeometry(0.45, 0);
  const wireMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.6 });
  const wireMesh = new THREE.Mesh(wireGeom, wireMat);
  artifactGroup.add(wireMesh);

  group.add(artifactGroup);
  group.userData.artifactGroup = artifactGroup;

  return group;
}

// Pressure Switch Button
export function createButton(x, y, z, id = 'button', buttonColor = 0xff5252, rimColor = 0xdcd0c0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isButton: true, isTile: true, tileId: id, isPressed: false, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Rim base
  const baseGeom = new THREE.BoxGeometry(1, 1, 1);
  const baseMat = new THREE.MeshLambertMaterial({ color: rimColor, flatShading: true });
  const baseMesh = new THREE.Mesh(baseGeom, baseMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Depressible cylinder pad
  const padGeom = new THREE.CylinderGeometry(0.32, 0.35, 0.12, 12);
  const padMat = new THREE.MeshLambertMaterial({ color: buttonColor, flatShading: true });
  const pad = new THREE.Mesh(padGeom, padMat);
  pad.position.y = 0.52;
  group.add(pad);
  group.userData.padMesh = pad;

  return group;
}

// Rotator Crank / Handle with Pegs
export function createRotatorWheel(pegs = 3, radius = 0.6, pegColor = 0xd7ccc8, handleColor = 0x8d6e63) {
  const wheelGroup = new THREE.Group();

  // Central hub
  const hubGeom = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12);
  const hubMat = new THREE.MeshLambertMaterial({ color: handleColor, flatShading: true });
  const hub = new THREE.Mesh(hubGeom, hubMat);
  hub.rotation.x = Math.PI / 2;
  wheelGroup.add(hub);

  // Spokes & Pegs
  for (let i = 0; i < pegs; i++) {
    const angle = (i * 2 * Math.PI) / pegs;
    const spokeLen = radius;
    
    // Spoke
    const spokeGeom = new THREE.BoxGeometry(0.08, spokeLen, 0.1);
    const spokeMesh = new THREE.Mesh(spokeGeom, hubMat);
    spokeMesh.position.set(Math.cos(angle) * (spokeLen / 2), Math.sin(angle) * (spokeLen / 2), 0);
    spokeMesh.rotation.z = angle - Math.PI / 2;
    wheelGroup.add(spokeMesh);

    // Peg handle knob
    const pegGeom = new THREE.CylinderGeometry(0.1, 0.08, 0.4, 8);
    const pegMat = new THREE.MeshLambertMaterial({ color: pegColor, flatShading: true });
    const peg = new THREE.Mesh(pegGeom, pegMat);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.2);
    peg.userData = { isHandlePeg: true };
    wheelGroup.add(peg);
  }

  wheelGroup.userData = { isRotatorWheel: true };
  return wheelGroup;
}
