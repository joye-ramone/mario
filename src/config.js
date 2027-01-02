/**
 * Core game constants, palettes, UI themes, campaign metadata, and tile rules.
 * Zero DOM dependencies — safe to import in both browser and Node.js test suites.
 */

export const APP_VERSION = 'v58';
export const STORAGE_KEY = 'mario_pwa_state_v1';
export const QUICKSAVE_KEY = 'mario_pwa_quicksave_v1';

export const TILE = 16;
export const VIEW_H = 224;
export const STEP = 1 / 60;

export const isSolidTile = (ch) => 'GBC?MSUXT[]{}KkEVQ'.includes(ch);
export const isHiddenBlock = (ch) => ch === '1' || ch === 'H';

export const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'extreme'];
export const DIFFICULTIES = {
  easy: {
    id: 'easy', label: 'Easy', badge: '🌿 Easy',
    desc: 'Fewer mobs, slower foes, rare flying hazards & 5 starting lives',
    startLives: 5, mobDensity: 0.65, speedMult: 0.84, dangerInterval: 1.55, bossHpDelta: -1, timeBonus: 60,
  },
  normal: {
    id: 'normal', label: 'Normal', badge: '🍄 Normal',
    desc: 'Balanced classic arcade enemy counts & hazard pacing',
    startLives: 3, mobDensity: 1.0, speedMult: 1.0, dangerInterval: 1.0, bossHpDelta: 0, timeBonus: 0,
  },
  hard: {
    id: 'hard', label: 'Hard', badge: '🔥 Hard',
    desc: 'More mobs, faster foes, brisker flying dangers & +2 boss HP',
    startLives: 3, mobDensity: 1.32, speedMult: 1.16, dangerInterval: 0.72, bossHpDelta: 2, timeBonus: 0,
  },
  extreme: {
    id: 'extreme', label: 'Extreme', badge: '💀 Extreme',
    desc: 'Dense mob packs, relentless flying hazards, +4 boss HP & 2 lives',
    startLives: 2, mobDensity: 1.60, speedMult: 1.30, dangerInterval: 0.54, bossHpDelta: 4, timeBonus: -30,
  },
};

export const THEMES = {
  midnight: { name: 'Midnight', bg: '#151724', surface: '#202438', text: '#E6ECFA' },
  daylight: { name: 'Daylight', bg: '#F3F5F9', surface: '#FFFFFF', text: '#1B2235' },
  nordic:   { name: 'Nordic',   bg: '#101D24', surface: '#172933', text: '#E1F3F2' },
  paper:    { name: 'Paper',    bg: '#F6F0E4', surface: '#FFFBF3', text: '#2B2219' },
  emerald:  { name: 'Emerald',  bg: '#0E1814', surface: '#15251E', text: '#DFF7EA' },
  sunset:   { name: 'Dusk',     bg: '#1B151B', surface: '#281F28', text: '#F7E7EE' },
};

