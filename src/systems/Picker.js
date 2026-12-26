// Pure read-only raycast picking, depth preference, and screen-space proximity assist.

export class Picker {
  constructor({ camera, domElement } = {}) {
    this.camera = camera;
    this.domElement = domElement;
    this.raycaster = new THREE.Raycaster();
    this.gripRay = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this._pickerMap = null;
    this._pickerList = null;
    this._cacheBuilder = null;
    this._cacheAct = null;
  }

  invalidateCache() {
    this._pickerMap = null;
    this._pickerList = null;
    this._cacheBuilder = null;
    this._cacheAct = null;
  }

  updatePointer(clientX, clientY) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  worldToScreen(vec3) {
    const rect = this.domElement.getBoundingClientRect();
    const p = vec3.clone().project(this.camera);
    return {
      x: ((p.x + 1) * 0.5) * rect.width + rect.left,
      y: ((-p.y + 1) * 0.5) * rect.height + rect.top
    };
  }

  isPickerActive(p, activeAct = 0) {
    if (!p || !p.object) return false;
    if (activeAct && p.act && p.act !== activeAct) return false;
    if (p.object.userData && p.object.userData.pickDisabled) return false;
    if (p.kind === 'handle' && (p.ref?.userData?.pickDisabled || p.object.visible === false || (p.mechanism && p.mechanism._handleHidden))) {
      return false;
    }
    // Traverse ancestors only: invisible tile hitboxes remain pickable unless an ancestor is hidden or pickDisabled.
    let cur = p.object.parent;
    while (cur) {
      if (cur.visible === false || (cur.userData && cur.userData.pickDisabled)) return false;
      cur = cur.parent;
    }
    return true;
  }

  _ensureCache(builder, activeAct) {
    if (this._pickerMap && this._cacheBuilder === builder && this._cacheAct === activeAct) {
      return;
    }
    this._pickerMap = new Map();
    this._pickerList = [];
    this._cacheBuilder = builder;
    this._cacheAct = activeAct;
    for (const p of builder.pickers) {
      if (!p || !p.object) continue;
      if (activeAct && p.act && p.act !== activeAct) continue;
      this._pickerMap.set(p.object, p);
      this._pickerList.push(p);
    }
  }

  findNearbyHandle(builder, activeAct, clientX, clientY, maxDist) {
    if (!builder || clientX === null || clientY === null) return null;
    const wp = new THREE.Vector3();
    let best = null;
    let bestDist = maxDist;
    for (const p of builder.pickers) {
      if (p.faceOnly || p.opaque || !this.isPickerActive(p, activeAct) || p.kind !== 'handle') continue;
      if (!p.mechanism || p.mechanism.locked || p.mechanism._handleHidden) continue;
      p.object.getWorldPosition(wp);
      const sc = this.worldToScreen(wp);
      const d = Math.hypot(clientX - sc.x, clientY - sc.y);
      if (d < bestDist) {
        bestDist = d;
        best = { picker: p, distance: 0, point: wp.clone() };
      }
    }
    return best;
  }

  findOrbitGrip(builder, activeAct, clientX, clientY, isTouch) {
    if (!builder.compassRings?.length) return null;
    const wp = new THREE.Vector3();
    let best = null;
    const rect = this.domElement.getBoundingClientRect();
    const units = rect.height * this.camera.zoom / (this.camera.top - this.camera.bottom);
    for (const ring of builder.compassRings || []) {
      let parent = ring;
      while (parent && parent.visible && !parent.userData.pickDisabled) parent = parent.parent;
      if (parent) continue;
      for (const detent of ring.userData.compassRing.detents) {
        if (detent.group.visible === false || (detent.visibleWeight !== undefined && detent.visibleWeight < 0.35)) continue;
        const anchors = detent.hitPoints && detent.hitPoints.length ? detent.hitPoints : [detent.cap];
        for (const anchor of anchors) {
          anchor.getWorldPosition(wp);
          const screen = this.worldToScreen(wp);
          const d = Math.hypot(clientX - screen.x, clientY - screen.y);
          if (d > Math.max(isTouch ? 27 : 17, units * 0.73) || (best && d >= best.distance)) continue;
          // A grip behind a tower or mechanism must not capture touches on walls.
          this.gripRay.ray.origin.copy(wp);
          this.gripRay.ray.direction.setFromMatrixColumn(this.camera.matrixWorld, 2);
          const obscured = builder.terrains.some(t => {
            if (!this.isPickerActive({object: t.group}, activeAct)) return false;
            return this.gripRay.intersectObjects(t.group.children, false).some(h => h.object.visible);
          }) || builder.mechanisms.some(m => {
            if (activeAct && m.act && m.act !== activeAct) return false;
            return m.group.visible && this.gripRay.intersectObjects(m.tiles.map(t => t.object), true).some(h => h.object.visible);
          });
          if (obscured) continue;
          best = { picker: { kind: 'orbit', detent, object: detent.group }, distance: d, point: wp.clone() };
        }
      }
    }
    return best;
  }

