/* LSDR-Web — "the shore": sand, tide pools, a boardwalk pier that
 * walks out over the sea to a door, a lighthouse on the rocks, a
 * thatched shack, palms, driftwood arch, foam hissing on the strand.
 * Calm and warm. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, addPlatform, addLantern, buildPavilion } from './common.js';

export function genShore(rng) {
  const zone = baseZone('shore', rng);
  zone.name = 'the shore';
  zone.footstep = 'sand';
  zone.bounds = { x0: -60, z0: -50, x1: 60, z1: 50 };
  zone.fogNear = 20;
  zone.fogFar = 90;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.15, 0.5) });

  // the strand with tide pools carved out of the sand
  const pools = [];
  for (let i = 0; i < 3; i++) {
    pools.push({
      x0: rng.range(-46, -2), z0: rng.range(-34, 30),
      x1: 0, z1: 0,
    });
    const pl = pools[i];
    pl.x1 = pl.x0 + rng.range(2.5, 4.5);
    pl.z1 = pl.z0 + rng.range(2.5, 4.5);
  }

  // sand pieces around the pools (each pool becomes a hole)
  const rects = [{ x0: -60, z0: -50, x1: 8, z1: 50 }];
  for (const p of pools) {
    const next = [];
    for (const r of rects) {
      // carve: split into up-to-4 rects around the hole
      if (p.x0 >= r.x1 || p.x1 <= r.x0 || p.z0 >= r.z1 || p.z1 <= r.z0) {
        next.push(r);
        continue;
      }
      if (p.x0 > r.x0) next.push({ x0: r.x0, z0: r.z0, x1: p.x0, z1: r.z1 });
      if (p.x1 < r.x1) next.push({ x0: p.x1, z0: r.z0, x1: r.x1, z1: r.z1 });
      if (p.z0 > r.z0) next.push({ x0: Math.max(r.x0, p.x0), z0: r.z0, x1: Math.min(r.x1, p.x1), z1: p.z0 });
      if (p.z1 < r.z1) next.push({ x0: Math.max(r.x0, p.x0), z0: p.z1, x1: Math.min(r.x1, p.x1), z1: r.z1 });
    }
    rects.length = 0;
    rects.push(...next);
  }
  for (const r of rects) {
    if (r.x1 - r.x0 < 0.5 || r.z1 - r.z0 < 0.5) continue;
    zone.meshes.push(...buildGround(r.x0, r.z0, r.x1, r.z1, 0, 'sand', 8, 8));
  }
  // the pool water, just below the sand's surface
  for (const p of pools) {
    const pw = new MeshBuilder('water');
    pw._anim = true;
    pw.quad([p.x0 + 0.3, 0.02, p.z0 + 0.3], [p.x1 - 0.3, 0.02, p.z0 + 0.3], [p.x1 - 0.3, 0.02, p.z1 - 0.3], [p.x0 + 0.3, 0.02, p.z1 - 0.3], [0, 1, 0]);
    const m = pw.finish();
    m.animated = true;
    zone.meshes.push(m);
  }

  // the boardwalk strip covering the sand/sea seam
  const walk = new MeshBuilder('planks');
  walk.box(8, 0, -50, 8.7, 0.16, 50);
  addPlatform(zone, 8, -50, 8.7, 50, 0.16);
  zone.meshes.push(walk.finish());

  // foam strip where the sea meets the strand (animated waves texture)
  const foam = new MeshBuilder('waves');
  foam._anim = true;
  for (let z = -50; z < 50; z += 5) {
    foam.quad([8.7, 0.03, z], [11.4, 0.03, z], [11.4, 0.03, z + 5], [8.7, 0.03, z + 5], [0, 1, 0]);
  }
  const foamMesh = foam.finish();
  foamMesh.animated = true;
  zone.meshes.push(foamMesh);
  zone.waterMeshes = [foamMesh];

  // the sea: an animated water plane out to the horizon
  const wb = new MeshBuilder('water');
  wb._anim = true;
  for (let x = 11.4; x < 60; x += 6) {
    for (let z = -50; z < 50; z += 6) {
      const fx = Math.min(x + 6, 60);
      const fz = Math.min(z + 6, 50);
      wb.quad([x, 0.02, z], [fx, 0.02, z], [fx, 0.02, fz], [x, 0.02, fz], [0, 1, 0]);
    }
  }
  const seaMesh = wb.finish();
  seaMesh.animated = true;
  zone.meshes.push(seaMesh);
  zone.waterMeshes.push(seaMesh);

  // the pier: posts, planks and railings walking out over the sea,
  // ending at a freestanding door on a platform (a link)
  {
    const pier = new MeshBuilder('planks');
    const rails = new MeshBuilder('planks');
    const px = 26; // pier centre line (x)
    const z0 = -20;
    const z1 = 12;
    for (let z = z0; z <= z1; z += 2) {
      pier.box(px - 1.2, 0.14, z, px + 1.2, 0.3, z + 0.14);
      // pilings down into the water
      pier.box(px - 1.0, -0.6, z + 0.15, px - 0.7, 0.2, z + 0.4);
      pier.box(px + 0.7, -0.6, z + 0.15, px + 1.0, 0.2, z + 0.4);
      if (z % 4 === 0) {
        for (const s of [-1, 1]) {
          rails.box(px + s * 1.15 - 0.06, 0.3, z, px + s * 1.15 + 0.06, 1.05, z + 0.12);
        }
      }
    }
    // side rails (two-sided thin quads)
    for (const s of [-1, 1]) {
      rails.quad([px + s * 1.15, 0.3, z0], [px + s * 1.15, 0.3, z1], [px + s * 1.15, 0.95, z1], [px + s * 1.15, 0.95, z0], [s, 0, 0], 1);
      rails.quad([px + s * 1.15, 0.3, z0], [px + s * 1.15, 0.3, z1], [px + s * 1.15, 0.95, z1], [px + s * 1.15, 0.95, z0], [-s, 0, 0], 1);
    }
    // end platform
    pier.box(px - 2.4, 0.14, z1, px + 2.4, 0.3, z1 + 4.8);
    zone.meshes.push(pier.finish());
    zone.meshes.push(rails.finish());
    addPlatform(zone, px - 1.2, z0, px + 1.2, z1 + 4.8, 0.3);

    // the door at the end of the pier
    const dz = z1 + 2.4;
    const frame = new MeshBuilder('planks');
    const door = new MeshBuilder('door');
    frame.box(px - 1.7, 0.3, dz - 0.18, px - 1.35, 2.9, dz + 0.18);
    frame.box(px + 1.35, 0.3, dz - 0.18, px + 1.7, 2.9, dz + 0.18);
    frame.box(px - 1.7, 2.9, dz - 0.18, px + 1.7, 3.25, dz + 0.18);
    door.quad([px - 1.35, 0.3, dz], [px + 1.35, 0.3, dz], [px + 1.35, 2.9, dz], [px - 1.35, 2.9, dz], [0, 0, 1]);
    zone.meshes.push(frame.finish());
    zone.meshes.push(door.finish());
    zone.billboards.push({ sprite: 'glow', x: px, y: 1.5, z: dz, w: 2.0, h: 2.0 });
    addLink(zone, px, dz, 2.6, 2.4, 'void', 'the pier door');
  }

  // the lighthouse on the rocks at the far end of the beach
  {
    const tower = new MeshBuilder('plaster');
    tower.cylinder(-46, 36, 1.5, 0, 10.5, 10);
    zone.meshes.push(tower.finish());
    const cap = new MeshBuilder('planks');
    cap.cylinder(-46, 36, 1.9, 10.5, 11.2, 10, { cap: true });
    cap.cylinder(-46, 36, 0.9, 11.2, 12.6, 8);
    cap.box(-46.7, 12.6, 35.3, -45.3, 13.1, 36.7);
    zone.meshes.push(cap.finish());
    const rocks = new MeshBuilder('stone');
    rocks.cylinder(-46, 36, 3.4, 0, 1.2, 7);
    rocks.cylinder(-49, 33, 1.6, 0, 1.0, 6);
    zone.meshes.push(rocks.finish());
    addCollider(zone, -48, 34, -44, 38);
    zone.billboards.push({ sprite: 'glow', x: -46, y: 11.6, z: 36, w: 2.6, h: 2.6 });
    addLink(zone, -46, 36, 4.6, 4.6, 'corridors', 'the lighthouse');
  }

  // the beach shack: thatch pavilion + a porch
  buildPavilion(zone, -26, -28, 4.6, 4.0, rng);
  addLink(zone, -26, -28, 2.2, 2.2, 'field', 'the shack');

  // palms on the sand
  for (let i = 0; i < 10; i++) {
    const x = rng.range(-54, 2);
    const z = rng.range(-44, 44);
    if (x > 6) continue;
    zone.billboards.push({ sprite: 'palm', x, y: 0, z, w: rng.range(3.6, 5), h: rng.range(4.4, 6) });
  }

  // a beached boat (a link)
  const boat = new MeshBuilder('planks');
  boat.box(12, 0, -22 - 1, 16, 1.1, -22 + 1);
  zone.meshes.push(boat.finish());
  zone.billboards.push({ sprite: 'boat', x: 14, y: 0.9, z: -22, w: 3.2, h: 2.2 });
  zone.billboards.push({ sprite: 'glow', x: 14, y: 1.2, z: -22, w: 2.0, h: 2.0 });
  addLink(zone, 14, -22, 3.4, 3.4, 'garden', 'the boat');

  // driftwood arch (a link)
  const arch = new MeshBuilder('bark');
  arch.box(-31.2, 0, 28 - 0.4, -30.4, 3.2, 28 + 0.4);
  arch.box(-29.2, 0, 28 - 0.4, -28.4, 3.2, 28 + 0.4);
  arch.box(-31.2, 3.2, 28 - 0.4, -28.4, 3.8, 28 + 0.4);
  zone.meshes.push(arch.finish());
  addLink(zone, -30, 28, 4.4, 2.4, 'field', 'the driftwood');

  // the distant island
  zone.billboards.push({ sprite: 'island', x: 34, y: 0, z: 34, w: 22, h: 11 });

  // evening lanterns near the boat and shack
  addLantern(zone, 11, -25);
  addLantern(zone, 17, -19);
  addLantern(zone, -22, -31);
  addLantern(zone, -30, -31);

  // a face far out over the water, watching
  if (rng.chance(0.55)) {
    zone.entities.push({ type: 'face', x: 30, z: -30, y: 2.6, bob: rng.range(0, 6) });
  }
  if (rng.chance(0.25)) {
    zone.entities.push({ type: 'shadow', x: -40, z: -40, y: 0, dir: 0 });
  }

  zone.spawn = { x: -20, z: -30, yaw: Math.PI / 2 + rng.range(-0.35, 0.35) }; // face the sea
  return zone;
}
