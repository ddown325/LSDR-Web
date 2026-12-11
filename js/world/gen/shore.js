/* LSDR-Web — "the shore": sand, a sea that scrolls, palms, a boat,
 * a distant island, driftwood arch. Calm and warm. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink } from './common.js';

export function genShore(rng) {
  const zone = baseZone('shore', rng);
  zone.name = 'the shore';
  zone.footstep = 'sand';
  zone.bounds = { x0: -60, z0: -50, x1: 60, z1: 50 };
  zone.fogNear = 20;
  zone.fogFar = 90;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.15, 0.5) });

  // sand stops where the sea begins; a low boardwalk covers the seam
  zone.meshes.push(...buildGround(-60, -50, 8, 50, 0, 'sand', 8, 8));
  const walk = new MeshBuilder('planks');
  walk.box(8, 0, -50, 8.7, 0.14, 50);
  zone.meshes.push(walk.finish());

  // the sea: an animated water plane covering the eastern half
  const wb = new MeshBuilder('water');
  wb._anim = true;
  for (let x = 8.7; x < 60; x += 6) {
    for (let z = -50; z < 50; z += 6) {
      const fx = Math.min(x + 6, 60);
      const fz = Math.min(z + 6, 50);
      wb.quad([x, 0.02, z], [fx, 0.02, z], [fx, 0.02, fz], [x, 0.02, fz], [0, 1, 0]);
    }
  }
  const seaMesh = wb.finish();
  seaMesh.animated = true;
  zone.meshes.push(seaMesh);
  zone.waterMeshes = [seaMesh];

  // palms on the sand
  for (let i = 0; i < 8; i++) {
    const x = rng.range(-54, 2);
    const z = rng.range(-44, 44);
    zone.billboards.push({ sprite: 'palm', x, y: 0, z, w: rng.range(3.6, 5), h: rng.range(4.4, 6) });
  }

  // a beached boat (a link)
  const boat = new MeshBuilder('planks');
  boat.box(-2 + 14, 0, -22 - 1, 2 + 14, 1.1, -22 + 1);
  zone.meshes.push(boat.finish());
  zone.billboards.push({ sprite: 'boat', x: 14, y: 0.9, z: -22, w: 3.2, h: 2.2 });
  zone.billboards.push({ sprite: 'glow', x: 14, y: 1.2, z: -22, w: 2.0, h: 2.0 });
  addLink(zone, 14, -22, 3.4, 3.4, 'garden', 'the boat');

  // driftwood arch (a link) and a lone door
  const arch = new MeshBuilder('planks');
  arch.box(-31.2, 0, 28 - 0.4, -30.4, 3.2, 28 + 0.4);
  arch.box(-29.2, 0, 28 - 0.4, -28.4, 3.2, 28 + 0.4);
  arch.box(-31.2, 3.2, 28 - 0.4, -28.4, 3.8, 28 + 0.4);
  zone.meshes.push(arch.finish());
  addLink(zone, -30, 28, 4.4, 2.4, 'field', 'the driftwood');

  // the distant island
  zone.billboards.push({ sprite: 'island', x: 34, y: 0, z: 34, w: 22, h: 11 });

  // evening lanterns near the boat
  zone.billboards.push({ sprite: 'lantern', x: 11, y: 0.5, z: -25, w: 1.0, h: 1.2 });
  zone.billboards.push({ sprite: 'lantern', x: 17, y: 0.5, z: -19, w: 1.0, h: 1.2 });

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
