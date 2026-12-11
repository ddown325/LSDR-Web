/* LSDR-Web — shared scenery builders used by every zone generator.
 *
 * A "link" is a trigger rectangle on the ground: walking into it
 * carries the dreamer elsewhere, which is how the dream travels.
 *
 * v1.1: the whole catalogue got real geometry — torii gates, kasuga
 * stone lanterns, an octagonal well with a little roof, fences,
 * arched bridges with platforms, and an open tea pavilion.
 */

import { MeshBuilder } from '../mesh.js';

/** Base zone object every generator starts from. */
export function baseZone(id, rng) {
  return {
    id,
    name: id,
    meshes: [],
    colliders: [],
    platforms: [],
    links: [],
    entities: [],
    billboards: [],
    spawn: { x: 0, z: 0, yaw: rng.range(0, Math.PI * 2) },
    bounds: { x0: -40, z0: -40, x1: 40, z1: 40 },
    fogNear: 12,
    fogFar: 60,
    sky: null,
    footstep: 'stone',
    groundY: 0,
  };
}

/** Seeded sky: stars (array of dirs) + optional sun/moon direction. */
export function makeSky(rng, { stars = 0, sun = true, sunElev = 0.55, starBright }) {
  const sky = { stars: [], sun: null };
  if (starBright !== undefined) sky.starBright = starBright;
  const n = Math.round(240 * stars);
  for (let i = 0; i < n; i++) {
    const y = rng.range(-0.1, 1);
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    sky.stars.push([r * Math.cos(a), y, r * Math.sin(a)]);
  }
  if (sun) {
    const a = rng.range(0, Math.PI * 2);
    const e = sunElev;
    sky.sun = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
  }
  return sky;
}

export function addCollider(zone, x0, z0, x1, z1) {
  zone.colliders.push({
    x0: Math.min(x0, x1),
    z0: Math.min(z0, z1),
    x1: Math.max(x0, x1),
    z1: Math.max(z0, z1),
  });
}

export function addLink(zone, x, z, w, d, target, label) {
  zone.links.push({
    x0: x - w / 2,
    z0: z - d / 2,
    x1: x + w / 2,
    z1: z + d / 2,
    target,
    label: label || 'link',
    x,
    z,
  });
}

/** A platform patch you can stand on (bridges, piers, porches). */
export function addPlatform(zone, x0, z0, x1, z1, top) {
  zone.platforms.push({
    x0: Math.min(x0, x1),
    z0: Math.min(z0, z1),
    x1: Math.max(x0, x1),
    z1: Math.max(z0, z1),
    top,
  });
}

/** The well: an octagonal stone ring with posts and a tiny roof. */
export function buildWell(zone, x, z, rng) {
  const ring = new MeshBuilder('stone');
  ring.cylinder(x, z, 1.9, 0, 1.15, 8);
  zone.meshes.push(ring.finish());

  const wood = new MeshBuilder('planks');
  // two posts and a little pitched roof over the well
  const py = 2.5;
  wood.box(x - 1.8, 1.15, z - 0.14, x - 1.55, py, z + 0.14);
  wood.box(x + 1.55, 1.15, z - 0.14, x + 1.8, py, z + 0.14);
  wood.box(x - 2.3, py, z - 0.6, x + 2.3, py + 0.24, z + 0.6, { skipBottom: false });
  wood.gableRoof(x - 2.3, z - 0.6, x + 2.3, z + 0.6, py + 0.24, 0.7, 'x', 0.15);
  zone.meshes.push(wood.finish());

  // the dark water disc inside + a glow
  const water = new MeshBuilder('water');
  water._anim = true;
  water.cylinder(x, z, 1.6, 1.02, 1.05, 8);
  const waterMesh = water.finish();
  waterMesh.animated = true;
  zone.meshes.push(waterMesh);

  addCollider(zone, x - 2.0, z - 2.0, x + 2.0, z + 2.0);
  zone.billboards.push({ sprite: 'glow', x, y: 1.45, z, w: 2.2, h: 2.2 });
  addLink(zone, x, z, 3.0, 3.0, null, 'the well');
}

/** A standing door frame (the classic free-floating door) with a lintel
 *  and a step stone. */
