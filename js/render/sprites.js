/* LSDR-Web — procedural billboard sprites.
 *
 * Entities, trees and distant scenery are transparent 64x64 sprite
 * buffers. Fully transparent pixels are the packed value 0 and are
 * skipped by the rasterizer; opaque black is 0xFF000000 so it still
 * draws. All art here is generated from the day's palette.
 */

import { Rng } from '../core/rng.js';

const S = 64;

function mk() {
  return new Uint32Array(S * S);
}

function put(t, x, y, c, jitter, rng) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || x >= S || y < 0 || y >= S) return;
  const j = jitter ? (rng.next() * 2 - 1) * jitter : 0;
  t[y * S + x] = 0xff000000 |
    ((c[2] + j) & 255) << 16 | ((c[1] + j) & 255) << 8 | ((c[0] + j) & 255);
}

function fillRect(t, x0, y0, w, h, c, jitter, rng) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) put(t, x, y, c, jitter, rng);
  }
}

function fillDisc(t, cx, cy, r, c, jitter, rng) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) put(t, x, y, c, jitter, rng);
    }
  }
}

function fillEllipse(t, cx, cy, rx, ry, c, jitter, rng) {
  for (let y = cy - ry; y <= cy + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) put(t, x, y, c, jitter, rng);
    }
  }
}

function line(t, x0, y0, x1, y1, c, w, jitter, rng) {
  const steps = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let s = 0; s <= steps; s++) {
    const x = x0 + ((x1 - x0) * s) / steps;
    const y = y0 + ((y1 - y0) * s) / steps;
    for (let o = 0; o < w; o++) put(t, x + o, y, c, jitter, rng);
  }
}

function shade(c, f) {
  return [c[0] * f, c[1] * f, c[2] * f];
}

/* ------------------------------------------------------------- sprites */

function sprWalker(p, rng) {
  const t = mk();
  const body = shade(p.deep, 1.25);
  fillDisc(t, 32, 13, 6, body, 3, rng);          // head
  fillEllipse(t, 32, 34, 7, 14, body, 4, rng);   // torso
  fillRect(t, 26, 44, 3, 18, body, 3, rng);      // legs
  fillRect(t, 35, 44, 3, 18, body, 3, rng);
  fillRect(t, 24, 24, 4, 16, body, 3, rng);      // arms
  fillRect(t, 36, 24, 4, 16, body, 3, rng);
  return t;
}

function sprShadow(p, rng) {
  const t = mk();
  const body = shade(p.deep, 0.6);
  const tall = (x, y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      if (rng.chance(0.12)) continue;
      const w = 3 + Math.round(2 * Math.sin((y / 64) * Math.PI));
      fillRect(t, x - (w >> 1), y, w, 1, body, 2, rng);
    }
  };
  fillDisc(t, 32, 8, 5, body, 2, rng);
  tall(32, 13, 62);
  tall(27, 20, 58);
  tall(37, 20, 58);
  return t;
}

function sprLantern(p, rng) {
  const t = mk();
  const warm = shade(p.accent, 1.3);
  // dithered radial glow
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.sqrt((x - 32) * (x - 32) + (y - 32) * (y - 32));
      if (d < 22 && rng.next() < 1 - d / 22) put(t, x, y, warm, 12, rng);
    }
  }
  fillDisc(t, 32, 32, 5, shade(p.pale, 1.05), 6, rng);
  fillDisc(t, 32, 32, 2, shade(warm, 1.25), 0, rng);
  return t;
}

function sprGlow(p, rng) {
  const t = mk();
  const warm = shade(p.accent, 1.15);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.sqrt((x - 32) * (x - 32) + (y - 32) * (y - 32));
      if (d < 26 && rng.next() < 1 - d / 26) put(t, x, y, warm, 14, rng);
    }
  }
  return t;
}

function sprTree(p, rng) {
  const t = mk();
  // trunk with shaded side (bark tones)
  fillRect(t, 29, 36, 6, 28, p.wood, 6, rng);
  fillRect(t, 29, 36, 2, 28, shade(p.wood, 0.7), 4, rng);
  const leaf = shade(p.grass, 0.85);
  const leafHi = shade(p.grass, 1.12);
  // canopy: big mass, side lobes, top highlight clusters
  fillDisc(t, 32, 23, 15, leaf, 8, rng);
  fillDisc(t, 18, 30, 10, leaf, 8, rng);
  fillDisc(t, 46, 30, 10, leaf, 8, rng);
  fillDisc(t, 32, 18, 9, leafHi, 7, rng);
  fillDisc(t, 22, 22, 5, leafHi, 6, rng);
  fillDisc(t, 42, 24, 5, leafHi, 6, rng);
  for (let i = 0; i < 30; i++) put(t, rng.int(S), 30 + rng.int(34), shade(leaf, 0.7), 0, rng);
  return t;
}

