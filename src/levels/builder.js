/**
 * Shared level-construction primitives, checkpoint surface resolver, and bonus/exit room builders.
 * Eliminates duplicated geometry & entity builders between Classic 32 and Remix B 32 campaigns.
 */
import { TILE, isSolidTile } from '../config.js';

export const LEVEL_H = 14;

export function createGrid(width, height = LEVEL_H) {
  return Array.from({ length: height }, () => Array(width).fill('.'));
}

export function setTileInGrid(g, c, r, ch) {
  if (r >= 0 && r < g.length && c >= 0 && c < g[0].length) g[r][c] = ch;
}

export function rectInGrid(g, c0, r0, w, h, ch) {
  for (let r = r0; r < r0 + h; r++) {
    for (let c = c0; c < c0 + w; c++) setTileInGrid(g, c, r, ch);
  }
}

export function groundInGrid(g, c0, c1, ch = 'G') {
  rectInGrid(g, c0, 12, Math.max(0, c1 - c0 + 1), 2, ch);
}

/**
 * Shared mutable level-state container and geometry/entity helper suite.
 * Used by both Classic NES levels (classic.js) and Remix B procedural levels (remix.js)
 * so every entity schema (blasters, fireBars, podoboos, trunks, boss arenas) stays 100% consistent.
 */
