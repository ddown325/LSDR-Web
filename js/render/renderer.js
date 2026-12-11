/* LSDR-Web — the frame pipeline.
 *
 * 1. sky gradient + stars + sun/moon (procedural, per zone & palette)
 * 2. transform visible mesh polygons to camera space
 * 3. distance-adaptive subdivision: any quad whose on-screen size would
 *    be large is split into a grid of subquads IN CAMERA SPACE — this is
 *    what real PS1 games did to hide affine texture warp, but here it
 *    adapts to the camera every frame instead of being baked in
 * 4. near-clip, project, backface-cull (shoelace), reject off-screen
 * 5. camera-facing billboards for entities and scenery (2x2 subdivided
 *    so sprite triangles never crease along the diagonal)
 * 6. painter's sort (far to near) and affine texture-mapped raster
 *
 * Everything targets a 320x240 Uint32 framebuffer pushed with
 * putImageData. All per-frame scratch comes from object pools — zero
 * steady-state allocation.
 */

import { cameraBasis, clamp, mixColor, LIGHT_DIR } from '../core/math3d.js';
import { clipPolyNear } from './clip.js';
import { rasterTri } from './raster.js';

function pack(r, g, b) {
  return 0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

/** subquad target on-screen size (~50 px at 320x240); the subdiv count
 *  for a quad is edge / (this * depth). */
const SUBDIV_SCREEN = 0.3;
const SUBDIV_MAX = 6;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.w = canvas.width;
    this.h = canvas.height;
    this.ctx = canvas.getContext('2d');
    this.img = this.ctx.createImageData(this.w, this.h);
    this.buf = new Uint32Array(this.img.data.buffer);
    this.fov = (70 * Math.PI) / 180;
    this.f = this.h / 2 / Math.tan(this.fov / 2);
    this.cx = this.w / 2;
    this.cy = this.h / 2;
    this.near = 0.12;
    this.stats = { polys: 0, tris: 0, culled: 0 };

    /* frame-scratch pools: grow once, reuse forever */
    this._entries = [];      // draw list (reused array)
    this._entryPool = [];    // draw-list entry objects
    this._entryIdx = 0;
    this._ptPool = [];       // projected points
    this._ptIdx = 0;
    this._arrPool = [];      // per-poly point arrays
    this._arrIdx = 0;
    this._off = 0;           // off-screen rejects
    this._bbCorners = [      // billboard corner scratch
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ];
  }

  _pt() {
    const i = this._ptIdx++;
    let p = this._ptPool[i];
    if (!p) {
      p = { x: 0, y: 0, z: 0, u: 0, v: 0, sx: 0, sy: 0 };
      this._ptPool[i] = p;
    }
    return p;
  }

  _arr() {
    const i = this._arrIdx++;
    let a = this._arrPool[i];
    if (!a) {
      a = [];
      this._arrPool[i] = a;
    }
    a.length = 0;
    return a;
  }

  _entry() {
    const i = this._entryIdx++;
    let e = this._entryPool[i];
    if (!e) {
      e = { pts: null, tex: null, light: 0, depth: 0, fogA: 0, uOff: 0, transparent: false };
      this._entryPool[i] = e;
    }
    return e;
  }

  /** bilinear blend of a quad's four camera-space points (corners in
   *  cycle order) appended to pts */
  _blend4(C0, C1, C2, C3, fu, fv, pts) {
    const w00 = (1 - fu) * (1 - fv);
    const w10 = fu * (1 - fv);
    const w11 = fu * fv;
    const w01 = (1 - fu) * fv;
    const p = this._pt();
    p.x = C0.x * w00 + C1.x * w10 + C2.x * w11 + C3.x * w01;
    p.y = C0.y * w00 + C1.y * w10 + C2.y * w11 + C3.y * w01;
    p.z = C0.z * w00 + C1.z * w10 + C2.z * w11 + C3.z * w01;
    p.u = C0.u * w00 + C1.u * w10 + C2.u * w11 + C3.u * w01;
    p.v = C0.v * w00 + C1.v * w10 + C2.v * w11 + C3.v * w01;
    pts.push(p);
  }

  /** subdivide one camera-space quad into an n x n grid of subquads */
  _subdivideQuad(raw, n, out) {
    const A = raw[0];
    const B = raw[1];
    const C = raw[2];
    const D = raw[3];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const fu0 = i / n;
        const fu1 = (i + 1) / n;
        const fv0 = j / n;
        const fv1 = (j + 1) / n;
        const pts = this._arr();
        this._blend4(A, B, C, D, fu0, fv0, pts);
        this._blend4(A, B, C, D, fu1, fv0, pts);
        this._blend4(A, B, C, D, fu1, fv1, pts);
        this._blend4(A, B, C, D, fu0, fv1, pts);
        out.push(pts);
      }
    }
  }

  render(zone, cam, texSet, spriteSet, billboards, palette, time) {
    const { w, h, buf, f } = this;
    const basis = cameraBasis(cam.yaw, cam.pitch);
    const R = basis.right;
    const U = basis.up;
    const F = basis.fwd;

    this._entryIdx = 0;
    this._ptIdx = 0;
    this._arrIdx = 0;
    this._off = 0;
    const entries = this._entries;
    entries.length = 0;

    const fogNear = zone.fogNear;
    const fogFar = Math.max(fogNear + 4, zone.fogFar * palette.fogFar);
    const fogC = palette.fog;
    const fogR = fogC[0];
    const fogG = fogC[1];
    const fogB = fogC[2];

    /* ---------------------------------------------------------------- sky */
    const horizonY = this.cy + f * Math.tan(clamp(cam.pitch, -1.4, 1.4));
    const below = zone.spaceFill || fogC; // void zones: space, not fog
    const skyTop = zone.skyColors ? zone.skyColors[0] : palette.skyTop;
    const skyHorizon = zone.skyColors ? zone.skyColors[1] : palette.skyHorizon;
    for (let y = 0; y < h; y++) {
      let color;
      if (y < horizonY) {
        const t = clamp((horizonY - y) / (0.8 * h), 0, 1);
        color = mixColor(skyHorizon, skyTop, t);
      } else {
        color = below;
      }
      buf.fill(pack(color[0], color[1], color[2]), y * w, y * w + w);
    }

    if (zone.sky && zone.sky.stars) {
      const bright = zone.sky.starBright !== undefined ? zone.sky.starBright : palette.stars;
      for (let i = 0; i < zone.sky.stars.length; i++) {
        const s = zone.sky.stars[i];
        const cz = s[0] * F[0] + s[1] * F[1] + s[2] * F[2];
        if (cz < 0.15) continue;
        const sx = (this.cx + ((s[0] * R[0] + s[1] * R[1] + s[2] * R[2]) / cz) * f) | 0;
        const sy = (this.cy - ((s[0] * U[0] + s[1] * U[1] + s[2] * U[2]) / cz) * f) | 0;
        if (sx < 0 || sx >= w || sy < 0 || sy >= h || sy >= horizonY) continue;
        const tw = 0.55 + 0.45 * Math.sin(time * 0.9 + i * 1.7);
        const g = Math.min(255, (220 * tw * bright) | 0);
        buf[sy * w + sx] = pack(g, g, g);
      }
    }

    if (zone.sky && zone.sky.sun) {
      const s = zone.sky.sun;
      const cz = s[0] * F[0] + s[1] * F[1] + s[2] * F[2];
      if (cz > 0.12) {
        const sx = this.cx + ((s[0] * R[0] + s[1] * R[1] + s[2] * R[2]) / cz) * f;
        const sy = this.cy - ((s[0] * U[0] + s[1] * U[1] + s[2] * U[2]) / cz) * f;
        const sc = palette.sun;
        const r = sc.r;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const d2 = dx * dx + dy * dy;
            if (d2 > r * r) continue;
            const x = (sx + dx) | 0;
            const y = (sy + dy) | 0;
            if (x < 0 || x >= w || y < 0 || y >= h) continue;
            const fall = 1 - (d2 / (r * r)) * 0.35;
            buf[y * w + x] = pack(
              sc.color[0] * fall,
              sc.color[1] * fall,
              sc.color[2] * fall,
            );
          }
        }
      }
    }

    /* ------------------------------------------------------------ geometry */
    const camX = cam.x;
    const camY = cam.y;
    const camZ = cam.z;
    const near = this.near;
    const cxS = this.cx;
    const cyS = this.cy;
    const fogSpan = fogFar - fogNear;
    const subList = []; // per-frame scratch for subdivided children (reused array)

    for (const mesh of zone.meshes) {
      // distance cull (bounding sphere)
      const ddx = mesh.cx - camX;
      const ddy = mesh.cy - camY;
      const ddz = mesh.cz - camZ;
      const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
      const lim = fogFar + mesh.rad;
      if (d2 > lim * lim) continue;

      const verts = mesh.verts;
      const n = verts.length / 3;
      const ca = mesh._cam; // Float32Array [x,y,z] * n, scratch
      if (!ca || ca.length < n * 3) {
        mesh._cam = new Float32Array(n * 3);
        continue; // rare: first frame after build just skips
      }
      const uvs = mesh.uvs;

      for (let i = 0; i < n; i++) {
        const wx = verts[i * 3] - camX;
        const wy = verts[i * 3 + 1] - camY;
        const wz = verts[i * 3 + 2] - camZ;
        ca[i * 3] = wx * R[0] + wy * R[1] + wz * R[2];
        ca[i * 3 + 1] = wx * U[0] + wy * U[1] + wz * U[2];
        ca[i * 3 + 2] = wx * F[0] + wy * F[1] + wz * F[2];
      }

      const polys = mesh.polys;
      for (let pi = 0; pi < polys.length; pi++) {
        const poly = polys[pi];
        const idx = poly.i;
        const m = idx.length;

        // fill a pooled camera-space point array
        const raw = this._arr();
        let allBehind = true;
        for (let j = 0; j < m; j++) {
          const vi = idx[j];
          const p = this._pt();
          p.x = ca[vi * 3];
          p.y = ca[vi * 3 + 1];
          p.z = ca[vi * 3 + 2];
          p.u = uvs[vi * 2];
          p.v = uvs[vi * 2 + 1];
          raw.push(p);
          if (p.z >= near) allBehind = false;
        }
        if (allBehind) { this.stats.culled++; continue; }

        // adaptive subdivision: quads only, by on-screen size
        let drew = false;
        if (m === 4) {
          const a = raw[0];
          const b = raw[1];
          const c = raw[2];
          const d = raw[3];
          const avgZ = (a.z + b.z + c.z + d.z) * 0.25;
          if (avgZ > near) {
            const e1 = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
            const e2 = Math.hypot(d.x - a.x, d.y - a.y, d.z - a.z);
            const nSub = Math.min(SUBDIV_MAX, Math.ceil(Math.max(e1, e2) / (SUBDIV_SCREEN * avgZ)));
            if (nSub > 1) {
              subList.length = 0;
              this._subdivideQuad(raw, nSub, subList);
              for (let s = 0; s < subList.length; s++) {
                if (this._emitPoly(subList[s], mesh, poly, texSet, fogNear, fogSpan, entries)) drew = true;
              }
            }
          }
        }
        if (!drew) {
          this._emitPoly(raw, mesh, poly, texSet, fogNear, fogSpan, entries);
        }
      }
    }

    /* ------------------------------------------------------------ billboards */
    // camera-facing quads, subdivided 2x2 so the affine triangles of a
    // sprite never crease across its diagonal
    const rightH = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];
    const N = 2;

    for (const bb of billboards) {
      const hw = bb.w / 2;
      const x0 = bb.x - rightH[0] * hw;
      const z0 = bb.z - rightH[2] * hw;
      const x1 = bb.x + rightH[0] * hw;
      const z1 = bb.z + rightH[2] * hw;
      const y0 = bb.y;
      const y1 = bb.y + bb.h;

      const ddx = bb.x - camX;
      const ddz = bb.z - camZ;
      const depth0 = Math.hypot(ddx, ddz);
      if (depth0 > fogFar + bb.h) continue;

      // four camera-space corners (pooled scratch)
      const corners = this._bbCorners;
      const src = [
        [x0 - camX, y0 - camY, z0 - camZ],
        [x1 - camX, y0 - camY, z1 - camZ],
        [x1 - camX, y1 - camY, z1 - camZ],
        [x0 - camX, y1 - camY, z0 - camZ],
      ];
      for (let k = 0; k < 4; k++) {
        const s = src[k];
        const p = corners[k];
        p.x = s[0] * R[0] + s[1] * R[1] + s[2] * R[2];
        p.y = s[0] * U[0] + s[1] * U[1] + s[2] * U[2];
        p.z = s[0] * F[0] + s[1] * F[1] + s[2] * F[2];
      }

      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const fu0 = i / N;
          const fu1 = (i + 1) / N;
          const fv0 = j / N;
          const fv1 = (j + 1) / N;
          const pts = this._arr();
          this._bbPoint(corners, fu0, fv0, pts);
          this._bbPoint(corners, fu1, fv0, pts);
          this._bbPoint(corners, fu1, fv1, pts);
          this._bbPoint(corners, fu0, fv1, pts);
          let allBehind = true;
          for (let k = 0; k < 4; k++) {
            if (pts[k].z >= near) { allBehind = false; break; }
          }
          if (allBehind) continue;

          let hasBehind = false;
          for (let k = 0; k < 4; k++) if (pts[k].z < near) hasBehind = true;
          const cp = hasBehind ? clipPolyNear(pts, near) : pts;
          if (cp.length < 3) continue;

          let zSum = 0;
          let ok = true;
          for (let pk = 0; pk < cp.length; pk++) {
            const p = cp[pk];
            if (p.z < near) { ok = false; break; }
            p.sx = cxS + (p.x / p.z) * f;
            p.sy = cyS - (p.y / p.z) * f;
            zSum += p.z;
          }
          if (!ok) continue;

          const a = cp[0];
          const b = cp[1];
          const c = cp[2];
          const area = (a.sx * (b.sy - c.sy) + b.sx * (c.sy - a.sy) + c.sx * (a.sy - b.sy));
          if (area >= 0) continue;

          const depth = zSum / cp.length;
          const fogA = Math.min(235, Math.max(0, ((depth - fogNear) / fogSpan) * 255)) | 0;

          const e = this._entry();
          e.pts = cp;
          e.tex = spriteSet[bb.sprite];
          e.light = bb.light || 255;
          e.depth = depth;
          e.fogA = fogA;
          e.uOff = 0;
          e.transparent = true;
          entries.push(e);
        }
      }
    }

    /* ------------------------------------------------------------ raster */
    entries.sort((A, B) => B.depth - A.depth);
    this.stats.polys = entries.length;
    let tris = 0;

    for (const e of entries) {
      const pts = e.pts;
      const m = pts.length;
      for (let j = 1; j < m - 1; j++) {
        rasterTri(buf, w, h, pts[0], pts[j], pts[j + 1], e.tex, e.light, e.fogA, fogR, fogG, fogB, e.uOff, e.transparent);
        tris++;
      }
    }
    this.stats.tris = tris;

    this.ctx.putImageData(this.img, 0, 0);
  }

  /** bilinear billboard subpoint (camera space) appended to pts */
  _bbPoint(corners, fu, fv, pts) {
    const w00 = (1 - fu) * (1 - fv);
    const w10 = fu * (1 - fv);
    const w11 = fu * fv;
    const w01 = (1 - fu) * fv;
    const p = this._pt();
    p.x = corners[0].x * w00 + corners[1].x * w10 + corners[2].x * w11 + corners[3].x * w01;
    p.y = corners[0].y * w00 + corners[1].y * w10 + corners[2].y * w11 + corners[3].y * w01;
    p.z = corners[0].z * w00 + corners[1].z * w10 + corners[2].z * w11 + corners[3].z * w01;
    p.u = 64 * fu;
    p.v = 64 * (1 - fv);
    pts.push(p);
  }

  /** near-clip, project, cull, fog and enqueue one polygon.
   *  Returns true when the poly produced draw entries. */
  _emitPoly(pts, mesh, poly, texSet, fogNear, fogSpan, entries) {
    const near = this.near;
    const f = this.f;
    const w = this.w;
    const h = this.h;
    const cxS = this.cx;
    const cyS = this.cy;
    const m = pts.length;

    let allBehind = true;
    let anyBehind = false;
    for (let j = 0; j < m; j++) {
      if (pts[j].z >= near) allBehind = false;
      else anyBehind = true;
    }
    if (allBehind) { this.stats.culled++; return false; }

    const cp = anyBehind ? clipPolyNear(pts, near) : pts;
    if (cp.length < 3) return false;

    let zSum = 0;
    let ok = true;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let j = 0; j < cp.length; j++) {
      const p = cp[j];
      if (p.z < near) { ok = false; break; }
      const inv = 1 / p.z;
      p.sx = cxS + p.x * inv * f;
      p.sy = cyS - p.y * inv * f;
      if (p.sx < minX) minX = p.sx;
      if (p.sx > maxX) maxX = p.sx;
      if (p.sy < minY) minY = p.sy;
      if (p.sy > maxY) maxY = p.sy;
      zSum += p.z;
    }
    if (!ok) return false;

    // fully off-screen: drop before cull/raster
    if (maxX < 0 || minX >= w || maxY < 0 || minY >= h) {
      this._off++;
      return false;
    }

    // backface cull: shoelace of first three projected points
    const a = cp[0];
    const b = cp[1];
    const c = cp[2];
    const area = (a.sx * (b.sy - c.sy) + b.sx * (c.sy - a.sy) + c.sx * (a.sy - b.sy));
    if (area >= 0) { this.stats.culled++; return false; }

    const depth = zSum / cp.length + (mesh.animated ? 0.45 : 0); // water sorts "farther": rims and stones win ties
    const fogA = Math.min(235, Math.max(0, ((depth - fogNear) / fogSpan) * 255)) | 0;

    const e = this._entry();
    e.pts = cp;
    e.tex = texSet[mesh.tex];
    e.light = poly.light;
    e.depth = depth;
    e.fogA = fogA;
    e.uOff = mesh.uScroll || 0;
    e.transparent = false;
    entries.push(e);
    return true;
  }
}
