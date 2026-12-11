/* LSDR-Web — shared scenery builders used by every zone generator.
 *
 * A "link" is a trigger rectangle on the ground: walking into it
 * carries the dreamer elsewhere, which is how the dream travels.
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

/** A well: octagon of stones with a glow and a link into it. */
export function buildWell(zone, x, z, rng) {
  const b = new MeshBuilder('stone');
  const r = 1.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const pz = z + Math.sin(a) * r;
    b.box(px - 0.55, 0, pz - 0.55, px + 0.55, 1.0, pz + 0.55);
  }
  zone.meshes.push(b.finish());
  zone.billboards.push({ sprite: 'glow', x, y: 1.0, z, w: 2.4, h: 2.4 });
  addLink(zone, x, z, 2.6, 2.6, null, 'the well');
}

/** A standing door frame (the classic free-floating door). */
export function buildDoor(zone, x, z, facing, rng) {
  const b = new MeshBuilder('planks');
  const d = new MeshBuilder('door');
  const w = 0.4;
  if (facing === 'z') {
    b.box(x - 1.4 - w / 2, 0, z - w / 2, x - 1.4 + w / 2, 2.6, z + w / 2);
    b.box(x + 1.4 - w / 2, 0, z - w / 2, x + 1.4 + w / 2, 2.6, z + w / 2);
    b.box(x - 1.4, 2.6, z - w / 2, x + 1.4, 3.0, z + w / 2);
    d.quad([x - 1.4, 0, z], [x + 1.4, 0, z], [x + 1.4, 2.6, z], [x - 1.4, 2.6, z], [0, 0, 1]);
  } else {
    b.box(x - w / 2, 0, z - 1.4 - w / 2, x + w / 2, 2.6, z - 1.4 + w / 2);
    b.box(x - w / 2, 0, z + 1.4 - w / 2, x + w / 2, 2.6, z + 1.4 + w / 2);
    b.box(x - w / 2, 2.6, z - 1.4, x + w / 2, 3.0, z + 1.4);
    d.quad([x, 0, z - 1.4], [x, 0, z + 1.4], [x, 2.6, z + 1.4], [x, 2.6, z - 1.4], [1, 0, 0]);
  }
  zone.meshes.push(b.finish());
  zone.meshes.push(d.finish());
  zone.billboards.push({ sprite: 'glow', x, y: 1.4, z, w: 1.8, h: 1.8 });
  addLink(zone, x, z, 2.0, 2.0, null, 'the door');
}

/** A gate: two pillars and a beam; walking under it links. */
export function buildArch(zone, x, z, axis, rng) {
  const b = new MeshBuilder('planks');
  const w = 0.7;
  if (axis === 'z') {
    b.box(x - 3, 0, z - w / 2, x - 3 + w, 3.4, z + w / 2);
    b.box(x + 3 - w, 0, z - w / 2, x + 3, 3.4, z + w / 2);
    b.box(x - 3, 3.4, z - w / 2, x + 3, 4.0, z + w / 2);
  } else {
    b.box(x - w / 2, 0, z - 3, x + w / 2, 3.4, z - 3 + w);
    b.box(x - w / 2, 0, z + 3 - w, x + w / 2, 3.4, z + 3);
    b.box(x - w / 2, 3.4, z - 3, x + w / 2, 4.0, z + 3);
  }
  zone.meshes.push(b.finish());
  addLink(zone, x, z, axis === 'z' ? 6 : 2, axis === 'z' ? 2 : 6, null, 'the gate');
}

/** One lantern billboard. */
export function addLantern(zone, x, z, y = 0.5) {
  zone.billboards.push({ sprite: 'lantern', x, y, z, w: 1.0, h: 1.2 });
}
