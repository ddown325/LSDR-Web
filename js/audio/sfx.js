/* LSDR-Web — sound effects: footsteps, the link whoosh, waking,
 * the day gong, chimes and menu blips. All synthesized. */

import { makeNoiseBuffer } from './ambience.js';

let sharedNoise = null;

function noiseBuf(ctx) {
  if (!sharedNoise || sharedNoise.sampleRate !== ctx.sampleRate) {
    sharedNoise = makeNoiseBuffer(ctx, 1.2);
  }
  return sharedNoise;
}

function burst(ctx, out, { freq = 600, Q = 0.8, dur = 0.08, vol = 0.22, type = 'lowpass', when = 0 }) {
  const t = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf(ctx);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = Q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function tone(ctx, out, { freq, dur = 0.5, vol = 0.1, type = 'sine', when = 0, glideTo = null, glideTime = 0.8 }) {
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glideTo) o.frequency.linearRampToValueAtTime(glideTo, t + glideTime);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.1);
}

const STEP_TONE = {
  sand: 240,
  grass: 380,
  gravel: 520,
  wood: 700,
  stone: 1050,
};

export function sfxFootstep(ctx, out, surface) {
  const f = STEP_TONE[surface] || 500;
  burst(ctx, out, { freq: f, Q: 0.7, dur: 0.06, vol: 0.16 });
  if (surface === 'sand' || surface === 'grass') {
    burst(ctx, out, { freq: 180, Q: 1, dur: 0.1, vol: 0.06 });
  }
}

export function sfxLink(ctx, out) {
  // the whoosh of somewhere else
  burst(ctx, out, { freq: 1400, Q: 1.4, dur: 0.5, vol: 0.2, type: 'bandpass' });
  burst(ctx, out, { freq: 500, Q: 1.0, dur: 0.7, vol: 0.12, type: 'bandpass', when: 0.12 });
  tone(ctx, out, { freq: 620, glideTo: 180, glideTime: 0.7, dur: 0.8, vol: 0.05, type: 'sine' });
}

export function sfxWake(ctx, out) {
  tone(ctx, out, { freq: 180, glideTo: 640, glideTime: 1.1, dur: 1.3, vol: 0.07 });
  tone(ctx, out, { freq: 185, glideTo: 655, glideTime: 1.1, dur: 1.3, vol: 0.07, when: 0.05 });
  burst(ctx, out, { freq: 900, Q: 0.6, dur: 1.0, vol: 0.1, when: 0.1 });
}

export function sfxGong(ctx, out) {
  tone(ctx, out, { freq: 82, dur: 3.2, vol: 0.16 });
  tone(ctx, out, { freq: 164, dur: 2.4, vol: 0.05, when: 0.02 });
  tone(ctx, out, { freq: 246.5, dur: 1.2, vol: 0.02, when: 0.01 });
}

export function sfxChime(ctx, out) {
  tone(ctx, out, { freq: 1320, dur: 0.5, vol: 0.05 });
  tone(ctx, out, { freq: 1980, dur: 0.4, vol: 0.03, when: 0.06 });
}

export function sfxBlip(ctx, out) {
  tone(ctx, out, { freq: 660, dur: 0.07, vol: 0.05, type: 'square' });
}
