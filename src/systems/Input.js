// Explicit pointer gesture state machine and keyboard bindings.

import { applyMechanismDrag } from './DragMath.js';
import { RiderSync } from './RiderSync.js';

export const PointerState = Object.freeze({
  IDLE: 'idle',
  PRESSED: 'pressed',
  DRAG_MECH: 'drag-mech',
  BLOCKED_PRESS: 'blocked-press',
  ORBIT_SCENE: 'orbit-scene'
});

export class InputController {
  constructor({ domElement, picker, getContext, callbacks = {}, sound, win = globalThis.window } = {}) {
    Object.assign(this, { domElement, picker, getContext, callbacks, sound, win });
    this.state = PointerState.IDLE;
    this.gesture = null;
    this.hoveredPicker = null;
    this._hoveredHandleMech = null;
    this.activeMechanism = null;
    this.rider = new RiderSync({ getContext });
    this._mouse = null;
    this._hoverPending = false;
    this._bound = false;
  }

  bind() {
    if (this._bound) return;
    this._bound = true;

    const el = this.domElement;
    const handleResize = () => {
      if (this.callbacks.onResize && this.win) {
        this.callbacks.onResize(this.win.innerWidth, this.win.innerHeight);
      }
    };

    if (this.win) {
      const interrupt = () => {
        this.cancel();
        this._clearHover();
      };
      this.win.addEventListener('blur', interrupt);
      // A covered page can retain focus. A later mouse release must
      // not commit the crank or camera angle held when it disappeared.
      const doc = this.win.document;
      doc?.addEventListener('visibilitychange', () => {
        if (doc.hidden) interrupt();
      });
      this.win.addEventListener('resize', handleResize);
      this.win.addEventListener('orientationchange', () => setTimeout(handleResize, 120));
      this.win.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
      this.win.addEventListener('keydown', (e) => this.onKeyDown(e));
    }

    if (el) {
      el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      el.addEventListener('pointermove', (e) => this.onPointerMove(e));
      el.addEventListener('pointerup', (e) => this.onPointerUp(e));
      el.addEventListener('lostpointercapture', e => this.onLostCapture(e));
      el.addEventListener('pointercancel', (e) => this.onPointerCancel(e));
      el.addEventListener('pointerleave', () => this._clearHover());
      el.addEventListener('touchmove', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
      el.addEventListener('gesturestart', (e) => { e.preventDefault(); });
    }
  }

  _clearHover() {
    this._mouse = null;
    this._hoverPending = false;
    this.hoveredPicker = null;
    this._setHoveredHandle(null);
    this.callbacks.onClearHighlight?.();
    this.setCanvasCursor('default');
  }

  // A stationary mouse emits no pointermove when a platform moves beneath it.
  // Pick once after the final transforms reach the renderer.
  syncHover(moving) {
    if (!this._mouse || this.gesture) return;
    if (moving) {
      this._hoverPending = true;
    } else if (this._hoverPending) {
      this._hoverPending = false;
      const { clientX, clientY } = this._mouse;
      this.picker.updatePointer(clientX, clientY);
      this._updateHover(clientX, clientY);
    }
  }

  setCanvasCursor(mode) {
    const el = this.domElement;
    if (!el) return;
    el.dataset.cursor = mode || 'default';
    if (el.style.cursor) el.style.cursor = '';
  }

  setActiveMechanism(m) {
    if (m && !m.automatic && !m.locked) this.activeMechanism = m;
  }

  _setHoveredHandle(mech) {
    if (this._hoveredHandleMech === mech) return;
    if (this._hoveredHandleMech) {
      this._hoveredHandleMech.setHandleState?.('idle');
    }
    this._hoveredHandleMech = mech || null;
    if (this._hoveredHandleMech) {
      this._hoveredHandleMech.setHandleState?.('hover');
    }
  }

  canOperateMechanism(mech) {
    if (!mech || mech.automatic || mech.locked || mech.inTransit || mech._shaking) return false;
    const { ida } = this.getContext();
    return !(mech.isBlockedByRider && mech.isBlockedByRider(ida && ida.currentTileId, ida && ida.isMoving, ida && ida.nextTileId));
  }

  _releaseCapture(e) {
    if (e && e.pointerId !== undefined && this.domElement && this.domElement.releasePointerCapture) {
      try { this.domElement.releasePointerCapture(e.pointerId); } catch (_) {}
    }
  }

  resetPointerState() {
    this._releaseCapture(this.gesture);
    if (this.gesture && this.gesture.mechanism) {
      this.gesture.mechanism.setHandleState?.('idle');
    }
    this._clearHover();
    this.state = PointerState.IDLE;
    this.gesture = null;
    this.hoveredPicker = null;
    this.activeMechanism = null;
  }

  cancel() {
    if (!this.gesture) {
      this.state = PointerState.IDLE;
      return;
    }
    this.onPointerCancel({ pointerId: this.gesture.pointerId });
  }

  onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const ctx = this.getContext();
    if (ctx.inputLocked) return;
    if (this.gesture && this.gesture.pointerId !== e.pointerId) return;

    this._clearHover();
    this.sound?.init();
    this.picker.updatePointer(e.clientX, e.clientY);
    const isTouch = e.pointerType === 'touch';
    const hit = this.picker.pick({
      builder: ctx.builder,
      activeAct: ctx.activeAct,
      idaTileId: ctx.ida ? ctx.ida.currentTileId : null,
      clientX: e.clientX,
      clientY: e.clientY,
      isTouch
    });

    const gesture = {
      pointerId: e.pointerId,
      pointerType: e.pointerType || 'mouse',
      isTouch,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
      picker: hit ? hit.picker : null,
      mechanism: null,
      blockedMechanism: null,
      centerScreen: null,
      accumAngle: 0,
      pendingTap: null,
      orbitScene: false
    };

    const kind = hit ? hit.picker.kind : null;
    if (hit && (kind === 'handle' || kind === 'both')) {
      const mech = hit.picker.mechanism;
      if (mech && !mech.locked) {
        if (!this.canOperateMechanism(mech)) {
          gesture.blockedMechanism = mech;
          this.state = PointerState.BLOCKED_PRESS;
        } else {
          this.setActiveMechanism(mech);
          gesture.mechanism = mech;
          const wp = new THREE.Vector3();
          if (kind === 'handle' && mech.handle) {
            (hit.picker.object || mech.handle).getWorldPosition(wp);
          } else {
            mech.group.getWorldPosition(wp);
          }
          gesture.centerScreen = this.picker.worldToScreen(wp);
          e.preventDefault();
          this.state = PointerState.PRESSED;
        }
      } else {
        this.state = PointerState.PRESSED;
      }
      gesture.pendingTap = kind === 'both' ? hit.picker.ref : hit.tap || null;
    } else if (hit && (kind === 'tile' || kind === 'portal')) {
      gesture.pendingTap = hit.picker.ref;
      gesture.orbitScene = ctx.rotatable && !ctx.ida?._isCrossingIllusion && !ctx.isOrbiting;
      this.state = PointerState.PRESSED;
    } else {
      if ((!hit || kind === 'orbit') && ctx.rotatable && !ctx.ida?._isCrossingIllusion && !ctx.isOrbiting) {
        gesture.orbitScene = true;
        if (kind === 'orbit') {
          // Measure the gesture around the actual water ring.
          const axis = hit.picker.object.parent.getWorldPosition(new THREE.Vector3());
          axis.y = hit.point.y;
          gesture.centerScreen = this.picker.worldToScreen(axis);
          gesture.orbitAspect = 1 / ctx.camDir.y;
          this.callbacks.onClearHighlight?.();
        }
      }
      this.state = PointerState.PRESSED;
    }

    this.gesture = gesture;
    if (this.domElement && this.domElement.setPointerCapture) {
      try { this.domElement.setPointerCapture(e.pointerId); } catch (_) {}
    }
  }

