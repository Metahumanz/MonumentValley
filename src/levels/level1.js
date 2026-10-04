// Level 1: 起步之谷 (The Valley of Beginnings) - Aesthetic Overhaul
import { createPalette, createBlock, createWalkTile, createStairs, createDome, createGoal, createButton, createPalaceTower } from '../geometry.js';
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

    // Architectural 3-Tone Palettes
    const stonePal = createPalette(0xd7ccc8, 0xfffcf5, 0xbcaaa4);
    const terraPal = createPalette(0xff8a65, 0xffe0b2, 0xd84315);

    // Grounded Foundation base
    const baseFoundation = createBlock(8, 2, 8, stonePal);
    baseFoundation.position.set(1, -2.5, 0.5);
    levelGroup.add(baseFoundation);

    // 1. High Start Pavilion (Y = 2)
    const startTower = createPalaceTower(2, 4, 2, stonePal, true);
    startTower.position.set(0, 0, -0.5);
    levelGroup.add(startTower);

    const startDome = createDome(0.65, 1.4, 0xffb74d, 0xffd54f);
    startDome.position.set(0, 2.1, -0.5);
    levelGroup.add(startDome);

    // Starting walkway
    const tStart = createWalkTile(0, 2, 0.5, 'start', stonePal);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(0, 2.5, 0.5));

    const tStart2 = createWalkTile(0, 2, 1.5, 'n_start2', stonePal);
    levelGroup.add(tStart2);
    registerTile(tStart2);
    graph.addNode('n_start2', new THREE.Vector3(0, 2.5, 1.5));
    graph.addEdge('start', 'n_start2');

    // 2. Stairs descending from (0, 2, 1.5) to (0, 0, 3)
    const stair1 = createStairs(0, 1, 2.5, 'Z+', 3, stonePal);
    levelGroup.add(stair1);

    const tStair = createWalkTile(0, 1, 2.5, 'stair_mid', stonePal);
    tStair.visible = false;
    levelGroup.add(tStair);
    registerTile(tStair);
    graph.addNode('stair_mid', new THREE.Vector3(0, 1.5, 2.5));
    graph.addEdge('n_start2', 'stair_mid');

    // 3. Lower Plaza (Y = 0)
    const plazaCoords = [
      { id: 'plaza1', x: 0, y: 0, z: 3.5 },
      { id: 'plaza2', x: 1, y: 0, z: 3.5 },
      { id: 'plaza3', x: 2, y: 0, z: 3.5 },
      { id: 'plaza4', x: 2, y: 0, z: 2.5 }
    ];

    plazaCoords.forEach(c => {
      const tile = createWalkTile(c.x, c.y, c.z, c.id, stonePal);
      levelGroup.add(tile);
      registerTile(tile);
      graph.addNode(c.id, new THREE.Vector3(c.x, c.y + 0.5, c.z));

      // Solid foundation under plaza tile
      const col = createBlock(1, 2, 1, stonePal);
      col.position.set(c.x, c.y - 1.5, c.z);
      levelGroup.add(col);
    });

    graph.addEdge('stair_mid', 'plaza1');
    graph.addEdge('plaza1', 'plaza2');
    graph.addEdge('plaza2', 'plaza3');
    graph.addEdge('plaza3', 'plaza4');

    // 4. Pressure Button on plaza
    const btn = createButton(2, 0, 1.5, 'btn1', 0xff7043, stonePal);
    levelGroup.add(btn);
    registerTile(btn);
    graph.addNode('btn1', new THREE.Vector3(2, 0.5, 1.5));
    graph.addEdge('plaza4', 'btn1');

    const btnBase = createBlock(1, 2, 1, stonePal);
    btnBase.position.set(2, -1.5, 1.5);
    levelGroup.add(btnBase);

    // 5. Rising Hidden Pillars (hidden underground at Y = -3)
    const risingGroup = new THREE.Group();
    risingGroup.position.y = -3;
    levelGroup.add(risingGroup);

    const rTile1 = createWalkTile(2, 1, 0.5, 'rise1', terraPal);
    risingGroup.add(rTile1);
    registerTile(rTile1);
    graph.addNode('rise1', new THREE.Vector3(2, 1.5, 0.5));

    const rTile2 = createWalkTile(2, 2, -0.5, 'rise2', terraPal);
    risingGroup.add(rTile2);
    registerTile(rTile2);
    graph.addNode('rise2', new THREE.Vector3(2, 2.5, -0.5));

    const col1 = createBlock(1, 3, 1, terraPal);
    col1.position.set(2, -1, 0.5);
    risingGroup.add(col1);

    const col2 = createBlock(1, 4, 1, terraPal);
    col2.position.set(2, -0.5, -0.5);
    risingGroup.add(col2);

    // 6. Altar Platform (Y = 3)
    const goalTower = createPalaceTower(2, 6, 2, stonePal, true);
    goalTower.position.set(2, 0, -1.5);
    levelGroup.add(goalTower);

    const goal = createGoal(2, 3, -1.5, 'goal', stonePal, 0xffa726);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(2, 3.5, -1.5));

    let pillarRaised = false;

    const onButtonStep = (tileId) => {
      if (tileId === 'btn1' && !pillarRaised) {
        pillarRaised = true;
        sound.playSwitch();

        new TWEEN.Tween(btn.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        new TWEEN.Tween(risingGroup.position)
          .to({ y: 0 }, 1000)
          .easing(TWEEN.Easing.Back.Out)
          .onComplete(() => {
            sound.playRotateSnap();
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
      cameraTarget: new THREE.Vector3(1, 1.2, 1),
      cameraZoom: 36
    };
  }
};
