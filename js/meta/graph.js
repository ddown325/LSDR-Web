/* LSDR-Web — the Upper/Downer graph.
 *
 * During a dream, areas and entities log (dynamicness, upperness)
 * contributions; the day's point is their average nudged by how the
 * dreamer behaved. Plotted x: static..dynamic, y: downer..upper.
 */

import { clamp } from '../core/math3d.js';

export function computePoint(contributions, stats, cause) {
  const n = Math.max(1, contributions.length);
  let dyn = 0;
  let up = 0;
  for (const c of contributions) {
    dyn += c[0];
    up += c[1];
  }
  dyn /= n;
  up /= n;

  // walking is dynamic; standing still is static and a little downer
  dyn += Math.min(2, stats.distance / 60) * 0.5;
  if (stats.idleTime > 90) {
    dyn -= 1;
    up -= 0.5;
  }
  if (stats.links >= 3) {
    dyn += 0.5;
    up += 0.3;
  }
  if (cause === 'shadow') up -= 1.5;
  if (cause === 'timer') up += 0.2;

  return { dyn: clamp(dyn / 3, -1, 1), up: clamp(up / 3, -1, 1) };
}

export const ZONE_COLORS = {
  village: '#c9a86a',
  field: '#8fbf6a',
  corridors: '#9a9ab0',
  void: '#6f6fd0',
  garden: '#e0a0c0',
  shore: '#66c0d0',
};
