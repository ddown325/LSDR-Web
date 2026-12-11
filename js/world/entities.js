/* LSDR-Web — entities: the things that live in dreams.
 *
 * Every entity has a sprite, a wandering behaviour and a graph
 * contribution logged the first time the dreamer gets close to it.
 * The shadow is the one that ends the dream on touch.
 */

const DEFS = {
  walker: { sprite: 'walker', w: 1.5, h: 2.1, contribution: [0, -1] },
  shadow: { sprite: 'shadow', w: 1.6, h: 2.5, contribution: [0, -3], wake: true },
  deer: { sprite: 'deer', w: 2.2, h: 2.2, contribution: [1, 1] },
  koi: { sprite: 'koi', w: 1.2, h: 1.2, contribution: [0, 1] },
  face: { sprite: 'face', w: 1.7, h: 2.2, contribution: [0, -1] },
};

function clampBounds(e, zone) {
  const b = zone.bounds;
  if (e.x < b.x0 + 1) e.x = b.x0 + 1;
  if (e.x > b.x1 - 1) e.x = b.x1 - 1;
  if (e.z < b.z0 + 1) e.z = b.z0 + 1;
  if (e.z > b.z1 - 1) e.z = b.z1 - 1;
}

function wander(e, zone, dt, speed) {
  e.turnT = (e.turnT || 0) - dt;
  if (e.turnT <= 0) {
    e.dir += (Math.random() - 0.5) * 2.2;
    e.turnT = 3 + Math.random() * 5;
  }
  e.x += Math.sin(e.dir) * speed * dt;
  e.z += Math.cos(e.dir) * speed * dt;
  clampBounds(e, zone);
}

export function updateEntities(zone, player, dt, time, events) {
  for (const e of zone.entities) {
    const def = DEFS[e.type];
    if (!def) continue;

    switch (e.type) {
      case 'walker':
        wander(e, zone, dt, 1.1);
        break;

      case 'shadow': {
        // it always comes toward the dreamer
        const dx = player.x - e.x;
        const dz = player.z - e.z;
        const d = Math.hypot(dx, dz) || 1;
        e.dir = Math.atan2(dx, dz);
        const sp = 1.35 + 0.25 * Math.sin(time * 0.7);
        e.x += (dx / d) * sp * dt;
        e.z += (dz / d) * sp * dt;
        clampBounds(e, zone);
        break;
      }

      case 'deer': {
        const dx = e.x - player.x;
        const dz = e.z - player.z;
        const d = Math.hypot(dx, dz);
        if (d < 8) {
          e.dir = Math.atan2(dx, dz);
          e.x += (dx / (d || 1)) * 4.2 * dt;
          e.z += (dz / (d || 1)) * 4.2 * dt;
        } else {
          wander(e, zone, dt, 0.9);
        }
        clampBounds(e, zone);
        break;
      }

      case 'koi': {
        e.t = (e.t || 0) + dt * (e.speed || 0.8);
        e.x = e.cx + Math.cos(e.t) * e.orbit;
        e.z = e.cz + Math.sin(e.t) * e.orbit;
        break;
      }

      case 'face': {
        if (e.orbit) {
          e.t = (e.t || 0) + dt * (e.speed || 0.2);
          e.x = e.homeX ?? (e.homeX = e.x);
          e.z = e.homeZ ?? (e.homeZ = e.z);
          e.x = e.homeX + Math.cos(e.t) * e.orbit;
          e.z = e.homeZ + Math.sin(e.t) * e.orbit;
        }
        break;
      }

      default:
        break;
    }

    // proximity: contributions and the shadow's touch
    const dx = e.x - player.x;
    const dz = e.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (!e._seen && dist < 7) {
      e._seen = true;
      events.contributions.push(def.contribution);
      events.seen.push(e.type);
    }
    if (def.wake && dist < 1.0) events.wake = 'shadow';
  }
}

/** Entity billboards for the renderer (positions + sprite sizes). */
export function entitiesToBillboards(zone, time) {
  const out = [];
  for (const e of zone.entities) {
    const def = DEFS[e.type];
    if (!def) continue;
    let y = e.y !== undefined ? e.y : 0;
    if (e.type === 'face') y += Math.sin(time * 0.5 + (e.bob || 0)) * 0.3;
    if (e.type === 'koi') y = (e.y !== undefined ? e.y : 0.06);
    out.push({ sprite: def.sprite, x: e.x, y, z: e.z, w: def.w, h: def.h });
  }
  return out;
}
