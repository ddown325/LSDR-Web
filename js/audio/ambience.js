/* LSDR-Web — ambience per zone: drones, wind, waves, hum.
 * Each zone's sound is built from oscillators and filtered noise, then
 * cross-faded away when the dream moves on.
 */

import { PALETTES } from '../render/palettes.js';

export function makeNoiseBuffer(ctx, seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function osc(ctx, type, freq, gainVal, dest) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.value = gainVal;
  o.connect(g);
  g.connect(dest);
  o.start();
  return { o, g };
}

function noise(ctx, buf, filterType, freq, Q, gainVal, dest) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = filterType;
  f.frequency.value = freq;
  f.Q.value = Q;
  const g = ctx.createGain();
  g.gain.value = gainVal;
  src.connect(f);
  f.connect(g);
  g.connect(dest);
  src.start();
  return { src, g, f };
}

export function createAmbience(ctx, out, zoneId, styleId) {
  const nodes = [];
  const buf = makeNoiseBuffer(ctx, 2.5);
  const pal = PALETTES[styleId] || PALETTES.normal;
  const root = (pal.musicRoot || 220) / 2;

  // the drone every dream hums
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  lp.connect(out);
  nodes.push(
    osc(ctx, 'triangle', root, 0.045, lp),
    osc(ctx, 'sine', root * 1.5 + 0.7, 0.03, lp),
    osc(ctx, 'sine', root * 2 - 1.1, 0.014, lp),
  );

  // slow wind, breathing
  const wind = noise(ctx, buf, 'bandpass', 400, 0.55, 0.0, out);
  nodes.push(wind);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.016;
  lfo.connect(lfoGain);
  lfoGain.connect(wind.g.gain);
  wind.g.gain.value = 0.014;
  lfo.start();
  nodes.push({ o: lfo, g: lfoGain });

  // per-zone voices
  if (zoneId === 'shore' || zoneId === 'garden') {
    const waves = noise(ctx, buf, 'lowpass', 520, 0.4, 0.0, out);
    const wl = ctx.createOscillator();
    wl.frequency.value = 0.06;
    const wlg = ctx.createGain();
    wlg.gain.value = 0.05;
    wl.connect(wlg);
    wlg.connect(waves.g.gain);
    waves.g.gain.value = 0.04;
    wl.start();
    nodes.push(waves, { o: wl, g: wlg });
  }

  if (zoneId === 'corridors') {
    nodes.push(osc(ctx, 'sine', 92, 0.012, out));
    nodes.push(noise(ctx, buf, 'bandpass', 1600, 0.7, 0.006, out));
  }

  if (zoneId === 'void') {
    nodes.push(osc(ctx, 'sine', 55, 0.05, out));
    nodes.push(osc(ctx, 'sine', 55 * 1.007, 0.035, out));
  }

  if (zoneId === 'village' || zoneId === 'field') {
    nodes.push(osc(ctx, 'sine', root * 3.02, 0.008, out));
  }

  let stopped = false;
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      for (const n of nodes) {
        try {
          if (n.o) {
            if (n.o.stop) n.o.stop(t + 2.2);
            if (n.g) n.g.gain.setTargetAtTime(0, t, 0.7);
          }
          if (n.src) {
            n.src.stop(t + 2.2);
            if (n.g) n.g.gain.setTargetAtTime(0, t, 0.7);
          }
        } catch (e) {
          /* already gone */
        }
      }
    },
  };
}
