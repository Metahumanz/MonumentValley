// Monument Valley Architectural Geometry & 3-Tone Facet Shading Engine
// Emulates Ustwo Games' handcrafted isometric vector illustration aesthetic

// 3-Tone Shading Palette Generator
export function createPalette(baseHex, topHex = null, darkHex = null) {
  const baseColor = new THREE.Color(baseHex);
  
  // Top face: bright sunlit highlight
  const topColor = topHex ? new THREE.Color(topHex) : baseColor.clone().offsetHSL(0, -0.05, 0.15);
  // Left face: primary midtone
  const leftColor = baseColor.clone();
  // Right face: deeper ambient shadow
  const rightColor = darkHex ? new THREE.Color(darkHex) : baseColor.clone().offsetHSL(0, 0.04, -0.16);

  const matTop = new THREE.MeshBasicMaterial({ color: topColor });
  const matLeft = new THREE.MeshBasicMaterial({ color: leftColor });
  const matRight = new THREE.MeshBasicMaterial({ color: rightColor });

  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z
  // In isometric view (cam looking from +X, +Y, +Z):
  // Facing viewer: +Y (Top), +X or +Z (Right), -X or -Z (Left)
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

// Solid architectural stone block with 3-tone shading
export function createBlock(width = 1, height = 1, depth = 1, palette) {
  const group = new THREE.Group();
  const geom = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geom, palette.boxMaterials);
  group.add(mesh);
  return group;
}

// Walkable surface tile with subtle etched geometric inlay
export function createWalkTile(x, y, z, id, palette) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isTile: true, tileId: id, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Main block
  const blockGeom = new THREE.BoxGeometry(1, 1, 1);
  const blockMesh = new THREE.Mesh(blockGeom, palette.boxMaterials);
  blockMesh.userData = { parentTile: group };
  group.add(blockMesh);

  // Inlay border on top
  const borderGeom = new THREE.PlaneGeometry(0.76, 0.76);
  const borderMat = new THREE.MeshBasicMaterial({ 
    color: palette.right, 
    transparent: true, 
    opacity: 0.18, 
    depthWrite: false 
  });
  const border = new THREE.Mesh(borderGeom, borderMat);
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.502;
  group.add(border);

  return group;
}

// Architectural Tower with recessed doorway / window alcove
export function createPalaceTower(width = 2, height = 5, depth = 2, palette, hasWindow = true) {
  const group = new THREE.Group();

  // Main tower body
  const bodyGeom = new THREE.BoxGeometry(width, height, depth);
  const body = new THREE.Mesh(bodyGeom, palette.boxMaterials);
  group.add(body);

  // Decorative top cornice rim
  const corniceGeom = new THREE.BoxGeometry(width + 0.16, 0.22, depth + 0.16);
  const cornice = new THREE.Mesh(corniceGeom, palette.boxMaterials);
  cornice.position.y = height / 2 + 0.11;
  group.add(cornice);

  // Recessed dark window alcove on front
  if (hasWindow) {
    const windowGeom = new THREE.PlaneGeometry(width * 0.42, height * 0.35);
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x1b2838 });
    const win = new THREE.Mesh(windowGeom, windowMat);
    win.position.set(0, 0, depth / 2 + 0.01);
    group.add(win);

    // Arch header over window
    const archGeom = new THREE.CylinderGeometry(width * 0.21, width * 0.21, 0.05, 12, 1, false, 0, Math.PI);
    const arch = new THREE.Mesh(archGeom, windowMat);
    arch.rotation.z = Math.PI;
    arch.position.set(0, height * 0.175, depth / 2 + 0.01);
    group.add(arch);
  }

  return group;
}

// 1-unit rise stairs
export function createStairs(x, y, z, direction = 'X+', steps = 3, palette) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const stepHeight = 1 / steps;
  const stepDepth = 1 / steps;

  for (let i = 0; i < steps; i++) {
    const w = direction === 'X+' || direction === 'X-' ? stepDepth : 1;
    const h = stepHeight * (i + 1);
    const d = direction === 'Z+' || direction === 'Z-' ? stepDepth : 1;

    const geom = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geom, palette.boxMaterials);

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

// Slender Minaret Column firmly grounded on its plinth
export function createPillar(height = 4, radius = 0.28, palette) {
  const group = new THREE.Group();

  // Octagonal shaft
  const geom = new THREE.CylinderGeometry(radius, radius, height, 8);
  const mesh = new THREE.Mesh(geom, palette.matLeft);
  group.add(mesh);

  // Capital (Top)
  const capGeom = new THREE.BoxGeometry(radius * 2.4, 0.2, radius * 2.4);
  const cap = new THREE.Mesh(capGeom, palette.boxMaterials);
  cap.position.y = height / 2 - 0.1;
  group.add(cap);

  // Plinth (Base)
  const baseGeom = new THREE.BoxGeometry(radius * 2.6, 0.3, radius * 2.6);
  const base = new THREE.Mesh(baseGeom, palette.boxMaterials);
  base.position.y = -height / 2 + 0.15;
  group.add(base);

  return group;
}

