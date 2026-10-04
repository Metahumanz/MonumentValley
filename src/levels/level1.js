// Level 1: 起步之谷 (The Valley of Beginnings)
import { createBlock, createWalkTile, createStairs, createDome, createGoal, createButton, createPillar } from '../geometry.js';
import { sound } from '../audio.js';

export const level1 = {
  id: 1,
  title: '第一章 · 起步之谷',
  subtitle: 'The Valley of Beginnings',
  description: '轻触石阶，唤醒沉睡的几何遗迹。',
  theme: {
    skyTop: '#ffecb3',
    skyBottom: '#ffe0b2',
    stoneBase: '#d7ccc8',
    stoneSurface: '#fff8e1',
    accent: '#ffa726'
  },
  soundScale: 'dawn',

  build(scene, graph, registerTile) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level1';
    scene.add(levelGroup);

    // Decorative backdrop pillar & dome
    const bgPillar = createPillar(5, 0.35, 0xbcaaa4);
    bgPillar.position.set(-2, 2.5, -3);
    levelGroup.add(bgPillar);

    const dome = createDome(0.65, 1.3, 0xffb74d);
    dome.position.set(-2, 5, -3);
    levelGroup.add(dome);

    // 1. Starting platform (y = 2)
    // Nodes: n1 (0, 2, 0)
    const tStart = createWalkTile(0, 2, 0, 'start', 0xd7ccc8, 0xfff8e1);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(0, 2.5, 0));

    const tStart2 = createWalkTile(0, 2, 1, 'n_start2', 0xd7ccc8, 0xfff8e1);
    levelGroup.add(tStart2);
    registerTile(tStart2);
    graph.addNode('n_start2', new THREE.Vector3(0, 2.5, 1));
    graph.addEdge('start', 'n_start2');

    // Decorative minaret on start platform
    const startDome = createDome(0.4, 0.8, 0xffcc80);
    startDome.position.set(0, 3, -1);
    levelGroup.add(startDome);
    const startCol = createBlock(1, 2, 1, 0xd7ccc8);
    startCol.position.set(0, 1, -1);
    levelGroup.add(startCol);

    // 2. Stairs descending from (0, 2, 1) down to (0, 0, 3)
    const stair1 = createStairs(0, 1, 2, 'Z+', 3, 0xd7ccc8, 0xfff8e1);
    levelGroup.add(stair1);
    const tStair = createWalkTile(0, 1, 2, 'stair_mid', 0xd7ccc8, 0xfff8e1);
    tStair.visible = false; // invisible trigger for path node
    levelGroup.add(tStair);
    registerTile(tStair);
    graph.addNode('stair_mid', new THREE.Vector3(0, 1.5, 2));
    graph.addEdge('n_start2', 'stair_mid');

    // 3. Lower plaza (y = 0)
    const plazaCoords = [
      { id: 'plaza1', x: 0, y: 0, z: 3 },
      { id: 'plaza2', x: 1, y: 0, z: 3 },
      { id: 'plaza3', x: 2, y: 0, z: 3 },
      { id: 'plaza4', x: 2, y: 0, z: 2 }
    ];

    plazaCoords.forEach(c => {
      const tile = createWalkTile(c.x, c.y, c.z, c.id, 0xd7ccc8, 0xfff8e1);
      levelGroup.add(tile);
      registerTile(tile);
      graph.addNode(c.id, new THREE.Vector3(c.x, c.y + 0.5, c.z));
    });

    graph.addEdge('stair_mid', 'plaza1');
    graph.addEdge('plaza1', 'plaza2');
    graph.addEdge('plaza2', 'plaza3');
    graph.addEdge('plaza3', 'plaza4');

    // 4. Pressure Button on plaza4 (2, 0, 2)
    const btn = createButton(2, 0, 1, 'btn1', 0xff7043, 0xd7ccc8);
    levelGroup.add(btn);
    registerTile(btn);
    graph.addNode('btn1', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('plaza4', 'btn1');

    // 5. Hidden Rising Pillars (initially sunken at y = -2, rises to y = 1 and y = 2)
    const risingGroup = new THREE.Group();
    risingGroup.position.y = -3; // sunken underground
    levelGroup.add(risingGroup);

    const rTile1 = createWalkTile(2, 1, 0, 'rise1', 0xd7ccc8, 0xfff8e1);
    risingGroup.add(rTile1);
    registerTile(rTile1);
    graph.addNode('rise1', new THREE.Vector3(2, 1.5, 0));

    const rTile2 = createWalkTile(2, 2, -1, 'rise2', 0xd7ccc8, 0xfff8e1);
    risingGroup.add(rTile2);
    registerTile(rTile2);
    graph.addNode('rise2', new THREE.Vector3(2, 2.5, -1));

    // Under-pillar support blocks
    const col1 = createBlock(1, 3, 1, 0xbcaaa4);
    col1.position.set(2, -1, 0);
    risingGroup.add(col1);

    const col2 = createBlock(1, 4, 1, 0xbcaaa4);
    col2.position.set(2, -0.5, -1);
    risingGroup.add(col2);

    // 6. Altar Platform (y = 3)
    const goalPlatform = createBlock(1, 3, 1, 0xbcaaa4);
    goalPlatform.position.set(2, 1, -2);
    levelGroup.add(goalPlatform);

    const goalTile = createGoal(2, 3, -2, 'goal', 0xffa726);
    levelGroup.add(goalTile);
    registerTile(goalTile);
    graph.addNode('goal', new THREE.Vector3(2, 3.5, -2));

    // Rising pillar state
    let pillarRaised = false;

    // Button event callback
    const onButtonStep = (tileId) => {
      if (tileId === 'btn1' && !pillarRaised) {
        pillarRaised = true;
        sound.playSwitch();

        // Depress button
        new TWEEN.Tween(btn.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        // Raise hidden pillars with satisfying stone rumbling
        new TWEEN.Tween(risingGroup.position)
          .to({ y: 0 }, 1000)
          .easing(TWEEN.Easing.Back.Out)
          .onComplete(() => {
            sound.playRotateSnap();
            // Connect path
            graph.addEdge('btn1', 'rise1');
            graph.addEdge('rise1', 'rise2');
            graph.addEdge('rise2', 'goal');
          })
          .start();
      }
    };

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      onStep: onButtonStep,
      cameraTarget: new THREE.Vector3(1, 1.5, 0),
      cameraZoom: 38
    };
  }
};