  pick(options = {}) {
    const hit = this.pickSurface(options);
    const { builder, activeAct = 0, clientX, clientY, isTouch } = options;
    if (!builder || clientX == null || clientY == null) return hit;
    // Walking tests deliberately look through unreachable paving. A drag
    // instead starts on the visible solid, including reliefs and side faces.
    if (hit?.picker.kind !== 'handle' || !hit.distance) {
      const body = this.pickBody(builder, activeAct, hit);
      if (body) return body;
    }
    // A hollow dial centre may hit the floor beneath it. Keep the tap
    // result intact while assigning drags within the hub to the dial.
    const cell = this.domElement.getBoundingClientRect().height * this.camera.zoom /
      (this.camera.top - this.camera.bottom);
    const hub = this.findNearbyHandle(builder, activeAct, clientX, clientY, Math.min(isTouch ? 9 : 6, cell * .17));
    if (!hub || hub.picker === hit?.picker) return hit;
    hub.tap = hit?.tap || (hit?.picker.ref?.userData?.tileId ? hit.picker.ref : null);
    return hub;
  }

  pickBody(builder, activeAct, hit) {
    let best = null;
    for (const m of builder.mechanisms || []) {
      if (m.automatic || m.locked || m._handleHidden || !m.beginDrag || (activeAct && m.act && m.act !== activeAct)) continue;
      const root = m.leaf || m.group;
      if (!root?.visible || !this.isPickerActive({object:root}, activeAct)) continue;
      const solid = this.raycaster.intersectObject(root,true).find(h =>
        h.object.visible && h.object.material?.visible && h.object.isMesh && this.isPickerActive({object:h.object},activeAct));
      if (!solid || (best && best.distance <= solid.distance)) continue;
      best = {picker:{kind:'both',object:root,mechanism:m,ref:root},point:solid.point,distance:solid.distance};
    }
    if (!best || (hit?.distance && best.picker.mechanism === hit.picker.mechanism)) return null;
    if (hit?.distance > 0 && hit.distance + .06 < best.distance) return null;
    for (const t of builder.terrains || []) {
      if (!t.group.visible || !this.isPickerActive({object:t.group},activeAct)) continue;
      if (this.raycaster.intersectObjects(t.group.children,false).some(h =>
        h.object.visible && h.distance + .025 < best.distance)) return null;
    }
    // Preserve a real tap, never turn an expanded proximity hit into a walk.
    if (hit?.distance > 0) best.picker.ref = hit.picker.ref;
    return best;
  }

