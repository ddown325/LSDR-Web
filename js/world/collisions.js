/* LSDR-Web — player vs. world collision.
 *
 * The dreamer is a circle on the XZ plane; the world is a list of
 * axis-aligned boxes. Two relaxation passes keep corners smooth.
 */

import { clamp } from '../core/math3d.js';

export function resolveCircle(px, pz, r, colliders) {
  for (let iter = 0; iter < 2; iter++) {
    for (const c of colliders) {
      const nx = clamp(px, c.x0, c.x1);
      const nz = clamp(pz, c.z0, c.z1);
      const dx = px - nx;
      const dz = pz - nz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        const push = (r - d) / d;
        px += dx * push;
        pz += dz * push;
      } else {
        // center inside the box: exit through the nearest face
        const l = px - c.x0;
        const rt = c.x1 - px;
        const tp = pz - c.z0;
        const bt = c.z1 - pz;
        const m = Math.min(l, rt, tp, bt);
        if (m === l) px = c.x0 - r;
        else if (m === rt) px = c.x1 + r;
        else if (m === tp) pz = c.z0 - r;
        else pz = c.z1 + r;
      }
    }
  }
  return [px, pz];
}

/** Is a point inside any collider (used for spawn validation)? */
export function pointBlocked(x, z, pad, colliders) {
  for (const c of colliders) {
    if (x > c.x0 - pad && x < c.x1 + pad && z > c.z0 - pad && z < c.z1 + pad) return true;
  }
  return false;
}