  onPointerMove(e) {
    if (this.gesture && e.pointerId !== undefined && e.pointerId !== this.gesture.pointerId) return;
    this.picker.updatePointer(e.clientX, e.clientY);

    const isHandleHit = this.gesture && this.gesture.picker && this.gesture.picker.kind === 'handle';
    const dragThreshold = isHandleHit
      ? (this.gesture.isTouch ? 4 : 2)
      : ((this.gesture && this.gesture.isTouch) ? 10 : 5);

    if (this.state === PointerState.BLOCKED_PRESS && this.gesture) {
      if (this.gesture.blockedMechanism) {
        const dx = e.clientX - this.gesture.startX;
        const dy = e.clientY - this.gesture.startY;
        if (Math.hypot(dx, dy) > dragThreshold) {
          this.gesture.moved = true;
          this.gesture.blockedMechanism.shakeDenied();
          this.gesture.blockedMechanism = null;
        }
      }
      return;
    }

    if (this.gesture && this.gesture.mechanism) {
      const dx = e.clientX - this.gesture.startX;
      const dy = e.clientY - this.gesture.startY;
      const mech = this.gesture.mechanism;

      if (this.state !== PointerState.DRAG_MECH && Math.hypot(dx, dy) > dragThreshold) {
        this.gesture.moved = true;
        this.gesture.grabDist = this.gesture.centerScreen
          ? Math.hypot(this.gesture.startX - this.gesture.centerScreen.x, this.gesture.startY - this.gesture.centerScreen.y)
          : 0;
        this.state = PointerState.DRAG_MECH;
        mech.beginDrag?.();
        mech.setHandleState?.('drag');
      }
      if (this.state === PointerState.DRAG_MECH) {
        const ctx = this.getContext();
        applyMechanismDrag(mech, this.gesture, e, this.picker, ctx.camDir || null);
        this.previewStop(null);
        this.setCanvasCursor('grabbing');
      }
      return;
    }

    if (this.gesture && this.gesture.orbitScene) {
      const dx = e.clientX - this.gesture.startX;
      const dy = e.clientY - this.gesture.startY;
      if (this.state !== PointerState.ORBIT_SCENE && Math.hypot(dx, dy) > dragThreshold) {
        this.gesture.moved = true;
        this.state = PointerState.ORBIT_SCENE;
        this.callbacks.onBeginOrbit?.();
      }
      if (this.state === PointerState.ORBIT_SCENE) {
        const g = this.gesture;
        let delta = (e.clientX - g.lastX) * .009;
        if (g.centerScreen) {
          const {x, y} = g.centerScreen;
          // Undo the isometric foreshortening. Ignore jumps through the centre.
          const x0 = g.lastX - x, y0 = (g.lastY - y) * g.orbitAspect;
          const x1 = e.clientX - x, y1 = (e.clientY - y) * g.orbitAspect;
          // Estimate tangential screen travel at pickup, even on large rings.
          g.orbitScale ??= Math.hypot(y0, x0 / g.orbitAspect);
          delta = Math.atan2(y0 * x1 - x0 * y1, x0 * x1 + y0 * y1);
          if (Math.min(Math.hypot(x0,y0), Math.hypot(x1,y1)) < 18 || Math.abs(delta) > 2) delta = 0;
        }
        const limit = 3 * Math.PI / 2 + .6;
        g.accumAngle = THREE.MathUtils.clamp(g.accumAngle + delta, -limit, limit);
        g.lastX = e.clientX;
        g.lastY = e.clientY;
        const turn = this.callbacks.onDragOrbit?.(g.accumAngle, g.orbitScale ?? 1 / .009);
        if (turn) this.previewStop(turn);
        this.setCanvasCursor('grabbing');
      }
      return;
    }

    if (this.gesture && Math.hypot(e.clientX - this.gesture.startX, e.clientY - this.gesture.startY) > dragThreshold) {
      this.gesture.moved = true;
    }
    if (e.pointerType === 'touch') return;
    this._mouse = { clientX: e.clientX, clientY: e.clientY };
    this._updateHover(e.clientX, e.clientY);
  }

