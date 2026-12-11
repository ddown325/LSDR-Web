/* LSDR-Web — texture sets and palettes.
 *
 * The original game cycles four texture sets — Normal, Kanji, Downer,
 * Upper — and LSD: Revamped (MIT) mirrors those names; this homage uses
 * the same four common words for its own art direction. Every palette
 * here drives both the procedural textures and the sky / fog colors.
 */

export const TEXTURE_SETS = ['normal', 'kanji', 'downer', 'upper'];

export const PALETTES = {
  normal: {
    label: 'Normal',
    skyTop: [96, 148, 196],
    skyHorizon: [226, 214, 182],
    fog: [216, 210, 186],
    sun: { color: [248, 232, 178], r: 12, moon: false },
    stars: 0,
    base: [196, 186, 158],
    ground: [188, 174, 138],
    grass: [138, 148, 92],
    water: [64, 108, 158],
    sand: [222, 208, 172],
    wall: [214, 200, 166],
    wood: [148, 108, 70],
    accent: [186, 62, 58],
    deep: [42, 46, 60],
    pale: [242, 236, 220],
    fogFar: 1.0,
    musicRoot: 220.0,
  },
  kanji: {
    label: 'Kanji',
    skyTop: [172, 172, 168],
    skyHorizon: [206, 200, 190],
    fog: [200, 196, 186],
    sun: { color: [232, 226, 210], r: 9, moon: false },
    stars: 0,
    base: [210, 204, 190],
    ground: [198, 192, 178],
    grass: [150, 150, 116],
    water: [130, 134, 136],
    sand: [210, 204, 190],
    wall: [230, 224, 208],
    wood: [120, 104, 80],
    accent: [176, 44, 44],
    deep: [30, 30, 34],
    pale: [240, 238, 230],
    fogFar: 0.8,
    musicRoot: 174.6,
  },
  downer: {
    label: 'Downer',
    skyTop: [10, 12, 26],
    skyHorizon: [48, 54, 74],
    fog: [40, 44, 62],
    sun: { color: [212, 214, 224], r: 8, moon: true },
    stars: 1.0,
    base: [92, 96, 116],
    ground: [84, 88, 104],
    grass: [66, 82, 78],
    water: [26, 34, 58],
    sand: [110, 112, 122],
    wall: [104, 108, 124],
    wood: [72, 62, 58],
    accent: [122, 46, 74],
    deep: [14, 16, 24],
    pale: [148, 152, 168],
    fogFar: 0.62,
    musicRoot: 130.8,
  },
  upper: {
    label: 'Upper',
    skyTop: [226, 132, 96],
    skyHorizon: [248, 216, 168],
    fog: [242, 208, 160],
    sun: { color: [252, 236, 190], r: 14, moon: false },
    stars: 0.15,
    base: [232, 186, 140],
    ground: [226, 178, 128],
    grass: [186, 170, 96],
    water: [206, 148, 120],
    sand: [240, 214, 168],
    wall: [238, 196, 150],
    wood: [156, 104, 66],
    accent: [216, 84, 60],
    deep: [72, 40, 44],
    pale: [252, 236, 206],
    fogFar: 1.1,
    musicRoot: 164.8,
  },
};

/** Convert a palette to greyscale in place (grey days, every 25th day). */
export function greyify(p) {
  const g = {};
  for (const [key, val] of Object.entries(p)) {
    if (Array.isArray(val)) {
      const l = 0.299 * val[0] + 0.587 * val[1] + 0.114 * val[2];
      g[key] = [l, l, l];
    } else if (typeof val === 'object' && val !== null) {
      g[key] = { ...val };
      const l = 0.299 * val.color[0] + 0.587 * val.color[1] + 0.114 * val.color[2];
      g[key].color = [l, l, l];
    } else {
      g[key] = val;
    }
  }
  return g;
}

/** Pick a texture set index for a given day (deterministic). */
export function setForDay(day) {
  return (Math.imul(day ^ 0x9e3779b9, 0x85ebca6b) >>> 0) % TEXTURE_SETS.length;
}
