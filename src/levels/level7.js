// Level 7: 友谊图腾 (The Helpful Totem)
// Introducing the beloved Totem companion: a mobile 3-tier friend that carries Ida across waterways
import { createBlock, createWalkTile, createGoal, createButton, createPillar, createDome } from '../geometry.js';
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

    // Decorative water plane
    const waterGeom = new THREE.PlaneGeometry(14, 14);
    const waterMat = new THREE.MeshLambertMaterial({ color: 0x4dd0e1, transparent: true, opacity: 0.8 });
    const water = new THREE.Mesh(waterGeom, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.05;
    levelGroup.add(water);

    // Decorative minarets
    const min1 = createDome(0.5, 1.2, 0x006064);
    min1.position.set(-3.5, 3.5, -3);
    levelGroup.add(min1);
    const pil1 = createPillar(4, 0.35, 0x00838f);
    pil1.position.set(-3.5, 1.5, -3);
    levelGroup.add(pil1);

    // 1. South Pier (Start)
    const tStart = createWalkTile(-2, 0, 1, 'start', 0x00838f, 0xe0f2f1);
    levelGroup.add(tStart);
    registerTile(tStart);
    graph.addNode('start', new THREE.Vector3(-2, 0.5, 1));

    const tSouthPier = createWalkTile(-1, 0, 1, 'south_pier', 0x00838f, 0xe0f2f1);
    levelGroup.add(tSouthPier);
    registerTile(tSouthPier);
    graph.addNode('south_pier', new THREE.Vector3(-1, 0.5, 1));
    graph.addEdge('start', 'south_pier');

    // 2. Distant Island (East)
    const tIslandEdge = createWalkTile(1, 0, 1, 'island_edge', 0x00838f, 0xe0f2f1);
    levelGroup.add(tIslandEdge);
    registerTile(tIslandEdge);
    graph.addNode('island_edge', new THREE.Vector3(1, 0.5, 1));

    const btnIsland = createButton(2, 0, 1, 'btn_island', 0xffca28, 0x00838f);
    levelGroup.add(btnIsland);
    registerTile(btnIsland);
    graph.addNode('btn_island', new THREE.Vector3(2, 0.5, 1));
    graph.addEdge('island_edge', 'btn_island');

    // 3. Goal Sanctuary Terrace (North: Z = -2)
    const tSanctuaryEntry = createWalkTile(0, 0, -2, 'sanctuary_entry', 0x00838f, 0xe0f2f1);
    levelGroup.add(tSanctuaryEntry);
    registerTile(tSanctuaryEntry);
    graph.addNode('sanctuary_entry', new THREE.Vector3(0, 0.5, -2));

    const goal = createGoal(0, 1, -3, 'goal', 0xffd54f);
    levelGroup.add(goal);
    registerTile(goal);
    graph.addNode('goal', new THREE.Vector3(0, 1.5, -3));
    graph.addEdge('sanctuary_entry', 'goal');

    // 4. Totem Entity
    // Track stops:
    // Pos 0: (0, -2.24 + 0.5, 1) -> Top aligns with Y=0.5 at (0, 0, 1) between South Pier and Island!
    // Pos 1: (0, -2.24 + 0.5, -1) -> Top aligns with Y=0.5 at (0, 0, -1) leading to Sanctuary!
    const totem = new Totem('totem');
    const totemY = -1.74; // so top surface is at 0.5
    totem.group.position.set(0, totemY, 1);
    levelGroup.add(totem.group);

    // Totem head tile
    const totemHeadTile = createWalkTile(0, 0, 1, 'totem_head', 0xffca28, 0xfff9c4);
    levelGroup.add(totemHeadTile);
    registerTile(totemHeadTile);
    graph.addNode('totem_head', new THREE.Vector3(0, 0.5, 1));

    // Dynamic Connections for Totem
    let totemTrackIndex = 0; // 0: South position (Z=1), 1: North position (Z=-1)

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

    // Toggle Totem position function (interactable)
    totem.toggleTrack = () => {
      totemTrackIndex = 1 - totemTrackIndex;
      const targetZ = totemTrackIndex === 0 ? 1 : -1;
      totem.moveTo(0, totemY, targetZ, 450, () => {
        updateTotemConnections();
      });
    };

    // Make Totem clickable/interactable
    totem.group.userData.customInteract = () => {
      totem.toggleTrack();
    };
    registerInteractable(totem);

    // Button step callback
    let islandSwitchPressed = false;
    const onButtonStep = (tileId) => {
      if (tileId === 'btn_island' && !islandSwitchPressed) {
        islandSwitchPressed = true;
        sound.playSwitch();

        new TWEEN.Tween(btnIsland.userData.padMesh.position)
          .to({ y: 0.44 }, 200)
          .start();

        // Totem chirps happily and moves North towards sanctuary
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
