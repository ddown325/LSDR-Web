# LSDR-Web — architecture

A dependency-free ES-module game. No bundler, no engine, no asset files.
The only runtime requirement is a browser that ships ES modules and WebAudio.
Everything below lives in `js/` — 34 JS modules, ~4,100 lines; the DOM side is
three CSS files and one `index.html`.

```
index.html
 ├─ css/main.css   — 4:3 stage scaling, canvas pixelated upscale
 ├─ css/ui.css     — screens, menus, HUD, graph view
 ├─ css/crt.css    — static scanlines + vignette overlay (toggleable)
 └─ js/main.js     — the state machine
```

## Module map

### core — plumbing

| module | exports | notes |
|---|---|---|
| `core/rng.js` | `Rng`, `hashSeed`, `shuffle` | mulberry32; `hashSeed(...keys)` mixes day/linkCount so a date always dreams the same layout |
| `core/math3d.js` | `cameraBasis`, `LIGHT_DIR`, helpers | yaw 0 faces −Z; single global light direction for quad shading |
| `core/input.js` | `Input` | pointer lock + WASD/arrows + `E`; key events are edge-detected |
| `core/loop.js` | `Loop` | rAF loop, dt clamped to 0.05 s (tab-switch safe) |

### render — the PS1 pipeline

| module | role |
|---|---|
| `render/palettes.js` | 4 palettes (normal/kanji/downer/upper) with sky/fog/base/musicRoot colors; `setForDay(day)` picks today's set, `greyify` for grey days |
| `render/textures.js` | 20 texture generators → 64×64 `Uint32Array` (gravel, tiles, grass, sand, water, tatami, paperwall, thatch, path, bark, …), each with weathering passes (drips, cracks, moss, knots), rebuilt per palette via `buildTextures(palette, seed)` |
| `render/sprites.js` | 13 sprite generators (walker, shadow, lantern, glow, tree, cherry, palm, koi, deer, face, hills, island, boat); packed color 0 = transparent |
| `render/clip.js` | Sutherland–Hodgman near-plane polygon clip |
| `render/raster.js` | triangle rasterizer: reads **screen** coords `p.sx/p.sy`, affine texture mapping (the PS1 wobble), z-order per polygon |
| `render/renderer.js` | camera-space transform → **distance-adaptive subdivision** → clip → project → back-face cull (shoelace) → off-screen reject → painter's sort → raster. Sky, fog, `zone.spaceFill` void fill, `zone.skyColors` override (void = deep space), animated-water depth bias `+0.45`. All per-frame scratch comes from object pools — zero steady-state allocation |

One frame, step by step: clear → draw sky gradient (zone may override the
colors) → collect meshes + billboards → transform vertices to camera space →
**subdivide any quad whose `edge / (0.3 × depth)` is large into a grid of
subquads, in camera space, this frame only** → clip near plane → project to
320×240 → cull back-faces → sort by average depth → rasterize with affine
mapping → present `Uint32Array` via `ImageData`.

The adaptive subdivision is the v1.1 fix for texture warp: affine swim is
proportional to a triangle's screen size, so subquads that never get big on
screen never visibly warp — near walls stay solid, distant ground stays a
single quad. Billboards are always split 2×2 so sprite triangles don't crease
along their diagonal.

### world — the dream

| module | role |
|---|---|
| `world/mesh.js` | `MeshBuilder`: quads (auto-flip + flat lighting), boxes, **triangles, pyramids, gabled roofs, n-sided cylinders, fences, stairs**; `buildGround` for tiled ground patches |
| `world/zones.js` | the 6 zones: name, graph contribution `area: [dyn, up]`, footstep sound, generator, and the **link weight table** to other zones |
| `world/gen/common.js` | shared builders: `baseZone`, `makeSky`, colliders/links/platforms, **torii gates** (`buildArch`), **kasuga stone lanterns**, the **octagonal well**, framed doors, fences, **arched bridges** (with platforms), the **tea pavilion**, monoliths |
| `world/gen/*.js` | village / field / corridors / void / garden / shore generators — each builds geometry, links, entities, colliders from `(palette, textures, rng)` |
| `world/collisions.js` | circle-vs-AABB with two relaxation passes; `pointBlocked` for link/entity triggers |
| `world/entities.js` | walkers wander, **shadows chase** (contact = forced wake), deer flee, koi circle, faces hover; `entitiesToBillboards` feeds the renderer |
| `world/dream.js` | one session: timer (authentic = random 60–360 s), link handling (50% texture-set switch), collects graph contributions, wake → `computePoint` + journal line; drifting in the **void** (`zone.void`) for >4 s teleports you back to spawn |

### player, audio, meta, ui

| module | role |
|---|---|
| `player/player.js` | movement + collision + platform height + footstep triggers |
| `audio/engine.js` | WebAudio graph, master mute; all sound is synthesized |
| `audio/ambience.js` | filtered-noise wind + low drone; timbre follows the palette |
| `audio/melody.js` | pentatonic plucks over the palette's `musicRoot` |
| `audio/sfx.js` | footsteps (gravel/grass/sand/wood/stone), link whoosh, wake sting, UI blips |
| `meta/save.js` | localStorage `lsdr-web-save-v1`: day, points, journal, totals, settings |
| `meta/graph.js` | `computePoint` — Upper/Downer point from zone visits + link counts |
| `meta/journal.js` | dream journal line templates |
| `ui/screens.js` | title (attract mode), day card, pause, results, ending; keyboard-navigable |
| `ui/hud.js` | day/link HUD |
| `ui/graphview.js` | full-screen Upper/Downer graph (mini version on results screen) |

### main.js state machine

```
title (attract mode)
  └─ "begin" → daycard → dream ⇄ pause
                            └─ wake → results → title
                    after day 365 ──→ ending → new year
```

`beginDream` clears all screens first; HUD + fade layer live on the
`#stage` element so `screens.clear()` can't remove them mid-dream.

## Determinism

Every zone generator receives `Rng(hashSeed(day, linkCount))`, so the
same day + link index always produces the same world layout, on any
machine. Texture noise is separately seeded from the palette, so it is
stable within a texture set but visibly changes when the set switches.

## Testing

`scripts/check_modules.mjs` — imports every module headlessly.
`scripts/test_game.mjs` — renders all 6 zones × 5 days with PNG dumps,
checks back-face culling, painter's order, near clipping and transparent
sprites, and runs a complete headless dream (walk → link → wake → save
→ journal). Typical cost: ~3 ms per rendered frame.

## Legal

Original code and generated assets only; see the *Legal* section of the
main `README.md`. Gameplay mechanics are not copyrighted; no assets,
code or data from *LSD: Dream Emulator* or *LSD: Revamped* are included.
