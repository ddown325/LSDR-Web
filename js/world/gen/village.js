/* LSDR-Web — "the village": streets, houses, lanterns, a well,
 * floating faces and gates in the perimeter wall. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, buildWell, buildArch, addLantern } from './common.js';

export function genVillage(rng) {
  const zone = baseZone('village', rng);
  zone.name = 'the village';
  zone.footstep = 'gravel';
  const B = 48;
  zone.bounds = { x0: -B, z0: -B, x1: B, z1: B };
  zone.fogNear = 18;
  zone.fogFar = 64;
  zone.sky = makeSky(rng, { sun: true, sunElev: rng.range(0.35, 0.8) });

  // tiled ground
  zone.meshes.push(...buildGround(-B, -B, B, B, 0, 'tiles', 6, 12));

  // perimeter wall with two gates
  const wallB = new MeshBuilder('plaster');
  for (const [x0, z0, x1, z1] of [
    [-B, -B, B, -B + 1],
    [-B, B - 1, B, B],
    [-B, -B, -B + 1, B],
    [B - 1, -B, B, B],
  ]) {
    wallB.box(x0, 0, z0, x1, 2.6, z1);
    addCollider(zone, x0, z0, x1, z1);
  }
  zone.meshes.push(wallB.finish());

  // houses on both sides of the cross streets
  const houseWallTex = rng.pick(['plaster', 'brick', 'planks', 'paperwall']);
  const positions = [];
  for (const gx of [-32, -16, 16, 32]) {
    for (const gz of [-32, -16, 16, 32]) {
      positions.push([gx, gz]);
    }
  }
  for (const [gx, gz] of positions) {
    const walls = new MeshBuilder(houseWallTex);
    const roof = new MeshBuilder('roof');
    const w = 5.6;
    const d = 4.6;
    const h = 3.0;
    walls.box(gx - w / 2, 0, gz - d / 2, gx + w / 2, h, gz + d / 2);
    roof.box(gx - w / 2 - 0.4, h, gz - d / 2 - 0.4, gx + w / 2 + 0.4, h + 0.9, gz + d / 2 + 0.4);
    addCollider(zone, gx - w / 2, gz - d / 2, gx + w / 2, gz + d / 2);
    zone.meshes.push(walls.finish());
    zone.meshes.push(roof.finish());

    // a door on the street-facing side; some doors are links
    const sideX = Math.abs(gx) > Math.abs(gz);
    if (rng.chance(0.6)) {
      const door = new MeshBuilder('door');
      const dx = sideX ? gx - Math.sign(gx) * (w / 2 + 0.02) : gx;
      const dz = sideX ? gz : gz - Math.sign(gz) * (d / 2 + 0.02);
      if (sideX) {
        door.quad(
          [dx, 0, dz - 0.9], [dx, 0, dz + 0.9], [dx, 2.4, dz + 0.9], [dx, 2.4, dz - 0.9],
          [Math.sign(gx) * -1, 0, 0],
        );
      } else {
        door.quad(
          [dx - 0.9, 0, dz], [dx + 0.9, 0, dz], [dx + 0.9, 2.4, dz], [dx - 0.9, 2.4, dz],
          [0, 0, Math.sign(gz) * -1],
        );
      }
      zone.meshes.push(door.finish());
      if (rng.chance(0.7)) addLink(zone, dx, dz, 1.8, 1.8, null, 'a door');
    }
  }

  // lanterns along the two streets
  for (let k = -36; k <= 36; k += 12) {
    addLantern(zone, k, -6.5);
    addLantern(zone, k, 6.5);
    addLantern(zone, -6.5, k);
    addLantern(zone, 6.5, k);
  }

  // the well in the plaza corner
  buildWell(zone, 10, 10, rng);

  // gates at both ends of the main street
  buildArch(zone, 0, -B + 1.5, 'z', rng);
  buildArch(zone, 0, B - 1.5, 'z', rng);

  // entities
  zone.entities.push({ type: 'walker', x: 0, z: -20, y: 0, dir: rng.range(0, Math.PI * 2) });
  if (rng.chance(0.5)) {
    zone.entities.push({
      type: 'face', x: -18 + rng.range(-4, 4), z: -18 + rng.range(-4, 4), y: 3.4,
      bob: rng.range(0, 6),
    });
  }
  if (rng.chance(0.35)) {
    zone.entities.push({ type: 'shadow', x: 30, z: 30, y: 0, dir: 0 });
  }

  zone.spawn = { x: 0, z: 0, yaw: rng.range(0, Math.PI * 2) };
  return zone;
}