  pickSurface({ builder, activeAct = 0, idaTileId = null, clientX = null, clientY = null, isTouch = false } = {}) {
    if (!builder) return null;
    this._ensureCache(builder, activeAct);
    const toCam = new THREE.Vector3();
    this.camera.getWorldDirection(toCam).negate();
    const isBackFacingWall = (p) => {
      if (!p || (p.kind !== 'tile' && p.kind !== 'portal' && p.kind !== 'both')) return false;
      if (p.object.userData.flipDeck) return false;
      const tileId = p.ref && p.ref.userData && p.ref.userData.tileId;
      const node = tileId ? builder.graph.nodes.get(tileId) : null;
      return !!(node && node.normal && node.normal.y < 0.99 && node.normal.dot(toCam) < -0.05);
    };

    const activeObjects = [];
    for (const p of this._pickerList) {
      if (this.isPickerActive(p, activeAct)) activeObjects.push(p.object);
    }
    const hits = this.raycaster.intersectObjects(activeObjects, true);
    if (hits.length) {
      const topDist = hits[0].distance;
      // Keep the drag target and the tap target separate when a dial overlaps
      // a landing. Only a ray through the centre of reachable paving qualifies.
      let central = null;
      if (idaTileId && clientX != null && clientY != null) {
        const rect = this.domElement.getBoundingClientRect();
        const scale = rect.height * this.camera.zoom / (this.camera.top - this.camera.bottom);
        let best = .19 * scale;
        for (const h of hits) {
          let o = h.object;
          while (o && !this._pickerMap.has(o)) o = o.parent;
          const p = this._pickerMap.get(o);
          const id = p?.ref?.userData?.tileId;
          if (!id || id === idaTileId || isBackFacingWall(p)) continue;
          const pos = builder.graph.pos(id);
          if (!pos) continue;
          const sc = this.worldToScreen(pos);
          const d = Math.hypot(clientX - sc.x, clientY - sc.y);
          // Equal projections keep the frontmost surface despite floating point noise.
          if (d >= best - 1e-5 || !builder.graph.findPath(idaTileId, id)) continue;
          central = { picker:p, distance:h.distance, point:h.point };
          best = d;
        }
      }
      // 1. Prefer handles only if the handle is at or near the frontmost hit (not occluded behind terrain)
      for (const h of hits) {
        if (h.distance > topDist + 0.65) break;
        let o = h.object;
        while (o && !this._pickerMap.has(o)) o = o.parent;
        const p = o ? this._pickerMap.get(o) : null;
        if (p && p.kind === 'handle') {
          if (p.opaque) {
            if (h.distance > topDist + .05) continue;
            if (central && central.distance <= h.distance + .05) return central;
            return { picker:p, distance:h.distance, point:h.point };
          }
          if (p.faceOnly) {
            if (central?.picker.mechanism === p.mechanism) return central;
            if (p.mechanism.locked || h.distance > topDist + .05) continue;
          }
          return { picker: p, distance: h.distance, point: h.point, tap: central?.picker.ref };
        }
      }

      if (central) return central;
      // 2. Collect unique candidate pickers along the ray in depth order
      const candidates = [];
      const seen = new Set();
      for (const h of hits) {
        let o = h.object;
        while (o && !this._pickerMap.has(o)) o = o.parent;
        const p = o ? this._pickerMap.get(o) : null;
        // A folded bridge presents its underside to the camera. Its
        // paving is blocked, but a direct hit on the solid leaf should
        // give the blocked-tile response, not seek a nearby doorway.
        const id = p?.ref?.userData.tileId;
        const closedLeaf = id && builder.graph.blocked.has(id) && builder.graph.nodes.get(id)?.leafThickness;
        if (p && !seen.has(p) && (closedLeaf || !isBackFacingWall(p))) {
          seen.add(p);
          candidates.push({ picker: p, distance: h.distance, point: h.point });
        }
      }

      if (candidates.length) {
        const fromId = idaTileId;
        for (const c of candidates) {
          const tileId = c.picker.ref && c.picker.ref.userData && c.picker.ref.userData.tileId;
          if (c.picker.kind === 'both' && tileId === fromId) return c;
          if (c.picker.kind === 'portal' && tileId === fromId && builder.graph.getPortalTarget(tileId)) return c;
          if (tileId && fromId && tileId !== fromId) {
            const path = builder.graph.findPath(fromId, tileId);
            if (path && path.length >= 2) return c;
          }
        }
        // A stranded ferry is draggable even without a walk path. A direct
        // hit on its deck wins over the expanded touch radius of a nearby grip.
        const front = candidates[0].picker;
        if (front.kind === 'both' && front.mechanism && !front.mechanism.locked) return candidates[0];
        // A direct hit on a closed deck must not drag an unrelated nearby grip.
        return candidates[0];
      }
    }

    // 3. Screen-space proximity assist (expanded for touch)
    if (clientX !== null && clientY !== null) {
      const grip = this.findOrbitGrip(builder, activeAct, clientX, clientY, isTouch);
      if (grip) return grip;
      const nearHandle = this.findNearbyHandle(builder, activeAct, clientX, clientY, isTouch ? 46 : 26);
      const fromId = idaTileId;
      let bestReachable = null;
      let bestReachDist = isTouch ? 42 : 26;
      let bestAny = null;
      let bestAnyDist = isTouch ? 36 : 22;
      for (const p of builder.pickers) {
        if (!this.isPickerActive(p, activeAct)) continue;
        if (p.kind !== 'tile' && p.kind !== 'both' && p.kind !== 'portal') continue;
        if (isBackFacingWall(p)) continue;
        const tileId = p.ref && p.ref.userData && p.ref.userData.tileId;
        if (!tileId) continue;
        const pos = builder.graph.pos(tileId);
        if (!pos) continue;
        const sc = this.worldToScreen(pos);
        const d = Math.hypot(clientX - sc.x, clientY - sc.y);
        const portalReady = p.kind === 'portal' && tileId === fromId && !!builder.graph.getPortalTarget(tileId);
        if ((portalReady || (fromId && tileId !== fromId)) &&
            (d < bestReachDist - 1e-5 || (bestReachable && Math.abs(d - bestReachDist) < 1e-5 &&
              pos.dot(toCam) > bestReachable.point.dot(toCam)))) {
          const path = portalReady ? [fromId] : builder.graph.findPath(fromId, tileId);
          if (portalReady || (path && path.length >= 2)) {
            bestReachDist = d;
            bestReachable = { picker: p, distance: 0, point: pos };
          }
        }
        if (d < bestAnyDist) {
          bestAnyDist = d;
          bestAny = { picker: p, distance: 0, point: pos };
        }
      }
      // A small or recessed walking surface can miss the ray entirely.
      // Its centre must beat the generous touch halo of a neighbouring dial.
      if (nearHandle) {
        const height = this.domElement.getBoundingClientRect().height;
        const cell = height * this.camera.zoom / (this.camera.top - this.camera.bottom);
        if (bestReachable && bestReachDist < .24 * cell) return bestReachable;
        return nearHandle;
      }
      if (bestReachable) return bestReachable;
      if (bestAny) return bestAny;
    }

    return null;
  }
}