// Monument Valley Onion Dome / Pavilion Spire
export function createDome(radius = 0.65, height = 1.3, domeColor = 0x4db6ac, spireColor = 0xffd54f) {
  const group = new THREE.Group();
  const dMat = new THREE.MeshBasicMaterial({ color: domeColor });
  const sMat = new THREE.MeshBasicMaterial({ color: spireColor });

  // Base drum
  const drumGeom = new THREE.CylinderGeometry(radius * 0.9, radius * 0.95, height * 0.35, 12);
  const drum = new THREE.Mesh(drumGeom, dMat);
  drum.position.y = height * 0.18;
  group.add(drum);

  // Swelling dome
  const domeGeom = new THREE.ConeGeometry(radius * 1.05, height * 0.65, 12);
  const dome = new THREE.Mesh(domeGeom, dMat);
  dome.position.y = height * 0.6;
  group.add(dome);

  // Golden finial spire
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

// Goal Altar with glowing Sacred Geometry artifact
export function createGoal(x, y, z, id = 'goal', palette, gemColor = 0xffd54f) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isGoal: true, isTile: true, tileId: id, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  // Base tile
  const tile = createWalkTile(0, 0, 0, id, palette);
  group.add(tile);

  // Sacred geometry floor ring
  const ringGeom = new THREE.RingGeometry(0.26, 0.38, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: gemColor, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(ringGeom, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.51;
  group.add(ring);

  // Floating Sacred Geometry polyhedral crown
  const artifactGroup = new THREE.Group();
  artifactGroup.position.set(0, 1.35, 0);

  // Glowing inner dodecahedron / octahedron
  const innerGeom = new THREE.OctahedronGeometry(0.28, 0);
  const innerMat = new THREE.MeshBasicMaterial({ color: gemColor });
  const inner = new THREE.Mesh(innerGeom, innerMat);
  artifactGroup.add(inner);

  // Wireframe outer halo
  const outerGeom = new THREE.IcosahedronGeometry(0.44, 0);
  const outerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 });
  const outer = new THREE.Mesh(outerGeom, outerMat);
  artifactGroup.add(outer);

  group.add(artifactGroup);
  group.userData.artifactGroup = artifactGroup;

  return group;
}

// Pressure Switch Button
export function createButton(x, y, z, id = 'button', buttonColor = 0xff5252, palette = null) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = { isButton: true, isTile: true, tileId: id, isPressed: false, walkPos: new THREE.Vector3(x, y + 0.5, z) };

  const baseGeom = new THREE.BoxGeometry(1, 1, 1);
  const baseMesh = new THREE.Mesh(baseGeom, palette ? palette.boxMaterials : new THREE.MeshBasicMaterial({ color: 0xb0bec5 }));
  group.add(baseMesh);

  // Depressible circular pad
  const padGeom = new THREE.CylinderGeometry(0.34, 0.36, 0.12, 16);
  const padMat = new THREE.MeshBasicMaterial({ color: buttonColor });
  const pad = new THREE.Mesh(padGeom, padMat);
  pad.position.y = 0.52;
  group.add(pad);
  group.userData.padMesh = pad;

  return group;
}

// Ornate Rotator Dial Handle (Flush brass wheel with neat grip pegs)
export function createRotatorDial(radius = 0.55, dialColor = 0xa1664b, pegColor = 0xffd54f) {
  const wheelGroup = new THREE.Group();

  // Circular brass/wood dial plate
  const plateGeom = new THREE.CylinderGeometry(radius, radius, 0.1, 24);
  const plateMat = new THREE.MeshBasicMaterial({ color: dialColor });
  const plate = new THREE.Mesh(plateGeom, plateMat);
  plate.rotation.x = Math.PI / 2;
  wheelGroup.add(plate);

  // Golden outer trim ring
  const trimGeom = new THREE.RingGeometry(radius * 0.85, radius, 24);
  const trimMat = new THREE.MeshBasicMaterial({ color: pegColor, side: THREE.DoubleSide });
  const trim = new THREE.Mesh(trimGeom, trimMat);
  trim.position.z = 0.055;
  wheelGroup.add(trim);

  // 3 Flush brass grip knobs
  const pegMat = new THREE.MeshBasicMaterial({ color: pegColor });
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3;
    const pegGeom = new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12);
    const peg = new THREE.Mesh(pegGeom, pegMat);
    peg.rotation.x = Math.PI / 2;
    peg.position.set(Math.cos(angle) * (radius * 0.65), Math.sin(angle) * (radius * 0.65), 0.1);
    peg.userData = { isHandlePeg: true };
    wheelGroup.add(peg);
  }

  wheelGroup.userData = { isRotatorWheel: true };
  return wheelGroup;
}
