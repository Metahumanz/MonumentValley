// Level 6: 乌鸦栖木 (The Crow's Roost) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createBridgeTile, createGroundedGoal, createGroundedButton, createDome, createPalaceTower, createFoundationPlinth, createGroundedPillar } from '../geometry.js';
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

    const stonePal = createPalette(0x37474f, 0xe0e0e0, 0x212121);
    const crowPal = createPalette(0x263238, 0xb0bec5, 0x191d20);
    const goldPal = createPalette(0xffb74d, 0xfff3e0, 0xf57c00);
    const groundY = -3.0;

    // Dark water mirror
    const waterGeom = new THREE.PlaneGeometry(20, 20);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x546e7a, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.85;
    levelGroup.add(water);

    // Foundation reef
    const reef = createFoundationPlinth(0, 0, 11, 8, -2.9, groundY - 1.0, stonePal);
    levelGroup.add(reef);

    // Grand backdrop fortress tower
    const backFortress = createPalaceTower(-3, -2, 2.5, 4.5, 2.2, stonePal, groundY, true);
    levelGroup.add(backFortress);

    const crownDome = createDome(-3, 4.7, -2, 0.7, 1.4, 0x263238, 0xff7043);
    levelGroup.add(crownDome);

    // 1. South Platform (Start) - Grounded solid rampart
    const tStart = createGroundedTile(-2, 0, 0, 'start', stonePal, groundY);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tSouth1 = createGroundedTile(-1, 0, 0, 'south_1', stonePal, groundY);
    levelGroup.add(tSouth1);
    registerTile(tSouth1);
    graph.addNode('south_1', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'south_1');

    // 2. Central Patrol Bridge (Crow's Path) - Solid grounded rampart
    const tCrow0 = createGroundedTile(0, 0, 0, 'crow_0', crowPal, groundY);
    levelGroup.add(tCrow0);
    registerTile(tCrow0);
    graph.addNode('crow_0', new THREE.Vector3(0, 0.5, 0));

    const tCrow1 = createGroundedTile(1, 0, 0, 'crow_1', crowPal, groundY);
    levelGroup.add(tCrow1);
    registerTile(tCrow1);
    graph.addNode('crow_1', new THREE.Vector3(1, 0.5, 0));
    graph.addEdge('crow_0', 'crow_1');

    // 3. North Platform (Goal side) - Grounded solid fortress
    const northTower = createPalaceTower(2, 0.5, 2.2, 0, 2.2, stonePal, groundY, true);
    levelGroup.add(northTower);

    const tNorth0 = createGroundedTile(2, 0, 0, 'north_0', stonePal, groundY);
    levelGroup.add(tNorth0);
    registerTile(tNorth0);
    graph.addNode('north_0', new THREE.Vector3(2, 0.5, 0));

    const btnSwitch = createGroundedButton(2, 0, 1, 'btn_switch', 0xff5722, stonePal, groundY);
    levelGroup.add(btnSwitch);
    registerTile(btnSwitch);
    graph.addNode('btn_switch', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('north_0', 'btn_switch');

    // Goal Sanctuary Tower
    const goalTower = createPalaceTower(2, -2, 2.2, 2.0, 2.2, stonePal, groundY, true);
    levelGroup.add(goalTower);

    const goal = createGroundedGoal(2, 2, -2, 'goal', stonePal, 0xff7043, groundY);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(2, 2.5, -2));

    // Hidden steps to goal that rise when switch is pressed
    const stepGroup = new THREE.Group();
    stepGroup.position.y = -2;
    levelGroup.add(stepGroup);

    const riseStep = createGroundedTile(2, 1, -1, 'rise_step', goldPal, groundY);
    stepGroup.add(riseStep);
    registerTile(riseStep);
    graph.addNode('rise_step', new THREE.Vector3(2, 1.5, -1));

    // 4. Rotating Bypass Platform on solid grounded plinth
    const bypassPlinth = createGroundedPillar(0.5, 1.5, -0.4, 0.65, stonePal, groundY);
    levelGroup.add(bypassPlinth);

    const bypassRotator = new Rotator({
      id: 'crow_bypass_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 0,
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.45, 0.72),
      handleRadius: 0.45,
      dialColor: 0x263238,
      pegColor: 0xff5722
    });
    bypassRotator.group.position.set(0.5, 0, 1.5);
    levelGroup.add(bypassRotator.group);
    registerInteractable(bypassRotator);

    const bypassTile = createBridgeTile(0, 0, 0, 'bypass_tile', goldPal, 0.75);
    bypassRotator.group.add(bypassTile);
    registerTile(bypassTile);
    graph.addNode('bypass_tile', new THREE.Vector3(0.5, 0.5, 1.5));

    // 5. Spawn Crow on patrol bridge
    const crowPatrolPoints = [
      new THREE.Vector3(0, 0.5, 0),
      new THREE.Vector3(1, 0.5, 0)
    ];
    const crow = new Crow(crowPatrolPoints, 0);
    levelGroup.add(crow.group);

    const updateBypassConnections = (angle) => {
      graph.removeEdge('south_1', 'bypass_tile');
      graph.removeEdge('bypass_tile', 'north_0');

      if (angle === 0) {
        graph.addEdge('south_1', 'bypass_tile');
      } else if (angle === 180) {
        graph.addEdge('bypass_tile', 'north_0');
      }
    };

    bypassRotator.onChange = updateBypassConnections;
    updateBypassConnections(bypassRotator.getAngle());

    let switchActive = false;
    const onButtonStep = (tileId) => {
      if (tileId === 'btn_switch' && !switchActive) {
        switchActive = true;
        sound.playSwitch();

        new TWEEN.Tween(btnSwitch.userData.padMesh.position)
          .to({ y: btnSwitch.userData.padMesh.position.y - 0.08 }, 200)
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
      cameraZoom: 35,
      destroy: () => clearInterval(crowInterval)
    };
  }
};
