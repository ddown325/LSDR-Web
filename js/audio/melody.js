/* LSDR-Web — the generative melody: sparse plucked notes from a
 * pentatonic scale, one per few seconds, swimming in feedback delay.
 * The scale root follows the day's texture set.
 */

import { PALETTES } from '../render/palettes.js';

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17];

export function createMelody(ctx, out, styleId) {
  let stopped = false;

  const dry = ctx.createGain();
  dry.gain.value = 0.6;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;

  const delay = ctx.createDelay(1.5);
  delay.delayTime.value = 0.42;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.38;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2400;

  dry.connect(out);
  wet.connect(delay);
  delay.connect(lp);
  lp.connect(feedback);
  feedback.connect(delay);
  lp.connect(out);

  let nextIn = 2 + Math.random() * 6;

  function pluck() {
    const pal = PALETTES[styleId] || PALETTES.normal;
    const root = (pal.musicRoot || 220) * 2;
    const semi = SCALE[Math.floor(Math.random() * SCALE.length)];
    const freq = root * Math.pow(2, semi / 12);

    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    o.connect(g);
    g.connect(dry);
    g.connect(wet);
    o.start(t);
    o.stop(t + 1.8);
  }

  return {
    tick(dt) {
      if (stopped) return;
      nextIn -= dt;
      if (nextIn <= 0) {
        nextIn = 2.5 + Math.random() * 6.5;
        if (Math.random() < 0.82) pluck();
      }
    },
    stop() {
      if (stopped) return;
      stopped = true;
      try {
        dry.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
        wet.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
        feedback.gain.setTargetAtTime(0, ctx.currentTime, 0.5);
      } catch (e) {
        /* fine */
      }
    },
  };
}