export function buildDoor(zone, x, z, facing, rng) {
  const b = new MeshBuilder('planks');
  const d = new MeshBuilder('door');
  const s = new MeshBuilder('stone');
  const w = 0.4;
  if (facing === 'z') {
    b.box(x - 1.4 - w / 2, 0, z - w / 2, x - 1.4 + w / 2, 2.6, z + w / 2);
    b.box(x + 1.4 - w / 2, 0, z - w / 2, x + 1.4 + w / 2, 2.6, z + w / 2);
    b.box(x - 1.6, 2.6, z - w / 2, x + 1.6, 3.0, z + w / 2);
    d.quad([x - 1.4, 0, z], [x + 1.4, 0, z], [x + 1.4, 2.6, z], [x - 1.4, 2.6, z], [0, 0, 1]);
    s.box(x - 1.7, 0, z - 0.75, x + 1.7, 0.12, z + 0.75);
  } else {
    b.box(x - w / 2, 0, z - 1.4 - w / 2, x + w / 2, 2.6, z - 1.4 + w / 2);
    b.box(x - w / 2, 0, z + 1.4 - w / 2, x + w / 2, 2.6, z + 1.4 + w / 2);
    b.box(x - w / 2, 2.6, z - 1.6, x + w / 2, 3.0, z + 1.6);
    d.quad([x, 0, z - 1.4], [x, 0, z + 1.4], [x, 2.6, z + 1.4], [x, 2.6, z - 1.4], [1, 0, 0]);
    s.box(x - 0.75, 0, z - 1.7, x + 0.75, 0.12, z + 1.7);
  }
  zone.meshes.push(b.finish());
  zone.meshes.push(d.finish());
  zone.meshes.push(s.finish());
  zone.billboards.push({ sprite: 'glow', x, y: 1.4, z, w: 1.8, h: 1.8 });
  addLink(zone, x, z, 2.0, 2.0, null, 'the door');
}

/** A torii gate: two pillars, the kasagi beam with an overhung top,
 *  a shimaki and a nuki tie. Walking under it links. */
export function buildArch(zone, x, z, axis, rng) {
  const b = new MeshBuilder('planks');
  const W = 3; // half-span between pillars
  const H = 3.6;
  if (axis === 'z') {
    b.cylinder(x - W, z, 0.32, 0, H, 8);
    b.cylinder(x + W, z, 0.32, 0, H, 8);
    // kasagi (top) with overhang + shimaki under it
    b.box(x - W - 0.9, H, z - 0.55, x + W + 0.9, H + 0.35, z + 0.55);
    b.box(x - W - 0.4, H - 0.35, z - 0.4, x + W + 0.4, H, z + 0.4);
    // nuki (tie beam)
    b.box(x - W + 0.4, H - 1.1, z - 0.22, x + W - 0.4, H - 0.8, z + 0.22);
  } else {
    b.cylinder(x, z - W, 0.32, 0, H, 8);
    b.cylinder(x, z + W, 0.32, 0, H, 8);
    b.box(x - 0.55, H, z - W - 0.9, x + 0.55, H + 0.35, z + W + 0.9);
    b.box(x - 0.4, H - 0.35, z - W - 0.4, x + 0.4, H, z + W + 0.4);
    b.box(x - 0.22, H - 1.1, z - W + 0.4, x + 0.22, H - 0.8, z + W - 0.4);
  }
  zone.meshes.push(b.finish());
  addCollider(zone, x - W - 0.4, z - 0.4, x - W + 0.4, z + 0.4);
  addCollider(zone, x + W - 0.4, z - 0.4, x + W + 0.4, z + 0.4);
  addLink(zone, x, z, axis === 'z' ? 6 : 2, axis === 'z' ? 2 : 6, null, 'the gate');
}

/** A kasuga-style stone lantern: base, post, light box (with the warm
 *  glow billboard) and a little pagoda cap. */
export function addLantern(zone, x, z, y = 0) {
  const b = new MeshBuilder('stone');
  b.box(x - 0.55, y, z - 0.55, x + 0.55, y + 0.28, z + 0.55); // base
  b.cylinder(x, z, 0.16, y + 0.28, y + 1.25, 6);               // post
  b.box(x - 0.42, y + 1.25, z - 0.42, x + 0.42, y + 1.55, z + 0.42); // light box
  // pagoda cap: stacked shrinking squares + a finial
  b.box(x - 0.6, y + 1.55, z - 0.6, x + 0.6, y + 1.72, z + 0.6);
  b.box(x - 0.34, y + 1.72, z - 0.34, x + 0.34, y + 1.84, z + 0.34);
  b.box(x - 0.1, y + 1.84, z - 0.1, x + 0.1, y + 1.98, z + 0.1);
  zone.meshes.push(b.finish());
  addCollider(zone, x - 0.45, z - 0.45, x + 0.45, z + 0.45);
  zone.billboards.push({ sprite: 'lantern', x, y: y + 1.35, z, w: 1.15, h: 1.25 });
}

/** Fence line with a collider so you can't walk through. */
export function buildFence(zone, x0, z0, x1, z1, tex = 'planks', h = 1.1) {
  const b = new MeshBuilder(tex);
  b.fence(x0, z0, x1, z1, h);
  zone.meshes.push(b.finish());
  // thin collider along the whole run
  const pad = 0.3;
  addCollider(zone,
    Math.min(x0, x1) - pad, Math.min(z0, z1) - pad,
    Math.max(x0, x1) + pad, Math.max(z0, z1) + pad);
}

/** An arched bridge across water from (x0,z0) to (x1,z1): stepped
 *  planks rising to a gentle crown, railings on both sides, platforms
 *  so the dreamer can actually walk it. */
