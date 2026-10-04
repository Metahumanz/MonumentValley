// Level 2: 旋轴之径 (Path of the Pivot) - Masterpiece Overhaul
import { createPalette, createBlock, createWalkTile, createGoal, createDome, createPalaceTower, createPillar } from '../geometry.js';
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

    // Architectural color palettes
    const stonePal = createPalette(0x68b8ad, 0xe4f7f4, 0x41958b);
    const bridgePal = createPalette(0xb07d62, 0xffe2cc, 0x7c4935); // warm rich teak
    const waterPal = createPalette(0x80cbc4, 0xb2dfdb, 0x4db6ac);

    // 1. Tranquil Pastel Water Pool Base
    const waterGeom = new THREE.PlaneGeometry(18, 18);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x8fe2d8, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -3.0;
    levelGroup.add(water);

    // 2. Left Palace Tower (Firmly grounded in water)
    const leftTower = createPalaceTower(2, 6, 2, stonePal, true);
    leftTower.position.set(-3, -1.0, 0);
    levelGroup.add(leftTower);

    // Left Palace Grand Golden Dome (securely atop the tower)
    const leftDome = createDome(0.65, 1.4, 0x41958b, 0xffd54f);
    leftDome.position.set(-3, 2.1, 0);
    levelGroup.add(leftDome);

    // Walkway tiles on Left Palace terrace
    const tStart = createWalkTile(-3, 0, 1, 'start', stonePal);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-3, 0.5, 1));

    const tLeftEdge = createWalkTile(-2, 0, 1, 'left_edge', stonePal);
    levelGroup.add(tLeftEdge);
    registerTile(tLeftEdge);
    graph.addNode('left_edge', new THREE.Vector3(-2, 0.5, 1));
    graph.addEdge('start', 'left_edge');

    // Support block below tLeftEdge
    const leftEdgeBase = createBlock(1, 4, 1, stonePal);
    leftEdgeBase.position.set(-2, -2.0, 1);
    levelGroup.add(leftEdgeBase);

    // 3. Right Palace Sanctuary (Grounded in water)
    const rightTower = createPalaceTower(2, 6, 2, stonePal, true);
    rightTower.position.set(3, -1.0, 0);
    levelGroup.add(rightTower);

    const rightDome = createDome(0.65, 1.4, 0x41958b, 0xffd54f);
    rightDome.position.set(3, 2.1, 0);
    levelGroup.add(rightDome);

    const tRightEdge = createWalkTile(2, 0, 1, 'right_edge', stonePal);
    levelGroup.add(tRightEdge);
    registerTile(tRightEdge);
    graph.addNode('right_edge', new THREE.Vector3(2, 0.5, 1));

    const rightEdgeBase = createBlock(1, 4, 1, stonePal);
    rightEdgeBase.position.set(2, -2.0, 1);
    levelGroup.add(rightEdgeBase);

    // Sacred Geometry Golden Altar on Right Palace
    const goal = createGoal(3, 0, 1, 'goal', stonePal, 0xffd54f);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(3, 0.5, 1));
    graph.addEdge('right_edge', 'goal');

    // 4. Central Rotating Teak Bridge
    // Pivot Plinth rising from water
    const pivotPillar = createPillar(4.5, 0.55, stonePal);
    pivotPillar.position.set(0, -2.0, 1);
    levelGroup.add(pivotPillar);

    // Golden circular cog ring on plinth top
    const cogGeom = new THREE.CylinderGeometry(0.72, 0.72, 0.15, 24);
    const cogMat = new THREE.MeshBasicMaterial({ color: 0xffd54f });
    const cog = new THREE.Mesh(cogGeom, cogMat);
    cog.position.set(0, -0.4, 1);
    levelGroup.add(cog);

    // Rotator mechanism
    const bridgeRotator = new Rotator({
      id: 'bridge_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 0, // initially vertical (Z axis, disconnected)
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.5, 0.75), // flush on the front face of pivot
      handleRadius: 0.48,
      dialColor: 0x8d5b4c,
      pegColor: 0xffd54f
    });
    bridgeRotator.group.position.set(0, 0, 1);
    levelGroup.add(bridgeRotator.group);
    registerInteractable(bridgeRotator);

    // Bridge tiles (3 blocks)
    const bridgeTileNodes = [
      { id: 'b_neg', localPos: new THREE.Vector3(0, 0, -1) },
      { id: 'b_mid', localPos: new THREE.Vector3(0, 0, 0) },
      { id: 'b_pos', localPos: new THREE.Vector3(0, 0, 1) }
    ];

    bridgeTileNodes.forEach(b => {
      const tile = createWalkTile(b.localPos.x, b.localPos.y, b.localPos.z, b.id, bridgePal);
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
