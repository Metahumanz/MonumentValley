// Level 9: 方宇倒转 (The Inverted Monolith) - Grounded Monolith Architecture
import { createPalette, createBridgeTile, createRotatorDial } from '../geometry.js';
import { sound } from '../audio.js';

export const level9 = {
  id: 9,
  title: '第九章 · 方宇倒转',
  subtitle: 'The Inverted Monolith',
  description: '乾坤颠倒，重力逆流。翻转方碑，步入天顶穹庐。',
  theme: {
    skyTop: '#ede7f6',
    skyBottom: '#d1c4e9',
    stoneBase: '#4a148c',
    stoneSurface: '#f3e5f5',
    accent: '#ab47bc'
  },
  soundScale: 'mystic',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level9';
    scene.add(levelGroup);

    const stonePal = createPalette(0x4a148c, 0xf3e5f5, 0x12005e);
    const goldPal = createPalette(0xffd700, 0xfff9c4, 0xff8f00);

    // Deep cosmic space backdrop plane
    const spaceGeom = new THREE.PlaneGeometry(20, 20);
    const spaceMat = new THREE.MeshBasicMaterial({ color: 0x311b92, transparent: true, opacity: 0.85 });
    const spacePlane = new THREE.Mesh(spaceGeom, spaceMat);
    spacePlane.rotation.x = -Math.PI / 2;
    spacePlane.position.y = -3.5;
    levelGroup.add(spacePlane);

    // Central Monolith Temple Structure (Flips 180° around Z axis)
    const monolith = new THREE.Group();
    monolith.position.set(0, 1, 0);
    levelGroup.add(monolith);

    // Solid core cube (3 x 3 x 3)
    const cubeGeom = new THREE.BoxGeometry(3.2, 3.2, 3.2);
    const monolithMesh = new THREE.Mesh(cubeGeom, stonePal.boxMaterials);
    monolith.add(monolithMesh);

    // Golden rune inlays on front and back
    const runeGeom = new THREE.RingGeometry(0.7, 0.95, 24);
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide });
    const runeMesh = new THREE.Mesh(runeGeom, runeMat);
    runeMesh.position.z = 1.61;
    monolith.add(runeMesh);

    // SIDE A (Initial top: local Y = +1.6)
    const tStart = createBridgeTile(-1, 1.6, 0, 'start', stonePal, 0.2);
    monolith.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-1, 3.1, 0));

    const tCenter = createBridgeTile(0, 1.6, 0, 'sideA_center', stonePal, 0.2);
    monolith.add(tCenter);
    registerTile(tCenter);
    graph.addNode('sideA_center', new THREE.Vector3(0, 3.1, 0));
    graph.addEdge('start', 'sideA_center');

    // Gravity Inversion Switch on Side A
    const btnFlip = new THREE.Group();
    btnFlip.position.set(1, 1.6, 0);
    btnFlip.userData = { isButton: true, isTile: true, tileId: 'btn_flip', isPressed: false, walkPos: new THREE.Vector3(1, 3.1, 0) };
    const padGeom = new THREE.CylinderGeometry(0.35, 0.38, 0.12, 16);
    const padMat = new THREE.MeshBasicMaterial({ color: 0xab47bc });
    const pad = new THREE.Mesh(padGeom, padMat);
    pad.position.y = 0.52;
    btnFlip.add(pad);
    btnFlip.userData.padMesh = pad;
    monolith.add(btnFlip);
    registerTile(btnFlip);
    graph.addNode('btn_flip', new THREE.Vector3(1, 3.1, 0));
    graph.addEdge('sideA_center', 'btn_flip');

    // SIDE B (Underside: local Y = -1.6, inverted)
    const tSideBEntry = createBridgeTile(1, -1.6, 0, 'sideB_entry', goldPal, 0.2);
    monolith.add(tSideBEntry);
    registerTile(tSideBEntry);
    graph.addNode('sideB_entry', new THREE.Vector3(1, 3.1, 0));

    const tSideBCenter = createBridgeTile(0, -1.6, 0, 'sideB_center', goldPal, 0.2);
    monolith.add(tSideBCenter);
    registerTile(tSideBCenter);
    graph.addNode('sideB_center', new THREE.Vector3(0, 3.1, 0));
    graph.addEdge('sideB_entry', 'sideB_center');

    // Goal Altar on Side B
    const goal = new THREE.Group();
    goal.position.set(-1, -1.6, 0);
    goal.userData = { isGoal: true, isTile: true, tileId: 'goal', walkPos: new THREE.Vector3(-1, 3.1, 0) };

    const goalRingGeom = new THREE.RingGeometry(0.26, 0.38, 24);
    const goalRingMat = new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide });
    const goalRing = new THREE.Mesh(goalRingGeom, goalRingMat);
    goalRing.rotation.x = -Math.PI / 2;
    goalRing.position.y = 0.51;
    goal.add(goalRing);

    const artifactGroup = new THREE.Group();
    artifactGroup.position.set(0, 1.35, 0);
    const inner = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0xffd700 }));
    artifactGroup.add(inner);
    const outer = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 }));
    artifactGroup.add(outer);
    goal.add(artifactGroup);
    goal.userData.artifactGroup = artifactGroup;

    monolith.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(-1, 3.1, 0));
    graph.addEdge('sideB_center', 'goal');

    let isFlipped = false;
    let isFlipping = false;

    const onButtonStep = (tileId) => {
      if (tileId === 'btn_flip' && !isFlipped && !isFlipping) {
        isFlipping = true;
        sound.playSwitch();

        new TWEEN.Tween(pad.position)
          .to({ y: 0.44 }, 200)
          .start();

        new TWEEN.Tween(monolith.rotation)
          .to({ z: Math.PI }, 1200)
          .easing(TWEEN.Easing.Cubic.InOut)
          .onComplete(() => {
            isFlipped = true;
            isFlipping = false;
            sound.playRotateSnap();

            graph.nodes.get('sideB_entry').position.set(1, 3.1, 0);
            graph.nodes.get('sideB_center').position.set(0, 3.1, 0);
            graph.nodes.get('goal').position.set(-1, 3.1, 0);

            graph.addEdge('sideB_entry', 'sideB_center');
            graph.addEdge('sideB_center', 'goal');
          })
          .start();
      }
    };

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      onStep: onButtonStep,
      cameraTarget: new THREE.Vector3(0, 1.5, 0),
      cameraZoom: 34
    };
  }
};
