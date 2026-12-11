/* LSDR-Web — "the field": open grass, scattered trees, poles, boulders,
 * distant hills, deer. The freestanding door stands wherever it wants. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, buildWell, buildDoor } from './common.js';

export function genField(rng) {
  const zone = baseZone('field', rng);
  zone.name = 'the field';
  zone.footstep = 'grass';
  const B = 100;
  zone.bounds = { x0: -B, z0: -B, x1: B, z1: B };
  zone.fogNear = 25;
  zone.fogFar = 88;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.3, 0.9) });

  zone.meshes.push(...buildGround(-B, -B, B, B, 0, 'grass', 8, 8));

  // trees
  for (let i = 0; i < 30; i++) {
    const x = rng.range(-88, 88);
    const z = rng.range(-88, 88);
    if (Math.hypot(x, z) < 14) continue;
    zone.billboards.push({
      sprite: rng.chance(0.2) ? 'cherry' : 'tree',
      x, y: 0, z,
      w: rng.range(3.2, 4.6), h: rng.range(4.0, 5.6),
    });
  }

  // telephone poles in a line
  const poles = new MeshBuilder('planks');
  for (let i = -2; i <= 2; i++) {
    const z = i * 18;
    poles.box(22, 0, z - 0.15, 22.35, 6.2, z + 0.15);
    poles.box(21.3, 5.4, z - 0.1, 23.05, 5.7, z + 0.1);
    addCollider(zone, 22, z - 0.2, 22.35, z + 0.2);
  }
  zone.meshes.push(poles.finish());

  // boulders
  for (let i = 0; i < 3; i++) {
    const x = rng.range(-70, 70);
    const z = rng.range(-70, 70);
    if (Math.hypot(x, z) < 16) continue;
    const b = new MeshBuilder('stone');
    const s = rng.range(1.6, 2.6);
    b.box(x - s, 0, z - s * 0.7, x + s, s * rng.range(0.8, 1.4), z + s * 0.7);
    addCollider(zone, x - s, z - s * 0.7, x + s, z + s * 0.7);
    zone.meshes.push(b.finish());
  }

  // distant hills ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng.range(-0.2, 0.2);
    zone.billboards.push({
      sprite: 'hills', x: Math.cos(a) * 84, y: 0, z: Math.sin(a) * 84,
      w: rng.range(24, 34), h: rng.range(13, 18),
    });
  }

  // links: the freestanding door, and a well
  buildDoor(zone, rng.range(-20, 20), rng.range(30, 44), 'z', rng);
  buildWell(zone, -46, rng.range(-20, 20), rng);

  // deer
  for (let i = 0; i < 4; i++) {
    zone.entities.push({
      type: 'deer', x: rng.range(-60, 60), z: rng.range(-60, 60), y: 0,
      dir: rng.range(0, Math.PI * 2),
    });
  }

  zone.spawn = { x: 0, z: 0, yaw: rng.range(0, Math.PI * 2) };
  return zone;
}
