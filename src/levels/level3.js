// Level 3: 错视之桥 (The Optical Chasm) - Aesthetic Overhaul
import { createPalette, createBlock, createWalkTile, createGoal, createDome, createPalaceTower, createStairs } from '../geometry.js';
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

    // Lavender water pool base
    const waterGeom = new THREE.PlaneGeometry(18, 18);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0xce93d8, transparent: true, opacity: 0.75 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -3.5;
    levelGroup.add(water);

    // 1. Lower Tower (Foreground: Y=0, Z=0)
    const lowerTower = createPalaceTower(2, 6, 2, stonePal, true);
    lowerTower.position.set(-1.5, -2, 0);
    levelGroup.add(lowerTower);

    const minaret1 = createDome(0.55, 1.2, 0x7e57c2, 0xffd54f);
    minaret1.position.set(-2, 1.2, -0.8);
    levelGroup.add(minaret1);

    const tStart = createWalkTile(-2, 0, 0, 'start', stonePal);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tLowerEdge = createWalkTile(-1, 0, 0, 'low_edge', stonePal);
    levelGroup.add(tLowerEdge);
    registerTile(tLowerEdge);
    graph.addNode('low_edge', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'low_edge');

    // 2. Rotating Segment attached to Lower Tower at (0, 0, 0)
    const armRotator = new Rotator({
      id: 'optical_arm',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially misaligned
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.6, 0.65),
      handleRadius: 0.45,
      dialColor: 0x7e57c2,
      pegColor: 0xffd54f
    });
    armRotator.group.position.set(0, 0, 0);
    levelGroup.add(armRotator.group);
    registerInteractable(armRotator);

    // Grounded pivot plinth
    const pivotBase = createBlock(1, 4, 1, stonePal);
    pivotBase.position.set(0, -2, 0);
    levelGroup.add(pivotBase);

    // Pivot center tile
    const armCenter = createWalkTile(0, 0, 0, 'arm_pivot', armPal);
    armRotator.group.add(armCenter);
    registerTile(armCenter);
    graph.addNode('arm_pivot', new THREE.Vector3(0, 0.5, 0));

    // Rotating bridge arm tip
    const armTip = createWalkTile(1, 0, 0, 'arm_tip', armPal);
    armRotator.group.add(armTip);
    registerTile(armTip);
    graph.addNode('arm_tip', new THREE.Vector3(1, 0.5, 0));
    graph.addEdge('arm_pivot', 'arm_tip');

    // 3. Higher Distant Tower (In 3D: X=4, Y=2, Z=2)
    // Seamlessly aligns with (1, 0, 0) in orthographic projection!
    const highTower = createPalaceTower(2.5, 8, 2.5, stonePal, true);
    highTower.position.set(4.5, -1, 1.5);
    levelGroup.add(highTower);

    const tHighLanding = createWalkTile(4, 2, 2, 'high_landing', stonePal);
    levelGroup.add(tHighLanding);
    registerTile(tHighLanding);
    graph.addNode('high_landing', new THREE.Vector3(4, 2.5, 2));

    const tHigh2 = createWalkTile(4, 2, 1, 'high_mid', stonePal);
    levelGroup.add(tHigh2);
    registerTile(tHigh2);
    graph.addNode('high_mid', new THREE.Vector3(4, 2.5, 1));
    graph.addEdge('high_landing', 'high_mid');

    const highStair = createStairs(4, 3, 0, 'Z-', 3, stonePal);
    levelGroup.add(highStair);
    const tStairTrigger = createWalkTile(4, 3, 0, 'high_stair', stonePal);
    tStairTrigger.visible = false;
    levelGroup.add(tStairTrigger);
    registerTile(tStairTrigger);
    graph.addNode('high_stair', new THREE.Vector3(4, 3.5, 0));
    graph.addEdge('high_mid', 'high_stair');

    // Summit Altar at (4, 4, -1)
    const summitAltar = createGoal(4, 4, -1, 'goal', stonePal, 0xb388ff);
    levelGroup.add(summitAltar);
    registerTile(summitAltar);
    graph.addNode('goal', new THREE.Vector3(4, 4.5, -1));
    graph.addEdge('high_stair', 'goal');

    const summitDome = createDome(0.65, 1.4, 0x673ab7, 0xffd54f);
    summitDome.position.set(4, 5.5, -2);
    levelGroup.add(summitDome);

    // Optical connection logic:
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
