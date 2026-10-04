// Level 8: 幽谷水榭 (The Cascade Waterway)
// Escher's infinite waterfall inspired architecture with aqueducts, T-rotator, and drain switch
import { createBlock, createWalkTile, createGoal, createButton, createPillar, createStairs } from '../geometry.js';
import { Rotator } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level8 = {
  id: 8,
  title: '第八章 · 幽谷水榭',
  subtitle: 'The Cascade Waterway',
  description: '碧玉回廊与回旋水道。引水归壑，显露深潭古径。',
  theme: {
    skyTop: '#e8f5e9',
    skyBottom: '#c8e6c9',
    stoneBase: '#2e7d32',
    stoneSurface: '#e8f8f5',
    accent: '#00e676'
  },
  soundScale: 'dawn',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level8';
    scene.add(levelGroup);

    // Flowing water stream strip (animated in update loop)
    const streamGeom = new THREE.PlaneGeometry(0.8, 6);
    const streamMat = new THREE.MeshBasicMaterial({ color: 0x80deea, transparent: true, opacity: 0.75 });
    const streamMesh = new THREE.Mesh(streamGeom, streamMat);
    streamMesh.rotation.x = -Math.PI / 2;
    streamMesh.position.set(-1.5, 0.05, 0);
    levelGroup.add(streamMesh);

    // 1. Entrance Pier (Start) at (-2, 0, 2)
    const tStart = createWalkTile(-2, 0, 2, 'start', 0x2e7d32, 0xe8f8f5);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 2));

    const tPier1 = createWalkTile(-1, 0, 2, 'pier_1', 0x2e7d32, 0xe8f8f5);
    levelGroup.add(tPier1);
    registerTile(tPier1);
    graph.addNode('pier_1', new THREE.Vector3(-1, 0.5, 2));
    graph.addEdge('start', 'pier_1');

    // 2. Central Rotatable T-Bridge at (0, 0, 2)
    // Arms at (0,0,0), (-1,0,0) and (0,0,-1)
    const tBridgeRotator = new Rotator({
      id: 't_bridge_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially misaligned
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -1.6, 0.8),
      handlePegs: 4,
      handleRadius: 0.55
    });
    tBridgeRotator.group.position.set(0, 0, 2);
    levelGroup.add(tBridgeRotator.group);
    registerInteractable(tBridgeRotator);

    const tPivotTile = createWalkTile(0, 0, 0, 'tb_center', 0x2e7d32, 0xe8f8f5);
    tBridgeRotator.group.add(tPivotTile);
    registerTile(tPivotTile);
    graph.addNode('tb_center', new THREE.Vector3(0, 0.5, 2));

    const tArmTile = createWalkTile(1, 0, 0, 'tb_arm', 0x2e7d32, 0xe8f8f5);
    tBridgeRotator.group.add(tArmTile);
    registerTile(tArmTile);
    graph.addNode('tb_arm', new THREE.Vector3(1, 0.5, 2));
    graph.addEdge('tb_center', 'tb_arm');

    // 3. Switch Terrace at (2, 0, 2)
    const tSwitchEdge = createWalkTile(2, 0, 2, 'switch_edge', 0x2e7d32, 0xe8f8f5);
    levelGroup.add(tSwitchEdge);
    registerTile(tSwitchEdge);
    graph.addNode('switch_edge', new THREE.Vector3(2, 0.5, 2));

    const btnWater = createButton(2, 0, 1, 'btn_water', 0x00e676, 0x2e7d32);
    levelGroup.add(btnWater);
    registerTile(btnWater);
    graph.addNode('btn_water', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('switch_edge', 'btn_water');

    // 4. Submerged Lower Path & Goal Grotto
    // Initially sunken at Y = -2, rises when switch is triggered
    const sunkenGrotto = new THREE.Group();
    sunkenGrotto.position.y = -2;
    levelGroup.add(sunkenGrotto);

    const tSub1 = createWalkTile(0, 0, 0, 'sub_1', 0x1b5e20, 0xc8e6c9);
    sunkenGrotto.add(tSub1);
    registerTile(tSub1);
    graph.addNode('sub_1', new THREE.Vector3(0, 0.5, 0));

    const tSub2 = createWalkTile(0, 1, -1, 'sub_2', 0x1b5e20, 0xc8e6c9);
    sunkenGrotto.add(tSub2);
    registerTile(tSub2);
    graph.addNode('sub_2', new THREE.Vector3(0, 1.5, -1));

    const goal = createGoal(0, 2, -2, 'goal', 0x69f0ae);
    sunkenGrotto.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(0, 2.5, -2));

    // Support pillars
    const p1 = createPillar(6, 0.35, 0x1b5e20);
    p1.position.set(-2, 1, -2);
    levelGroup.add(p1);

    // Rotator connection logic
    const updateTBridge = (angle) => {
      graph.removeEdge('pier_1', 'tb_center');
      graph.removeEdge('tb_arm', 'switch_edge');
      graph.removeEdge('tb_center', 'sub_1');

      if (angle === 0) {
        // Aligned between pier_1 and switch_edge
        graph.nodes.get('tb_center').position.set(0, 0.5, 2);
        graph.nodes.get('tb_arm').position.set(1, 0.5, 2);
        graph.addEdge('pier_1', 'tb_center');
        graph.addEdge('tb_arm', 'switch_edge');
      } else if (angle === 90 && waterDrained) {
        // Points North into sunken grotto
        graph.addEdge('pier_1', 'tb_center');
        graph.addEdge('tb_center', 'sub_1');
      }
    };

    let waterDrained = false;

    // Switch step callback
    const onButtonStep = (tileId) => {
      if (tileId === 'btn_water' && !waterDrained) {
        waterDrained = true;
        sound.playSwitch();

        new TWEEN.Tween(btnWater.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        // Grotto rises out of water
        new TWEEN.Tween(sunkenGrotto.position)
          .to({ y: 0 }, 1000)
          .easing(TWEEN.Easing.Back.Out)
          .onComplete(() => {
            sound.playRotateSnap();
            graph.addEdge('sub_1', 'sub_2');
            graph.addEdge('sub_2', 'goal');
            updateTBridge(tBridgeRotator.getAngle());
          })
          .start();
      }
    };

    tBridgeRotator.onChange = updateTBridge;
    updateTBridge(tBridgeRotator.getAngle());

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [tBridgeRotator],
      onStep: onButtonStep,
      cameraTarget: new THREE.Vector3(0, 0.8, 0.5),
      cameraZoom: 35
    };
  }
};
