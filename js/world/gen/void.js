/* LSDR-Web — "the void": no ground, floating slabs among the stars,
 * a ring of stepping-stone platforms around a glyph monolith, crystal
 * shards, a stair that climbs to a hanging door, drifting faces. */

import { MeshBuilder } from '../mesh.js';
import { baseZone, makeSky, addLink, addPlatform } from './common.js';

export function genVoid(rng) {
  const zone = baseZone('void', rng);
  zone.name = 'the void';
  zone.footstep = 'stone';
  zone.bounds = { x0: -40, z0: -40, x1: 40, z1: 40 };
  zone.fogNear = 6;
  zone.fogFar = 58;
  zone.sky = makeSky(rng, { stars: 1.0, sun: false, starBright: 1 });
  zone.skyColors = [[8, 10, 24], [30, 34, 56]]; // deep space, not the day sky
  zone.spaceFill = [6, 8, 16]; // below the horizon, space — not fog
  zone.groundY = 0;
  zone.void = true; // falling here means drifting (player.js)

  const slabTexs = ['stone', 'checks', 'glyphs', 'eyes'];

  // the spawn slab, always at the center
  const home = new MeshBuilder(rng.pick(slabTexs));
  home.box(-4, -0.8, -4, 4, 0, 4);
  zone.meshes.push(home.finish());
  addPlatform(zone, -4, -4, 4, 4, 0);

  // the monolith at the heart of a stepping-stone ring
  const mono = new MeshBuilder('glyphs');
  mono.cylinder(0, 0, 1.1, 0, 6.5, 4);
  mono.box(-1.5, 6.5, -1.5, 1.5, 6.9, 1.5);
  mono.pyramid(-1.5, -1.5, 1.5, 1.5, 6.9, 8.1, { base: false });
  zone.meshes.push(mono.finish());
  // a ring of small slabs around it, close enough to hop
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 6.5;
    const w = 1.9;
    const b = new MeshBuilder(rng.pick(slabTexs));
    b.box(Math.cos(a) * r - w / 2, -0.4, Math.sin(a) * r - w / 2, Math.cos(a) * r + w / 2, 0, Math.sin(a) * r + w / 2);
    zone.meshes.push(b.finish());
    addPlatform(zone, Math.cos(a) * r - w / 2, Math.sin(a) * r - w / 2, Math.cos(a) * r + w / 2, Math.sin(a) * r + w / 2, 0);
  }

  // floating slabs farther out
  for (let i = 0; i < 11; i++) {
    const x = rng.range(-34, 34);
    const z = rng.range(-34, 34);
    if (Math.hypot(x, z) < 12) continue; // keep the home slab clear
    const w = rng.range(4, 7);
    const d = rng.range(4, 7);
    const top = rng.range(0.5, 8);
    const b = new MeshBuilder(rng.pick(slabTexs));
    b.box(x - w / 2, top - 0.8, z - d / 2, x + w / 2, top, z + d / 2);
    zone.meshes.push(b.finish());
    addPlatform(zone, x - w / 2, z - d / 2, x + w / 2, z + d / 2, top);
  }

  // crystal shards: floating pyramids with glows
  for (let i = 0; i < 5; i++) {
    const x = rng.range(-30, 30);
    const z = rng.range(-30, 30);
    if (Math.hypot(x, z) < 10) continue;
    const y = rng.range(2.5, 9);
    const s = rng.range(0.8, 1.8);
    const b = new MeshBuilder(rng.pick(['checks', 'eyes', 'waves']));
    b.pyramid(x - s, z - s, x + s, z + s, y, y + s * 1.9, { base: false });
    zone.meshes.push(b.finish());
    zone.billboards.push({ sprite: 'glow', x, y: y + s, z, w: 1.6, h: 1.6 });
  }

  // the stair: stepping slabs climbing toward a hanging door
  const stairTex = rng.pick(slabTexs);
  const sx = rng.range(-1, 1) * 20 + rng.range(-4, 4);
  const sz = -22 + rng.range(-4, 4);
  for (let i = 0; i < 7; i++) {
    const x = sx + i * 1.6;
    const z = sz + i * 1.2;
    const y = 0.6 + i * 0.85;
    const b = new MeshBuilder(stairTex);
    b.box(x - 1.1, y - 0.5, z - 1.1, x + 1.1, y, z + 1.1);
    zone.meshes.push(b.finish());
    addPlatform(zone, x - 1.1, z - 1.1, x + 1.1, z + 1.1, y);
    if (i === 6) {
      // the door floats at the top of the stair
      const topY = y + 0.0;
      const frame = new MeshBuilder('planks');
      const door = new MeshBuilder('door');
      const dz = z + 1.2;
      frame.box(x - 1.7, topY, dz - 0.18, x - 1.35, topY + 2.6, dz + 0.18);
      frame.box(x + 1.35, topY, dz - 0.18, x + 1.7, topY + 2.6, dz + 0.18);
      frame.box(x - 1.7, topY + 2.6, dz - 0.18, x + 1.7, topY + 3.0, dz + 0.18);
      door.quad([x - 1.35, topY, dz], [x + 1.35, topY, dz], [x + 1.35, topY + 2.6, dz], [x - 1.35, topY + 2.6, dz], [0, 0, 1]);
      zone.meshes.push(frame.finish());
      zone.meshes.push(door.finish());
      zone.billboards.push({ sprite: 'glow', x, y: topY + 1.2, z: dz, w: 2.0, h: 2.0 });
      zone.links.push({ x0: x - 1.4, z0: dz - 1, x1: x + 1.4, z1: dz + 1, target: null, label: 'the high door', x, z: dz });
    }
  }

  // a great eye wall standing in the distance
  const eyeWall = new MeshBuilder('eyes');
  const ewx = rng.range(-30, 30);
  const ewz = rng.range(24, 34);
  eyeWall.box(ewx - 5, 0, ewz - 0.6, ewx + 5, 7.5, ewz + 0.6);
  zone.meshes.push(eyeWall.finish());

  // glowing door frames hanging near some slabs
  for (let i = 0; i < 3; i++) {
    const p = zone.platforms[1 + i * 3];
    if (!p || p.top > 6) break;
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    const alongX = rng.chance(0.5);
    const door = new MeshBuilder('door');
    const frame = new MeshBuilder('planks');
    const w = 0.35;
    const edge = alongX ? p.x1 : p.z1;
    if (alongX) {
      frame.box(edge - w, p.top, cz - 2, edge + w, p.top + 0.35, cz - 2 + w);
      frame.box(edge - w, p.top, cz + 2 - w, edge + w, p.top + 0.35, cz + 2);
      frame.box(edge - w, p.top + 2.3, cz - 2, edge + w, p.top + 2.65, cz + 2);
      door.quad(
        [edge, p.top, cz - 2], [edge, p.top, cz + 2], [edge, p.top + 2.3, cz + 2], [edge, p.top + 2.3, cz - 2],
        [1, 0, 0],
      );
      zone.links.push({ x0: edge - 1.2, z0: cz - 2, x1: edge + 1.2, z1: cz + 2, target: null, label: 'the door', x: edge, z: cz });
    } else {
      frame.box(cx - 2, p.top, edge - w, cx - 2 + w, p.top + 0.35, edge + w);
      frame.box(cx + 2 - w, p.top, edge - w, cx + 2, p.top + 0.35, edge + w);
      frame.box(cx - 2, p.top + 2.3, edge - w, cx + 2, p.top + 2.65, edge + w);
      door.quad(
        [cx - 2, p.top, edge], [cx + 2, p.top, edge], [cx + 2, p.top + 2.3, edge], [cx - 2, p.top + 2.3, edge],
        [0, 0, 1],
      );
      zone.links.push({ x0: cx - 2, z0: edge - 1.2, x1: cx + 2, z1: edge + 1.2, target: null, label: 'the door', x: cx, z: edge });
    }
    zone.meshes.push(frame.finish());
    zone.meshes.push(door.finish());
    zone.billboards.push({ sprite: 'glow', x: alongX ? edge : cx, y: p.top + 1.1, z: alongX ? cz : edge, w: 2.2, h: 2.2 });
  }

  // drifting faces
  for (let i = 0; i < 8; i++) {
    const p = zone.platforms[rng.int(zone.platforms.length)];
    const cx = (p.x0 + p.x1) / 2;
    const cz = (p.z0 + p.z1) / 2;
    zone.entities.push({
      type: 'face', x: cx, z: cz, y: p.top + rng.range(1.5, 4),
      bob: rng.range(0, 6), orbit: rng.range(1.5, 5), speed: rng.range(0.1, 0.35),
    });
  }

  zone.spawn = { x: 0, z: 0, yaw: rng.range(0, Math.PI * 2) };
  zone.spawnPlatformTop = 0;
  return zone;
}