export function createLevelContext(defaultSpawnY = 160) {
  const ctx = {
    H: LEVEL_H,
    enemies: [], platforms: [], pulleys: [], fireBars: [], podoboos: [], plants: [], blasters: [],
    warpPipes: [], warpZonePipes: [], trunks: [], springs: [], whirlpools: [], mazeSections: [], doors: [],
    flagCol: 0, checkpointCol: 0, axePos: null, spawn: { x: 40, y: defaultSpawnY },
    rescueNpc: null, cheepSpawner: false, bulletStorm: false, bowserFireApproach: false,
    warpZoneBanner: null, mazeSection: null, vineReturnCol: 140, vineWarpZone: null,
    exitGoalPipe: null,
  };

  const fill = (w) => createGrid(w, LEVEL_H);
  const set = setTileInGrid;
  const rect = rectInGrid;
  const ground = groundInGrid;

  const pipe = (g, c, topRow, withPlant = false, plantsArr = ctx.plants) => {
    set(g, c, topRow, '['); set(g, c + 1, topRow, ']');
    for (let r = topRow + 1; r < 12; r++) { set(g, c, r, '{'); set(g, c + 1, r, '}'); }
    if (withPlant) plantsArr.push({ x: c * 16 + 16, baseY: topRow * 16 });
  };

  const stairs = (g, c0, steps, dir = 1) => {
    for (let i = 0; i < steps; i++) {
      const col = dir === 1 ? c0 + i : c0 + (steps - 1 - i);
      rect(g, col, 12 - (i + 1), 1, i + 1, 'X');
    }
  };

  const canopy = (g, c0, r, w) => {
    rect(g, c0, r, w, 1, '=');
    ctx.trunks.push({ c0, r: r + 1, w });
  };

  const addBlaster = (g, c, topRow, timerOverride = null) => {
    set(g, c, topRow, 'K');
    for (let r = topRow + 1; r < 12; r++) set(g, c, r, 'k');
    ctx.blasters.push({ c, r: topRow, timer: timerOverride !== null ? timerOverride : (1.4 + ((c * 37) % 10) * 0.12) });
  };

  const addFireBar = (g, c, r, speed = 2.1, count = 5, angle = 0, doubleArm = false) => {
    set(g, c, r, 'U');
    ctx.fireBars.push({ x: c * 16 + 8, y: r * 16 + 8, angle, speed, count, doubleArm });
  };

  const addPodoboo = (c, wait = 0.5) => {
    ctx.podoboos.push({ x: c * 16, baseY: 13.5 * 16, vy: 0, y: 13.5 * 16, wait });
  };

  const addCastleEnd = (g, W, bridgeCol, bridgeW, bossCfg, npc = 'toad') => {
    rect(g, bridgeCol, 10, bridgeW, 1, 'T');
    rect(g, bridgeCol + 5, 6, Math.max(6, bridgeW - 10), 1, '=');
    for (let c = bridgeCol + 6; c <= bridgeCol + bridgeW - 6; c++) set(g, c, 5, 'o');
    ctx.enemies.push({
      type: 'boss',
      x: (bridgeCol + bridgeW - 6) * 16,
      y: 10 * 16 - 26,
      minX: (bridgeCol + 2) * 16,
      maxX: (bridgeCol + bridgeW - 3) * 16,
      hp: bossCfg.hp || 5,
      fireTimer: bossCfg.fireTimer || 1.4,
      jumpTimer: bossCfg.jumpTimer || 2.0,
      throwsHammers: !!bossCfg.throwsHammers,
      hammerTimer: bossCfg.hammerTimer || 2.1,
      falseBossType: bossCfg.falseBossType ?? null,
    });
    const axeCol = bridgeCol + bridgeW;
    rect(g, axeCol, 10, 4, 4, 'X');
    ground(g, axeCol + 4, W - 1, 'X');
    ctx.axePos = { x: (axeCol + 1) * 16 + 2, y: 9 * 16 };
    ctx.rescueNpc = npc;
  };

  const addUnderwaterExit = (g, W, col) => {
    for (let r = 0; r < 12; r++) { set(g, col + 2, r, '{'); set(g, col + 3, r, '}'); }
    rect(g, col + 4, 0, W - (col + 4), 12, 'X');
    set(g, col, 10, 'E'); set(g, col + 1, 10, 'E');
    set(g, col, 11, 'E'); set(g, col + 1, 11, 'E');
    return { col, topRow: 10 };
  };

  const wrap = (extra) => ({
    height: LEVEL_H,
    spawn: ctx.spawn,
    enemies: ctx.enemies,
    platforms: ctx.platforms,
    pulleys: ctx.pulleys,
    fireBars: ctx.fireBars,
    podoboos: ctx.podoboos,
    plants: ctx.plants,
    blasters: ctx.blasters,
    warpPipes: ctx.warpPipes,
    warpZonePipes: ctx.warpZonePipes,
    warpZoneBanner: ctx.warpZoneBanner,
    trunks: ctx.trunks,
    springs: ctx.springs,
    whirlpools: ctx.whirlpools,
    flagCol: ctx.flagCol,
    checkpointCol: ctx.checkpointCol,
    axePos: ctx.axePos,
    rescueNpc: ctx.rescueNpc,
    cheepSpawner: ctx.cheepSpawner,
    bulletStorm: ctx.bulletStorm,
    bowserFireApproach: ctx.bowserFireApproach,
    mazeSection: ctx.mazeSection,
    mazeSections: ctx.mazeSections,
    doors: ctx.doors,
    vineReturnCol: ctx.vineReturnCol,
    vineWarpZone: ctx.vineWarpZone,
    exitGoalPipe: ctx.exitGoalPipe,
    ...extra,
  });

  return {
    ctx, fill, set, rect, ground, pipe, stairs, canopy,
    addBlaster, addFireBar, addPodoboo, addCastleEnd, addUnderwaterExit, wrap,
  };
}

export function getCheckpointSurfaceY(lvl) {
  if (!lvl || lvl.checkpointCol <= 0) return 12 * TILE;
  const cc = Math.max(0, Math.min(lvl.width - 1, lvl.checkpointCol));
  const hasHeadroom = (r) => r >= 2 && !isSolidTile(lvl.grid[r - 1][cc]) && !isSolidTile(lvl.grid[r - 2][cc]);
  // Prefer one-way canopy/treetop platforms ('=') with clear headroom so Mario never spawns beneath a platform
  for (let r = 3; r < lvl.height; r++) {
    if (lvl.grid[r][cc] === '=' && hasHeadroom(r)) return r * TILE;
  }
  // Otherwise pick the lowest solid floor tile with clear headroom (avoids underground/castle ceilings & floating bricks)
  for (let r = lvl.height - 1; r >= 3; r--) {
    const ch = lvl.grid[r][cc];
    if ((isSolidTile(ch) || ch === '=') && hasHeadroom(r)) return r * TILE;
  }
  return (lvl.theme === 'sky' || lvl.theme === 'mushroom') ? 9 * TILE : 12 * TILE;
}

