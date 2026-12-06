/**
 * Linear interpolation over an ascending [x, y] table, clamped at both ends.
 * Same semantics as the site calculators: below the first row returns the
 * first value, above the last row returns the last value.
 *
 * @param {number} x
 * @param {Array<[number, number]>} points ascending by x
 * @returns {number|null}
 */
export function interpolate(x, points) {
  if (!Array.isArray(points) || points.length === 0) return null;
  if (x <= points[0][0]) return points[0][1];
  const last = points[points.length - 1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + t * (b[1] - a[1]);
    }
  }
  return last[1];
}

/** Round for display without changing the underlying number. */
export function round(value, decimals = 2) {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}
