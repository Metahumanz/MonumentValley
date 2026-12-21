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
    // A leaf only has two stops. Project the drag onto the chord between
    // the raised and lowered ends instead of requiring a circular gesture.
    if (mech.leaf && g.picker?.kind === 'both') {
      const hinge = mech.leaf.getWorldPosition(new THREE.Vector3());
      const tip = angle => {
        const offset = new THREE.Vector3(0,1,0);
        offset.applyAxisAngle(new THREE.Vector3().setComponent('xyz'.indexOf(mech.axis),1),angle);
        return picker.worldToScreen(hinge.clone().add(offset));
      };
      const a = tip(mech.closedAngle), b = tip(mech.openAngle);
      const x=b.x-a.x, y=b.y-a.y, length=Math.hypot(x,y);
      if (length>1) {
        const travel=((e.clientX-g.startX)*x+(e.clientY-g.startY)*y)/length;
        const stroke=THREE.MathUtils.clamp(length*1.4,38,90);
        mech.dragBy(travel*(mech.openAngle-mech.closedAngle)/stroke,stroke/mech.snapAngle);
        return;
      }
    }
    if (g.picker?.faceOnly && g.grabDist > 5) {
      // Undo the orthographic projection of the wheel plane. A quarter
      // turn on the foreshortened rim should advance exactly one stop.
      if (!g.faceAxes) {
        const origin = g.picker.object.getWorldPosition(new THREE.Vector3());
        const axis = dir => {
          const p = picker.worldToScreen(origin.clone().add(dir));
          return { x:p.x-sc.x, y:p.y-sc.y };
        };
        g.faceAxes = [axis(mech.axis === 'x' ? new THREE.Vector3(0,0,-1) : new THREE.Vector3(1,0,0)),
          axis(new THREE.Vector3(0,1,0))];
      }
      const [u,v] = g.faceAxes;
      const bearing = (x,y) => Math.atan2(u.x*y-u.y*x, x*v.y-y*v.x);
      const dx = rx-stepDx, dy = ry-stepDy;
      if (Math.min(Math.hypot(dx,dy),Math.hypot(rx,ry)) > 4) {
        const a = bearing(rx,ry)-bearing(dx,dy);
        const delta = Math.atan2(Math.sin(a), Math.cos(a));
        const limit = (mech.steps-1)*mech.snapAngle+.6;
        if (Math.abs(delta)<2) g.accumAngle = THREE.MathUtils.clamp(g.accumAngle+delta,-limit,limit);
      }
      mech.dragBy(g.accumAngle,g.grabDist);
      return;
    }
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
