// Multi-act visibility switching and isometric slide transitions.

import { FRUSTUM } from './CameraRig.js';

export class ActDirector {
  constructor({ flow, ida, cameraRig, picker, input, effects = {}, callbacks = {}, sound } = {}) {
    this.flow = flow;
    this.ida = ida;
    this.cameraRig = cameraRig;
    this.picker = picker;
    this.input = input;
    this.effects = effects;
    this.callbacks = callbacks;
    this.sound = sound;
  }

  setActImmediate(actId) {
    const builder = this.flow.builder;
    if (!builder || !builder.acts) return;
    this.flow.activeAct = actId || 0;
    for (const [id, act] of builder.acts) {
      const active = !this.flow.activeAct || id === this.flow.activeAct;
      act.group.visible = active;
      act.group.userData.noFrame = !active;
      act.group.userData.pickDisabled = !active;
      act.group.position.set(0, 0, 0);
      act.group.traverse(o => {
        if (o.userData && o.userData.isSea) o.visible = true;
      });
      if (active) {
        act.group.updateMatrixWorld(true);
        const viewInfo = { camDir: this.cameraRig.getCamDir(), orbitAngle: this.cameraRig.orbitAngle };
        for (const t of act.terrains) t.syncNodes();
        for (const m of act.mechanisms) {
          m.updateNodes();
          if (m.update) m.update(viewInfo);
        }
      }
    }
    builder.graph.setActiveAct(this.flow.activeAct);
    this.picker.invalidateCache();
    this.input.activeMechanism = null;
    this.input.hoveredPicker = null;
    if (this.effects.clearHighlight) this.effects.clearHighlight();
  }

  // Keep the traveller and deck in the same world space while the two
  // districts move past them. The arrival tile stays unpickable until docking.
  rideToAct({ builder, prev, next, toAct, entryNodeId, carrier, frameOpts, gen, onComplete, atmosphere }) {
    const rig = this.cameraRig;
    rig.stopTween();
    const start = this.ida.group.position.clone();
    builder.group.attach(carrier);
    const fromCam = rig.cameraTarget.clone();
    const fromZoom = rig.camera.zoom;
    const angle = rig.orbitAngle;
    const right = rig.getCamRight();
    const raft = carrier.name === 'raft';
    const orbit = carrier.name === 'orbit';
    const sea = prev.group.children.find(o => o.userData.isSea);
    const waterOrigin = sea?.position.clone();
    const nextSea = next.group.children.find(o => o.userData.isSea);
    const blend = sea && nextSea ? ['uDeep', 'uShallow'].map(key => {
      const color = sea.userData.waterMat.uniforms[key].value;
      return { color, from: color.clone(), to: nextSea.userData.waterMat.uniforms[key].value };
    }) : [];
    if (nextSea) nextSea.visible = false;
    prev.group.userData.noFrame = true;
    next.group.visible = true;
    next.group.userData.noFrame = false;
    next.group.updateMatrixWorld(true);
    for (const t of next.terrains) t.syncNodes();
    const end = builder.graph.pos(entryNodeId).clone();
    const frame = rig.computeStableFrame(builder, toAct, frameOpts, 0);
    const toZoom = FRUSTUM / frame.zoom;
    rig.shiftAtmosphere(atmosphere, this.flow.currentLevel);
    const pose = t => {
      const flight = THREE.MathUtils.smoothstep(t, .12, .88);
      const lift = Math.sin(Math.PI * t) ** 2;
      const depart = THREE.MathUtils.smoothstep(t, .03, .52);
      const arrive = 1 - THREE.MathUtils.smoothstep(t, .48, .97);
      prev.group.position.copy(right).multiplyScalar(-(raft ? 24 : 9)*depart);
      next.group.position.copy(right).multiplyScalar((raft ? 24 : 9)*arrive);
      prev.group.position.y = -(raft ? 5 : 16)*depart;
      next.group.position.y = -(raft ? 5 : 16)*arrive;
      if (sea) {
        for (const { color, from, to } of blend) color.copy(from).lerp(to, flight);
        sea.position.copy(waterOrigin).sub(prev.group.position);
        if (nextSea) sea.position.y += (nextSea.position.y-waterOrigin.y)*flight;
      }
      carrier.position.lerpVectors(start, end, flight);
      carrier.position.y += .022 + lift * (raft ? .35 : orbit ? 2 : 3);
      if (orbit) {
        carrier.position.addScaledVector(right, 1.6*Math.sin(2*Math.PI*flight));
        carrier.rotation.y = 2*Math.PI*flight;
      }
      this.ida.group.position.copy(carrier.position);
      rig.orbitAngle = angle * (1-flight);
      rig.cameraTarget.lerpVectors(fromCam, frame.target, flight).lerp(carrier.position, lift*.88);
      rig.camera.zoom = THREE.MathUtils.lerp(fromZoom, toZoom, flight)*(1+.42*lift);
      rig.camera.updateProjectionMatrix();
      rig._syncCameraPose();
    };
    pose(0);
    new TWEEN.Tween({ t:0 }).to({ t:1 }, orbit ? 2000 : 1700)
      .onUpdate(({t}) => { if (gen === this.flow._levelGen) pose(t); })
      .onComplete(() => {
        if (gen !== this.flow._levelGen) return;
        if (sea) sea.position.copy(waterOrigin);
        for (const { color, from } of blend) color.copy(from);
        next.group.add(carrier);
        rig.resetOrbit();
        this.setActImmediate(toAct);
        rig.cameraZoom = frame.zoom;
        this.ida.currentTileId = entryNodeId;
        this.ida.group.position.copy(end);
        this.callbacks.setInputLocked(false);
        this.input.syncMechanismHandles(false);
        this.sound?.playRotateSnap();
        onComplete?.();
      }).start();
  }

