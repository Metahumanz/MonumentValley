// Level 1: 起步之谷 (The Valley of Beginnings) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createGroundedStairs, createDome, createGroundedGoal, createGroundedButton, createPalaceTower, createFoundationPlinth } from '../geometry.js';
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

    const stonePal = createPalette(0xd7ccc8, 0xfffcf5, 0xbcaaa4);
    const terraPal = createPalette(0xff8a65, 0xffe0b2, 0xd84315);
    const groundY = -3.0;

    // 1. Massive Solid Foundation Island
    const baseIsland = createFoundationPlinth(1, 1, 9, 9, -2.5, groundY - 1.0, stonePal);
    levelGroup.add(baseIsland);

    // 2. High Start Pavilion Tower (Tower top at Y = 2)
    const startTower = createPalaceTower(0, 0, 2, 2, 2, stonePal, groundY, true);
    levelGroup.add(startTower);

    const startDome = createDome(0, 2.2, 0, 0.65, 1.4, 0xffb74d, 0xffd54f);
    levelGroup.add(startDome);

    // Starting Walkway (firmly grounded solid ramparts)
    const tStart = createGroundedTile(0, 2, 0, 'start', stonePal, groundY);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(0, 2.5, 0));

    const tStart2 = createGroundedTile(0, 2, 1, 'n_start2', stonePal, groundY);
    levelGroup.add(tStart2);
    registerTile(tStart2);
    graph.addNode('n_start2', new THREE.Vector3(0, 2.5, 1));
    graph.addEdge('start', 'n_start2');

    // 3. Grounded Stairs descending to lower terrace
    const stair1 = createGroundedStairs(0, 1, 2, 'Z+', 3, stonePal, groundY);
    levelGroup.add(stair1);

    const tStair = createGroundedTile(0, 1, 2, 'stair_mid', stonePal, groundY);
    tStair.visible = false;
    levelGroup.add(tStair);
    registerTile(tStair);
    graph.addNode('stair_mid', new THREE.Vector3(0, 1.5, 2));
    graph.addEdge('n_start2', 'stair_mid');

    // 4. Lower Plaza Walkway (solid ramparts to ground)
    const plazaCoords = [
      { id: 'plaza1', x: 0, y: 0, z: 3 },
      { id: 'plaza2', x: 1, y: 0, z: 3 },
      { id: 'plaza3', x: 2, y: 0, z: 3 },
      { id: 'plaza4', x: 2, y: 0, z: 2 }
    ];

    plazaCoords.forEach(c => {
      const tile = createGroundedTile(c.x, c.y, c.z, c.id, stonePal, groundY);
      levelGroup.add(tile);
      registerTile(tile);
      graph.addNode(c.id, new THREE.Vector3(c.x, c.y + 0.5, c.z));
    });

    graph.addEdge('stair_mid', 'plaza1');
    graph.addEdge('plaza1', 'plaza2');
    graph.addEdge('plaza2', 'plaza3');
    graph.addEdge('plaza3', 'plaza4');

    // 5. Grounded Pressure Button
    const btn = createGroundedButton(2, 0, 1, 'btn1', 0xff7043, stonePal, groundY);
    levelGroup.add(btn);
    registerTile(btn);
    graph.addNode('btn1', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('plaza4', 'btn1');

    // 6. Hidden Rising Pillars (rises from underground to bridge the gap)
    const risingGroup = new THREE.Group();
    risingGroup.position.y = -3;
    levelGroup.add(risingGroup);

    const rTile1 = createGroundedTile(2, 1, 0, 'rise1', terraPal, groundY);
    risingGroup.add(rTile1);
    registerTile(rTile1);
    graph.addNode('rise1', new THREE.Vector3(2, 1.5, 0));

    const rTile2 = createGroundedTile(2, 2, -1, 'rise2', terraPal, groundY);
    risingGroup.add(rTile2);
    registerTile(rTile2);
    graph.addNode('rise2', new THREE.Vector3(2, 2.5, -1));

    // 7. Summit Altar Palace Tower (Y = 3)
    const goalTower = createPalaceTower(2, -2, 2.2, 3, 2.2, stonePal, groundY, true);
    levelGroup.add(goalTower);

    const goal = createGroundedGoal(2, 3, -2, 'goal', stonePal, 0xffa726, groundY);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(2, 3.5, -2));

    let pillarRaised = false;

    const onButtonStep = (tileId) => {
      if (tileId === 'btn1' && !pillarRaised) {
        pillarRaised = true;
        sound.playSwitch();

        new TWEEN.Tween(btn.userData.padMesh.position)
          .to({ y: btn.userData.padMesh.position.y - 0.08 }, 200)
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
