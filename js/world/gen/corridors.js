/* LSDR-Web — "the corridors": a maze of paper-walled passages with a
 * tatami floor, dark beams across the ceiling, hanging scrolls, low
 * tables with cushions, wall lanterns and doors that go elsewhere. */

import { MeshBuilder, buildGround } from '../mesh.js';
import { baseZone, makeSky, addCollider, addLink, addLantern } from './common.js';

const CELLS = 7;
const CELL = 8;

function cellCenter(i) {
  return (i - (CELLS - 1) / 2) * CELL;
}

export function genCorridors(rng) {
  const zone = baseZone('corridors', rng);
  zone.name = 'the corridors';
  zone.footstep = 'wood';
  const H = (CELLS * CELL) / 2; // 28
  zone.bounds = { x0: -H, z0: -H, x1: H, z1: H };
  zone.fogNear = 4;
  zone.fogFar = 26;
  zone.sky = makeSky(rng, { sun: false, stars: 0 }); // unseen behind the ceiling

  // floor + ceiling
  zone.meshes.push(...buildGround(-H, -H, H, H, 0, 'tatami', 4, 8));
  const ceil = new MeshBuilder('paperwall');
  for (let x = -H; x < H; x += 8) {
    for (let z = -H; z < H; z += 8) {
      ceil.quad([x, 3, z], [x + 8, 3, z], [x + 8, 3, z + 8], [x, 3, z + 8], [0, -1, 0]);
    }
  }
  zone.meshes.push(ceil.finish());

  // dark structural beams across the ceiling every cell
  const beams = new MeshBuilder('bark');
  for (let i = 0; i <= CELLS; i++) {
    const c = cellCenter(i) - CELL / 2;
    beams.box(-H, 2.72, c - 0.2, H, 3, c + 0.2);
    beams.box(c - 0.2, 2.72, -H, c + 0.2, 3, H);
  }
  zone.meshes.push(beams.finish());

  // outer walls
  const outer = new MeshBuilder(rng.chance(0.5) ? 'plaster' : 'paperwall');
  outer.box(-H, 0, -H, H, 3, -H + 0.5);
  outer.box(-H, 0, H - 0.5, H, 3, H);
  outer.box(-H, 0, -H, -H + 0.5, 3, H);
  outer.box(H - 0.5, 0, -H, H, 3, H);
  zone.meshes.push(outer.finish());
  addCollider(zone, -H, -H, H, -H + 0.5);
  addCollider(zone, -H, H - 0.5, H, H);
  addCollider(zone, -H, -H, -H + 0.5, H);
  addCollider(zone, H - 0.5, -H, H, H);

  // interior walls: start sealed, carve a randomized-DFS spanning tree,
  // then a few extra openings, then hang doors in some of those.
  const hWall = new Map(); // `${x},${z}`: wall between (x,z) and (x,z+1)
  const vWall = new Map(); // `${x},${z}`: wall between (x,z) and (x+1,z)
  for (let x = 0; x < CELLS - 1; x++) {
    for (let z = 0; z < CELLS; z++) vWall.set(`${x},${z}`, true);
  }
  for (let x = 0; x < CELLS; x++) {
    for (let z = 0; z < CELLS - 1; z++) hWall.set(`${x},${z}`, true);
  }

  const visited = new Set(['0,0']);
  const stack = [[0, 0]];
  while (stack.length) {
    const [cx, cz] = stack[stack.length - 1];
    const nbs = [];
    if (cz + 1 < CELLS && !visited.has(`${cx},${cz + 1}`)) nbs.push(['h', `${cx},${cz}`, cx, cz + 1]);
    if (cz - 1 >= 0 && !visited.has(`${cx},${cz - 1}`)) nbs.push(['h', `${cx},${cz - 1}`, cx, cz - 1]);
    if (cx + 1 < CELLS && !visited.has(`${cx + 1},${cz}`)) nbs.push(['v', `${cx},${cz}`, cx + 1, cz]);
    if (cx - 1 >= 0 && !visited.has(`${cx - 1},${cz}`)) nbs.push(['v', `${cx - 1},${cz}`, cx - 1, cz]);
    if (!nbs.length) {
      stack.pop();
      continue;
    }
    const [kind, key, nx, nz] = nbs[rng.int(nbs.length)];
    (kind === 'h' ? hWall : vWall).set(key, false);
    visited.add(`${nx},${nz}`);
    stack.push([nx, nz]);
  }

  // extra openings (loops); some of them become doors
  const remaining = [];
  for (const [key, on] of hWall) if (on) remaining.push(['h', key]);
  for (const [key, on] of vWall) if (on) remaining.push(['v', key]);
  rng.shuffle(remaining);
  const doorSpots = [];
  for (const [kind, key] of remaining.slice(0, 6)) {
    if (rng.chance(0.6)) doorSpots.push([kind, key]);
    else (kind === 'h' ? hWall : vWall).set(key, true); // re-seal
  }

  const wallTexs = ['paperwall', 'paperwall', 'plaster'];
  for (const [key, on] of hWall) {
    if (!on) continue;
    const [cx, cz] = key.split(',').map(Number);
    const x0 = cellCenter(cx) - CELL / 2;
    const x1 = cellCenter(cx) + CELL / 2;
    const z = cellCenter(cz) + CELL / 2;
    const b = new MeshBuilder(wallTexs[(cx + cz) % wallTexs.length]);
    b.box(x0, 0, z - 0.2, x1, 3, z + 0.2);
    zone.meshes.push(b.finish());
    addCollider(zone, x0, z - 0.25, x1, z + 0.25);
    // hanging scrolls on some walls (both faces, so whichever corridor
    // is open sees them)
    if (rng.chance(0.35)) {
      const sc = new MeshBuilder('glyphs');
      const sx = cellCenter(cx);
      sc.box(sx - 1.1, 0.7, z + 0.21, sx + 1.1, 2.5, z + 0.24);
      sc.box(sx - 1.1, 0.7, z - 0.24, sx + 1.1, 2.5, z - 0.21);
      zone.meshes.push(sc.finish());
    }
  }
  for (const [key, on] of vWall) {
    if (!on) continue;
    const [cx, cz] = key.split(',').map(Number);
    const z0 = cellCenter(cz) - CELL / 2;
    const z1 = cellCenter(cz) + CELL / 2;
    const x = cellCenter(cx) + CELL / 2;
    const b = new MeshBuilder(wallTexs[(cx + cz) % wallTexs.length]);
    b.box(x - 0.2, 0, z0, x + 0.2, 3, z1);
    zone.meshes.push(b.finish());
    addCollider(zone, x - 0.25, z0, x + 0.25, z1);
  }

  // doors inside openings (they are links), now with proper frames
  for (const [kind, key] of doorSpots) {
    const [cx, cz] = key.split(',').map(Number);
    const door = new MeshBuilder('door');
    const frame = new MeshBuilder('planks');
    if (kind === 'h') {
      const z = cellCenter(cz) + CELL / 2;
      const x = cellCenter(cx);
      door.quad([x - 0.9, 0, z], [x + 0.9, 0, z], [x + 0.9, 2.4, z], [x - 0.9, 2.4, z], [0, 0, 1]);
      frame.box(x - 1.05, 0, z - 0.08, x - 0.9, 2.55, z + 0.08);
      frame.box(x + 0.9, 0, z - 0.08, x + 1.05, 2.55, z + 0.08);
      frame.box(x - 1.05, 2.4, z - 0.08, x + 1.05, 2.55, z + 0.08);
      zone.links.push({ x0: x - 1, z0: z - 0.9, x1: x + 1, z1: z + 0.9, target: null, label: 'a door', x, z });
    } else {
      const x = cellCenter(cx) + CELL / 2;
      const z = cellCenter(cz);
      door.quad([x, 0, z - 0.9], [x, 0, z + 0.9], [x, 2.4, z + 0.9], [x, 2.4, z - 0.9], [1, 0, 0]);
      frame.box(x - 0.08, 0, z - 1.05, x + 0.08, 2.55, z - 0.9);
      frame.box(x - 0.08, 0, z + 0.9, x + 0.08, 2.55, z + 1.05);
      frame.box(x - 0.08, 2.4, z - 1.05, x + 0.08, 2.55, z + 1.05);
      zone.links.push({ x0: x - 0.9, z0: z - 1, x1: x + 0.9, z1: z + 1, target: null, label: 'a door', x, z });
    }
    zone.meshes.push(door.finish());
    zone.meshes.push(frame.finish());
  }

  // low tables with cushions in a few cells
  for (let i = 0; i < 4; i++) {
    const x = cellCenter(rng.int(CELLS));
    const z = cellCenter(rng.int(CELLS));
    if (x === 0 && z === 0) continue;
    const table = new MeshBuilder('planks');
    table.box(x - 1.1, 0.3, z - 0.7, x + 1.1, 0.44, z + 0.7);
    zone.meshes.push(table.finish());
    const cush = new MeshBuilder('checks');
    for (const [czx, czz] of [[x - 2, z], [x + 2, z]]) {
      cush.cylinder(czx, czz, 0.5, 0, 0.22, 8, { cap: true });
      addCollider(zone, czx - 0.5, czz - 0.5, czx + 0.5, czz + 0.5);
    }
    zone.meshes.push(cush.finish());
  }

  // ceiling lights + wall lanterns near the corners
  for (let x = 0; x < CELLS; x += 2) {
    for (let z = 0; z < CELLS; z += 2) {
      zone.billboards.push({
        sprite: 'glow', x: cellCenter(x), y: 2.2, z: cellCenter(z), w: 1.4, h: 1.4,
      });
    }
  }
  for (const [wx, wz] of [[-H + 1, -H + 1], [H - 1, H - 1], [-H + 1, H - 1], [H - 1, -H + 1]]) {
    addLantern(zone, wx, wz);
  }

  zone.entities.push({ type: 'walker', x: 0, z: 0, y: 0, dir: rng.range(0, Math.PI * 2) });
  if (rng.chance(0.5)) {
    zone.entities.push({
      type: 'face', x: cellCenter(rng.int(CELLS)), z: cellCenter(rng.int(CELLS)), y: 1.8,
      bob: rng.range(0, 6),
    });
  }
  if (rng.chance(0.3)) {
    zone.entities.push({ type: 'shadow', x: cellCenter(CELLS - 1), z: cellCenter(CELLS - 1), y: 0, dir: 0 });
  }

  zone.spawn = { x: 0, z: 0, yaw: rng.range(0, Math.PI * 2) };
  return zone;
}
