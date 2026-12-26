// A symmetric cubic Bezier (control ordinates .24 and .76). The two
// courts have equal rates at mirrored points without a dead stop.
const passageTime=t=>t*(.72+t*(.84-.56*t));

// Keep a single depth surface at the shared waterline. Project each
// court's motion onto it along the orthographic view ray, so even sinking
// and orbiting courts carry their reflections without a join or z-fighting.
function blendScenery(prev, next, rig, crossing) {
  const sea = prev?.group.children.find(o => o.userData.isSea);
  const dest = next.group.children.find(o => o.userData.isSea);
  const mat = sea && dest && sea.userData.waterMat;
  const u = mat?.uniforms;
  const startY = sea?.position.y;
  if (mat) {
    dest.visible = false;
    mat.userData.lockWaterCenter = true;
    u.uCenter.value.set(rig.cameraTarget.x, rig.cameraTarget.z);
    u.uNextDeep.value.copy(dest.material.uniforms.uDeep.value);
    u.uNextShallow.value.copy(dest.material.uniforms.uShallow.value);
  }
  const outgoing = prev?.group.getObjectByName('ScenicVista_' + prev.id);
  const incoming = next.group.getObjectByName('ScenicVista_' + next.id);
  return {
    sample(p) {
      if (outgoing) outgoing.userData.flightOpacity = 1 - p;
      if (incoming) incoming.userData.flightOpacity = p;
      if (!mat) return;
      const y = THREE.MathUtils.lerp(startY, dest.position.y, p);
      sea.position.y = y - prev.group.position.y;
      const ray = rig.getCamDir();
      const project = (shift, pos, base) => {
        const depth = (y - base - pos.y) / ray.y;
        shift.set(pos.x + depth * ray.x, pos.z + depth * ray.z);
      };
      project(u.uShift.value, prev.group.position, startY);
      project(u.uNextShift.value, next.group.position, dest.position.y);
      u.uNextCenter.value.set(crossing.target.x, crossing.target.z);
      u.uPassage.value = THREE.MathUtils.smoothstep(p, 0, 1);
    },
    finish() {
      if (outgoing) delete outgoing.userData.flightOpacity;
      if (incoming) delete incoming.userData.flightOpacity;
      if (!mat) return;
      dest.visible = true;
      sea.position.y = startY;
      u.uShift.value.set(0, 0);
      u.uPassage.value = 0;
      delete mat.userData.lockWaterCenter;
    }
  };
}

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
    this.cameraRig.setRotatable(this.flow.isRotatable());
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
    // The departure dock lies outside the incoming court. Its moving deck
    // must not push the destination camera back or off centre.
    carrier.userData.noFrame = true;
    const angle = Math.atan2(Math.sin(rig.orbitAngle), Math.cos(rig.orbitAngle));
    const right = rig.getCamRight();
    const raft = carrier.name === 'raft';
    const orbit = carrier.name === 'orbit';
    const sea = prev.group.children.find(o => o.userData.isSea);
    const waterOrigin = sea?.position.clone();
    const nextSea = next.group.children.find(o => o.userData.isSea);
    prev.group.userData.noFrame = true;
    next.group.visible = true;
    next.group.userData.noFrame = false;
    next.group.updateMatrixWorld(true);
    for (const t of next.terrains) t.syncNodes();
    const end = builder.graph.pos(entryNodeId).clone();
    const crossing = rig.beginCrossing(builder,next,frameOpts,{start,end,breakwater:carrier.breakwater});
    const tint=rig.blendPassage(atmosphere,this.flow.currentLevel);
    const launch = carrier.launch;
    const scenery = blendScenery(prev, next, this.cameraRig, crossing);
    // The two palaces pass beside one another. Sinking them through the
    // water left flags and domes floating after their walls had disappeared.
    const travel = u => Math.max(16,crossing.width()/2+12)*u;
    const pose = t => {
      // Clear the roof vertically before passing the neighbouring towers.
      // Reverse the very same motion at the landing.
      const clock=t;
      t=passageTime(raft?t:THREE.MathUtils.clamp((t-.16)/.68,0,1));
      const flight = t;
      tint(t);

      const depart = t;
      const arrive = 1 - depart;
      if (raft) {
        prev.group.position.set(26*depart,0,0);
        // Leave a clear channel north of the tide switch and stair.
        next.group.position.set(-26*arrive,0,14*arrive);
      } else if (!orbit) {
        prev.group.position.copy(right).multiplyScalar(-travel(depart));
        next.group.position.copy(right).multiplyScalar(travel(arrive));
        prev.group.position.y = -3.5*depart;
        next.group.position.y = -3.5*arrive;
      } else {
        rig.orbitAngle = angle * (1-flight);
        const lateral = rig.getCamRight();
        prev.group.position.copy(lateral).multiplyScalar(-travel(depart));
        next.group.position.copy(lateral).multiplyScalar(travel(arrive));
        prev.group.position.y = -9.5*depart;
        next.group.position.y = -9.5*arrive;
      }
      carrier.position.lerpVectors(start, end, flight);
      if (raft) {
        carrier.userData.spread?.(THREE.MathUtils.smoothstep(t,.30,.42) *
          (1-THREE.MathUtils.smoothstep(t,.59,.69)));
        const lower = THREE.MathUtils.smoothstep(t,0,.20);
        launch.position.y = (waterOrigin.y + .22 - start.y)*lower;
        const dock = THREE.MathUtils.smoothstep(t,.87,1);
        const rise = end.y - nextSea.position.y - .22;
        carrier.harbour.position.y = -rise * (1-dock);
        // Keep the entire breakwater under water until the stern clears its last pier.
        carrier.breakwater.position.y=-5.5*(1-THREE.MathUtils.smoothstep(t,.93,1));
        const waterline = THREE.MathUtils.lerp(waterOrigin.y, nextSea.position.y, flight);
        next.group.position.y = waterline - nextSea.position.y;
        carrier.position.y = THREE.MathUtils.lerp(start.y, waterline+.22, lower)
          + rise*dock + .022;
        carrier.position.z = THREE.MathUtils.lerp(start.z, end.z, flight);
      } else {
        const clearance=THREE.MathUtils.smoothstep(Math.min(clock,1-clock),0,.16);
        carrier.position.y += .022 + clearance*(orbit?2.4:2.15);
        // Clearance on both sides before unfolding, including taller door jambs.
        carrier.userData.spread?.(THREE.MathUtils.smoothstep(t,.21,.39) *
          (1 - THREE.MathUtils.smoothstep(t,.61,.79)));
      }
      this.ida.group.position.copy(carrier.position);
      rig.orbitAngle = angle * (1-flight);
      crossing.sample(flight,carrier.position);
      scenery.sample(flight);
      if(!raft){
        rig.cameraTarget.y+=1.7*THREE.MathUtils.smoothstep(Math.min(clock,1-clock),0,.16);
        rig._syncCameraPose();
      }
    };
    pose(0);
    new TWEEN.Tween({ t:0 }).to({ t:1 }, raft ? 3200 : orbit ? 3030 : 2310)
      .onUpdate(({t}) => { if (gen === this.flow._levelGen) pose(t); })
      .onComplete(() => {
        if (gen !== this.flow._levelGen) return;
        if (launch) launch.position.y = 0;
        scenery.finish();
        (carrier.berth || next.group).add(carrier);
        rig.resetOrbit();
        this.setActImmediate(toAct);
        crossing.finish();
        this.ida.currentTileId = entryNodeId;
        this.ida.group.position.copy(end);
        this.callbacks.setInputLocked(false);
        this.input.syncMechanismHandles(false);
        this.sound?.playRotateSnap();
        onComplete?.();
      }).start();
  }

  // Both banks stay still relative to the bridge while the traveller
  // crosses it. Translate the whole tableau back to the next act's local
  // origin only after the far threshold has actually been reached.
  walkGallery({builder,prev,next,toAct,entryNodeId,carrier,frameOpts,gen,onComplete,atmosphere}){
    const rig=this.cameraRig, origin=this.ida.group.position.clone();
    const dest=builder.graph.pos(entryNodeId).clone();
    const run=7;
    const offset=origin.clone().sub(dest);
    offset.z-=run;
    next.group.visible=true;
    next.group.userData.noFrame=false;
    const crossing=rig.beginCrossing(builder,next,frameOpts);
    const tint=rig.blendPassage(atmosphere,this.flow.currentLevel);
    const scenery = blendScenery(prev, next, rig, crossing);
    const sections=carrier.userData.gallery;
    const valid=()=>gen===this.flow._levelGen;
    const pan=p=>{
      tint(p);
      scenery.sample(p);
      crossing.sample(p);
      rig.cameraTarget.addScaledVector(offset,p);
      rig._syncCameraPose();
    };
    const steps=Array.from({length:run+1},(_,i)=>({
      id:i===run?entryNodeId:i?'gallery-crossing-'+i:this.ida.currentTileId,
      position:origin.clone().add(new THREE.Vector3(0,0,-i))
    }));
    const progress={u:0};
    const pose=()=>{
      if(!valid())return;
      const u=progress.u;
      next.group.position.copy(offset);
      next.group.position.z-=14*(1-passageTime(Math.min(1,u)));
      prev.group.position.z=14*passageTime(Math.max(0,u-1));
      sections.forEach((leaf,i)=>{
        const k=THREE.MathUtils.smoothstep(u,i*.102+.07,i*.102+.44)*
          (1-THREE.MathUtils.smoothstep(u,1+i*.102,1.37+i*.102));
        leaf.visible=k>.001;
        leaf.rotation.x=(1-k)*(-Math.PI/2);
      });
      pan(u<1 ? .18*passageTime(u) : .82+.18*passageTime(u-1));
    };
    const land=()=>{
      if(!valid())return;
      scenery.finish();
      this.setActImmediate(toAct);
      crossing.sample(1);
      crossing.finish();
      this.ida.currentTileId=entryNodeId;
      this.ida.group.position.copy(dest);
      this.callbacks.setInputLocked(false);
      this.input.syncMechanismHandles(false);
      onComplete?.();
    };
    pose();
    new TWEEN.Tween(progress).to({u:1},980).onUpdate(pose).onComplete(()=>{
      if(!valid())return;
      this.ida.walkPath(steps,null,()=>{
        if(valid())new TWEEN.Tween(progress).to({u:2},980).onUpdate(pose).onComplete(land).start();
      });
      new TWEEN.Tween({p:0}).to({p:1},run*320)
        .onUpdate(({p})=>{if(valid())pan(.18+.64*p);}).start();
    }).start();
  }

  transitionAct({
    fromAct, toAct, entryNodeId,
    skyTop, skyBottom, haze, hazeAmount, ambientFreq, ambientMode,
    frameOpts = {}, onComplete = null, carrier = null, passage = null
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
    this.ida.stopImmediate({ keepFacing: true });
    if (this.sound) this.sound.playActTransition();

    if(carrier?.name==='rook' && prev){
      this.walkGallery({builder,prev,next,toAct,entryNodeId,carrier,frameOpts,gen,onComplete,
        atmosphere:{skyTop,skyBottom,haze,hazeAmount,ambientFreq,ambientMode}});
      return;
    }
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

      const fromAngle = this.cameraRig.orbitAngle;
      this.cameraRig.resetOrbit();
      const slideRight = this.cameraRig.getCamRight();
      const crossing = this.cameraRig.beginCrossing(curBuilder,next,frameOpts);
      const duration = passage ? 1560 : 1220;
      const rigDepth = new THREE.Vector3(-slideRight.z, 0, slideRight.x);
      const canal = passage === 'canal';
      // Leave the shared middle of the passage intact. On wide screens a
      // fixed slide leaves an entire tower visible when its group is hidden.
      const offset = t => {
        const viewW = crossing.width();
        const slideDist = canal ? 11 : passage ? 15 : Math.max(26,viewW*1.18);
        const runout = passage ? Math.max(0,viewW*.5+13-slideDist) : 0;
        return (slideDist+runout)*t;
      };
      const scenery = blendScenery(prev, next, this.cameraRig, crossing);
      scenery.sample(0);
      const startAngle = Math.atan2(Math.sin(fromAngle),Math.cos(fromAngle));

      next.group.position.copy(slideRight).multiplyScalar(offset(1));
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

      const tint=this.cameraRig.blendPassage({skyTop,skyBottom,haze,hazeAmount,ambientFreq,ambientMode},this.flow.currentLevel);
      if (passage) {
        this.cameraRig.orbitAngle = startAngle;
        this.cameraRig._syncCameraPose();
      }

      const slideObj = { p: 0 };
      new TWEEN.Tween(slideObj)
        .to({ p: 1 }, duration)
        .onUpdate(() => {
          if (gen !== this.flow._levelGen) return;
          const p = passageTime(slideObj.p);
          tint(p);
          if (passage) {
            const rig = this.cameraRig;
            rig.orbitAngle = startAngle*(1-p);
            slideRight.copy(rig.getCamRight());
          }
          crossing.sample(p);
          if (prev) prev.group.position.copy(slideRight).multiplyScalar(-offset(p));
          next.group.position.copy(slideRight).multiplyScalar(offset(1-p));
          if (canal) {
            // Follow the quay around a bend while both doorways share the waterline.
            const depth = 3 * Math.sin(Math.PI * p);
            prev.group.position.addScaledVector(rigDepth, depth * p);
            next.group.position.addScaledVector(rigDepth, -depth * (1-p));
          } else if (passage === 'balance') {
            // The old court descends as the counterweight court emerges.
            // Preserve the upper storeys and door silhouettes above water
            // for as long as the two courts share the frame.
            prev.group.position.y = -1.25*p;
            next.group.position.y = -1.25*(1-p);
          }
          scenery.sample(p);
        })
        .onComplete(() => {
          const doneBuilder = this.flow.builder;
          if (gen !== this.flow._levelGen || !doneBuilder) return;
          scenery.finish();
          if (passage) this.cameraRig.resetOrbit();
          crossing.finish();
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
                this.ida.group.position.copy(finalPos);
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
    const heading = this.ida.group.quaternion.clone();
    const into = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(exitInto.x,exitInto.z));
    const enterObj = { t: 0 };
    new TWEEN.Tween(enterObj)
      .to({ t: 1 }, 240 + heading.angleTo(into)*60)
      .onUpdate(() => {
        if (gen !== this.flow._levelGen) return;
        this.ida.group.quaternion.copy(heading).slerp(into, THREE.MathUtils.smoothstep(enterObj.t,0,.56));
        this.ida.group.position.lerpVectors(exitPos, enterPt, enterObj.t**2);
        this.ida.group.scale.setScalar(THREE.MathUtils.lerp(0.84, 0.04, enterObj.t**2));
      })
      .onComplete(startSlide)
      .start();
  }
}
