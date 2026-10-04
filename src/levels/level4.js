// Level 4: 浮升回廊 (The Floating Terrace)
import { createBlock, createWalkTile, createGoal, createButton, createDome, createPillar } from '../geometry.js';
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

    // Decorative towers
    const pil = createPillar(8, 0.4, 0xd84315);
    pil.position.set(-3, 3, -3);
    levelGroup.add(pil);
    const d1 = createDome(0.6, 1.3, 0xff7043);
    d1.position.set(-3, 7.5, -3);
    levelGroup.add(d1);

    // 1. Bottom Floor (Y = 0)
    // Nodes: start (-2, 0, 0) -> b_edge (-1, 0, 0)
    const tStart = createWalkTile(-2, 0, 0, 'start', 0xff8a65, 0xfff3e0);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tBottomEdge = createWalkTile(-1, 0, 0, 'bottom_edge', 0xff8a65, 0xfff3e0);
    levelGroup.add(tBottomEdge);
    registerTile(tBottomEdge);
    graph.addNode('bottom_edge', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'bottom_edge');

    const bBase = createBlock(2, 4, 1.5, 0xe64a19);
    bBase.position.set(-1.5, -2, 0);
    levelGroup.add(bBase);

    // 2. Middle Floor (Y = 2)
    // Nodes: mid_edge (1, 2, 0) -> mid_btn (2, 2, 0)
    const tMidEdge = createWalkTile(1, 2, 0, 'mid_edge', 0xff8a65, 0xfff3e0);
    levelGroup.add(tMidEdge);
    registerTile(tMidEdge);
    graph.addNode('mid_edge', new THREE.Vector3(1, 2.5, 0));

    const btnMid = createButton(2, 2, 0, 'btn_mid', 0x00bcd4, 0xff8a65);
    levelGroup.add(btnMid);
    registerTile(btnMid);
    graph.addNode('btn_mid', new THREE.Vector3(2, 2.5, 0));
    graph.addEdge('mid_edge', 'btn_mid');

    const midBase = createBlock(2, 4, 1.5, 0xe64a19);
    midBase.position.set(1.5, 0, 0);
    levelGroup.add(midBase);

    // 3. Top Floor (Y = 4)
    // Elevator connects to top_edge (-1, 4, 0) or drawbridge (0, 4, -1) -> (0, 4, -2) -> goal (1, 4, -2)
    const drawbridgeGroup = new THREE.Group();
    drawbridgeGroup.position.set(0, 4, -1);
    drawbridgeGroup.rotation.x = Math.PI / 2; // initially upright / closed!
    levelGroup.add(drawbridgeGroup);

    const bridgeTile = createWalkTile(0, 0, 0, 'drawbridge', 0xff8a65, 0xfff3e0);
    drawbridgeGroup.add(bridgeTile);
    registerTile(bridgeTile);
    graph.addNode('drawbridge', new THREE.Vector3(0, 4.5, -1));

    const tTopEdge = createWalkTile(-1, 4, 0, 'top_edge', 0xff8a65, 0xfff3e0);
    levelGroup.add(tTopEdge);
    registerTile(tTopEdge);
    graph.addNode('top_edge', new THREE.Vector3(-1, 4.5, 0));

    const topBase = createBlock(1, 6, 1.5, 0xe64a19);
    topBase.position.set(-1, 1, 0);
    levelGroup.add(topBase);

    // Summit terrace
    const tSummit1 = createWalkTile(0, 4, -2, 'summit_1', 0xff8a65, 0xfff3e0);
    levelGroup.add(tSummit1);
    registerTile(tSummit1);
    graph.addNode('summit_1', new THREE.Vector3(0, 4.5, -2));

    const goal = createGoal(1, 4, -2, 'goal', 0xffa726);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(1, 4.5, -2));
    graph.addEdge('summit_1', 'goal');

    const summitBase = createBlock(2.5, 6, 2, 0xe64a19);
    summitBase.position.set(0.5, 1, -2);
    levelGroup.add(summitBase);

    // 4. Vertical Slider Elevator at (0, Y, 0)
    // Discrete stops: Y = 0 (bottom), Y = 2 (middle), Y = 4 (top)
    const elevatorSlider = new Slider({
      id: 'terrace_elevator',
      axis: 'y',
      positions: [0, 2, 4],
      initialIndex: 0
    });
    levelGroup.add(elevatorSlider.group);
    registerInteractable(elevatorSlider);

    // Walk tile on the elevator platform
    const elevTile = createWalkTile(0, 0, 0, 'elevator_tile', 0xd84315, 0xfff3e0);
    elevatorSlider.group.add(elevTile);
    registerTile(elevTile);
    graph.addNode('elevator_tile', new THREE.Vector3(0, 0.5, 0));

    // Support lift pillar
    const liftShaft = createPillar(8, 0.15, 0x8d6e63);
    liftShaft.position.set(0, 2, 0);
    levelGroup.add(liftShaft);

    // Dynamic Connections for Elevator
    const updateElevatorConnections = (yVal) => {
      // Clear previous connections
      graph.removeEdge('bottom_edge', 'elevator_tile');
      graph.removeEdge('mid_edge', 'elevator_tile');
      graph.removeEdge('top_edge', 'elevator_tile');

      // Update elevator node position in graph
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

    // Step button callback
    const onButtonStep = (tileId) => {
      if (tileId === 'btn_mid' && !drawbridgeLowered) {
        drawbridgeLowered = true;
        sound.playSwitch();

        // Depress button
        new TWEEN.Tween(btnMid.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        // Lower drawbridge smoothly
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
