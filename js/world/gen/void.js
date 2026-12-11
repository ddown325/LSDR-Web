/* LSDR-Web — "the void": no ground, floating slabs among the stars,
 * drifting faces, glowing door frames hanging in nothing. */

import { MeshBuilder } from '../mesh.js';
import { baseZone, makeSky, addLink } from './common.js';

export function genVoid(rng) {
  const zone = baseZone('void', rng);
  zone.name = 'the void';
  zone.footstep = 'stone';
  zone.bounds = { x0: -40, z0: -40, x1: 40, z1: 40 };
  zone.fogNear = 6;
  zone.fogFar = 58;
  zone.sky = makeSky(rng, { stars: 1.0, sun: false, starBright: 1 });
  zone.spaceFill = [10, 10, 18]; // below the horizon, space — not fog
  zone.groundY = 0;

  const slabTexs = ['stone', 'checks', 'glyphs', 'eyes'];

  // the spawn slab, always at the center
  const home = new MeshBuilder(rng.pick(slabTexs));
  home.box(-4, -0.8, -4, 4, 0, 4);
  zone.meshes.push(home.finish());
  zone.platforms.push({ x0: -4, z0: -4, x1: 4, z1: 4, top: 0 });

  // floating slabs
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
    zone.platforms.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, top });
  }

  // glowing door frames hanging near some slabs
  for (let i = 0; i < 3; i++) {
    const p = zone.platforms[1 + i * 3];
    if (!p) break;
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
  for (let i = 0; i < 6; i++) {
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
