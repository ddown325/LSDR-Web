/* LSDR-Web — procedural 64x64 textures.
 *
 * Every wall, floor and door texture in the game is generated from the
 * palette at dream time. No image files exist anywhere in this project.
 * Pixels are packed as 0xAABBGGRR (little-endian ABGR) to match the
 * renderer's framebuffer view directly.
 *
 * v1.1: every generator got a depth pass — per-brick shading, weathering
 * drips, moss in the cracks, knots and nails in the wood, wear on the
 * tatami — plus three new textures: thatch, path (stepping stones)
 * and bark.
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

/* v1.1 helpers ---------------------------------------------------------- */

/** vertical weathering drip from (x, y) downward */
function drip(t, x, y, c, rng, len = 30) {
  let xx = x;
  for (let i = 0; i < len; i++) {
    pxc(t, xx, y + i, c, 4, rng);
    if (rng.chance(0.2)) xx += rng.int(3) - 1;
    if (rng.chance(0.1)) break;
  }
}

/** random-walk crack line */
function crack(t, x, y, c, rng, len = 26) {
  let xx = x;
  let yy = y;
  for (let i = 0; i < len; i++) {
    pxc(t, xx, yy, c, 3, rng);
    xx += rng.int(3) - 1;
    yy += rng.chance(0.7) ? 1 : 0;
    if (xx < 0) xx = 0;
    if (xx > 63) xx = 63;
  }
}

/** soft mossy patch (green-tinted from the palette grass) */
function moss(t, cx, cy, r, p, rng) {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      if (rng.next() > 1 - d2 / (r * r)) continue; // denser at edges
      const tint = 0.55 + rng.next() * 0.3;
      pxc(t, x, y, [p.grass[0] * tint, p.grass[1] * tint, p.grass[2] * tint], 6, rng);
    }
  }
}

/* ------------------------------------------------------------- generators */

function texGravel(p, rng) {
  const t = mk();
  fillNoise(t, shade(p.ground, 0.82), 8, rng);
  // stones of graded sizes, larger ones get a top-lit highlight
  for (let i = 0; i < 34; i++) {
    const x = rng.int(T);
    const y = rng.int(T);
    const r = 1 + rng.int(3);
    const f = rng.range(0.75, 1.18);
    disc(t, x, y, r, shade(p.ground, f), 3, rng);
    px(t, x, y - r + 1, p.ground[0] * (f + 0.25), p.ground[1] * (f + 0.25), p.ground[2] * (f + 0.25));
  }
  // dark gaps between stones
  for (let i = 0; i < 20; i++) pxc(t, rng.int(T), rng.int(T), shade(p.deep, 0.9), 4, rng);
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
  // v1.1: a couple of cracked tiles and a stain
  for (let i = 0; i < 2; i++) {
    crack(t, rng.int(T), rng.int(T), shade(p.deep, 1.1), rng, 18);
  }
  moss(t, rng.int(T), rng.int(T), 4, p, rng);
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
  // v1.1: darker patches and lighter tufts for a mown-meadow feel
  for (let i = 0; i < 4; i++) {
    disc(t, rng.int(T), rng.int(T), rng.int(4) + 3, shade(p.grass, 0.82), 7, rng);
  }
  for (let i = 0; i < 26; i++) {
    const x = rng.int(T);
    const y = rng.int(T);
    pxc(t, x, y, shade(p.grass, 1.3), 3, rng);
    pxc(t, x, y - 1, shade(p.grass, 1.22), 3, rng);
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
  // v1.1: finer ripple shimmer + scattered shell specks
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      if ((x * 5 + y * 3) % 97 < 2) pxc(t, x, y, shade(p.sand, 1.12), 2, rng);
    }
  }
  for (let i = 0; i < 60; i++) pxc(t, rng.int(T), rng.int(T), shade(p.sand, 1.06), 0, rng);
  for (let i = 0; i < 8; i++) pxc(t, rng.int(T), rng.int(T), shade(p.pale, 0.9), 2, rng);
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
  // v1.1: surface glints
  for (let i = 0; i < 14; i++) disc(t, rng.int(T), rng.int(T), 1, shade(p.water, 1.5), 0, rng);
  for (let i = 0; i < 30; i++) pxc(t, rng.int(T), rng.int(T), shade(p.water, 1.35), 3, rng);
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
  // v1.1: wear patches where feet crossed for years
  for (let i = 0; i < 3; i++) {
    const wx = rng.int(48) + 8;
    const wy = rng.int(48) + 8;
    for (let k = 0; k < 40; k++) {
      pxc(t, wx + rng.int(6) - 3, wy + rng.int(6) - 3, shade(p.grass, 1.12), 8, rng);
    }
  }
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
  // v1.1: panel shading + one patched tear
  for (let x = 2; x < T - 2; x += 16) {
    for (let y = 12; y < 52; y++) {
      if ((x / 16 + y / 32) % 2 === 0) pxc(t, x + 4, y, shade(p.pale, 0.94), 2, rng);
    }
  }
  const tx = 20 + rng.int(24);
  const ty = 20 + rng.int(16);
  rect(t, tx, ty, 5, 3, shade(p.pale, 0.85), 3, rng);
  drip(t, tx + 2, ty + 3, shade(p.pale, 0.8), rng, 6);
  return t;
}

