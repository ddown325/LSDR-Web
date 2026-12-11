/* LSDR-Web — main: state machine wiring dreams, screens, audio and
 * the renderer together. States: title (attract mode) → daycard →
 * dream → (pause) → results → title. After day 365: the ending.
 */

import { Renderer } from './render/renderer.js';
import { Save } from './meta/save.js';
import { Input } from './core/input.js';
import { Loop } from './core/loop.js';
import { AudioEngine } from './audio/engine.js';
import { Screens } from './ui/screens.js';
import { Hud } from './ui/hud.js';
import { Dream } from './world/dream.js';
import { entitiesToBillboards, updateEntities } from './world/entities.js';
import { ZONES, pickStartZone } from './world/zones.js';
import { Rng, hashSeed } from './core/rng.js';
import { PALETTES, TEXTURE_SETS, setForDay, greyify } from './render/palettes.js';
import { buildTextures } from './render/textures.js';
import { buildSprites } from './render/sprites.js';

const canvas = document.getElementById('view');
const uiRoot = document.getElementById('ui');
const stage = document.getElementById('stage');
const renderer = new Renderer(canvas);
const save = new Save();
const input = new Input();
input.attach(canvas);
const audio = new AudioEngine();
const screens = new Screens(uiRoot);
const hud = new Hud(stage);

const fadeEl = document.createElement('div');
fadeEl.className = 'fade';
stage.appendChild(fadeEl);

let state = 'title';
let dream = null;
let time = 0;
let attract = null;

function settings() {
  return save.data.settings;
}

function applyCrt() {
  document.body.classList.toggle('no-crt', !settings().crt);
}

function fadeTo(on, ms = 700) {
  fadeEl.style.transition = `opacity ${ms}ms linear`;
  fadeEl.style.opacity = on ? '1' : '0';
}

function instantBlackThenFadeIn(ms = 650) {
  fadeEl.style.transition = 'none';
  fadeEl.style.opacity = '1';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      fadeEl.style.transition = `opacity ${ms}ms linear`;
      fadeEl.style.opacity = '0';
    });
  });
}

/* ------------------------------------------------------------ attract mode */

function buildStyleFor(day) {
  const idx = setForDay(day);
  const id = TEXTURE_SETS[idx];
  let pal = PALETTES[id];
  if (day % 25 === 0) pal = greyify(pal);
  const seed = hashSeed(day, idx);
  return { id, palette: pal, texSet: buildTextures(pal, seed), sprites: buildSprites(pal, seed) };
}

function ensureAttract() {
  const day = save.data.day;
  const style = buildStyleFor(day);
  const zoneId = pickStartZone(day);
  const rng = new Rng(hashSeed(day, 0, zoneId.length * 13, zoneId.charCodeAt(1) || 51));
  const zone = ZONES[zoneId].generate(rng);
  zone.name = ZONES[zoneId].name;
  attract = { style, zone, ang: rng.range(0, Math.PI * 2), t: 0 };
}

const fakeFarPlayer = { x: 9999, z: 9999 };

function updateAttract(dt) {
  attract.t += dt;
  attract.ang += dt * 0.06;
  const ev = { contributions: [], seen: [], wake: null };
  updateEntities(attract.zone, fakeFarPlayer, dt, time, ev);
  if (attract.zone.waterMeshes) {
    for (const m of attract.zone.waterMeshes) m.uScroll = (m.uScroll + dt * 2.2) % 64;
  }
}

function renderAttract() {
  const a = attract;
  const R = 20;
  const x = Math.sin(a.ang) * R;
  const z = Math.cos(a.ang) * R;
  const fx = -x;
  const fz = -z;
  const cam = {
    x,
    y: 3.4 + Math.sin(a.t * 0.13) * 0.6,
    z,
    yaw: Math.atan2(fx, -fz),
    pitch: -0.1 + Math.sin(a.t * 0.09) * 0.06,
  };
  const bbs = a.zone.billboards.concat(entitiesToBillboards(a.zone, time));
  renderer.render(a.zone, cam, a.style.texSet, a.style.sprites, bbs, a.style.palette, time);
}

