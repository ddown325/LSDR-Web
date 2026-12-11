/* LSDR-Web — "the village": stone streets, plaster houses with pitched
 * roofs and lit windows, fences, wells, torii gates in the wall, and
 * floating faces over the rooftops. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, buildWell, buildArch, addLantern, buildFence, buildPavilion } from './common.js';

/** One house: varied size, wall material, pitched roof, chimney,
 *  lit windows on the street-facing side, a door that may link. */
function buildHouse(zone, gx, gz, rng) {
  const wallTex = rng.pick(['plaster', 'brick', 'planks', 'paperwall']);
  const roofTex = rng.chance(0.3) ? 'thatch' : 'roof';
  const w = rng.range(4.6, 6.4);
  const d = rng.range(4.0, 5.4);
  const h = rng.range(2.8, 3.4);
  const twoStory = rng.chance(0.22);

  const walls = new MeshBuilder(wallTex);
  walls.box(gx - w / 2, 0, gz - d / 2, gx + w / 2, twoStory ? h + 2.6 : h, gz + d / 2);
  addCollider(zone, gx - w / 2, gz - d / 2, gx + w / 2, gz + d / 2);

  // upper storey slightly inset (a second-wall band, cheap depth cue)
  if (twoStory) {
    const upper = new MeshBuilder(rng.chance(0.5) ? 'planks' : 'paperwall');
    upper.box(gx - w / 2 + 0.25, h, gz - d / 2 + 0.25, gx + w / 2 - 0.25, h + 2.6, gz + d / 2 - 0.25, { skipBottom: false });
    zone.meshes.push(upper.finish());
  }

  // pitched roof along the longer axis
  const roof = new MeshBuilder(roofTex);
  const eave = twoStory ? h + 2.6 : h;
  const apex = 0.9 + rng.range(0, 0.5);
  roof.gableRoof(gx - w / 2, gz - d / 2, gx + w / 2, gz + d / 2, eave, apex, w >= d ? 'x' : 'z', 0.45);
  zone.meshes.push(roof.finish());

  // chimney on some
  if (rng.chance(0.3)) {
    const ch = new MeshBuilder('brick');
    const cx = gx + rng.range(-w / 4, w / 4);
    const cz = gz + rng.range(-d / 4, d / 4);
    ch.box(cx - 0.35, eave - 0.3, cz - 0.35, cx + 0.35, eave + 1.15, cz + 0.35);
    zone.meshes.push(ch.finish());
  }

  // lit windows: shallow boxes protruding from the street-facing side
  const sideX = Math.abs(gx) > Math.abs(gz);
  const win = new MeshBuilder('paperwall');
  const baseY = twoStory ? [1.1, h + 1.2] : [1.15];
  for (const wy of baseY) {
    if (sideX) {
      const dir = -Math.sign(gx);
      const wx = gx + dir * (w / 2);
      win.box(wx + (dir > 0 ? 0 : -0.08), wy, gz - d / 3 - 0.5, wx + (dir > 0 ? 0.08 : 0), wy + 1.0, gz - d / 3 + 0.5);
      win.box(wx + (dir > 0 ? 0 : -0.08), wy, gz + d / 3 - 0.5, wx + (dir > 0 ? 0.08 : 0), wy + 1.0, gz + d / 3 + 0.5);
    } else {
      const dir = -Math.sign(gz);
      const wz = gz + dir * (d / 2);
      win.box(gx - w / 3 - 0.5, wy, wz + (dir > 0 ? 0 : -0.08), gx - w / 3 + 0.5, wy + 1.0, wz + (dir > 0 ? 0.08 : 0));
      win.box(gx + w / 3 - 0.5, wy, wz + (dir > 0 ? 0 : -0.08), gx + w / 3 + 0.5, wy + 1.0, wz + (dir > 0 ? 0.08 : 0));
    }
  }
  zone.meshes.push(win.finish());

  // door on the street-facing side; some doors are links
  if (rng.chance(0.65)) {
    const door = new MeshBuilder('door');
    const frame = new MeshBuilder('planks');
    const dx = sideX ? gx - Math.sign(gx) * (w / 2 + 0.02) : gx;
    const dz = sideX ? gz : gz - Math.sign(gz) * (d / 2 + 0.02);
    if (sideX) {
      door.quad(
        [dx, 0, dz - 0.9], [dx, 0, dz + 0.9], [dx, 2.4, dz + 0.9], [dx, 2.4, dz - 0.9],
        [Math.sign(gx) * -1, 0, 0],
      );
      frame.box(dx - 0.1, 0, dz - 1.05, dx + 0.1, 2.5, dz - 0.9);
      frame.box(dx - 0.1, 0, dz + 0.9, dx + 0.1, 2.5, dz + 1.05);
    } else {
      door.quad(
        [dx - 0.9, 0, dz], [dx + 0.9, 0, dz], [dx + 0.9, 2.4, dz], [dx - 0.9, 2.4, dz],
        [0, 0, Math.sign(gz) * -1],
      );
      frame.box(dx - 1.05, 0, dz - 0.1, dx - 0.9, 2.5, dz + 0.1);
      frame.box(dx + 0.9, 0, dz - 0.1, dx + 1.05, 2.5, dz + 0.1);
    }
    zone.meshes.push(door.finish());
    zone.meshes.push(frame.finish());
    if (rng.chance(0.7)) addLink(zone, dx, dz, 1.8, 1.8, null, 'a door');
  }
}

