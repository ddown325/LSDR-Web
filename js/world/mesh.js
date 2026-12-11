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
 */

import { LIGHT_DIR } from '../core/math3d.js';

export const TEXELS_PER_M = 16;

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
  }

  _vert(x, y, z, u, v) {
    this.verts.push(x, y, z);
    this.uvs.push(u, v);
    return this.verts.length / 3 - 1;
  }

  /** Quad from four [x,y,z] points (any consistent cycle) whose outward
   *  direction is `outward` [x,y,z]. UVs auto-scaled to edge lengths. */
  quad(p0, p1, p2, p3, outward) {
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

    const uS = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]) * TEXELS_PER_M;
    const vS = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]) * TEXELS_PER_M;

    const idx = [
      this._vert(q[0][0], q[0][1], q[0][2], 0, 0),
      this._vert(q[1][0], q[1][1], q[1][2], uS, 0),
      this._vert(q[2][0], q[2][1], q[2][2], uS, vS),
      this._vert(q[3][0], q[3][1], q[3][2], 0, vS),
    ];
    this.polys.push({ i: idx, light: polyLight(nx / l, ny / l, nz / l) });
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
 *  chunk meshes so distant parts can be culled cheaply. */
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
