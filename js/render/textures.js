/* LSDR-Web — procedural 64x64 textures.
 *
 * Every wall, floor and door texture in the game is generated from the
 * palette at dream time. No image files exist anywhere in this project.
 * Pixels are packed as 0xAABBGGRR (little-endian ABGR) to match the
 * renderer's framebuffer view directly.
 */

import { Rng } from '../core/rng.js';

const T = 64;

function mk() {
  return new Uint32Array(T * T);
}

function px(t, x, y, r, g, b) {
  t[(y & 63) * T + (x & 63)] = 0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

function pxc(t, x, y, c, jitter, rng) {
  const j = jitter ? (rng.next() * 2 - 1) * jitter : 0;
  px(t, x, y, c[0] + j, c[1] + j, c[2] + j);
}

function fillNoise(t, c, jitter, rng) {
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) pxc(t, x, y, c, jitter, rng);
  }
}

function disc(t, cx, cy, r, c, jitter, rng) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) pxc(t, x, y, c, jitter, rng);
    }
  }
}

function rect(t, x0, y0, w, h, c, jitter, rng) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) pxc(t, x, y, c, jitter, rng);
  }
}

function hline(t, x0, x1, y, c) {
  for (let x = x0; x <= x1; x++) px(t, x, y, c[0], c[1], c[2]);
}

function shade(c, f) {
  return [c[0] * f, c[1] * f, c[2] * f];
}

/* ------------------------------------------------------------- generators */

function texGravel(p, rng) {
  const t = mk();
  fillNoise(t, p.ground, 16, rng);
  for (let i = 0; i < 26; i++) {
    const x = rng.int(T);
    const y = rng.int(T);
    const r = 2 + rng.int(3);
    disc(t, x, y, r, shade(p.ground, rng.range(0.7, 1.2)), 4, rng);
  }
  return t;
}

function texTiles(p, rng) {
  const t = mk();
  fillNoise(t, shade(p.base, 0.9), 5, rng);
  const mortar = shade(p.deep, 0.9);
  for (let y = 0; y < T; y += 16) {
    hline(t, 0, 63, y, mortar);
    for (let x = 0; x < T; x++) {
      px(t, x, y + 1, mortar[0], mortar[1], mortar[2]);
      px(t, x, (y + 15) % 64, mortar[0] * 0.8, mortar[1] * 0.8, mortar[2] * 0.8);
    }
    for (let x = 0; x < T; x += 16) {
      for (let yy = y; yy < y + 16; yy++) {
        px(t, x, yy, mortar[0], mortar[1], mortar[2]);
        px(t, x + 1, yy, mortar[0] * 1.1, mortar[1] * 1.1, mortar[2] * 1.1);
      }
    }
    for (let ty = y + 2; ty < y + 15; ty++) {
      for (let x = 3; x < 15; x++) {
        pxc(t, x, ty, shade(p.base, 0.95 + ((ty % 16) % 2) * 0.1), 6, rng);
        pxc(t, x + 16, ty, shade(p.base, 0.9 + ((ty % 16) % 2) * 0.12), 6, rng);
        pxc(t, x + 32, ty, shade(p.base, 0.9 + ((ty % 16) % 2) * 0.1), 6, rng);
        pxc(t, x + 48, ty, shade(p.base, 0.95 + ((ty % 16) % 2) * 0.12), 6, rng);
      }
    }
  }
  return t;
}

function texGrass(p, rng) {
  const t = mk();
  fillNoise(t, p.grass, 10, rng);
  for (let i = 0; i < 380; i++) {
    const x = rng.int(T);
    const y = rng.int(T);
    const l = 1 + rng.int(4);
    const f = rng.range(0.7, 1.25);
    for (let k = 0; k < l; k++) pxc(t, x, y + k, shade(p.grass, f), 0, rng);
  }
  for (let i = 0; i < 5; i++) {
    disc(t, rng.int(T), rng.int(T), 1, p.accent, 0, rng);
  }
  return t;
}

function texSand(p, rng) {
  const t = mk();
  fillNoise(t, p.sand, 6, rng);
  for (let y = 0; y < T; y++) {
    const w = Math.sin((y / 64) * Math.PI * 4) * 5;
    for (let x = 0; x < T; x++) {
      if ((x + Math.floor(w)) % 24 < 3) pxc(t, x, y, shade(p.sand, 0.92), 3, rng);
    }
  }
  for (let i = 0; i < 60; i++) pxc(t, rng.int(T), rng.int(T), shade(p.sand, 1.06), 0, rng);
  return t;
}

function texWater(p, rng) {
  const t = mk();
  fillNoise(t, p.water, 6, rng);
  for (let y = 0; y < T; y++) {
    const off = Math.sin(y * 0.35) * 3;
    for (let x = 0; x < T; x++) {
      const b = Math.sin((x + off) * 0.5) + Math.sin((x - off) * 0.23);
      if (b > 0.9) pxc(t, x, y, shade(p.water, 1.16), 4, rng);
      else if (b < -1.1) pxc(t, x, y, shade(p.water, 0.86), 4, rng);
    }
  }
  for (let i = 0; i < 14; i++) disc(t, rng.int(T), rng.int(T), 1, shade(p.water, 1.5), 0, rng);
  return t;
}

