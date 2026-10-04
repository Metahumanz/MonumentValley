// Level 6: 乌鸦栖木 (The Crow's Roost) - Aesthetic Overhaul
import { createPalette, createBlock, createWalkTile, createGoal, createButton, createDome, createPalaceTower } from '../geometry.js';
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

    // Desert dark water base
    const waterGeom = new THREE.PlaneGeometry(18, 18);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x546e7a, transparent: true, opacity: 0.8 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -3.5;
    levelGroup.add(water);

    // Stately grounded fortress background
    const backFortress = createPalaceTower(2.5, 9, 2, stonePal, true);
    backFortress.position.set(-3, 0.5, -2);
    levelGroup.add(backFortress);

    const crownDome = createDome(0.7, 1.4, 0x263238, 0xff7043);
    crownDome.position.set(-3, 5.2, -2);
    levelGroup.add(crownDome);

    // 1. South Platform (Start)
    const tStart = createWalkTile(-2, 0, 0, 'start', stonePal);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 0));

    const tSouth1 = createWalkTile(-1, 0, 0, 'south_1', stonePal);
    levelGroup.add(tSouth1);
    registerTile(tSouth1);
    graph.addNode('south_1', new THREE.Vector3(-1, 0.5, 0));
    graph.addEdge('start', 'south_1');

    const southBase = createBlock(2, 6, 1.5, stonePal);
    southBase.position.set(-1.5, -2, 0);
    levelGroup.add(southBase);

    // 2. Central Patrol Bridge (Crow's Path)
    const tCrow0 = createWalkTile(0, 0, 0, 'crow_0', crowPal);
    levelGroup.add(tCrow0);
    registerTile(tCrow0);
    graph.addNode('crow_0', new THREE.Vector3(0, 0.5, 0));

    const tCrow1 = createWalkTile(1, 0, 0, 'crow_1', crowPal);
    levelGroup.add(tCrow1);
    registerTile(tCrow1);
    graph.addNode('crow_1', new THREE.Vector3(1, 0.5, 0));
    graph.addEdge('crow_0', 'crow_1');

    const bridgeBase = createBlock(2, 6, 1.5, stonePal);
    bridgeBase.position.set(0.5, -2, 0);
    levelGroup.add(bridgeBase);

    // 3. North Platform (Goal side)
    const tNorth0 = createWalkTile(2, 0, 0, 'north_0', stonePal);
    levelGroup.add(tNorth0);
    registerTile(tNorth0);
    graph.addNode('north_0', new THREE.Vector3(2, 0.5, 0));

    const northBase = createBlock(2, 6, 2, stonePal);
    northBase.position.set(2, -2, 0.5);
    levelGroup.add(northBase);

    const btnSwitch = createButton(2, 0, 1, 'btn_switch', 0xff5722, stonePal);
    levelGroup.add(btnSwitch);
    registerTile(btnSwitch);
    graph.addNode('btn_switch', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('north_0', 'btn_switch');

    // Goal Tower
    const goalPlatform = createPalaceTower(2, 8, 2, stonePal, true);
    goalPlatform.position.set(2, 0, -2);
    levelGroup.add(goalPlatform);

    const goal = createGoal(2, 2, -2, 'goal', stonePal, 0xff7043);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(2, 2.5, -2));

    // Hidden steps to goal that rise when switch is pressed
    const stepGroup = new THREE.Group();
    stepGroup.position.y = -2;
    levelGroup.add(stepGroup);

    const riseStep = createWalkTile(2, 1, -1, 'rise_step', goldPal);
    stepGroup.add(riseStep);
    registerTile(riseStep);
    graph.addNode('rise_step', new THREE.Vector3(2, 1.5, -1));

    // 4. Rotating Bypass Platform with flush dial
    const bypassRotator = new Rotator({
      id: 'crow_bypass_rotator',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 0,
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -0.6, 0.75),
      handleRadius: 0.45,
      dialColor: 0x263238,
      pegColor: 0xff5722
    });
    bypassRotator.group.position.set(0.5, 0, 1.5);
    levelGroup.add(bypassRotator.group);
    registerInteractable(bypassRotator);

    const bypassTile = createWalkTile(0, 0, 0, 'bypass_tile', goldPal);
    bypassRotator.group.add(bypassTile);
    registerTile(bypassTile);
    graph.addNode('bypass_tile', new THREE.Vector3(0.5, 0.5, 1.5));

    // Grounded plinth for bypass rotator
    const bypassBase = createBlock(1.2, 5, 1.2, stonePal);
    bypassBase.position.set(0.5, -2.5, 1.5);
    levelGroup.add(bypassBase);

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