export function buildBonusRoom(exitCol, exitRow, returnTheme, opts = {}) {
  const H = 14;
  const makeGrid = (W) => Array.from({ length: H }, () => Array(W).fill('.'));
  const rect = (g, c0, r0, w, h, ch) => {
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) {
      if (r >= 0 && r < H && c >= 0 && c < g[0].length) g[r][c] = ch;
    }
  };

  if (opts.kind === 'water_castle') {
    // Authentic 1985 NES World 8-4 Underwater Castle Sub-Section (Bloopers, Cheep-Cheeps & Spinning Underwater Fire Bars!)
    const W = 66, g = makeGrid(W);
    rect(g, 0, 12, W, 2, 'X');
    rect(g, 0, 0, W, 1, 'X');
    rect(g, 0, 0, 1, 12, 'X');
    // Stone castle pillars & submerged fire bar pedestals
    rect(g, 13, 8, 2, 4, 'X');
    rect(g, 22, 1, 2, 4, 'X');
    rect(g, 28, 7, 1, 1, 'U');
    rect(g, 36, 9, 2, 3, 'X');
    rect(g, 44, 6, 1, 1, 'U');
    rect(g, 51, 1, 2, 4, 'X');
    for (let c = 7; c <= 11; c++) g[6][c] = 'o';
    for (let c = 17; c <= 21; c++) g[9][c] = 'o';
    for (let c = 31; c <= 35; c++) g[5][c] = 'o';
    for (let c = 47; c <= 50; c++) g[9][c] = 'o';
    // Horizontal L-shaped Underwater Exit Pipe leading straight to Bowser's bridge!
    for (let r = 1; r < 12; r++) { g[r][59] = '{'; g[r][60] = '}'; }
    rect(g, 61, 0, W - 61, 12, 'X');
    g[10][57] = 'E'; g[10][58] = 'E'; g[11][57] = 'E'; g[11][58] = 'E';
    return {
      theme: 'underwater', isWaterCastle: true, width: W, height: H, grid: g,
      spawn: { x: 3 * 16, y: 6 * 16 },
      exitPipe: null,
      exitGoalPipe: { col: 57, topRow: 10, destCol: exitCol, destRow: exitRow, returnTheme },
      fireBars: [
        { x: 28 * 16 + 8, y: 7 * 16 + 8, angle: 0, speed: 1.75, count: 5, doubleArm: false },
        { x: 44 * 16 + 8, y: 6 * 16 + 8, angle: Math.PI, speed: -1.85, count: 5, doubleArm: false },
      ],
      enemies: [
        { type: 'blooper', x: 18 * 16, y: 5 * 16, w: 14, h: 16, vx: 0, vy: 18, state: 'drift', timer: 0.7, dead: false, flipped: false, active: true },
        { type: 'cheep', color: 'red', mode: 'swim', x: 33 * 16, y: 8 * 16, baseY: 8 * 16, phase: 0.5, w: 14, h: 12, vx: -30, vy: 0, dead: false, flipped: false, active: true },
        { type: 'blooper', x: 41 * 16, y: 5 * 16, w: 14, h: 16, vx: 0, vy: 18, state: 'drift', timer: 0.9, dead: false, flipped: false, active: true },
        { type: 'cheep', color: 'red', mode: 'swim', x: 52 * 16, y: 7 * 16, baseY: 7 * 16, phase: 1.8, w: 14, h: 12, vx: -32, vy: 0, dead: false, flipped: false, active: true },
      ],
    };
  }

  if (opts.kind === 'water') {
    // Classic NES 5-2 / 6-2 Secret Underwater Coin Sub-Room!
    const W = 40, g = makeGrid(W);
    rect(g, 0, 12, W, 2, 'G');
    rect(g, 0, 0, 1, 12, 'X');
    rect(g, 11, 9, 3, 3, 'X');
    rect(g, 21, 8, 3, 4, 'X');
    for (let c = 5; c <= 10; c++) g[6][c] = 'o';
    for (let c = 12; c <= 19; c++) g[5][c] = 'o';
    for (let c = 15; c <= 20; c++) g[9][c] = 'o';
    for (let c = 25; c <= 30; c++) g[6][c] = 'o';
    for (let r = 0; r < 12; r++) { g[r][34] = '{'; g[r][35] = '}'; }
    rect(g, 36, 0, W - 36, 12, 'X');
    g[10][32] = 'E'; g[10][33] = 'E'; g[11][32] = 'E'; g[11][33] = 'E';
    return {
      theme: 'underwater', width: W, height: H, grid: g,
      spawn: { x: 3 * 16, y: 5 * 16 },
      exitPipe: null,
      exitGoalPipe: { col: 32, topRow: 10, destCol: exitCol, destRow: exitRow, returnTheme },
      fireBars: [],
      enemies: [
        { type: 'cheep', color: 'gray', mode: 'swim', x: 18 * 16, y: 7 * 16, baseY: 7 * 16, phase: 0.4, w: 14, h: 12, vx: -22, vy: 0, dead: false, flipped: false, active: true },
        { type: 'cheep', color: 'gray', mode: 'swim', x: 28 * 16, y: 4 * 16, baseY: 4 * 16, phase: 2.1, w: 14, h: 12, vx: -22, vy: 0, dead: false, flipped: false, active: true },
      ],
    };
  }

  // Underground Coin Rooms (3 varied classic NES layouts: 'classic', 'stepped', 'vault')
  const W = 24, g = makeGrid(W);
  rect(g, 0, 12, W, 2, 'G');
  rect(g, 0, 0, 1, 12, 'B');
  rect(g, 5, 0, 11, 1, 'B');
  if (opts.variant === 'stepped') {
    rect(g, 5, 10, 10, 2, 'B');
    rect(g, 7, 8, 6, 2, 'B');
    for (let c = 5; c <= 14; c++) g[6][c] = 'o';
    for (let c = 7; c <= 12; c++) g[4][c] = 'o';
    g[9][6] = 'o'; g[9][13] = 'o';
  } else if (opts.variant === 'vault') {
    rect(g, 4, 8, 12, 1, 'B');
    for (let c = 5; c <= 14; c++) g[10][c] = 'o';
    for (let c = 5; c <= 14; c++) g[6][c] = 'o';
    for (let c = 7; c <= 12; c++) g[4][c] = 'o';
  } else {
    rect(g, 5, 9, 10, 3, 'B');
    for (let c = 6; c <= 13; c++) g[8][c] = 'o';
    for (let c = 6; c <= 13; c++) g[6][c] = 'o';
    for (let c = 7; c <= 12; c++) g[4][c] = 'o';
  }
  rect(g, 18, 10, 1, 2, '{'); rect(g, 19, 10, 1, 2, '}');
  g[9][18] = '['; g[9][19] = ']';
  rect(g, 21, 0, 3, 12, 'B');
  return {
    theme: 'underground', width: W, height: H, grid: g,
    spawn: { x: 2 * 16 + 4, y: 2 * 16 },
    exitPipe: { col: 18, topRow: 9, destCol: exitCol, destRow: exitRow, returnTheme },
  };
}

