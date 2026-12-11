/* Deep smoke tests for LSDR-Web: renderer correctness (backface,
 * painter's order, near clipping), zone generation for all 6 zones,
 * and a headless dream (walk, link, wake, save, journal). Renders
 * every zone to PNG for visual inspection. */

import { mkdirSync, writeFileSync } from 'fs';
import { deflateSync } from 'zlib';
import assert from 'assert';

import { Renderer } from '../js/render/renderer.js';
import { MeshBuilder, buildGround } from '../js/world/mesh.js';
import { buildTextures } from '../js/render/textures.js';
import { buildSprites } from '../js/render/sprites.js';
import { TEXTURE_NAMES } from '../js/render/textures.js';
import { SPRITE_NAMES } from '../js/render/sprites.js';
import { PALETTES } from '../js/render/palettes.js';
import { ZONES, ZONE_IDS } from '../js/world/zones.js';
import { Dream } from '../js/world/dream.js';
import { entitiesToBillboards } from '../js/world/entities.js';
import { Save } from '../js/meta/save.js';
import { pointBlocked } from '../js/world/collisions.js';
import { Rng, hashSeed } from '../js/core/rng.js';

/* ------------------------------------------------------------- tiny PNG writer */

let CRC_TABLE = null;
function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function writePNG(path, imageData, w, h) {
  const px = imageData.data || imageData;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0; // filter: none
    Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (1 + w * 4) + 1);
  }
  const idat = deflateSync(raw, { level: 6 });
  writeFileSync(path, Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]));
}

/* ----------------------------------------------------------------- fake DOM */

function fakeCanvas(w, h) {
  return {
    width: w,
    height: h,
    getContext: () => ({
      createImageData: (w2, h2) => ({ data: new Uint8ClampedArray(w2 * h2 * 4), width: w2, height: h2 }),
      putImageData: () => {},
    }),
  };
}

const OUT = '/tmp/render';
mkdirSync(OUT, { recursive: true });

/* ---------------------------------------------------------------- renderer */

const pal = PALETTES.normal;
const texSet = buildTextures(pal, hashSeed(1, 0));
const sprites = buildSprites(pal, hashSeed(1, 1));
const testTex = { ...texSet };
// pure-color probe textures
for (const [name, r, g, b] of [['tred', 255, 0, 0], ['tblue', 0, 0, 255], ['tmag', 255, 0, 255]]) {
  const arr = new Uint32Array(64 * 64);
  arr.fill(0xff000000 | (b << 16) | (g << 8) | r);
  testTex[name] = arr;
}
const noSprites = { glow: sprites.glow, tree: sprites.tree };

function makeZone(meshes, fogNear = 2, fogFar = 90) {
  return {
    meshes,
    colliders: [],
    platforms: [],
    links: [],
    entities: [],
    billboards: [],
    fogNear,
    fogFar,
    sky: null,
    groundY: 0,
    bounds: { x0: -100, z0: -100, x1: 100, z1: 100 },
  };
}

function pixelAt(rend, x, y) {
  const p = y * rend.w + x;
  const v = rend.buf[p];
  return [(v & 255), (v >>> 8) & 255, (v >>> 16) & 255];
}

// --- test 1: painter's order + backface culling + projection
{
  const rend = new Renderer(fakeCanvas(320, 240));
  const ground = buildGround(-40, -40, 40, 40, 0, 'tred', 8, 8);
  const redBox = new MeshBuilder('tred');
  redBox.box(-2, 0, -10, 2, 4, -6);
  const blueBox = new MeshBuilder('tblue');
  blueBox.box(-2, 0, -18, 2, 4, -14);
  const facingAway = new MeshBuilder('tmag');
  facingAway.quad([-6, 0, -9], [6, 0, -9], [6, 4, -9], [-6, 4, -9], [0, 0, -1]);

  const zone = makeZone([redBox.finish(), blueBox.finish(), facingAway.finish(), ...ground]);
  const cam = { x: 0, y: 3, z: 4, yaw: 0, pitch: -0.25 };
  rend.render(zone, cam, testTex, noSprites, [], pal, 0);

  // the nearer red box must cover the blue one
  const [r, g, b] = pixelAt(rend, 160, 130);
  assert(r > 120 && b < 120, `expected red-ish at overlap, got rgb(${r},${g},${b})`);
  assert(r === 255 ? true : r > 60, 'red box missing');

  // the magenta quad faces away and must be culled
  let magenta = 0;
  for (let y = 0; y < 240; y++) {
    for (let x = 0; x < 320; x++) {
      const [rr, gg, bb] = pixelAt(rend, x, y);
      if (rr > 200 && bb > 200) magenta++;
    }
  }
  assert(magenta === 0, `backface quad leaked ${magenta} px`);
  console.log('test 1 OK — painter order, backface cull, projection');
}