export const PALETTES = {
  overworld:   { sky: '#5C94FC', ground: '#C84C0C', groundHi: '#FCBCB0', groundLine: '#000000', brick: '#C84C0C', brickLine: '#000000', brickHi: '#FCBCB0', stone: '#C84C0C' },
  snow:        { sky: '#5C94FC', ground: '#B8D8F8', groundHi: '#FFFFFF', groundLine: '#1E3A5F', brick: '#7898B8', brickLine: '#182C48', brickHi: '#E8F4FF', stone: '#A0C4E8' },
  underground: { sky: '#000000', ground: '#006880', groundHi: '#64B8D4', groundLine: '#001824', brick: '#006880', brickLine: '#001824', brickHi: '#64B8D4', stone: '#007898' },
  sky:         { sky: '#5C94FC', ground: '#C84C0C', groundHi: '#FCBCB0', groundLine: '#000000', brick: '#C84C0C', brickLine: '#000000', brickHi: '#FCBCB0', stone: '#C84C0C' },
  mushroom:    { sky: '#5C94FC', ground: '#C84C0C', groundHi: '#FCBCB0', groundLine: '#000000', brick: '#C84C0C', brickLine: '#000000', brickHi: '#FCBCB0', stone: '#C84C0C' },
  cloud:       { sky: '#5C94FC', ground: '#FFFFFF', groundHi: '#FFFFFF', groundLine: '#3CBCFC', brick: '#C84C0C', brickLine: '#000000', brickHi: '#FCBCB0', stone: '#FFFFFF' },
  underwater:  { sky: '#2038EC', ground: '#009040', groundHi: '#80E860', groundLine: '#002810', brick: '#D87830', brickLine: '#381400', brickHi: '#FCBC74', stone: '#008858' },
  night:       { sky: '#000000', ground: '#006880', groundHi: '#88D8E8', groundLine: '#001824', brick: '#8C4418', brickLine: '#000000', brickHi: '#F0B880', stone: '#007898' },
  castle:      { sky: '#090A10', ground: '#8C92A0', groundHi: '#E2E6F0', groundLine: '#080A10', brick: '#727886', brickLine: '#080A10', brickHi: '#C8CEDC', stone: '#8C92A0' },
  desert:      { sky: '#F59E0B', ground: '#D97706', groundHi: '#FDE68A', groundLine: '#451A03', brick: '#B45309', brickLine: '#451A03', brickHi: '#FCD34D', stone: '#C26D1F' },
  ghost:       { sky: '#1A102B', ground: '#4C3B63', groundHi: '#A78BFA', groundLine: '#0D0718', brick: '#5B4573', brickLine: '#0D0718', brickHi: '#C4B5FD', stone: '#64527E' },
  airship:     { sky: '#3B2542', ground: '#92400E', groundHi: '#FBBF24', groundLine: '#271204', brick: '#78350F', brickLine: '#271204', brickHi: '#F59E0B', stone: '#57534E' },
  volcano:     { sky: '#180608', ground: '#4A3336', groundHi: '#F97316', groundLine: '#0C0304', brick: '#572D2B', brickLine: '#0C0304', brickHi: '#FB923C', stone: '#524348' },
  jungle:      { sky: '#0F2E22', ground: '#3F6212', groundHi: '#A3E635', groundLine: '#142608', brick: '#65A30D', brickLine: '#1A2E05', brickHi: '#BEF264', stone: '#4D7C0F' },
  giant:       { sky: '#5C94FC', ground: '#B45309', groundHi: '#FDE68A', groundLine: '#000000', brick: '#D97706', brickLine: '#000000', brickHi: '#FEF08A', stone: '#C2410C' },
  shipwreck:   { sky: '#0C2438', ground: '#78350F', groundHi: '#D97706', groundLine: '#1C0E05', brick: '#92400E', brickLine: '#1C0E05', brickHi: '#F59E0B', stone: '#57534E' },
  star_road:   { sky: '#090724', ground: '#7C3AED', groundHi: '#F472B6', groundLine: '#1E1B4B', brick: '#4F46E5', brickLine: '#1E1B4B', brickHi: '#38BDF8', stone: '#6D28D9' },
};

export const SPAWN_IMMORTAL_SEC = 2.8;
export const DEBUG_BIOMES = {
  overworld:    { label: 'Overworld Plains',    templateIdx: 0  },
  underground:  { label: 'Underground Cavern',  templateIdx: 1  },
  sky:          { label: 'Sky Treetops',        templateIdx: 2  },
  cloud_vine:   { label: 'Cloud Heaven & Vine', templateIdx: 4  },
  mushroom:     { label: 'Mushroom Canopy',     templateIdx: 14 },
  underwater:   { label: 'Underwater Reef',     templateIdx: 5  },
  bridge:       { label: 'Cheep-Cheep Bridge',  templateIdx: 26 },
  night:        { label: 'Starlight Night',     templateIdx: 8  },
  snow:         { label: 'Winter Snow',         templateIdx: 17 },
  snow_treetop: { label: 'Frosted Treetops',    templateIdx: 22 },
  castle:       { label: 'Castle Maze & Boss',  templateIdx: 15 },
  castle_84:    { label: '8-4 Water Castle',    templateIdx: 31 },
  desert:       { label: 'Desert & Angry Sun',  templateIdx: 32 },
  ghost:        { label: 'Ghost House & Boos',  templateIdx: 33 },
  airship:      { label: 'Sky Airship Fleet',   templateIdx: 34 },
  volcano:      { label: 'Volcanic Dark Land',  templateIdx: 35 },
  jungle:       { label: 'Jungle & Swamp',      templateIdx: 36 },
  giant:        { label: 'Giant Land 2×',       templateIdx: 37 },
  shipwreck:    { label: 'Sunken Ghost Ship',   templateIdx: 38 },
  star_road:    { label: 'Star Road Summit',    templateIdx: 39 },
};