  _updateHover(clientX, clientY) {
    const ctx = this.getContext();
    if (ctx.inputLocked) {
      this.hoveredPicker = null;
      this._setHoveredHandle(null);
      this.callbacks.onClearHighlight?.();
      this.setCanvasCursor('default');
      return;
    }

    const hit = this.picker.pick({
      builder: ctx.builder,
      activeAct: ctx.activeAct,
      idaTileId: ctx.ida ? ctx.ida.currentTileId : null,
      clientX, clientY,
      isTouch: false
    });
    this.hoveredPicker = hit ? hit.picker : null;

    if (hit && hit.picker.mechanism) this.setActiveMechanism(hit.picker.mechanism);

    let hoveringTile = false;
    if (hit && ctx.builder && (hit.picker.kind === 'tile' || hit.picker.kind === 'both' || hit.picker.kind === 'portal')) {
      const nodeId = hit.picker.ref.userData.tileId;
      const pos = ctx.builder.graph.pos(nodeId);
      if (pos) {
        hoveringTile = true;
        const accent = (ctx.currentLevel && ctx.currentLevel.theme && ctx.currentLevel.theme.accent) || 0xffffff;
        this.callbacks.onHighlightTile?.(pos, accent, nodeId);
      } else {
        this.callbacks.onClearHighlight?.();
      }
    } else {
      this.callbacks.onClearHighlight?.();
    }

    if (hit && (hit.picker.kind === 'handle' || hit.picker.kind === 'both') && hit.picker.mechanism && !hit.picker.mechanism.locked) {
      if (!this.canOperateMechanism(hit.picker.mechanism)) {
        this._setHoveredHandle(null);
        this.setCanvasCursor(hit.picker.kind === 'handle' ? 'not-allowed' : (hoveringTile ? 'pointer' : 'not-allowed'));
      } else {
        this._setHoveredHandle(hit.picker.kind === 'handle' ? hit.picker.mechanism : null);
        this.setCanvasCursor('grab');
      }
    } else if (hoveringTile) {
      this._setHoveredHandle(null);
      this.setCanvasCursor('pointer');
    } else if ((!hit || hit.picker.kind === 'orbit') && ctx.rotatable && !ctx.ida?._isCrossingIllusion) {
      this._setHoveredHandle(null);
      this.setCanvasCursor('grab');
    } else {
      this._setHoveredHandle(null);
      this.setCanvasCursor('default');
    }
  }

