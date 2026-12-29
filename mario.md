# Super Mario PWA — Single Source of Truth (`v53`)

> **Canonical Design, Content & Systems Reference** for `joye-ramone/mario`  
> **Live App:** https://joye-ramone.github.io/mario/  
> **Runtime:** 100% offline, zero-build, zero-dependency vanilla HTML5 / Canvas 2D / Web Audio / ES Modules PWA  
> **Verification:** `node tests/verify.mjs` (19 automated suites · 80 stages · 160 checkpoint spawns)

---

## Table of Contents
1. [Architecture & Module Map](#1-architecture--module-map)
2. [Controls & Moveset](#2-controls--moveset)
3. [Mario Forms & Yoshi Companion](#3-mario-forms--yoshi-companion)
4. [Power-Ups, Active Items, Blocks & Tile Grid](#4-power-ups-active-items-blocks--tile-grid)
5. [Biomes (17 Themes / 20 Debug Biomes) & 40-Stage Campaigns](#5-biomes-17-themes--20-debug-biomes--40-stage-campaigns)
6. [Complete Enemy Bestiary (Mobs)](#6-complete-enemy-bestiary-mobs)
7. [Bosses & Castle Hazards](#7-bosses--castle-hazards)
8. [Pixel World Map, Toad Houses, Audio & Persistence](#8-pixel-world-map-toad-houses-audio--persistence)

---

## 1. Architecture & Module Map

| File | Responsibility |
| --- | --- |
| `index.html` | App shell, HUD bar, Title/Pause/Result overlays, Pixel World Map canvas, Toad House panel, Settings & Android/iOS Install modals |
| `styles.css` | Responsive Portrait & Fullscreen Landscape layouts, 6 shell color themes, enlarged multi-touch gamepad, World Map & Toad House styling |
| `sw.js` | Offline-first Service Worker (`mario-pwa-v53`) precaching `index.html`, `styles.css`, `rules.html`, `manifest.json`, icons, and all 14 `src/**/*.js` modules |
| `src/config.js` | `APP_VERSION`, `TILE = 16`, `VIEW_H = 224`, `STEP = 1/60`, `isSolidTile`, `THEMES` (6), `PALETTES` (17), `DEBUG_BIOMES` (20), `WORLD_META` (40), `REMIX_META` (40) |
| `src/state.js` | Centralized mutable `game`, `save`, `selection`, `viewport`, `createPlayer()`, AABB helpers, `uiHooks` decoupling |
| `src/sprites.js` | Pixel-art string matrices for all 25 Mario poses, items, Yoshi, 28 classic/expanded enemies, 4 bosses, NPCs, canopies & scenery + offscreen `SPRITE_CACHE` |
| `src/audio.js` | Procedural Web Audio NES 2A03 chiptune synthesizer (2 pulse channels, triangle bass, LFSR noise percussion) — 17+ biome tracks & 35+ SFX |
| `src/input.js` | Unified keyboard + multi-touch gamepad state (`left`, `right`, `down`, `jump`, `run`, `spin`) + jump/fire/down/spin input buffers |
| `src/simulation.js` | Fixed-timestep 60 Hz physics, Mario moveset, Yoshi companion, items, enemies, 4 boss AIs, pipes/doors/vines, goals, Star Coins, Secret Exits |
| `src/renderer.js` | Zero-allocation layered Canvas 2D renderer (cached vertical gradients, radial glows, baked tile sprites, 17 biome parallax scenes) |
| `src/worldmap.js` | Interactive 340×74 pixel World Map per World (`W1–★10`) with animated walking Mario, Secret Exit trails & Toad House bonus chests |
| `src/storage.js` | Quick Save/Load anywhere (`F5`/`F9`), full entity/timer serialization, anti-stuck spawn rescue & post-restore invulnerability (`2.8s`) |
| `src/ui.js` | Diff-cached HUD, World tabs (`5×2`), Reserve Box tap-drop, Debug generator UI, Install Guide, Fullscreen Landscape & in-app SW updater |
| `src/main.js` | Bootstraps renderer, input, UI, Title screen, and fixed-step `requestAnimationFrame` loop |
| `src/levels/builder.js` | Shared level grid builder, pipe/platform/pulley/spring/door/vine helpers, checkpoint surface solver, Bonus Rooms & Outdoor Flag Yards |
| `src/levels/classic.js` | 40 handcrafted stages (`1-1` through `10-4`) spanning NES SMB1 Worlds 1–8 + Bonus Worlds 9 & 10 |
| `src/levels/remix.js` | Seeded procedural Remix B generator rebuilding all 40 stages (`1-1`..`10-4`) across every biome archetype |
| `tests/verify.mjs` | Zero-dependency Node.js automated test suite covering all 80 stages, 160 checkpoints, static import hygiene, zero-gradient check & all mechanics |

---

## 2. Controls & Moveset

### Input Bindings
| Action | Desktop Keys | Touch Gamepad / HUD |
| --- | --- | --- |
| Move Left / Right | `←` `→` or `A` `D` | D-Pad `◀` `▶` |
| Duck / Enter Pipe / Enter Door / Ground Pound | `↓` or `S` | D-Pad `▼` |
| Jump / Swim / Flutter / Wall-Jump | `Space`, `Z`, `↑`, or `W` | `A` (`JUMP`) |
| Run / Fire / Ice / Hammer / Tail Whip / Yoshi Tongue | `Shift` or `X` | `B` (`RUN/FIRE`) |
| **SMW Spin Jump** | `C` or (`↓` + `Jump` on ground) | `▼` + `A` on ground |
| **Tanooki Stone Statue** | Hold `↓` + tap `Shift`/`X` | Hold `▼` + tap `B` |
| Drop Reserve Item Box | `E` | Tap HUD `BOX` pill |
| Quick Save / Quick Load | `F5` / `F9` | Deck `💾 Save` / `📂 Load` |
| Pause / Restart / Mute | `P` / `R` / `M` | HUD Pause / Deck Restart / Sound |

### Classic-Series Movement Mechanics *(when **Extra Power-Ups** is On)*
| Move | Origin | How It Works |
| --- | --- | --- |
| **Spin Jump** | *SMW* | Launches spinning (`vy ≈ -236`). Safely bounces off **Spinies** & **Pokeys**, and shatters **Bricks** from above when Big (`power > 0`). |
| **Wall-Slide & Wall-Jump** | *NSMB* | Press toward any vertical solid wall while falling (off Yoshi) to slide slowly (`vy ≤ 72`) with dust sparks; tap Jump to kick up & away (`vx = ±165`, `vy = -252`). |
| **Ground Pound** | *NSMB* | Tap `↓` while airborne (`y < 10.5` tiles, off Yoshi) → `0.13s` stall spin → high-speed slam (`vy = 365`) shattering bricks below & crushing nearby enemies. |
| **P-Meter Flight & Hover** | *SMB3* | Sprint (`|vx| ≥ 132`) as **Raccoon** or **Tanooki** Mario to fill the 6-bar P-Meter → jump at full P-Meter for `3.2s` flapping flight (`★ P-FLY!`); tap/hold Jump mid-air anytime to slow-fall hover (`vy ≤ 38`). |
| **Yoshi Flutter Kick** | *SMW* | Hold Jump while falling on Yoshi for up to `0.36s` of leg-kicking air hover (`vy = 28`). |

---

## 3. Mario Forms & Yoshi Companion

![Mario Forms & Yoshi Companion](docs/sprites/01_mario_forms_and_yoshi.png)

### All 8 Playable Mario Forms (`player.power`)
| `power` | Form Name | HUD Badge | Hitbox (`w×h`) | Acquisition | Special Abilities & Damage Rules |
| :---: | --- | :---: | :---: | --- | --- |
| `0` | **Small Mario** | `SMALL` | `12×14` | Default / shrink | Fits 1-tile gaps; bumping Bricks nudges foes above without breaking bricks. Taking a hit costs a life. |
| `1` | **Super Mario** | `SUPER` | `12×24` (`12×14` ducking) | Super Mushroom | Breaks Brick blocks (`B`) from below or via Spin Jump / Ground Pound. Taking a hit shrinks to Small (`power = 0`) and auto-drops Reserve Box item if stored. |
| `2` | **Fire Mario** | `FIRE` | `12×24` | Fire Flower | Throws up to 2 bouncing Fireballs (`vx = ±225`). Defeats most mobs, melts Pokey segments, unmasks False Bowsers, deals 1 HP to bosses. Taking a hit drops to Super (`power = 1`). |
| `3` | **Raccoon Mario** | `RACCOON` | `12×24` | Super Leaf | Classic red/blue Mario with crisp `4×5` pointed raccoon ears & striped tail. Tail Whip (`Shift`/`X`) defeats nearby foes, kicks shells/ice blocks, crumbles Dry Bones, lights Bob-ombs & hits side blocks; slow-fall hover + P-Meter flight. |
| `4` | **Ice Mario** | `ICE` | `12×24` | Ice Flower | Throws up to 2 bouncing Ice Balls (`vx = ±192`) that freeze enemies — **including fireproof Buzzy Beetles** — into solid, standable, kickable **Ice Blocks** (`16×16`) that bowl through other enemies. |
| `5` | **Hammer Suit** | `HAMMER` | `12×24` | Hammer Suit | Throws up to 2 high-arc piercing hammers (`vx = ±112`, `vy = -228`) that pass through terrain, smash armored shells, **Thwomps**, **Boos**, **Angry Suns**, **Dry Bones**, and deal **2 HP** per hit to bosses! |
| `6` | **Frog Suit** | `FROG` | `12×24` | Frog Suit | Effortless turbo 8-directional swimming underwater (`132–156 px/s`) with reduced whirlpool drag + extra-high frog hops on land (`vy = -268`). |
| `7` | **Tanooki Suit** | `TANOOKI` | `12×24` | Tanooki Suit | Full brown Tanooki suit with `4×5` pointed raccoon ears & striped tail. Has **all Raccoon abilities** (Tail Whip, Hover, P-Flight) **plus** `↓ + Run/Fire` → **Jizo Stone Statue**! |
| *State* | **Jizo Stone Statue** | `TANOOKI` | `12×24` | `↓ + Shift/X` (as Tanooki) | Up to `4.2s` carved gray stone statue (blinks `< 0.9s` remaining; release `↓` or tap Fire to exit early). **100% invincible** to enemies, fireballs, firebars, Boos & Thwomps; falling as statue crushes enemies underneath (including Spinies!). |
| *State* | **Starman** | `★ STAR` / `★ STAR ∞` | Current | Super Star (`10.5s`) / Debug Perm Star | Rainbow palette cycle; instant contact KO (`+200` / chain) against enemies & immunity to hazards (except pits/lava). |

### Yoshi Companion (`player.ridingYoshi`)
- **Spawning:** A starter **Green Yoshi** spawns near the opening of outdoor non-boss stages (when Extra Power-Ups is On). Additional **Yoshi Eggs** (`SPR_YOSHI_EGG`) hatch from `'M'` power-up blocks when `power >= 2`, off Yoshi, and no loose Yoshi is present (`c % 3 === 0`, outdoor themes).
- **Mounting & Riding:** Land on top of an idle/fleeing Yoshi to mount (`yoshiMountGrace = 0.72s` prevents instant re-mount on hurt). While mounted:
  - Mario stays **seated cleanly in Yoshi's red saddle** (no running leg animation on Mario — Yoshi's legs animate running & fluttering underneath, and Mario points forward during Tongue attacks).
  - Pressing Run/Fire (`Shift`/`X`) **always uses Yoshi's Tongue** (never falls through to Mario's Fire/Ice/Hammer/Tail even on rapid taps during cooldown!).
  - **Tongue Gulp (`reach = 38px`):** Eats regular enemies (`+200 GULP!`) and pulls items straight to Mario. Eating a **Red Koopa / Red Paratroopa** charges **Fire Mouth** (`+400 FIRE MOUTH!`), making the next tongue press launch a **3-way Fire Breath volley** (`vy = -45, 0, +45`).
  - **Spiky Immunity:** Yoshi safely bounces off **Spinies** and **Pokeys** from above.
  - **Extra-Hit Shield:** Taking damage while mounted dismounts Mario with `2.0s` invulnerability while Yoshi flees back and forth so Mario can hop back on!
  - **Carryover & Persistence:** Riding Yoshi carries across cleared levels (when `power > 0`) and is preserved in Quick Save/Load.

---

## 4. Power-Ups, Active Items, Blocks & Tile Grid

![Power-Ups, Active Items & Rescue NPCs](docs/sprites/02_powerups_and_items.png)

### Power-Up Items & Reserve Box Rules
| Item | Type Key | Reserve Icon | `POWER_RANK` | Spawn Source | Effect |
| --- | --- | :---: | :---: | --- | --- |
| **Super Mushroom** | `mushroom` | `🍄` | `1` | `'M'` block when Small | Grows Small → Super (`+1000`). |
| **1-UP Mushroom** | `oneup` | — | — | Hidden `'1'` block / 100 coins / 3 Star Coins / Secret Exit | Grants `+1` extra life. |
| **Fire Flower** | `flower` | `🔥` | `2` | `'M'` block / Toad House | Grants Fire Mario (`power = 2`, `+1000`). Always spawns in Classic Mode (`Extra Power-Ups: Off`). |
| **Super Leaf** | `leaf` | `🍃` | `3` | `'M'` block / Toad House | Floats down gently side-to-side; grants Raccoon Mario (`power = 3`, `+1000`). |
| **Ice Flower** | `ice` | `❄️` | `3` | `'M'` block / Toad House | Grants Ice Mario (`power = 4`, `+1000`). |
| **Frog Suit** | `frog_suit` | `🐸` | `3` | `'M'` block (Underwater / Shipwreck) / Toad House | Grants Frog Suit (`power = 6`, `+1000`). |
| **Hammer Suit** | `hammer_suit` | `🔨` | `4` | `'M'` block / Toad House | Grants Hammer Suit (`power = 5`, `+1000`). |
| **Tanooki Suit** | `tanooki_suit` | `🦝` | `4` | `'M'` block / Toad House | Grants Tanooki Mario (`power = 7`, `+1000`). |
| **Super Star** | `star` | — | — | `'S'` block | Bouncing invincible Starman for `10.5s` (`+1000`). |

> **Reserve Item Box (`game.reserveItem`):** When picking up a new power-up while already powered up, the displaced power-up is stored in the HUD `BOX` if its `POWER_RANK` is ≥ the stored item. Press `E` or tap `BOX` to parachute it down anytime; shrinking to Small Mario auto-drops it. Prizes claimed from a World Map **Toad House** carry into `game.reserveItem` on your next run!

### Active World Items, Switches & Stage Mechanisms
| Object | Where Found | Behavior & Rewards |
| --- | --- | --- |
| **Blue P-Switch** (`pswitch`) | 1–2 placed near brick/coin clusters per stage (Extra Power-Ups ON) | Stomp to swap all Bricks (`B`) ↔ Coins (`o`) for `9.5s` with live countdown HUD badge & warning blink. Restores safely on expiry without trapping Mario. |
| **Golden Star Coins** (`starCoins`) | **3 per stage** (~24%, ~54%, ~80% level width) | `+1000` each; collecting **all 3** in one run awards a **1-UP**. Tracked live in top-right HUD (`★ ★ ★`), persisted per campaign (`🪙X/3`), and shown semi-transparent if previously collected. |
| **Secret Red Flag / Keyhole Exit** (`secretGoal`) | Elevated secret perch (~68% width, row 4–5) on all `X-1` stages & `9-2` | Reachable via blocks, Raccoon/Tanooki flight, Yoshi, or Wall-Jump. Awards **`+5000`**, **1-UP**, **`🔑` badge**, instant clear, and unlocks **2 stages ahead** (plus lights a rainbow shortcut arc on the Pixel World Map!). |
| **Mid-Stage Checkpoint Flag** | Every main stage (`checkpointCol`) | Turns green (`+500`); respawns Mario safely above solid ground with `2.8s` spawn invulnerability. |
| **Flagpole & End Castle** | Outdoor stages (`X-1`, `X-3`, `9-1..9-3`, `10-1..10-2`, `10-4`) | Height-scaled bonus (`100` to `5000` at top), slide down, walk with animation into castle, time tally + fireworks (when final timer digit is `1`, `3`, or `6`). |
| **Exit Pipe → Outdoor Flag Yard** | Underground & Underwater stages (`1-2`, `2-2`, `4-2`, `7-2`, `10-3`) | Walk/swim right into horizontal exit pipe → emerge into sunlit outdoor yard with classic flagpole & castle. |
| **Castle Axe & Collapsing Bridge** | Castles (`1-4`..`8-4`, `9-4`) | Touching the spinning Axe collapses the bridge tile-by-tile, drops the boss into lava, and unlocks Toad (`1-4..7-4`) or Princess Peach (`8-4`) rescue dialogue. |
| **Warp Pipes & Warp Zones** | `1-1`, `1-2`, `4-2`, `6-2`, etc. | Press `↓` atop entry pipes to descend into underground Coin Bonus Rooms, or climb above `1-2` / `4-2` ceilings to reach classic **Warp Zones** (`Worlds 2, 3, 4` / `5` / `6, 7, 8`). |
| **Climbable Beanstalk Vines** | Hidden `'V'` blocks (`2-1`, `3-1`, `4-2`, `5-2`, `6-2`, `7-1`) | Sprout into **Cloud Heaven** sky bonus rooms featuring a rideable **Cloud Lift** & coin rainbows. |
| **Haunted Puzzle Doors** | `9-2` Ghost House (4 doors) | Press `↓` in front of a wooden door to teleport between rooms (including secret upper rafters & loop traps). |
| **Springboards, Pulleys & Lifts** | `2-1`, `3-1`, `1-3`, `3-3`, `4-3`, `5-3`, `6-3`, etc. | Hold Jump on Springboards for super-high launches; standing on one side of a **Pulley Lift** lowers it while raising the twin platform (snaps if lowered past threshold!); Moving & Falling girder platforms. |

### Complete Level Grid Tile Legend (`src/config.js` & `src/levels/builder.js`)
| Char | Solid? | Tile Type | Notes |
| :---: | :---: | --- | --- |
| `.` | No | Empty air / water | Open space |
| `G` | Yes | Ground block | Theme-styled (snow cap, desert sand crust, mossy jungle/giant turf, barnacle shipwreck planks, rainbow Star Road crystal, obsidian magma basalt, haunted floorboards, airship hull, coral seabed) |
| `B` | Yes | Brick block | Breakable by Super+ bump, Spin Jump, Ground Pound, Bob-omb blast; swaps with `o` during P-Switch |
| `?` | Yes | Coin `?` Block | Yields 1 coin → becomes `U` |
| `M` | Yes | Power-Up `?` Block | Yields Mushroom (Small) or Flower/Leaf/Ice/Hammer/Frog/Tanooki/Yoshi Egg (Super+) → becomes `U` |
| `S` | Yes | Starman `?` Block | Yields Super Star → becomes `U` |
| `C` | Yes | Multi-Coin Brick | Yields up to 8 coins → becomes `U` |
| `V` | Yes | Vine Brick | Sprouts climbable beanstalk to Cloud Heaven → becomes `U` |
| `1` | Hidden | Hidden 1-UP Block | Invisible until bumped from below; solid only from underneath |
| `H` | Hidden | Hidden Coin Block | Invisible until bumped from below |
| `U` | Yes | Used / Empty Block | Solid inert block |
| `X` | Yes | Hard Stone / Stair Block | Indestructible staircase & flagpole pedestal |
| `T` | Yes | Tree / Mushroom Trunk | Decorative support stem under treetop/mushroom canopies (solid trunk in classic layouts) |
| `=` | One-Way | Treetop / Mushroom / Bridge Deck | Landable from above; pass-through from below (frosted in snow themes) |
| `Q` | Yes | Cloud Heaven Solid Cloud | Fluffy white NES cloud block |
| `[` `]` `{` `}` | Yes | Pipe Top L/R & Pipe Body L/R | Green / Blue / Gray themed pipes; Piranha Plants emerge from tops |
| `K` `k` | Yes | Bill Blaster Cannon Top & Base | Periodically fires Bullet Bills (when Mario isn't standing directly adjacent) |
| `E` | Yes | Invisible Edge / Barrier | Boundary collider where needed |
| `o` | No | Floating Coin | Swaps with `B` during P-Switch |
| `L` | Hazard | Molten Lava / Poison Swamp | Instant kill; renders red bubbling lava in Castles/Volcano and **toxic purple swamp** in Jungle (`10-1`) |
| `q` | Hazard | Desert Quicksand (`9-1`) | Slow-sinking golden sand pit; repeatedly tap Jump to hop out! |

---

## 5. Biomes (17 Themes / 20 Debug Biomes) & 40-Stage Campaigns

![All 17 Biome Themes & Palettes](docs/sprites/06_biomes_palette_strip.png)

### All 17 Biome Themes (`PALETTES` in `src/config.js`)
| Theme Key | Visual Style & Parallax | Special Physics / Hazards | Music Track | Primary Stages |
| --- | --- | --- | --- | --- |
| `overworld` | Classic bright blue sky, layered green hills, bushes & smiling clouds | Standard platforming | `overworld` | `1-1`, `2-1`, `2-3`, `4-1`, `7-1`, `7-3`, `8-1..8-3` |
| `underground` | Pitch-dark subterranean cavern with teal masonry & ceiling beams | Pipe exit → Outdoor Flag Yard; Warp Zones | `underground` | `1-2`, `4-2`, Coin Bonus Rooms |
| `sky` | High-altitude blue sky with tall leafy treetop canopies & trunks | Pulley scales, moving lifts, Bullet Storms | `overworld` | `1-3`, `3-3`, `5-3` |
| `mushroom` | Giant red-spotted toadstool island canopies on cream stalks | Elevated jump gaps & pulley scales | `overworld` | `4-3` |
| `cloud` | Sunlit high-altitude golden-white horizon with solid `Q` clouds | Vine entry, Riding Cloud Lift, coin skyways | `overworld` | Cloud Heaven Bonus Rooms |
| `underwater` | Deep sapphire ocean gradient, swaying kelp seaweed & green coral seabed | Buoyant swim physics, rising bubbles, trench Whirlpools | `underwater` | `2-2`, `7-2`, `8-4` water room |
| `night` | Starry midnight sky with glowing crescent moon & teal terrain | Nighttime palette, Lakitu/Spiny & Hammer Bros | `overworld` | `3-1`, `3-2`, `6-1`, `6-2` |
| `snow` | Frosty winter blue sky, snow-capped blocks, pine trees & frosted treetops | Crisp falling snow; Bullet Storms on `5-1`/`6-3` | `overworld` | `5-1`, `5-2`, `6-3` |
| `castle` | Dark fortress stone bricks, arched windows, glowing torches & lava moat | Fire Bars, Podoboos, Maze loops (`4-4`, `7-4`, `8-4`), Boss + Axe | `castle` | `1-4`..`8-4` |
| `desert` | Golden sunset sky, sunlit two-tone pyramids, desert mesas & cacti | Sinking **Quicksand (`q`)**, **Angry Sun**, **Pokeys** | `desert` | `9-1` + Debug |
| `ghost` | Deep violet haunted mansion, candelabras, tall windows & plank floors | **4 Haunted Puzzle Doors**, **Boos**, **Dry Bones** | `ghost` | `9-2` + Debug |
| `airship` | Twilight sunset storm clouds, riveted timber airship decks & rigging | **Bullet Storm**, **Bob-ombs**, **Koopaling** deck boss | `airship` | `9-3` + Debug |
| `volcano` | Crimson magma caldera sky, erupting volcanic peaks & basalt cracks | **Thwomps**, **Dry Bones**, lava pits & **Bowser** | `volcano` | `9-4` + Debug |
| `jungle` | Emerald canopy trunks, swaying hanging vines & glowing fireflies | Bubbling **purple poison swamp (`L`)** & **Wigglers** | `jungle` | `10-1` + Debug |
| `giant` | Colossal SMB3 hills & oversized clouds with cute eyes | **2× Giant Goombas** & **2× Giant Koopas** | `giant` | `10-2` + Debug |
| `shipwreck` | Sunken teal timber hull, masts, glowing brass portholes & bubbles | Underwater swim physics, **Frog Suit**, **Torpedo Teds**, **Boos** | `shipwreck` | `10-3` + Debug |
| `star_road` | Deep cosmos starfield, shimmering rainbow aurora ribbon & crystal blocks | **Chargin' Chucks** (3 HP) & **Boom Boom** summit fight | `star_road` | `10-4` + Debug |

> **20 Debug Biomes (`DEBUG_BIOMES`):** All 17 themes above plus dedicated variants `cloud_vine` (Cloud Heaven & Vine), `bridge` (Cheep-Cheep Bridge), `snow_treetop` (Frosted Treetops), and `castle_84` (8-4 Water Castle), launchable from **⚙ Settings → 🧪 Debug Level Generator** with optional isolated **★ Perm Star**.

### Complete 40-Stage Campaign Directory (`Classic 40` & `Remix B 40`)
| # | Code | Classic Name | Remix B Name | Theme | Width | Goal | Boss | Signature Mechanics |
| :-: | :-: | --- | --- | --- | :-: | --- | --- | --- |
| 1 | `1-1` | Mushroom Plains | Clover Meadows | `overworld` | 208 | Flagpole | — | Starter Yoshi, Coin Pipe, 3 Star Coins, Secret Exit |
| 2 | `1-2` | Underground Caverns | Crystal Tunnels | `underground` | 210 | Pipe→Yard | — | Buzzy Beetles, Warp Zone (W2–W4) |
| 3 | `1-3` | Treetop Bridges | Breeze Treetops | `sky` | 180 | Flagpole | — | Treetop Canopies, Pulley Lifts |
| 4 | `1-4` | Lava Fortress | Cinder Bastion | `castle` | 180 | Axe | **Bowser** (False: Goomba) | Fire Bars, Toad Rescue |
| 5 | `2-1` | Springboard Hills | Mirage Dunes | `overworld` | 208 | Flagpole | — | Springboard, Cloud Heaven Vine, Secret Exit |
| 6 | `2-2` | Coral Reef | Sapphire Lagoon | `underwater` | 176 | Pipe→Yard | — | Whirlpools, Cheep-Cheeps, Bloopers |
| 7 | `2-3` | Cheep-Cheep Bridge | Sunlit Causeway | `overworld` | 218 | Flagpole | — | Leaping Red Cheep-Cheep Bridge |
| 8 | `2-4` | Fortress Keep | Magma Foundry | `castle` | 186 | Axe | **Boom Boom** | Elevated Fire Bars, Podoboos |
| 9 | `3-1` | Starry Hills | Moonlit Terrace | `night` | 200 | Flagpole | — | Hammer Bros, Vine Bonus, Secret Exit |
| 10 | `3-2` | Koopa Night Run | Haunted Hallway | `night` | 196 | Flagpole | — | Dense Koopa & Buzzy sprint |
| 11 | `3-3` | Canopy Scales | Skyline Pulleys | `sky` | 188 | Flagpole | — | Twin Pulley Lifts |
| 12 | `3-4` | Ember Keep | Blaze Citadel | `castle` | 180 | Axe | **Koopaling** | Fire Bars, Magic Wand Boss |
| 13 | `4-1` | Lakitu Meadows | Cloudburst Plains | `overworld` | 200 | Flagpole | — | Lakitu & Spiny Eggs, Secret Exit |
| 14 | `4-2` | Twin-Warp Cavern | Echo Warp Vault | `underground` | 212 | Pipe→Yard | — | Vine Warp Zone (W6–W8) & W5 Warp |
| 15 | `4-3` | Mushroom Canopy | Giant Toadstools | `mushroom` | 186 | Flagpole | — | Spotted Mushroom Islands & Pulleys |
| 16 | `4-4` | Labyrinth Castle | Mirage Stronghold | `castle` | 204 | Axe | **King Boo** | Classic 4-4 Correct-Path Maze Loop |
| 17 | `5-1` | Frosty Plains | Snowdrift Pass | `snow` | 196 | Flagpole | — | Snow Biome, Bullet Storm, Secret Exit |
| 18 | `5-2` | Blizzard Stronghold | Glacier Batteries | `snow` | 198 | Flagpole | — | Bill Blasters, Hammer Bros, Vine |
| 19 | `5-3` | Skyline Bullet Run | Windy Viaduct | `sky` | 186 | Flagpole | — | Treetops + Bullet Storm + Pulleys |
| 20 | `5-4` | Whirling Flame Keep | Inferno Shafts | `castle` | 184 | Axe | **Boom Boom** | Double-Arm Fire Bars |
| 21 | `6-1` | Spiny Nightfall | Twilight Thorns | `night` | 198 | Flagpole | — | Night Lakitu & Spinies, Secret Exit |
| 22 | `6-2` | Pipe Labyrinth | Emerald Pipeworks | `night` | 204 | Flagpole | — | Multi-pipe network & Vine |
| 23 | `6-3` | Frosted Treetops | Icicle Heights | `snow` | 188 | Flagpole | — | Snow-Capped Treetops + Pulleys + Bullets |
| 24 | `6-4` | Hammer Keep | Anvil Fortress | `castle` | 186 | Axe | **Koopaling** | Heavy Fire Bars & Magic Boss |
| 25 | `7-1` | Cannon Fortress | Storm Airship | `overworld` | 200 | Flagpole | — | Bill Blaster Towers, Hammer Bros, Secret Exit |
| 26 | `7-2` | Abyssal Trench | Mariana Reef | `underwater` | 184 | Pipe→Yard | — | Deep Whirlpools, Bloopers & Cheeps |
| 27 | `7-3` | Cheep-Cheep Express | Flying Fin Span | `overworld` | 222 | Flagpole | — | Fast Leaping Cheep-Cheep Gauntlet |
| 28 | `7-4` | Twin-Maze Citadel | Paradox Keep | `castle` | 206 | Axe | **Bowser** (False: Hammer Bro) | Classic 7-4 Two-Stage Castle Maze |
| 29 | `8-1` | Dark Koopa Run | Shadow Marathon | `overworld` | 312 | Flagpole | — | Longest marathon run, Secret Exit |
| 30 | `8-2` | Blaster Canyon | Magma Caldera | `overworld` | 232 | Flagpole | — | Lakitu + Bill Blasters + Springboard |
| 31 | `8-3` | Hammer Bro Ramparts | Warhammer Wall | `overworld` | 232 | Flagpole | — | Twin Hammer Bro Pairs + Bullet Storm |
| 32 | `8-4` | Bowser Royal Keep | Obsidian Throne | `castle` | 216 | Axe | **True King Bowser** | Pipe Maze + Underwater Room + Princess Peach Rescue |
| 33 | `★9-1` | Sunbaked Pyramids | Pharaoh Sands | `desert` | 204 | Flagpole | — | Always unlocked; Quicksand, Angry Sun, Pokeys, Secret Exit |
| 34 | `★9-2` | Boo Mansion | Phantom Manor | `ghost` | 196 | Flagpole | — | Always unlocked; 4 Doors, Boos, Dry Bones, Secret Exit |
| 35 | `★9-3` | Koopa Sky Fleet | Dreadnought Deck | `airship` | 212 | Flagpole | **Koopaling** | Always unlocked; Airship Cannons, Bob-ombs, Stern Boss |
| 36 | `★9-4` | Obsidian Caldera | Volcanic Throne | `volcano` | 212 | Axe | **Volcanic Bowser** | Always unlocked; Thwomps, Dry Bones, Magma Boss |
| 37 | `★10-1` | Emerald Swamp | Venom Canopy | `jungle` | 204 | Flagpole | — | Always unlocked; Purple Poison Swamp, Wigglers, Secret Exit |
| 38 | `★10-2` | Colossus Valley | Titan Plains | `giant` | 204 | Flagpole | — | Always unlocked; 2× Giant Goombas & Giant Koopas |
| 39 | `★10-3` | Sunken Ghost Ship | Abyssal Galleon | `shipwreck` | 196 | Pipe→Yard | — | Always unlocked; Underwater Hull, Frog Suit, Torpedo Teds, Boos |
| 40 | `★10-4` | Star Road Summit | Nebula Highway | `star_road` | 210 | Flagpole | **Boom Boom** | Always unlocked; Rainbow Aurora, Chargin' Chucks, Final Summit Boss |

---

## 6. Complete Enemy Bestiary (Mobs)

### Classic 1985 Enemies (Worlds 1–8)

![Classic 1985 Enemies](docs/sprites/03_mobs_classic.png)

| Enemy | Type Key | Hitbox | Behavior | How to Defeat |
| --- | --- | :---: | --- | --- |
| **Goomba** | `goomba` | `14×14` | Patrols left/right; bounces off walls & other walkers. Teal palette underground. | Stomp, Fire, Ice, Hammer, Tail, Shell, Yoshi Tongue, Star, Ground Pound, Statue |
| **Green / Red Koopa** | `koopa` | `14×20` | Green walks off ledges; Red turns at cliff edges. Stomp retracts into kickable **Shell** (wakes up after `5.8s` with shake/peek warning). | Stomp → Kick Shell (multi-kill combo → 1-UP), Fire, Ice, Hammer, Tail, Yoshi (**Red Koopa → Fire Mouth!**) |
| **Paratroopa** | `paratroopa` | `14×20` | Winged Koopa — either hopping (`hop`) or bobbing vertically (`fly`). | 1st stomp strips wings → regular Koopa; Fire, Ice, Hammer, Yoshi Tongue |
| **Buzzy Beetle** | `buzzy` | `14×14` | Underground/castle hard-shelled walker. **Fireball-immune!** | Stomp → Kick Shell, **Ice Ball** (freezes!), **Hammer Suit**, Tail, Yoshi, Star |
| **Spiny** & **Spiny Egg** | `spiny` / `spiny_egg` | `14×14` | Dropped by Lakitu; spiked back hurts normal stomps! | **Spin Jump / Yoshi** (safe bounce!), Fire, Ice, Hammer, Tail, Shell, Falling **Stone Statue** |
| **Lakitu** | `lakitu` | `16×20` | Hovers overhead tracking Mario and tossing Spiny Eggs; respawns `7.5s` after defeat in Lakitu stages. | Stomp from above, Fire, Ice, Hammer, Yoshi Tongue, Star |
| **Piranha Plant** | `plant` | `16×22` | Rises out of pipes rhythmically; stays hidden if Mario stands right next to the pipe. | Fire, Ice, Hammer, Tail, Shell, Star |
| **Bullet Bill** | `bullet` | `16×14` | Fired horizontally from `K` Bill Blasters or during `bulletStorm` stages; ignores gravity. | Stomp from above, Hammer, Tail, Star |
| **Hammer Bro** | `hammerbro` | `16×24` | Patrols platforms, leaps between rows, and lobs arcing hammers. | Stomp, Bump block underneath, Fire, Ice, Hammer, Tail, Yoshi, Star |
| **Cheep-Cheep** | `cheep` | `16×14` | Swims horizontally underwater (Red & Silver) or leaps in high arcs on Bridge stages (`2-3`, `7-3`). | Stomp leaping Cheeps, Fire, Ice, Hammer, Star |
| **Blooper** | `blooper` | `16×22` | Underwater squid that darts diagonally toward Mario then sinks. | Fire, Ice, Hammer, Star |

### Expanded SMB3 / SMW Enemies (Worlds 9–10)

![Expanded SMB3 / SMW Enemies](docs/sprites/04_mobs_expanded.png)

| Enemy | Type Key | Hitbox | Behavior | How to Defeat |
| --- | --- | :---: | --- | --- |
| **Angry Sun** | `angry_sun` | `16×16` | Orbits overhead in `9-1` Desert, periodically swooping low across Mario's position before climbing back up. | **Hammer Suit** (`+1000`), Shell, Star (dodge or Stone Statue!) |
| **Pokey** | `pokey` | `14 × (11×segs)` | Swaying 3–4 segment spiked desert cactus. Hurts normal stomps. | Fire/Ice/Hammer/Tail shrinks 1 segment per hit (`segments--`), Yoshi/Spin Jump bounce |
| **Boo** | `boo` | `16×16` | Floats through walls in `9-2` Ghost House & `10-3` Shipwreck. **Freezes & turns shy** (`boo_shy`) whenever Mario faces it; chases silently when Mario turns away! | **Hammer Suit**, Star, Stone Statue protection |
| **Bob-omb** | `bobomb` | `14×14` | Patrols `9-3` Sky Airship. Stomp or Tail Whip lights fuse (`state = 'lit'`, flashes fast); explodes after fuse expires, **blasting nearby Bricks & enemies!** | Stomp/kick away before blast, Fire, Ice, Hammer, Yoshi |
| **Thwomp** | `thwomp` | `20×24` | Hovers near ceiling in `9-4` Volcano; slams down rapidly when Mario approaches underneath, rests, then rises slowly. | **Hammer Suit** (`+1000`), Star (immune to normal stomps & fire!) |
| **Dry Bones** | `drybones` | `14×20` | Undead Koopa in `9-2` & `9-4`. Stomp or Tail Whip **crumbles it into a bone pile**, which shakes and **reassembles** after `3.6s`! Fireball-immune. | **Hammer Suit**, **Ice Ball**, Star (temporary stomp crumble) |
| **Wiggler** | `wiggler` | `34×14` | Calm yellow segmented caterpillar in `10-1` Jungle. **Stomping enrages it** (`angry = true`, turns bright red & charges fast toward Mario!). | Fire, Ice, Hammer, Tail, Yoshi, Star (or bounce safely across its head!) |
| **Giant Goomba (2×)** | `goomba` (`giant: true`) | `28×28` | Colossal double-sized Goomba in `10-2` Giant Land! | Stomp, Fire, Ice, Hammer, Tail, Shell, Star |
| **Giant Koopa (2×)** | `koopa` (`giant: true`) | `28×40` | Colossal double-sized Koopa in `10-2` Giant Land with giant shell! | Stomp → Kick Giant Shell, Fire, Ice, Hammer, Star |
| **Torpedo Ted** | `torpedo` | `16×10` | Fast underwater homing-lane torpedo with propeller fizz in `10-3` Sunken Ghost Ship. | Dodge, **Ice Ball**, **Hammer Suit**, Star |
| **Chargin' Chuck** | `chuck` | `16×18` | Football-armored charger in `10-4` Star Road Summit (`hp = 3`); charges faster after taking hits! | **3 Stomps** (flashes white each hit), Fire/Hammer/Star |

---

## 7. Bosses & Castle Hazards

![Bosses & Signature Hazards](docs/sprites/05_bosses_and_hazards.png)

### Real Boss Variety (`boss.bossKind` in `src/simulation.js`)
| Boss | `bossKind` | Stages | HP | Attack Pattern | Defeat Methods |
| --- | --- | --- | :---: | --- | --- |
| **King Bowser** | `bowser` | `1-4`, `7-4`, `8-4`, `9-4` | `5` (scales in Loop+) | Patrols bridge, leaps, breathes **Bowser Flames** (plus hammers in late worlds). Worlds `1-4..7-4` are classic **False Bowsers** that unmask on projectile kill (`1-4` Goomba, `2-4` Koopa, `3-4` Buzzy, `4-4` Spiny, `5-4` Lakitu, `6-4` Blooper, `7-4` Hammer Bro). | **Castle Axe** (drops bridge), `5` Fireballs, or `3` **Hammer Suit** hits (`2 HP` each). |
| **Boom Boom** | `boomboom` | `2-4`, `5-4`, `10-4` | `3` | Aggressive fortress brawler; leaps toward Mario and retracts into a **spiked spinning shell counter-dash** (`1.1s`, `1.8×` speed) after each stomp! | **3 Stomps** (wait out spiked shell spin!), Fireballs, **Hammer Suit**, or Castle Axe. |
| **Koopaling** | `koopaling` | `3-4`, `6-4`, `9-3` | `3` | Fires glowing purple/cyan **Arcane Magic Wisps** (`bf.magic = true`) and performs a fast **spinning shell dash** (`2.1×` speed) after each stomp! | **3 Stomps**, Fireballs, **Hammer Suit**, or Castle Axe. |
| **King Boo** | `kingboo` | `4-4`, `9-2` | `3` | Crowned spectral boss that floats across the arena firing **Arcane Magic Wisps** with eerie purple glow. | Fireballs, **Hammer Suit** (`2 HP`), or Castle Axe. |

### Castle & Volcano Hazards
- **Spinning Fire Bars:** Single-arm and double-arm rotating chains of glowing fire orbs (`lvl.fireBars`).
- **Leaping Podoboos:** Lava fireballs erupting periodically from molten pits (`lvl.podoboos`).
- **Off-Screen Bowser Approach Flames (Tuned in `v50`):** Only begin in the final boss approach (`approachStartX = max(92 tiles, width - 96 tiles)`), capped at **1 active flame at a time**, slow cadence (`5.2–7.0s` cooldown, `4.2s` initial delay, `96 px/s`).
- **Castle Loop Mazes:** Authentic correct-elevation path puzzles in `4-4`, `7-4`, and `8-4` (plus Remix B equivalents) — taking the wrong tier loops you smoothly back!

---

## 8. Pixel World Map, Toad Houses, Audio & Persistence

### Interactive Pixel World Map & Toad Houses (`src/worldmap.js`)
- Every World (`W1–W8`, `★9`, `★10`) displays a **340×74 pixel-art overworld canvas** (`#world-map-canvas`) with its own themed terrain, animated water/stars, winding dotted roads, 4 stage pads (with Castle turret on `X-4`), rainbow **Secret Exit** arcs when unlocked, and an **animated walking Mario** marker.
- Clicking any unlocked stage node walks Mario to it; clicking the selected node again launches directly into the stage.
- **🍄 Toad House Bonus Stop (mid-world node / `🍄 Toad House!` chip):** Opens 3 mystery treasure chests once per World (per campaign/Remix seed). Picking 1 chest awards a free power-up straight into **`game.reserveItem`** from `TOAD_HOUSE_POOL`:
  - `🦝 Tanooki Suit`, `🍃 Super Leaf`, `❄️ Ice Flower`, `🔨 Hammer Suit`, `🐸 Frog Suit`, `🔥 Fire Flower`.

### Web Audio Chiptune Soundtrack (`src/audio.js`)
- 100% synthesized in real time via Web Audio API (zero audio file downloads, instant offline playback).
- Dedicated looping tracks for: `overworld`, `underground`, `underwater`, `castle`, `star`, `desert`, `ghost`, `airship`, `volcano`, `jungle`, `giant`, `shipwreck`, and `star_road` — plus Hurry-Up tempo boost (`< 100s`), Level Clear, Castle Clear, Flagpole, Secret Exit, Yoshi Mount/Tongue/Gulp, Spin Jump, Ground Pound, Hammer Throw, and Tanooki Stone Statue SFX.

### Save Data, Quick Save & PWA Updates (`src/storage.js`, `src/ui.js`)
- **Persistent Progress (`mario_pwa_state_v1`):** High score, total coins, unlocked stage per campaign (`Classic` & `Remix B`), 3-star ratings, **Star Coin bitmasks** (`0–7`), **Secret Exits (`🔑`)**, claimed **Toad Houses**, shell color theme (6 themes), audio toggles, **Endless Continues (∞)**, **Unlock All 40 Levels**, and **Extra Power-Ups** toggle.
- **Quick Save / Load (`mario_pwa_quicksave_v1`):** Captures full live snapshot (player position/power/Yoshi/Reserve Box, camera, checkpoint, enemies, items, Ice Blocks, Star Coins, Secret Goal, Vine/Bonus Room state). Loading runs **anti-stuck tile rescue** (`ensurePlayerNotStuck`) and grants **`2.8s` spawn invulnerability**.
- **In-App Offline Update:** Installed Android/iOS PWAs update cleanly without reinstalling via **⚙ Settings → ↻ Check Update** (triggers Service Worker `SKIP_WAITING` + clean reload).
