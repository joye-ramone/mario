# Super Mario — Offline HTML5/JS Platformer

A lightweight, **100% offline-ready HTML5/JavaScript retro platformer PWA** built with zero external dependencies (vanilla HTML, CSS, pixel-art `<canvas>`, and synthesized 8-bit Web Audio).

- **Play Online / Install PWA:** https://joye-ramone.github.io/mario/
- **Rules & Controls:** https://joye-ramone.github.io/mario/rules.html
- **Repository:** https://github.com/joye-ramone/mario

## Features
- **Crisp NES Pixel-Art Sprite Engine:** Custom palette-mapped pixel-art bitmaps for Small/Super/Fire/Star Mario (idle, 3-frame run, jump, skid, duck, climb, die), Goombas (overworld & underground palettes), Green & Red Koopas + shells, Piranha Plants, Bill Blasters & Bullet Bills, Hammer Bros & spinning hammers, King Koopa boss, power-ups, cobblestone ground, spotted hills, and pipes.
- **6 Classic NES-Style Worlds + Loop+ Replay:**
  - **1-1 Mushroom Plains** — Classic NES 1-1 pacing: opening `?`/Brick cluster, 4 escalating pipes (4th pipe warps into the secret underground 19-coin bonus room!), hidden `1-UP`, 10-coin brick, Starman, pyramids, 8-step grand staircase, Flagpole & Fireworks.
  - **1-2 Underground Caverns** — Dark cavern ceiling, 5 `?` row, escalating stone pillars, Starman vault, Piranha Plant pipes (enterable bonus room!), dual vertical elevators, and Flagpole.
  - **1-3 Treetop Bridges** — Classic mushroom/treetop bridges with support trunks, ledge-aware Red Koopas, horizontal & vertical lifts, and Flagpole.
  - **1-4 Lava Fortress** — Leaping Podoboos, spinning Fire Bars, lava ferry, and **King Koopa** guarding the glowing Axe on a collapsible bridge.
  - **2-1 Blaster Hills** — Introduces **Bill Blasters & Bullet Bills**, **Hammer Bros** twin-tier arenas, and an enterable secret coin room.
  - **2-2 Fortress Keep** — Final castle combining Fire Bars, Blasters, Hammer Bros, lava lifts, and a fire-breathing, hammer-throwing **King Koopa II** boss.
- **Mobile Portrait Handheld & Landscape Fullscreen:**
  - **Portrait:** 2-row zero-clip HUD with live power-up badge, 41% larger `272×224` NES-ratio screen, and ergonomic handheld D-Pad + angled `B`/`A` deck.
  - **Landscape:** PWA `"orientation": "landscape"`, one-tap `⛶` Fullscreen Landscape lock, widescreen `384×224` viewport, and translucent floating thumb controls.
- **Synthesized 8-Bit Web Audio & Local Saves:** Zero external audio files, auto-saved high score/stars/unlocked worlds in `localStorage`, and 6 UI color themes.

## Controls
- **Keyboard:** `←`/`→` or `A`/`D` Move · `↓`/`S` Duck / Enter Warp Pipe · `Space`/`Z`/`W`/`↑` Jump · `Shift`/`X`/`F` Run & Fireball · `P`/`Esc` Pause · `R` Restart · `M` Mute.
- **Touch:** Multi-touch D-Pad (`◀`, `▶`, `▼`) + `B` (Run/Fire) and `A` (Jump) buttons.
