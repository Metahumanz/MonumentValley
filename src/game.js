// Monument Valley Game Engine
import { sound } from './audio.js';
import { WalkGraph } from './pathfinding.js';
import { Ida } from './character.js';
import { getLevelById, levels } from './levels/registry.js';

export class Game {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.currentLevelIndex = 0;
    this.currentLevel = null;
    this.levelInstance = null;
    this.walkGraph = null;
    this.ida = null;
    this.interactables = [];
    this.clickableTiles = [];
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.initThree();
    this.initIda();
    this.bindEvents();
    this.loadLevel(1);
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  initThree() {
    this.scene = new THREE.Scene();

    const aspect = window.innerWidth / window.innerHeight;
    const frustumSize = 14;
    this.camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      0.1,
      500
    );

    // Standard Isometric angle: Camera along (1, 1, 1) direction
    this.cameraDistance = 45;
    this.camera.position.set(this.cameraDistance, this.cameraDistance, this.cameraDistance);
    this.camera.lookAt(0, 1, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Warm minimalist lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.72);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfff8e7, 0.85);
    this.dirLight.position.set(30, 45, 20);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.width = 2048;
    this.dirLight.shadow.mapSize.height = 2048;
    this.dirLight.shadow.camera.near = 10;
    this.dirLight.shadow.camera.far = 120;
    const shadowD = 12;
    this.dirLight.shadow.camera.left = -shadowD;
    this.dirLight.shadow.camera.right = shadowD;
    this.dirLight.shadow.camera.top = shadowD;
    this.dirLight.shadow.camera.bottom = -shadowD;
    this.scene.add(this.dirLight);

    // Secondary fill light for soft shadows
    this.fillLight = new THREE.DirectionalLight(0xdce775, 0.28);
    this.fillLight.position.set(-20, 15, -20);
    this.scene.add(this.fillLight);

    // Click Ripple Pool
    this.ripplePool = [];
    for (let i = 0; i < 5; i++) {
      const ringGeom = new THREE.RingGeometry(0.05, 0.12, 24);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.scene.add(ring);
      this.ripplePool.push(ring);
    }
  }

  initIda() {
    this.ida = new Ida();
    this.scene.add(this.ida.group);
  }

  spawnClickRipple(x, y, z) {
    const ring = this.ripplePool.find(r => !r.visible) || this.ripplePool[0];
    ring.position.set(x, y + 0.02, z);
    ring.scale.set(1, 1, 1);
    ring.material.opacity = 0.85;
    ring.visible = true;

    new TWEEN.Tween(ring.scale)
      .to({ x: 3.2, y: 3.2, z: 3.2 }, 450)
      .easing(TWEEN.Easing.Quadratic.Out)
      .start();

    new TWEEN.Tween(ring.material)
      .to({ opacity: 0 }, 450)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onComplete(() => {
        ring.visible = false;
      })
      .start();
  }

  loadLevel(levelId) {
    // Clean up previous level
    if (this.levelInstance) {
      if (this.levelInstance.destroy) this.levelInstance.destroy();
      this.scene.remove(this.levelInstance.group);
    }

    this.clickableTiles = [];
    this.interactables = [];
    this.walkGraph = new WalkGraph();

    const levelData = getLevelById(levelId);
    this.currentLevel = levelData;
    this.currentLevelIndex = levels.findIndex(l => l.id === levelId);

    // Update background gradient in CSS
    const bgContainer = document.getElementById('bg-gradient');
    if (bgContainer) {
      bgContainer.style.background = `linear-gradient(135deg, ${levelData.theme.skyTop} 0%, ${levelData.theme.skyBottom} 100%)`;
    }

    // Register helpers
    const registerTile = (tileGroup) => {
      this.clickableTiles.push(tileGroup);
    };

    const registerInteractable = (obj) => {
      this.interactables.push(obj);
    };

    // Build level geometry and graph
    this.levelInstance = levelData.build(this.scene, this.walkGraph, registerTile, registerInteractable);

    // Position Ida at start node
    const startNode = this.walkGraph.nodes.get(this.levelInstance.startNodeId);
    if (startNode) {
      this.ida.setPosition(startNode.position.x, startNode.position.y, startNode.position.z);
      this.ida.currentTileId = this.levelInstance.startNodeId;
      this.ida.group.rotation.set(0, 0, 0);
      this.ida.isMoving = false;
    }

    // Frame camera smoothly
    const target = this.levelInstance.cameraTarget || new THREE.Vector3(0, 1, 0);
    const zoom = this.levelInstance.cameraZoom || 36;
    this.camera.zoom = zoom / 36;
    this.camera.updateProjectionMatrix();

    new TWEEN.Tween(this.camera.position)
      .to({
        x: target.x + this.cameraDistance,
        y: target.y + this.cameraDistance,
        z: target.z + this.cameraDistance
      }, 700)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onUpdate(() => {
        this.camera.lookAt(target);
      })
      .start();

    // Sound ambient scale
    sound.startAmbient(130.81);

    // Update UI Header
    document.getElementById('level-title').textContent = levelData.title;
    document.getElementById('level-subtitle').textContent = levelData.subtitle;
    document.getElementById('level-hint').textContent = levelData.description;

    // Dispatch custom event for UI updates
    window.dispatchEvent(new CustomEvent('levelChanged', { detail: { levelId, total: levels.length } }));
  }

  handlePointerMove(event) {
    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Check hover over handles or tiles
    let isHovering = false;
    for (const interactable of this.interactables) {
      const handle = interactable.wheel || interactable.group;
      if (this.raycaster.intersectObjects(handle.children, true).length > 0) {
        isHovering = true;
        break;
      }
    }

    if (!isHovering) {
      const allMeshes = [];
      this.clickableTiles.forEach(tg => {
        tg.traverse(c => {
          if (c.isMesh) allMeshes.push(c);
        });
      });
      if (this.raycaster.intersectObjects(allMeshes, false).length > 0) {
        isHovering = true;
      }
    }

    this.container.style.cursor = isHovering ? 'pointer' : 'default';
  }

  handlePointerDown(event) {
    // Avoid clicking when interacting with UI elements
    if (event.target.closest('#ui-overlay') && !event.target.closest('#touch-zone')) {
      return;
    }

    this.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // 1. Check for Rotator Wheel peg / handle
    for (const interactable of this.interactables) {
      if (interactable.wheel) {
        const hits = this.raycaster.intersectObjects(interactable.wheel.children, true);
        if (hits.length > 0) {
          interactable.rotateStep(1);
          return;
        }
      }
      // Check for slider handle
      if (interactable.group && interactable.group.userData && interactable.group.userData.isSlider) {
        const hits = this.raycaster.intersectObjects(interactable.group.children, true);
        const handleHit = hits.find(h => h.object.userData && h.object.userData.isSliderHandle);
        if (handleHit) {
          interactable.step(1);
          return;
        }
      }
      // Check for Totem body click
      if (interactable.userData && interactable.userData.isTotem) {
        const hits = this.raycaster.intersectObjects(interactable.blocks, true);
        if (hits.length > 0) {
          if (interactable.toggleTrack) {
            interactable.toggleTrack();
            return;
          }
        }
      }
    }

    // 2. Check for walkable tile clicks
    const allMeshes = [];
    this.clickableTiles.forEach(tg => {
      tg.traverse(c => {
        if (c.isMesh) {
          c.userData.tileRoot = tg;
          allMeshes.push(c);
        }
      });
    });

    const intersects = this.raycaster.intersectObjects(allMeshes, false);
    if (intersects.length > 0) {
      const hit = intersects[0];
      const tileRoot = hit.object.userData.tileRoot;
      if (tileRoot && tileRoot.userData && tileRoot.userData.isTile) {
        const destId = tileRoot.userData.tileId;
        this.spawnClickRipple(tileRoot.position.x, tileRoot.position.y + 0.5, tileRoot.position.z);
        this.moveIdaTo(destId);
      }
    }
  }

  moveIdaTo(destTileId) {
    if (this.ida.isMoving) return;
    if (this.ida.currentTileId === destTileId) return;

    const path = this.walkGraph.findPath(this.ida.currentTileId, destTileId);
    if (!path || path.length <= 1) {
      // No accessible path currently
      return;
    }

    this.ida.walkPath(
      path,
      (currentPos) => {
        // Look up node id for position
        for (const [id, node] of this.walkGraph.nodes) {
          if (node.position.distanceTo(currentPos) < 0.2) {
            this.ida.currentTileId = id;
            if (this.levelInstance.onStep) {
              this.levelInstance.onStep(id);
            }
            break;
          }
        }
      },
      () => {
        // Reached destination tile!
        this.ida.currentTileId = destTileId;
        if (destTileId === this.levelInstance.goalNodeId) {
          this.triggerVictory();
        }
      }
    );
  }

  triggerVictory() {
    this.ida.celebrateWin();

    // Trigger victory modal after a moment
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('levelComplete', { 
        detail: { 
          levelId: this.currentLevel.id,
          hasNext: this.currentLevelIndex < levels.length - 1 
        } 
      }));
    }, 1200);
  }

  nextLevel() {
    if (this.currentLevelIndex + 1 < levels.length) {
      this.loadLevel(levels[this.currentLevelIndex + 1].id);
    } else {
      // Return to level 1 or show grand completion
      this.loadLevel(1);
    }
  }

  restartLevel() {
    this.loadLevel(this.currentLevel.id);
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      const aspect = window.innerWidth / window.innerHeight;
      const frustumSize = 14;
      this.camera.left = (-frustumSize * aspect) / 2;
      this.camera.right = (frustumSize * aspect) / 2;
      this.camera.top = frustumSize / 2;
      this.camera.bottom = -frustumSize / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('pointermove', (e) => this.handlePointerMove(e));
    window.addEventListener('pointerdown', (e) => this.handlePointerDown(e));
  }

  animate(time) {
    requestAnimationFrame(this.animate);
    TWEEN.update();

    // Subtle gentle floating animation for goals
    if (this.scene) {
      this.scene.traverse(child => {
        if (child.userData && child.userData.artifactGroup) {
          child.userData.artifactGroup.rotation.y += 0.015;
          child.userData.artifactGroup.position.y = 1.35 + Math.sin(time * 0.003) * 0.08;
        }
      });
    }

    this.renderer.render(this.scene, this.camera);
  }
}
