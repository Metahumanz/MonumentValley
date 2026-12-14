// Screen-to-world drag projection helpers for rotating, piecewise, and linear mechanisms.

export function applyMechanismDrag(mech, g, e, picker, camDir = null) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const dt = Math.max(((now - (g.lastTime || now)) / 1000), 0.004);
  const stepDx = e.clientX - g.lastX;
  const stepDy = e.clientY - g.lastY;
  g.lastX = e.clientX;
  g.lastY = e.clientY;
  g.lastTime = now;

  if (mech.dragMode === 'rotate') {
    const wp = new THREE.Vector3();
    if (g.picker && g.picker.kind === 'handle' && mech.handle) {
      mech.handle.getWorldPosition(wp);
    } else {
      mech.group.getWorldPosition(wp);
    }
    const sc = picker.worldToScreen(wp);
    g.centerScreen = sc;

    const worldAxis = mech.axis === 'x'
      ? new THREE.Vector3(1, 0, 0)
      : (mech.axis === 'z' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0));
    const axisSign = camDir && camDir.dot(worldAxis) < 0 ? 1 : -1;

    const rx = e.clientX - sc.x;
    const ry = e.clientY - sc.y;
    const rSq = rx * rx + ry * ry;
    const r = Math.sqrt(rSq);
    const R0 = g.isTouch ? 24 : 28;
    const R0Sq = R0 * R0;

    // Singularity-free torque + tangential-aware thumbwheel swipe assist near dial hub
    const cross = rx * stepDy - ry * stepDx;
    const dTorque = cross / Math.max(rSq, R0Sq * 0.85);
    const stepLen = Math.hypot(stepDx, stepDy);
    const tangential = (r > 4 && stepLen > 0.01) ? Math.min(1, Math.abs(cross) / (r * stepLen)) : 0;
    const hubSwipe = (g.grabDist !== undefined ? g.grabDist : r) < 18 ? 0.68 * (1 - tangential) : 0;
    const centerW = Math.max(hubSwipe, (1 - tangential * 0.85) * Math.max(0, 1 - rSq / R0Sq));
    const dLin = -(stepDx - stepDy * 0.35) / 68;
    const dAngle = (dTorque + centerW * dLin) * axisSign;

    g.accumAngle += dAngle;
    const instVel = dAngle / dt;
    g.angVel = (g.angVel || 0) * 0.65 + instVel * 0.35;
    mech.dragBy(g.accumAngle);
    return;
  }

  if (mech.piecewise && mech.dragByScreen) {
    const movedArc = mech.dragByScreen(stepDx, stepDy, v => picker.worldToScreen(v)) || 0;
    const instVel = movedArc / dt;
    g.linVel = (g.linVel || 0) * 0.65 + instVel * 0.35;
    return;
  }

  const dx = e.clientX - (g.dragStartX !== undefined ? g.dragStartX : g.startX);
  const dy = e.clientY - (g.dragStartY !== undefined ? g.dragStartY : g.startY);
  const axis = mech.worldAxis || new THREE.Vector3(0, 1, 0);
  const wp = new THREE.Vector3();
  mech.group.getWorldPosition(wp);
  const p0 = picker.worldToScreen(wp);
  const p1 = picker.worldToScreen(wp.clone().add(axis));
  const sx = p1.x - p0.x;
  const sy = p1.y - p0.y;
  const screenLenSq = sx * sx + sy * sy;
  if (screenLenSq > 1) {
    const stepWorld = (stepDx * sx + stepDy * sy) / screenLenSq;
    g.linVel = (g.linVel || 0) * 0.65 + (stepWorld / dt) * 0.35;
    mech.dragBy((dx * sx + dy * sy) / screenLenSq);
  } else {
    g.linVel = (g.linVel || 0) * 0.65 + ((-stepDy * 0.015) / dt) * 0.35;
    mech.dragBy(-dy * 0.015);
  }
}