function sprCherry(p, rng) {
  const t = mk();
  fillRect(t, 29, 38, 6, 26, p.wood, 6, rng);
  const leaf = shade(p.accent, 1.15);
  fillDisc(t, 32, 22, 14, leaf, 9, rng);
  fillDisc(t, 18, 28, 9, leaf, 9, rng);
  fillDisc(t, 46, 28, 9, leaf, 9, rng);
  for (let i = 0; i < 10; i++) put(t, rng.int(S), 40 + rng.int(24), shade(p.pale, 1), 0, rng);
  return t;
}

function sprPalm(p, rng) {
  const t = mk();
  const leaf = shade(p.grass, 0.95);
  const leafHi = shade(p.grass, 1.18);
  // curved trunk drawn as stacked jittered segments (widening at base)
  let tx = 36;
  for (let y = 62; y > 16; y -= 3) {
    const bend = (62 - y) * 0.16;
    const wdt = 2 + ((62 - y) / 46) * 3;
    fillRect(t, 34 - bend - wdt / 2, y, wdt + 1, 4, p.wood, 5, rng);
    fillRect(t, 34 - bend - wdt / 2, y, 1, 4, shade(p.wood, 0.7), 3, rng);
    tx = 34 - bend;
  }
  // fronds: drooping arcs, drawn as several strokes each
  for (let a = 0; a < 7; a++) {
    const ang = (-Math.PI / 2) + (a - 3) * 0.42;
    const x1 = tx + Math.cos(ang) * 26;
    const y1 = 15 + Math.sin(ang) * 14;
    line(t, tx, 15, x1, y1, a % 2 ? leaf : leafHi, 3, 4, rng);
    line(t, x1, y1, x1 + Math.cos(ang) * 6, y1 + 7, a % 2 ? leaf : leafHi, 2, 4, rng);
  }
  fillDisc(t, tx, 16, 3, shade(leaf, 1.25), 0, rng);
  fillDisc(t, tx - 3, 19, 1.5, shade(p.wood, 0.8), 0, rng);
  fillDisc(t, tx + 3, 19, 1.5, shade(p.wood, 0.8), 0, rng);
  return t;
}

function sprKoi(p, rng) {
  // seen from above, for ponds
  const t = mk();
  const body = shade(p.accent, 1.1);
  fillEllipse(t, 30, 32, 13, 7, body, 6, rng);
  fillEllipse(t, 16, 32, 5, 4, shade(p.pale, 1), 4, rng);
  fillEllipse(t, 38, 30, 4, 3, shade(p.pale, 1), 4, rng);
  // tail
  line(t, 42, 32, 56, 24, body, 3, 4, rng);
  line(t, 42, 32, 56, 40, body, 3, 4, rng);
  put(t, 18, 29, p.deep, 0, rng);
  put(t, 18, 35, p.deep, 0, rng);
  return t;
}

function sprDeer(p, rng) {
  const t = mk();
  const body = shade(p.deep, 1.35);
  fillEllipse(t, 32, 36, 16, 8, body, 5, rng);
  fillRect(t, 22, 42, 3, 18, body, 3, rng);
  fillRect(t, 40, 42, 3, 18, body, 3, rng);
  fillRect(t, 27, 42, 3, 18, body, 3, rng);
  fillRect(t, 35, 42, 3, 18, body, 3, rng);
  line(t, 45, 34, 52, 18, body, 4, 3, rng);          // neck
  fillEllipse(t, 54, 16, 6, 4, body, 3, rng);        // head
  line(t, 52, 12, 56, 4, shade(p.pale, 0.9), 1, 0, rng); // antlers
  line(t, 55, 12, 60, 5, shade(p.pale, 0.9), 1, 0, rng);
  return t;
}

