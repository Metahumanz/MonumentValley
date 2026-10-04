// Monument Valley Solid Architectural Geometry Engine
// Zero floating blocks: Every structure is a massive, grounded monolithic palace with solid foundations.

// 3-Tone Isometric Facet Shading Palette Generator
export function createPalette(baseHex, topHex = null, darkHex = null) {
  const baseColor = new THREE.Color(baseHex);
  
  // Top face: bright sunlit highlight
  const topColor = topHex ? new THREE.Color(topHex) : baseColor.clone().offsetHSL(0, -0.06, 0.18);
  // Left face: primary midtone
  const leftColor = baseColor.clone();
  // Right face: deeper ambient shadow
  const rightColor = darkHex ? new THREE.Color(darkHex) : baseColor.clone().offsetHSL(0, 0.05, -0.18);

  const matTop = new THREE.MeshBasicMaterial({ color: topColor });
  const matLeft = new THREE.MeshBasicMaterial({ color: leftColor });
  const matRight = new THREE.MeshBasicMaterial({ color: rightColor });

  // In isometric view looking from (+X, +Y, +Z):
  // +Y is Top face
  // -X and -Z face the left
  // +X and +Z face the right
  const boxMaterials = [
    matRight, // +X
    matLeft,  // -X
    matTop,   // +Y
    matRight, // -Y
    matRight, // +Z
    matLeft   // -Z
  ];

  return {
    top: topColor,
    left: leftColor,
    right: rightColor,
    boxMaterials,
    matTop,
    matLeft,
    matRight
  };
}

// 1. Solid Grounded Walk Tile: Extends all the way down to groundY so NOTHING floats!
export function createGroundedTile(x, y, z, id, palette, groundY = -3.0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isTile: true, tileId: id, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Calculate solid column height from groundY up to top surface (y + 0.5)
  const topY = y + 0.5;
  const colHeight = Math.max(1.0, topY - groundY);
  const localCenterY = 0.5 - colHeight / 2;

  // Solid vertical stone column
  const geom = new THREE.BoxGeometry(1, colHeight, 1);
  const mesh = new THREE.Mesh(geom, palette.boxMaterials);
  mesh.position.set(0, localCenterY, 0);
  mesh.userData = { parentTile: group };
  group.add(mesh);

  // Delicate pavement flagstone inlay on top
  const borderGeom = new THREE.PlaneGeometry(0.78, 0.78);
  const borderMat = new THREE.MeshBasicMaterial({ 
    color: palette.right, 
    transparent: true, 
    opacity: 0.16, 
    depthWrite: false 
  });
  const border = new THREE.Mesh(borderGeom, borderMat);
  border.rotation.x = -Math.PI / 2;
  border.position.set(0, 0.505, 0);
  group.add(border);

  return group;
}

// 2. Solid Bridge Tile (Used ONLY inside rotating/moving mechanisms, with solid beam thickness)
export function createBridgeTile(localX, localY, localZ, id, palette, beamThickness = 0.8) {
  const group = new THREE.Group();
  group.position.set(localX, localY, localZ);
  group.userData = { isTile: true, tileId: id, walkPos: new THREE.Vector3(localX, localY + 0.5, localZ) };

  // Solid girder block
  const geom = new THREE.BoxGeometry(1, beamThickness, 1);
  geom.translate(0, 0.5 - beamThickness / 2, 0); // top is at +0.5
  const mesh = new THREE.Mesh(geom, palette.boxMaterials);
  mesh.userData = { parentTile: group };
  group.add(mesh);

  // Inlay border
  const borderGeom = new THREE.PlaneGeometry(0.78, 0.78);
  const borderMat = new THREE.MeshBasicMaterial({ 
    color: palette.right, 
    transparent: true, 
    opacity: 0.22, 
    depthWrite: false 
  });
  const border = new THREE.Mesh(borderGeom, borderMat);
  border.rotation.x = -Math.PI / 2;
  border.position.set(0, 0.505, 0);
  group.add(border);

  return group;
}