function texTatami(p, rng) {
  const t = mk();
  const mat = shade(p.grass, 1.25);
  const mat2 = shade(p.grass, 1.05);
  const edge = shade(p.deep, 1.4);
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const left = x < 32;
      const weave = (Math.floor(y / 2) + Math.floor(x / 4)) % 2 === 0;
      pxc(t, x, y, left ? (weave ? mat : mat2) : weave ? mat2 : mat, 5, rng);
    }
  }
  rect(t, 0, 0, 2, 64, edge, 0, rng);
  rect(t, 30, 0, 4, 64, edge, 0, rng);
  rect(t, 62, 0, 2, 64, edge, 0, rng);
  rect(t, 0, 0, 64, 2, edge, 0, rng);
  rect(t, 0, 62, 64, 2, edge, 0, rng);
  return t;
}

function texPaperwall(p, rng) {
  const t = mk();
  fillNoise(t, p.pale, 4, rng);
  const frame = p.wood;
  for (let x = 0; x < T; x += 16) rect(t, x, 0, 2, 64, frame, 3, rng);
  rect(t, 0, 10, 64, 2, frame, 3, rng);
  rect(t, 0, 52, 64, 2, frame, 3, rng);
  rect(t, 0, 0, 64, 3, frame, 3, rng);
  rect(t, 0, 61, 64, 3, frame, 3, rng);
  return t;
}

function texPlaster(p, rng) {
  const t = mk();
  fillNoise(t, p.wall, 9, rng);
  let x = rng.int(T);
  let y = 0;
  while (y < T) {
    px(t, x, y, p.deep[0], p.deep[1], p.deep[2]);
    y += 1;
    x += rng.int(3) - 1;
    if (rng.chance(0.05)) break;
  }
  return t;
}

function texBrick(p, rng) {
  const t = mk();
  fillNoise(t, shade(p.wall, 0.8), 5, rng);
  const mortar = shade(p.pale, 0.85);
  const rows = 8;
  const rowH = 64 / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = Math.floor(r * rowH);
    hline(t, 0, 63, y0, mortar);
    const off = (r % 2) * 16;
    for (let bx = -off; bx < T; bx += 32) {
      for (let yy = y0 + 1; yy < y0 + rowH - 1; yy++) {
        for (let xx = Math.max(0, bx); xx < Math.min(T, bx + 30); xx++) {
          pxc(t, xx, yy, shade(p.accent, rng.range(0.55, 0.95)), 8, rng);
        }
        px(t, Math.max(0, bx + 30), yy, mortar[0], mortar[1], mortar[2]);
      }
    }
  }
  return t;
}

function texPlanks(p, rng) {
  const t = mk();
  const pw = 8;
  for (let px0 = 0; px0 < T; px0 += pw) {
    const f = rng.range(0.85, 1.1);
    const tone = shade(p.wood, f);
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < pw - 1; x++) {
        const grain = 1 - (((y * 7 + x * 3 + px0 * 13) % 11) / 11) * 0.15;
        pxc(t, px0 + x, y, shade(tone, grain), 4, rng);
      }
      px(t, px0 + pw - 1, y, p.deep[0], p.deep[1], p.deep[2]);
    }
  }
  return t;
}

function texStone(p, rng) {
  const t = mk();
  fillNoise(t, shade(p.wall, 0.7), 6, rng);
  for (let y = 0; y < T; y += 16) {
    const off = ((y / 16) % 2) * 8;
    for (let x = 0; x < T; x += 16) {
      const bx = (x + off) % 64;
      const f = rng.range(0.85, 1.15);
      for (let yy = 1; yy < 15; yy++) {
        for (let xx = 1; xx < 15; xx++) {
          pxc(t, (bx + xx) & 63, y + yy, shade(shade(p.wall, 0.95), f), 7, rng);
        }
      }
    }
    hline(t, 0, 63, y, shade(p.deep, 1.1));
  }
  return t;
}

function texRoof(p, rng) {
  const t = mk();
  for (let y = 0; y < T; y++) {
    const row = Math.floor(y / 8);
    const f = 0.8 + ((row * 37) % 5) * 0.07;
    for (let x = 0; x < T; x++) {
      const inRow = y % 8;
      const seam = ((x + row * 6) % 16) === 0 && inRow > 2;
      pxc(t, x, y, shade(p.wood, seam ? 0.5 : f), 4, rng);
      if (inRow === 0) px(t, x, y, p.deep[0], p.deep[1], p.deep[2]);
      if (inRow === 7) pxc(t, x, y, shade(p.wood, f * 0.55), 0, rng);
    }
  }
  return t;
}

