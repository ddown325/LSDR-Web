/* LSDR-Web — one dream session: the 365-day loop.
 *
 * Faithful constants mirrored from the MIT-licensed LSD: Revamped C#
 * source (and, behind it, the original game):
 *   - 365 days, an ending after the last day of the year
 *   - dream length: random 60..360 s when "authentic"
 *   - CHANCE_TO_SWITCH_TEXTURES_WHEN_LINKING = 1-in-2
 *   - next day starts facing the way the last dream ended
 * Every 25th day here is a grey day (this homage's own flourish).
 */

import { Rng, hashSeed } from '../core/rng.js';
import { PALETTES, TEXTURE_SETS, setForDay, greyify } from '../render/palettes.js';
import { buildTextures } from '../render/textures.js';
import { buildSprites } from '../render/sprites.js';
import { ZONES, pickStartZone, pickLinkTarget } from './zones.js';
import { updateEntities } from './entities.js';
import { Player } from '../player/player.js';
import { computePoint } from '../meta/graph.js';
import { writeJournal } from '../meta/journal.js';

export class Dream {
  constructor({ day, save, settings, input, audio, hooks }) {
    this.day = day;
    this.save = save;
    this.settings = settings;
    this.input = input;
    this.audio = audio;
    this.hooks = hooks; // { onWake(result), onLink(), onZone(zone), onChime() }
    this.state = 'dreaming';
    this.linkCount = 0;
    this.stats = { distance: 0, idleTime: 0, links: 0, seen: [], zones: [] };
    this.contributions = [];
    this.player = new Player();
    this.time = 0;
  }

  begin() {
    this.setStyle(setForDay(this.day));
    const startZone = pickStartZone(this.day);
    this.enterZone(startZone, true);

    const len = this.settings.length;
    if (len === 'authentic') {
      const rng = new Rng(hashSeed(this.day, 5));
      this.timer = rng.range(60, 360);
    } else {
      this.timer = len === 'short' ? 120 : 600;
    }

    // the next day starts facing the way the last dream ended
    const lastYaw = this.save.data.lastYaw;
    if (lastYaw !== null && lastYaw !== undefined) {
      this.player.yaw = lastYaw;
    } else {
      this.player.yaw = this.zone.spawn.yaw;
    }
    this.hooks.onZone(this.zone);
  }

  setStyle(idx) {
    const id = TEXTURE_SETS[idx];
    let pal = PALETTES[id];
    this.grey = this.day % 25 === 0;
    if (this.grey) pal = greyify(pal);
    this.style = { id, palette: pal, texSet: null, sprites: null };
    const seed = hashSeed(this.day, idx);
    this.style.texSet = buildTextures(pal, seed);
    this.style.sprites = buildSprites(pal, seed);
  }

  enterZone(zoneId, first = false) {
    const rng = new Rng(hashSeed(this.day, this.linkCount, zoneId.length * 31, zoneId.charCodeAt(0)));
    this.zone = ZONES[zoneId].generate(rng);
    this.stats.zones.push(zoneId);
    this.contributions.push(ZONES[zoneId].area);
    const p = this.player;
    p.x = this.zone.spawn.x;
    p.z = this.zone.spawn.z;
    p.y = (this.zone.spawnPlatformTop ?? this.zone.groundY) + 1.55;
    p.floatT = 0;
    if (first) p.yaw = this.zone.spawn.yaw;
    this.hooks.onZone(this.zone);
  }

  update(dt) {
    if (this.state !== 'dreaming') return;
    this.time += dt;

    const floatT = this.player.update(dt, this.input, this.zone, this.audio, this.stats, this.settings);
    if (floatT > 4) {
      // drifting in the void: the dream gently puts you back
      this.contributions.push([-1, -1]);
      this.player.x = this.zone.spawn.x;
      this.player.z = this.zone.spawn.z;
      this.player.floatT = 0;
      this.player.y = (this.zone.spawnPlatformTop ?? this.zone.groundY) + 1.55;
      this.hooks.onLink();
    }

    const events = { contributions: [], seen: [], wake: null };
    updateEntities(this.zone, this.player, dt, this.time, events);
    let newSeen = false;
    for (const c of events.contributions) this.contributions.push(c);
    for (const s of events.seen) {
      if (!this.stats.seen.includes(s)) {
        this.stats.seen.push(s);
        newSeen = true;
      }
    }
    if (newSeen && this.hooks.onChime) this.hooks.onChime();

    // animated water
    if (this.zone.waterMeshes) {
      for (const m of this.zone.waterMeshes) m.uScroll = (m.uScroll + dt * 2.2) % 64;
    }

    // link triggers
    for (const l of this.zone.links) {
      if (
        this.player.x > l.x0 - 0.3 && this.player.x < l.x1 + 0.3 &&
        this.player.z > l.z0 - 0.3 && this.player.z < l.z1 + 0.3
      ) {
        this.doLink(l);
        return;
      }
    }

    if (events.wake) {
      this.wake(events.wake);
      return;
    }

    this.timer -= dt;
    if (this.timer <= 0) this.wake('timer');
  }

  doLink(l) {
    this.stats.links++;
    const rng = new Rng(hashSeed(this.day, this.linkCount, 991));
    const target = l.target || pickLinkTarget(this.zone.id, rng);
    // one-in-two chance to switch texture sets when linking
    if (rng.oneIn(2)) this.setStyle(rng.int(TEXTURE_SETS.length));
    this.linkCount++;
    this.hooks.onLink();
    this.enterZone(target);
  }

  wake(cause) {
    if (this.state !== 'dreaming') return;
    this.state = 'awake';
    this.save.data.lastYaw = this.player.yaw;

    const point = computePoint(this.contributions, this.stats, cause);
    const jrng = new Rng(hashSeed(this.day, 5, 12));
    const journal = writeJournal(this.day, {
      zone: this.zone.name,
      links: this.stats.links,
      seen: this.stats.seen,
      cause,
    }, jrng);

    this.result = {
      day: this.day,
      point,
      journal,
      cause,
      links: this.stats.links,
      distance: Math.round(this.stats.distance),
      zones: this.stats.zones,
      seen: this.stats.seen,
      grey: this.grey,
    };
    this.hooks.onWake(this.result);
  }
}
