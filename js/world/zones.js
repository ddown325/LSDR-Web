/* LSDR-Web — the six dream zones and how they link to each other.
 *
 * area: the graph contribution logged when the dreamer enters this zone
 * (dynamicness, upperness) — mirroring the original's area logging.
 */

import { Rng, hashSeed } from '../core/rng.js';
import { genVillage } from './gen/village.js';
import { genField } from './gen/field.js';
import { genCorridors } from './gen/corridors.js';
import { genVoid } from './gen/void.js';
import { genGarden } from './gen/garden.js';
import { genShore } from './gen/shore.js';

export const ZONES = {
  village: {
    name: 'the village',
    area: [0, 1],
    footstep: 'gravel',
    generate: genVillage,
    links: { corridors: 3, field: 2.5, garden: 2, shore: 1.5, void: 1 },
  },
  field: {
    name: 'the field',
    area: [2, 1],
    footstep: 'grass',
    generate: genField,
    links: { village: 3, shore: 2.5, garden: 2.5, corridors: 1, void: 1 },
  },
  corridors: {
    name: 'the corridors',
    area: [-1, -1],
    footstep: 'wood',
    generate: genCorridors,
    links: { village: 3.5, void: 2.5, field: 2, garden: 1, shore: 1 },
  },
  void: {
    name: 'the void',
    area: [-2, -2],
    footstep: 'stone',
    generate: genVoid,
    links: { field: 3, village: 2.5, garden: 2, corridors: 1.5, shore: 1 },
  },
  garden: {
    name: 'the garden',
    area: [1, 2],
    footstep: 'grass',
    generate: genGarden,
    links: { village: 2.5, shore: 2.5, field: 2, corridors: 1.5, void: 1.5 },
  },
  shore: {
    name: 'the shore',
    area: [2, 2],
    footstep: 'sand',
    generate: genShore,
    links: { field: 3, garden: 2.5, village: 2.5, void: 1, corridors: 1 },
  },
};

export const ZONE_IDS = Object.keys(ZONES);

/** Which zone the day's dream starts in (deterministic per day). */
export function pickStartZone(day) {
  const rng = new Rng(hashSeed(day, 77));
  return ZONE_IDS[rng.int(ZONE_IDS.length)];
}

/** Weighted pick of a link target from a zone. */
export function pickLinkTarget(zoneId, rng) {
  const w = ZONES[zoneId].links;
  const keys = Object.keys(w);
  let total = 0;
  for (const k of keys) total += w[k];
  let r = rng.next() * total;
  for (const k of keys) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return keys[0];
}
