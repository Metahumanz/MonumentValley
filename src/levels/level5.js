// Level 5: 潘洛斯回梯 (The Penrose Steps) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createBridgeTile, createGroundedGoal, createGroundedStairs, createPalaceTower, createFoundationPlinth } from '../geometry.js';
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

    const stonePal = createPalette(0x3f51b5, 0xffffff, 0x1a237e);
    const goldPal = createPalette(0xffd54f, 0xfff9c4, 0xff8f00);
    const groundY = -3.0;

    // Deep water mirror
    const waterGeom = new THREE.PlaneGeometry(20, 20);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x9fa8da, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.85;
    levelGroup.add(water);

    // Massive stepped ziggurat foundation
    const reef = createFoundationPlinth(0, 0, 10, 10, -2.5, groundY - 1.0, stonePal);
    levelGroup.add(reef);

    // Solid Central Monolith Core extending to groundY
    const centralTower = createPalaceTower(0, 0, 3.2, 3.0, 3.2, stonePal, groundY, true);
    levelGroup.add(centralTower);

    // 1. Stair 1 (South): from (-1, 0, 2) up to (1, 1, 2)
    const startTile = createGroundedTile(-2, 0, 2, 'start', stonePal, groundY);
    levelGroup.add(startTile);
    registerTile(startTile);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 2));

    const s1A = createGroundedTile(-1, 0, 2, 's1_a', stonePal, groundY);
    levelGroup.add(s1A);
    registerTile(s1A);
    graph.addNode('s1_a', new THREE.Vector3(-1, 0.5, 2));
    graph.addEdge('start', 's1_a');

    const stairS = createGroundedStairs(0, 0.5, 2, 'X+', 2, stonePal, groundY);
    levelGroup.add(stairS);

    const s1B = createGroundedTile(1, 1, 2, 's1_b', stonePal, groundY);
    levelGroup.add(s1B);
    registerTile(s1B);
    graph.addNode('s1_b', new THREE.Vector3(1, 1.5, 2));
    graph.addEdge('s1_a', 's1_b');

    // 2. Stair 2 (East): from (2, 1, 1) up to (2, 2, -1)
    const cornerSE = createGroundedTile(2, 1, 2, 'corner_se', stonePal, groundY);
    levelGroup.add(cornerSE);
    registerTile(cornerSE);
    graph.addNode('corner_se', new THREE.Vector3(2, 1.5, 2));
    graph.addEdge('s1_b', 'corner_se');

    const stairE = createGroundedStairs(2, 1.5, 0, 'Z-', 2, stonePal, groundY);
    levelGroup.add(stairE);

    const s2B = createGroundedTile(2, 2, -1, 's2_b', stonePal, groundY);
    levelGroup.add(s2B);
    registerTile(s2B);
    graph.addNode('s2_b', new THREE.Vector3(2, 2.5, -1));
    graph.addEdge('corner_se', 's2_b');

    // 3. Stair 3 (North): from (1, 2, -2) up to (-1, 3, -2)
    const cornerNE = createGroundedTile(2, 2, -2, 'corner_ne', stonePal, groundY);
    levelGroup.add(cornerNE);
    registerTile(cornerNE);
    graph.addNode('corner_ne', new THREE.Vector3(2, 2.5, -2));
    graph.addEdge('s2_b', 'corner_ne');

    const stairN = createGroundedStairs(0, 2.5, -2, 'X-', 2, stonePal, groundY);
    levelGroup.add(stairN);

    const s3B = createGroundedTile(-1, 3, -2, 's3_b', stonePal, groundY);
    levelGroup.add(s3B);
    registerTile(s3B);
    graph.addNode('s3_b', new THREE.Vector3(-1, 3.5, -2));
    graph.addEdge('corner_ne', 's3_b');

    const cornerNW = createGroundedTile(-2, 3, -2, 'corner_nw', stonePal, groundY);
    levelGroup.add(cornerNW);
    registerTile(cornerNW);
    graph.addNode('corner_nw', new THREE.Vector3(-2, 3.5, -2));
    graph.addEdge('s3_b', 'corner_nw');

    // 4. Central Rotator Pavilion
    const rotPavilion = new Rotator({
      id: 'penrose_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1,
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.45, 0.72),
      handleRadius: 0.45,
      dialColor: 0x1a237e,
      pegColor: 0xffd700
    });
    rotPavilion.group.position.set(0, 3, 0);
    levelGroup.add(rotPavilion.group);
    registerInteractable(rotPavilion);

    const rotTile1 = createBridgeTile(-1, 0, 0, 'rot_tile1', goldPal, 0.75);
    rotPavilion.group.add(rotTile1);
    registerTile(rotTile1);
    graph.addNode('rot_tile1', new THREE.Vector3(-1, 3.5, 0));

    const rotTile2 = createBridgeTile(0, 0, 0, 'rot_tile2', goldPal, 0.75);
    rotPavilion.group.add(rotTile2);
    registerTile(rotTile2);
    graph.addNode('rot_tile2', new THREE.Vector3(0, 3.5, 0));
    graph.addEdge('rot_tile1', 'rot_tile2');

    // 5. High Sanctum Goal Altar at (0, 3, -1)
    const goal = createGroundedGoal(0, 3, -1, 'goal', stonePal, 0xffd700, groundY);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(0, 3.5, -1));

    const updatePenroseConnections = (angle) => {
      graph.removeEdge('corner_nw', 'rot_tile1');
      graph.removeEdge('rot_tile2', 'goal');

      if (angle === 0) {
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
