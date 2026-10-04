// Level 3: 错视之桥 (The Optical Chasm) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createBridgeTile, createGroundedGoal, createDome, createPalaceTower, createGroundedStairs, createGroundedPillar, createFoundationPlinth } from '../geometry.js';
import { Rotator } from '../mechanisms.js';

export const level3 = {
  id: 3,
  title: '第三章 · 错视之桥',
  subtitle: 'The Optical Chasm',
  description: '视角即是现实。在等轴投影下，遥远的断崖近在咫尺。',
  theme: {
    skyTop: '#ede7f6',
    skyBottom: '#d1c4e9',
    stoneBase: '#9575cd',
    stoneSurface: '#ede7f6',
    accent: '#673ab7'
  },
  soundScale: 'mystic',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level3';
    scene.add(levelGroup);

    const stonePal = createPalette(0x9575cd, 0xf3e5f5, 0x673ab7);
    const armPal = createPalette(0xb39ddb, 0xffffff, 0x7e57c2);
    const groundY = -3.0;

    // 1. Lavender water mirror
    const waterGeom = new THREE.PlaneGeometry(20, 20);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0xce93d8, transparent: true, opacity: 0.8 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.85;
    levelGroup.add(water);

    // Foundation reef
    const reef = createFoundationPlinth(1.5, 0.5, 12, 8, -2.9, groundY - 1.0, stonePal);
    levelGroup.add(reef);

    // 2. Lower Fortress Tower (Solid building from groundY to Y=0)
    const lowerTower = createPalaceTower(-1.5, 0, 2.4, 0, 2.2, stonePal, groundY, true);
    levelGroup.add(lowerTower);

    const tStart = createGroundedTile(-2, 0, 0, 'start', stonePal, groundY);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tLowerEdge = createGroundedTile(-1, 0, 0, 'low_edge', stonePal, groundY);
    levelGroup.add(tLowerEdge);
    registerTile(tLowerEdge);
    graph.addNode('low_edge', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'low_edge');

    // 3. Grounded Pivot Plinth
    const pivotPlinth = createGroundedPillar(0, 0, -0.4, 0.65, stonePal, groundY);
    levelGroup.add(pivotPlinth);

    // Rotating Cantilever Arm with flush dial
    const armRotator = new Rotator({
      id: 'optical_arm',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially misaligned
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.45, 0.72),
      handleRadius: 0.45,
      dialColor: 0x7e57c2,
      pegColor: 0xffd54f
    });
    armRotator.group.position.set(0, 0, 0);
    levelGroup.add(armRotator.group);
    registerInteractable(armRotator);

    const armCenter = createBridgeTile(0, 0, 0, 'arm_pivot', armPal, 0.75);
    armRotator.group.add(armCenter);
    registerTile(armCenter);
    graph.addNode('arm_pivot', new THREE.Vector3(0, 0.5, 0));

    const armTip = createBridgeTile(1, 0, 0, 'arm_tip', armPal, 0.75);
    armRotator.group.add(armTip);
    registerTile(armTip);
    graph.addNode('arm_tip', new THREE.Vector3(1, 0.5, 0));
    graph.addEdge('arm_pivot', 'arm_tip');

    // 4. Higher Distant Citadel (Solid building from groundY to Y=4)
    // Sits in 3D at X=4, Y=2, Z=2, seamlessly aligning with (1, 0, 0)!
    const highTower = createPalaceTower(4.5, 0.5, 2.6, 2.0, 2.6, stonePal, groundY, true);
    levelGroup.add(highTower);

    const tHighLanding = createGroundedTile(4, 2, 2, 'high_landing', stonePal, groundY);
    levelGroup.add(tHighLanding);
    registerTile(tHighLanding);
    graph.addNode('high_landing', new THREE.Vector3(4, 2.5, 2));

    const tHigh2 = createGroundedTile(4, 2, 1, 'high_mid', stonePal, groundY);
    levelGroup.add(tHigh2);
    registerTile(tHigh2);
    graph.addNode('high_mid', new THREE.Vector3(4, 2.5, 1));
    graph.addEdge('high_landing', 'high_mid');

    const highStair = createGroundedStairs(4, 3, 0, 'Z-', 3, stonePal, groundY);
    levelGroup.add(highStair);
    const tStairTrigger = createGroundedTile(4, 3, 0, 'high_stair', stonePal, groundY);
    tStairTrigger.visible = false;
    levelGroup.add(tStairTrigger);
    registerTile(tStairTrigger);
    graph.addNode('high_stair', new THREE.Vector3(4, 3.5, 0));
    graph.addEdge('high_mid', 'high_stair');

    // Summit Altar at (4, 4, -1)
    const summitTower = createPalaceTower(4, -1, 2.0, 4.0, 2.0, stonePal, groundY, false);
    levelGroup.add(summitTower);

    const summitAltar = createGroundedGoal(4, 4, -1, 'goal', stonePal, 0xb388ff, groundY);
    levelGroup.add(summitAltar);
    registerTile(summitAltar);
    graph.addNode('goal', new THREE.Vector3(4, 4.5, -1));
    graph.addEdge('high_stair', 'goal');

    const summitDome = createDome(4, 4.2, -1, 0.65, 1.4, 0x673ab7, 0xffd54f);
    levelGroup.add(summitDome);

    const updateOpticalBridge = (angle) => {
      graph.removeEdge('low_edge', 'arm_pivot');
      graph.removeEdge('arm_tip', 'high_landing');
      graph.removeEdge('arm_pivot', 'high_landing');

      if (angle === 0) {
        graph.nodes.get('arm_pivot').position.set(0, 0.5, 0);
        graph.nodes.get('arm_tip').position.set(1, 0.5, 0);

        graph.addEdge('low_edge', 'arm_pivot');
        graph.addEdge('arm_tip', 'high_landing');
      } else if (angle === 180) {
        graph.nodes.get('arm_pivot').position.set(0, 0.5, 0);
        graph.nodes.get('arm_tip').position.set(-1, 0.5, 0);
        graph.addEdge('low_edge', 'arm_tip');
      } else {
        const rad = THREE.MathUtils.degToRad(angle);
        graph.nodes.get('arm_tip').position.set(Math.cos(rad), 0.5, Math.sin(rad));
      }
    };

    armRotator.onChange = updateOpticalBridge;
    updateOpticalBridge(armRotator.getAngle());

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [armRotator],
      cameraTarget: new THREE.Vector3(1.2, 1.5, 0.5),
      cameraZoom: 35
    };
  }
};
