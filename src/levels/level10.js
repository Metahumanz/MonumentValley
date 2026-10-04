// Level 10: 几何圣殿 (The Sacred Geometry - Grand Finale)
// Culmination of all mechanics: Multi-tier palace, Totem companion, Crow sentry, gear rotator, and the grand Sacred Geometry climax!
import { createBlock, createWalkTile, createGoal, createButton, createPillar, createDome, createStairs } from '../geometry.js';
import { Rotator } from '../mechanisms.js';
import { Totem, Crow } from '../character.js';
import { sound } from '../audio.js';

export const level10 = {
  id: 10,
  title: '第十章 · 几何圣殿',
  subtitle: 'The Sacred Geometry',
  description: '终局圣殿。与图腾重逢，解开神圣几何的永恒奥秘。',
  theme: {
    skyTop: '#fffde7',
    skyBottom: '#fff9c4',
    stoneBase: '#e0e0e0',
    stoneSurface: '#ffffff',
    accent: '#ffd700'
  },
  soundScale: 'dawn',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level10';
    scene.add(levelGroup);

    // Grand architectural spires and domes in background
    [-3.5, 3.5].forEach(x => {
      const p = createPillar(9, 0.45, 0xb0bec5);
      p.position.set(x, 3.5, -4);
      levelGroup.add(p);

      const d = createDome(0.7, 1.5, 0xffd54f);
      d.position.set(x, 8.5, -4);
      levelGroup.add(d);
    });

    // 1. Lower Promenade (Start) at (-2, 0, 1)
    const tStart = createWalkTile(-2, 0, 1, 'start', 0x90a4ae, 0xffffff);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 1));

    const tProm1 = createWalkTile(-1, 0, 1, 'prom_1', 0x90a4ae, 0xffffff);
    levelGroup.add(tProm1);
    registerTile(tProm1);
    graph.addNode('prom_1', new THREE.Vector3(-1, 0.5, 1));
    graph.addEdge('start', 'prom_1');

    // 2. Totem Buddy
    // Placed at (0, -1.74, 1), can carry Ida to the central hub!
    const totem = new Totem('totem10');
    totem.group.position.set(0, -1.74, 1);
    levelGroup.add(totem.group);

    const totemHead = createWalkTile(0, 0, 1, 'totem_head', 0xffd54f, 0xfff9c4);
    levelGroup.add(totemHead);
    registerTile(totemHead);
    graph.addNode('totem_head', new THREE.Vector3(0, 0.5, 1));

    graph.addEdge('prom_1', 'totem_head');

    // 3. Central Hub & Rotatable Celestial Cross Bridge
    const crossRotator = new Rotator({
      id: 'celestial_cross',
      axis: 'y',
      snapAngles: [0, 90, 180, 270],
      initialAngleIndex: 1, // initially misaligned
      hasHandle: true,
      handlePosition: new THREE.Vector3(0, -1.6, 0.8),
      handlePegs: 4,
      handleRadius: 0.6
    });
    crossRotator.group.position.set(1, 0, 0);
    levelGroup.add(crossRotator.group);
    registerInteractable(crossRotator);

    // Cross bridge tiles
    const cMid = createWalkTile(0, 0, 0, 'cross_mid', 0x78909c, 0xffffff);
    crossRotator.group.add(cMid);
    registerTile(cMid);
    graph.addNode('cross_mid', new THREE.Vector3(1, 0.5, 0));

    const cArm1 = createWalkTile(0, 0, 1, 'cross_arm1', 0x78909c, 0xffffff);
    crossRotator.group.add(cArm1);
    registerTile(cArm1);
    graph.addNode('cross_arm1', new THREE.Vector3(1, 0.5, 1));

    const cArm2 = createWalkTile(0, 0, -1, 'cross_arm2', 0x78909c, 0xffffff);
    crossRotator.group.add(cArm2);
    registerTile(cArm2);
    graph.addNode('cross_arm2', new THREE.Vector3(1, 0.5, -1));

    graph.addEdge('cross_mid', 'cross_arm1');
    graph.addEdge('cross_mid', 'cross_arm2');

    // 4. Crow Sentry on the side balcony
    const crowTile1 = createWalkTile(2, 0, 1, 'crow_balcony1', 0x546e7a, 0xcfd8dc);
    levelGroup.add(crowTile1);
    registerTile(crowTile1);
    graph.addNode('crow_balcony1', new THREE.Vector3(2, 0.5, 1));

    const crowTile2 = createWalkTile(3, 0, 1, 'crow_balcony2', 0x546e7a, 0xcfd8dc);
    levelGroup.add(crowTile2);
    registerTile(crowTile2);
    graph.addNode('crow_balcony2', new THREE.Vector3(3, 0.5, 1));
    graph.addEdge('crow_balcony1', 'crow_balcony2');

    const crow = new Crow([new THREE.Vector3(2, 0.5, 1), new THREE.Vector3(3, 0.5, 1)], 0);
    levelGroup.add(crow.group);

    // 5. Celestial High Altar (Summit: Y = 3)
    const tStairEntry = createWalkTile(1, 0, -2, 'stair_entry', 0x78909c, 0xffffff);
    levelGroup.add(tStairEntry);
    registerTile(tStairEntry);
    graph.addNode('stair_entry', new THREE.Vector3(1, 0.5, -2));

    const stairN = createStairs(1, 1, -3, 'Z-', 3, 0x90a4ae, 0xffffff);
    levelGroup.add(stairN);

    const tMidLanding = createWalkTile(1, 2, -4, 'mid_landing', 0x90a4ae, 0xffffff);
    levelGroup.add(tMidLanding);
    registerTile(tMidLanding);
    graph.addNode('mid_landing', new THREE.Vector3(1, 2.5, -4));
    graph.addEdge('stair_entry', 'mid_landing');

    // Ultimate Sacred Geometry Altar at (1, 3, -4)
    const goal = createGoal(1, 3, -4, 'goal', 0xffd700);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(1, 3.5, -4));
    graph.addEdge('mid_landing', 'goal');

    // Dynamic Connections for Celestial Cross
    const updateCrossConnections = (angle) => {
      graph.removeEdge('totem_head', 'cross_arm1');
      graph.removeEdge('cross_arm2', 'stair_entry');

      if (angle === 0) {
        // Aligned with Z axis: connects totem_head (0, 0, 1) -> cross_arm1 -> cMid -> cross_arm2 -> stair_entry!
        graph.nodes.get('cross_mid').position.set(1, 0.5, 0);
        graph.nodes.get('cross_arm1').position.set(1, 0.5, 1);
        graph.nodes.get('cross_arm2').position.set(1, 0.5, -1);

        graph.addEdge('totem_head', 'cross_arm1');
        graph.addEdge('cross_arm2', 'stair_entry');
      }
    };

    crossRotator.onChange = updateCrossConnections;
    updateCrossConnections(crossRotator.getAngle());

    // Crow patrol loop
    const crowTimer = setInterval(() => {
      crow.stepPatrol();
    }, 2000);

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      rotators: [crossRotator],
      totem: totem,
      crows: [crow],
      cameraTarget: new THREE.Vector3(0.5, 1.5, -1),
      cameraZoom: 32,
      destroy: () => {
        clearInterval(crowTimer);
        totem.destroy();
      }
    };
  }
};
