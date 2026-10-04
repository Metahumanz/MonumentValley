// Level 4: 浮升回廊 (The Floating Terrace) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createBridgeTile, createGroundedGoal, createGroundedButton, createDome, createPalaceTower, createFoundationPlinth } from '../geometry.js';
import { Slider } from '../mechanisms.js';
import { sound } from '../audio.js';

export const level4 = {
  id: 4,
  title: '第四章 · 浮升回廊',
  subtitle: 'The Floating Terrace',
  description: '升降梯连接多重回廊。寻访中层机关，开启天台圣所。',
  theme: {
    skyTop: '#ffecb3',
    skyBottom: '#ffccbc',
    stoneBase: '#ff8a65',
    stoneSurface: '#fff3e0',
    accent: '#d84315'
  },
  soundScale: 'desert',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level4';
    scene.add(levelGroup);

    const stonePal = createPalette(0xff8a65, 0xfff3e0, 0xd84315);
    const elevPal = createPalette(0xffb74d, 0xfff8e1, 0xe65100);
    const groundY = -3.0;

    // Water base
    const waterGeom = new THREE.PlaneGeometry(20, 20);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0xffab91, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.85;
    levelGroup.add(water);

    // Foundation plinth
    const reef = createFoundationPlinth(0, -0.5, 10, 8, -2.9, groundY - 1.0, stonePal);
    levelGroup.add(reef);

    // Grand backdrop palace
    const backPalace = createPalaceTower(-2.5, -2, 2.5, 4.5, 2.2, stonePal, groundY, true);
    levelGroup.add(backPalace);

    const crownDome = createDome(-2.5, 4.7, -2, 0.7, 1.4, 0xd84315, 0xffd54f);
    levelGroup.add(crownDome);

    // 1. Bottom Floor (Y = 0)
    const tStart = createGroundedTile(-2, 0, 0, 'start', stonePal, groundY);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tBottomEdge = createGroundedTile(-1, 0, 0, 'bottom_edge', stonePal, groundY);
    levelGroup.add(tBottomEdge);
    registerTile(tBottomEdge);
    graph.addNode('bottom_edge', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'bottom_edge');

    // 2. Middle Floor (Y = 2)
    const midTower = createPalaceTower(1.5, 0, 2.2, 2.0, 2.0, stonePal, groundY, true);
    levelGroup.add(midTower);

    const tMidEdge = createGroundedTile(1, 2, 0, 'mid_edge', stonePal, groundY);
    levelGroup.add(tMidEdge);
    registerTile(tMidEdge);
    graph.addNode('mid_edge', new THREE.Vector3(1, 2.5, 0));

    const btnMid = createGroundedButton(2, 2, 0, 'btn_mid', 0x00bcd4, stonePal, groundY);
    levelGroup.add(btnMid);
    registerTile(btnMid);
    graph.addNode('btn_mid', new THREE.Vector3(2, 2.5, 0));
    graph.addEdge('mid_edge', 'btn_mid');

    // 3. Top Floor (Y = 4)
    const drawbridgeGroup = new THREE.Group();
    drawbridgeGroup.position.set(0, 4, -1);
    drawbridgeGroup.rotation.x = Math.PI / 2;
    levelGroup.add(drawbridgeGroup);

    const bridgeTile = createBridgeTile(0, 0, 0, 'drawbridge', elevPal, 0.75);
    drawbridgeGroup.add(bridgeTile);
    registerTile(bridgeTile);
    graph.addNode('drawbridge', new THREE.Vector3(0, 4.5, -1));

    const tTopEdge = createGroundedTile(-1, 4, 0, 'top_edge', stonePal, groundY);
    levelGroup.add(tTopEdge);
    registerTile(tTopEdge);
    graph.addNode('top_edge', new THREE.Vector3(-1, 4.5, 0));

    // Summit terrace
    const summitTower = createPalaceTower(0.5, -2, 2.5, 4.0, 2.2, stonePal, groundY, false);
    levelGroup.add(summitTower);

    const tSummit1 = createGroundedTile(0, 4, -2, 'summit_1', stonePal, groundY);
    levelGroup.add(tSummit1);
    registerTile(tSummit1);
    graph.addNode('summit_1', new THREE.Vector3(0, 4.5, -2));

    const goal = createGroundedGoal(1, 4, -2, 'goal', stonePal, 0xffa726, groundY);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(1, 4.5, -2));
    graph.addEdge('summit_1', 'goal');

    // 4. Vertical Slider Elevator
    const elevatorSlider = new Slider({
      id: 'terrace_elevator',
      axis: 'y',
      positions: [0, 2, 4],
      initialIndex: 0
    });
    levelGroup.add(elevatorSlider.group);
    registerInteractable(elevatorSlider);

    const elevTile = createBridgeTile(0, 0, 0, 'elevator_tile', elevPal, 0.8);
    elevatorSlider.group.add(elevTile);
    registerTile(elevTile);
    graph.addNode('elevator_tile', new THREE.Vector3(0, 0.5, 0));

    // Solid lift tower shaft
    const liftShaft = createPalaceTower(0, -0.6, 0.6, 4.5, 0.6, stonePal, groundY, false);
    levelGroup.add(liftShaft);

    const updateElevatorConnections = (yVal) => {
      graph.removeEdge('bottom_edge', 'elevator_tile');
      graph.removeEdge('mid_edge', 'elevator_tile');
      graph.removeEdge('top_edge', 'elevator_tile');

      graph.nodes.get('elevator_tile').position.set(0, yVal + 0.5, 0);

      if (yVal === 0) {
        graph.addEdge('bottom_edge', 'elevator_tile');
      } else if (yVal === 2) {
        graph.addEdge('mid_edge', 'elevator_tile');
      } else if (yVal === 4) {
        graph.addEdge('top_edge', 'elevator_tile');
        if (drawbridgeLowered) {
          graph.addEdge('elevator_tile', 'drawbridge');
        }
      }
    };

    let drawbridgeLowered = false;

    const onButtonStep = (tileId) => {
      if (tileId === 'btn_mid' && !drawbridgeLowered) {
        drawbridgeLowered = true;
        sound.playSwitch();

        new TWEEN.Tween(btnMid.userData.padMesh.position)
          .to({ y: btnMid.userData.padMesh.position.y - 0.08 }, 200)
          .start();

        new TWEEN.Tween(drawbridgeGroup.rotation)
          .to({ x: 0 }, 800)
          .easing(TWEEN.Easing.Bounce.Out)
          .onComplete(() => {
            sound.playRotateSnap();
            graph.addEdge('drawbridge', 'summit_1');
            if (elevatorSlider.getValue() === 4) {
              graph.addEdge('elevator_tile', 'drawbridge');
            }
          })
          .start();
      }
    };

    elevatorSlider.onChange = updateElevatorConnections;
    updateElevatorConnections(elevatorSlider.getValue());

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      sliders: [elevatorSlider],
      onStep: onButtonStep,
      cameraTarget: new THREE.Vector3(0, 2, 0),
      cameraZoom: 35
    };
  }
};