function texDoor(p, rng) {
  const t = mk();
  const planks = texPlanks(p, rng);
  t.set(planks);
  const frame = shade(p.wood, 0.6);
  rect(t, 0, 0, 4, 64, frame, 0, rng);
  rect(t, 60, 0, 4, 64, frame, 0, rng);
  rect(t, 0, 0, 64, 4, frame, 0, rng);
  rect(t, 0, 60, 64, 4, frame, 0, rng);
  disc(t, 52, 34, 2, p.pale, 0, rng);
  disc(t, 12, 34, 2, p.pale, 0, rng);
  return t;
}

function texGlyphs(p, rng) {
  const t = texPaperwall(p, rng);
  const ink = p.deep;
  const stroke = (x0, y0, x1, y1) => {
    const steps = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps);
      const y = Math.round(y0 + ((y1 - y0) * s) / steps);
      for (let w = 0; w < 3; w++) {
        for (let h = 0; h < 3; h++) px(t, x + w - 1, y + h - 1, ink[0], ink[1], ink[2]);
      }
    }
  };
  for (let cell = 0; cell < 2; cell++) {
    const ox = cell * 32 + 6;
    const oy = 8 + rng.int(6);
    let cx = ox + rng.int(6);
    let cy = oy;
    const strokes = 4 + rng.int(4);
    for (let s = 0; s < strokes; s++) {
      const dir = rng.int(5);
      let x1 = cx;
      let y1 = cy;
      if (dir === 0) x1 = cx + 6 + rng.int(8);
      else if (dir === 1) y1 = cy + 6 + rng.int(12);
      else if (dir === 2) { x1 = cx + 5 + rng.int(6); y1 = cy + 4 + rng.int(8); }
      else if (dir === 3) { x1 = cx - 4 - rng.int(5); y1 = cy + 4 + rng.int(8); }
      else { x1 = cx + rng.int(12); }
      stroke(cx, cy, Math.min(26, Math.max(2, x1)), Math.min(52, Math.max(2, y1)));
      cx = Math.min(24, Math.max(2, cx + rng.int(10) - 3));
      cy = Math.min(48, Math.max(2, cy + rng.int(8) - 2));
    }
  }
  return t;
}

function texEyes(p, rng) {
  const t = texPlaster(p, rng);
  const outline = p.deep;
  const iris = p.accent;
  for (let row = 0; row < 4; row++) {
    const y = 8 + row * 16;
    const off = (row % 2) * 8;
    for (let col = 0; col < 4; col++) {
      const cx = (off + col * 16 + 4) & 63;
      for (let dx = -6; dx <= 6; dx++) {
        for (let dy = -3; dy <= 3; dy++) {
          const inShape = (dx * dx) / 36 + (dy * dy) / 9 <= 1;
          if (!inShape) continue;
          const pupil = dx * dx + dy * dy <= 4;
          pxc(t, cx + dx, y + dy, pupil ? iris : outline, 4, rng);
          if (!pupil && ((dx + dy) % 3 === 0)) pxc(t, cx + dx, y + dy, shade(p.pale, 1), 2, rng);
        }
      }
    }
  }
  return t;
}

function texChecks(p, rng) {
  const t = mk();
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const c = ((x >> 4) + (y >> 4)) % 2 === 0 ? p.pale : shade(p.deep, 1.2);
      pxc(t, x, y, c, 5, rng);
    }
  }
  return t;
}

function texWaves(p, rng) {
  const t = mk();
  fillNoise(t, shade(p.water, 1.12), 5, rng);
  for (let row = 0; row < 4; row++) {
    const yBase = row * 16;
    const off = (row % 2) * 8;
    for (let col = 0; col < 4; col++) {
      const cx = off + col * 16;
      const cy = yBase + 14;
      for (let dx = -8; dx <= 7; dx++) {
        for (let dy = -13; dy <= 1; dy++) {
          const dd = dx * dx / 64 + dy * dy / 169;
          if (dd <= 1 && dd > 0.72) pxc(t, cx + dx, yBase + dy + 4, shade(p.water, 1.35), 4, rng);
        }
      }
    }
  }
  return t;
}

/* --------------------------------------------------------------- exports */

export const TEXTURE_NAMES = [
  'gravel', 'tiles', 'grass', 'sand', 'water', 'tatami',
  'paperwall', 'plaster', 'brick', 'planks', 'stone', 'roof',
  'door', 'glyphs', 'eyes', 'checks', 'waves',
];

const GENERATORS = {
  gravel: texGravel,
  tiles: texTiles,
  grass: texGrass,
  sand: texSand,
  water: texWater,
  tatami: texTatami,
  paperwall: texPaperwall,
  plaster: texPlaster,
  brick: texBrick,
  planks: texPlanks,
  stone: texStone,
  roof: texRoof,
  door: texDoor,
  glyphs: texGlyphs,
  eyes: texEyes,
  checks: texChecks,
  waves: texWaves,
};

/** Build the full texture set for one palette (one texture set, one day style). */
export function buildTextures(palette, seed) {
  const out = {};
  for (const name of TEXTURE_NAMES) {
    const rng = new Rng(seed ^ (name.length * 0x9e3779b9 ^ name.charCodeAt(0) * 31 + name.charCodeAt(name.length - 1)));
    out[name] = GENERATORS[name](palette, rng);
  }
  return out;
}
