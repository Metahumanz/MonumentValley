// Level 5: 潘洛斯回梯 (The Penrose Steps)
// Inspired by M.C. Escher's impossible ascending staircase loop
import { createBlock, createWalkTile, createGoal, createStairs, createPillar } from '../geometry.js';
import { Rotator } from '../mechanisms.js';

export const level5 = {
  id: 5,
  title: '第五章 · 潘洛斯回梯',
  subtitle: 'The Penrose Steps',
  description: '永恒攀登的阶梯，在旋转的枢纽中跨越维度的高差。',
  theme: {
    skyTop: '#e8eaf6',
    skyBottom: '#c5cae9',
    stoneBase: '#3f51b5',
    stoneSurface: '#ffffff',
    accent: '#ffd700'
  },
  soundScale: 'mystic',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level5';
    scene.add(levelGroup);

    // Decorative corner monoliths
    [
      { x: -3.5, z: -3.5 },
      { x: 3.5, z: -3.5 },
      { x: -3.5, z: 3.5 },
      { x: 3.5, z: 3.5 }
    ].forEach(pos => {
      const col = createPillar(9, 0.35, 0x303f9f);
      col.position.set(pos.x, 2, pos.z);
      levelGroup.add(col);
    });

    // Central Base Block
    const centralBase = createBlock(3, 4, 3, 0x283593);
    centralBase.position.set(0, -1.5, 0);
    levelGroup.add(centralBase);

    // 1. Stair 1 (South): from ( -1, 0, 2 ) up to ( 1, 1, 2 )
    const startTile = createWalkTile(-2, 0, 2, 'start', 0x3f51b5, 0xffffff);
    levelGroup.add(startTile);
    registerTile(startTile);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 2));

    const s1A = createWalkTile(-1, 0, 2, 's1_a', 0x3f51b5, 0xffffff);
    levelGroup.add(s1A);
    registerTile(s1A);
    graph.addNode('s1_a', new THREE.Vector3(-1, 0.5, 2));
    graph.addEdge('start', 's1_a');

    const stairS = createStairs(0, 0.5, 2, 'X+', 2, 0x3f51b5, 0xffffff);
    levelGroup.add(stairS);

    const s1B = createWalkTile(1, 1, 2, 's1_b', 0x3f51b5, 0xffffff);
    levelGroup.add(s1B);
    registerTile(s1B);
    graph.addNode('s1_b', new THREE.Vector3(1, 1.5, 2));
    graph.addEdge('s1_a', 's1_b');

    // 2. Stair 2 (East): from ( 2, 1, 1 ) up to ( 2, 2, -1 )
    const cornerSE = createWalkTile(2, 1, 2, 'corner_se', 0x3f51b5, 0xffffff);
    levelGroup.add(cornerSE);
    registerTile(cornerSE);
    graph.addNode('corner_se', new THREE.Vector3(2, 1.5, 2));
    graph.addEdge('s1_b', 'corner_se');

    const stairE = createStairs(2, 1.5, 0, 'Z-', 2, 0x3f51b5, 0xffffff);
    levelGroup.add(stairE);

    const s2B = createWalkTile(2, 2, -1, 's2_b', 0x3f51b5, 0xffffff);
    levelGroup.add(s2B);
    registerTile(s2B);
    graph.addNode('s2_b', new THREE.Vector3(2, 2.5, -1));
    graph.addEdge('corner_se', 's2_b');

    // 3. Stair 3 (North): from ( 1, 2, -2 ) up to ( -1, 3, -2 )
    const cornerNE = createWalkTile(2, 2, -2, 'corner_ne', 0x3f51b5, 0xffffff);
    levelGroup.add(cornerNE);
    registerTile(cornerNE);
    graph.addNode('corner_ne', new THREE.Vector3(2, 2.5, -2));
    graph.addEdge('s2_b', 'corner_ne');

    const stairN = createStairs(0, 2.5, -2, 'X-', 2, 0x3f51b5, 0xffffff);
    levelGroup.add(stairN);

    const s3B = createWalkTile(-1, 3, -2, 's3_b', 0x3f51b5, 0xffffff);
    levelGroup.add(s3B);
    registerTile(s3B);
    graph.addNode('s3_b', new THREE.Vector3(-1, 3.5, -2));
    graph.addEdge('corner_ne', 's3_b');

    const cornerNW = createWalkTile(-2, 3, -2, 'corner_nw', 0x3f51b5, 0xffffff);
    levelGroup.add(cornerNW);
    registerTile(cornerNW);
    graph.addNode('corner_nw', new THREE.Vector3(-2, 3.5, -2));
    graph.addEdge('s3_b', 'corner_nw');

    // 4. Central Rotator Bridge / Pavilion
    // Rotates around Y axis at center (0, 3, 0)
    // Connecting NW corner (Y=3) to High Sanctum Altar!
    const rotPavilion = new Rotator({
      id: 'penrose_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially misaligned
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -1.8, 1.2),
      handlePegs: 4,
      handleRadius: 0.6
    });
    rotPavilion.group.position.set(0, 3, 0);
    levelGroup.add(rotPavilion.group);
    registerInteractable(rotPavilion);

    // Bridge tiles inside rotator
    const rotTile1 = createWalkTile(-1, 0, 0, 'rot_tile1', 0x3f51b5, 0xffd700);
    rotPavilion.group.add(rotTile1);
    registerTile(rotTile1);
    graph.addNode('rot_tile1', new THREE.Vector3(-1, 3.5, 0));

    const rotTile2 = createWalkTile(0, 0, 0, 'rot_tile2', 0x3f51b5, 0xffd700);
    rotPavilion.group.add(rotTile2);
    registerTile(rotTile2);
    graph.addNode('rot_tile2', new THREE.Vector3(0, 3.5, 0));

    graph.addEdge('rot_tile1', 'rot_tile2');

    // 5. High Sanctum Goal Altar at (0, 3, -1)
    const goal = createGoal(0, 3, -1, 'goal', 0xffd700);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(0, 3.5, -1));

    // Dynamic Connections for Rotator
    const updatePenroseConnections = (angle) => {
      graph.removeEdge('corner_nw', 'rot_tile1');
      graph.removeEdge('rot_tile2', 'goal');

      if (angle === 0) {
        // Aligned: connects NW corner to rot_tile1, and rot_tile2 to goal!
        graph.nodes.get('rot_tile1').position.set(-1, 3.5, 0);
        graph.nodes.get('rot_tile2').position.set(0, 3.5, 0);

        graph.addEdge('corner_nw', 'rot_tile1');
        graph.addEdge('rot_tile2', 'goal');
      } else {
        const rad = THREE.MathUtils.degToRad(angle);
        graph.nodes.get('rot_tile1').position.set(-Math.cos(rad), 3.5, -Math.sin(rad));
      }
    };

    rotPavilion.onChange = updatePenroseConnections;
    updatePenroseConnections(rotPavilion.getAngle());

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [rotPavilion],
      cameraTarget: new THREE.Vector3(0, 1.5, 0),
      cameraZoom: 34
    };
  }
};
