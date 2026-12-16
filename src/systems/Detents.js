// Keep the last notch until the pointer crosses the midpoint with a small
// margin. Velocity may help leave the starting notch, never skip a stop.
export function nearestStop(stops, value, previous, origin, velocity = 0) {
  let best = previous;
  for (let i = 0; i < stops.length; i++) {
    const gap = Math.abs(stops[i] - stops[best]);
    if (Math.abs(value - stops[i]) + gap * .12 < Math.abs(value - stops[best])) best = i;
  }
  if (best !== origin) return best;
  const delta = value - stops[origin];
  for (const i of [origin - 1, origin + 1]) {
    const span = stops[i] - stops[origin];
    if (delta * span <= 0 || !span) continue;
    const assist = Math.min(.08, Math.max(0, .035 * velocity / span));
    if (delta / span + assist >= .36) return i;
  }
  return best;
}

export function turnDrag(radians, step, count, previous = 0) {
  // Never wrap back to the start within one held gesture.
  const limit = count - 1;
  const raw = Math.max(-limit, Math.min(limit, radians / step));
  const notch = Math.abs(raw - previous) > .56 ? Math.round(raw) : previous;
  const offset = raw - notch;
  const pull = Math.max(0, 1 - Math.abs(offset) / .24);
  return { angle: (raw - offset * pull * .8) * step, notch, raw };
}

export function releaseTurn(drag, step, velocity) {
  if (drag.notch) return drag.notch;
  const assist = Math.min(.08, Math.max(0, Math.sign(drag.raw) * velocity * .035 / step));
  return Math.abs(drag.raw) + assist >= .36 ? Math.sign(drag.raw) : 0;
}
