/* LSDR-Web — "the garden": a big pond with koi, an arched bridge, a
 * tea pavilion, hedges, a bamboo grove, cherry trees, stone lanterns,
 * stepping stones and a torii gate at the water's end. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, addPlatform, buildWell, buildArch, addLantern, buildFence, buildBridge, buildPavilion, buildMonolith } from './common.js';

export function genGarden(rng) {
  const zone = baseZone('garden', rng);
  zone.name = 'the garden';
  zone.footstep = 'grass';
  const B = 44;
  zone.bounds = { x0: -B, z0: -B, x1: B, z1: B };
  zone.fogNear = 14;
  zone.fogFar = 52;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.5, 0.95) }); // high moon-ish

  // grass carved around the pond (the pond itself is water + a stone rim,
  // not a coplanar layer on top of the ground — painter's algorithm sanity)
  const pond = { x0: -14, z0: -2, x1: 14, z1: 24 };
  zone.meshes.push(...buildGround(-B, -B, B, pond.z0, 0, 'grass', 6, 12));
  zone.meshes.push(...buildGround(-B, pond.z1, B, B, 0, 'grass', 6, 12));
  zone.meshes.push(...buildGround(-B, pond.z0, pond.x0, pond.z1, 0, 'grass', 6, 12));
  zone.meshes.push(...buildGround(pond.x1, pond.z0, B, pond.z1, 0, 'grass', 6, 12));

  // the pond water
  const wb = new MeshBuilder('water');
  wb._anim = true;
  for (let x = pond.x0; x < pond.x1; x += 4) {
    for (let z = pond.z0; z < pond.z1; z += 4) {
      const fx = Math.min(x + 4, pond.x1);
      const fz = Math.min(z + 4, pond.z1);
      wb.quad([x, 0.02, z], [fx, 0.02, z], [fx, 0.02, fz], [x, 0.02, fz], [0, 1, 0]);
    }
  }
  const waterMesh = wb.finish();
  waterMesh.animated = true;
  zone.meshes.push(waterMesh);
  zone.waterMeshes = [waterMesh];

  // stone rim around the pond
  const rim = new MeshBuilder('stone');
  const rimH = 0.32;
  rim.box(pond.x0 - 0.5, 0, pond.z0 - 0.5, pond.x1 + 0.5, rimH, pond.z0);
  rim.box(pond.x0 - 0.5, 0, pond.z1, pond.x1 + 0.5, rimH, pond.z1 + 0.5);
  rim.box(pond.x0 - 0.5, 0, pond.z0, pond.x0, rimH, pond.z1 + 0.5);
  rim.box(pond.x1, 0, pond.z0, pond.x1 + 0.5, rimH, pond.z1 + 0.5);
  zone.meshes.push(rim.finish());

  // the arched bridge across the pond, on the walking line to the gate
  buildBridge(zone, 0, pond.z0 + 1, 0, pond.z1 - 1, 2.4);

  // stepping stones beside the bridge (a second crossing)
  const stones = new MeshBuilder('stone');
  for (let i = 0; i < 8; i++) {
    const z = pond.z0 + 1.2 + i * 2.6;
    const x = 9 + rng.range(-1.2, 1.2);
    stones.box(x - 0.8, 0, z - 0.8, x + 0.8, 0.26, z + 0.8);
    addPlatform(zone, x - 0.75, z - 0.75, x + 0.75, z + 0.75, 0.26);
  }
  zone.meshes.push(stones.finish());

  // the tea pavilion on the north bank
  buildPavilion(zone, -22, -14, 5.4, 4.6, rng);
  addLink(zone, -22, -14, 2.4, 2.4, 'village', 'the tea house');

  // hedges: a partial maze corner
  const hedge = new MeshBuilder('grass');
  for (const [hx0, hz0, hx1, hz1] of [
    [-38, -34, -22, -34], [-38, -38, -38, -22],
    [-16, -34, -16, -20], [-38, -18, -26, -18], [-30, -26, -30, -18],
  ]) {
    hedge.box(Math.min(hx0, hx1), 0, Math.min(hz0, hz1), Math.max(hx0, hx1) + 1.0, 1.25, Math.max(hz0, hz1) + 1.0);
    addCollider(zone, Math.min(hx0, hx1), Math.min(hz0, hz1), Math.max(hx0, hx1) + 1.0, Math.max(hz0, hz1) + 1.0);
  }
  zone.meshes.push(hedge.finish());

  // bamboo grove: thin trunks + tall sprite crowns
  const bamboo = new MeshBuilder('bark');
  const bambooSpots = [];
  for (let i = 0; i < 10; i++) {
    const x = rng.range(24, 40);
    const z = rng.range(-38, -6);
    bambooSpots.push([x, z]);
    bamboo.cylinder(x, z, 0.16, 0, rng.range(3.4, 4.6), 6);
    addCollider(zone, x - 0.2, z - 0.2, x + 0.2, z + 0.2);
  }
  zone.meshes.push(bamboo.finish());
  for (const [x, z] of bambooSpots) {
    zone.billboards.push({ sprite: 'palm', x, y: 2.6, z, w: rng.range(2.2, 3), h: rng.range(2.6, 3.4) });
  }

  // cherry trees around the pond
  for (let i = 0; i < 11; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(18, 34);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (x > pond.x0 - 3 && x < pond.x1 + 3 && z > pond.z0 - 3 && z < pond.z1 + 3) continue;
    zone.billboards.push({ sprite: 'cherry', x, y: 0, z, w: rng.range(4.4, 5.4), h: rng.range(5.2, 6.2) });
  }

  // bamboo perimeter fence-wall
  const bambooWall = new MeshBuilder('planks');
  for (const [x0, z0, x1, z1] of [
    [-B, -B, B, -B + 1],
    [-B, B - 1, B, B],
    [-B, -B, -B + 1, B],
    [B - 1, -B, B, B],
  ]) {
    bambooWall.box(x0, 0, z0, x1, 2.2, z1);
    addCollider(zone, x0, z0, x1, z1);
  }
  zone.meshes.push(bambooWall.finish());

  // stone lanterns along the bridge and paths
  addLantern(zone, -3.2, pond.z0 - 1.6);
  addLantern(zone, 3.2, pond.z0 - 1.6);
  addLantern(zone, -3.2, pond.z1 + 1.6);
  addLantern(zone, 3.2, pond.z1 + 1.6);
  for (let i = 0; i < 3; i++) {
    const x = rng.range(-36, 36);
    const z = rng.range(-36, 36);
    if (x > pond.x0 - 2 && x < pond.x1 + 2 && z > pond.z0 - 2 && z < pond.z1 + 2) continue;
    addLantern(zone, x, z);
  }

  // the torii beyond the pond, a well, and a standing stone
  buildArch(zone, 0, 27, 'z', rng);
  buildWell(zone, -34, 30, rng);
  buildMonolith(zone, 34, 32, 2.8, 1.4, 'glyphs', rng);

  // moss boulders near the water
  for (let i = 0; i < 3; i++) {
    const b = new MeshBuilder('stone');
    const x = rng.range(-12, 12);
    const z = rng.chance(0.5) ? pond.z1 + rng.range(1, 3) : pond.z0 - rng.range(1, 3);
    b.cylinder(x, z, rng.range(0.5, 0.9), 0, rng.range(0.4, 0.8), 7);
    zone.meshes.push(b.finish());
  }

  // koi in the pond
  for (let i = 0; i < 7; i++) {
    zone.entities.push({
      type: 'koi', x: rng.range(pond.x0 + 2, pond.x1 - 2), z: rng.range(pond.z0 + 2, pond.z1 - 2),
      y: 0.05, dir: rng.range(0, Math.PI * 2), speed: rng.range(0.4, 1.1),
      cx: rng.range(-6, 6), cz: rng.range(4, 16), orbit: rng.range(2, 8),
    });
  }
  // a walker on the lawn
  zone.entities.push({ type: 'walker', x: -30, z: 8, y: 0, dir: rng.range(0, Math.PI * 2) });

  zone.spawn = { x: 0, z: -12, yaw: Math.PI }; // face +Z, toward the pond
  return zone;
}
