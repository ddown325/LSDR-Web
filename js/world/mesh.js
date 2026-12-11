/* LSDR-Web — static world geometry.
 *
 * A mesh is a batch of polygons sharing one texture, in world space:
 *   verts: Float32Array  [x,y,z, x,y,z, ...]
 *   uvs:   Float32Array  [u,v, ...]   (in texels; 16 texels = 1 metre)
 *   polys: [{ i: [vertIdx...], light: 0..255 }]
 *
 * Winding: polygons are ordered counter-clockwise as seen from the side
 * their normal points to (quadOutward enforces it); the renderer culls
 * the other side.
 *
 * v1.1: quads stay coarse here (one poly per face — cheap to transform);
 * the renderer subdivides them per frame in camera space, adaptively by
 * on-screen size, which kills the visible affine warp where it matters
 * without paying for distant geometry. New primitives: triangles,
 * pyramids, gable roofs, cylinders, fences and stairs.
 */

import { LIGHT_DIR } from '../core/math3d.js';

export const TEXELS_PER_M = 16;

/** subquads are about this size (metres); the affine warp shrinks
 *  quadratically with subquad size. */
const SUBDIV_TARGET = 1.5;
const SUBDIV_MAX = 12;

function polyLight(nx, ny, nz) {
  const d = Math.max(0, nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2]);
  return Math.min(255, Math.round((0.55 + 0.45 * d) * 255));
}

export class MeshBuilder {
  constructor(tex) {
    this.tex = tex;
    this.verts = [];
    this.uvs = [];
    this.polys = [];
    this._anim = false;
    this.tint = 1; // brightness multiplier applied to light values
  }

  _vert(x, y, z, u, v) {
    this.verts.push(x, y, z);
    this.uvs.push(u, v);
    return this.verts.length / 3 - 1;
  }

  /** Quad from four [x,y,z] points (any consistent cycle) whose outward
   *  direction is `outward` [x,y,z]. UVs auto-scaled to edge lengths.
   *  subdiv > 1 optionally splits it into a grid (mostly unused; the
   *  renderer does distance-adaptive subdivision at draw time). */
  quad(p0, p1, p2, p3, outward, subdiv = 1) {
    // normal of the plane through p0,p1,p2
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0];
    const vy = p2[1] - p0[1];
    const vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const flip = nx * outward[0] + ny * outward[1] + nz * outward[2] < 0;
    const q = flip ? [p0, p3, p2, p1] : [p0, p1, p2, p3];

    // recompute normal in final order
    const a = q[0];
    const b = q[1];
    const c = q[2];
    const ux2 = b[0] - a[0];
    const uy2 = b[1] - a[1];
    const uz2 = b[2] - a[2];
    const vx2 = c[0] - a[0];
    const vy2 = c[1] - a[1];
    const vz2 = c[2] - a[2];
    nx = uy2 * vz2 - uz2 * vy2;
    ny = uz2 * vx2 - ux2 * vz2;
    nz = ux2 * vy2 - uy2 * vx2;
    const l = Math.hypot(nx, ny, nz) || 1;

