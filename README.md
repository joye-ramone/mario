# Super Mario — Technical Reference & Architecture (`v54`)

A **100% offline-ready, zero-dependency, zero-build HTML5/JavaScript retro platformer PWA** built with native ES Modules, layered `<canvas>` rendering, and a procedural Web Audio 2A03 chiptune engine.

- **Play Online / Install PWA:** https://joye-ramone.github.io/mario/
- **Gameplay Guide (Biomes, Power-Ups, Mobs, Bosses & Sprites):** [mario.md](mario.md)
- **In-App Rules Page:** https://joye-ramone.github.io/mario/rules.html

---

## Modular Architecture (`src/`)

Zero bundlers, zero external runtime dependencies — native browser ES Modules precached by [`sw.js`](sw.js):

```text
├── index.html               # Semantic HTML shell, HUD, overlays, World Map & Settings/Install modals
├── styles.css               # Responsive portrait/landscape layout, 6 themes, multi-touch gamepad
├── sw.js                    # Offline-first PWA Service Worker (cache mario-pwa-v54)
├── manifest.json            # Web App Manifest (portrait + landscape, never locked to landscape)
├── rules.html               # Standalone rules & controls reference
├── mario.md                 # Gameplay single source of truth (biomes, items, mobs, bosses, sprites)
├── docs/sprites/            # Pre-rendered PNG sprite & biome reference sheets (generated from src/)
├── src/
│   ├── config.js            # APP_VERSION, TILE=16, VIEW_H=224, STEP=1/60, PALETTES (17), DEBUG_BIOMES (20), WORLD_META (40), REMIX_META (40)
│   ├── state.js             # Central mutable game/save/selection/viewport state, createPlayer(), AABB & uiHooks
│   ├── audio.js             # Procedural 4-channel NES 2A03 Web Audio synth (pulse/triangle/LFSR noise), 13+ tracks & 35+ SFX
│   ├── sprites.js           # Pixel-art string matrices (25 Mario poses, 30+ enemies/items/Yoshi/bosses) & SPRITE_CACHE
│   ├── levels/
│   │   ├── builder.js       # Grid helpers, pipes, platforms, pulleys, springs, doors, vines, checkpoint solver, Bonus & Flag Yards
│   │   ├── classic.js       # 40 hand-crafted stages (Worlds 1-1..8-4 + Bonus Worlds 9 & 10)
│   │   └── remix.js         # Deterministic seeded 40-level Remix B generator + Debug biome dispatcher
│   ├── input.js             # Unified keyboard + multi-touch pointer gamepad + jump/fire/down/spin input buffers
│   ├── simulation.js        # Fixed-timestep 60 Hz physics, Mario power states (0..7), Yoshi, enemies, 4 boss AIs & goals
│   ├── storage.js           # Quick Save / Load serialization, ensurePlayerNotStuck() rescue & 2.8s spawn invulnerability
│   ├── renderer.js          # Zero-allocation layered Canvas 2D renderer (cached gradients, radial glows, baked tile sprites)
│   ├── worldmap.js          # 340×74 interactive Pixel World Map canvas & Toad House reward/persistence logic
│   ├── ui.js                # Diff-cached HUD, 5×2 World tabs, Reserve Box drop, Settings, Install Guide & SW updater
│   └── main.js              # Bootstrap & visibility-aware fixed-timestep requestAnimationFrame loop
└── tests/
    └── verify.mjs           # Headless zero-dependency Node.js test suite (19 suites)
```

---

## Core Engine & Technical Design

### 1. Fixed-Timestep Simulation (`src/simulation.js`, `src/config.js`)
- **Fixed step:** `STEP = 1 / 60` s, tile grid `TILE = 16` px, logical viewport height `VIEW_H = 224` px (width adapts `272px` on narrow portrait mobile / `384px` widescreen).
- **Player Power States (`player.power`):** `0` Small (`12×14`), `1` Super (`12×24`), `2` Fire, `3` Raccoon, `4` Ice, `5` Hammer Suit, `6` Frog Suit, `7` Tanooki Suit (`statueTimer` for Jizo Stone Statue invincibility).
- **Reserve Box Priority (`POWER_RANK`):** `mushroom: 1`, `flower: 2`, `leaf/ice/frog_suit: 3`, `hammer_suit/tanooki_suit: 4`.
- **Boss Variety (`boss.bossKind`):** `'bowser'` (`1-4`, `7-4`, `8-4`, `9-4`), `'boomboom'` (`2-4`, `5-4`, `10-4`), `'koopaling'` (`3-4`, `6-4`, `9-3`), `'kingboo'` (`4-4`, `9-2`).
- **Off-Screen Boss Fire Cadence:** Starts at `max(92 * TILE, (width - 96) * TILE)`, capped at 1 active flame (`bossFlames.length === 0`), `5.2–7.0s` cooldown, `96 px/s`.

### 2. Tile Grid Schema (`isSolidTile` in `src/config.js`)
| Code(s) | Behavior |
| --- | --- |
| `G`, `B`, `U`, `X`, `T`, `Q`, `E` | Solid terrain, breakable brick, used block, stone, trunk, cloud block, barrier |
| `?`, `M`, `S`, `C`, `V` | Interactive blocks (Coin, Power-Up/Yoshi Egg, Star, Multi-Coin ×8, Cloud Vine) |
| `1`, `H` | Hidden blocks (solid only when bumped from below: 1-UP, Coin) |
| `[` `]` `{` `}` / `K` `k` | Pipe top/body segments / Bill Blaster cannon top & base |
| `=` / `o` / `L` / `q` | One-way canopy/bridge / Coin (swaps with `B` on P-Switch) / Lava or Jungle Poison / Desert Quicksand |

### 3. Zero-Allocation Renderer (`src/renderer.js`, `src/sprites.js`)
- All sprite matrices are rasterized once into offscreen canvases via `SPRITE_CACHE`; tile variants use `getCachedTile()`.
- Sky gradients and radial glows use `getCachedVGradient()` and `getCachedGlow()` — **zero `createLinearGradient` / `createRadialGradient` allocations inside `render()`** (enforced by `tests/verify.mjs`).

### 4. Persistence, Anti-Stuck Safety & Offline PWA (`src/storage.js`, `sw.js`)
- **Persistent save (`mario_pwa_state_v1`):** Scores, coins, unlocks, 3-star ratings, Star Coin bitmasks (`0–7`), Secret Exits (`secretExitsByLevel`), claimed Toad Houses (`toadHousesClaimed`), Remix seed, themes, and toggles (`endlessContinues`, `unlockAll`, `extraPowerups`).
- **Quick Save (`mario_pwa_quicksave_v1`):** Serializes player, camera, checkpoint, enemies, items, Ice Blocks, Yoshis, Star Coins, Secret Goal, and Vine/Bonus Room state. Restores pass through `ensurePlayerNotStuck()` and grant `SPAWN_IMMORTAL_SEC = 2.8`.
- **Service Worker (`sw.js`):** Versioned cache (`mario-pwa-v53`) synced across `src/config.js`, `sw.js`, and `index.html`. Any new module under `src/` must be added to `ASSETS` in `sw.js` (asserted automatically by tests).

---

## Local Development & Verification

Native ES Modules require HTTP(S). Serve locally with any static server:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
# Open http://127.0.0.1:8000
```

Run the headless Node.js automated test suite (verifies version sync, `sw.js` precache completeness, zero per-frame gradient allocations, static cross-module imports, 55 validated sprite matrices, all **80 stages**, **160 checkpoint spawns**, Quick Save/Load anti-stuck torture cases, and all mechanics):

```bash
node tests/verify.mjs
```