export function buildCloudHeaven(returnCol, returnTheme) {
  // Classic 1985 NES Cloud Heaven: entry cloud pad + trigger-on-step Riding Cloud Lift + 3 golden coin arcs!
  const W = 56, H = 14;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  for (let c = 2; c <= 10; c++) g[11][c] = 'Q';
  for (let c = 44; c <= 49; c++) g[11][c] = 'Q';
  // Three classic coin arcs hovering along the riding cloud's sky path
  for (let c = 13; c <= 20; c++) g[8][c] = 'o';
  for (let c = 15; c <= 18; c++) g[6][c] = 'o';
  for (let c = 24; c <= 31; c++) g[7][c] = 'o';
  for (let c = 26; c <= 29; c++) g[5][c] = 'o';
  for (let c = 35; c <= 42; c++) g[8][c] = 'o';
  for (let c = 37; c <= 40; c++) g[6][c] = 'o';
  g[7][45] = 'o'; g[8][46] = 'o'; g[9][47] = 'o';
  return {
    theme: 'cloud', isCloudHeaven: true, width: W, height: H, grid: g,
    spawn: { x: 4 * 16, y: 10 * 16 - 24 },
    returnCol, returnTheme,
    exitPipe: null,
    entryVine: { col: 3, topRow: 6, bottomRow: 14 },
    platforms: [
      {
        kind: 'cloud_ride',
        x: 11.2 * 16, y: 11 * 16, prevX: 11.2 * 16, prevY: 11 * 16,
        w: 48, h: 12, axis: 'x',
        min: 11.2 * 16, max: 40.8 * 16, speed: 56, dir: 1, triggered: false,
      }
    ],
  };
}