  // Update on input as well as frames, so a fast drag cannot release to an
  // older stop. Ignore a brief slip over the origin while lifting a finger.
  previewStop(orbit, now = performance.now()) {
    const d = this.gesture;
    if (!d || (!orbit && !d.mechanism?.dragging)) return;
    const m = d.mechanism;
    const stop = (orbit || m.turn)?.notch ?? (m.dragStop - m.index);
    if (stop) {
      d.snap = stop;
      d.returnedAt = null;
    } else if (d.snap) {
      d.returnedAt ??= now;
      if (now - d.returnedAt >= 100) d.snap = 0;
    }
  }

  onLostCapture(e) {
    if (this.gesture?.moved && e.buttons === 0) this.onPointerUp(e);
    else this.onPointerCancel(e);
  }

  onPointerUp(e) {
    if (!this.gesture) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this.gesture.pointerId) return;

    const d = this.gesture;
    const prevState = this.state;
    this.gesture = null;
    this.state = PointerState.IDLE;

    this._releaseCapture(e);
    this.setCanvasCursor('default');
    if (!d.isTouch && Number.isFinite(e?.clientX) && Number.isFinite(e.clientY)) {
      this._mouse = { clientX: e.clientX, clientY: e.clientY };
      this._hoverPending = true;
    }