export const WORLD_META = [
  // World 1 — Mushroom Kingdom
  { id: 1,  code: '1-1', name: 'Mushroom Plains',      short: 'Plains'   },
  { id: 2,  code: '1-2', name: 'Underground Caverns',  short: 'Cavern'   },
  { id: 3,  code: '1-3', name: 'Treetop Bridges',      short: 'Bridges'  },
  { id: 4,  code: '1-4', name: 'Lava Fortress',        short: 'Castle 1' },
  // World 2 — Koopa Coast
  { id: 5,  code: '2-1', name: 'Springboard Hills',    short: 'Springs'  },
  { id: 6,  code: '2-2', name: 'Coral Reef',           short: 'Reef'     },
  { id: 7,  code: '2-3', name: 'Cheep-Cheep Bridge',   short: 'Bridge'   },
  { id: 8,  code: '2-4', name: 'Fortress Keep',        short: 'Castle 2' },
  // World 3 — Starlight Night
  { id: 9,  code: '3-1', name: 'Starry Hills',         short: 'Starry'   },
  { id: 10, code: '3-2', name: 'Koopa Night Run',      short: 'Sprint'   },
  { id: 11, code: '3-3', name: 'Canopy Scales',        short: 'Scales'   },
  { id: 12, code: '3-4', name: 'Ember Keep',           short: 'Castle 3' },
  // World 4 — Mushroom Highlands
  { id: 13, code: '4-1', name: 'Lakitu Meadows',       short: 'Lakitu'   },
  { id: 14, code: '4-2', name: 'Twin-Warp Cavern',     short: 'Warp 4-2' },
  { id: 15, code: '4-3', name: 'Mushroom Canopy',      short: 'Shroom'   },
  { id: 16, code: '4-4', name: 'Labyrinth Castle',     short: 'Maze 4-4' },
  // World 5 — Frostbite Frontier
  { id: 17, code: '5-1', name: 'Frosty Plains',        short: 'Snow'     },
  { id: 18, code: '5-2', name: 'Blizzard Stronghold',  short: 'Blizzard' },
  { id: 19, code: '5-3', name: 'Skyline Bullet Run',   short: 'Bullets'  },
  { id: 20, code: '5-4', name: 'Whirling Flame Keep',  short: 'Castle 5' },
  // World 6 — Midnight Summit
  { id: 21, code: '6-1', name: 'Spiny Nightfall',      short: 'Spiny'    },
  { id: 22, code: '6-2', name: 'Pipe Labyrinth',       short: 'Pipes'    },
  { id: 23, code: '6-3', name: 'Frosted Treetops',     short: 'Frost'    },
  { id: 24, code: '6-4', name: 'Hammer Keep',          short: 'Castle 6' },
  // World 7 — Abyssal Gauntlet
  { id: 25, code: '7-1', name: 'Cannon Fortress',      short: 'Cannons'  },
  { id: 26, code: '7-2', name: 'Abyssal Trench',       short: 'Abyss'    },
  { id: 27, code: '7-3', name: 'Cheep-Cheep Express',  short: 'Bridge 7' },
  { id: 28, code: '7-4', name: 'Twin-Maze Citadel',    short: 'Maze 7-4' },
  // World 8 — Dark Koopa Kingdom
  { id: 29, code: '8-1', name: 'Dark Koopa Run',       short: 'Gauntlet' },
  { id: 30, code: '8-2', name: 'Blaster Canyon',       short: 'Canyon'   },
  { id: 31, code: '8-3', name: 'Hammer Bro Ramparts',  short: 'Ramparts' },
  { id: 32, code: '8-4', name: 'Bowser Royal Keep',    short: 'Final'    },
  // World 9 — Classic Realms Bonus Tour (SMB3 / SMW Biomes, always unlocked!)
  { id: 33, code: '9-1', name: 'Sunbaked Pyramids',    short: 'Desert'   },
  { id: 34, code: '9-2', name: 'Boo Mansion',          short: 'Ghost'    },
  { id: 35, code: '9-3', name: 'Koopa Sky Fleet',      short: 'Airship'  },
  { id: 36, code: '9-4', name: 'Obsidian Caldera',     short: 'Volcano'  },
  // World 10 — Lost Worlds Bonus Tour (Always unlocked!)
  { id: 37, code: '10-1', name: 'Emerald Swamp',       short: 'Jungle'   },
  { id: 38, code: '10-2', name: 'Colossus Valley',     short: 'Giant 2×' },
  { id: 39, code: '10-3', name: 'Sunken Ghost Ship',   short: 'Wreck'    },
  { id: 40, code: '10-4', name: 'Star Road Summit',    short: 'Star Rd'  },
];