export function genVillage(rng) {
  const zone = baseZone('village', rng);
  zone.name = 'the village';
  zone.footstep = 'gravel';
  const B = 48;
  const ST = 3.4; // street half-width
  zone.bounds = { x0: -B, z0: -B, x1: B, z1: B };
  zone.fogNear = 18;
  zone.fogFar = 64;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.35, 0.8) });

  // streets are stepping-stone paths, the blocks are tiled
  zone.meshes.push(...buildGround(-ST, -B, ST, B, 0, 'path', 6, 12));
  zone.meshes.push(...buildGround(-B, -ST, B, ST, 0, 'path', 6, 12));
  for (const [qx0, qz0, qx1, qz1] of [
    [-B, -B, -ST, -ST], [ST, -B, B, -ST],
    [-B, ST, -ST, B], [ST, ST, B, B],
  ]) {
    zone.meshes.push(...buildGround(qx0, qz0, qx1, qz1, 0, 'tiles', 6, 12));
  }

  // perimeter wall with gate openings on the main street (z axis)
  const wallTex = rng.pick(['plaster', 'stone']);
  const wallB = new MeshBuilder(wallTex);
  for (const [x0, z0, x1, z1] of [
    [-B, -B, -ST - 1.2, -B + 1], [ST + 1.2, -B, B, -B + 1],
    [-B, B - 1, -ST - 1.2, B], [ST + 1.2, B - 1, B, B],
    [-B, -B + 1, -B + 1, B - 1],
    [B - 1, -B + 1, B, B - 1],
  ]) {
    wallB.box(x0, 0, z0, x1, 2.6, z1);
    addCollider(zone, x0, z0, x1, z1);
  }
  zone.meshes.push(wallB.finish());

  // torii gates where the street leaves the village
  buildArch(zone, 0, -B + 0.5, 'z', rng);
  buildArch(zone, 0, B - 0.5, 'z', rng);

  // houses on the blocks beside the streets
  for (const gx of [-32, -16, 16, 32]) {
    for (const gz of [-32, -16, 16, 32]) {
      buildHouse(zone, gx, gz, rng);
    }
  }

  // fenced yards and garden pavilion in one corner block
  buildFence(zone, 6, 10, 6, 26, 'planks');
  buildFence(zone, 6, 26, 26, 26, 'planks');
  buildPavilion(zone, 16, 18, 5, 4.4, rng);
  addLink(zone, 16, 18, 2.4, 2.4, 'garden', 'the pavilion');

  // crates and a barrel in the yard
  const crates = new MeshBuilder('planks');
  crates.box(20.6, 0, 15.2, 21.8, 1.1, 16.4);
  crates.box(21.0, 1.1, 15.6, 22.2, 2.2, 16.8);
  crates.cylinder(24, 16, 0.55, 0, 1.35, 8, { cap: true });
  zone.meshes.push(crates.finish());
  addCollider(zone, 20.6, 15.2, 22.2, 16.8);

  // stone lanterns along both streets
  for (let k = -36; k <= 36; k += 12) {
    if (Math.abs(k) < 6) continue;
    addLantern(zone, k, -ST - 1.2);
    addLantern(zone, k, ST + 1.2);
    addLantern(zone, -ST - 1.2, k);
    addLantern(zone, ST + 1.2, k);
  }

  // the well off the plaza crossing
  buildWell(zone, 10, 10, rng);

  // a freestanding door in a quiet corner
  const doorB = new MeshBuilder('planks');
  const doorT = new MeshBuilder('door');
  doorB.box(-33, 0, 30 - 0.4, -32.6, 2.6, 30 + 0.4);
  doorB.box(-30.4, 0, 30 - 0.4, -30, 2.6, 30 + 0.4);
  doorB.box(-33, 2.6, 30 - 0.4, -30, 3.0, 30 + 0.4);
  doorT.quad([-32.9, 0, 30], [-30.5, 0, 30], [-30.5, 2.6, 30], [-32.9, 2.6, 30], [0, 0, 1]);
  zone.meshes.push(doorB.finish());
  zone.meshes.push(doorT.finish());
  addLink(zone, -31.7, 30, 2.2, 2.0, 'field', 'the corner door');

  // market stalls along the main street
  for (const [sx, sz] of [[-4.6, -14], [4.6, -6], [-4.6, 2], [4.6, 10], [-4.6, 18]]) {
    const counter = new MeshBuilder('planks');
    counter.box(sx - 1.3, 0, sz - 0.9, sx + 1.3, 1.0, sz + 0.9);
    // goods on the counter
    counter.box(sx - 0.9, 1.0, sz - 0.5, sx + 0.1, 1.35, sz + 0.3);
    zone.meshes.push(counter.finish());
    const canopy = new MeshBuilder('thatch');
    canopy.gableRoof(sx - 1.6, sz - 1.2, sx + 1.6, sz + 1.2, 2.1, 0.55, 'x', 0.2);
    zone.meshes.push(canopy.finish());
    const posts = new MeshBuilder('bark');
    for (const [px2, pz2] of [[sx - 1.4, sz - 1.0], [sx + 1.4, sz - 1.0], [sx - 1.4, sz + 1.0], [sx + 1.4, sz + 1.0]]) {
      posts.cylinder(px2, pz2, 0.08, 0, 2.1, 5);
    }
    zone.meshes.push(posts.finish());
    addCollider(zone, sx - 1.4, sz - 1.0, sx + 1.4, sz + 1.0);
  }

  // entities
  zone.entities.push({ type: 'walker', x: 0, z: -20, y: 0, dir: rng.range(0, Math.PI * 2) });
  if (rng.chance(0.6)) {
    zone.entities.push({ type: 'walker', x: rng.range(-2, 2), z: rng.range(-8, 8), y: 0, dir: rng.range(0, Math.PI * 2) });
  }
  if (rng.chance(0.5)) {
    zone.entities.push({ type: 'walker', x: -16, z: 0, y: 0, dir: rng.range(0, Math.PI * 2) });
  }
  if (rng.chance(0.5)) {
    zone.entities.push({
      type: 'face', x: -18 + rng.range(-4, 4), z: -18 + rng.range(-4, 4), y: 3.4,
      bob: rng.range(0, 6),
    });
  }
  if (rng.chance(0.35)) {
    zone.entities.push({ type: 'shadow', x: 30, z: 30, y: 0, dir: 0 });
  }

  // spawn looking down a street toward one of the torii gates
  zone.spawn = { x: rng.range(-1, 1), z: rng.range(-1, 1), yaw: rng.chance(0.5) ? 0 : Math.PI };
  return zone;
}
