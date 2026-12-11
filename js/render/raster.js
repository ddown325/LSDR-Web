/* LSDR-Web — affine-textured triangle rasterizer.
 *
 * A classic PS1-style software rasterizer: screen-space linear (affine)
 * interpolation of texture coordinates, flat per-triangle lighting and
 * per-triangle distance fog blended toward the sky color. The affine
 * warp on big polygons is intentional — that is the look we want.
 *
 * All writes go to buf, a Uint32Array view (0xAABBGGRR) of the frame.
 * `transparent` skips packed value 0 (sprite key).
 */

export function rasterTri(buf, w, h, p0, p1, p2, tex, k, fogA, fogR, fogG, fogB, uOff, transparent) {
  // sort by y (indices swapped only)
  let a = p0;
  let b = p1;
  let c = p2;
  if (a.sy > b.sy) { const t = a; a = b; b = t; }
  if (b.sy > c.sy) { const t = b; b = c; c = t; }
  if (a.sy > b.sy) { const t = a; a = b; b = t; }

  const y0 = a.sy;
  const y1 = b.sy;
  const y2 = c.sy;
  if (y2 - y0 < 1e-5) return;

  const yStart = Math.max(0, Math.ceil(y0 - 0.5));
  const yEnd = Math.min(h - 1, Math.ceil(y2 - 0.5) - 1);
  if (yStart > yEnd) return;

  // effective light: k already includes (255 - fogA); fog term added per channel
  const kk = (k * (255 - fogA)) >> 8;

  const inv02 = 1 / (y2 - y0);

  for (let y = yStart; y <= yEnd; y++) {
    const yc = y + 0.5;

    // long edge a -> c
    const t02 = (yc - y0) * inv02;
    let xl = a.sx + (c.sx - a.sx) * t02;
    let ul = a.u + (c.u - a.u) * t02;
    let vl = a.v + (c.v - a.v) * t02;

    // short edge: a->b or b->c
    let xr;
    let ur;
    let vr;
    if (yc < y1) {
      const d = y1 - y0;
      if (d < 1e-5) continue;
      const t = (yc - y0) / d;
      xr = a.sx + (b.sx - a.sx) * t;
      ur = a.u + (b.u - a.u) * t;
      vr = a.v + (b.v - a.v) * t;
    } else {
      const d = y2 - y1;
      if (d < 1e-5) continue;
      const t = (yc - y1) / d;
      xr = b.sx + (c.sx - b.sx) * t;
      ur = b.u + (c.u - b.u) * t;
      vr = b.v + (c.v - b.v) * t;
    }

    if (xl > xr) {
      let tmp;
      tmp = xl; xl = xr; xr = tmp;
      tmp = ul; ul = ur; ur = tmp;
      tmp = vl; vl = vr; vr = tmp;
    }
    const span = xr - xl;
    if (span < 1e-5) continue;

    const xStart = Math.max(0, Math.ceil(xl - 0.5));
    const xEnd = Math.min(w - 1, Math.ceil(xr - 0.5) - 1);
    if (xStart > xEnd) continue;

    const invSpan = 1 / span;
    const du = (ur - ul) * invSpan;
    const dv = (vr - vl) * invSpan;
    const rowOff = y * w;

    let u = ul + (xStart + 0.5 - xl) * du;
    let v = vl + (xStart + 0.5 - xl) * dv;

    for (let x = xStart; x <= xEnd; x++) {
      const t32 = tex[(((u + uOff) | 0) & 63) + (((v | 0) & 63) << 6)];
      if (!(transparent && t32 === 0)) {
        const r = (((t32 & 255) * kk) >> 8) + ((fogR * fogA) >> 8);
        const g = ((((t32 >>> 8) & 255) * kk) >> 8) + ((fogG * fogA) >> 8);
        const bl = ((((t32 >>> 16) & 255) * kk) >> 8) + ((fogB * fogA) >> 8);
        buf[rowOff + x] = 0xff000000 | (bl << 16) | (g << 8) | r;
      }
      u += du;
      v += dv;
    }
  }
}