export function buildCloudWarpZone(cfg, returnCol, returnTheme) {
  // Classic NES 4-2 Sky Warp Zone (reached via hidden Beanstalk Vine -> Worlds 6, 7, 8!)
  const W = 48, H = 14;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  for (let c = 2; c <= 41; c++) g[11][c] = 'Q';
  const setP = (c) => {
    g[8][c] = '['; g[8][c + 1] = ']';
    for (let r = 9; r <= 10; r++) { g[r][c] = '{'; g[r][c + 1] = '}'; }
  };
  const pipes = (cfg && cfg.pipes) || [
    { col: 14, topRow: 8, destWorldIdx: 20, label: '6-1' },
    { col: 22, topRow: 8, destWorldIdx: 24, label: '7-1' },
    { col: 30, topRow: 8, destWorldIdx: 28, label: '8-1' },
  ];
  for (const p of pipes) setP(p.col);
  return {
    theme: 'cloud', isCloudHeaven: true, width: W, height: H, grid: g,
    spawn: { x: 4 * 16, y: 10 * 16 - 24 },
    returnCol, returnTheme,
    exitPipe: null,
    entryVine: { col: 3, topRow: 6, bottomRow: 14 },
    warpZoneBanner: { col: 23, row: 3.5 },
    warpZonePipes: pipes,
  };
}

export function buildOutdoorFlagYard(yardTheme, meta) {
  // Authentic 1985 NES Outdoor Flagpole Exit Yard after Underground (1-2, 4-2) & Underwater (2-2, 7-2) exit pipes!
  const W = 46, H = 14;
  const g = Array.from({ length: H }, () => Array(W).fill('.'));
  for (let r = 12; r < 14; r++) for (let c = 0; c < W; c++) g[r][c] = 'G';
  // Emergence pipe at col 5 (topRow 10)
  g[10][5] = '['; g[10][6] = ']'; g[11][5] = '{'; g[11][6] = '}';
  // Classic 8-step stone stair pyramid leading to flagpole
  for (let i = 0; i < 8; i++) {
    for (let r = 11 - i; r < 12; r++) g[r][13 + i] = 'X';
  }
  for (let r = 4; r < 12; r++) g[r][21] = 'X';
  // Flagpole pedestal at col 29, castle right behind it!
  g[11][29] = 'X';
  return {
    id: meta ? meta.id : 2,
    code: meta ? meta.code : '1-2',
    name: meta ? meta.name : 'Exit Yard',
    theme: yardTheme || 'overworld',
    isExitYard: true,
    timeLimit: meta ? meta.timeLimit : 400,
    width: W, height: H, grid: g,
    spawn: { x: 5 * 16 + 10, y: 10 * 16 - 14 },
    emergePipe: { col: 5, topRow: 10 },
    flagCol: 29,
    checkpointCol: 0,
    axePos: null,
    exitGoalPipe: null,
    rescueNpc: null,
    cheepSpawner: false,
    bulletStorm: false,
    bowserFireApproach: false,
    vineReturnCol: 0,
    cloudWarpConfig: null,
    enemies: [], plants: [], platforms: [], pulleys: [],
    fireBars: [], podoboos: [], blasters: [], springs: [],
    warpPipes: [], warpZonePipes: [], warpZoneBanner: null,
    mazeSections: [], whirlpools: [],
  };
}