export function buildBridge(zone, x0, z0, x1, z1, width = 2.2) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(5, Math.round(len / 1.1));
  const ux = (x1 - x0) / len;
  const uz = (z1 - z0) / len; // unit along
  const px = -uz;             // perpendicular
  const pz = ux;
  const rise = 0.9;           // crown height

  const deck = new MeshBuilder('planks');
  const rails = new MeshBuilder('planks');
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = Math.sin(t * Math.PI) * rise + 0.08;
    const cx = x0 + (x1 - x0) * t;
    const cz = z0 + (z1 - z0) * t;
    // deck plank (a box, slightly shrinking at the ends)
    const pw = width * (0.82 + 0.18 * Math.sin(Math.min(1, Math.min(t, 1 - t)) * 4));
    deck.box(cx - ux * 0.55 - px * pw / 2, y - 0.34, cz - uz * 0.55 - pz * pw / 2,
      cx + ux * 0.55 + px * pw / 2, y, cz + uz * 0.55 + pz * pw / 2);
    addPlatform(zone,
      cx - ux * 0.55 - px * pw / 2, cz - uz * 0.55 - pz * pw / 2,
      cx + ux * 0.55 + px * pw / 2, cz + uz * 0.55 + pz * pw / 2, y);
    // railing posts every other step
    if (i % 2 === 0 && i > 0 && i < steps) {
      for (const s of [-1, 1]) {
        rails.box(cx + px * s * pw / 2 - 0.06, y, cz + pz * s * pw / 2 - 0.06,
          cx + px * s * pw / 2 + 0.06, y + 0.75, cz + pz * s * pw / 2 + 0.06);
      }
    }
  }
  // handrails: thin two-sided quads following the arc (both sides)
  for (const s of [-1, 1]) {
    const A = [x0 + px * s * (width / 2), Math.sin(0) * rise + 0.78, z0 + pz * s * (width / 2)];
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const B = [
        x0 + (x1 - x0) * t + px * s * (width / 2),
        Math.sin(t * Math.PI) * rise + 0.78,
        z0 + (z1 - z0) * t + pz * s * (width / 2),
      ];
      rails.quad([A[0], A[1] - 0.05, A[2]], [B[0], B[1] - 0.05, B[2]], [B[0], B[1] + 0.05, B[2]], [A[0], A[1] + 0.05, A[2]], [px, 0, pz], 1);
      rails.quad([A[0], A[1] - 0.05, A[2]], [B[0], B[1] - 0.05, B[2]], [B[0], B[1] + 0.05, B[2]], [A[0], A[1] + 0.05, A[2]], [-px, 0, -pz], 1);
      A[0] = B[0];
      A[1] = B[1];
      A[2] = B[2];
    }
  }
  zone.meshes.push(deck.finish());
  zone.meshes.push(rails.finish());
}

/** An open tea pavilion: raised floor, corner posts, gable roof.
 *  A calm place for a link. */
export function buildPavilion(zone, x, z, w, d, rng) {
  const floorH = 0.4;
  const postH = 2.5;

  const base = new MeshBuilder('planks');
  base.box(x - w / 2, 0, z - d / 2, x + w / 2, floorH, z + d / 2, { skipBottom: false });
  addPlatform(zone, x - w / 2 + 0.1, z - d / 2 + 0.1, x + w / 2 - 0.1, z + d / 2 - 0.1, floorH);
  zone.meshes.push(base.finish());

  const posts = new MeshBuilder('bark');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      posts.cylinder(x + (sx * w) / 2, z + (sz * d) / 2, 0.14, floorH, floorH + postH, 6);
      addCollider(zone, x + (sx * w) / 2 - 0.2, z + (sz * d) / 2 - 0.2, x + (sx * w) / 2 + 0.2, z + (sz * d) / 2 + 0.2);
    }
  }
  zone.meshes.push(posts.finish());

  const roof = new MeshBuilder('thatch');
  roof.gableRoof(x - w / 2, z - d / 2, x + w / 2, z + d / 2, floorH + postH, 1.1, 'x', 0.55);
  zone.meshes.push(roof.finish());

  // a low table inside
  const table = new MeshBuilder('planks');
  table.box(x - 0.8, floorH, z - 0.45, x + 0.8, floorH + 0.34, z + 0.45);
  zone.meshes.push(table.finish());
}

/** A tall standing slab (void monoliths, field standing stones). */
export function buildMonolith(zone, x, z, h, w, tex, rng) {
  const b = new MeshBuilder(tex);
  b.box(x - w / 2, 0, z - w * 0.3, x + w / 2, h, z + w * 0.3);
  // slight taper cap
  b.pyramid(x - w / 2, z - w * 0.3, x + w / 2, z + w * 0.3, h, h + w * 0.4, { base: false });
  zone.meshes.push(b.finish());
  addCollider(zone, x - w / 2 - 0.1, z - w * 0.3 - 0.1, x + w / 2 + 0.1, z + w * 0.3 + 0.1);
}
