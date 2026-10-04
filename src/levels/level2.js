// Level 2: 旋轴之径 (Path of the Pivot)
import { createBlock, createWalkTile, createGoal, createDome, createPillar } from '../geometry.js';
import { Rotator } from '../mechanisms.js';

export const level2 = {
  id: 2,
  title: '第二章 · 旋轴之径',
  subtitle: 'Path of the Pivot',
  description: '旋转枢轴，桥接虚空两岸的断径。',
  theme: {
    skyTop: '#e0f2f1',
    skyBottom: '#b2dfdb',
    stoneBase: '#80cbc4',
    stoneSurface: '#e8f5e9',
    accent: '#00897b'
  },
  soundScale: 'default',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level2';
    scene.add(levelGroup);

    // Decorative background minarets
    const minaret1 = createDome(0.5, 1.2, 0x4db6ac);
    minaret1.position.set(-3.5, 4, -2);
    levelGroup.add(minaret1);
    const pil1 = createPillar(4, 0.3, 0x80cbc4);
    pil1.position.set(-3.5, 2, -2);
    levelGroup.add(pil1);

    const minaret2 = createDome(0.5, 1.2, 0x4db6ac);
    minaret2.position.set(3.5, 4, -2);
    levelGroup.add(minaret2);
    const pil2 = createPillar(4, 0.3, 0x80cbc4);
    pil2.position.set(3.5, 2, -2);
    levelGroup.add(pil2);

    // 1. Left Platform (Start)
    const leftCoords = [
      { id: 'start', x: -3, y: 0, z: 0 },
      { id: 'left_edge', x: -2, y: 0, z: 0 }
    ];

    leftCoords.forEach(c => {
      const tile = createWalkTile(c.x, c.y, c.z, c.id, 0x80cbc4, 0xe8f5e9);
      levelGroup.add(tile);
      registerTile(tile);
      graph.addNode(c.id, new THREE.Vector3(c.x, c.y + 0.5, c.z));

      // Pillar support below
      const col = createBlock(1, 3, 1, 0x4db6ac);
      col.position.set(c.x, c.y - 2, c.z);
      levelGroup.add(col);
    });
    graph.addEdge('start', 'left_edge');

    // 2. Right Platform (Goal)
    const rightCoords = [
      { id: 'right_edge', x: 2, y: 0, z: 0 },
      { id: 'goal', x: 3, y: 0, z: 0 }
    ];

    const rEdgeTile = createWalkTile(2, 0, 0, 'right_edge', 0x80cbc4, 0xe8f5e9);
    levelGroup.add(rEdgeTile);
    registerTile(rEdgeTile);
    graph.addNode('right_edge', new THREE.Vector3(2, 0.5, 0));
    const rCol1 = createBlock(1, 3, 1, 0x4db6ac);
    rCol1.position.set(2, -2, 0);
    levelGroup.add(rCol1);

    const goalTile = createGoal(3, 0, 0, 'goal', 0x00897b);
    levelGroup.add(goalTile);
    registerTile(goalTile);
    graph.addNode('goal', new THREE.Vector3(3, 0.5, 0));
    const rCol2 = createBlock(1, 3, 1, 0x4db6ac);
    rCol2.position.set(3, -2, 0);
    levelGroup.add(rCol2);

    graph.addEdge('right_edge', 'goal');

    // 3. Central Rotatable Bridge
    // Pivot at (0, 0, 0). Length = 3 blocks (-1, 0, 1) along Z when angle = 0, along X when angle = 90
    const bridgeRotator = new Rotator({
      id: 'bridge_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 0, // initially vertical (Z axis, disconnected)
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -1.8, 1.2),
      handlePegs: 3,
      handleRadius: 0.6,
      handleRotation: { x: Math.PI / 4, y: 0, z: 0 }
    });
    bridgeRotator.group.position.set(0, 0, 0);
    levelGroup.add(bridgeRotator.group);
    registerInteractable(bridgeRotator);

    // Pivot support column
    const pivotPillar = createPillar(4, 0.45, 0x00796b);
    pivotPillar.position.set(0, -2, 0);
    levelGroup.add(pivotPillar);

    // Bridge tiles inside rotator
    const bridgeTileNodes = [
      { id: 'b_neg', localPos: new THREE.Vector3(0, 0, -1) },
      { id: 'b_mid', localPos: new THREE.Vector3(0, 0, 0) },
      { id: 'b_pos', localPos: new THREE.Vector3(0, 0, 1) }
    ];

    bridgeTileNodes.forEach(b => {
      const tile = createWalkTile(b.localPos.x, b.localPos.y, b.localPos.z, b.id, 0x80cbc4, 0xe8f5e9);
      bridgeRotator.group.add(tile);
      registerTile(tile);
      // Graph nodes for bridge (their positions update or we use world positions when snapped)
      graph.addNode(b.id, new THREE.Vector3(0, 0.5, 0));
    });

    graph.addEdge('b_neg', 'b_mid');
    graph.addEdge('b_mid', 'b_pos');

    // Update dynamic node positions & connections based on rotator angle
    const updateBridgeConnections = (angle) => {
      const isAlignedX = (angle === 90 || angle === 270);
      
      if (isAlignedX) {
        if (angle === 90) {
          // b_neg rotated to (+1, 0, 0), b_pos rotated to (-1, 0, 0)
          graph.nodes.get('b_pos').position.set(-1, 0.5, 0);
          graph.nodes.get('b_mid').position.set(0, 0.5, 0);
          graph.nodes.get('b_neg').position.set(1, 0.5, 0);
          graph.addEdge('left_edge', 'b_pos');
          graph.addEdge('b_neg', 'right_edge');
        } else {
          // angle === 270: b_pos is (+1, 0, 0), b_neg is (-1, 0, 0)
          graph.nodes.get('b_neg').position.set(-1, 0.5, 0);
          graph.nodes.get('b_mid').position.set(0, 0.5, 0);
          graph.nodes.get('b_pos').position.set(1, 0.5, 0);
          graph.addEdge('left_edge', 'b_neg');
          graph.addEdge('b_pos', 'right_edge');
        }
      } else {
        // Disconnected along X
        graph.removeEdge('left_edge', 'b_pos');
        graph.removeEdge('left_edge', 'b_neg');
        graph.removeEdge('b_neg', 'right_edge');
        graph.removeEdge('b_pos', 'right_edge');

        // Restore Z alignment positions
        const sign = angle === 0 ? 1 : -1;
        graph.nodes.get('b_neg').position.set(0, 0.5, -sign);
        graph.nodes.get('b_mid').position.set(0, 0.5, 0);
        graph.nodes.get('b_pos').position.set(0, 0.5, sign);
      }
    };

    bridgeRotator.onChange = updateBridgeConnections;
    updateBridgeConnections(bridgeRotator.getAngle());

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [bridgeRotator],
      cameraTarget: new THREE.Vector3(0, 0, 0),
      cameraZoom: 38
    };
  }
};
