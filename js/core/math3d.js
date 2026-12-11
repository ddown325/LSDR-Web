/* LSDR-Web — the small amount of 3D math the renderer needs.
 * Conventions:
 *   - Y is up, ground is the XZ plane.
 *   - yaw = 0 looks toward -Z; positive yaw turns toward +X.
 *   - pitch is positive looking up, clamped to about +-80 degrees.
 */

export function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(a, b, t) {
  t = clamp((t - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Shortest signed angular difference from a to b, both in radians. */
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** The one directional light the whole game uses (normalized). */
export const LIGHT_DIR = (() => {
  const v = [0.35, 0.8, 0.45];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

export function dot(ax, ay, az, bx, by, bz) {
  return ax * bx + ay * by + az * bz;
}

/** camera basis: forward, right, up unit vectors */
export function cameraBasis(yaw, pitch) {
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const fwd = [sy * cp, sp, -cy * cp];
  const right = [cy, 0, sy];
  // up = right x forward
  const up = [
    right[1] * fwd[2] - right[2] * fwd[1],
    right[2] * fwd[0] - right[0] * fwd[2],
    right[0] * fwd[1] - right[1] * fwd[0],
  ];
  return { fwd, right, up };
}

/** Colors as [r, g, b] 0..255 tuples. */
export function mixColor(c0, c1, t) {
  return [
    c0[0] + (c1[0] - c0[0]) * t,
    c0[1] + (c1[1] - c0[1]) * t,
    c0[2] + (c1[2] - c0[2]) * t,
  ];
}

export function rgb(c) {
  return `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
}