export const REMIX_META = [
  { id: 1,  code: '1-1', name: 'Clover Meadows',       short: 'Meadows'  },
  { id: 2,  code: '1-2', name: 'Crystal Tunnels',      short: 'Tunnels'  },
  { id: 3,  code: '1-3', name: 'Breeze Treetops',      short: 'Canopy'   },
  { id: 4,  code: '1-4', name: 'Cinder Bastion',       short: 'Keep 1'   },
  { id: 5,  code: '2-1', name: 'Mirage Dunes',         short: 'Desert'   },
  { id: 6,  code: '2-2', name: 'Sapphire Lagoon',      short: 'Lagoon'   },
  { id: 7,  code: '2-3', name: 'Sunlit Causeway',      short: 'Causeway' },
  { id: 8,  code: '2-4', name: 'Magma Foundry',        short: 'Keep 2'   },
  { id: 9,  code: '3-1', name: 'Moonlit Terrace',      short: 'Terrace'  },
  { id: 10, code: '3-2', name: 'Haunted Hallway',      short: 'Ghost'    },
  { id: 11, code: '3-3', name: 'Skyline Pulleys',      short: 'Pulleys'  },
  { id: 12, code: '3-4', name: 'Blaze Citadel',        short: 'Keep 3'   },
  { id: 13, code: '4-1', name: 'Cloudburst Plains',    short: 'Clouds'   },
  { id: 14, code: '4-2', name: 'Echo Warp Vault',      short: 'Vault'    },
  { id: 15, code: '4-3', name: 'Giant Toadstools',     short: 'Fungi'    },
  { id: 16, code: '4-4', name: 'Mirage Stronghold',    short: 'Maze 4'   },
  { id: 17, code: '5-1', name: 'Snowdrift Pass',       short: 'Drift'    },
  { id: 18, code: '5-2', name: 'Glacier Batteries',    short: 'Glacier'  },
  { id: 19, code: '5-3', name: 'Windy Viaduct',        short: 'Viaduct'  },
  { id: 20, code: '5-4', name: 'Inferno Shafts',       short: 'Keep 5'   },
  { id: 21, code: '6-1', name: 'Twilight Thorns',      short: 'Thorns'   },
  { id: 22, code: '6-2', name: 'Emerald Pipeworks',    short: 'Pipes B'  },
  { id: 23, code: '6-3', name: 'Icicle Heights',       short: 'Icicle'   },
  { id: 24, code: '6-4', name: 'Anvil Fortress',       short: 'Keep 6'   },
  { id: 25, code: '7-1', name: 'Storm Airship',        short: 'Airship'  },
  { id: 26, code: '7-2', name: 'Mariana Reef',         short: 'Deep'     },
  { id: 27, code: '7-3', name: 'Flying Fin Span',      short: 'Span 7'   },
  { id: 28, code: '7-4', name: 'Paradox Keep',         short: 'Maze 7'   },
  { id: 29, code: '8-1', name: 'Shadow Marathon',      short: 'Marathon' },
  { id: 30, code: '8-2', name: 'Magma Caldera',        short: 'Volcano'  },
  { id: 31, code: '8-3', name: 'Warhammer Wall',       short: 'Wall 8'   },
  { id: 32, code: '8-4', name: 'Obsidian Throne',      short: 'Final B'  },
  // World 9 — Classic Realms Remix Tour
  { id: 33, code: '9-1', name: 'Pharaoh Sands',        short: 'Desert B' },
  { id: 34, code: '9-2', name: 'Phantom Manor',        short: 'Ghost B'  },
  { id: 35, code: '9-3', name: 'Dreadnought Deck',     short: 'Fleet B'  },
  { id: 36, code: '9-4', name: 'Volcanic Throne',      short: 'Magma B'  },
  // World 10 — Lost Worlds Remix Tour
  { id: 37, code: '10-1', name: 'Venom Canopy',        short: 'Jungle B' },
  { id: 38, code: '10-2', name: 'Titan Plains',        short: 'Giant B'  },
  { id: 39, code: '10-3', name: 'Abyssal Galleon',     short: 'Wreck B'  },
  { id: 40, code: '10-4', name: 'Nebula Highway',      short: 'Star B'   },
];
