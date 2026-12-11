/* LSDR-Web — WebAudio engine: master chain, ambience bus, sfx bus and
 * the generative melody. Everything is synthesized; the project has
 * no audio files (and certainly none of the original game's music). */

import { createAmbience } from './ambience.js';
import { createMelody } from './melody.js';
import { sfxFootstep, sfxLink, sfxWake, sfxGong, sfxChime, sfxBlip } from './sfx.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambBus = null;
    this.sfxBus = null;
    this.melBus = null;
    this._amb = null;
    this._mel = null;
    this.vol = 0.7;
  }

  init(vol) {
    if (vol !== undefined) this.vol = vol;
    if (this.ctx) {
      this.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch (e) {
      return false;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.vol;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    this.master.connect(comp);
    comp.connect(ctx.destination);
    this.ambBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.melBus = ctx.createGain();
    this.ambBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.melBus.connect(this.master);
    return true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v) {
    this.vol = v;
    if (this.master) this.master.gain.value = v;
  }

  startAmbience(zoneId, styleId) {
    if (!this.ctx) return;
    this.stopAmbience();
    this._amb = createAmbience(this.ctx, this.ambBus, zoneId, styleId);
    this._mel = createMelody(this.ctx, this.melBus, styleId);
  }

  stopAmbience() {
    if (this._amb) this._amb.stop();
    if (this._mel) this._mel.stop();
    this._amb = null;
    this._mel = null;
  }

  tickMelody(dt) {
    if (this._mel) this._mel.tick(dt);
  }

  footstep(surface) {
    if (this.ctx) sfxFootstep(this.ctx, this.sfxBus, surface);
  }

  link() {
    if (this.ctx) sfxLink(this.ctx, this.sfxBus);
  }

  wake() {
    if (this.ctx) sfxWake(this.ctx, this.sfxBus);
  }

  gong() {
    if (this.ctx) sfxGong(this.ctx, this.sfxBus);
  }

  chime() {
    if (this.ctx) sfxChime(this.ctx, this.sfxBus);
  }

  blip() {
    if (this.ctx) sfxBlip(this.ctx, this.sfxBus);
  }
}