// --- test 2: near-plane clipping, camera almost touching a wall
{
  const rend = new Renderer(fakeCanvas(320, 240));
  const wall = new MeshBuilder('tblue');
  wall.box(-10, 0, -5, 10, 8, 0.3);
  const zone = makeZone([wall.finish()], 1, 60);
  const cam = { x: 0, y: 1.6, z: 0.35, yaw: 0, pitch: 0 };
  rend.render(zone, cam, testTex, noSprites, [], pal, 0);
  let blue = 0;
  for (let y = 0; y < 240; y++) {
    for (let x = 0; x < 320; x++) {
      const [, , bb] = pixelAt(rend, x, y);
      if (bb > 120) blue++;
    }
  }
  assert(blue > 30000, `near-clipped wall should cover the screen, covered ${blue}`);
  console.log('test 2 OK — near-plane clipping');
}

// --- test 3: sprites draw with transparency
{
  const rend = new Renderer(fakeCanvas(320, 240));
  const zone = makeZone([]);
  const cam = { x: 0, y: 1.6, z: 4, yaw: 0, pitch: 0 };
  const bb = [{ sprite: 'glow', x: 0, y: 0.4, z: -6, w: 2.4, h: 2.4 }];
  rend.render(zone, cam, testTex, sprites, bb, pal, 0);
  // write png and count non-sky pixels
  let drawn = 0;
  for (let y = 0; y < 240; y++) {
    for (let x = 0; x < 320; x++) {
      const [r, g, b] = pixelAt(rend, x, y);
      if (!(r === pal.fog[0] && g === pal.fog[1] && b === pal.fog[2])) drawn++;
    }
  }
  assert(drawn > 500, `sprite drew ${drawn} px`);
  console.log('test 3 OK — sprite billboards with transparency');
}

/* ------------------------------------------------------------- zone worlds */

const DAYS = [1, 7, 25, 100, 365];

function validateZone(zone) {
  assert(zone.meshes.length >= 5, `${zone.id}: too few meshes`);
  for (const m of zone.meshes) {
    assert(m.verts.length % 3 === 0, `${zone.id}: bad verts`);
    assert(m.uvs.length === (m.verts.length / 3) * 2, `${zone.id}: bad uvs`);
    for (const v of m.verts) assert(Number.isFinite(v), `${zone.id}: NaN vert`);
    for (const uv of m.uvs) assert(Number.isFinite(uv), `${zone.id}: NaN uv`);
    assert(TEXTURE_NAMES.includes(m.tex), `${zone.id}: unknown tex ${m.tex}`);
    for (const p of m.polys) {
      assert(p.i.length >= 3, `${zone.id}: degenerate poly`);
      assert(Number.isFinite(p.light) && p.light >= 0 && p.light <= 255, `${zone.id}: bad light`);
      for (const i of p.i) assert(i < m.verts.length / 3, `${zone.id}: poly idx OOR`);
    }
    assert(Number.isFinite(m.cx) && Number.isFinite(m.rad));
  }
  // open zones (field, shore, void) may have no colliders; bounds clamping
  // and platforms keep the dreamer contained
  assert(zone.links.length >= 1, `${zone.id}: no links`);
  const s = zone.spawn;
  assert(s.x >= zone.bounds.x0 && s.x <= zone.bounds.x1, `${zone.id}: spawn x out of bounds`);
  assert(s.z >= zone.bounds.z0 && s.z <= zone.bounds.z1, `${zone.id}: spawn z out of bounds`);
  assert(!pointBlocked(s.x, s.z, 0.45, zone.colliders), `${zone.id}: spawn inside collider`);
  for (const e of zone.entities) assert(Number.isFinite(e.x) && Number.isFinite(e.z), `${zone.id}: bad entity`);
  for (const b of zone.billboards) assert(Number.isFinite(b.x) && Number.isFinite(b.z), `${zone.id}: bad billboard`);
}

for (const day of DAYS) {
  for (const id of ZONE_IDS) {
    const rng = new Rng(hashSeed(day, 3, id.length * 31, id.charCodeAt(0)));
    const zone = ZONES[id].generate(rng);
    validateZone(zone);
  }
}
console.log('test 4 OK — all 6 zones x 5 sample days generate & validate');