    if (prevState === PointerState.ORBIT_SCENE) {
      this.callbacks.onEndOrbit?.(d.snap || undefined);
      return;
    }

    const ctx = this.getContext();

    if (prevState === PointerState.BLOCKED_PRESS || d.blockedMechanism) {
      if (!d.moved && d.blockedMechanism) {
        const tapId = d.pendingTap && d.pendingTap.userData && d.pendingTap.userData.tileId;
        if (!tapId || tapId === (ctx.ida && ctx.ida.currentTileId)) {
          d.blockedMechanism.shakeDenied();
          return;
        }
        this.callbacks.onTapTile?.(tapId);
      }
      return;
    }

    if (d.mechanism) {
      d.mechanism.setHandleState?.('idle');
      if (prevState !== PointerState.DRAG_MECH && !d.moved) {
        // A tap walks. A drag exclusively operates the mechanism.
        if (d.pendingTap) {
          const tileId = d.pendingTap.userData && d.pendingTap.userData.tileId;
          if (tileId && (!ctx.ida || tileId !== ctx.ida.currentTileId)) {
            this.callbacks.onTapTile?.(tileId);
          }
        }
      } else if (prevState === PointerState.DRAG_MECH && d.mechanism.endDrag) {
        this.callbacks.onInteraction?.();
        d.mechanism.endDrag({ stop: d.snap || undefined });
      }
      return;
    }

    if (d.moved) return;

    if (d.pendingTap) this.callbacks.onTapTile?.(d.pendingTap.userData.tileId);
  }

  onPointerCancel(e) {
    if (!this.gesture) return;
    if (e && e.pointerId !== undefined && e.pointerId !== this.gesture.pointerId) return;

    const d = this.gesture;
    const prevState = this.state;
    this.gesture = null;
    this.state = PointerState.IDLE;

    this._releaseCapture(e);
    this.setCanvasCursor('default');
    if (d.isTouch) this.callbacks.onClearHighlight?.();

    if (prevState === PointerState.ORBIT_SCENE) {
      this.callbacks.onCancelOrbit?.();
      return;
    }
    if (prevState === PointerState.DRAG_MECH) {
      d.mechanism?.setHandleState?.('idle');
      // A browser interruption can arrive instead of pointerup. Ease back
      // from the visible pose, without recording a completed interaction.
      d.mechanism?.endDrag?.({ stop: 0 });
    }
  }

  onKeyDown(e) {
    if (e.repeat || (e.target?.tagName === 'BUTTON' && [' ', 'Enter'].includes(e.key) && !this.getContext().curtainActive)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target && e.target.tagName === 'INPUT') return;

    const ctx = this.getContext();

    if (ctx.curtainActive) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        this.callbacks.onConfirm?.();
      }
      return;
    }

    if (ctx.isOnTitleScreen) {
      if (e.key === 'Escape') this.callbacks.onEscape?.();
      else if (e.key === ' ' || e.key === 'Enter') this.callbacks.onConfirm?.();
      return;
    }

    if (ctx.modalOpen && e.key !== 'Escape') return;
    if (/^[1-9]$/.test(e.key)) { this.callbacks.onJumpLevel?.(parseInt(e.key, 10)); return; }
    if (e.key === '0') { this.callbacks.onJumpLevel?.(10); return; }

    switch (e.key) {
      case 'r': case 'R': this.callbacks.onRestart?.(); break;
      case 'm': case 'M': this.callbacks.onToggleMute?.(); break;
      case 'Escape': this.callbacks.onEscape?.(); break;
      default: break;
    }
  }

  resetRider() { this.rider.resetRider(); }
  syncRider() { this.rider.syncRider(); }
  rightIda(duration = 320) { this.rider.rightIda(duration); }
  syncMechanismHandles(animate = true) { this.rider.syncMechanismHandles(animate); }
}
