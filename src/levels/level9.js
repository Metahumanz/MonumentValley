// Level 9: 方宇倒转 (The Inverted Monolith)
// Inverted gravity & 180° full-structure rotation revealing the hidden underside
import { createBlock, createWalkTile, createGoal, createButton, createPillar } from '../geometry.js';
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

    // Floating central monolith cube that can flip 180 degrees around Z axis!
    const monolith = new THREE.Group();
    monolith.position.set(0, 1, 0);
    levelGroup.add(monolith);

    // Monolith main body
    const cubeGeom = new THREE.BoxGeometry(3, 3, 3);
    const cubeMat = new THREE.MeshLambertMaterial({ color: 0x311b92, flatShading: true });
    const monolithMesh = new THREE.Mesh(cubeGeom, cubeMat);
    monolith.add(monolithMesh);

    // Golden rune inlays on the faces
    const runeGeom = new THREE.RingGeometry(0.6, 0.8, 8);
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide });
    const runeMesh = new THREE.Mesh(runeGeom, runeMat);
    runeMesh.position.z = 1.51;
    monolith.add(runeMesh);

    // SIDE A (Initial top: local Y = +1.5, in world Y = 2.5)
    // Starting path
    const tStart = createWalkTile(-1, 1.5, 0, 'start', 0x4a148c, 0xf3e5f5);
    monolith.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-1, 3, 0));

    const tCenter = createWalkTile(0, 1.5, 0, 'sideA_center', 0x4a148c, 0xf3e5f5);
    monolith.add(tCenter);
    registerTile(tCenter);
    graph.addNode('sideA_center', new THREE.Vector3(0, 3, 0));
    graph.addEdge('start', 'sideA_center');

    // Gravity Inversion Switch on Side A
    const btnFlip = createButton(1, 1.5, 0, 'btn_flip', 0xab47bc, 0x4a148c);
    monolith.add(btnFlip);
    registerTile(btnFlip);
    graph.addNode('btn_flip', new THREE.Vector3(1, 3, 0));
    graph.addEdge('sideA_center', 'btn_flip');

    // SIDE B (Underside: local Y = -1.5, in world Y = -0.5, inverted!)
    // When monolith flips 180° around Z axis, local Y = -1.5 becomes world Y = 2.5!
    const tSideBEntry = createWalkTile(1, -1.5, 0, 'sideB_entry', 0x4a148c, 0xffd54f);
    monolith.add(tSideBEntry);
    registerTile(tSideBEntry);
    graph.addNode('sideB_entry', new THREE.Vector3(1, 3, 0));

    const tSideBCenter = createWalkTile(0, -1.5, 0, 'sideB_center', 0x4a148c, 0xffd54f);
    monolith.add(tSideBCenter);
    registerTile(tSideBCenter);
    graph.addNode('sideB_center', new THREE.Vector3(0, 3, 0));
    graph.addEdge('sideB_entry', 'sideB_center');

    const goal = createGoal(-1, -1.5, 0, 'goal', 0xffd700);
    monolith.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(-1, 3, 0));
    graph.addEdge('sideB_center', 'goal');

    // World Inversion Trigger
    let isFlipped = false;
    let isFlipping = false;

    const onButtonStep = (tileId) => {
      if (tileId === 'btn_flip' && !isFlipped && !isFlipping) {
        isFlipping = true;
        sound.playSwitch();

        new TWEEN.Tween(btnFlip.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        // 180° Monolith flip animation
        new TWEEN.Tween(monolith.rotation)
          .to({ z: Math.PI }, 1200)
          .easing(TWEEN.Easing.Cubic.InOut)
          .onComplete(() => {
            isFlipped = true;
            isFlipping = false;
            sound.playRotateSnap();

            // When flipped, Ida is now at the position of sideB_entry!
            // Update node world positions
            graph.nodes.get('sideB_entry').position.set(1, 3, 0);
            graph.nodes.get('sideB_center').position.set(0, 3, 0);
            graph.nodes.get('goal').position.set(-1, 3, 0);

            // Connect path to goal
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