  transitionAct({
    fromAct, toAct, entryNodeId,
    skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode,
    frameOpts = {}, onComplete = null, carrier = null
  }) {
    const builder = this.flow.builder;
    if (!builder || !builder.acts) return;
    const prev = fromAct ? builder.acts.get(fromAct) : null;
    const next = builder.acts.get(toAct);
    if (!next) return;

    const gen = this.flow._levelGen;
    this.callbacks.setInputLocked(true);
    this.input.hoveredPicker = null;
    if (this.effects.clearHighlight) this.effects.clearHighlight();
    this.ida.stopImmediate();
    if (this.sound) this.sound.playActTransition();

    if (carrier && prev) {
      this.rideToAct({ builder, prev, next, toAct, entryNodeId, carrier, frameOpts, gen, onComplete,
        atmosphere: { skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode } });
      return;
    }

    const exitDoor = builder.portalDoors.find(
      d => d.tileId === this.ida.currentTileId && (!fromAct || !d.act || d.act === fromAct)
    );
    const entryDoor = builder.portalDoors.find(
      d => d.tileId === entryNodeId && (!toAct || !d.act || d.act === toAct)
    );
    const exitInto = exitDoor && exitDoor.intoArch ? exitDoor.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
    const entryInto = entryDoor && entryDoor.intoArch ? entryDoor.intoArch.clone() : new THREE.Vector3(0, 0, -0.44);
    if (entryDoor && entryDoor.object && entryDoor.object.userData && entryDoor.object.userData.setActive) {
      entryDoor.object.userData.setActive(true, false);
    }

    const startSlide = () => {
      const curBuilder = this.flow.builder;
      if (gen !== this.flow._levelGen || !curBuilder) return;

      this.ida.group.visible = false;
      if (prev) prev.group.userData.noFrame = true;
      next.group.visible = true;
      next.group.userData.noFrame = false;
      next.group.userData.pickDisabled = false;
      next.group.position.set(0, 0, 0);
      next.group.updateMatrixWorld(true);

      this.flow.activeAct = toAct;
      curBuilder.graph.setActiveAct(toAct);
      this.picker.invalidateCache();
      this.input.activeMechanism = null;

      for (const t of next.terrains) t.syncNodes();
      for (const m of next.mechanisms) m.updateNodes();
      curBuilder.graph.refresh();

      this.cameraRig.resetOrbit();
      const slideRight = this.cameraRig.getCamRight();
      const { target: targetCam, zoom: targetZoom } = this.cameraRig.computeStableFrame(curBuilder, this.flow.activeAct, frameOpts);
      this.cameraRig.cameraZoom = targetZoom;

      const aspect = this.cameraRig.getAspect();
      const curZoom = this.cameraRig.camera.zoom || 1;
      const destZoom = FRUSTUM / (targetZoom || FRUSTUM);
      const viewW = Math.max((FRUSTUM * aspect) / curZoom, (FRUSTUM * aspect) / destZoom);
      const slideDist = Math.max(26, viewW * 1.18);

      const prevSea = prev ? prev.group.children.find(c => c.userData && c.userData.isSea) : null;
      const nextSea = next.group.children.find(c => c.userData && c.userData.isSea);
      const prevSeaSaved = prevSea ? {
        x: prevSea.position.x,
        y: prevSea.position.y,
        z: prevSea.position.z,
        deep: prevSea.userData.waterMat.uniforms.uDeep.value.clone(),
        shallow: prevSea.userData.waterMat.uniforms.uShallow.value.clone()
      } : null;
      const nextSeaTarget = nextSea ? {
        y: nextSea.position.y,
        deep: nextSea.userData.waterMat.uniforms.uDeep.value.clone(),
        shallow: nextSea.userData.waterMat.uniforms.uShallow.value.clone()
      } : null;

      if (prevSea && nextSea) nextSea.visible = false;

      next.group.position.copy(slideRight).multiplyScalar(slideDist);
      next.group.updateMatrixWorld(true);

      const entryPos = curBuilder.graph.pos(entryNodeId);
      if (entryPos) {
        this.ida.setPosition(
          entryPos.x + next.group.position.x,
          entryPos.y + next.group.position.y,
          entryPos.z + next.group.position.z
        );
        this.ida.currentTileId = entryNodeId;
        this.input.syncMechanismHandles(false);
      }

      this.cameraRig.shiftAtmosphere({ skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode }, this.flow.currentLevel);
      this.cameraRig.flyCameraTo(targetCam, targetZoom, 1020);

      const slideObj = { p: 0 };
      new TWEEN.Tween(slideObj)
        .to({ p: 1 }, 1020)
        .easing(TWEEN.Easing.Cubic.InOut)
        .onUpdate(() => {
          if (gen !== this.flow._levelGen) return;
          if (prev) {
            prev.group.position.copy(slideRight).multiplyScalar(-slideDist * slideObj.p);
          }
          next.group.position.copy(slideRight).multiplyScalar(slideDist * (1 - slideObj.p));

          if (prevSea && prevSeaSaved) {
            prevSea.position.x = prevSeaSaved.x - (prev ? prev.group.position.x : 0);
            prevSea.position.z = prevSeaSaved.z - (prev ? prev.group.position.z : 0);
            if (nextSeaTarget) {
              prevSea.position.y = THREE.MathUtils.lerp(prevSeaSaved.y, nextSeaTarget.y, slideObj.p);
              prevSea.userData.waterMat.uniforms.uDeep.value.copy(prevSeaSaved.deep).lerp(nextSeaTarget.deep, slideObj.p);
              prevSea.userData.waterMat.uniforms.uShallow.value.copy(prevSeaSaved.shallow).lerp(nextSeaTarget.shallow, slideObj.p);
            }
          }
        })
        .onComplete(() => {
          const doneBuilder = this.flow.builder;
          if (gen !== this.flow._levelGen || !doneBuilder) return;
          if (prevSea && prevSeaSaved) {
            prevSea.position.set(prevSeaSaved.x, prevSeaSaved.y, prevSeaSaved.z);
            prevSea.userData.waterMat.uniforms.uDeep.value.copy(prevSeaSaved.deep);
            prevSea.userData.waterMat.uniforms.uShallow.value.copy(prevSeaSaved.shallow);
          }
          if (nextSea) nextSea.visible = true;
          if (prev) {
            prev.group.visible = false;
            prev.group.userData.noFrame = true;
            prev.group.userData.pickDisabled = true;
            prev.group.position.set(0, 0, 0);
          }
          next.group.position.set(0, 0, 0);
          next.group.updateMatrixWorld(true);
          for (const t of next.terrains) t.syncNodes();
          for (const m of next.mechanisms) m.updateNodes();
          doneBuilder.graph.refresh();

          const finalPos = doneBuilder.graph.pos(entryNodeId);
          if (finalPos) {
            const emergeStart = finalPos.clone().addScaledVector(entryInto, 0.92);
            const doorColor = (entryDoor && entryDoor.object && entryDoor.object.userData && entryDoor.object.userData.doorColor) || 0xffd54f;
            this.ida.setPosition(emergeStart.x, emergeStart.y, emergeStart.z);
            this.ida.currentTileId = entryNodeId;
            this.ida.group.rotation.set(0, Math.atan2(-entryInto.x, -entryInto.z), 0);
            this.ida.group.scale.setScalar(0.18);
            this.ida.group.visible = true;
            this.flow.spawnPulse(finalPos, doorColor);

            const emergeObj = { t: 0 };
            new TWEEN.Tween(emergeObj)
              .to({ t: 1 }, 360)
              .easing(TWEEN.Easing.Cubic.Out)
              .onUpdate(() => {
                if (gen !== this.flow._levelGen) return;
                this.ida.group.position.lerpVectors(emergeStart, finalPos, emergeObj.t);
                this.ida.group.position.y += Math.sin(emergeObj.t * Math.PI) * 0.04;
                this.ida.group.scale.setScalar(THREE.MathUtils.lerp(0.18, 0.84, emergeObj.t));
              })
              .onComplete(() => {
                if (gen !== this.flow._levelGen) return;
                this.ida.setPosition(finalPos.x, finalPos.y, finalPos.z);
                this.ida.group.scale.setScalar(0.84);
                if (entryDoor && entryDoor.object && entryDoor.object.userData && entryDoor.object.userData.setActive) {
                  entryDoor.object.userData.setActive(false, true);
                }
                this.callbacks.setInputLocked(false);
                this.input.syncMechanismHandles(false);
                this.flow.announceIda({ rings: 2, pillar: false });
                if (this.sound) this.sound.playRotateSnap();
                if (onComplete) onComplete();
              })
              .start();
          } else {
            this.ida.group.visible = true;
            this.ida.group.scale.setScalar(0.84);
            this.callbacks.setInputLocked(false);
            if (onComplete) onComplete();
          }
        })
        .start();
    };

    const exitPos = this.ida.group.position.clone();
    const enterPt = exitPos.clone().addScaledVector(exitInto, 0.90);
    this.ida.group.rotation.y = Math.atan2(exitInto.x, exitInto.z);
    const enterObj = { t: 0 };
    new TWEEN.Tween(enterObj)
      .to({ t: 1 }, 240)
      .easing(TWEEN.Easing.Quadratic.In)
      .onUpdate(() => {
        if (gen !== this.flow._levelGen) return;
        this.ida.group.position.lerpVectors(exitPos, enterPt, enterObj.t);
        this.ida.group.scale.setScalar(THREE.MathUtils.lerp(0.84, 0.14, enterObj.t));
      })
      .onComplete(startSlide)
      .start();
  }
}
