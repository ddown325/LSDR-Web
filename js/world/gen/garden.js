/* LSDR-Web — "the garden": a pond with koi, stepping stones, cherry
 * trees, stone lanterns, a bamboo wall and a gate at the water's end. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, buildWell, buildArch } from './common.js';

export function genGarden(rng) {
  const zone = baseZone('garden', rng);
  zone.name = 'the garden';
  zone.footstep = 'grass';
  const B = 40;
  zone.bounds = { x0: -B, z0: -B, x1: B, z1: B };
  zone.fogNear = 14;
  zone.fogFar = 52;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.5, 0.95) }); // high moon-ish

  // grass carved around the pond (the pond itself is water + a stone rim,
  // not a coplanar layer on top of the ground — painter's algorithm sanity)
  const pond = { x0: -13, z0: -2, x1: 13, z1: 22 };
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
  const rimH = 0.3;
  rim.box(pond.x0 - 0.5, 0, pond.z0 - 0.5, pond.x1 + 0.5, rimH, pond.z0);
  rim.box(pond.x0 - 0.5, 0, pond.z1, pond.x1 + 0.5, rimH, pond.z1 + 0.5);
  rim.box(pond.x0 - 0.5, 0, pond.z0, pond.x0, rimH, pond.z1 + 0.5);
  rim.box(pond.x1, 0, pond.z0, pond.x1 + 0.5, rimH, pond.z1 + 0.5);
  zone.meshes.push(rim.finish());

  // stepping stones across the pond
  const stones = new MeshBuilder('stone');
  for (let i = 0; i < 8; i++) {
    const z = pond.z0 + 1.2 + i * 2.6;
    const x = rng.range(-1.2, 1.2);
    stones.box(x - 0.8, 0, z - 0.8, x + 0.8, 0.24, z + 0.8);
  }
  zone.meshes.push(stones.finish());

  // cherry trees around the pond
  for (let i = 0; i < 9; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(16, 32);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    zone.billboards.push({ sprite: 'cherry', x, y: 0, z, w: rng.range(4.4, 5.4), h: rng.range(5.2, 6.2) });
  }

  // bamboo perimeter wall
  const bamboo = new MeshBuilder('planks');
  for (const [x0, z0, x1, z1] of [
    [-B, -B, B, -B + 1],
    [-B, B - 1, B, B],
    [-B, -B, -B + 1, B],
    [B - 1, -B, B, B],
  ]) {
    bamboo.box(x0, 0, z0, x1, 2.2, z1);
    addCollider(zone, x0, z0, x1, z1);
  }
  zone.meshes.push(bamboo.finish());

  // stone lanterns
  for (let i = 0; i < 4; i++) {
    const x = rng.range(-30, 30);
    const z = rng.range(-30, 30);
    if (x > pond.x0 - 2 && x < pond.x1 + 2 && z > pond.z0 - 2 && z < pond.z1 + 2) continue;
    const b = new MeshBuilder('stone');
    b.box(x - 0.4, 0, z - 0.4, x + 0.4, 1.4, z + 0.4);
    b.box(x - 0.55, 1.4, z - 0.55, x + 0.55, 1.7, z + 0.55);
    zone.meshes.push(b.finish());
    zone.billboards.push({ sprite: 'lantern', x, y: 1.2, z, w: 1.2, h: 1.4 });
  }

  // the gate beyond the pond, and a well in a corner
  buildArch(zone, 0, 24, 'z', rng);
  buildWell(zone, -28, -30, rng);

  // koi in the pond
  for (let i = 0; i < 5; i++) {
    zone.entities.push({
      type: 'koi', x: rng.range(pond.x0 + 2, pond.x1 - 2), z: rng.range(pond.z0 + 2, pond.z1 - 2),
      y: 0.05, dir: rng.range(0, Math.PI * 2), speed: rng.range(0.4, 1.1),
      cx: 0, cz: 10, orbit: rng.range(2, 8),
    });
  }

  zone.spawn = { x: 0, z: -12, yaw: Math.PI }; // face +Z, toward the pond
  return zone;
}
