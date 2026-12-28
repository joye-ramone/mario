# Super Mario — Offline HTML5/JS Platformer

A **100% offline-ready, zero-dependency, zero-build HTML5/JavaScript retro platformer PWA** written in modular vanilla ES Modules, pixel-art `<canvas>`, and a synthesized 4-channel NES 2A03 Web Audio APU.

- **Play Online / Install PWA:** https://joye-ramone.github.io/mario/
- **Rules & Controls:** https://joye-ramone.github.io/mario/rules.html
- **Repository:** https://github.com/joye-ramone/mario

## Highlights
- **64 Playable Stages (2 Full 8-World Campaigns + Loop+ Hard Mode):**
  - **Classic 32 (`1-1` to `8-4`):** Full 8-world NES-inspired progression with subterranean Coin Bonus Rooms, Underwater Bonus Rooms, **Warp Zones** (`1-2`, `4-2`), **Beanstalk Vines → Cloud Heaven** (with trigger-on-step Riding Cloud Lift), **Castle Mazes** (`4-4`, `7-4`, `8-4`), `8-4` **Flooded Underwater Castle**, outdoor flagpole exit yards (`1-2`, `2-2`, `4-2`, `7-2`), False Bowsers, and True King Koopa + Princess Peach finale.
  - **Remix B (32 Seeded Stages):** Deterministic seed-based procedural 32-level campaign across all 8 worlds and biomes with `🎲 #seed` reroll, separate unlock/star progress, and Quick Save support.
- **11 Distinct Biomes & Sub-Biomes (NES + 16-bit Atmospheric Pass):**
  - Overworld Plains, Cheep-Cheep Bridge (with sparkling daytime river), Underground Cavern (rock arches, stalactites, glowing crystals), Sky Treetops, Giant Mushroom Canopy, Cloud Heaven & Sky Warp Zone, Underwater Reef (sunbeams, kelp, coral, 3-frame swim anim), `8-4` Flooded Castle, Starlight Night (crescent moon & hills), Winter Snow & Frosted Treetops, and Gothic Castle Fortress (NES ashlar masonry, barred windows, flickering torches, scrolling molten lava).
- **Save Anywhere, Endless Continues & Debug Level Generator:**
  - Instant **Quick Save / Quick Load** (`F5`/`F9` or UI buttons) with universal **anti-stuck restore rescue** and `2.8s` spawn immortality.
  - **🧪 Debug Level Generator** in Settings supporting all 12 biome presets (including `☁️ Cloud Heaven & Vine`) and an optional `★ Perm Star` toggle.
- **4-Channel NES 2A03 Web Audio Synthesizer:** Zero external MP3/WAV files — periodic-wave pulse channels (`12.5%`/`25%`/`50%` duty), triangle bass, 15-bit LFSR noise drums/SFX, Hurry-Up tempo boost, and classic themes.
- **Mobile-First PWA:** Responsive portrait handheld layout & widescreen landscape fullscreen lock, multi-touch gamepad, Android/iOS install guide, and in-app **⚙ Settings → ↻ Check Update** updater.

## Modular Architecture (`src/`)

Zero build tools or bundlers — standard browser ES Modules pre-cached by [`sw.js`](sw.js):

```text
├── index.html               # Semantic HTML shell, HUD, overlays & modals
├── styles.css               # Responsive portrait/landscape layout & themes
├── sw.js                    # Offline-first PWA Service Worker
├── manifest.json            # Web App Manifest (portrait + landscape)
├── rules.html               # Rules & controls reference
├── src/
│   ├── config.js            # Constants, palettes, UI themes, campaign metas, tile rules
│   ├── state.js             # Central mutable game/save state & headless UI hooks
│   ├── audio.js             # 4-channel NES 2A03 Web Audio synth & sequencer
│   ├── sprites.js           # NES pixel-art bitmap matrices + SPRITE/GRADIENT/GLOW caches
│   ├── levels/
│   │   ├── builder.js       # Shared geometry/entity primitives + bonus/exit room builders
│   │   ├── classic.js       # 32 hand-crafted Classic NES levels (1-1 to 8-4)
│   │   └── remix.js         # Seeded 32-level Remix B generator + Debug presets
│   ├── input.js             # Keyboard + multi-touch pointer gamepad + input buffers
│   ├── simulation.js        # Fixed-timestep (60 Hz) physics, enemy AI, anti-stuck rescue
│   ├── storage.js           # Quick Save / Quick Load serialization & safe restoration
│   ├── renderer.js          # Layered zero-alloc Canvas renderer & All-Stars scenery
│   ├── ui.js                # Cached DOM controls, diff-cached HUD, Settings, PWA updater
│   └── main.js              # Bootstrap & visibility-aware fixed-timestep RAF loop
└── tests/
    └── verify.mjs           # Automated Node.js ES-module verification suite
```

## Controls
- **Keyboard:** `←`/`→` or `A`/`D` Move · `↓`/`S` Duck / Enter Pipe · `Space`/`Z`/`W`/`↑` Jump / Swim / Climb · `Shift`/`X`/`F` Run & Fireball · `P`/`Esc` Pause · `R` Restart · `M` Mute · `F5`/`F9` Quick Save / Load.
- **Touch:** Multi-touch D-Pad (`◀`, `▶`, `▼`) + `B` (Run/Fire) and `A` (Jump).

## Local Development & Tests
Because native ES Modules require HTTP(S), serve locally with any static server:

```bash
python3 -m http.server 8000
# Open http://localhost:8000
```

Run the headless Node.js test suite (verifies all 64 stages, 128 checkpoints, Quick Save/Load anti-stuck torture cases, vine climbing saves, Cloud Lift riding, castle maze loopbacks, and `sw.js` offline manifest completeness):

```bash
node tests/verify.mjs
```
