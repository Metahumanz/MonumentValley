// Level 8: 幽谷水榭 (The Cascade Waterway) - Aesthetic Overhaul
import { createPalette, createBlock, createWalkTile, createGoal, createButton, createPalaceTower } from '../geometry.js';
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

    const stonePal = createPalette(0x2e7d32, 0xe8f8f5, 0x1b5e20);
    const bridgePal = createPalette(0xb07d62, 0xffe2cc, 0x7c4935);
    const grottoPal = createPalette(0x1b5e20, 0xc8e6c9, 0x0a390d);

    // Jade water reflection pool
    const waterGeom = new THREE.PlaneGeometry(18, 18);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x80deea, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -3.5;
    levelGroup.add(water);

    // 1. Entrance Pier (Start) at (-2, 0, 2)
    const pierTower = createPalaceTower(2, 6, 2, stonePal, true);
    pierTower.position.set(-2, -2, 2);
    levelGroup.add(pierTower);

    const tStart = createWalkTile(-2, 0, 2, 'start', stonePal);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 2));

    const tPier1 = createWalkTile(-1, 0, 2, 'pier_1', stonePal);
    levelGroup.add(tPier1);
    registerTile(tPier1);
    graph.addNode('pier_1', new THREE.Vector3(-1, 0.5, 2));
    graph.addEdge('start', 'pier_1');

    // 2. Central Rotatable T-Bridge with flush dial
    const tBridgeRotator = new Rotator({
      id: 't_bridge_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially misaligned
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.6, 0.75),
      handleRadius: 0.45,
      dialColor: 0x8d5b4c,
      pegColor: 0x69f0ae
    });
    tBridgeRotator.group.position.set(0, 0, 2);
    levelGroup.add(tBridgeRotator.group);
    registerInteractable(tBridgeRotator);

    const pivotBase = createBlock(1, 5, 1, stonePal);
    pivotBase.position.set(0, -2.5, 2);
    levelGroup.add(pivotBase);

    const tPivotTile = createWalkTile(0, 0, 0, 'tb_center', bridgePal);
    tBridgeRotator.group.add(tPivotTile);
    registerTile(tPivotTile);
    graph.addNode('tb_center', new THREE.Vector3(0, 0.5, 2));

    const tArmTile = createWalkTile(1, 0, 0, 'tb_arm', bridgePal);
    tBridgeRotator.group.add(tArmTile);
    registerTile(tArmTile);
    graph.addNode('tb_arm', new THREE.Vector3(1, 0.5, 2));
    graph.addEdge('tb_center', 'tb_arm');

    // 3. Switch Terrace at (2, 0, 2)
    const switchTower = createPalaceTower(2, 6, 2, stonePal, true);
    switchTower.position.set(2, -2, 1.5);
    levelGroup.add(switchTower);

    const tSwitchEdge = createWalkTile(2, 0, 2, 'switch_edge', stonePal);
    levelGroup.add(tSwitchEdge);
    registerTile(tSwitchEdge);
    graph.addNode('switch_edge', new THREE.Vector3(2, 0.5, 2));

    const btnWater = createButton(2, 0, 1, 'btn_water', 0x00e676, stonePal);
    levelGroup.add(btnWater);
    registerTile(btnWater);
    graph.addNode('btn_water', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('switch_edge', 'btn_water');

    // 4. Submerged Lower Grotto & Goal Shrine
    const sunkenGrotto = new THREE.Group();
    sunkenGrotto.position.y = -2;
    levelGroup.add(sunkenGrotto);

    const tSub1 = createWalkTile(0, 0, 0, 'sub_1', grottoPal);
    sunkenGrotto.add(tSub1);
    registerTile(tSub1);
    graph.addNode('sub_1', new THREE.Vector3(0, 0.5, 0));

    const tSub2 = createWalkTile(0, 1, -1, 'sub_2', grottoPal);
    sunkenGrotto.add(tSub2);
    registerTile(tSub2);
    graph.addNode('sub_2', new THREE.Vector3(0, 1.5, -1));

    const goal = createGoal(0, 2, -2, 'goal', grottoPal, 0x69f0ae);
    sunkenGrotto.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(0, 2.5, -2));

    const grottoBase = createBlock(3, 8, 3, stonePal);
    grottoBase.position.set(0, -2, -1.5);
    sunkenGrotto.add(grottoBase);

    const updateTBridge = (angle) => {
      graph.removeEdge('pier_1', 'tb_center');
      graph.removeEdge('tb_arm', 'switch_edge');
      graph.removeEdge('tb_center', 'sub_1');

      if (angle === 0) {
        graph.nodes.get('tb_center').position.set(0, 0.5, 2);
        graph.nodes.get('tb_arm').position.set(1, 0.5, 2);
        graph.addEdge('pier_1', 'tb_center');
        graph.addEdge('tb_arm', 'switch_edge');
      } else if (angle === 90 && waterDrained) {
        graph.addEdge('pier_1', 'tb_center');
        graph.addEdge('tb_center', 'sub_1');
      }
    };

    let waterDrained = false;

    const onButtonStep = (tileId) => {
      if (tileId === 'btn_water' && !waterDrained) {
        waterDrained = true;
        sound.playSwitch();

        new TWEEN.Tween(btnWater.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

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