/* ------------------------------------------------------- render every zone */

{
  const rend = new Renderer(fakeCanvas(320, 240));
  for (const id of ZONE_IDS) {
    const rng = new Rng(hashSeed(1, 9, id.charCodeAt(2) || 7, id.length));
    const zone = ZONES[id].generate(rng);
    const cam = {
      x: zone.spawn.x,
      y: 1.55 + (zone.groundY || 0),
      z: zone.spawn.z,
      yaw: zone.spawn.yaw,
      pitch: 0.02,
    };
    const bbs = zone.billboards.concat(entitiesToBillboards(zone, 0));
    rend.render(zone, cam, texSet, sprites, bbs, pal, 0);
    writePNG(`${OUT}/zone-${id}.png`, rend.img, 320, 240);
  }
  console.log('test 5 OK — zones rendered to /tmp/render/zone-*.png');

  // perf: 60 frames of the village
  const rng = new Rng(hashSeed(1, 9, 1, 8));
  const zone = ZONES.village.generate(rng);
  const cam = { x: 0, y: 1.55, z: 0, yaw: 0, pitch: 0 };
  const t0 = performance.now();
  for (let i = 0; i < 60; i++) {
    cam.yaw = i * 0.1;
    rend.render(zone, cam, texSet, sprites, zone.billboards, pal, i / 60);
  }
  const per = (performance.now() - t0) / 60;
  console.log(`perf: village renders at ${per.toFixed(2)} ms/frame (target < 16)`);
  assert(per < 16, 'renderer too slow');
}

/* ------------------------------------------------------------ dream session */

{
  const save = new Save();
  const settings = { length: 'short', sens: 1, invertY: false, vol: 0.7, crt: true };
  const input = {
    consumeLook: () => ({ dx: 0, dy: 0 }),
    axes: () => ({ x: 0, y: 1 }),
    turning: () => ({ t: 0, p: 0 }),
    running: () => false,
  };
  const audio = {
    footstep() {}, link() {}, wake() {}, gong() {}, chime() {}, blip() {},
    startAmbience() {}, stopAmbience() {}, tickMelody() {},
  };
  let wokeResult = null;
  let linkCount = 0;
  let zoneCount = 0;
  const dream = new Dream({
    day: 1,
    save,
    settings,
    input,
    audio,
    hooks: {
      onWake: (r) => { wokeResult = r; },
      onLink: () => { linkCount++; },
      onZone: () => { zoneCount++; },
      onChime: () => {},
    },
  });
  dream.begin();
  assert(dream.zone && dream.style.texSet && dream.style.sprites, 'dream begin failed');
  const startZone = dream.zone.id;

  // walk forward for a while (may legitimately cross a link or two on
  // the way — the village is denser in v1.1)
  for (let i = 0; i < 300; i++) dream.update(1 / 30);
  assert(dream.stats.distance > 5, `player did not walk (${dream.stats.distance})`);

  // force a link
  const link = dream.zone.links[0];
  dream.player.x = (link.x0 + link.x1) / 2;
  dream.player.z = (link.z0 + link.z1) / 2;
  dream.update(1 / 30);
  assert(linkCount >= 1, 'link did not fire');
  assert(dream.stats.links >= 1, 'stats.links wrong');

  // time out the dream
  dream.timer = 0.01;
  dream.update(1 / 30);
  assert(wokeResult, 'dream did not wake');
  assert(wokeResult.point.dyn >= -1 && wokeResult.point.dyn <= 1, 'graph point dyn out of range');
  assert(wokeResult.point.up >= -1 && wokeResult.point.up <= 1, 'graph point up out of range');
  assert(typeof wokeResult.journal === 'string' && wokeResult.journal.length > 20, 'journal empty');
  assert(!wokeResult.journal.includes('undefined') && !wokeResult.journal.includes('NaN'), 'journal has placeholder');

  const wasFinal = save.addDream(wokeResult);
  assert(!wasFinal, 'day 1 should not be final');
  assert(save.data.day === 2, 'day did not advance');
  assert(save.data.points.length === 1 && save.data.journal.length === 1, 'save did not record');

  console.log('test 6 OK — dream: walk, link, wake, save, journal');
  console.log(`   started in ${startZone}, linked to ${dream.zone.id}, woke by ${wokeResult.cause}`);
  console.log(`   journal: "${wokeResult.journal}"`);
}

console.log('\nALL TESTS PASSED');
