// Glues Ida to moving mechanisms and retracts handles when Ida blocks movement.

export class RiderSync {
  constructor({ getContext } = {}) {
    this.getContext = getContext;
    this._riderOwner = null;
    this._riderLastAngle = null;
    this._wasRiding = false;
  }

  resetRider() {
    this._wasRiding = false;
    this._riderOwner = null;
    this._riderLastAngle = null;
  }

  syncRider() {
    const { builder, ida } = this.getContext();
    if (!builder || !ida || ida.isMoving) {
      this._riderOwner = null;
      this._riderLastAngle = null;
      return;
    }
    const id = ida.currentTileId;
    if (!id) return;

    let owner = null;
    let tileEntry = null;
    for (const m of builder.mechanisms) {
      if (m.tiles) {
        const found = m.tiles.find(t => t.id === id);
        if (found) {
          owner = m;
          tileEntry = found;
          break;
        }
      }
    }

    if (!owner) {
      this._riderOwner = null;
      this._riderLastAngle = null;
      if (this._wasRiding) {
        this._wasRiding = false;
        this.rightIda();
      }
      return;
    }

    const p = builder.graph.pos(id);
    if (p) ida.group.position.copy(p);

    if (owner.dragMode === 'rotate' && owner.axis === 'y') {
      const curAngle = owner.group.rotation.y;
      if (this._riderOwner === owner && this._riderLastAngle !== null) {
        ida.group.rotation.y += (curAngle - this._riderLastAngle);
      }
      this._riderOwner = owner;
      this._riderLastAngle = curAngle;
    } else if (owner.dragMode === 'rotate' && owner.axis !== 'y' && (!tileEntry || !tileEntry.gimbal)) {
      if (owner.isBusy || owner.dragging) {
        ida.group.rotation.z = owner.group.rotation[owner.axis];
        this._wasRiding = true;
      } else if (this._wasRiding) {
        this._wasRiding = false;
        this.rightIda();
      }
    }
  }

  rightIda(duration = 320) {
    const { ida } = this.getContext();
    if (!ida) return;
    const obj = { z: ida.group.rotation.z };
    if (Math.abs(obj.z) < 1e-3) {
      ida.group.rotation.z = 0;
      return;
    }
    new TWEEN.Tween(obj)
      .to({ z: 0 }, duration)
      .easing(TWEEN.Easing.Quadratic.Out)
      .onUpdate(() => { ida.group.rotation.z = obj.z; })
      .start();
  }

  syncMechanismHandles(animate = true) {
    const { builder, ida } = this.getContext();
    if (!builder || !ida) return;
    const tileId = ida.currentTileId;
    const nextTileId = ida.nextTileId;
    for (const m of builder.mechanisms) {
      if (!m || !m.setRiderBlocked) continue;
      const touchingThis = !!(
        m.noRiderMove && m.tiles && (
          (tileId && m.tiles.some(t => t.id === tileId)) ||
          (nextTileId && m.tiles.some(t => t.id === nextTileId))
        )
      );
      m.setRiderBlocked(touchingThis, { animate });
    }
  }
}
