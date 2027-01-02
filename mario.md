# Super Mario — Gameplay Guide & Reference (`v58`)

> **Gameplay Single Source of Truth** — all controls, moves, Mario forms, Yoshi mechanics, power-ups, active items, biomes, stages, enemies, bosses, World Map, and Toad Houses.  
> **Play Online / Install Offline App:** https://joye-ramone.github.io/mario/  
> **Technical Docs & Architecture:** [README.md](README.md)

---

## Table of Contents
1. [Controls & Special Moves](#1-controls--special-moves)
2. [Mario Forms & Yoshi Companion](#2-mario-forms--yoshi-companion)
3. [Power-Ups, Active Items & Stage Objects](#3-power-ups-active-items--stage-objects)
4. [Biomes & All 40 Stages (Classic + Remix B)](#4-biomes--all-40-stages-classic--remix-b)
5. [Enemy Bestiary (Mobs)](#5-enemy-bestiary-mobs)
6. [Bosses & Castle Hazards](#6-bosses--castle-hazards)
7. [World Map, Toad Houses & Game Modes](#7-world-map-toad-houses--game-modes)

---

## 1. Controls & Special Moves

| Action | Keyboard | Touch Gamepad / HUD |
| --- | --- | --- |
| Move Left / Right | `←` `→` or `A` `D` | D-Pad `◀` `▶` |
| Duck / Enter Pipe / Enter Door / Ground Pound | `↓` or `S` | D-Pad `▼` |
| Jump / Swim / Hover / Wall-Jump | `Space`, `Z`, `↑`, or `W` | `A` (`JUMP`) |
| Run / Fire / Ice / Hammer / Tail Whip / Yoshi Tongue | `Shift` or `X` | `B` (`RUN/FIRE`) |
| **Spin Jump** | `C` or (`↓` + `Jump` on ground) | `▼` + `A` on ground |
| **Tanooki Stone Statue** | Hold `↓` + tap `Shift`/`X` | Hold `▼` + tap `B` |
| Drop Reserve Item Box | `E` | Tap HUD `BOX` |
| Quick Save / Quick Load | `F5` / `F9` | `💾 Save` / `📂 Load` |
| Pause / Restart / Mute | `P` / `R` / `M` | HUD Pause / Restart / Sound |

### Signature Moves *(toggleable in **⚙ Settings → Extra Power-Ups**)*
- **Spin Jump (*SMW*):** Safely bounces off **Spinies** and **Pokeys**, and shatters **Bricks** from above when Big.
- **Wall-Slide & Wall-Jump (*NSMB*):** Press against any vertical wall while falling to slide slowly, then tap Jump to kick off and climb.
- **Ground Pound (*NSMB*):** Tap `↓` in mid-air to stall, flip, and slam straight down — smashing bricks and crushing nearby enemies.
- **P-Meter Flight & Hover (*SMB3*):** Sprint at top speed as **Raccoon** or **Tanooki** Mario to fill the P-Meter, then jump and tap Jump repeatedly to fly; tap/hold Jump mid-air anytime to slow-fall hover.
- **Yoshi Flutter Kick (*SMW*):** Hold Jump while falling on Yoshi for a brief mid-air hover kick.

---

## 2. Mario Forms & Yoshi Companion

![Mario Forms & Yoshi Companion](docs/sprites/01_mario_forms_and_yoshi.png)

### Playable Mario Forms
| Form | HUD | How to Get | Abilities |
| --- | :---: | --- | --- |
| **Small Mario** | `SMALL` | Starting form | Fits through 1-tile gaps; taking a hit costs a life. |
| **Super Mario** | `SUPER` | Super Mushroom | Breaks Brick blocks; absorbs 1 hit (shrinking back to Small & auto-dropping any Reserve Box item). |
| **Fire Mario** | `FIRE` | Fire Flower | Throws bouncing Fireballs that defeat most enemies, shrink Pokeys, unmask False Bowsers & damage bosses. |
| **Raccoon Mario** | `RACCOON` | Super Leaf | Classic red/blue Mario with pointed raccoon ears & striped tail. Tail-whip attack defeats nearby foes, kicks shells & hits side blocks; slow-fall hover + P-Meter flight. |
| **Ice Mario** | `ICE` | Ice Flower | Throws Ice Balls that freeze enemies — **even fireproof Buzzy Beetles** — into solid, standable, kickable Ice Blocks. |
| **Hammer Suit** | `HAMMER` | Hammer Suit | Throws high-arc piercing hammers that pass through walls and defeat armored foes, **Thwomps**, **Boos**, **Angry Suns**, **Dry Bones**, and deal double damage to bosses. |
| **Frog Suit** | `FROG` | Frog Suit | Fast, effortless 8-directional underwater swimming with reduced whirlpool drag, plus extra-high frog hops on land. |
| **Tanooki Suit** | `TANOOKI` | Tanooki Suit | Full brown raccoon suit with pointed ears & striped tail. Includes all Raccoon abilities **plus** `↓ + Run/Fire` to turn into an **invincible Jizo Stone Statue**! |
| **Jizo Stone Statue** | `TANOOKI` | `↓ + Run/Fire` as Tanooki | Temporary carved stone statue that blocks all enemy & projectile damage (except pits/lava) and crushes enemies — including Spinies — when falling onto them. |
| **Starman** | `★ STAR` | Super Star | Temporary rainbow invincibility; defeats any enemy on contact. |

### Yoshi Companion
- **Where to Find:** A starter **Green Yoshi** waits near the start of outdoor levels (when Extra Power-Ups is On), and **Yoshi Eggs** can hatch from power-up `?` blocks when already powered up.
- **Tongue Gulp & Fire Breath:** Press Run/Fire (`Shift`/`X`) while riding Yoshi to flick his tongue, eating enemies (`+200`) or grabbing items. Eating a **Red Koopa** charges **Fire Mouth**, letting Yoshi spit a **3-way Fire Breath volley** on the next press!
- **Safe Bounce & Hit Shield:** Yoshi safely bounces off **Spinies** and **Pokeys**, and absorbs an extra hit for Mario — dismounting Mario safely while Yoshi runs back and forth so you can hop back on.

---

## 3. Power-Ups, Active Items & Stage Objects

![Power-Ups, Active Items & Rescue NPCs](docs/sprites/02_powerups_and_items.png)

### Power-Ups & Collectibles
| Item | Source | Effect |
| --- | --- | --- |
| **Super Mushroom** (`🍄`) | Power-up `?` blocks (when Small) | Grows Small Mario into Super Mario. |
| **1-UP Mushroom** | Hidden 1-UP blocks, 100 Coins, 3/3 Star Coins, or Secret Exits | Grants `+1` extra life. |
| **Fire Flower** (`🔥`) | Power-up `?` blocks / Toad House | Grants Fire Mario *(always spawns in pure Classic Mode when Extra Power-Ups is Off)*. |
| **Super Leaf** (`🍃`) | Power-up `?` blocks / Toad House | Floats down gently; grants Raccoon Mario. |
| **Tanooki Suit** (`🦝`) | Power-up `?` blocks / Toad House | Grants full Tanooki Mario with Stone Statue transform. |
| **Ice Flower** (`❄️`) | Power-up `?` blocks / Toad House | Grants Ice Mario. |
| **Hammer Suit** (`🔨`) | Power-up `?` blocks / Toad House | Grants Hammer Suit Mario. |
| **Frog Suit** (`🐸`) | Underwater/Shipwreck `?` blocks / Toad House | Grants Frog Suit Mario. |
| **Super Star** | Star `?` blocks | Temporary Starman invincibility. |
| **Reserve Item Box** (`BOX`) | HUD top bar | Automatically stores your previous power-up when grabbing a new one (or holds your Toad House prize). Tap `BOX` or press `E` to drop it anytime. |

### Active Stage Items & Mechanisms
- **Blue P-Switch:** Stomp to temporarily swap all Bricks ↔ Coins with an on-screen countdown timer.
- **3 Golden Star Coins per Stage:** Hidden at early, mid, and late positions in every stage (`+1000` each; collecting all 3 in one run awards a **1-UP** and marks `🪙3/3` on the stage card).
- **Secret Red Flag / Keyhole Exit (2-Step Key + Keyhole):** Appears on `X-1` stages and `9-2`. First find the **hidden Golden Key** perched high off the main path (~28–54% into the stage) — it follows behind Mario's shoulder once grabbed — then carry it to the **locked Red Flag / Keyhole Exit** ahead (~70% into the stage). Touching the Keyhole without the key shows `"🔒 NEED GOLDEN KEY!"` so it can never be triggered accidentally. Unlocking it grants `+5000`, a **1-UP**, a `🔑` badge, an instant stage clear, a **2-stage unlock shortcut**, and a rainbow shortcut trail on the World Map.
- **Mid-Stage Checkpoints:** Turns green when touched (`+500`); respawns Mario safely with brief invulnerability.
- **Warp Pipes & Warp Zones:** Enter Coin Bonus Rooms underground, or climb above `1-2` and `4-2` to reach classic multi-world **Warp Zones**.
- **Beanstalk Vines & Cloud Heaven:** Hit hidden Vine blocks to climb into sky bonus rooms with coin trails and a rideable **Cloud Lift**.
- **Haunted Puzzle Doors:** Interactive doors in `9-2` Ghost House that teleport Mario between rooms and secret rafters.
- **Springboards, Pulley Scales & Moving Lifts:** High-bounce springs, counterweight twin pulley lifts, moving girders, and falling platforms.
- **Stage Goals:** Flagpole + Castle (outdoor stages), Horizontal Exit Pipe → Outdoor Flag Yard (underground & underwater stages), and Spinning Castle Axe → Collapsing Bridge + Toad/Princess Rescue (castles).

---

## 4. Biomes & All 40 Stages (Classic + Remix B)

![All 17 Biome Themes & Palettes](docs/sprites/06_biomes_palette_strip.png)

### All 17 Biome Themes
| Biome | Signature Look & Mechanics |
| --- | --- |
| **Overworld Plains** | Bright blue sky, rolling hills, bushes, clouds & classic Mushroom Kingdom platforming. |
| **Underground Cavern** | Dark subterranean masonry with teal bricks, Warp Zones & pipe exit to an Outdoor Flag Yard. |
| **Sky Treetops** | High-altitude green treetop canopies on timber trunks, Pulley Scales & Bullet Storms. |
| **Mushroom Canopy** | Giant red-spotted toadstool islands over deep sky drops. |
| **Cloud Heaven** | Sunlit sky bonus world reached by climbing Beanstalk Vines, featuring a rideable Cloud Lift. |
| **Underwater Reef** | Sapphire seabed with kelp, coral stone, swimming physics, air bubbles & trench Whirlpools. |
| **Starlight Night** | Midnight starry sky with glowing crescent moon, Lakitus & Hammer Bros. |
| **Winter Snow & Frosted Treetops** | Snow-capped ground blocks, pine trees, falling snow & frosted treetop canopies. |
| **Castle Fortress** | Gothic stone masonry, glowing torches, Fire Bars, Podoboos, Maze Loops (`4-4`, `7-4`, `8-4`), Boss & Axe. |
| **Desert & Pyramids (`9-1`)** | Golden sunset sky, sunlit pyramids, cacti, sinking **Quicksand**, **Angry Sun** & **Pokeys**. |
| **Ghost House (`9-2`)** | Haunted violet mansion with candelabras, **4 Puzzle Doors**, **Boos** & **Dry Bones**. |
| **Sky Airship Fleet (`9-3`)** | Stormy twilight wooden warship deck with cannons, **Bob-ombs** & a stern **Koopaling** boss. |
| **Volcanic Dark Land (`9-4`)** | Crimson magma caldera, obsidian cracks, **Thwomps**, **Dry Bones** & **Bowser**. |
| **Jungle & Swamp (`10-1`)** | Emerald forest canopy, hanging vines, fireflies, bubbling **purple poison swamp** & **Wigglers**. |
| **Giant Land (`10-2`)** | Colossal oversized hills and clouds populated by **2× Giant Goombas** and **2× Giant Koopas**. |
| **Sunken Ghost Ship (`10-3`)** | Underwater sunken timber hull with glowing portholes, **Frog Suit**, **Torpedo Teds** & **Boos**. |
| **Star Road Summit (`10-4`)** | Cosmic starfield with a shimmering rainbow aurora, crystal blocks, **Chargin' Chucks** & **Boom Boom**. |

### All 40 Stages (`Classic 40` + Seeded `Remix B 40` = 80 Stages)
> Worlds **1–8** unlock sequentially (or all at once via **⚙ Settings → Unlock All 40 Levels**). Bonus Realms **★9** and **★10** are **always unlocked**!

| World | Stages (`Classic` / `Remix B`) | Biomes | Boss / Finale |
| :---: | --- | --- | --- |
| **W1** | `1-1` Plains · `1-2` Cavern · `1-3` Treetops · `1-4` Fortress | Overworld, Underground, Sky, Castle | **King Bowser** (Toad) |
| **W2** | `2-1` Springs · `2-2` Coral Reef · `2-3` Cheep Bridge · `2-4` Keep | Overworld, Underwater, Bridge, Castle | **Boom Boom** (Toad) |
| **W3** | `3-1` Starry · `3-2` Night Run · `3-3` Scales · `3-4` Ember Keep | Night, Sky, Castle | **Koopaling** (Toad) |
| **W4** | `4-1` Lakitu · `4-2` Twin-Warp · `4-3` Mushroom · `4-4` Maze | Overworld, Underground, Mushroom, Castle Maze | **King Boo** (Toad) |
| **W5** | `5-1` Frosty · `5-2` Blizzard · `5-3` Bullet Run · `5-4` Flame Keep | Snow, Sky, Castle | **Boom Boom** (Toad) |
| **W6** | `6-1` Spiny Night · `6-2` Pipes · `6-3` Frosted Tops · `6-4` Keep | Night, Frosted Treetops, Castle | **Koopaling** (Toad) |
| **W7** | `7-1` Cannons · `7-2` Abyss · `7-3` Bridge Express · `7-4` Citadel | Overworld, Underwater, Bridge, Twin Maze | **King Bowser** (Toad) |
| **W8** | `8-1` Marathon · `8-2` Canyon · `8-3` Ramparts · `8-4` Royal Keep | Overworld, Water Castle Maze | **True King Bowser** (Princess Peach) |
| **★9** | `9-1` Desert · `9-2` Ghost House · `9-3` Sky Airship · `9-4` Volcano | Desert, Ghost, Airship, Volcano | **King Boo** (`9-2`), **Koopaling** (`9-3`), **Volcanic Bowser** (`9-4`) |
| **★10** | `10-1` Jungle · `10-2` Giant 2× · `10-3` Shipwreck · `10-4` Star Road | Jungle, Giant Land, Shipwreck, Star Road | **Boom Boom** (`10-4` Summit) |

---

## 5. Enemy Bestiary (Mobs)

### Classic 1985 Enemies (Worlds 1–8)

![Classic 1985 Enemies](docs/sprites/03_mobs_classic.png)

| Enemy | Behavior | Best Ways to Defeat |
| --- | --- | --- |
| **Goomba** | Walks straight and turns at walls (teal palette underground). | Stomp, Fire, Ice, Hammer, Tail, Shell, Yoshi |
| **Green / Red Koopa** | Green walks off ledges; Red patrols ledges safely. Stomp retracts into a kickable shell. | Stomp → Kick Shell (multi-kill combo → 1-UP), Fire, Ice, Hammer, Yoshi *(Red Koopa = Fire Breath!)* |
| **Paratroopa** | Winged Koopa that hops or bobs vertically. | 1st stomp removes wings → normal Koopa; Fire, Ice, Hammer, Yoshi |
| **Buzzy Beetle** | Hard-shelled cave/castle walker that is **immune to Fireballs**. | Stomp → Kick Shell, **Ice Ball**, **Hammer Suit**, Tail, Yoshi |
| **Spiny** | Spiked shell dropped by Lakitu — hurts normal stomps! | **Spin Jump / Yoshi** (safe bounce), Fire, Ice, Hammer, Tail, Falling **Stone Statue** |
| **Lakitu** | Hovers in a cloud overhead tossing Spiny Eggs. | Stomp from above, Fire, Ice, Hammer, Yoshi |
| **Piranha Plant** | Rises rhythmically out of pipes (waits if Mario stands right next to the pipe). | Fire, Ice, Hammer, Tail, Shell, Star |
| **Bullet Bill** | Fires horizontally out of Bill Blaster cannons or sweeps across Bullet Storm stages. | Stomp from above, Hammer, Tail, Star |
| **Hammer Bro** | Jumps between tiers and lobs arcing hammers. | Stomp, bump block below, Fire, Ice, Hammer, Tail, Yoshi |
| **Cheep-Cheep** | Swims horizontally underwater or leaps in arcs over Bridge stages. | Stomp leaping Cheeps, Fire, Ice, Hammer, Star |
| **Blooper** | Underwater squid that darts diagonally toward Mario. | Fire, Ice, Hammer, Star |

### Expanded Classic-Series Enemies (Worlds 9–10)

![Expanded SMB3 / SMW Enemies](docs/sprites/04_mobs_expanded.png)

| Enemy | Where Found | Behavior & How to Beat |
| --- | --- | --- |
| **Angry Sun** | `9-1` Desert | Swoops low across the screen periodically. Dodge, use **Stone Statue**, or defeat with **Hammer Suit** / Shell / Star. |
| **Pokey** | `9-1` Desert | Tall swaying spiked cactus. Shrinks segment-by-segment with Fire, Ice, Hammer, or Tail; safe to bounce on with **Yoshi** or **Spin Jump**. |
| **Boo** | `9-2` Ghost House, `10-3` Shipwreck | **Freezes shyly** whenever Mario faces it; chases through walls when Mario looks away! Defeat with **Hammer Suit** or Star. |
| **Bob-omb** | `9-3` Sky Airship | Stomp or Tail-Whip to light its fuse — explodes seconds later, **blasting nearby Bricks & enemies!** |
| **Thwomp** | `9-4` Volcano | Slams straight down when Mario approaches underneath, then rises slowly. Immune to fire/stomps — smash with **Hammer Suit** or Star. |
| **Dry Bones** | `9-2`, `9-4` | Undead Koopa; fireball-immune. Stomp or Tail-Whip crumbles it into a bone pile that shakes and **reassembles** after a few seconds. Defeat permanently with **Hammer Suit**, **Ice Ball**, or Star. |
| **Wiggler** | `10-1` Jungle | Calm yellow caterpillar — **stomping makes it turn bright red and charge fast!** Defeat with Fire, Ice, Hammer, Tail, Yoshi, or Star. |
| **Giant Goomba & Giant Koopa** | `10-2` Giant Land | Colossal **2× scale** enemies with giant shells! |
| **Torpedo Ted** | `10-3` Shipwreck | Fast underwater propeller-fizz torpedo. Dodge, freeze with **Ice Ball**, or smash with **Hammer Suit**. |
| **Chargin' Chuck** | `10-4` Star Road | Armored football charger taking **3 stomps** to defeat (flashes and charges faster after each hit). |

---

## 6. Bosses & Castle Hazards

![Bosses & Signature Hazards](docs/sprites/05_bosses_and_hazards.png)

| Boss | Stages | Attack Style | How to Beat |
| --- | --- | --- | --- |
| **King Bowser** | `1-4`, `7-4`, `8-4`, `9-4` | Leaps and breathes **Bowser Flames** (plus hammers in late keeps). Early castles feature classic **False Bowsers** that unmask when defeated by projectiles! | Touch the **Castle Axe** behind him, land 5 Fireballs, or 3 **Hammer Suit** hits. |
| **Boom Boom** | `2-4`, `5-4`, `10-4` | Aggressive leaping fortress brawler who retracts into a **spiked spinning shell** and dashes after each stomp. | **3 Stomps** (avoid spiked shell spin), Fireballs, **Hammer Suit**, or Castle Axe. |
| **Koopaling** | `3-4`, `6-4`, `9-3` | Casts glowing purple/cyan **Arcane Magic Wisps** and spins rapidly in a shell after each stomp. | **3 Stomps**, Fireballs, **Hammer Suit**, or Castle Axe. |
| **King Boo** | `4-4`, `9-2` | Crowned floating ghost boss firing **Arcane Magic Wisps** across the arena (pauses briefly when faced!). | **Spin Jump / Yoshi** bounce, Fireballs, **Ice Balls**, **Hammer Suit**, or Castle Axe. |

- **Castle Hazards:** Single- and double-arm spinning **Fire Bars**, leaping lava **Podoboos**, classic **Castle Loop Mazes** (`4-4`, `7-4`, `8-4`), and balanced off-screen boss flame intervals.

---

## 7. World Map, Toad Houses & Game Modes

- **🗺 Interactive Pixel World Map:** Each of the 10 Worlds has a themed miniature pixel map on the Title screen with winding dotted paths, Castle forts, rainbow Secret Exit trails, and an animated walking Mario. Tap any unlocked stage to walk there, and tap again to launch!
- **🍄 Toad House Bonus Chests:** Tap the **Toad House** stop (once per World) and pick 1 of 3 mystery treasure chests to win a free **Tanooki Suit**, **Super Leaf**, **Ice Flower**, **Hammer Suit**, **Frog Suit**, or **Fire Flower** straight into your **Reserve Box** for your next run.
- **🎯 Difficulty Levels (⚙ Settings → 🎮 Play):** Choose between 4 abstract presets that scale mob density, enemy speed, flying & off-screen hazards (Cheep-Cheep bridges, Bullet Bill storms, Bill Blasters, Bowser flames, Lakitu/Hammer throws, Angry Sun, Podoboos), boss HP, stage timer, and starting lives:
  - **🌿 Easy:** ~65% mobs, slower foes, rare flying hazards (`1.55×` intervals), softer bosses (`-1` HP), `+60s` timer, `5` starting lives.
  - **🍄 Normal:** Classic balanced arcade pacing (`1.0×` everything, `3` starting lives).
  - **🔥 Hard:** ~132% mobs, faster foes, brisker flying hazards (`0.72×` intervals + double Cheep leaps), `+2` boss HP.
  - **💀 Extreme:** ~160% mobs (with extra hopping Paratroopas outdoors), relentless flying hazards (`0.54×` intervals, up to 2 simultaneous castle approach flames), `+4` boss HP, `-30s` timer, `2` starting lives.
- **✨ Remix B Campaign:** Generates a fresh, seeded 40-stage remix across all 10 Worlds with its own progress, Star Coins, and `🎲 #Seed` reroll button.
- **🧪 Debug Level Generator:** In **⚙ Settings → 🧪 Sandbox**, pick any of **20 biome presets** with an optional **★ Debug Star** toggle for instant sandbox runs.
- **💾 Save Anywhere & Endless Continues:** Save and load your exact spot anytime (`F5`/`F9`, Pause, Settings, or Touch Deck) with automatic spawn safety and brief restore invulnerability, plus toggleable **∞ Endless Continues** from mid-stage checkpoints.
- **🎵 Chiptune Soundtrack & Mobile Modes:** Dedicated retro music for every biome, portrait & fullscreen landscape layouts, 6 color themes, and 100% offline play on desktop, Android, and iOS.
