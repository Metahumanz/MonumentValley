// The local X axis follows the bridge. Keep the whole soffit within the
// old solid envelope, with a reveal on both sides under the paving.
export const DECK_HEIGHT = 0.23;

export function bridgeSupport(span, cantilever = false, depth = 0.72) {
  const s = new THREE.Shape();
  const left = -span / 2, right = span / 2;
  const base = DECK_HEIGHT - 1;
  s.moveTo(left, 0);
  s.lineTo(right, 0);
  if (cantilever) {
    // The deep end bears on the tower. A curved bracket carries the free end.
    s.lineTo(right, -0.08);
    s.lineTo(right - 0.13, -0.08);
    s.bezierCurveTo(right - 0.46, -0.09, left + 0.21, -0.37, left + 0.17, base);
  } else {
    const pier = Math.min(0.23, span * 0.145);
    const r = right - pier;
    s.lineTo(right, base);
    s.lineTo(r, base);
    s.lineTo(r, -0.61);
    s.absellipse(0, -0.61, r, 0.51, 0, Math.PI, false, 0);
    s.lineTo(-r, base);
  }
  s.lineTo(left, base);
  s.closePath();
  const geometry = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}
