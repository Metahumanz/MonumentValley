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
    this.activeMechanism = null;
    this.rider = new RiderSync({ getContext });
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
      this.win.addEventListener('blur', () => this.cancel());
      this.win.addEventListener('resize', handleResize);
      this.win.addEventListener('orientationchange', () => setTimeout(handleResize, 120));
      this.win.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
      this.win.addEventListener('keydown', (e) => this.onKeyDown(e));
    }

    if (el) {
      el.addEventListener('pointerdown', (e) => this.onPointerDown(e));
      el.addEventListener('pointermove', (e) => this.onPointerMove(e));
      el.addEventListener('pointerup', (e) => this.onPointerUp(e));
      el.addEventListener('lostpointercapture', (e) => this.onPointerCancel(e));
      el.addEventListener('pointercancel', (e) => this.onPointerCancel(e));
      el.addEventListener('pointerleave', () => {
        this.hoveredPicker = null;
        this.callbacks.onClearHighlight?.();
        this.setCanvasCursor('default');
      });
      el.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
      el.addEventListener('gesturestart', (e) => { e.preventDefault(); });
    }
  }

  setCanvasCursor(mode) {
    const el = this.domElement;
    if (!el) return;
    el.dataset.cursor = mode || 'default';
    if (el.style.cursor) el.style.cursor = '';
  }

  setActiveMechanism(m) {
    if (m && !m.locked) this.activeMechanism = m;
  }

  canOperateMechanism(mech) {
    if (!mech || mech.locked || mech.inTransit || mech._shaking) return false;
    const { ida } = this.getContext();
    return !ida?.isMoving && !(mech.isBlockedByRider && mech.isBlockedByRider(ida && ida.currentTileId, ida && ida.isMoving));
  }

  _releaseCapture(e) {
    if (e && e.pointerId !== undefined && this.domElement && this.domElement.releasePointerCapture) {
      try { this.domElement.releasePointerCapture(e.pointerId); } catch (_) {}
    }
  }

  resetPointerState() {
    this._releaseCapture(this.gesture);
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
      prevPointerAngle: null,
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
          mech.group.getWorldPosition(wp);
          const sc = this.picker.worldToScreen(wp);
          gesture.centerScreen = sc;
          if (Math.hypot(e.clientX - sc.x, e.clientY - sc.y) > (isTouch ? 14 : 18)) {
            gesture.prevPointerAngle = Math.atan2(e.clientY - sc.y, e.clientX - sc.x);
          }
          e.preventDefault();
          this.state = PointerState.PRESSED;
        }
      } else {
        this.state = PointerState.PRESSED;
      }
      gesture.pendingTap = kind === 'both' ? hit.picker.ref : null;
    } else if (hit && (kind === 'tile' || kind === 'portal')) {
      gesture.pendingTap = hit.picker.ref;
      this.state = PointerState.PRESSED;
    } else {
      if (!hit && ctx.rotatable && !ctx.ida?.isMoving && !ctx.isOrbiting) {
        gesture.orbitScene = true;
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

    const dragThreshold = (this.gesture && this.gesture.isTouch) ? 13 : 5;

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
        this.state = PointerState.DRAG_MECH;
        mech.beginDrag?.();
      }
      if (this.state === PointerState.DRAG_MECH) {
        applyMechanismDrag(mech, this.gesture, e, dx, dy, this.picker);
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
        this.callbacks.onDragOrbit?.(-dx * 0.0075);
        this.setCanvasCursor('grabbing');
      }
      return;
    }

    if (this.gesture && Math.hypot(e.clientX - this.gesture.startX, e.clientY - this.gesture.startY) > dragThreshold) {
      this.gesture.moved = true;
    }
    if (e.pointerType === 'touch') return;

    const ctx = this.getContext();
    if (ctx.inputLocked) {
      this.callbacks.onClearHighlight?.();
      this.setCanvasCursor('default');
      return;
    }

    const hit = this.picker.pick({
      builder: ctx.builder,
      activeAct: ctx.activeAct,
      idaTileId: ctx.ida ? ctx.ida.currentTileId : null,
      clientX: e.clientX,
      clientY: e.clientY,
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
        this.callbacks.onHighlightTile?.(pos, accent);
      } else {
        this.callbacks.onClearHighlight?.();
      }
    } else {
      this.callbacks.onClearHighlight?.();
    }

    if (hit && (hit.picker.kind === 'handle' || hit.picker.kind === 'both') && hit.picker.mechanism && !hit.picker.mechanism.locked) {
      if (!this.canOperateMechanism(hit.picker.mechanism)) {
        this.setCanvasCursor(hit.picker.kind === 'handle' ? 'not-allowed' : (hoveringTile ? 'pointer' : 'not-allowed'));
      } else {
        this.setCanvasCursor('grab');
      }
    } else if (hoveringTile) {
      this.setCanvasCursor('pointer');
    } else if (!hit && ctx.rotatable && !ctx.ida?.isMoving) {
      this.setCanvasCursor('grab');
    } else {
      this.setCanvasCursor('default');
    }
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
    if (d.isTouch) this.callbacks.onClearHighlight?.();

    if (prevState === PointerState.ORBIT_SCENE) {
      this.callbacks.onEndOrbit?.();
      return;
    }

    const ctx = this.getContext();

    if (prevState === PointerState.BLOCKED_PRESS || d.blockedMechanism) {
      const isHandle = d.picker && d.picker.kind === 'handle';
      if (!d.moved && d.blockedMechanism) {
        const tapId = d.pendingTap && d.pendingTap.userData && d.pendingTap.userData.tileId;
        if (isHandle || !tapId || tapId === (ctx.ida && ctx.ida.currentTileId)) {
          d.blockedMechanism.shakeDenied();
          return;
        }
        this.callbacks.onTapTile?.(tapId);
      }
      return;
    }

    if (d.mechanism) {
      const isHandle = d.picker && d.picker.kind === 'handle';
      if (prevState !== PointerState.DRAG_MECH && !d.moved) {
        if (isHandle) {
          if (d.mechanism.step) {
            this.callbacks.onInteraction?.();
            d.mechanism.step(1);
          }
        } else if (d.pendingTap) {
          const tileId = d.pendingTap.userData && d.pendingTap.userData.tileId;
          if (tileId) {
            if (ctx.ida && tileId === ctx.ida.currentTileId && d.mechanism.step) {
              this.callbacks.onInteraction?.();
              d.mechanism.step(1);
            } else {
              const path = ctx.builder && ctx.ida ? ctx.builder.graph.findPath(ctx.ida.currentTileId, tileId) : null;
              if (path && path.length >= 2) {
                this.callbacks.onTapTile?.(tileId);
              } else if (!d.mechanism.handle && d.mechanism.step) {
                this.callbacks.onInteraction?.();
                d.mechanism.step(1);
              } else {
                this.callbacks.onTapTile?.(tileId);
              }
            }
          }
        }
      } else if (d.mechanism.endDrag) {
        this.callbacks.onInteraction?.();
        d.mechanism.endDrag();
      }
      return;
    }

    if (d.moved) return;

    if (d.picker && d.picker.kind === 'handle' && d.picker.ref && d.picker.ref.step) {
      this.callbacks.onInteraction?.();
      d.picker.ref.step(1);
      return;
    }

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
      d.mechanism?.cancelDrag?.();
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
