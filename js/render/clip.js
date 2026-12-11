/* LSDR-Web — polygon clipping against the near plane, in camera space.
 *
 * Camera space: x right, y up, z forward (visible points have z > 0).
 * Sutherland-Hodgman against the plane z >= near. Winding order is
 * preserved, so backface tests done later stay valid.
 */

export function clipPolyNear(pts, near) {
  const n = pts.length;
  let anyBehind = false;
  let anyFront = false;
  for (let i = 0; i < n; i++) {
    if (pts[i].z < near) anyBehind = true;
    else anyFront = true;
  }
  if (!anyBehind) return pts;
  if (!anyFront) return [];

  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const aIn = a.z >= near;
    const bIn = b.z >= near;
    if (aIn) out.push(a);
    if (aIn !== bIn) {
      const t = (near - a.z) / (b.z - a.z);
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: near,
        u: a.u + (b.u - a.u) * t,
        v: a.v + (b.v - a.v) * t,
      });
    }
  }
  return out;
}
