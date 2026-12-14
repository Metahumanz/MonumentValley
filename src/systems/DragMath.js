// Screen-to-world drag projection helpers for rotating, piecewise, and linear mechanisms.

export function applyMechanismDrag(mech, g, e, dx, dy, picker) {
  if (mech.dragMode === 'rotate') {
    const sc = g.centerScreen;
    const dist = sc ? Math.hypot(e.clientX - sc.x, e.clientY - sc.y) : 0;
    const minRadius = g.isTouch ? 14 : 26;
    if (sc && dist > minRadius) {
      const curAngle = Math.atan2(e.clientY - sc.y, e.clientX - sc.x);
      if (g.prevPointerAngle === null) {
        g.prevPointerAngle = curAngle;
      } else {
        let dAngle = curAngle - g.prevPointerAngle;
        while (dAngle > Math.PI) dAngle -= Math.PI * 2;
        while (dAngle < -Math.PI) dAngle += Math.PI * 2;
        g.prevPointerAngle = curAngle;
        g.accumAngle += dAngle * -1;
        mech.dragBy(g.accumAngle);
      }
    } else {
      mech.dragBy((dx - dy * 0.5) * (Math.PI / 135));
    }
    return;
  }

  if (mech.piecewise && mech.dragByScreen) {
    const stepDx = e.clientX - g.lastX;
    const stepDy = e.clientY - g.lastY;
    g.lastX = e.clientX;
    g.lastY = e.clientY;
    mech.dragByScreen(stepDx, stepDy, v => picker.worldToScreen(v));
    return;
  }

  const axis = mech.worldAxis || new THREE.Vector3(0, 1, 0);
  const wp = new THREE.Vector3();
  mech.group.getWorldPosition(wp);
  const p0 = picker.worldToScreen(wp);
  const p1 = picker.worldToScreen(wp.clone().add(axis));
  const sx = p1.x - p0.x;
  const sy = p1.y - p0.y;
  const screenLenSq = sx * sx + sy * sy;
  if (screenLenSq > 1) {
    mech.dragBy((dx * sx + dy * sy) / screenLenSq);
  } else {
    mech.dragBy(-dy * 0.015);
  }
}
