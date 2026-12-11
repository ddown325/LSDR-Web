/* LSDR-Web — the frame pipeline.
 *
 * 1. sky gradient + stars + sun/moon (procedural, per zone & palette)
 * 2. transform visible mesh polygons to camera space, near-clip,
 *    project, backface-cull (shoelace sign)
 * 3. build camera-facing billboards for entities and scenery
 * 4. painter's sort (far to near) and affine texture-mapped raster
 *
 * Everything targets a 320x240 Uint32 framebuffer that is pushed to the
 * canvas with putImageData.
 */

import { cameraBasis, clamp, mixColor, LIGHT_DIR } from '../core/math3d.js';
import { clipPolyNear } from './clip.js';
import { rasterTri } from './raster.js';

function pack(r, g, b) {
  return 0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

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
    this._entries = [];
  }

  render(zone, cam, texSet, spriteSet, billboards, palette, time) {
    const { w, h, buf, f } = this;
    const basis = cameraBasis(cam.yaw, cam.pitch);
    const R = basis.right;
    const U = basis.up;
    const F = basis.fwd;

    const fogNear = zone.fogNear;
    const fogFar = Math.max(fogNear + 4, zone.fogFar * palette.fogFar);
    const fogC = palette.fog;
    const fogR = fogC[0];
    const fogG = fogC[1];
    const fogB = fogC[2];

    /* ---------------------------------------------------------------- sky */
    const horizonY = this.cy + f * Math.tan(clamp(cam.pitch, -1.4, 1.4));
    const below = zone.spaceFill || fogC; // void zones: space, not fog
    for (let y = 0; y < h; y++) {
      let color;
      if (y < horizonY) {
        const t = clamp((horizonY - y) / (0.8 * h), 0, 1);
        color = mixColor(palette.skyHorizon, palette.skyTop, t);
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
    const entries = this._entries;
    entries.length = 0;

    const camX = cam.x;
    const camY = cam.y;
    const camZ = cam.z;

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

        // quick reject: all behind near
        let allBehind = true;
        let anyBehind = false;
        const raw = [];
        for (let j = 0; j < m; j++) {
          const vi = idx[j];
          const pz = ca[vi * 3 + 2];
          if (pz >= this.near) allBehind = false;
          else anyBehind = true;
          raw.push({
            x: ca[vi * 3],
            y: ca[vi * 3 + 1],
            z: pz,
            u: uvs[vi * 2],
            v: uvs[vi * 2 + 1],
          });
        }
        if (allBehind) continue;

        const pts = anyBehind ? clipPolyNear(raw, this.near) : raw;
        if (pts.length < 3) continue;

        // project
        let zSum = 0;
        let ok = true;
        for (let j = 0; j < pts.length; j++) {
          const p = pts[j];
          if (p.z < this.near) { ok = false; break; }
          const inv = 1 / p.z;
          p.sx = this.cx + p.x * inv * f;
          p.sy = this.cy - p.y * inv * f;
          zSum += p.z;
        }
        if (!ok) continue;

        // backface cull: shoelace of first three projected points
        const a = pts[0];
        const b = pts[1];
        const c = pts[2];
        const area = (a.sx * (b.sy - c.sy) + b.sx * (c.sy - a.sy) + c.sx * (a.sy - b.sy));
        if (area >= 0) { this.stats.culled++; continue; }

        const depth = zSum / pts.length + (mesh.animated ? 0.45 : 0); // water sorts "farther": rims and stones win ties
        const fogA = Math.min(235, Math.max(0, ((depth - fogNear) / (fogFar - fogNear)) * 255)) | 0;

        entries.push({
          pts,
          tex: texSet[mesh.tex],
          light: poly.light,
          depth,
          fogA,
          uOff: mesh.uScroll || 0,
          transparent: false,
        });
      }
    }

    /* ------------------------------------------------------------ billboards */
    const rightH = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)];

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

      const quad = [
        { x: x0 - camX, y: y0 - camY, z: z0 - camZ, u: 0, v: 64 },
        { x: x1 - camX, y: y0 - camY, z: z1 - camZ, u: 64, v: 64 },
        { x: x1 - camX, y: y1 - camY, z: z1 - camZ, u: 64, v: 0 },
        { x: x0 - camX, y: y1 - camY, z: z0 - camZ, u: 0, v: 0 },
      ];

      // to camera space first
      let anyBehind = false;
      for (const p of quad) {
        const cx2 = p.x * R[0] + p.y * R[1] + p.z * R[2];
        const cy2 = p.x * U[0] + p.y * U[1] + p.z * U[2];
        const cz2 = p.x * F[0] + p.y * F[1] + p.z * F[2];
        p.x = cx2;
        p.y = cy2;
        p.z = cz2;
        if (cz2 < this.near) anyBehind = true;
      }

      const pts = anyBehind ? clipPolyNear(quad, this.near) : quad;
      if (pts.length < 3) continue;

      let zSum = 0;
      let ok = true;
      for (const p of pts) {
        if (p.z < this.near) { ok = false; break; }
        p.sx = this.cx + (p.x / p.z) * f;
        p.sy = this.cy - (p.y / p.z) * f;
        zSum += p.z;
      }
      if (!ok) continue;

      const a = pts[0];
      const b = pts[1];
      const c = pts[2];
      const area = (a.sx * (b.sy - c.sy) + b.sx * (c.sy - a.sy) + c.sx * (a.sy - b.sy));
      if (area >= 0) continue;

      const depth = zSum / pts.length;
      const fogA = Math.min(235, Math.max(0, ((depth - fogNear) / (fogFar - fogNear)) * 255)) | 0;

      entries.push({
        pts,
        tex: spriteSet[bb.sprite],
        light: bb.light || 255,
        depth,
        fogA,
        uOff: 0,
        transparent: true,
      });
    }

    /* ------------------------------------------------------------ raster */
    entries.sort((A, B) => B.depth - A.depth);
    this.stats.polys = entries.length;
    let tris = 0;

    for (const e of entries) {
      const pts = e.pts;
      for (let j = 1; j < pts.length - 1; j++) {
        rasterTri(buf, w, h, pts[0], pts[j], pts[j + 1], e.tex, e.light, e.fogA, fogR, fogG, fogB, e.uOff, e.transparent);
        tris++;
      }
    }
    this.stats.tris = tris;

    this.ctx.putImageData(this.img, 0, 0);
  }
}