function renderDream() {
  const d = dream;
  const cam = {
    x: d.player.x,
    y: d.player.y,
    z: d.player.z,
    yaw: d.player.yaw,
    pitch: d.player.pitch,
  };
  const bbs = d.zone.billboards.concat(entitiesToBillboards(d.zone, d.time));
  renderer.render(d.zone, cam, d.style.texSet, d.style.sprites, bbs, d.style.palette, d.time);
}

/* ----------------------------------------------------------------- screens */

function showTitle() {
  state = 'title';
  input.enabled = false;
  input.releaseLock();
  hud.hide();
  audio.stopAmbience();
  ensureAttract();
  screens.title(save, {
    begin: startDreamFlow,
    graph: () => screens.graphPanel(save, showTitle),
    journal: () => screens.journalPanel(save, showTitle),
    options: () => screens.optionsPanel(settings(), onSettingsChange, showTitle, onReset),
    about: () => screens.aboutPanel(showTitle),
  });
}

function startDreamFlow() {
  audio.init(settings().vol);
  audio.resume();
  const day = save.data.day;
  const first = save.data.totals.dreams === 0;
  state = 'daycard';
  fadeTo(true, 500);
  setTimeout(() => {
    screens.dayCard(day, first, () => beginDream(day));
  }, 540);
}

function beginDream(day) {
  screens.clear(); // remove the day card
  dream = new Dream({
    day,
    save,
    settings: settings(),
    input,
    audio,
    hooks: {
      onWake: onWake,
      onLink: onLink,
      onZone: (zone) => {
        hud.zone(zone.name);
        audio.startAmbience(zone.id, dream.style.id);
      },
      onChime: () => audio.chime(),
    },
  });
  dream.begin();
  state = 'dream';
  input.enabled = true;
  input.requestLock();
  fadeTo(false, 1250); // FADE_IN_SECS_DAY_START
}

function onLink() {
  audio.link();
  instantBlackThenFadeIn(650);
}

function onWake(result) {
  state = 'results';
  input.enabled = false;
  input.releaseLock();
  audio.stopAmbience();
  audio.wake();
  const wasFinal = save.addDream(result);
  fadeTo(true, 900);
  setTimeout(() => {
    screens.results(result, () => {
      if (wasFinal) showEnding();
      else showTitle();
    });
  }, 950);
}

function showEnding() {
  state = 'ending';
  screens.ending(save, () => showTitle());
}

function onSettingsChange() {
  audio.setVolume(settings().vol);
  applyCrt();
  save.persist();
  audio.blip();
}

function onReset() {
  if (window.confirm('erase every dream, the whole journal and the graph?')) {
    save.reset();
    audio.stopAmbience();
    showTitle();
  }
}

/* ------------------------------------------------------------------- pause */

function doPause() {
  if (state !== 'dream') return;
  state = 'pause';
  input.enabled = false;
  input.releaseLock();
  screens.pausePanel({
    resume: () => {
      state = 'dream';
      input.enabled = true;
      screens.clear();
      input.requestLock();
    },
    wake: () => {
      screens.clear();
      if (dream) dream.wake('quit');
    },
    quit: () => {
      screens.clear();
      audio.stopAmbience();
      showTitle();
    },
  });
}

input.onPause = doPause;

/* -------------------------------------------------------------------- loop */

const loop = new Loop((dt) => {
  time += dt;

  if (state === 'title' && attract) {
    updateAttract(dt);
    renderAttract();
  } else if (state === 'dream' && dream) {
    dream.update(dt);
    if (state === 'dream') renderDream();
  } else if (state === 'pause' && dream) {
    // hold the last frame under the menu; no update, no render
  }

  audio.tickMelody(dt);
});

applyCrt();
showTitle();
loop.start();
