// Screen-to-world drag projection helpers for rotating, piecewise, and linear mechanisms.

export function applyMechanismDrag(mech, g, e, picker, camDir = null) {
  const stepDx = e.clientX - g.lastX;
  const stepDy = e.clientY - g.lastY;
  g.lastX = e.clientX;
  g.lastY = e.clientY;

  if (mech.dragMode === 'rotate') {
    // The grab centre stays fixed even if the handle swivels toward the camera.
    const sc = g.centerScreen;
    const axisSign = camDir?.[mech.axis] < 0 ? 1 : -1;
    const rx = e.clientX - sc.x;
    const ry = e.clientY - sc.y;
    const rSq = rx * rx + ry * ry;
    const r = Math.sqrt(rSq);
    const R0 = 26;
    const R0Sq = R0 * R0;

    // Singularity-free torque + tangential-aware thumbwheel swipe assist near dial hub
    const cross = rx * stepDy - ry * stepDx;
    const dTorque = cross / Math.max(rSq, R0Sq * 0.85);
    const stepLen = Math.hypot(stepDx, stepDy);
    const tangential = (r > 4 && stepLen > 0.01) ? Math.min(1, Math.abs(cross) / (r * stepLen)) : 0;
    const centerW = (1 - tangential * 0.85) * Math.max(0, 1 - rSq / R0Sq);
    // A swipe from the hub travels the same distance for any dial.
    const dLin = -(stepDx - stepDy * .35) * (mech.snapAngle / 88);
    const hub = g.grabDist < R0;
    const dAngle = (hub ? dLin : dTorque + centerW * dLin) * axisSign;
    const limit = (mech.steps - 1) * mech.snapAngle + .6;
    g.accumAngle = THREE.MathUtils.clamp(g.accumAngle + dAngle, -limit, limit);
    mech.dragBy(g.accumAngle, hub ? 88 / mech.snapAngle : g.grabDist);
    return;
  }

  if (mech.piecewise && mech.dragByScreen) {
    mech.dragByScreen(stepDx, stepDy, v => picker.worldToScreen(v));
    return;
  }

  const dx = e.clientX - g.startX;
  const dy = e.clientY - g.startY;
  const axis = mech.worldAxis || new THREE.Vector3(0, 1, 0);
  const wp = new THREE.Vector3();
  mech.group.getWorldPosition(wp);
  const p0 = picker.worldToScreen(wp);
  const p1 = picker.worldToScreen(wp.clone().add(axis));
  const sx = p1.x - p0.x;
  const sy = p1.y - p0.y;
  const screenLenSq = sx * sx + sy * sy;
  if (screenLenSq > 1) {
    mech.dragBy((dx * sx + dy * sy) / screenLenSq, Math.sqrt(screenLenSq));
  } else {
    mech.dragBy(-dy * .015, 1 / .015);
  }
}