// 3. Solid Grounded Stairs: Steps with solid continuous foundation extending down to groundY
export function createGroundedStairs(x, y, z, direction = 'X+', steps = 3, palette, groundY = -3.0) {
  const group = new THREE.Group();

  const stepHeight = 1 / steps;
  const stepDepth = 1 / steps;
  const baseY = y - 0.5;

  // Solid block underneath the entire stair down to groundY
  const underHeight = Math.max(0.1, baseY - groundY);
  if (underHeight > 0.1) {
    const underGeom = new THREE.BoxGeometry(1, underHeight, 1);
    const underMesh = new THREE.Mesh(underGeom, palette.boxMaterials);
    underMesh.position.set(x, groundY + underHeight / 2, z);
    group.add(underMesh);
  }

  // Individual steps (each solid down to baseY)
  for (let i = 0; i < steps; i++) {
    const w = direction === 'X+' || direction === 'X-' ? stepDepth : 1;
    const h = stepHeight * (i + 1);
    const d = direction === 'Z+' || direction === 'Z-' ? stepDepth : 1;

    const geom = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geom, palette.boxMaterials);

    let offsetX = 0;
    let offsetZ = 0;
    const offsetY = baseY + h / 2;

    if (direction === 'X+') {
      offsetX = x - 0.5 + (i + 0.5) * stepDepth;
      offsetZ = z;
    } else if (direction === 'X-') {
      offsetX = x + 0.5 - (i + 0.5) * stepDepth;
      offsetZ = z;
    } else if (direction === 'Z+') {
      offsetX = x;
      offsetZ = z - 0.5 + (i + 0.5) * stepDepth;
    } else if (direction === 'Z-') {
      offsetX = x;
      offsetZ = z + 0.5 - (i + 0.5) * stepDepth;
    }

    mesh.position.set(offsetX, offsetY, offsetZ);
    group.add(mesh);
  }

  return group;
}

// 4. Solid Grounded Palace Tower / Building Block
export function createPalaceTower(x, z, width = 2, topY = 2, depth = 2, palette, groundY = -3.0, hasArchWindow = true) {
  const group = new THREE.Group();
  const height = topY - groundY;
  const centerY = groundY + height / 2;

  // Solid tower body
  const bodyGeom = new THREE.BoxGeometry(width, height, depth);
  const body = new THREE.Mesh(bodyGeom, palette.boxMaterials);
  body.position.set(x, centerY, z);
  group.add(body);

  // Decorative top cornice molding
  const corniceGeom = new THREE.BoxGeometry(width + 0.18, 0.22, depth + 0.18);
  const cornice = new THREE.Mesh(corniceGeom, palette.boxMaterials);
  cornice.position.set(x, topY + 0.11, z);
  group.add(cornice);

  // Arched recessed window
  if (hasArchWindow) {
    const winW = width * 0.45;
    const winH = Math.min(1.4, height * 0.35);
    const winY = topY - winH / 2 - 0.5;

    const windowGeom = new THREE.PlaneGeometry(winW, winH);
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x1a242f });
    const win = new THREE.Mesh(windowGeom, windowMat);
    win.position.set(x, winY, z + depth / 2 + 0.01);
    group.add(win);

    // Arch cap over window
    const archGeom = new THREE.CylinderGeometry(winW / 2, winW / 2, 0.05, 12, 1, false, 0, Math.PI);
    const arch = new THREE.Mesh(archGeom, windowMat);
    arch.rotation.z = Math.PI;
    arch.position.set(x, winY + winH / 2, z + depth / 2 + 0.01);
    group.add(arch);
  }

  return group;
}

// 5. Grand Stepped Island / Foundation Plinth
export function createFoundationPlinth(x, z, width, depth, topY = -2.5, groundY = -4.0, palette = null) {
  const group = new THREE.Group();
  const height = topY - groundY;
  const geom = new THREE.BoxGeometry(width, height, depth);
  const mat = palette ? palette.boxMaterials : new THREE.MeshBasicMaterial({ color: 0x546e7a });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(x, groundY + height / 2, z);
  group.add(mesh);
  return group;
}

// 6. Grounded Solid Pillar / Colonnade
export function createGroundedPillar(x, z, topY = 2, radius = 0.3, palette, groundY = -3.0) {
  const group = new THREE.Group();
  const height = topY - groundY;
  const centerY = groundY + height / 2;

  const geom = new THREE.CylinderGeometry(radius, radius, height, 10);
  const mesh = new THREE.Mesh(geom, palette.matLeft);
  mesh.position.set(x, centerY, z);
  group.add(mesh);

  // Capital & Base plinths
  const capGeom = new THREE.BoxGeometry(radius * 2.6, 0.22, radius * 2.6);
  const cap = new THREE.Mesh(capGeom, palette.boxMaterials);
  cap.position.set(x, topY - 0.11, z);
  group.add(cap);

  const baseGeom = new THREE.BoxGeometry(radius * 2.8, 0.3, radius * 2.8);
  const base = new THREE.Mesh(baseGeom, palette.boxMaterials);
  base.position.set(x, groundY + 0.15, z);
  group.add(base);

  return group;
}

