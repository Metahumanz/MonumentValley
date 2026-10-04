// Level 7: 友谊图腾 (The Helpful Totem) - Grounded Monolith Architecture
import { createPalette, createGroundedTile, createBridgeTile, createGroundedGoal, createGroundedButton, createPalaceTower, createDome, createFoundationPlinth } from '../geometry.js';
import { Totem } from '../character.js';
import { sound } from '../audio.js';

export const level7 = {
  id: 7,
  title: '第七章 · 友谊图腾',
  subtitle: 'The Helpful Totem',
  description: '邂逅四目金黄的忠实伙伴。搭乘图腾渡过幽蓝水域。',
  theme: {
    skyTop: '#e0f7fa',
    skyBottom: '#b2ebf2',
    stoneBase: '#00838f',
    stoneSurface: '#e0f2f1',
    accent: '#ffca28'
  },
  soundScale: 'default',

  build(scene, graph, registerTile, registerInteractable) {
    const levelGroup = new THREE.Group();
    levelGroup.name = 'Level7';
    scene.add(levelGroup);

    const stonePal = createPalette(0x00838f, 0xe0f7fa, 0x004d40);
    const goldPal = createPalette(0xffca28, 0xfff9c4, 0xff8f00);
    const groundY = -3.0;

    // Deep aquamarine water plane
    const waterGeom = new THREE.PlaneGeometry(20, 20);
    const waterMat = new THREE.MeshBasicMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.85 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -2.85;
    levelGroup.add(water);

    // Foundation reef
    const reef = createFoundationPlinth(0, 0, 11, 8, -2.9, groundY - 1.0, stonePal);
    levelGroup.add(reef);

    // 1. South Pier (Start) - Grounded solid building
    const southTower = createPalaceTower(-2, 1, 2.2, 0, 2.2, stonePal, groundY, true);
    levelGroup.add(southTower);

    const tStart = createGroundedTile(-2, 0, 1, 'start', stonePal, groundY);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 1));

    const tSouthPier = createGroundedTile(-1, 0, 1, 'south_pier', stonePal, groundY);
    levelGroup.add(tSouthPier);
    registerTile(tSouthPier);
    graph.addNode('south_pier', new THREE.Vector3(-1, 0.5, 1));
    graph.addEdge('start', 'south_pier');

    // 2. Distant Island (East) - Grounded solid building
    const islandTower = createPalaceTower(1.5, 1, 2.2, 0, 2.2, stonePal, groundY, true);
    levelGroup.add(islandTower);

    const tIslandEdge = createGroundedTile(1, 0, 1, 'island_edge', stonePal, groundY);
    levelGroup.add(tIslandEdge);
    registerTile(tIslandEdge);
    graph.addNode('island_edge', new THREE.Vector3(1, 0.5, 1));

    const btnIsland = createGroundedButton(2, 0, 1, 'btn_island', 0xffca28, stonePal, groundY);
    levelGroup.add(btnIsland);
    registerTile(btnIsland);
    graph.addNode('btn_island', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('island_edge', 'btn_island');

    // 3. Goal Sanctuary Terrace (North: Z = -2) - Grounded solid building
    const sanctuaryTower = createPalaceTower(0, -2.5, 3.0, 1.0, 2.5, stonePal, groundY, true);
    levelGroup.add(sanctuaryTower);

    const sanctDome = createDome(0, 1.2, -2.5, 0.75, 1.5, 0x004d40, 0xffd54f);
    levelGroup.add(sanctDome);

    const tSanctuaryEntry = createGroundedTile(0, 0, -2, 'sanctuary_entry', stonePal, groundY);
    levelGroup.add(tSanctuaryEntry);
    registerTile(tSanctuaryEntry);
    graph.addNode('sanctuary_entry', new THREE.Vector3(0, 0.5, -2));

    const goal = createGroundedGoal(0, 1, -3, 'goal', stonePal, 0xffd54f, groundY);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(0, 1.5, -3));
    graph.addEdge('sanctuary_entry', 'goal');

    // 4. Totem Entity
    const totem = new Totem('totem');
    const totemY = -1.74;
    totem.group.position.set(0, totemY, 1);
    levelGroup.add(totem.group);

    const totemHeadTile = createBridgeTile(0, 0, 1, 'totem_head', goldPal, 0.8);
    levelGroup.add(totemHeadTile);
    registerTile(totemHeadTile);
    graph.addNode('totem_head', new THREE.Vector3(0, 0.5, 1));

    let totemTrackIndex = 0;

    const updateTotemConnections = () => {
      graph.removeEdge('south_pier', 'totem_head');
      graph.removeEdge('totem_head', 'island_edge');
      graph.removeEdge('totem_head', 'sanctuary_entry');

      if (totemTrackIndex === 0) {
        totemHeadTile.position.set(0, 0, 1);
        graph.nodes.get('totem_head').position.set(0, 0.5, 1);
        graph.addEdge('south_pier', 'totem_head');
        graph.addEdge('totem_head', 'island_edge');
      } else {
        totemHeadTile.position.set(0, 0, -1);
        graph.nodes.get('totem_head').position.set(0, 0.5, -1);
        graph.addEdge('totem_head', 'sanctuary_entry');
      }
    };
    updateTotemConnections();

    totem.toggleTrack = () => {
      totemTrackIndex = 1 - totemTrackIndex;
      const targetZ = totemTrackIndex === 0 ? 1 : -1;
      totem.moveTo(0, totemY, targetZ, 450, () => {
        updateTotemConnections();
      });
    };

    totem.group.userData.customInteract = () => {
      totem.toggleTrack();
    };
    registerInteractable(totem);

    let islandSwitchPressed = false;
    const onButtonStep = (tileId) => {
      if (tileId === 'btn_island' && !islandSwitchPressed) {
        islandSwitchPressed = true;
        sound.playSwitch();

        new TWEEN.Tween(btnIsland.userData.padMesh.position)
          .to({ y: btnIsland.userData.padMesh.position.y - 0.08 }, 200)
          .start();

        setTimeout(() => {
          if (totemTrackIndex === 0) {
            totem.toggleTrack();
          }
        }, 300);
      }
    };

    return {
      group: levelGroup,
      startNodeId: 'start',
      goalNodeId: 'goal',
      totem: totem,
      onStep: onButtonStep,
      cameraTarget: new THREE.Vector3(0, 0.5, 0),
      cameraZoom: 35,
      destroy: () => totem.destroy()
    };
  }
};
