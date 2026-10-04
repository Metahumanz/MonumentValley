// Level 6: 乌鸦栖木 (The Crow's Roost)
// Introducing Crow People: Patrolling obstacles with audio squawks and bypass mechanics
import { createBlock, createWalkTile, createGoal, createButton, createPillar, createDome } from '../geometry.js';
import { Rotator } from '../mechanisms.js';
import { Crow } from '../character.js';
import { sound } from '../audio.js';

export const level6 = {
  id: 6,
  title: '第六章 · 乌鸦栖木',
  subtitle: "The Crow's Roost",
  description: '警惕巡弋的乌鸦人。利用侧翼回转台避开锋芒。',
  theme: {
    skyTop: '#ffccbc',
    skyBottom: '#d7ccc8',
    stoneBase: '#37474f',
    stoneSurface: '#eceff1',
    accent: '#ff5722'
  },
  soundScale: 'desert',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level6';
    scene.add(levelGroup);

    // Decorative eerie towers
    const p1 = createPillar(7, 0.4, 0x263238);
    p1.position.set(-3.5, 2.5, -2);
    levelGroup.add(p1);
    const d1 = createDome(0.6, 1.2, 0x37474f);
    d1.position.set(-3.5, 6.5, -2);
    levelGroup.add(d1);

    // 1. South Platform (Start)
    const tStart = createWalkTile(-2, 0, 0, 'start', 0x37474f, 0xe0e0e0);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tSouth1 = createWalkTile(-1, 0, 0, 'south_1', 0x37474f, 0xe0e0e0);
    levelGroup.add(tSouth1);
    registerTile(tSouth1);
    graph.addNode('south_1', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'south_1');

    // 2. Central Patrol Bridge (Crow's Path)
    // Nodes: crow_0 (0, 0, 0), crow_1 (1, 0, 0)
    // Notice: Ida cannot simply walk through crow without bypassing!
    const tCrow0 = createWalkTile(0, 0, 0, 'crow_0', 0x263238, 0xb0bec5);
    levelGroup.add(tCrow0);
    registerTile(tCrow0);
    graph.addNode('crow_0', new THREE.Vector3(0, 0.5, 0));

    const tCrow1 = createWalkTile(1, 0, 0, 'crow_1', 0x263238, 0xb0bec5);
    levelGroup.add(tCrow1);
    registerTile(tCrow1);
    graph.addNode('crow_1', new THREE.Vector3(1, 0.5, 0));

    // Connect crow patrol
    graph.addEdge('crow_0', 'crow_1');

    // 3. North Platform (Goal side)
    const tNorth0 = createWalkTile(2, 0, 0, 'north_0', 0x37474f, 0xe0e0e0);
    levelGroup.add(tNorth0);
    registerTile(tNorth0);
    graph.addNode('north_0', new THREE.Vector3(2, 0.5, 0));

    const btnSwitch = createButton(2, 0, 1, 'btn_switch', 0xff5722, 0x37474f);
    levelGroup.add(btnSwitch);
    registerTile(btnSwitch);
    graph.addNode('btn_switch', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('north_0', 'btn_switch');

    // Goal Tower initially locked / disconnected until switch is stepped on
    const goalPlatform = createBlock(1, 4, 1, 0x263238);
    goalPlatform.position.set(2, 0, -2);
    levelGroup.add(goalPlatform);

    const goal = createGoal(2, 2, -2, 'goal', 0xff7043);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(2, 2.5, -2));

    // Hidden steps to goal that rise when switch is pressed
    const stepGroup = new THREE.Group();
    stepGroup.position.y = -2; // hidden underground
    levelGroup.add(stepGroup);

    const riseStep = createWalkTile(2, 1, -1, 'rise_step', 0x37474f, 0xe0e0e0);
    stepGroup.add(riseStep);
    registerTile(riseStep);
    graph.addNode('rise_step', new THREE.Vector3(2, 1.5, -1));

    // 4. Rotating Bypass Platform
    // Pivot at (0.5, 0, 1.5). Allows Ida to bypass the crow patrol!
    const bypassRotator = new Rotator({
      id: 'crow_bypass_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 0,
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -1.5, 0),
      handlePegs: 3,
      handleRadius: 0.55
    });
    bypassRotator.group.position.set(0.5, 0, 1);
    levelGroup.add(bypassRotator.group);
    registerInteractable(bypassRotator);

    const bypassTile = createWalkTile(0, 0, 0, 'bypass_tile', 0x37474f, 0xffcc80);
    bypassRotator.group.add(bypassTile);
    registerTile(bypassTile);
    graph.addNode('bypass_tile', new THREE.Vector3(0.5, 0.5, 1));

    // 5. Spawn Crow on patrol bridge
    const crowPatrolPoints = [
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(1, 0.5, 0)
    ];
    const crow = new Crow(crowPatrolPoints, 0);
    levelGroup.add(crow.group);

    // Dynamic Connections for Bypass Rotator
    // When angle == 0: connects to south_1 (-1, 0, 0)
    // When angle == 180: connects to north_0 (2, 0, 0)
    const updateBypassConnections = (angle) => {
      graph.removeEdge('south_1', 'bypass_tile');
      graph.removeEdge('bypass_tile', 'north_0');

      if (angle === 0) {
        // Connected to south
        graph.addEdge('south_1', 'bypass_tile');
      } else if (angle === 180) {
        // Connected to north
        graph.addEdge('bypass_tile', 'north_0');
      }
    };

    bypassRotator.onChange = updateBypassConnections;
    updateBypassConnections(bypassRotator.getAngle());

    // Switch step callback
    let switchActive = false;
    const onButtonStep = (tileId) => {
      if (tileId === 'btn_switch' && !switchActive) {
        switchActive = true;
        sound.playSwitch();

        new TWEEN.Tween(btnSwitch.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        new TWEEN.Tween(stepGroup.position)
          .to({ y: 0 }, 700)
          .easing(TWEEN.Easing.Back.Out)
          .onComplete(() => {
            sound.playRotateSnap();
            graph.addEdge('north_0', 'rise_step');
            graph.addEdge('rise_step', 'goal');
          })
          .start();
      }
    };

    // Periodic Crow patrol routine
    const crowInterval = setInterval(() => {
      crow.stepPatrol();
    }, 1800);

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [bypassRotator],
      crows: [crow],
      onStep: onButtonStep,
      cameraTarget: new THREE.Vector3(0.5, 0.5, 0),
      cameraZoom: 36,
      destroy: () => clearInterval(crowInterval)
    };
  }
};