function texPlaster(p, rng) {
  const t = mk();
  fillNoise(t, p.wall, 9, rng);
  // v1.1: mottled tone patches before the old drip
  for (let i = 0; i < 6; i++) {
    disc(t, rng.int(T), rng.int(T), 3 + rng.int(5), shade(p.wall, rng.range(0.92, 1.06)), 5, rng);
  }
  let x = rng.int(T);
  let y = 0;
  while (y < T) {
    px(t, x, y, p.deep[0], p.deep[1], p.deep[2]);
    y += 1;
    x += rng.int(3) - 1;
    if (rng.chance(0.05)) break;
  }
  // weathering streaks under the roofline
  for (let i = 0; i < 3; i++) {
    drip(t, rng.int(T), rng.int(6), shade(p.wall, 0.88), rng, 20 + rng.int(20));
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
      const bright = rng.range(0.55, 0.95);
      for (let yy = y0 + 1; yy < y0 + rowH - 1; yy++) {
        for (let xx = Math.max(0, bx); xx < Math.min(T, bx + 30); xx++) {
          // v1.1: each brick is brightest at its top edge
          const grad = 1 + 0.18 * (1 - (yy - y0) / rowH);
          pxc(t, xx, yy, shade(p.accent, bright * grad), 8, rng);
        }
        px(t, Math.max(0, bx + 30), yy, mortar[0], mortar[1], mortar[2]);
      }
    }
  }
  // v1.1: moss at the base rows
  for (let i = 0; i < 3; i++) moss(t, rng.int(T), 56 + rng.int(8), 3, p, rng);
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
    // v1.1: knots and nails
    if (rng.chance(0.5)) {
      const kx = px0 + 2 + rng.int(4);
      const ky = rng.int(56) + 4;
      disc(t, kx, ky, 1, shade(p.wood, 0.55), 2, rng);
      disc(t, kx, ky - 2, 1, shade(p.wood, 0.7), 2, rng);
    }
    px(t, px0 + 1, 4, p.deep[0] * 0.8, p.deep[1] * 0.8, p.deep[2] * 0.8);
    px(t, px0 + 1, 60, p.deep[0] * 0.8, p.deep[1] * 0.8, p.deep[2] * 0.8);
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
          // v1.1: bevelled top edge per stone
          const bev = yy === 1 || xx === 1 ? 1.12 : 1;
          pxc(t, (bx + xx) & 63, y + yy, shade(shade(p.wall, 0.95), f * bev), 7, rng);
        }
      }
    }
    hline(t, 0, 63, y, shade(p.deep, 1.1));
  }
  // v1.1: cracks + moss in the joints
  for (let i = 0; i < 3; i++) crack(t, rng.int(T), rng.int(T), shade(p.deep, 1.3), rng, 14);
  for (let i = 0; i < 5; i++) moss(t, rng.int(T), 15 * (1 + rng.int(3)), 2, p, rng);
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
  // v1.1: rounded tile highlights + lichen
  for (let y = 1; y < T; y += 8) {
    for (let x = 3; x < T; x += 16) {
      for (let k = 0; k < 3; k++) pxc(t, x + rng.int(8), y, shade(p.wood, 1.25), 3, rng);
    }
  }
  moss(t, rng.int(T), rng.int(T), 3, p, rng);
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
  // v1.1: inset panels
  rect(t, 8, 10, 22, 44, shade(p.wood, 0.72), 3, rng);
  rect(t, 34, 10, 22, 44, shade(p.wood, 0.72), 3, rng);
  rect(t, 9, 11, 20, 42, shade(p.wood, 1.02), 4, rng);
  rect(t, 35, 11, 20, 42, shade(p.wood, 1.02), 4, rng);
  disc(t, 52, 34, 2, p.pale, 0, rng);
  disc(t, 12, 34, 2, p.pale, 0, rng);
  px(t, 52, 30, p.deep[0], p.deep[1], p.deep[2]);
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
      for (let dx = -8; dx <= 7; dx++) {
        for (let dy = -13; dy <= 1; dy++) {
          const dd = dx * dx / 64 + dy * dy / 169;
          if (dd <= 1 && dd > 0.72) pxc(t, cx + dx, yBase + dy + 4, shade(p.water, 1.35), 4, rng);
        }
      }
    }
  }
  // v1.1: bright foam caps
  for (let i = 0; i < 40; i++) pxc(t, rng.int(T), rng.int(T), shade(p.pale, 1), 6, rng);
  return t;
}

