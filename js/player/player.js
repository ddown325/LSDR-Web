/* LSDR-Web — the dreamer.
 *
 * Slow walk, slightly faster run, mouse look with pointer lock and
 * keyboard turning as fallback. There are no other controls: you touch
 * things by walking into them, like the game this one dreams of.
 */

import { clamp } from '../core/math3d.js';
import { resolveCircle } from '../world/collisions.js';

const EYE = 1.55;
const RADIUS = 0.35;

export class Player {
  constructor() {
    this.x = 0;
    this.z = 0;
    this.y = EYE;
    this.yaw = 0;
    this.pitch = 0;
    this.stride = 0;
    this.floatT = 0;
  }

  /** returns float time (void drifting) */
  update(dt, input, zone, audio, stats, settings) {
    const look = input.consumeLook();
    const sens = 0.0021 * (settings.sens || 1);
    this.yaw += look.dx * sens;
    this.pitch += (settings.invertY ? 1 : -1) * look.dy * sens;
    const turn = input.turning();
    this.yaw += turn.t * 1.7 * dt;
    this.pitch += turn.p * 1.2 * dt;
    this.pitch = clamp(this.pitch, -1.35, 1.35);

    const ax = input.axes();
    const fwdX = Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = Math.sin(this.yaw);

    let mx = fwdX * ax.y + rightX * ax.x;
    let mz = fwdZ * ax.y + rightZ * ax.x;
    const ml = Math.hypot(mx, mz);

    if (ml > 0.01) {
      mx /= ml;
      mz /= ml;
      const speed = input.running() ? 4.4 : 2.9;
      const step = speed * dt;
      this.x += mx * step;
      this.z += mz * step;
      stats.distance += step;
      this.stride += step;
      if (this.stride > 0.85) {
        this.stride = 0;
        if (audio) audio.footstep(zone.footstep);
      }
    } else {
      stats.idleTime += dt;
    }

    const [cx, cz] = resolveCircle(this.x, this.z, RADIUS, zone.colliders);
    this.x = clamp(cx, zone.bounds.x0 + 0.4, zone.bounds.x1 - 0.4);
    this.z = clamp(cz, zone.bounds.z0 + 0.4, zone.bounds.z1 - 0.4);

    // vertical: platforms (void) or flat ground
    let ground = zone.groundY || 0;
    let onPlatform = false;
    for (const p of zone.platforms) {
      if (this.x > p.x0 && this.x < p.x1 && this.z > p.z0 && this.z < p.z1) {
        if (p.top >= ground) ground = p.top;
        onPlatform = true;
      }
    }
    const targetY = ground + EYE;
    this.y += (targetY - this.y) * Math.min(1, dt * 7);
    // drifting off into the void only matters in zones that have one
    if (zone.void && !onPlatform) this.floatT += dt;
    else this.floatT = 0;

    return this.floatT;
  }
}
