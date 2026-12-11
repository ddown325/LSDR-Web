/* LSDR-Web — "the field": a dirt lane between fenced meadows, crop
 * rows, haystacks, a scarecrow watching the deer, telephone poles
 * marching to the hills, and the freestanding door wherever it wants. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, buildWell, buildDoor, buildFence, buildMonolith } from './common.js';

export function genField(rng) {
  const zone = baseZone('field', rng);
  zone.name = 'the field';
  zone.footstep = 'grass';
  const B = 100;
  const LANE = 2.6; // lane half-width
  zone.bounds = { x0: -B, z0: -B, x1: B, z1: B };
  zone.fogNear = 25;
  zone.fogFar = 88;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.3, 0.9) });

  // the lane cuts the field in two; meadows either side
  zone.meshes.push(...buildGround(-LANE, -B, LANE, B, 0, 'path', 8, 8));
  zone.meshes.push(...buildGround(-B, -B, -LANE, B, 0, 'grass', 8, 8));
  zone.meshes.push(...buildGround(LANE, -B, B, B, 0, 'grass', 8, 8));

  // fences along the lane with gaps
  buildFence(zone, -LANE - 0.5, -70, -LANE - 0.5, -30, 'planks');
  buildFence(zone, -LANE - 0.5, -10, -LANE - 0.5, 30, 'planks');
  buildFence(zone, LANE + 0.5, -60, LANE + 0.5, -20, 'planks');
  buildFence(zone, LANE + 0.5, 0, LANE + 0.5, 40, 'planks');

  // crop rows in one meadow (thin ridges of tall grass)
  const crops = new MeshBuilder('grass');
  for (let row = 0; row < 6; row++) {
    const z = 30 + row * 3.1;
    crops.box(-70, 0, z - 0.5, 20, 0.75 + rng.range(0, 0.4), z + 0.5);
  }
  zone.meshes.push(crops.finish());

  // haystacks with thatch caps
  const hay = new MeshBuilder('thatch');
  const spots = [];
  for (let i = 0; i < 4; i++) {
    const x = rng.range(-90, -40);
    const z = rng.range(-80, 60);
    if (Math.abs(x) < LANE + 4) continue;
    spots.push([x, z]);
    hay.cylinder(x, z, 1.6 + rng.range(0, 0.5), 0, 1.7, 8);
  }
  zone.meshes.push(hay.finish());
  for (const [x, z] of spots) addCollider(zone, x - 1.7, z - 1.7, x + 1.7, z + 1.7);

  // the scarecrow: a cross of planks, straw head, watching the lane
  const sc = new MeshBuilder('planks');
  sc.box(-30, 0, 0, -29.7, 2.6, 0.3);
  sc.box(-31.4, 1.9, -0.15, -28.3, 2.2, 0.45);
  zone.meshes.push(sc.finish());
  zone.entities.push({ type: 'face', x: -30, z: 0.5, y: 2.55, bob: 0.5 });
  addCollider(zone, -30.4, -0.5, -29.4, 0.5);

  // telephone poles in a line beside the lane
  const poles = new MeshBuilder('bark');
  for (let i = -2; i <= 2; i++) {
    const z = i * 18;
    poles.cylinder(22, z, 0.22, 0, 6.2, 6);
    poles.box(21.3, 5.4, z - 0.1, 23.05, 5.7, z + 0.1);
    addCollider(zone, 21.9, z - 0.35, 22.5, z + 0.35);
  }
  zone.meshes.push(poles.finish());

  // boulders and one standing stone
  for (let i = 0; i < 4; i++) {
    const x = rng.range(-70, 70);
    const z = rng.range(-70, 70);
    if (Math.abs(x) < LANE + 3) continue;
    if (Math.hypot(x, z) < 16) continue;
    const b = new MeshBuilder('stone');
    const s = rng.range(1.6, 2.6);
    b.box(x - s, 0, z - s * 0.7, x + s, s * rng.range(0.8, 1.4), z + s * 0.7);
    addCollider(zone, x - s, z - s * 0.7, x + s, z + s * 0.7);
    zone.meshes.push(b.finish());
  }
  buildMonolith(zone, -62, rng.range(-40, 40), 3.4, 1.6, 'glyphs', rng);

  // distant hills ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng.range(-0.2, 0.2);
    zone.billboards.push({
      sprite: 'hills', x: Math.cos(a) * 84, y: 0, z: Math.sin(a) * 84,
      w: rng.range(24, 34), h: rng.range(13, 18),
    });
  }

  // trees
  for (let i = 0; i < 30; i++) {
    const x = rng.range(-88, 88);
    const z = rng.range(-88, 88);
    if (Math.abs(x) < LANE + 3) continue;
    if (Math.hypot(x, z) < 14) continue;
    zone.billboards.push({
      sprite: rng.chance(0.2) ? 'cherry' : 'tree',
      x, y: 0, z,
      w: rng.range(3.2, 4.6), h: rng.range(4.0, 5.6),
    });
  }

  // links: the freestanding door, and a well on the lane
  buildDoor(zone, 0, rng.range(30, 44), 'z', rng);
  buildWell(zone, -46, rng.range(-20, 20), rng);

  // deer
  for (let i = 0; i < 4; i++) {
    zone.entities.push({
      type: 'deer', x: rng.range(-60, 60), z: rng.range(-60, 60), y: 0,
      dir: rng.range(0, Math.PI * 2),
    });
  }

  // spawn on the lane, looking along it (the door stands somewhere ahead)
  zone.spawn = { x: rng.range(-1, 1), z: rng.range(-2, 2), yaw: rng.chance(0.5) ? 0 : Math.PI };
  return zone;
}