// 7. Monument Valley Onion Dome / Spire firmly resting on a tower roof
export function createDome(x, y, z, radius = 0.65, height = 1.3, domeColor = 0x4db6ac, spireColor = 0xffd54f) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const dMat = new THREE.MeshBasicMaterial({ color: domeColor });
  const sMat = new THREE.MeshBasicMaterial({ color: spireColor });

  // Drum
  const drumGeom = new THREE.CylinderGeometry(radius * 0.9, radius * 0.95, height * 0.35, 12);
  const drum = new THREE.Mesh(drumGeom, dMat);
  drum.position.y = height * 0.18;
  group.add(drum);

  // Swelling dome
  const domeGeom = new THREE.ConeGeometry(radius * 1.05, height * 0.65, 12);
  const dome = new THREE.Mesh(domeGeom, dMat);
  dome.position.y = height * 0.6;
  group.add(dome);

  // Golden spire
  const spireGeom = new THREE.CylinderGeometry(0.04, 0.08, 0.5, 8);
  const spire = new THREE.Mesh(spireGeom, sMat);
  spire.position.y = height + 0.18;
  group.add(spire);

  const orbGeom = new THREE.SphereGeometry(0.12, 10, 10);
  const orb = new THREE.Mesh(orbGeom, sMat);
  orb.position.y = height + 0.42;
  group.add(orb);

  return group;
}

// 8. Grounded Goal Altar with glowing Sacred Geometry artifact
export function createGroundedGoal(x, y, z, id = 'goal', palette, gemColor = 0xffd54f, groundY = -3.0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isGoal: true, isTile: true, tileId: id, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Solid grounded column under goal
  const topY = y + 0.5;
  const colHeight = Math.max(1.0, topY - groundY);
  const geom = new THREE.BoxGeometry(1, colHeight, 1);
  const mesh = new THREE.Mesh(geom, palette.boxMaterials);
  mesh.position.set(0, 0.5 - colHeight / 2, 0);
  mesh.userData = { parentTile: group };
  group.add(mesh);

  // Sacred geometry floor ring
  const ringGeom = new THREE.RingGeometry(0.26, 0.38, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: gemColor, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeom, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.51, 0);
  group.add(ring);

  // Floating Sacred Geometry crown
  const artifactGroup = new THREE.Group();
  artifactGroup.position.set(0, 1.35, 0);

  const innerGeom = new THREE.OctahedronGeometry(0.28, 0);
  const innerMat = new THREE.MeshBasicMaterial({ color: gemColor });
  const inner = new THREE.Mesh(innerGeom, innerMat);
  artifactGroup.add(inner);

  const outerGeom = new THREE.IcosahedronGeometry(0.44, 0);
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 });
  const outer = new THREE.Mesh(outerGeom, outerMat);
  artifactGroup.add(outer);

  group.add(artifactGroup);
  group.userData.artifactGroup = artifactGroup;

  return group;
}

// 9. Grounded Pressure Switch Button
export function createGroundedButton(x, y, z, id = 'button', buttonColor = 0xff5252, palette, groundY = -3.0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isButton: true, isTile: true, tileId: id, isPressed: false, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Solid grounded column under button
  const topY = y + 0.5;
  const colHeight = Math.max(1.0, topY - groundY);
  const geom = new THREE.BoxGeometry(1, colHeight, 1);
  const mesh = new THREE.Mesh(geom, palette.boxMaterials);
  mesh.position.set(0, 0.5 - colHeight / 2, 0);
  mesh.userData = { parentTile: group };
  group.add(mesh);

  // Depressible circular pad
  const padGeom = new THREE.CylinderGeometry(0.34, 0.36, 0.12, 16);
  const padMat = new THREE.MeshBasicMaterial({ color: buttonColor });
  const pad = new THREE.Mesh(padGeom, padMat);
  pad.position.set(0, 0.56, 0);
  pad.userData = { parentTile: group };
  group.add(pad);
  group.userData.padMesh = pad;

  return group;
}

// 10. Ornate Rotator Dial (Flush brass dial with 3 grip pins)
export function createRotatorDial(radius = 0.52, dialColor = 0xa1664b, pegColor = 0xffd54f) {
  const wheelGroup = new THREE.Group();

  const plateGeom = new THREE.CylinderGeometry(radius, radius, 0.08, 24);
  const plateMat = new THREE.MeshBasicMaterial({ color: dialColor });
  const plate = new THREE.Mesh(plateGeom, plateMat);
  plate.rotation.x = Math.PI / 2;
  wheelGroup.add(plate);

  const trimGeom = new THREE.RingGeometry(radius * 0.85, radius, 24);
  const trimMat = new THREE.MeshBasicMaterial({ color: pegColor, side: THREE.DoubleSide });
  const trim = new THREE.Mesh(trimGeom, trimMat);
  trim.position.z = 0.045;
  wheelGroup.add(trim);

  const pegMat = new THREE.MeshBasicMaterial({ color: pegColor });
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3;
    const pegGeom = new THREE.CylinderGeometry(0.08, 0.08, 0.15, 12);
    const peg = new THREE.Mesh(pegGeom, pegMat);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(Math.cos(angle) * (radius * 0.65), Math.sin(angle) * (radius * 0.65), 0.09);
    peg.userData = { isHandlePeg: true };
    wheelGroup.add(peg);
  }

  wheelGroup.userData = { isRotatorWheel: true };
  return wheelGroup;
}