/* ------------------------------------------------------------ new in v1.1 */

function texThatch(p, rng) {
  // layered straw rows: horizontal bundles with hanging strands
  const t = mk();
  fillNoise(t, shade(p.wood, 1.25), 7, rng);
  for (let y = 0; y < T; y += 10) {
    const f = 0.85 + rng.range(0, 0.3);
    rect(t, 0, y, 64, 8, shade(p.wood, 1.25 * f), 6, rng);
    hline(t, 0, 63, y, shade(p.wood, 0.75));
    // strands hanging below the binding line
    for (let x = 0; x < 64; x += 2) {
      const l = 2 + rng.int(5);
      for (let k = 0; k < l; k++) {
        pxc(t, x + (k > 2 ? rng.int(2) - 1 : 0), y + 8 + k, shade(p.wood, f * rng.range(0.9, 1.3)), 3, rng);
      }
    }
    // horizontal binding stick every other row
    if ((y / 10) % 2 === 0) rect(t, 0, y + 3, 64, 2, shade(p.wood, 0.6), 2, rng);
  }
  return t;
}

function texPath(p, rng) {
  // stepping stones on gravel: the village and field paths. Stones stay
  // close to the gravel tone — high contrast here shimmers into moire
  // when the lane is viewed end-on at 240p.
  const t = mk();
  t.set(texGravel(p, rng));
  for (let y = 0; y < T; y += 16) {
    const off = (y / 16) % 2 === 0 ? 0 : 12;
    for (let x = 0; x < T; x += 24) {
      const cx = x + off + 10;
      const cy = y + 8;
      const r = 6 + rng.int(2);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const d2 = dx * dx + dy * dy;
          if (d2 <= r * r) {
            // gently top-lit round stone
            const grad = 1.1 - (dy / r) * 0.2;
            pxc(t, cx + dx, cy + dy, shade(p.ground, 1.05 * grad), 5, rng);
          }
        }
      }
    }
  }
  return t;
}

function texBark(p, rng) {
  // vertical ridged bark for tree trunks
  const t = mk();
  fillNoise(t, shade(p.wood, 0.8), 6, rng);
  for (let x = 0; x < T; x += 6) {
    const w = 2 + rng.int(3);
    for (let y = 0; y < T; y++) {
      const sway = Math.round(Math.sin((y / 64) * Math.PI * 2 + x) * 1.5);
      for (let k = 0; k < w; k++) {
        pxc(t, x + k + sway, y, shade(p.wood, k === 0 ? 0.55 : 1.05), 4, rng);
      }
    }
  }
  // a dead knot
  disc(t, 20 + rng.int(20), 20 + rng.int(20), 2, shade(p.wood, 0.5), 2, rng);
  return t;
}

/* --------------------------------------------------------------- exports */

export const TEXTURE_NAMES = [
  'gravel', 'tiles', 'grass', 'sand', 'water', 'tatami',
  'paperwall', 'plaster', 'brick', 'planks', 'stone', 'roof',
  'door', 'glyphs', 'eyes', 'checks', 'waves',
  'thatch', 'path', 'bark',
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
  thatch: texThatch,
  path: texPath,
  bark: texBark,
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
