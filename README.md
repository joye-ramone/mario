# Super Mario — Offline HTML5/JS Platformer

A lightweight, **100% offline-ready HTML5/JavaScript retro platformer PWA** built with zero external dependencies (vanilla HTML, CSS, `<canvas>`, and Web Audio API).

- **Repository:** https://github.com/joye-ramone/mario
- **Play Offline:** Open `index.html` directly in any modern browser, or install as a standalone fullscreen PWA via Chrome / Safari once hosted on GitHub Pages (`https://joye-ramone.github.io/mario/`).

## Features
- **4 Handcrafted Worlds + Loop+ Replay Mode:**
  - **1-1 Mushroom Plains** — Classic sunny overworld with warp pipes, `?` blocks, hidden `1-UP`, flagpole & castle.
  - **1-2 Underground Caverns** — Dark cavern bricks, Piranha Plants, moving lifts, and Koopa shell alleys.
  - **1-3 Skytop Bridges** — Sunset sky platforms, Red Koopas patrolling ledges, moving elevators, and Star run.
  - **1-4 Lava Fortress** — Spinning Fire Bars, leaping Podoboos, collapsible lava bridge, and the **King Koopa** boss fight with a glowing Axe.
- **Classic Power-Ups & Mechanics:** Super Mushroom, Fire Flower (bouncing fireballs), Super Star invincibility, hidden 1-UP Mushrooms, multi-coin bricks, midway Checkpoints, coyote time, jump buffering, and corner-bonk forgiveness.
- **Synthesized 8-Bit Web Audio:** Built-in retro SFX and world-themed chiptune background tracks (zero external audio files).
- **Desktop + Mobile Multi-Touch Controls:**
  - **Keyboard:** `←`/`→` or `A`/`D` Move · `↓`/`S` Duck · `Space`/`Z`/`W`/`↑` Jump · `Shift`/`X`/`F` Run & Fireball · `P`/`Esc` Pause · `R` Restart · `M` Mute.
  - **Touch:** Responsive multi-touch virtual D-pad + `B` (Run/Fire) and `A` (Jump) buttons, toggleable in Settings.
- **Local Saves & 6 Shell Themes:** Automatically saves high score, unlocked worlds, per-course star ratings (`★`), audio preferences, and color theme in `localStorage`.

## Files
```text
mario/
├── index.html      # Complete standalone game (HTML + CSS + JS, zero external URLs)
├── rules.html      # Mobile-friendly controls & rules page synced to saved theme
├── manifest.json   # Standalone PWA manifest
├── sw.js           # Offline-first service worker
├── .nojekyll       # Direct static serving on GitHub Pages
└── icons/          # 4× supersampled PNG icons (192, 512, 512-maskable)
```
