// Level 3: 错视之桥 (The Optical Chasm)
// The signature Monument Valley impossible geometry: two towers separated in 3D depth align perfectly in isometric view!
import { createBlock, createWalkTile, createGoal, createDome, createPillar, createStairs } from '../geometry.js';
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

    // 1. Lower Tower (Foreground: Y=0, Z=0)
    // Starting platform: (-2, 0, 0) -> (-1, 0, 0)
    const tStart = createWalkTile(-2, 0, 0, 'start', 0x9575cd, 0xf3e5f5);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tLowerEdge = createWalkTile(-1, 0, 0, 'low_edge', 0x9575cd, 0xf3e5f5);
    levelGroup.add(tLowerEdge);
    registerTile(tLowerEdge);
    graph.addNode('low_edge', new THREE.Vector3(-1, 0.5, 0));

    graph.addEdge('start', 'low_edge');

    // Tower 1 base structure
    const baseCol1 = createBlock(2, 4, 1.5, 0x7e57c2);
    baseCol1.position.set(-1.5, -2, 0);
    levelGroup.add(baseCol1);

    const minaret1 = createDome(0.45, 1.1, 0xb39ddb);
    minaret1.position.set(-2.5, 1.5, 0);
    levelGroup.add(minaret1);

    // 2. Rotating Segment attached to Tower 1 at (0, 0, 0)
    // Length: 2 blocks (at local 0,0,0 and 1,0,0)
    const armRotator = new Rotator({
      id: 'optical_arm',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially rotated at 90 deg (misaligned)
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -1.5, 0.8),
      handlePegs: 4,
      handleRadius: 0.55
    });
    armRotator.group.position.set(0, 0, 0);
    levelGroup.add(armRotator.group);
    registerInteractable(armRotator);

    const pivotPillar = createPillar(3, 0.4, 0x5e35b1);
    pivotPillar.position.set(0, -1.5, 0);
    levelGroup.add(pivotPillar);

    // Pivot center tile
    const armCenter = createWalkTile(0, 0, 0, 'arm_pivot', 0x9575cd, 0xf3e5f5);
    armRotator.group.add(armCenter);
    registerTile(armCenter);
    graph.addNode('arm_pivot', new THREE.Vector3(0, 0.5, 0));

    // Rotating bridge arm tip
    const armTip = createWalkTile(1, 0, 0, 'arm_tip', 0x9575cd, 0xf3e5f5);
    armRotator.group.add(armTip);
    registerTile(armTip);
    graph.addNode('arm_tip', new THREE.Vector3(1, 0.5, 0));

    graph.addEdge('arm_pivot', 'arm_tip');

    // 3. Higher Distant Tower (Separated in 3D: k=2 => X=4, Y=2, Z=2)
    // In isometric orthographic projection, (4, 2, 2) is visually DIRECTLY ADJACENT to (1, 0, 0)!
    const highBase = createBlock(2.5, 6, 2, 0x7e57c2);
    highBase.position.set(4.5, -1, 2);
    levelGroup.add(highBase);

    // Walkable landing tile at (4, 2, 2)
    const tHighLanding = createWalkTile(4, 2, 2, 'high_landing', 0x9575cd, 0xf3e5f5);
    levelGroup.add(tHighLanding);
    registerTile(tHighLanding);
    graph.addNode('high_landing', new THREE.Vector3(4, 2.5, 2));

    // Pathway leading to summit
    const tHigh2 = createWalkTile(4, 2, 1, 'high_mid', 0x9575cd, 0xf3e5f5);
    levelGroup.add(tHigh2);
    registerTile(tHigh2);
    graph.addNode('high_mid', new THREE.Vector3(4, 2.5, 1));
    graph.addEdge('high_landing', 'high_mid');

    const highStair = createStairs(4, 3, 0, 'Z-', 3, 0x9575cd, 0xf3e5f5);
    levelGroup.add(highStair);
    const tStairTrigger = createWalkTile(4, 3, 0, 'high_stair', 0x9575cd, 0xf3e5f5);
    tStairTrigger.visible = false;
    levelGroup.add(tStairTrigger);
    registerTile(tStairTrigger);
    graph.addNode('high_stair', new THREE.Vector3(4, 3.5, 0));
    graph.addEdge('high_mid', 'high_stair');

    // Summit Altar at (4, 4, -1)
    const summitAltar = createGoal(4, 4, -1, 'goal', 0xb388ff);
    levelGroup.add(summitAltar);
    registerTile(summitAltar);
    graph.addNode('goal', new THREE.Vector3(4, 4.5, -1));
    graph.addEdge('high_stair', 'goal');

    // Summit crown dome
    const summitDome = createDome(0.6, 1.4, 0xd1c4e9);
    summitDome.position.set(4, 5.5, -2);
    levelGroup.add(summitDome);

    // Optical connection logic:
    // When armRotator is at angle === 0:
    // arm_pivot connects to low_edge (-1, 0, 0)
    // arm_tip (at 1, 0, 0) connects OPTICALLY to high_landing (at 4, 2, 2)!
    const updateOpticalBridge = (angle) => {
      // Clean previous connections
      graph.removeEdge('low_edge', 'arm_pivot');
      graph.removeEdge('arm_tip', 'high_landing');
      graph.removeEdge('arm_pivot', 'high_landing');

      if (angle === 0) {
        // Perfect optical alignment!
        graph.nodes.get('arm_pivot').position.set(0, 0.5, 0);
        graph.nodes.get('arm_tip').position.set(1, 0.5, 0);

        graph.addEdge('low_edge', 'arm_pivot');
        graph.addEdge('arm_tip', 'high_landing'); // THE ILLUSION EDGE!
      } else if (angle === 180) {
        // Arm points backwards: arm_tip is at (-1, 0, 0)
        graph.nodes.get('arm_pivot').position.set(0, 0.5, 0);
        graph.nodes.get('arm_tip').position.set(-1, 0.5, 0);
        graph.addEdge('low_edge', 'arm_tip');
      } else {
        // Disconnected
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
      cameraTarget: new THREE.Vector3(1.5, 1.5, 0.5),
      cameraZoom: 36
    };
  }
};