function sprFace(p, rng) {
  const t = mk();
  const skin = shade(p.pale, 0.95);
  fillEllipse(t, 32, 32, 20, 26, skin, 5, rng);
  fillEllipse(t, 23, 26, 4, 3, shade(p.deep, 1.1), 2, rng);
  fillEllipse(t, 41, 26, 4, 3, shade(p.deep, 1.1), 2, rng);
  fillRect(t, 27, 42, 10, 2, shade(p.deep, 1.1), 1, rng);
  for (let i = 0; i < 12; i++) put(t, rng.int(S), rng.int(S), shade(p.deep, 1.2), 0, rng);
  return t;
}

function sprHills(p, rng) {
  const t = mk();
  const c = shade(p.deep, 1.5);
  for (let x = 0; x < S; x++) {
    const h = 20 + Math.sin(x * 0.12) * 10 + Math.sin(x * 0.05) * 8;
    for (let y = 64 - h; y < 64; y++) put(t, x, y, c, 6, rng);
  }
  for (let x = 0; x < S; x++) {
    const h = 34 + Math.sin(x * 0.2 + 2) * 7;
    for (let y = 64 - h; y < 64; y++) put(t, x, y, shade(p.deep, 1.2), 6, rng);
  }
  return t;
}

function sprIsland(p, rng) {
  const t = mk();
  fillEllipse(t, 32, 46, 22, 12, shade(p.sand, 0.95), 6, rng);
  fillEllipse(t, 32, 42, 15, 9, shade(p.grass, 0.9), 7, rng);
  fillEllipse(t, 32, 40, 9, 5, shade(p.grass, 1.08), 6, rng);
  // two palm trees
  line(t, 30, 40, 28, 20, p.wood, 2, 3, rng);
  for (let a = 0; a < 4; a++) {
    const ang = (-Math.PI / 2) + (a - 1.5) * 0.6;
    line(t, 28, 20, 28 + Math.cos(ang) * 12, 20 + Math.sin(ang) * 5, shade(p.grass, 1), 2, 3, rng);
  }
  line(t, 38, 42, 40, 28, p.wood, 1, 3, rng);
  for (let a = 0; a < 3; a++) {
    const ang = (-Math.PI / 2) + (a - 1) * 0.7;
    line(t, 40, 28, 40 + Math.cos(ang) * 9, 28 + Math.sin(ang) * 4, shade(p.grass, 1.05), 2, 3, rng);
  }
  // foam ring at the waterline
  hlineSpr(t, 8, 56, 58, shade(p.water, 1.3));
  hlineSpr(t, 12, 52, 57, shade(p.pale, 1));
  return t;
}

function hlineSpr(t, x0, x1, y, c) {
  for (let x = x0; x <= x1; x++) put(t, x, y, c, 0, null);
}

function sprBoat(p, rng) {
  const t = mk();
  const wood = shade(p.wood, 1.05);
  fillEllipse(t, 32, 44, 20, 9, wood, 5, rng);
  fillEllipse(t, 32, 43, 17, 6, shade(p.wood, 0.62), 5, rng); // hollow interior
  fillEllipse(t, 32, 47, 20, 6, shade(p.wood, 1.18), 5, rng); // gunwale highlight
  fillRect(t, 30, 18, 4, 28, shade(p.wood, 0.75), 4, rng);
  fillRect(t, 34, 24, 12, 3, shade(p.pale, 1), 3, rng);       // furled sail
  fillRect(t, 28, 36, 8, 3, shade(p.wood, 0.9), 4, rng);      // bench
  return t;
}

/* --------------------------------------------------------------- exports */

export const SPRITE_NAMES = [
  'walker', 'shadow', 'lantern', 'glow', 'tree', 'cherry', 'palm',
  'koi', 'deer', 'face', 'hills', 'island', 'boat',
];

const GENERATORS = {
  walker: sprWalker,
  shadow: sprShadow,
  lantern: sprLantern,
  glow: sprGlow,
  tree: sprTree,
  cherry: sprCherry,
  palm: sprPalm,
  koi: sprKoi,
  deer: sprDeer,
  face: sprFace,
  hills: sprHills,
  island: sprIsland,
  boat: sprBoat,
};

/** Build all sprites for one palette. */
export function buildSprites(palette, seed) {
  const out = {};
  for (const name of SPRITE_NAMES) {
    const rng = new Rng(seed ^ (name.charCodeAt(0) * 0x517cc1b7 + name.length * 17));
    out[name] = GENERATORS[name](palette, rng);
  }
  return out;
}
