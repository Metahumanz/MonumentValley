// Work in signed stops from the grab point. Enter the first stop early,
// then require deliberate travel to change it or return to the origin.
function selectStop(raw, previous, pixelsPerStop) {
  const distance = Math.abs(raw);
  const direction = Math.sign(raw);
  const enter = pixelsPerStop > 0 ? Math.min(.24, 24 / pixelsPerStop) : .24;
  const held = Math.sign(previous) === direction ? Math.abs(previous) : 0;
  if (distance < (held ? enter * .4 : enter)) return 0;
  // Hold on both sides of the midpoint, even if events arrive in large jumps.
  if (held && Math.abs(distance - held) < .68) return previous;
  const next = held > distance ? Math.ceil(distance - .32) : Math.floor(distance + .32);
  return direction * Math.max(1, next);
}

// Project onto the current segment, including descending and uneven rails.
export function nearestStop(stops, value, previous, origin, pixelsPerUnit = 0) {
  if (stops.length < 2) return origin;
  const sign = Math.sign(stops[stops.length - 1] - stops[0]);
  let i = 0;
  while (i + 2 < stops.length && (value - stops[i + 1]) * sign > 0) i++;
  const span = stops[i + 1] - stops[i];
  if (!span) return previous;
  const t = Math.max(0, Math.min(1, (value - stops[i]) / span));
  const raw = i + t - origin;
  return origin + selectStop(raw, previous - origin, Math.abs(span) * pixelsPerUnit);
}

// Keep raw pointer travel separate from display position. Ease into a flat
// zone around the selected stop without discarding the first movement.
function pull(value, target, span) {
  if (!span) return target;
  const offset = value - target;
  const t = Math.min(1, Math.max(0, (Math.abs(offset / span) - .16) / .34));
  return target + offset * t * t * (3 - 2 * t);
}

export function railPosition(stops, value, selected, origin) {
  if (selected === origin) return value;
  const target = stops[selected];
  const direction = Math.sign((value - target) * (stops.at(-1) - stops[0]));
  const neighbor = stops[selected + direction];
  return neighbor === undefined ? target : pull(value, target, neighbor - target);
}

export function turnDrag(radians, step, count, previous = 0, pixelsPerRadian = 0) {
  const limit = count - 1;
  const raw = Math.max(-limit, Math.min(limit, radians / step));
  const notch = selectStop(raw, previous, step * pixelsPerRadian);
  return { angle: (notch ? pull(raw, notch, 1) : raw) * step, notch };
}
