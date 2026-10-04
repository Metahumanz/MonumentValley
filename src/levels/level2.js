// Level 2: 旋轴之径 (Path of the Pivot) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createBridgeTile, createGroundedGoal, createDome, createPalaceTower, createGroundedPillar, createFoundationPlinth } from '../geometry.js';
import { Rotator } from '../mechanisms.js';

export const level2 = {
  id: 2,
  title: '第二章 · 旋轴之径',
  subtitle: 'Path of the Pivot',
  description: '轻旋雕金轮盘，拼合横跨青玉水榭的浮桥。',
  theme: {
    skyTop: '#d5f0eb',
    skyBottom: '#a9dfd8',
    stoneBase: '#68b8ad',
    stoneSurface: '#e4f7f4',
    accent: '#00897b'
  },
  soundScale: 'default',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level2';
    scene.add(levelGroup);

    const stonePal = createPalette(0x68b8ad, 0xe4f7f4, 0x41958b);
    const bridgePal = createPalette(0xb07d62, 0xffe2cc, 0x7c4935);
    const groundY = -3.0;

    // 1. Serene Turquoise Water Base
    const waterGeom = new THREE.PlaneGeometry(20, 20);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x8fe2d8, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.85;
    levelGroup.add(water);

    // Submerged foundation reef
    const reef = createFoundationPlinth(0, 0.5, 12, 6, -2.9, groundY - 1.0, stonePal);
    levelGroup.add(reef);

    // 2. Left Palace Tower (Solid grounded building)
    const leftTower = createPalaceTower(-3, 0, 2.2, 2.0, 2.2, stonePal, groundY, true);
    levelGroup.add(leftTower);

    const leftDome = createDome(-3, 2.2, 0, 0.7, 1.4, 0x41958b, 0xffd54f);
    levelGroup.add(leftDome);

    // Grounded Left Walkway (Solid ramparts from groundY to Y=0)
    const tStart = createGroundedTile(-3, 0, 1, 'start', stonePal, groundY);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-3, 0.5, 1));

    const tLeftEdge = createGroundedTile(-2, 0, 1, 'left_edge', stonePal, groundY);
    levelGroup.add(tLeftEdge);
    registerTile(tLeftEdge);
    graph.addNode('left_edge', new THREE.Vector3(-2, 0.5, 1));
    graph.addEdge('start', 'left_edge');

    // 3. Right Palace Sanctuary (Solid grounded building)
    const rightTower = createPalaceTower(3, 0, 2.2, 2.0, 2.2, stonePal, groundY, true);
    levelGroup.add(rightTower);

    const rightDome = createDome(3, 2.2, 0, 0.7, 1.4, 0x41958b, 0xffd54f);
    levelGroup.add(rightDome);

    // Grounded Right Walkway & Goal Altar
    const tRightEdge = createGroundedTile(2, 0, 1, 'right_edge', stonePal, groundY);
    levelGroup.add(tRightEdge);
    registerTile(tRightEdge);
    graph.addNode('right_edge', new THREE.Vector3(2, 0.5, 1));

    const goal = createGroundedGoal(3, 0, 1, 'goal', stonePal, 0xffd54f, groundY);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(3, 0.5, 1));
    graph.addEdge('right_edge', 'goal');

    // 4. Central Solid Pivot Plinth (Massive pillar rooted into the water bed)
    const pivotPlinth = createGroundedPillar(0, 1, -0.4, 0.65, stonePal, groundY);
    levelGroup.add(pivotPlinth);

    // Golden circular cog ring on plinth top
    const cogGeom = new THREE.CylinderGeometry(0.72, 0.72, 0.14, 24);
    const cogMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
    const cog = new THREE.Mesh(cogGeom, cogMat);
    cog.position.set(0, -0.32, 1);
    levelGroup.add(cog);

    // Rotator Mechanism with flush brass dial
    const bridgeRotator = new Rotator({
      id: 'bridge_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 0, // initially vertical (Z axis, disconnected)
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.45, 0.72),
      handleRadius: 0.46,
      dialColor: 0x8d5b4c,
      pegColor: 0xffd54f
    });
    bridgeRotator.group.position.set(0, 0, 1);
    levelGroup.add(bridgeRotator.group);
    registerInteractable(bridgeRotator);

    // Solid Teak Bridge Girder (3 blocks with solid thickness)
    const bridgeTileNodes = [
      { id: 'b_neg', localPos: new THREE.Vector3(0, 0, -1) },
      { id: 'b_mid', localPos: new THREE.Vector3(0, 0, 0) },
      { id: 'b_pos', localPos: new THREE.Vector3(0, 0, 1) }
    ];

    bridgeTileNodes.forEach(b => {
      const tile = createBridgeTile(b.localPos.x, b.localPos.y, b.localPos.z, b.id, bridgePal, 0.75);
      bridgeRotator.group.add(tile);
      registerTile(tile);
      graph.addNode(b.id, new THREE.Vector3(0, 0.5, 1));
    });

    graph.addEdge('b_neg', 'b_mid');
    graph.addEdge('b_mid', 'b_pos');

    // Dynamic Connections logic
    const updateBridgeConnections = (angle) => {
      const isAlignedX = (angle === 90 || angle === 270);
      
      if (isAlignedX) {
        if (angle === 90) {
          graph.nodes.get('b_pos').position.set(-1, 0.5, 1);
          graph.nodes.get('b_mid').position.set(0, 0.5, 1);
          graph.nodes.get('b_neg').position.set(1, 0.5, 1);
          graph.addEdge('left_edge', 'b_pos');
          graph.addEdge('b_neg', 'right_edge');
        } else {
          graph.nodes.get('b_neg').position.set(-1, 0.5, 1);
          graph.nodes.get('b_mid').position.set(0, 0.5, 1);
          graph.nodes.get('b_pos').position.set(1, 0.5, 1);
          graph.addEdge('left_edge', 'b_neg');
          graph.addEdge('b_pos', 'right_edge');
        }
      } else {
        graph.removeEdge('left_edge', 'b_pos');
        graph.removeEdge('left_edge', 'b_neg');
        graph.removeEdge('b_neg', 'right_edge');
        graph.removeEdge('b_pos', 'right_edge');

        const sign = angle === 0 ? 1 : -1;
        graph.nodes.get('b_neg').position.set(0, 0.5, 1 - sign);
        graph.nodes.get('b_mid').position.set(0, 0.5, 1);
        graph.nodes.get('b_pos').position.set(0, 0.5, 1 + sign);
      }
    };

    bridgeRotator.onChange = updateBridgeConnections;
    updateBridgeConnections(bridgeRotator.getAngle());

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [bridgeRotator],
      cameraTarget: new THREE.Vector3(0, 0.5, 0.5),
      cameraZoom: 35
    };
  }
};