    const uLen = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]);
    const vLen = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]);
    const uS = uLen * TEXELS_PER_M;
    const vS = vLen * TEXELS_PER_M;

    const n = Math.max(1, subdiv | 0);
    if (n <= 1) {
      const idx = [
        this._vert(q[0][0], q[0][1], q[0][2], 0, 0),
        this._vert(q[1][0], q[1][1], q[1][2], uS, 0),
        this._vert(q[2][0], q[2][1], q[2][2], uS, vS),
        this._vert(q[3][0], q[3][1], q[3][2], 0, vS),
      ];
      this.polys.push({ i: idx, light: this._light(nx / l, ny / l, nz / l) });
      return;
    }

    // bilinear grid: point(fu, fv), fu along q0->q1, fv along q0->q3
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const fu0 = i / n;
        const fu1 = (i + 1) / n;
        const fv0 = j / n;
        const fv1 = (j + 1) / n;
        const A = this._bl(q, fu0, fv0);
        const B = this._bl(q, fu1, fv0);
        const C = this._bl(q, fu1, fv1);
        const D = this._bl(q, fu0, fv1);
        this._emitQuad(A, B, C, D, outward, uS * fu0, uS * fu1, vS * fv0, vS * fv1);
      }
    }
  }

  /** bilinear blend of the four (already CCW) corners */
  _bl(q, fu, fv) {
    const w00 = (1 - fu) * (1 - fv);
    const w10 = fu * (1 - fv);
    const w11 = fu * fv;
    const w01 = (1 - fu) * fv;
    return [
      q[0][0] * w00 + q[1][0] * w10 + q[2][0] * w11 + q[3][0] * w01,
      q[0][1] * w00 + q[1][1] * w10 + q[2][1] * w11 + q[3][1] * w01,
      q[0][2] * w00 + q[1][2] * w10 + q[2][2] * w11 + q[3][2] * w01,
    ];
  }

  _emitQuad(A, B, C, D, outward, u0, u1, v0, v1) {
    const e0x = B[0] - A[0];
    const e0y = B[1] - A[1];
    const e0z = B[2] - A[2];
    const e1x = D[0] - A[0];
    const e1y = D[1] - A[1];
    const e1z = D[2] - A[2];
    let nx = e0y * e1z - e0z * e1y;
    let ny = e0z * e1x - e0x * e1z;
    let nz = e0x * e1y - e0y * e1x;
    let pts = [A, B, C, D];
    let us = [u0, u1, u1, u0];
    let vs = [v0, v0, v1, v1];
    if (nx * outward[0] + ny * outward[1] + nz * outward[2] < 0) {
      pts = [A, D, C, B];
      us = [u0, u0, u1, u1];
      vs = [v0, v1, v1, v0];
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    const idx = [
      this._vert(pts[0][0], pts[0][1], pts[0][2], us[0], vs[0]),
      this._vert(pts[1][0], pts[1][1], pts[1][2], us[1], vs[1]),
      this._vert(pts[2][0], pts[2][1], pts[2][2], us[2], vs[2]),
      this._vert(pts[3][0], pts[3][1], pts[3][2], us[3], vs[3]),
    ];
    this.polys.push({ i: idx, light: this._light(nx / l, ny / l, nz / l) });
  }

  _light(nx, ny, nz) {
    const v = polyLight(nx, ny, nz) * this.tint;
    return Math.max(0, Math.min(255, Math.round(v)));
  }

  /** Single triangle (pyramid faces, gable ends). UVs from edge lengths. */
  tri(p0, p1, p2, outward) {
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0];
    const vy = p2[1] - p0[1];
    const vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    let pts = [p0, p1, p2];
    if (nx * outward[0] + ny * outward[1] + nz * outward[2] < 0) {
      pts = [p0, p2, p1];
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    const uS = Math.hypot(ux, uy, uz) * TEXELS_PER_M;
    const vS = Math.hypot(vx, vy, vz) * TEXELS_PER_M;
    const idx = [
      this._vert(pts[0][0], pts[0][1], pts[0][2], 0, 0),
      this._vert(pts[1][0], pts[1][1], pts[1][2], uS, 0),
      this._vert(pts[2][0], pts[2][1], pts[2][2], uS * 0.3, vS),
    ];
    this.polys.push({ i: idx, light: this._light(nx / l, ny / l, nz / l) });
  }

  /** Axis-aligned box; faces that will never be seen can be skipped
   *  with opts.sides/top/bottom flags. */
  box(x0, y0, z0, x1, y1, z1, opts = {}) {
    const skipTop = opts.skipTop === true;
    const skipBottom = opts.skipBottom !== false;
    if (!skipTop) {
      this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
    }
    if (!skipBottom) {
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    }
    if (opts.sides !== false) {
      this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
      this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]);
      this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
      this.quad([x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [0, 0, 1]);
    }
  }

  /** Square-based pyramid (haystacks, crystal shards, roof tops).
   *  Base optional; apex above the centre of the base rect. */
  pyramid(x0, z0, x1, z1, yBase, yApex, opts = {}) {
    const c = [(x0 + x1) / 2, yApex, (z0 + z1) / 2];
    const a = [x0, yBase, z0];
    const b = [x1, yBase, z0];
    const d = [x1, yBase, z1];
    const e = [x0, yBase, z1];
    this.tri(a, b, c, [0, 0.4, -1]);
    this.tri(b, d, c, [0.7, 0.4, 0]);
    this.tri(d, e, c, [0, 0.4, 1]);
    this.tri(e, a, c, [-0.7, 0.4, 0]);
    if (opts.base !== false) {
      this.quad([x0, yBase, z0], [x1, yBase, z0], [x1, yBase, z1], [x0, yBase, z1], [0, -1, 0]);
    }
  }

  /** Gable (pitched) roof over a rect footprint. `axis` is the ridge
   *  direction: 'x' means the ridge runs along x. Overhang extends
   *  eaves on all sides. Gable ends filled with triangles. */
  gableRoof(x0, z0, x1, z1, yEave, apexH, axis = 'x', overhang = 0.35) {
    const X0 = x0 - overhang;
    const X1 = x1 + overhang;
    const Z0 = z0 - overhang;
    const Z1 = z1 + overhang;
    const yApex = yEave + apexH;
    if (axis === 'x') {
      // ridge from (x mid, z mid): two slopes facing -z and +z
      const zm = (Z0 + Z1) / 2;
      this.quad([X0, yEave, Z0], [X1, yEave, Z0], [X1, yApex, zm], [X0, yApex, zm], [0, 0, -1]);
      this.quad([X0, yEave, Z1], [X0, yApex, zm], [X1, yApex, zm], [X1, yEave, Z1], [0, 0, 1]);
      // gable ends at x0 and x1
      this.tri([X0, yEave, Z0], [X0, yEave, Z1], [X0, yApex, zm], [-1, 0, 0]);
      this.tri([X1, yEave, Z1], [X1, yEave, Z0], [X1, yApex, zm], [1, 0, 0]);
    } else {
      // ridge runs along z: two slopes facing -x and +x
      const xm = (X0 + X1) / 2;
      this.quad([X0, yEave, Z0], [X0, yEave, Z1], [xm, yApex, Z1], [xm, yApex, Z0], [-1, 0.6, 0]);
      this.quad([X1, yEave, Z0], [X1, yEave, Z1], [xm, yApex, Z1], [xm, yApex, Z0], [1, 0.6, 0]);
      // gable ends at z0 and z1
      this.tri([X0, yEave, Z0], [X1, yEave, Z0], [xm, yApex, Z0], [0, 0.6, -1]);
      this.tri([X1, yEave, Z1], [X0, yEave, Z1], [xm, yApex, Z1], [0, 0.6, 1]);
    }
  }

  /** n-sided vertical column (lantern posts, lighthouse, well rings). */
  cylinder(cx, cz, r, y0, y1, sides = 8, opts = {}) {
    const step = (Math.PI * 2) / sides;
    for (let i = 0; i < sides; i++) {
      const a0 = i * step;
      const a1 = (i + 1) * step;
      const nx = Math.cos((a0 + a1) / 2);
      const nz = Math.sin((a0 + a1) / 2);
      this.quad(
        [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r],
        [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r],
        [cx + Math.cos(a1) * r, y1, cz + Math.sin(a1) * r],
        [cx + Math.cos(a0) * r, y1, cz + Math.sin(a0) * r],
        [nx, 0, nz],
      );
    }
    if (opts.cap) {
      // simple fan cap
      for (let i = 0; i < sides; i++) {
        const a0 = i * step;
        const a1 = (i + 1) * step;
        this.tri(
          [cx, y1, cz],
          [cx + Math.cos(a0) * r, y1, cz + Math.sin(a0) * r],
          [cx + Math.cos(a1) * r, y1, cz + Math.sin(a1) * r],
          [0, 1, 0],
        );
      }
    }
  }

  /** Fence from (x0,z0) to (x1,z1): posts + two rails. */
  fence(x0, z0, x1, z1, h = 1.1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const n = Math.max(1, Math.round(len / 2.2));
    const px = dx / len;
    const pz = dz / len;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.box(x0 + dx * t - 0.09, 0, z0 + dz * t - 0.09, x0 + dx * t + 0.09, h, z0 + dz * t + 0.09);
    }
    // rails: two thin quads along the line, emitted facing BOTH ways so
    // the backface culler never eats them
    for (const ry of [h * 0.45, h * 0.85]) {
      const A = [x0 - pz * 0.05, ry - 0.05, z0 + px * 0.05];
      const B = [x1 - pz * 0.05, ry - 0.05, z1 + px * 0.05];
      const C = [x1 - pz * 0.05, ry + 0.05, z1 + px * 0.05];
      const D = [x0 - pz * 0.05, ry + 0.05, z0 + px * 0.05];
      this.quad(A, B, C, D, [px, 0, pz], 1);
      this.quad(A, B, C, D, [-px, 0, -pz], 1);
    }
  }

  /** Stairs ascending in +axis direction ('x' or 'z', possibly negative
   *  via dir). Each step is a box; total rise = n * rise. */
  stairs(x, z, axis, dirSign, n, width, rise = 0.26, depth = 0.4) {
    for (let i = 0; i < n; i++) {
      const h = (i + 1) * rise;
      if (axis === 'x') {
        const x0 = x + dirSign * i * depth;
        this.box(Math.min(x0, x0 + dirSign * depth), 0, z - width / 2,
          Math.max(x0, x0 + dirSign * depth), h, z + width / 2, { skipBottom: false });
      } else {
        const z0 = z + dirSign * i * depth;
        this.box(x - width / 2, 0, Math.min(z0, z0 + dirSign * depth),
          x + width / 2, h, Math.max(z0, z0 + dirSign * depth), { skipBottom: false });
      }
    }
  }

  /** Finish and compute bounds. */
  finish() {
    const verts = new Float32Array(this.verts);
    const mesh = {
      tex: this.tex,
      verts,
      uvs: new Float32Array(this.uvs),
      polys: this.polys,
      uScroll: this._anim ? 0 : 0,
      animated: this._anim,
      _cam: new Float32Array(verts.length),
      cx: 0, cy: 0, cz: 0, rad: 1,
    };
    const n = verts.length / 3;
    let mx = 0;
    let my = 0;
    let mz = 0;
    for (let i = 0; i < n; i++) {
      mx += verts[i * 3];
      my += verts[i * 3 + 1];
      mz += verts[i * 3 + 2];
    }
    if (n > 0) {
      mesh.cx = mx / n;
      mesh.cy = my / n;
      mesh.cz = mz / n;
    }
    let rad = 1;
    for (let i = 0; i < n; i++) {
      const dx = verts[i * 3] - mesh.cx;
      const dy = verts[i * 3 + 1] - mesh.cy;
      const dz = verts[i * 3 + 2] - mesh.cz;
      rad = Math.max(rad, Math.hypot(dx, dy, dz));
    }
    mesh.rad = rad;
    return mesh;
  }
}

/** Ground built as a grid of quads (one texture), returned as several
 *  chunk meshes so distant parts can be culled cheaply. Subdivided to
 *  the standard subquad size by quad() itself. */
export function buildGround(x0, z0, x1, z1, y, tex, tile = 8, chunk = 16) {
  const meshes = [];
  const step = chunk * tile;
  for (let cx = x0; cx < x1; cx += step) {
    for (let cz = z0; cz < z1; cz += step) {
      const b = new MeshBuilder(tex);
      const ex = Math.min(cx + step, x1);
      const ez = Math.min(cz + step, z1);
      for (let tx = cx; tx < ex; tx += tile) {
        for (let tz = cz; tz < ez; tz += tile) {
          const fx = Math.min(tx + tile, ex);
          const fz = Math.min(tz + tile, ez);
          b.quad([tx, y, tz], [fx, y, tz], [fx, y, fz], [tx, y, fz], [0, 1, 0]);
        }
      }
      meshes.push(b.finish());
    }
  }
  return meshes;
}
