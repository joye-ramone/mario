/**
 * Fixed-timestep gameplay simulation: player physics, enemy AI, items, projectiles,
 * hazards, pipe/flag/axe sequences, and universal anti-stuck restore rescue.
 * Zero DOM dependencies — runs identically in browser and Node.js test harness.
 */
import {
  TILE, VIEW_H, SPAWN_IMMORTAL_SEC, WORLD_META, DEBUG_BIOMES, isSolidTile, isHiddenBlock,
} from './config.js';
import {
  game, save, viewport, selection, uiHooks,
  createPlayer, activeArea, activeTheme, isPermStarActive, isExtraPowerupsEnabled, desiredTrack, getDifficultyConfig,
  getActiveMetaList, setCampaignUnlocked, getCampaignStarsMap, getCampaignBestMap, getCampaignStarCoinsMap, getCampaignSecretExitsMap,
  flushSave, getTile, setTile, aabb, aabbRect, markDirty,
} from './state.js';
import { AudioSys } from './audio.js';
import { keys, inputTimers, clearAllInputs } from './input.js';
import {
  getCheckpointSurfaceY, buildBonusRoom, buildCloudHeaven, buildCloudWarpZone, buildOutdoorFlagYard,
} from './levels/builder.js';
import { buildActiveLevelForStart } from './levels/remix.js';

export function addScore(pts, x, y, label = null) {
  game.score += pts;
  if (game.score > save.bestScore) save.bestScore = game.score;
  if (x !== undefined && y !== undefined) game.popups.push({ x, y, text: label || String(pts), timer: 0.85, vy: -28 });
  uiHooks.updateHud();
}

export function addCoin(x, y) {
  game.coins++; game.levelCoins++; save.totalCoins++;
  AudioSys.sfx.coin(); addScore(200, x, y, '+200');
  if (game.coins >= 100) {
    game.coins -= 100; game.lives++; AudioSys.sfx.oneUp();
    game.popups.push({ x, y: y - 10, text: '1-UP!', timer: 1.1, vy: -24, color: '#69F0AE' });
  }
  uiHooks.updateHud();
}

export function spawnParticles(x, y, color, count = 6, speed = 75) {
  const MAX_PARTICLES = 120;
  if (game.particles.length >= MAX_PARTICLES) game.particles.splice(0, Math.min(count, game.particles.length));
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5, spd = speed * (0.5 + Math.random() * 0.7);
    game.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 45, size: 3 + Math.random() * 2, color, life: 0.45 + Math.random() * 0.25, grav: 380 });
  }
}

export function spawnBrickDebris(c, r) {
  const bx = c * TILE + 8, by = r * TILE + 8;
  const th = activeTheme();
  const col = th === 'underground' ? '#5B8FB9' : (th === 'castle' ? '#90A4AE' : (th === 'underwater' ? '#D87830' : (th === 'snow' ? '#7898B8' : '#C84C0C')));
  [[-65, -210], [65, -210], [-45, -145], [45, -145]].forEach(([vx, vy]) => game.particles.push({ x: bx, y: by, vx, vy, size: 5, color: col, life: 0.85, grav: 650 }));
}

export function ensurePlayerNotStuck(p, area) {
  if (!p || !area || !area.grid) return false;
  p.w = p.w || 12;
  p.h = (p.power > 0 && !p.ducking) ? 24 : 14;
  const origX = Number.isFinite(p.x) ? p.x : (area.spawn ? area.spawn.x : 40);
  const origY = Number.isFinite(p.y) ? p.y : (area.spawn ? area.spawn.y : 120);
  const maxX = Math.max(4, area.width * TILE - p.w - 4);
  const minY = (area.theme === 'underground' && origY >= 3 * TILE) ? 3 * TILE : 2;
  const maxFootY = 13 * TILE + 2; // deeper than row 13 means inside a pit or lava
  p.x = Math.max(4, Math.min(maxX, origX));
  p.y = Math.max(minY, origY);

  const tileAt = (c, r) => (r >= 0 && r < area.height && c >= 0 && c < area.width) ? area.grid[r][c] : '.';
  const isClear = (x, y) => {
    if (x < 2 || x + p.w > area.width * TILE - 2 || y < minY || y + p.h > maxFootY) return false;
    const c0 = Math.floor(x / TILE), c1 = Math.floor((x + p.w - 0.01) / TILE);
    const r0 = Math.floor(y / TILE), r1 = Math.floor((y + p.h - 0.01) / TILE);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const ch = tileAt(c, r);
        if (isSolidTile(ch) || ch === 'L' || ch === 'q') return false;
      }
    }
    // Also reject hovering right at the lava surface (row 13) with no solid floor beneath
    if (y + p.h >= 12 * TILE + 10) {
      for (let c = c0; c <= c1; c++) {
        if (tileAt(c, 13) === 'L') return false;
      }
    }
    return true;
  };

  // 1. Gentle top-edge platform snap (one-way canopies '=', moving lifts, pulleys)
  if (!p.climbingVine) {
    const footR = Math.floor((p.y + p.h - 0.01) / TILE);
    const leftC = Math.floor((p.x + 1) / TILE), rightC = Math.floor((p.x + p.w - 1.01) / TILE);
    if (p.vy >= -10) {
      for (let c = leftC; c <= rightC; c++) {
        if (tileAt(c, footR) === '=' && p.y + p.h - footR * TILE <= 14) {
          const ny = footR * TILE - p.h;
          if (isClear(p.x, ny)) { p.y = ny; p.vy = Math.min(0, p.vy); p.onGround = true; break; }
        }
      }
    }
    if (area.platforms) {
      for (const pl of area.platforms) {
        if (p.x + p.w > pl.x + 1 && p.x < pl.x + pl.w - 1 && p.y + p.h >= pl.y - 1 && p.y + p.h <= pl.y + 10) {
          const ny = pl.y - p.h;
          if (isClear(p.x, ny)) { p.y = ny; p.vy = Math.min(0, p.vy); p.onGround = true; break; }
        }
      }
    }
    if (area === game.level && area.pulleys) {
      for (const pu of area.pulleys) {
        for (const s of [{ x: pu.xA, y: pu.yA }, { x: pu.xB, y: pu.yB }]) {
          if (p.x + p.w > s.x + 1 && p.x < s.x + pu.w - 1 && p.y + p.h >= s.y - 1 && p.y + p.h <= s.y + 10) {
            const ny = s.y - p.h;
            if (isClear(p.x, ny)) { p.y = ny; p.vy = Math.min(0, p.vy); p.onGround = true; break; }
          }
        }
      }
    }
  }

  if (isClear(p.x, p.y)) return (Math.abs(p.x - origX) > 0.5 || Math.abs(p.y - origY) > 0.5);

  const hasFloorBelow = (x, y) => {
    if (area.theme === 'underwater' || area.theme === 'shipwreck') return true;
    const c0 = Math.floor((x + 1) / TILE), c1 = Math.floor((x + p.w - 1.01) / TILE);
    const startR = Math.max(0, Math.floor((y + p.h - 0.01) / TILE));
    for (let c = c0; c <= c1; c++) {
      for (let r = startR; r < area.height; r++) {
        const ch = tileAt(c, r);
        if (ch === 'L') break;
        if (isSolidTile(ch) || ch === '=') return true;
      }
    }
    if (area.platforms) {
      for (const pl of area.platforms) {
        if (x + p.w > pl.x + 1 && x < pl.x + pl.w - 1 && pl.y >= y + p.h - 2) return true;
      }
    }
    if (area === game.level && area.pulleys) {
      for (const pu of area.pulleys) {
        for (const s of [{ x: pu.xA, y: pu.yA }, { x: pu.xB, y: pu.yB }]) {
          if (x + p.w > s.x + 1 && x < s.x + pu.w - 1 && s.y >= y + p.h - 2) return true;
        }
      }
    }
    return false;
  };

  // 2. Micro-nudge out of minor tile/pipe/brick overlap (upward first, then slight horizontal; must have safe floor below!)
  for (let dy = -2; dy >= -32; dy -= 2) {
    if (isClear(p.x, p.y + dy) && hasFloorBelow(p.x, p.y + dy)) { p.y += dy; p.vy = Math.min(0, p.vy); return true; }
  }
  for (const dx of [-4, 4, -8, 8, -14, 14, -20, 20]) {
    for (const dy of [0, -4, -8, -14, -20, -28]) {
      if (isClear(p.x + dx, p.y + dy) && hasFloorBelow(p.x + dx, p.y + dy)) { p.x += dx; p.y += dy; p.vx = 0; p.vy = 0; return true; }
    }
  }

  // 3. Spiral outward to the nearest safe standable surface (solid/canopy, never lava or above underground ceiling!)
  const c0 = Math.max(0, Math.min(area.width - 1, Math.floor((p.x + p.w / 2) / TILE)));
  const minStandRow = (area.theme === 'underground' && origY >= 3 * TILE) ? 4 : 3;
  let best = null, bestDist = Infinity;
  const isStandable = (ch) => isSolidTile(ch) || ch === '=';
  for (let rad = 0; rad <= 36; rad++) {
    const cols = rad === 0 ? [c0] : [c0 - rad, c0 + rad];
    for (const c of cols) {
      if (c < 1 || c >= area.width - 1) continue;
      const cx = c * TILE + 2;
      for (let r = minStandRow; r < area.height; r++) {
        const ch = tileAt(c, r);
        if (!isStandable(ch)) continue;
        const cy = r * TILE - p.h;
        if (!isClear(cx, cy)) continue;
        // Slight penalty if tightly walled on both sides so we prefer open ledges
        const walledBoth = isSolidTile(tileAt(c - 1, r - 1)) && isSolidTile(tileAt(c + 1, r - 1));
        const d = Math.hypot(cx - origX, cy - origY) + (walledBoth ? 28 : 0);
        if (d < bestDist) { bestDist = d; best = { x: cx, y: cy, grounded: area.theme !== 'underwater' && area.theme !== 'shipwreck' }; }
      }
      // In underwater stages, open water above a trench is also safe
      if (area.theme === 'underwater' || area.theme === 'shipwreck') {
        for (let r = 3; r <= 9; r++) {
          const cy = r * TILE;
          if (!isClear(cx, cy)) continue;
          const d = Math.hypot(cx - origX, cy - origY) + 12;
          if (d < bestDist) { bestDist = d; best = { x: cx, y: cy, grounded: false }; }
        }
      }
    }
    if (best && rad >= 4) break;
  }

  if (best) {
    p.x = best.x; p.y = best.y; p.vx = 0; p.vy = 0; p.onGround = best.grounded; p.climbingVine = null;
    return true;
  }
  // 4. Ultimate fallback: area.spawn
  if (area.spawn) {
    p.x = area.spawn.x; p.y = area.spawn.y; p.vx = 0; p.vy = 0; p.climbingVine = null;
  }
  return true;
}

const POWER_RANK = { mushroom: 1, flower: 2, leaf: 3, ice: 3, frog_suit: 3, hammer_suit: 4, tanooki_suit: 4 };
const powerToReserveKey = (pow) => (pow === 1 ? 'mushroom' : pow === 2 ? 'flower' : pow === 3 ? 'leaf' : pow === 4 ? 'ice' : pow === 5 ? 'hammer_suit' : pow === 6 ? 'frog_suit' : pow === 7 ? 'tanooki_suit' : null);

export function storeReserveItem(itemKey) {
  if (!isExtraPowerupsEnabled() || !itemKey) return;
  if (!game.reserveItem || (POWER_RANK[itemKey] || 0) >= (POWER_RANK[game.reserveItem] || 0)) {
    game.reserveItem = itemKey;
    uiHooks.updateHud();
  }
}

export function dropReserveItem() {
  if (!isExtraPowerupsEnabled() || !game.reserveItem || !game.player || game.mode !== 'playing') return false;
  const area = activeArea();
  if (!area) return false;
  const kind = game.reserveItem;
  game.reserveItem = null;
  const dropX = Math.max(12, Math.min(area.width * TILE - 28, game.camX + viewport.w / 2 - 7));
  game.items.push({
    type: kind, x: dropX, y: 12, w: 14, h: 14, vx: 0, vy: 36,
    emerging: false, fromReserve: true, inBonus: !!game.inBonusRoom, leafAge: 0,
  });
  AudioSys.sfx.reserveDrop();
  game.popups.push({ x: dropX + 7, y: 26, text: 'RESERVE!', timer: 0.9, vy: -14, color: '#FFD54F' });
  uiHooks.updateHud();
  return true;
}

export function restorePSwitch() {
  if (!game.pSwitchSwapped || game.pSwitchSwapped.length === 0) {
    game.pSwitchTimer = 0;
    return;
  }
  const p = game.player;
  for (const entry of game.pSwitchSwapped) {
    const area = entry.inBonus ? game.bonusRoom : game.level;
    if (!area || !area.grid || entry.r < 0 || entry.r >= area.height || entry.c < 0 || entry.c >= area.width) continue;
    if (area.grid[entry.r][entry.c] !== entry.to) continue;
    // Safety guard: never turn a coin back into a solid brick on top of Mario!
    if (entry.from === 'B' && p && (!!entry.inBonus === !!game.inBonusRoom) && aabbRect(p, entry.c * TILE, entry.r * TILE, TILE, TILE)) {
      continue;
    }
    area.grid[entry.r][entry.c] = entry.from;
  }
  game.pSwitchSwapped = [];
  game.pSwitchTimer = 0;
  game.pSwitchTickAccum = 0;
}

export function triggerPSwitch(sw) {
  if (sw) {
    sw.pressed = true;
    sw.removeTimer = 0.75;
  }
  game.shakeTimer = 0.14;
  AudioSys.sfx.pSwitch();
  const area = activeArea();
  if (!area || !area.grid) return;
  if (game.pSwitchTimer > 0) {
    game.pSwitchTimer = 8.5;
    game.popups.push({ x: (sw ? sw.x + 7 : game.player.x + 6), y: (sw ? sw.y - 6 : game.player.y - 10), text: 'P-SWITCH +8s!', timer: 1.0, vy: -20, color: '#38BDF8' });
    return;
  }
  game.pSwitchTimer = 8.5;
  game.pSwitchTickAccum = 0;
  game.pSwitchSwapped = [];
  const inBonus = !!game.inBonusRoom;
  for (let r = 0; r < area.height; r++) {
    for (let c = 0; c < area.width; c++) {
      const ch = area.grid[r][c];
      if (ch === 'B') {
        area.grid[r][c] = 'o';
        game.pSwitchSwapped.push({ c, r, from: 'B', to: 'o', inBonus });
      } else if (ch === 'o') {
        area.grid[r][c] = 'B';
        game.pSwitchSwapped.push({ c, r, from: 'o', to: 'B', inBonus });
      }
    }
  }
  game.popups.push({
    x: (sw ? sw.x + 7 : game.player.x + 6),
    y: (sw ? sw.y - 8 : game.player.y - 12),
    text: 'P-SWITCH!',
    timer: 1.15, vy: -22, color: '#38BDF8',
  });
}

function spawnLevelBonusExtras(lvl) {
  if (!lvl || lvl.isExitYard || !lvl.grid) return;
  const H = lvl.height, W = lvl.width;

  // 1. Place 3 oversized Golden Star Coins across every level (~24%, ~54%, ~80% width)!
  const prevMask = (!game.debugLevel && getCampaignStarCoinsMap()[lvl.id]) || 0;
  const anchors = [0.24, 0.54, 0.80];
  anchors.forEach((frac, idx) => {
    const baseC = Math.max(12, Math.min(W - 22, Math.floor(W * frac)));
    let placed = false;
    for (let dc = 0; dc <= 18 && !placed; dc++) {
      const cols = dc === 0 ? [baseC] : [baseC + dc, baseC - dc];
      for (const c of cols) {
        if (c < 10 || c >= W - 18) continue;
        // Find a clear reachable air pocket 2-4 tiles above a standable surface (or open water in underwater stages)
        for (let r = 11; r >= 4; r--) {
          const below = lvl.grid[r] ? lvl.grid[r][c] : '.';
          const standable = isSolidTile(below) || below === '=' || below === 'T' || (lvl.theme === 'underwater' && r === 8);
          if (!standable) continue;
          const targetR = Math.max(3, r - 3);
          if (lvl.grid[targetR][c] === '.' && lvl.grid[targetR - 1][c] === '.') {
            game.starCoins.push({
              idx, x: c * TILE + 1, y: targetR * TILE + 1, w: 14, h: 14,
              collected: false, previouslyCollected: !!(prevMask & (1 << idx)),
            });
            placed = true;
            break;
          }
        }
        if (placed) break;
      }
    }
  });

  // 2. True SMW Secret Exit (2-Step Key + Locked Keyhole) on Worlds X-1 & 9-2!
  const hasSecretExit = !game.debugLevel && !lvl.axePos && (lvl.code.endsWith('-1') || lvl.code === '9-2');
  if (hasSecretExit) {
    // 2a. Place the Locked Red Flag / Keyhole Exit on an elevated perch (~68-78% into stage)
    const secBase = Math.max(38, Math.min(W - 34, Math.floor(W * 0.70)));
    for (let dc = 0; dc <= 20; dc++) {
      const c = secBase + dc;
      if (c >= W - 26) break;
      if (lvl.grid[5][c] === '.' && lvl.grid[4][c] === '.' && lvl.grid[3][c] === '.') {
        game.secretGoal = {
          x: c * TILE, y: 3 * TILE, w: 16, h: 32,
          triggered: false, hintCooldown: 0,
        };
        break;
      }
    }

    // 2b. Hide the Golden Key earlier (~28-54%) high above an elevated brick/platform/pipe so it's never bumped accidentally!
    if (game.secretGoal) {
      const keyMinC = Math.max(16, Math.floor(W * 0.28));
      const keyMaxC = Math.min(Math.floor(game.secretGoal.x / TILE) - 16, Math.floor(W * 0.54));
      let keyPlaced = false;
      // Pass 1: Prefer a high secret spot 3 tiles above an upper block/ledge/pipe (rows 2..4)
      for (let c = keyMinC; c <= keyMaxC && !keyPlaced; c++) {
        for (let r = 5; r <= 8; r++) {
          const ch = lvl.grid[r] ? lvl.grid[r][c] : '.';
          if (isSolidTile(ch) || ch === '=') {
            const kr = Math.max(2, Math.min(4, r - 3));
            if (lvl.grid[kr][c] === '.' && lvl.grid[kr - 1][c] === '.') {
              game.secretKey = {
                x: c * TILE + 2, y: kr * TILE + 2, w: 12, h: 12,
                collected: false,
              };
              keyPlaced = true;
              break;
            }
          }
        }
      }
      // Pass 2 fallback: High aerial sky spot (row 3) reachable via blocks, Raccoon/Tanooki flight, Yoshi, or Wall-Jump
      for (let c = keyMinC; c <= keyMaxC && !keyPlaced; c++) {
        if (lvl.grid[3][c] === '.' && lvl.grid[2][c] === '.') {
          game.secretKey = {
            x: c * TILE + 2, y: 3 * TILE + 2, w: 12, h: 12,
            collected: false,
          };
          keyPlaced = true;
        }
      }
    }
  }

  if (!isExtraPowerupsEnabled()) return;
  const tryPlacePSwitch = (cStart, cEnd) => {
    for (let c = Math.max(12, cStart); c < Math.min(W - 22, cEnd); c++) {
      // Prefer columns near brick clusters or coin rows so stomping P-Switch feels immediately rewarding!
      let nearbyRich = false;
      for (let dc = -6; dc <= 6 && !nearbyRich; dc++) {
        const cc = c + dc;
        if (cc < 2 || cc >= W - 2) continue;
        for (let r = 3; r <= 11; r++) {
          if (lvl.grid[r][cc] === 'B' || lvl.grid[r][cc] === 'o') { nearbyRich = true; break; }
        }
      }
      if (!nearbyRich) continue;
      for (let r = 11; r >= 5; r--) {
        const below = lvl.grid[r + 1] ? lvl.grid[r + 1][c] : '.';
        if ((below === 'G' || below === 'X' || below === 'B' || below === 'U' || below === '=') &&
            lvl.grid[r][c] === '.' && lvl.grid[r - 1][c] === '.') {
          game.items.push({
            type: 'pswitch', x: c * TILE + 1, y: r * TILE + 2, w: 14, h: 14,
            vx: 0, vy: 0, emerging: false, pressed: false, removeTimer: 0, inBonus: false,
          });
          return c;
        }
      }
    }
    return -1;
  };
  const c1 = tryPlacePSwitch(18, Math.min(62, W - 28));
  if (W > 95) tryPlacePSwitch(Math.max(c1 + 32, Math.floor(W * 0.52)), W - 24);

  // Classic SMW Yoshi Companion: place a friendly waiting Green Yoshi near the start of outdoor/desert/sky/snow stages!
  const yoshiOkTheme = !['underwater', 'castle', 'volcano', 'ghost'].includes(lvl.theme);
  if (yoshiOkTheme && !(game.player && game.player.ridingYoshi)) {
    for (let c = 11; c <= Math.min(28, W - 20); c++) {
      const below = lvl.grid[12] ? lvl.grid[12][c] : '.';
      const below2 = lvl.grid[10] ? lvl.grid[10][c] : '.';
      if ((below === 'G' || below === 'X' || below === '=') && lvl.grid[11][c] === '.' && lvl.grid[10][c] === '.') {
        game.yoshis.push({
          x: c * TILE, y: 12 * TILE - 18, w: 18, h: 18,
          vx: 0, vy: 0, facing: 1, state: 'idle', hatchTimer: 0, onGround: true,
        });
        break;
      } else if (lvl.theme === 'airship' && below2 === 'G' && lvl.grid[9][c] === '.' && lvl.grid[8][c] === '.') {
        game.yoshis.push({
          x: c * TILE, y: 10 * TILE - 18, w: 18, h: 18,
          vx: 0, vy: 0, facing: 1, state: 'idle', hatchTimer: 0, onGround: true,
        });
        break;
      }
    }
  }
}

export function startNewRun(worldIdx) {
  game.debugLevel = null;
  game.permStar = false;
  game.reserveItem = isExtraPowerupsEnabled() ? (game.toadHouseGift || null) : null;
  game.toadHouseGift = null;
  selection.worldIdx = worldIdx;
  const diff = getDifficultyConfig();
  game.score = 0; game.coins = 0; game.lives = diff.startLives; game.loopCount = 0; game.continuesUsed = 0; game.checkpointReached = false;
  startLevel(worldIdx, false, 0);
}

export function startDebugLevel(biomeKey, forcePermStar = true) {
  const cfg = DEBUG_BIOMES[biomeKey] || DEBUG_BIOMES.overworld;
  const seed = (Math.floor(Math.random() * 9000) + 1000) | 0;
  save.debugBiome = biomeKey in DEBUG_BIOMES ? biomeKey : 'overworld';
  flushSave();
  game.debugLevel = { biomeKey: save.debugBiome, label: cfg.label, templateIdx: cfg.templateIdx, seed };
  game.permStar = !!forcePermStar;
  game.reserveItem = isExtraPowerupsEnabled() ? 'leaf' : null;
  game.score = 0; game.coins = 0; game.lives = 9; game.loopCount = 0; game.continuesUsed = 0; game.checkpointReached = false;
  startLevel(cfg.templateIdx, false, 1);
  uiHooks.showActionToast(`🧪 Debug: ${cfg.label} #${seed}${isPermStarActive() ? ' (★ Star)' : ''}`);
}

export function continueRun() {
  game.lives = getDifficultyConfig().startLives;
  game.continuesUsed = (game.continuesUsed || 0) + 1;
  startLevel(game.worldIdx, game.checkpointReached, 0);
  uiHooks.showActionToast(`▶ Continued World ${game.level.code} (∞)`);
}

function shrinkOrDefeatPokey(e) {
  if ((e.segments || 1) > 1) {
    e.segments--;
    e.y += 11;
    e.h = e.segments * 11;
    AudioSys.sfx.kick();
    addScore(100, e.x + 7, e.y);
    spawnParticles(e.x + 7, e.y, '#FACC15', 7, 75);
  } else {
    flipEnemy(e, 400);
  }
}

export function startLevel(worldIdx, fromCheckpoint = false, keepPower = null) {
  const carryYoshi = !!(keepPower !== null && game.player && game.player.ridingYoshi);
  const diff = getDifficultyConfig();
  game.pSwitchTimer = 0;
  game.pSwitchTickAccum = 0;
  game.pSwitchSwapped = [];
  game.iceBlocks = [];
  game.yoshis = [];
  game.starCoins = [];
  game.secretKey = null;
  game.secretGoal = null;
  const lvl = buildActiveLevelForStart(worldIdx);
  game.worldIdx = worldIdx;
  game.level = lvl;
  game.mainLevel = lvl;
  game.inBonusRoom = false;
  game.bonusRoom = null;
  game.mode = 'intro';
  game.introTimer = 0.95;
  game.hurryTriggered = false;
  game.cheepSpawnTimer = 1.4 * diff.dangerInterval;
  game.bulletStormTimer = 2.0 * diff.dangerInterval;
  game.bowserApproachTimer = 4.2 * diff.dangerInterval;
  game.timeTallyTimer = 0;
  game.timeTallyTotal = 0;
  game.lakituRespawnTimer = 0;
  game.rescueShown = false;
  AudioSys.setHurry(false);
  AudioSys.stopMusic();
  game.timeLeft = Math.max(200, lvl.timeLimit + (diff.timeBonus || 0) - game.loopCount * 40);
  if (!fromCheckpoint) {
    game.levelCoins = 0; game.levelStartScore = game.score;
    game.checkpointReached = false; game.lostLifeInLevel = false; game.topFlagHit = false;
  }

  const prevPower = keepPower !== null ? keepPower : (game.player ? game.player.power : 0);
  const isCpSpawn = fromCheckpoint && lvl.checkpointCol > 0;
  const startX = isCpSpawn ? lvl.checkpointCol * TILE : lvl.spawn.x;
  const pH = prevPower > 0 ? 24 : 14;
  const isWaterStage = lvl.theme === 'underwater' || lvl.theme === 'shipwreck';
  const startY = isCpSpawn
    ? (isWaterStage
      ? Math.min(7 * TILE, getCheckpointSurfaceY(lvl) - pH - 8)
      : getCheckpointSurfaceY(lvl) - pH)
    : lvl.spawn.y;
  game.player = createPlayer(startX, startY, prevPower);
  if (isCpSpawn && !isWaterStage) {
    game.player.onGround = true;
  } else if (!isCpSpawn && prevPower > 0) {
    game.player.y -= 10;
  }
  ensurePlayerNotStuck(game.player, lvl);
  if (isCpSpawn) {
    game.player.invulnTimer = SPAWN_IMMORTAL_SEC;
  }
  if (isPermStarActive()) {
    game.player.starTimer = 99;
  }
  if (carryYoshi && isExtraPowerupsEnabled() && !['underwater', 'shipwreck', 'castle', 'volcano', 'ghost'].includes(lvl.theme)) {
    game.player.ridingYoshi = true;
  }

  game.camX = Math.max(0, Math.min(Math.max(0, lvl.width * TILE - viewport.w), game.player.x - 96));
  game.items = []; game.fireballs = []; game.bossFlames = []; game.bullets = []; game.hammers = [];
  game.vines = Array.isArray(lvl.initialVines) ? lvl.initialVines.map((v) => ({ ...v })) : [];
  game.particles = []; game.popups = []; game.bumps = []; game.coinBlocks = new Map();
  spawnLevelBonusExtras(lvl);
  if (isCpSpawn) {
    game.popups.push({ x: game.player.x + 8, y: game.player.y - 10, text: '🛡 SAFE SPAWN', timer: 1.5, vy: -14, color: '#69F0AE' });
  } else if (game.debugLevel && game.debugLevel.biomeKey === 'cloud_vine') {
    game.popups.push({ x: 15 * TILE + 8, y: 8 * TILE, text: '▲ CLIMB VINE!', timer: 2.2, vy: -10, color: '#80D010' });
  }
  game.flagY = 3 * TILE + 6; game.flagAnimPhase = 0; game.flagTimer = 0; game.fireworksLeft = 0;
  game.axeTimer = 0; game.pipeAnim = null;

  // True 1985 NES Second Quest (Loop+) Hard Mode: swap Goombas -> fireproof Buzzy Beetles & narrow moving lifts!
  const isSecondQuest = game.loopCount > 0;
  if (isSecondQuest) {
    for (const pl of lvl.platforms) pl.w = Math.max(28, Math.round(pl.w * 0.78));
    for (const pu of lvl.pulleys) pu.w = Math.max(28, Math.round(pu.w * 0.8));
  }

  // Assign authentic classic Boss variety across mid-game castles & World 9/10 while preserving iconic Bowser on 1-4, 7-4, 8-4, 9-4!
  const autoBossKind = (code) => {
    if (code === '2-4' || code === '5-4') return 'boomboom';
    if (code === '3-4' || code === '6-4' || code === '9-3') return 'koopaling';
    if (code === '4-4' || code === '9-2') return 'kingboo';
    return 'bowser';
  };

  const sm = (1 + game.loopCount * 0.16) * diff.speedMult;
  const PROTECTED_MOBS = new Set(['boss', 'lakitu', 'angry_sun', 'thwomp', 'chuck']);
  const CLONEABLE_MOBS = new Set(['goomba', 'koopa', 'paratroopa', 'buzzy', 'cheep', 'blooper', 'boo', 'bobomb', 'drybones', 'wiggler', 'torpedo']);
  const isOutdoorTheme = !['underwater', 'shipwreck', 'castle', 'underground', 'ghost'].includes(lvl.theme);

  // Abstract difficulty mob-count scaling (thin packs on Easy, reinforce safe packs on Hard/Extreme)
  let rawEnemies = lvl.enemies;
  if (diff.mobDensity < 0.99) {
    const typeCounts = new Map();
    for (const e of rawEnemies) typeCounts.set(e.type, (typeCounts.get(e.type) || 0) + 1);
    const seenByType = new Map();
    let regularIdx = 0;
    rawEnemies = rawEnemies.filter((e) => {
      if (PROTECTED_MOBS.has(e.type)) return true;
      const seen = seenByType.get(e.type) || 0;
      seenByType.set(e.type, seen + 1);
      // Always preserve at least 1 of every mob type in the stage
      if (seen === 0 || (typeCounts.get(e.type) || 0) <= 1) return true;
      regularIdx++;
      return (regularIdx % 3) !== 1; // ~66% mob density on Easy
    });
  } else if (diff.mobDensity > 1.01) {
    const targetExtras = Math.max(2, Math.round(rawEnemies.length * (diff.mobDensity - 1.0)));
    const clonePool = rawEnemies.filter((e) => CLONEABLE_MOBS.has(e.type) && e.x > Math.max(128, game.player.x + 110));
    const extras = [];
    const step = Math.max(1, Math.floor(clonePool.length / Math.max(1, targetExtras)));
    for (let idx = 0; idx < clonePool.length && extras.length < targetExtras; idx += step) {
      const src = clonePool[idx];
      const offX = ((extras.length % 2 === 0) ? 22 : -22);
      const nx = Math.max(128, Math.min((lvl.width - 18) * TILE, src.x + offX));
      const nc = Math.floor(nx / TILE), nr = Math.floor(src.y / TILE);
      if (lvl.grid[nr] && isSolidTile(lvl.grid[nr][nc])) continue;
      const clone = { ...src, x: nx };
      // On Extreme, promote every 2nd added outdoor walker into a leaping Green Paratroopa for aerial danger!
      if (diff.id === 'extreme' && isOutdoorTheme && (src.type === 'goomba' || src.type === 'koopa') && (extras.length % 2 === 1)) {
        clone.type = 'paratroopa';
        clone.color = 'green';
        clone.y = Math.max(3 * TILE, src.y - 6);
      }
      extras.push(clone);
    }
    rawEnemies = rawEnemies.concat(extras);
  }

  game.enemies = rawEnemies.map((e) => {
    if (e.type === 'boss') {
      const bKind = e.bossKind || autoBossKind(lvl.code);
      const baseHp = e.bossKind ? (e.hp || 4) : (bKind === 'bowser' ? (e.hp || 5) : 3);
      const bHp = Math.max(2, baseHp + (diff.bossHpDelta || 0));
      return {
        type: 'boss', bossKind: bKind, x: e.x, y: e.y, w: 26, h: 26,
        vx: (bKind === 'boomboom' ? -58 : -34) * sm, vy: 0, onGround: false,
        minX: e.minX, maxX: e.maxX, hp: bHp, maxHp: bHp,
        fireTimer: (e.fireTimer || 1.5) * diff.dangerInterval, jumpTimer: e.jumpTimer || 2.0,
        throwsHammers: !!e.throwsHammers, hammerTimer: (e.hammerTimer || 2.2) * diff.dangerInterval,
        falseBossType: bKind === 'bowser' ? (e.falseBossType || null) : null, unmaskedType: null,
        shellSpinTimer: 0, shy: false,
        dead: false, flipped: false, hurtFlash: 0, active: false
      };
    }
    if (e.type === 'hammerbro') {
      return {
        type: 'hammerbro', x: e.x, y: e.y, w: 14, h: 20, vx: -28 * sm, vy: 0, onGround: false,
        minX: e.minX, maxX: e.maxX, throwTimer: (e.throwTimer || 1.2) * diff.dangerInterval, jumpTimer: e.jumpTimer || 2.4,
        dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'paratroopa') {
      return {
        type: 'paratroopa', color: e.color || 'green', x: e.x, y: e.y,
        baseY: e.baseY !== undefined ? e.baseY : e.y, amp: e.amp || 26, phase: Math.random() * Math.PI * 2,
        w: 14, h: 20, vx: e.color === 'red' ? 0 : -38 * sm, vy: 0, onGround: false,
        state: 'walk', shellTimer: 0, kickGrace: 0, combo: 0,
        dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'buzzy' || (isSecondQuest && e.type === 'goomba')) {
      return {
        type: 'buzzy', x: e.x, y: e.y, w: 14, h: 14,
        vx: -34 * sm, vy: 0, onGround: false, state: 'walk', shellTimer: 0, kickGrace: 0, combo: 0,
        dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'lakitu') {
      return {
        type: 'lakitu', x: e.x, y: e.y, w: 16, h: 20, vx: 0, vy: 0,
        throwTimer: (e.throwTimer || 1.8) * diff.dangerInterval, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'cheep') {
      const isRed = (e.color || 'red') === 'red';
      return {
        type: 'cheep', color: e.color || 'red', mode: e.mode || 'swim',
        x: e.x, y: e.y, baseY: e.y, phase: Math.random() * Math.PI * 2, w: 14, h: 12,
        vx: (isRed ? -34 : -22) * sm, vy: 0, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'blooper') {
      return {
        type: 'blooper', x: e.x, y: e.y, w: 14, h: 16, vx: 0, vy: 18,
        state: 'drift', timer: 0.7 + Math.random() * 0.6, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'spiny') {
      return {
        type: 'spiny', x: e.x, y: e.y, w: 14, h: 14,
        vx: -34 * sm, vy: 0, onGround: false, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'angry_sun') {
      return {
        type: 'angry_sun', x: e.x, y: 26, w: 16, h: 16, vx: 0, vy: 0,
        state: 'hover', timer: 3.4 * diff.dangerInterval, side: 1, swoopT: 0, startX: e.x, targetX: e.x,
        dead: false, flipped: false, active: true
      };
    }
    if (e.type === 'pokey') {
      const segs = Math.max(2, e.segments || 3);
      return {
        type: 'pokey', segments: segs, x: e.x, y: e.y, w: 14, h: segs * 11,
        vx: -20 * sm, vy: 0, onGround: false, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'boo') {
      return {
        type: 'boo', x: e.x, y: e.y, w: 14, h: 14, vx: 0, vy: 0,
        facing: -1, shy: false, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'bobomb') {
      return {
        type: 'bobomb', x: e.x, y: e.y, w: 14, h: 14, vx: -36 * sm, vy: 0, onGround: false,
        state: 'walk', fuseTimer: 2.2, kickGrace: 0, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'thwomp') {
      return {
        type: 'thwomp', x: e.x, y: e.y, homeY: e.y, w: 22, h: 24, vx: 0, vy: 0,
        state: 'idle', timer: 0, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'drybones') {
      return {
        type: 'drybones', x: e.x, y: e.y, w: 14, h: 20, vx: -34 * sm, vy: 0, onGround: false,
        state: 'walk', crumbleTimer: 0, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'wiggler') {
      return {
        type: 'wiggler', x: e.x, y: e.y, w: 34, h: 14, vx: -28 * sm, vy: 0, onGround: false,
        angry: false, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'torpedo') {
      return {
        type: 'torpedo', x: e.x, y: e.y, w: 16, h: 10, vx: -72 * sm, vy: 0,
        dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'chuck') {
      return {
        type: 'chuck', x: e.x, y: e.y, w: 16, h: 18, vx: -32 * sm, vy: 0, onGround: false,
        hp: 3, hurtFlash: 0, charging: false, dead: false, flipped: false, active: false
      };
    }
    if (e.type === 'koopa') {
      const gScale = e.giant ? 2 : 1;
      return {
        type: 'koopa', color: e.color || 'green', giant: !!e.giant, x: e.x, y: e.y, w: 14 * gScale, h: 20 * gScale,
        vx: -36 * sm, vy: 0, onGround: false, state: 'walk', shellTimer: 0, kickGrace: 0, combo: 0,
        dead: false, flipped: false, active: false
      };
    }
    const gScale = e.giant ? 2 : 1;
    return {
      type: 'goomba', giant: !!e.giant, x: e.x, y: e.y, w: 14 * gScale, h: 14 * gScale, vx: -36 * sm, vy: 0, onGround: false,
      squishTimer: 0, dead: false, flipped: false, active: false
    };
  });

  lvl.plants.forEach((p) => {
    game.enemies.push({
      type: 'plant', x: p.x - 8, baseY: p.baseY, y: p.baseY + 2, w: 16, h: 20,
      phase: 'hidden', timer: 1.2 + Math.random() * 1.2, dead: false, flipped: false, active: true
    });
  });

  lvl.platforms.forEach((pl) => { pl.prevX = pl.x; pl.prevY = pl.y; if (pl.startY === undefined) pl.startY = pl.y; });
  lvl.pulleys.forEach((pu) => { pu.prevYA = pu.yA; pu.prevYB = pu.yB; pu.rider = null; });

  uiHooks.hideAllOverlays();
  uiHooks.updateHud();
  uiHooks.syncQuickSaveUI();
}


export function canStandHeight(p, targetH) {
  const nextY = p.y + p.h - targetH;
  const cL = Math.floor((p.x + 1) / TILE), cR = Math.floor((p.x + p.w - 1.01) / TILE);
  const rT = Math.floor((nextY + 1) / TILE), rB = Math.floor((p.y + p.h - 0.01) / TILE);
  for (let r = rT; r <= rB; r++) {
    for (let c = cL; c <= cR; c++) {
      if (isSolidTile(getTile(c, r))) return false;
    }
  }
  return true;
}

export function flipEnemy(e, pts = 100) {
  e.dead = true; e.flipped = true; e.vy = -185; e.vx = (e.x < game.player.x ? -55 : 55);
  AudioSys.sfx.kick(); addScore(pts, e.x + e.w / 2, e.y); spawnParticles(e.x + e.w / 2, e.y + e.h / 2, '#FFD54F', 5, 65);
}

export function hitBlockFromBelow(c, r, forceBreak = false) {
  const ch = getTile(c, r), p = game.player, bx = c * TILE + 8, by = r * TILE;
  game.bumps.push({ c, r, timer: 0.14 });
  // Classic NES rule: bumping a block collects any floating coin resting directly above it!
  if (r > 0 && getTile(c, r - 1) === 'o') {
    setTile(c, r - 1, '.');
    addCoin(bx, by - 12);
    game.particles.push({ x: bx, y: by - 10, vx: 0, vy: -195, size: 7, color: '#FFD54F', life: 0.42, grav: 560, coinPop: true });
  }
  if (!game.inBonusRoom) {
    const tx0 = c * TILE - 2, tx1 = (c + 1) * TILE + 2, ty = r * TILE;
    for (const e of game.enemies) if (!e.dead && e.type !== 'plant' && e.type !== 'boss' && e.x + e.w > tx0 && e.x < tx1 && Math.abs((e.y + e.h) - ty) < 8) flipEnemy(e, 100);
    for (const it of game.items) if (!it.emerging && it.x + it.w > tx0 && it.x < tx1 && Math.abs((it.y + it.h) - ty) < 8) {
      it.vy = -180;
      if (it.vx !== 0) it.vx = (it.x + it.w / 2 < bx) ? -Math.abs(it.vx) : Math.abs(it.vx);
    }
  }
  if (ch === 'V') {
    // Classic NES Secret Beanstalk Vine rising up into Cloud Heaven!
    setTile(c, r, 'U');
    AudioSys.sfx.vine();
    game.vines.push({ col: c, baseY: r * TILE, topY: r * TILE, targetTopY: 0, growing: true });
    game.popups.push({ x: bx, y: by - 8, text: 'BEANSTALK!', timer: 1.1, vy: -24, color: '#80D010' });
    return;
  }
  if (ch === '?' || ch === 'H') { setTile(c, r, 'U'); addCoin(bx, by - 6); game.particles.push({ x: bx, y: by - 4, vx: 0, vy: -195, size: 7, color: '#FFD54F', life: 0.42, grav: 560, coinPop: true }); return; }
  if (ch === 'M') {
    setTile(c, r, 'U');
    AudioSys.sfx.powerSpawn();
    let kind = 'mushroom';
    if (p.power > 0) {
      if (!isExtraPowerupsEnabled()) {
        kind = 'flower';
      } else if (activeTheme() === 'underwater' || activeTheme() === 'shipwreck') {
        kind = p.power === 6 ? 'ice' : 'frog_suit';
      } else {
        const pool = ['leaf', 'ice', 'hammer_suit', 'tanooki_suit', 'flower'];
        let idx = (game.worldIdx + Math.floor(c / 10)) % pool.length;
        const curKey = powerToReserveKey(p.power);
        if (pool[idx] === curKey) idx = (idx + 1) % pool.length;
        kind = pool[idx];
      }
    }
    if (isExtraPowerupsEnabled() && p.power >= 2 && !p.ridingYoshi && game.yoshis.length === 0 && !game.inBonusRoom &&
        !['underwater', 'castle', 'volcano', 'ghost'].includes(activeTheme()) && (c % 3 === 0)) {
      game.yoshis.push({
        x: c * TILE - 1, y: (r - 1) * TILE - 2, w: 18, h: 18,
        vx: 0, vy: -90, facing: p.facing || 1, state: 'egg', hatchTimer: 0.55, onGround: false,
      });
      game.popups.push({ x: c * TILE + 8, y: (r - 1) * TILE - 8, text: 'YOSHI EGG!', timer: 1.0, vy: -22, color: '#4ADE80' });
      return;
    }
    if (kind === 'leaf') {
      game.items.push({
        type: 'leaf', x: c * TILE + 1, y: (r - 1) * TILE - 2, blockTopY: r * TILE,
        targetY: (r - 1) * TILE - 18, w: 14, h: 14, vx: 0, vy: -175,
        emerging: false, leafAge: 0, inBonus: !!game.inBonusRoom,
      });
    } else {
      game.items.push({
        type: kind, x: c * TILE + 1, y: r * TILE + 2, blockTopY: r * TILE,
        targetY: (r - 1) * TILE + 1, w: 14, h: 14,
        vx: kind === 'mushroom' ? 54 : 0, vy: 0, emerging: true, inBonus: !!game.inBonusRoom,
      });
    }
    return;
  }
  if (ch === 'S') { setTile(c, r, 'U'); AudioSys.sfx.powerSpawn(); game.items.push({ type: 'star', x: c * TILE + 1, y: r * TILE + 2, blockTopY: r * TILE, targetY: (r - 1) * TILE + 1, w: 14, h: 14, vx: 72, vy: -180, emerging: true, inBonus: !!game.inBonusRoom }); return; }
  if (ch === '1') { setTile(c, r, 'U'); AudioSys.sfx.powerSpawn(); game.items.push({ type: 'oneup', x: c * TILE + 1, y: r * TILE + 2, blockTopY: r * TILE, targetY: (r - 1) * TILE + 1, w: 14, h: 14, vx: 56, vy: 0, emerging: true, inBonus: !!game.inBonusRoom }); return; }
  if (ch === 'C') {
    const key = `${c},${r}`, rem = game.coinBlocks.has(key) ? game.coinBlocks.get(key) : 10;
    addCoin(bx, by - 6); game.particles.push({ x: bx, y: by - 4, vx: 0, vy: -195, size: 7, color: '#FFD54F', life: 0.42, grav: 560, coinPop: true });
    if (rem <= 1) { setTile(c, r, 'U'); game.coinBlocks.delete(key); } else game.coinBlocks.set(key, rem - 1);
    return;
  }
  if (ch === 'B') {
    if (p.power > 0 || forceBreak) { setTile(c, r, '.'); AudioSys.sfx.breakBrick(); spawnBrickDebris(c, r); game.shakeTimer = 0.08; addScore(50); }
    else AudioSys.sfx.bump();
    return;
  }
  AudioSys.sfx.bump();
}

export function hurtPlayer() {
  const p = game.player;
  if (p.invulnTimer > 0 || p.starTimer > 0 || (p.statueTimer || 0) > 0 || game.mode !== 'playing') return;
  if (p.ridingYoshi) {
    // Classic SMW Yoshi Hit Shield: Mario leaps off safely while Yoshi flees back & forth so Mario can hop back on!
    p.ridingYoshi = false;
    p.yoshiMouthFire = false;
    p.yoshiTongueTimer = 0;
    p.yoshiMountGrace = 0.72;
    p.invulnTimer = 2.0;
    p.vy = -170;
    p.onGround = false;
    const fleeDir = p.facing || 1;
    game.yoshis.push({
      x: p.x - 2, y: p.y + p.h - 18, w: 18, h: 18,
      vx: fleeDir * 96, vy: -60, facing: fleeDir, state: 'flee', hatchTimer: 0, onGround: false,
    });
    game.shakeTimer = 0.14;
    AudioSys.sfx.hurt();
    spawnParticles(p.x + 6, p.y + p.h / 2, '#4ADE80', 10, 85);
    game.popups.push({ x: p.x + 8, y: p.y - 10, text: 'YOSHI FLED!', timer: 1.1, vy: -20, color: '#4ADE80' });
    uiHooks.updateHud();
    return;
  }
  if (p.power > 0) {
    p.power = p.power >= 2 ? 1 : 0;
    p.tailTimer = 0; p.flyTimer = 0; p.pMeter = 0; p.flutterTimer = 0;
    if (p.power === 0) {
      p.y += (p.h - 14); p.h = 14; p.ducking = false;
      if (isExtraPowerupsEnabled() && game.reserveItem) dropReserveItem();
    }
    p.invulnTimer = 2.0; game.shakeTimer = 0.14; AudioSys.sfx.hurt(); spawnParticles(p.x + 6, p.y + p.h / 2, '#FF6B6B', 8, 80);
    uiHooks.updateHud();
  } else killPlayer();
}

export function killPlayer() {
  if (game.mode === 'dying') return;
  game.mode = 'dying'; game.lostLifeInLevel = true; game.dyingTimer = 1.65;
  game.player.vx = 0; game.player.vy = -255; game.player.power = 0; game.player.h = 14;
  game.player.ridingYoshi = false; game.player.yoshiMouthFire = false;
  AudioSys.setHurry(false); AudioSys.stopMusic(); AudioSys.sfx.die(); game.lives--; uiHooks.updateHud();
}

/* =====================================================================
   7. FIXED-TIMESTEP UPDATE LOOP
   ===================================================================== */
export function update(dt) {
  if (game.mode === 'paused' || game.mode === 'result') return;
  game.tick += dt;
  if (game.shakeTimer > 0) game.shakeTimer = Math.max(0, game.shakeTimer - dt);

  if (game.mode === 'intro') {
    game.introTimer -= dt;
    if (game.introTimer <= 0) {
      game.mode = 'playing';
      AudioSys.startMusic(desiredTrack(game.level.theme));
    }
    return;
  }

  for (let i = game.bumps.length - 1; i >= 0; i--) { game.bumps[i].timer -= dt; if (game.bumps[i].timer <= 0) game.bumps.splice(i, 1); }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.life -= dt;
    pt.vy += (pt.grav || 0) * dt;
    pt.x += pt.vx * dt + (pt.bubble ? Math.sin(game.tick * 7 + (pt.wobble || 0)) * 9 * dt : 0);
    pt.y += pt.vy * dt;
    if (pt.life <= 0 || (pt.bubble && pt.y < 14)) game.particles.splice(i, 1);
  }
  for (let i = game.popups.length - 1; i >= 0; i--) { const pp = game.popups[i]; pp.timer -= dt; pp.y += pp.vy * dt; if (pp.timer <= 0) game.popups.splice(i, 1); }

  if (game.mode === 'dying') {
    game.player.vy += 650 * dt; game.player.y += game.player.vy * dt; game.dyingTimer -= dt;
    if (game.dyingTimer <= 0) { if (game.lives > 0) startLevel(game.worldIdx, game.checkpointReached, 0); else uiHooks.showResultScreen(false); }
    return;
  }

  if (game.mode === 'pipe_anim') {
    const pa = game.pipeAnim;
    pa.timer += dt;
    if (pa.dir === 'right') {
      game.player.x += 40 * dt;
      game.player.vx = 40;
      game.player.onGround = true;
      game.player.facing = 1;
      game.player.animTimer += dt * 9;
    } else if (pa.dir === 'down') {
      game.player.y += 42 * dt;
    } else if (pa.dir === 'up') {
      game.player.y -= 42 * dt;
    } else if (pa.dir === 'tally') {
      if (game.timeLeft > 0) {
        const take = Math.min(game.timeLeft, Math.max(1, Math.ceil(420 * dt)));
        game.timeLeft = Math.max(0, game.timeLeft - take);
        const pts = Math.round(take) * 10;
        game.timeTallyTotal += pts;
        addScore(pts);
        game.timeTallyTimer -= dt;
        if (game.timeTallyTimer <= 0) {
          AudioSys.sfx.tick();
          game.timeTallyTimer = 0.048;
        }
      } else {
        const cb = pa.onComplete;
        game.pipeAnim = null;
        cb();
      }
      return;
    }
    if (pa.timer >= pa.duration) {
      const cb = pa.onComplete;
      game.pipeAnim = null;
      cb();
    }
    return;
  }

  if (game.mode === 'flag_anim') { updateFlagAnimation(dt); return; }
  if (game.mode === 'axe_anim') { updateAxeAnimation(dt); return; }
  if (game.mode !== 'playing') return;

  game.timeLeft -= dt * 1.1;
  if (game.timeLeft <= 100 && !game.hurryTriggered) {
    game.hurryTriggered = true;
    AudioSys.sfx.hurryUp();
    AudioSys.setHurry(true);
    game.popups.push({ x: game.player.x + 6, y: game.player.y - 14, text: 'HURRY UP!', timer: 1.35, vy: -22, color: '#FF5252' });
  }
  if (game.timeLeft <= 0) { game.timeLeft = 0; killPlayer(); return; }

  const activePlArea = activeArea();
  if (activePlArea && activePlArea.platforms) {
    for (const pl of activePlArea.platforms) {
      pl.prevX = pl.x; pl.prevY = pl.y;
      if (pl.kind === 'cloud_ride') {
        if (pl.triggered && pl.x < pl.max) {
          pl.x = Math.min(pl.max, pl.x + pl.speed * dt);
        }
      } else if (pl.kind === 'fall') {
        if (pl.triggered) {
          if (pl.y <= VIEW_H + 48) {
            pl.vy = Math.min(265, (pl.vy || 0) + 460 * dt);
            pl.y += pl.vy * dt;
            pl.respawnTimer = 2.2;
          } else {
            pl.respawnTimer = (pl.respawnTimer ?? 2.2) - dt;
            if (pl.respawnTimer <= 0 && pl.startY !== undefined) {
              pl.y = pl.startY;
              pl.prevY = pl.startY;
              pl.vy = 0;
              pl.triggered = false;
            }
          }
        }
      } else if (pl.axis === 'x') {
        pl.x += pl.speed * pl.dir * dt;
        if (pl.x <= pl.min) { pl.x = pl.min; pl.dir = 1; }
        if (pl.x >= pl.max) { pl.x = pl.max; pl.dir = -1; }
      } else {
        pl.y += pl.speed * pl.dir * dt;
        if (pl.wrap) {
          if (pl.dir < 0 && pl.y < pl.min) { pl.y = pl.max; pl.prevY = pl.max; }
          else if (pl.dir > 0 && pl.y > pl.max) { pl.y = pl.min; pl.prevY = pl.min; }
        } else {
          if (pl.y <= pl.min) { pl.y = pl.min; pl.dir = 1; }
          if (pl.y >= pl.max) { pl.y = pl.max; pl.dir = -1; }
        }
      }
    }
  }

  if (!game.inBonusRoom) {
    // Classic 1985 NES Pulley / Balance Scale Lifts!
    if (game.level.pulleys) {
      for (const pu of game.level.pulleys) {
        pu.prevYA = pu.yA; pu.prevYB = pu.yB;
        if (pu.snapped) {
          pu.vyA = Math.min(280, pu.vyA + 520 * dt);
          pu.vyB = Math.min(280, pu.vyB + 520 * dt);
          pu.yA += pu.vyA * dt;
          pu.yB += pu.vyB * dt;
        } else {
          if (pu.rider === 'A') {
            pu.vyA = Math.min(115, pu.vyA + 165 * dt);
            pu.vyB = 0;
            pu.yA += pu.vyA * dt;
            pu.yB -= pu.vyA * dt;
          } else if (pu.rider === 'B') {
            pu.vyB = Math.min(115, pu.vyB + 165 * dt);
            pu.vyA = 0;
            pu.yB += pu.vyB * dt;
            pu.yA -= pu.vyB * dt;
          } else {
            pu.vyA *= Math.max(0, 1 - 6 * dt);
            pu.vyB *= Math.max(0, 1 - 6 * dt);
            if (Math.abs(pu.vyA) > 1) { pu.yA += pu.vyA * dt; pu.yB -= pu.vyA * dt; }
            else if (Math.abs(pu.vyB) > 1) { pu.yB += pu.vyB * dt; pu.yA -= pu.vyB * dt; }
          }
          if (pu.yA <= pu.topY + 10 || pu.yB <= pu.topY + 10 || pu.yA >= VIEW_H - 12 || pu.yB >= VIEW_H - 12) {
            pu.snapped = true;
            pu.vyA = 50; pu.vyB = 50;
            AudioSys.sfx.breakBrick();
            spawnParticles(pu.xA + pu.w / 2, pu.topY + 6, '#FCBC3C', 6, 70);
            spawnParticles(pu.xB + pu.w / 2, pu.topY + 6, '#FCBC3C', 6, 70);
          }
        }
        pu.rider = null;
      }
    }
    // Growing Beanstalk Vines
    for (const v of game.vines) {
      if (v.growing) {
        v.topY = Math.max(v.targetTopY, v.topY - 62 * dt);
        if (v.topY <= v.targetTopY) v.growing = false;
      }
    }
    if (game.level.springs) {
      for (const sp of game.level.springs) {
        if (sp.comp > 0) sp.comp = Math.max(0, sp.comp - dt * 5.2);
      }
    }
    // World 2-3 / 7-3 Bridge: periodic leaping Red Cheep-Cheeps scaled by difficulty!
    const diff = getDifficultyConfig();
    if (game.level.cheepSpawner && game.player.x > 18 * TILE && game.player.x < 152 * TILE) {
      game.cheepSpawnTimer -= dt;
      if (game.cheepSpawnTimer <= 0) {
        game.cheepSpawnTimer = (Math.max(0.85, 1.35 - game.loopCount * 0.15) + Math.random() * 0.85) * diff.dangerInterval;
        const spawnCount = (diff.id === 'extreme' && Math.random() < 0.5) || (diff.id === 'hard' && Math.random() < 0.28) ? 2 : 1;
        for (let k = 0; k < spawnCount; k++) {
          const spawnX = Math.max(game.camX + 16, Math.min(game.camX + viewport.w - 24, game.player.x - 36 + Math.random() * 140));
          const dir = Math.random() < 0.65 ? 1 : -1;
          game.enemies.push({
            type: 'cheep', color: 'red', mode: 'leap',
            x: spawnX, y: VIEW_H + 4 + k * 14, baseY: VIEW_H, phase: 0, w: 14, h: 12,
            vx: (dir * (44 + Math.random() * 44) * diff.speedMult) + game.player.vx * 0.25,
            vy: -(278 + Math.random() * 54), dead: false, flipped: false, active: true
          });
        }
      }
    }
    // Bullet Bill Storm from off-screen right, scaled by difficulty!
    if (game.level.bulletStorm && game.player.x > 16 * TILE && game.player.x < (game.level.flagCol - 18) * TILE) {
      game.bulletStormTimer -= dt;
      if (game.bulletStormTimer <= 0) {
        game.bulletStormTimer = (Math.max(1.45, 2.5 - game.loopCount * 0.28) + Math.random() * 1.1) * diff.dangerInterval;
        AudioSys.sfx.cannon();
        const by = Math.max(3 * TILE, Math.min(10.5 * TILE, game.player.y - 16 + (Math.random() - 0.5) * 64));
        game.bullets.push({
          x: game.camX + viewport.w + 10, y: by, w: 14, h: 12,
          vx: -(118 + game.loopCount * 14) * diff.speedMult, vy: 0, dead: false
        });
      }
    }
    // Classic NES Off-Screen Bowser Fire Breath scaled by difficulty!
    const approachStartX = Math.max(92 * TILE, (game.level.width - 96) * TILE);
    const maxApproachFlames = diff.id === 'extreme' ? 2 : 1;
    if (game.level.bowserFireApproach && game.player.x > approachStartX && game.player.x < (game.level.width - 48) * TILE) {
      game.bowserApproachTimer -= dt;
      if (game.bowserApproachTimer <= 0 && game.bossFlames.length < maxApproachFlames) {
        game.bowserApproachTimer = (Math.max(3.6, 5.2 - game.loopCount * 0.35) + Math.random() * 1.8) * diff.dangerInterval;
        AudioSys.sfx.bowserFire();
        const fy = Math.max(3.5 * TILE, Math.min(10.5 * TILE, game.player.y + (Math.random() < 0.5 ? 0 : 12)));
        game.bossFlames.push({
          x: game.camX + viewport.w + 8, y: fy, w: 16, h: 8,
          vx: -(96 + game.loopCount * 12) * diff.speedMult, life: 4.2
        });
      }
    }
    // Classic NES Castle Maze Loops (4-4, 7-4, 8-4): support single or multi-gate upper/lower path checks!
    const mazeList = (game.level.mazeSections && game.level.mazeSections.length)
      ? game.level.mazeSections
      : (game.level.mazeSection ? [game.level.mazeSection] : []);
    for (const ms of mazeList) {
      if (ms && !ms.cleared && game.player.x >= ms.checkCol * TILE) {
        const footY = game.player.y + game.player.h;
        const minY = ms.correctMinY ?? 0;
        const maxY = ms.correctMaxY ?? 999;
        if (footY >= minY && footY <= maxY) {
          ms.cleared = true;
          AudioSys.sfx.checkpoint();
          game.popups.push({ x: game.player.x + 8, y: game.player.y - 10, text: 'MAZE CLEARED!', timer: 1.2, vy: -22, color: '#69F0AE' });
        } else {
          const dx = game.player.x - ms.loopBackX;
          game.player.x -= dx;
          ensurePlayerNotStuck(game.player, game.level);
          game.camX = Math.max(0, Math.min(Math.max(0, game.level.width * TILE - viewport.w), game.player.x - viewport.w * 0.36));
          AudioSys.sfx.bump();
          game.popups.push({ x: game.player.x + 8, y: game.player.y - 12, text: ms.hint || 'TRY UPPER PATH!', timer: 1.3, vy: -20, color: '#FDE68A' });
        }
        break;
      }
    }
  }

  updatePSwitch(dt);
  updatePlayer(dt);
  if (game.mode !== 'playing') return;

  updateItems(dt);
  if (!game.inBonusRoom) {
    updateIceBlocks(dt);
    updateYoshis(dt);
    updateFireballs(dt);
    updateEnemies(dt);
    updateBlastersAndBullets(dt);
    updateHammers(dt);
    updateHazards(dt);
    checkGoals();
  } else {
    updateFireballs(dt);
    updateBonusRoomEntities(dt);
  }

  const area = activeArea();
  const targetCam = game.player.x - viewport.w * 0.36;
  const maxCam = Math.max(0, area.width * TILE - viewport.w);
  const clamped = Math.max(0, Math.min(maxCam, targetCam));
  game.camX += (clamped - game.camX) * Math.min(1, dt * 8.5);
  if (Math.abs(clamped - game.camX) < 0.5) game.camX = clamped;
  uiHooks.updateHud();
}

export function updateBonusRoomEntities(dt) {
  const br = game.bonusRoom, p = game.player;
  if (!br || game.mode !== 'playing') return;
  if (br.fireBars) {
    for (const fb of br.fireBars) {
      fb.angle += fb.speed * dt;
      const cosA = Math.cos(fb.angle), sinA = Math.sin(fb.angle);
      for (let k = 1; k <= fb.count; k++) {
        const ox = fb.x + cosA * (k * 8.5), oy = fb.y + sinA * (k * 8.5);
        if (aabbRect(p, ox - 3, oy - 3, 6, 6)) hurtPlayer();
      }
    }
  }
  if (br.enemies) {
    for (let i = br.enemies.length - 1; i >= 0; i--) {
      const e = br.enemies[i];
      if (e.dead && e.flipped) { e.vy += 580 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.y > VIEW_H + 40) br.enemies.splice(i, 1); continue; }
      if (e.dead) continue;
      if (e.type === 'cheep') {
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(game.tick * 2.6 + e.phase) * 9;
        const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
        if (e.x < 16 || e.x > (br.width - 7) * TILE || isSolidTile(getTile(edgeC, Math.floor((e.y + 6) / TILE)))) e.vx = -e.vx;
        if (aabb(p, e)) { if (p.starTimer > 0) flipEnemy(e, 200); else hurtPlayer(); }
      } else if (e.type === 'blooper') {
        e.timer -= dt;
        if (e.state === 'drift') {
          e.vx *= Math.max(0, 1 - 3.5 * dt); e.vy = 20;
          if (e.timer <= 0) { e.state = 'dart'; e.timer = 0.42; e.vx = (p.x < e.x ? -54 : 54); e.vy = (e.y > p.y - 18) ? -70 : -44; }
        } else if (e.timer <= 0) {
          e.state = 'drift'; e.timer = 0.65 + Math.random() * 0.45;
        }
        e.x = Math.max(16, Math.min((br.width - 8) * TILE, e.x + e.vx * dt));
        e.y = Math.max(20, Math.min(11 * TILE - 2, e.y + e.vy * dt));
        if (aabbRect(p, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) { if (p.starTimer > 0) flipEnemy(e, 200); else hurtPlayer(); }
      }
      // Let Mario's fireballs defeat bonus-room underwater enemies too!
      for (let j = game.fireballs.length - 1; j >= 0; j--) {
        if (!e.dead && aabb(game.fireballs[j], e)) {
          flipEnemy(e, 200);
          game.fireballs.splice(j, 1);
          break;
        }
      }
    }
  }
  // Horizontal L-shaped Exit Pipe inside Underwater Bonus / 8-4 Underwater Castle Sub-Section
  if (br.exitGoalPipe) {
    const ex = br.exitGoalPipe;
    const mouthX = ex.col * TILE, mouthTop = ex.topRow * TILE;
    if (p.x + p.w >= mouthX - 3 && p.x <= mouthX + 8 && p.y + p.h <= (ex.topRow + 2) * TILE + 4 && p.y >= mouthTop - 10 && (keys.right || p.vx > 0)) {
      triggerBonusExit(ex, 'right');
    }
  }
}

export function triggerWarpPipeEnter(wp) {
  const p = game.player;
  game.mode = 'pipe_anim';
  if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
  p.vx = 0; p.vy = 0;
  p.x = wp.col * TILE + 10;
  AudioSys.sfx.pipe();
  game.pipeAnim = {
    dir: 'down', timer: 0, duration: 0.58,
    onComplete: () => {
      if (wp.loopBackCol !== undefined) {
        // World 8-4 wrong maze pipe -> loops Mario back to start of pipe chamber!
        p.x = wp.loopBackCol * TILE + 4;
        p.y = (wp.loopBackRow || 10) * TILE - p.h;
        p.vx = 0; p.vy = 0; p.onGround = false;
        ensurePlayerNotStuck(p, game.level);
        game.camX = Math.max(0, Math.min(game.level.width * TILE - viewport.w, p.x - viewport.w * 0.36));
        game.mode = 'playing';
        AudioSys.sfx.bump();
        game.popups.push({ x: p.x + 8, y: p.y - 12, text: 'WRONG PIPE!', timer: 1.3, vy: -20, color: '#FDE68A' });
        return;
      }
      game.bonusRoom = buildBonusRoom(wp.exitCol, wp.exitRow, game.level.theme, { kind: wp.kind, variant: wp.variant });
      game.inBonusRoom = true;
      p.x = game.bonusRoom.spawn.x;
      p.y = game.bonusRoom.spawn.y;
      p.vx = 0; p.vy = 0;
      ensurePlayerNotStuck(p, game.bonusRoom);
      game.camX = 0;
      game.fireballs = [];
      game.mode = 'playing';
      AudioSys.startMusic(desiredTrack(game.bonusRoom.theme));
      if (wp.kind === 'water_castle') {
        game.popups.push({ x: p.x + 36, y: p.y - 10, text: 'UNDERWATER CASTLE!', timer: 1.4, vy: -16, color: '#38BDF8' });
      }
    }
  };
}

export function triggerWarpZonePipe(wz) {
  const p = game.player;
  game.mode = 'pipe_anim';
  if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
  p.vx = 0; p.vy = 0;
  p.x = wz.col * TILE + 10;
  AudioSys.stopMusic();
  AudioSys.sfx.warp();
  game.popups.push({ x: wz.col * TILE + 16, y: wz.topRow * TILE - 10, text: `WARP TO ${wz.label}!`, timer: 1.1, vy: -22, color: '#FFD54F' });
  game.pipeAnim = {
    dir: 'down', timer: 0, duration: 0.65,
    onComplete: () => {
      const destId = wz.destWorldIdx + 1;
      setCampaignUnlocked(destId); flushSave();
      startLevel(wz.destWorldIdx, false, p.power);
    }
  };
}

export function triggerBonusExit(customExit = null, enterDir = 'down') {
  const p = game.player;
  const ex = customExit || game.bonusRoom.exitPipe;
  game.mode = 'pipe_anim';
  if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
  p.vx = enterDir === 'right' ? 40 : 0; p.vy = 0;
  if (enterDir === 'right') { p.y = (ex.topRow + 2) * TILE - p.h; p.facing = 1; }
  else { p.x = ex.col * TILE + 10; }
  AudioSys.sfx.pipe();
  game.pipeAnim = {
    dir: enterDir, timer: 0, duration: 0.55,
    onComplete: () => {
      game.inBonusRoom = false;
      game.bonusRoom = null;
      p.x = ex.destCol * TILE + 10;
      const pipeTopY = ex.destRow * TILE;
      p.y = pipeTopY;
      p.vx = 0; p.vy = 0;
      game.camX = Math.max(0, Math.min(game.level.width * TILE - viewport.w, p.x - viewport.w * 0.36));
      AudioSys.sfx.pipe();
      AudioSys.startMusic(desiredTrack(game.level.theme));
      game.pipeAnim = {
        dir: 'up', timer: 0, duration: p.h / 42,
        onComplete: () => {
          p.y = pipeTopY - p.h;
          p.onGround = true;
          ensurePlayerNotStuck(p, game.level);
          game.mode = 'playing';
        }
      };
    }
  };
}

export function updatePlayer(dt) {
  const p = game.player;
  const underwater = activeTheme() === 'underwater' || activeTheme() === 'shipwreck';
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  if (p.growTimer > 0) p.growTimer = Math.max(0, p.growTimer - dt);
  if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
  if (p.swimAnimTimer > 0) p.swimAnimTimer = Math.max(0, p.swimAnimTimer - dt);
  if (isPermStarActive()) {
    p.starTimer = 99;
  } else if (p.starTimer > 0) {
    p.starTimer -= dt;
    if (p.starTimer <= 0) { p.starTimer = 0; AudioSys.startMusic(activeTheme()); }
  }
  if (inputTimers.jumpBuffer > 0) inputTimers.jumpBuffer = Math.max(0, inputTimers.jumpBuffer - dt);
  if (inputTimers.fireBuffer > 0) inputTimers.fireBuffer = Math.max(0, inputTimers.fireBuffer - dt);
  if (inputTimers.downBuffer > 0) inputTimers.downBuffer = Math.max(0, inputTimers.downBuffer - dt);
  if (inputTimers.spinBuffer > 0) inputTimers.spinBuffer = Math.max(0, inputTimers.spinBuffer - dt);

  // Beanstalk Vine Climbing Physics (Main World -> Cloud Heaven!)
  const activeVines = game.inBonusRoom
    ? (game.bonusRoom && game.bonusRoom.entryVine ? [{ col: game.bonusRoom.entryVine.col, topY: game.bonusRoom.entryVine.topRow * TILE, baseY: game.bonusRoom.entryVine.bottomRow * TILE }] : [])
    : game.vines;
  if (!p.climbingVine && activeVines.length > 0 && (keys.jump || keys.down)) {
    const pcx = p.x + p.w / 2;
    for (const v of activeVines) {
      const vcx = v.col * TILE + 8;
      if (Math.abs(pcx - vcx) <= 10 && p.y + p.h > v.topY + 4 && p.y < v.baseY) {
        p.climbingVine = v;
        p.x = vcx - p.w / 2;
        p.vx = 0; p.vy = 0; p.onGround = false; p.ducking = false;
        inputTimers.jumpBuffer = 0;
        break;
      }
    }
  }
  if (p.climbingVine) {
    const v = p.climbingVine;
    p.x = v.col * TILE + 8 - p.w / 2;
    p.vx = 0; p.vy = 0; p.onGround = false;
    if (keys.left || keys.right) {
      p.climbingVine = null;
      p.facing = keys.right ? 1 : -1;
      p.vx = p.facing * 76;
      p.vy = -125;
    } else {
      if (keys.jump) { p.y -= 74 * dt; p.animTimer += dt * 7; }
      else if (keys.down) { p.y += 74 * dt; p.animTimer += dt * 7; }
      if (p.y + p.h > v.baseY + 2) { p.climbingVine = null; }
      else if (!game.inBonusRoom && p.y < -6) {
        // Ascended to Cloud Heaven Bonus Stage or 4-2 Sky Warp Zone!
        const isSkyWarp = !!game.level.vineWarpZone;
        game.bonusRoom = isSkyWarp
          ? buildCloudWarpZone(game.level.vineWarpZone, game.level.vineReturnCol || 128, game.level.theme)
          : buildCloudHeaven(game.level.vineReturnCol || 140, game.level.theme);
        game.inBonusRoom = true;
        p.climbingVine = null;
        p.x = game.bonusRoom.spawn.x;
        p.y = game.bonusRoom.spawn.y + (p.power > 0 ? 0 : 10);
        p.vx = 0; p.vy = 0; p.onGround = true;
        game.camX = 0;
        game.fireballs = [];
        AudioSys.sfx.warp();
        AudioSys.startMusic(desiredTrack('cloud'));
        game.popups.push({ x: p.x + 28, y: p.y - 12, text: isSkyWarp ? 'SKY WARP ZONE!' : 'CLOUD HEAVEN!', timer: 1.4, vy: -18, color: '#FFD54F' });
        return;
      } else if (game.inBonusRoom && p.y < v.topY - 4) {
        p.y = v.topY - 4;
      }
      return;
    }
  }

  // Check Enterable Warp Pipe / Secret 1-2 & 4-2 Warp Zone Pipe / Ghost House Doors when standing on top and pressing Down!
  if (p.onGround && keys.down) {
    if (!game.inBonusRoom) {
      if (game.level.doors && game.level.doors.length > 0) {
        for (const dr of game.level.doors) {
          if (Math.abs((p.x + 6) - (dr.col * TILE + 8)) <= 14 && Math.abs((p.y + p.h) - dr.bottomRow * TILE) < 6) {
            if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
            p.x = dr.destCol * TILE + 2;
            p.y = dr.destRow * TILE - p.h;
            p.vx = 0; p.vy = 0; p.onGround = true;
            ensurePlayerNotStuck(p, game.level);
            game.camX = Math.max(0, Math.min(Math.max(0, game.level.width * TILE - viewport.w), p.x - viewport.w * 0.36));
            clearAllInputs();
            AudioSys.sfx.door();
            spawnParticles(p.x + 6, p.y + 10, '#C4B5FD', 10, 70);
            game.popups.push({ x: p.x + 8, y: p.y - 10, text: dr.msg || 'DOOR!', timer: 1.25, vy: -20, color: dr.isExit ? '#69F0AE' : '#FDE68A' });
            return;
          }
        }
      }
      if (game.level.warpZonePipes) {
        for (const wz of game.level.warpZonePipes) {
          const px = wz.col * TILE;
          if (p.x >= px - 2 && p.x + p.w <= px + 34 && Math.abs((p.y + p.h) - wz.topRow * TILE) < 3) {
            triggerWarpZonePipe(wz);
            return;
          }
        }
      }
      for (const wp of game.level.warpPipes) {
        const px = wp.col * TILE;
        if (p.x >= px - 2 && p.x + p.w <= px + 34 && Math.abs((p.y + p.h) - wp.topRow * TILE) < 3) {
          triggerWarpPipeEnter(wp);
          return;
        }
      }
    } else {
      if (game.bonusRoom.warpZonePipes) {
        for (const wz of game.bonusRoom.warpZonePipes) {
          const px = wz.col * TILE;
          if (p.x >= px - 2 && p.x + p.w <= px + 34 && Math.abs((p.y + p.h) - wz.topRow * TILE) < 3) {
            triggerWarpZonePipe(wz);
            return;
          }
        }
      }
      if (game.bonusRoom.exitPipe) {
        const ex = game.bonusRoom.exitPipe;
        const px = ex.col * TILE;
        if (p.x >= px - 2 && p.x + p.w <= px + 34 && Math.abs((p.y + p.h) - ex.topRow * TILE) < 3) {
          triggerBonusExit();
          return;
        }
      }
    }
  }

  p.tailTimer = Math.max(0, (p.tailTimer || 0) - dt);
  p.tailCooldown = Math.max(0, (p.tailCooldown || 0) - dt);
  p.flutterTimer = Math.max(0, (p.flutterTimer || 0) - dt);
  p.flyTimer = Math.max(0, (p.flyTimer || 0) - dt);
  p.yoshiTongueTimer = Math.max(0, (p.yoshiTongueTimer || 0) - dt);
  p.yoshiTongueCooldown = Math.max(0, (p.yoshiTongueCooldown || 0) - dt);
  p.yoshiMountGrace = Math.max(0, (p.yoshiMountGrace || 0) - dt);
  p.statueCooldown = Math.max(0, (p.statueCooldown || 0) - dt);
  if (p.onGround) p.yoshiFlutter = 0;

  if (p.statueTimer > 0) {
    p.statueTimer = Math.max(0, p.statueTimer - dt);
    const exitEarly = p.power !== 7 || p.ridingYoshi || (!keys.down && p.statueTimer < 3.95) || (inputTimers.fireBuffer > 0 && p.statueCooldown <= 0);
    if (p.statueTimer <= 0 || exitEarly) {
      if (inputTimers.fireBuffer > 0 && p.statueCooldown <= 0) inputTimers.fireBuffer = 0;
      p.statueTimer = 0;
      p.statueCooldown = 0.28;
      spawnParticles(p.x + 6, p.y + p.h * 0.5, '#E2E8F0', 8, 65);
      AudioSys.sfx.statueTransform();
    }
  }

  const hasTail = (p.power === 3 || p.power === 7);

  if (p.ridingYoshi) {
    if (inputTimers.fireBuffer > 0 && p.yoshiTongueCooldown <= 0) {
      inputTimers.fireBuffer = 0;
      p.yoshiTongueTimer = 0.22;
      p.yoshiTongueCooldown = 0.32;
      if (p.yoshiMouthFire) {
        // Classic SMW Red Koopa Fire Breath: 3-way blazing flame volley!
        p.yoshiMouthFire = false;
        AudioSys.sfx.bowserFire();
        const fx = p.facing > 0 ? p.x + p.w + 4 : p.x - 10;
        const fy = p.y + p.h - 14;
        for (const vyOff of [-45, 0, 45]) {
          game.fireballs.push({ x: fx, y: fy, w: 7, h: 7, vx: p.facing * 235, vy: vyOff, life: 1.8, ice: false });
        }
        spawnParticles(fx, fy, '#FF7043', 8, 85);
        game.popups.push({ x: p.x + 8, y: p.y - 10, text: 'FIRE BREATH!', timer: 0.9, vy: -20, color: '#FFAB40' });
      } else {
        // Classic SMW Yoshi Tongue Attack: snatch & gulp enemies or items straight ahead!
        AudioSys.sfx.yoshiTongue();
        const reach = 38;
        const tx = p.facing > 0 ? p.x + p.w : p.x - reach;
        const ty = p.y + p.h - 16, tw = reach, th = 14;
        let ate = false;
        if (!game.inBonusRoom) {
          for (const e of game.enemies) {
            if (e.dead || e.type === 'boss' || e.type === 'thwomp' || e.type === 'boo' || e.type === 'angry_sun' || (e.type === 'plant' && e.phase === 'hidden')) continue;
            if (aabbRect(e, tx, ty, tw, th)) {
              ate = true;
              e.dead = true; e.flipped = false;
              if (e.type === 'lakitu') game.lakituRespawnTimer = 7.5;
              AudioSys.sfx.yoshiGulp();
              spawnParticles(e.x + 7, e.y + 7, '#4ADE80', 8, 70);
              if ((e.type === 'koopa' || e.type === 'paratroopa') && e.color === 'red') {
                p.yoshiMouthFire = true;
                addScore(400, e.x + 7, e.y, 'FIRE MOUTH!');
              } else {
                addScore(200, e.x + 7, e.y, 'GULP!');
              }
              break;
            }
          }
        }
        if (!ate) {
          for (const it of game.items) {
            if (!it.emerging && it.type !== 'pswitch' && aabbRect(it, tx, ty, tw, th)) {
              it.x = p.x + 2; it.y = p.y + 2;
              AudioSys.sfx.yoshiGulp();
              break;
            }
          }
        }
      }
    }
  } else if (p.power === 7 && keys.down && inputTimers.fireBuffer > 0 && p.statueCooldown <= 0 && !p.climbingVine && p.statueTimer <= 0) {
    // Classic SMB3 Tanooki Suit Jizo Stone Statue: Down + Run/Fire -> invincible stone form!
    inputTimers.fireBuffer = 0;
    p.statueTimer = 4.2;
    p.statueCooldown = 0.28;
    p.vx = 0;
    p.groundPound = false;
    p.spinning = false;
    AudioSys.sfx.statueTransform();
    spawnParticles(p.x + 6, p.y + p.h * 0.5, '#CBD5E1', 12, 75);
    game.popups.push({ x: p.x + 6, y: p.y - 10, text: 'STATUE!', timer: 0.85, vy: -18, color: '#E2E8F0' });
  } else if (p.statueTimer > 0) {
    // Frozen as Jizo Stone Statue — ignore normal firing actions
  } else if (p.power === 2 && inputTimers.fireBuffer > 0 && p.fireCooldown <= 0 && game.fireballs.length < 2) {
    inputTimers.fireBuffer = 0; p.fireCooldown = 0.22; AudioSys.sfx.fireball();
    game.fireballs.push({ x: p.facing > 0 ? p.x + p.w : p.x - 6, y: p.y + (p.ducking ? 4 : 8), w: 6, h: 6, vx: p.facing * 225, vy: 40, life: 2.2, ice: false });
  } else if (p.power === 4 && inputTimers.fireBuffer > 0 && p.fireCooldown <= 0 && game.fireballs.length < 2) {
    inputTimers.fireBuffer = 0; p.fireCooldown = 0.26; AudioSys.sfx.iceball();
    game.fireballs.push({ x: p.facing > 0 ? p.x + p.w : p.x - 6, y: p.y + (p.ducking ? 4 : 8), w: 6, h: 6, vx: p.facing * 192, vy: 32, life: 2.3, ice: true });
  } else if (p.power === 5 && inputTimers.fireBuffer > 0 && p.fireCooldown <= 0 && game.fireballs.length < 2) {
    // SMB3 Hammer Suit: throws high-arc piercing hammers that smash armored foes, Boos, Thwomps & Bowser!
    inputTimers.fireBuffer = 0; p.fireCooldown = 0.28; AudioSys.sfx.hammerThrow();
    game.fireballs.push({
      x: p.facing > 0 ? p.x + p.w : p.x - 8, y: p.y + 4, w: 10, h: 10,
      vx: p.facing * 112, vy: -228, life: 2.4, ice: false, hammer: true, rot: 0,
    });
  } else if (hasTail && inputTimers.fireBuffer > 0 && p.tailCooldown <= 0 && !p.ducking) {
    // SMB3 Raccoon Tail Whip! Knocks out adjacent enemies, kicks shells/ice blocks, and hits side bricks/blocks!
    inputTimers.fireBuffer = 0;
    p.tailTimer = 0.24;
    p.tailCooldown = 0.30;
    AudioSys.sfx.tail();
    spawnParticles(p.x + (p.facing > 0 ? p.w + 6 : -6), p.y + p.h - 8, '#FDE68A', 5, 55);
    const sideC = p.facing > 0 ? Math.floor((p.x + p.w + 9) / TILE) : Math.floor((p.x - 9) / TILE);
    const sideR = Math.floor((p.y + p.h - 7) / TILE);
    const sideCh = getTile(sideC, sideR);
    if (sideCh === 'B' || sideCh === '?' || sideCh === 'M' || sideCh === 'S' || sideCh === '1' || sideCh === 'C' || sideCh === 'V') {
      hitBlockFromBelow(sideC, sideR, true);
    }
    const tx = p.x - 11, ty = p.y + 5, tw = p.w + 22, th = p.h - 5;
    if (!game.inBonusRoom) {
      for (const e of game.enemies) {
        if (e.dead || e.type === 'boss' || e.type === 'thwomp' || e.type === 'boo' || (e.type === 'plant' && e.phase === 'hidden')) continue;
        if (aabbRect(e, tx, ty, tw, th)) {
          if ((e.type === 'koopa' || e.type === 'buzzy') && e.state === 'shell') {
            e.state = 'slide'; e.vx = p.facing * 200; e.kickGrace = 0.2; AudioSys.sfx.kick(); addScore(200, e.x + 7, e.y);
          } else if (e.type === 'drybones' && e.state === 'walk') {
            e.state = 'crumbled'; e.vx = 0; e.crumbleTimer = 3.6; AudioSys.sfx.boneCrumble(); addScore(200, e.x + 7, e.y);
            spawnParticles(e.x + 7, e.y + 12, '#F8FAFC', 6, 65);
          } else if (e.type === 'bobomb') {
            e.state = 'lit'; e.vx = p.facing * 180; e.fuseTimer = Math.min(e.fuseTimer || 2.0, 1.6); e.kickGrace = 0.2; AudioSys.sfx.kick(); addScore(200, e.x + 7, e.y);
          } else if (e.type === 'pokey') {
            shrinkOrDefeatPokey(e);
          } else {
            const pts = e.type === 'hammerbro' ? 1000 : (e.type === 'lakitu' ? 800 : 200);
            if (e.type === 'lakitu') game.lakituRespawnTimer = 7.5;
            flipEnemy(e, pts);
          }
        }
      }
      for (const b of game.bullets) {
        if (!b.dead && aabbRect(b, tx, ty, tw, th)) {
          b.dead = true; b.vy = -120; AudioSys.sfx.kick(); addScore(200, b.x + 7, b.y);
          spawnParticles(b.x + 7, b.y + 6, '#FDE68A', 5, 60);
        }
      }
      for (const ib of game.iceBlocks) {
        if (!ib.sliding && aabbRect(ib, tx, ty, tw, th)) {
          ib.sliding = true; ib.vx = p.facing * 215; ib.kickGrace = 0.22; AudioSys.sfx.kick();
        }
      }
    }
  }

  // Real ducking hitbox (14px crouched vs 24px standing) with overhead ceiling clearance check
  if (p.power > 0) {
    const wantsDuck = p.onGround && keys.down;
    if (wantsDuck && !p.ducking) {
      p.y += (p.h - 14);
      p.h = 14;
      p.ducking = true;
    } else if (!wantsDuck && p.ducking) {
      if (canStandHeight(p, 24)) {
        p.y -= (24 - p.h);
        p.h = 24;
        p.ducking = false;
      }
    }
  } else {
    p.ducking = false;
  }

  const running = keys.run || p.starTimer > 0;
  const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  p.skidding = false;

  if (underwater) {
    p.spinning = false; p.wallSlideDir = 0; p.groundPound = false; p.gpHang = 0;
    if (p.power === 6) {
      // SMB3 Frog Suit: effortless turbo 8-directional underwater swimming!
      const fSpd = running ? 156 : 132;
      if (moveDir !== 0) { p.vx = moveDir * fSpd; p.facing = moveDir; }
      else p.vx *= 0.82;
      const vDir = (keys.down ? 1 : 0) - (keys.jump ? 1 : 0);
      if (vDir !== 0) { p.vy = vDir * 128; }
      else p.vy *= 0.80;
      if (moveDir !== 0 || vDir !== 0) {
        p.swimAnimTimer = Math.max(p.swimAnimTimer, 0.18);
      }
      if (inputTimers.jumpBuffer > 0) {
        inputTimers.jumpBuffer = 0;
        p.swimAnimTimer = 0.34;
        AudioSys.sfx.swim();
        game.particles.push({ x: p.x + (p.facing > 0 ? 11 : 1), y: p.y + 4, vx: p.facing * 6, vy: -34, size: 4, color: '#E0F2FE', life: 0.85, grav: -10, bubble: true, wobble: Math.random() * 6 });
      }
      p.bubbleTimer = (p.bubbleTimer === undefined ? 0.8 : p.bubbleTimer) - dt;
      if (p.bubbleTimer <= 0) {
        p.bubbleTimer = (moveDir !== 0 || vDir !== 0) ? (0.45 + Math.random() * 0.35) : (1.1 + Math.random() * 0.6);
        game.particles.push({ x: p.x + (p.facing > 0 ? 10 : 2), y: p.y + 5, vx: 0, vy: -28, size: 3, color: '#BAE6FD', life: 1.0, grav: -8, bubble: true, wobble: Math.random() * 6 });
      }
    } else {
      // Authentic 1985 NES Underwater Swimming Physics + Trench Whirlpool Suction!
      const maxSpeed = p.onGround ? 70 : (running ? 98 : 82);
      const accel = p.onGround ? 300 : 250;
      const friction = p.onGround ? 380 : 105;
      if (moveDir !== 0 && !p.ducking) {
        p.vx += moveDir * accel * dt;
        p.facing = moveDir;
      } else {
        if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * friction * dt;
      }
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));

      if (inputTimers.jumpBuffer > 0) {
        p.vy = -126;
        p.onGround = false;
        inputTimers.jumpBuffer = 0;
        p.swimAnimTimer = 0.36;
        AudioSys.sfx.swim();
        game.particles.push({ x: p.x + (p.facing > 0 ? 11 : 1), y: p.y + 4, vx: p.facing * 5, vy: -34, size: 4, color: '#E0F2FE', life: 0.85, grav: -10, bubble: true, wobble: Math.random() * 6 });
      }
      p.bubbleTimer = (p.bubbleTimer === undefined ? 0.9 : p.bubbleTimer) - dt;
      if (p.bubbleTimer <= 0) {
        p.bubbleTimer = 1.1 + Math.random() * 0.7;
        game.particles.push({ x: p.x + (p.facing > 0 ? 10 : 2), y: p.y + 5, vx: 0, vy: -26, size: 3, color: '#BAE6FD', life: 1.05, grav: -8, bubble: true, wobble: Math.random() * 6 });
      }
      p.vy = Math.min(92, p.vy + 145 * dt);
    }
    if (!game.inBonusRoom && game.level.whirlpools) {
      const pcx = p.x + p.w / 2;
      for (const wp of game.level.whirlpools) {
        if (pcx >= wp.c0 * TILE && pcx <= (wp.c1 + 1) * TILE) {
          p.vy = Math.min(134, p.vy + (p.power === 6 ? 45 : 115) * dt);
          break;
        }
      }
    }
  } else {
    const extraMoves = isExtraPowerupsEnabled();
    const maxSpeed = running ? 162 : 108;
    const accel = p.onGround ? (running ? 560 : 440) : 340;
    const friction = p.onGround ? 540 : 90;

    if (p.statueTimer > 0) {
      p.vx = 0;
      p.vy = Math.min(380, p.vy + 820 * dt);
      p.pMeter = 0;
    } else if (p.groundPound) {
      p.vx = 0;
      if (p.gpHang > 0) {
        p.gpHang -= dt;
        p.vy = 0;
      } else {
        p.vy = 365;
      }
    } else {
      if (moveDir !== 0 && !p.ducking) {
        if (p.onGround && p.vx !== 0 && Math.sign(p.vx) !== moveDir) { p.skidding = Math.abs(p.vx) > 55; p.vx += moveDir * accel * 2.1 * dt; }
        else p.vx += moveDir * accel * dt;
        p.facing = moveDir;
      } else {
        if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * friction * dt;
      }
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));

      // SMB3 Raccoon / Tanooki P-Meter sprint build-up
      if (hasTail) {
        if (p.onGround && running && Math.abs(p.vx) >= 132) p.pMeter = Math.min(1, (p.pMeter || 0) + dt * 0.82);
        else if (p.flyTimer > 0) p.pMeter = Math.max(0, p.flyTimer / 3.2);
        else p.pMeter = Math.max(0, (p.pMeter || 0) - dt * 0.52);
      } else {
        p.pMeter = 0;
      }

      if (p.onGround) { p.coyoteTimer = 0.095; p.stompCombo = 0; p.flyTimer = 0; p.spinning = false; p.wallSlideDir = 0; }
      else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

      // NSMB Wall-Slide detection when pressing into a solid vertical wall while falling!
      p.wallSlideDir = 0;
      if (extraMoves && !p.onGround && !p.ridingYoshi && p.vy > 10 && moveDir !== 0) {
        const wallC = moveDir > 0 ? Math.floor((p.x + p.w + 1) / TILE) : Math.floor((p.x - 1) / TILE);
        const midR = Math.floor((p.y + p.h * 0.5) / TILE);
        if (isSolidTile(getTile(wallC, midR))) {
          p.wallSlideDir = moveDir;
          if (p.vy > 72) p.vy = 72;
          if (Math.random() < 0.28) spawnParticles(moveDir > 0 ? p.x + p.w : p.x, p.y + p.h * 0.4, '#E2E8F0', 1, 24);
        }
      }

      // 1. SMW Spin Jump (C key OR Down+Jump on ground!)
      const wantsSpin = extraMoves && (inputTimers.spinBuffer > 0 || (inputTimers.jumpBuffer > 0 && keys.down));
      if (wantsSpin && p.coyoteTimer > 0) {
        if (p.ducking && p.power > 0 && canStandHeight(p, 24)) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
        p.vy = -(236 + Math.min(16, Math.abs(p.vx) * 0.1));
        p.onGround = false; p.coyoteTimer = 0; p.spinning = true;
        inputTimers.jumpBuffer = 0; inputTimers.spinBuffer = 0;
        AudioSys.sfx.spinJump();
        spawnParticles(p.x + 6, p.y + p.h, '#FDE047', 6, 55);
      } else if (inputTimers.jumpBuffer > 0 && p.wallSlideDir !== 0) {
        // 2. NSMB Wall-Jump!
        const kickDir = -p.wallSlideDir;
        p.vx = kickDir * 165;
        p.vy = -252;
        p.facing = kickDir;
        p.wallSlideDir = 0;
        p.spinning = false;
        inputTimers.jumpBuffer = 0;
        AudioSys.sfx.jump(p.power > 0);
        spawnParticles(p.x + (kickDir > 0 ? 0 : p.w), p.y + p.h * 0.5, '#FFFFFF', 6, 65);
      } else if (inputTimers.jumpBuffer > 0 && p.coyoteTimer > 0) {
        const pBoost = (hasTail && p.pMeter >= 0.96);
        const frogBoost = (p.power === 6) ? 268 : 242;
        p.vy = -(pBoost ? 270 : (frogBoost + Math.min(18, Math.abs(p.vx) * 0.11)));
        p.onGround = false; p.coyoteTimer = 0; inputTimers.jumpBuffer = 0; p.spinning = false;
        if (pBoost) {
          p.flyTimer = 3.2;
          p.flutterTimer = 0.25;
          game.popups.push({ x: p.x + 6, y: p.y - 10, text: '★ P-FLY!', timer: 0.9, vy: -20, color: '#FFD54F' });
        }
        AudioSys.sfx.jump(p.power > 0);
        spawnParticles(p.x + 6, p.y + p.h, 'rgba(255,255,255,0.75)', 4, 40);
      } else if (hasTail && !p.onGround) {
        // Raccoon / Tanooki Mario Mid-Air Flap (P-Flight) or Slow-Fall Hover!
        if (p.flyTimer > 0 && inputTimers.jumpBuffer > 0) {
          p.vy = -168;
          p.flutterTimer = 0.22;
          inputTimers.jumpBuffer = 0;
          AudioSys.sfx.tail();
          spawnParticles(p.x + 6, p.y + p.h, '#FDE68A', 3, 35);
        } else if ((keys.jump || inputTimers.jumpBuffer > 0) && p.vy > 22) {
          p.vy = Math.min(p.vy, 38);
          p.flutterTimer = 0.16;
          if (inputTimers.jumpBuffer > 0) { AudioSys.sfx.tail(); inputTimers.jumpBuffer = 0; }
        }
      } else if (p.ridingYoshi && !p.onGround && keys.jump && p.vy > 32 && (p.yoshiFlutter || 0) < 0.36) {
        // Classic Yoshi Mid-Air Flutter Kick!
        p.yoshiFlutter = (p.yoshiFlutter || 0) + dt;
        p.vy = 28;
      }

      // 3. NSMB Mid-Air Ground Pound (tap Down while airborne!)
      if (extraMoves && !p.onGround && !p.ridingYoshi && inputTimers.downBuffer > 0 && p.vy > -115 && p.y < 10.5 * TILE) {
        p.groundPound = true;
        p.gpHang = 0.13;
        p.spinning = false;
        p.vx = 0; p.vy = 0;
        inputTimers.downBuffer = 0;
        AudioSys.sfx.spinJump();
      }

      p.vy = Math.min(360, p.vy + ((p.vy < 0 && keys.jump) ? 360 : 720) * dt);
      if (hasTail && p.flutterTimer > 0 && p.vy > 38) p.vy = 38;
    }
  }

  const area = activeArea();
  const maxX = area.width * TILE - p.w - 2;
  const resolveHoriz = (dx) => {
    if (dx === 0) return;
    p.x += dx;
    if (p.x < 2) { p.x = 2; p.vx = 0; }
    if (p.x > maxX) { p.x = maxX; p.vx = 0; }
    const topR = Math.floor((p.y + 1) / TILE), botR = Math.floor((p.y + p.h - 0.01) / TILE);
    if (dx > 0) {
      const rightC = Math.floor((p.x + p.w - 0.01) / TILE);
      for (let r = topR; r <= botR; r++) if (isSolidTile(getTile(rightC, r))) { p.x = rightC * TILE - p.w; p.vx = 0; break; }
    } else {
      const leftC = Math.floor(p.x / TILE);
      for (let r = topR; r <= botR; r++) if (isSolidTile(getTile(leftC, r))) { p.x = (leftC + 1) * TILE; p.vx = 0; break; }
    }
  };
  resolveHoriz(p.vx * dt);

  const prevBottom = p.y + p.h, prevTop = p.y;
  const wasOnGround = p.onGround;
  p.y += p.vy * dt; p.onGround = false;
  if (underwater && p.y < 14) { p.y = 14; if (p.vy < 0) p.vy = 0; }
  else if (!underwater && p.y < -14) { p.y = -14; if (p.vy < 0) p.vy = 0; }
  const leftC = Math.floor((p.x + 1) / TILE), rightC = Math.floor((p.x + p.w - 1.01) / TILE);

  if (p.vy >= 0) {
    // Springboards (classic NES high-bounce red coil springs!)
    let bouncedSpring = false;
    if (!game.inBonusRoom && game.level.springs && game.level.springs.length > 0) {
      for (const sp of game.level.springs) {
        const sx = sp.col * TILE, syBase = sp.groundRow * TILE, syTop = syBase - 22;
        if (p.x + p.w > sx + 1 && p.x < sx + 15 && prevBottom <= syTop + 10 && p.y + p.h >= syTop) {
          p.y = syTop - p.h;
          p.vy = (keys.jump || inputTimers.jumpBuffer > 0) ? -365 : -255;
          p.onGround = false; p.coyoteTimer = 0; inputTimers.jumpBuffer = 0; p.groundPound = false;
          sp.comp = 1.0;
          AudioSys.sfx.spring();
          spawnParticles(sx + 8, syTop + 2, '#FFD54F', 6, 65);
          bouncedSpring = true;
          break;
        }
      }
    }
    if (!bouncedSpring) {
      const footR = Math.floor((p.y + p.h - 0.01) / TILE);
      for (let c = leftC; c <= rightC; c++) {
        const ch = getTile(c, footR), tileTop = footR * TILE;
        if (isSolidTile(ch) || (ch === '=' && prevBottom <= tileTop + 3)) {
          if (p.groundPound && ch === 'B') {
            // Ground Pound smashes right through bricks!
            setTile(c, footR, '.'); AudioSys.sfx.breakBrick(); spawnBrickDebris(c, footR); addScore(50);
            game.shakeTimer = 0.14;
            continue;
          }
          if (p.spinning && p.power > 0 && ch === 'B') {
            // SMW Spin Jump breaks brick below and bounces Mario up!
            setTile(c, footR, '.'); AudioSys.sfx.breakBrick(); spawnBrickDebris(c, footR); addScore(50);
            p.y = tileTop - p.h; p.vy = -170; p.onGround = false;
            break;
          }
          p.y = tileTop - p.h; p.vy = 0; p.onGround = true;
          if (p.groundPound) {
            p.groundPound = false;
            AudioSys.sfx.groundPound(); game.shakeTimer = 0.15;
            spawnParticles(p.x + 6, p.y + p.h, '#E2E8F0', 10, 85);
            if (!game.inBonusRoom) {
              for (const e of game.enemies) {
                if (e.dead || e.type === 'boss' || e.type === 'thwomp' || e.type === 'boo') continue;
                if (Math.hypot((e.x + e.w / 2) - (p.x + p.w / 2), (e.y + e.h / 2) - (p.y + p.h)) < 28) flipEnemy(e, 200);
              }
            }
          }
          break;
        }
      }
      // Stand safely on top of frozen Ice Blocks (Ice Mario stepping stones!)
      if (!p.onGround && !game.inBonusRoom && game.iceBlocks && game.iceBlocks.length > 0) {
        for (const ib of game.iceBlocks) {
          if (!ib.sliding && p.x + p.w > ib.x + 1 && p.x < ib.x + ib.w - 1 && prevBottom <= ib.y + 5 && p.y + p.h >= ib.y) {
            p.y = ib.y - p.h; p.vy = 0; p.onGround = true; break;
          }
        }
      }
      if (area.platforms) {
        for (const pl of area.platforms) {
          const dyPl = Math.max(0, pl.y - pl.prevY);
          const snapTol = wasOnGround ? (dyPl + 3) : 0;
          if (p.x + p.w > pl.x + 1 && p.x < pl.x + pl.w - 1 && prevBottom <= pl.prevY + 4 && p.y + p.h >= pl.y - snapTol) {
            p.y = pl.y - p.h;
            p.vy = 0;
            p.onGround = true;
            if (pl.kind === 'fall' || pl.kind === 'cloud_ride') pl.triggered = true;
            const dxPl = pl.x - pl.prevX;
            if (dxPl !== 0) resolveHoriz(dxPl);
            break;
          }
        }
      }
      if (!game.inBonusRoom) {
        if (!p.onGround && game.level.pulleys) {
          for (const pu of game.level.pulleys) {
            const sides = [
              { id: 'A', x: pu.xA, y: pu.yA, prevY: pu.prevYA },
              { id: 'B', x: pu.xB, y: pu.yB, prevY: pu.prevYB },
            ];
            let landed = false;
            for (const s of sides) {
              const dyPu = Math.max(0, s.y - s.prevY);
              const snapTol = wasOnGround ? (dyPu + 4) : 0;
              if (p.x + p.w > s.x + 1 && p.x < s.x + pu.w - 1 && prevBottom <= s.prevY + 5 && p.y + p.h >= s.y - snapTol) {
                p.y = s.y - p.h;
                p.vy = 0;
                p.onGround = true;
                pu.rider = s.id;
                landed = true;
                break;
              }
            }
            if (landed) break;
          }
        }
      }
    }
  } else if (p.vy < 0) {
    const headR = Math.floor(p.y / TILE), hitCols = [];
    for (let c = leftC; c <= rightC; c++) {
      const ch = getTile(c, headR);
      if (isSolidTile(ch) || (isHiddenBlock(ch) && prevTop >= (headR + 1) * TILE - 3)) hitCols.push(c);
    }
    if (hitCols.length > 0) {
      let nudged = false;
      if (hitCols.length === 1 && !isHiddenBlock(getTile(hitCols[0], headR))) {
        const c = hitCols[0], bL = c * TILE, bR = (c + 1) * TILE;
        if (p.x + p.w - bL <= 4 && !isSolidTile(getTile(c - 1, headR))) { p.x = bL - p.w - 0.2; nudged = true; }
        else if (bR - p.x <= 4 && !isSolidTile(getTile(c + 1, headR))) { p.x = bR + 0.2; nudged = true; }
      }
      if (!nudged) {
        const cx = p.x + p.w / 2;
        let bestC = hitCols[0], bestD = Infinity;
        for (const c of hitCols) { const d = Math.abs(c * TILE + 8 - cx); if (d < bestD) { bestD = d; bestC = c; } }
        p.y = (headR + 1) * TILE; p.vy = 18; hitBlockFromBelow(bestC, headR);
      }
    }
  }

  let inQuicksand = false;
  const pL = Math.floor(p.x / TILE), pR = Math.floor((p.x + p.w - 0.01) / TILE), pT = Math.floor(p.y / TILE), pB = Math.floor((p.y + p.h - 0.01) / TILE);
  for (let r = pT; r <= pB; r++) for (let c = pL; c <= pR; c++) {
    const ch = getTile(c, r);
    if (ch === 'o') { setTile(c, r, '.'); addCoin(c * TILE + 8, r * TILE + 4); spawnParticles(c * TILE + 8, r * TILE + 8, '#FFD54F', 5, 60); }
    else if (ch === 'L') { killPlayer(); return; }
    else if (ch === 'q') { inQuicksand = true; }
  }
  if (inQuicksand) {
    // Classic SMB3 Desert Quicksand: drags Mario gently down & slows walking, tap Jump to hop out!
    p.vx *= 0.72;
    if (p.vy > 24) p.vy = 24;
    p.coyoteTimer = 0.1;
    if (inputTimers.jumpBuffer > 0) {
      p.vy = -195;
      p.onGround = false;
      p.coyoteTimer = 0;
      inputTimers.jumpBuffer = 0;
      AudioSys.sfx.jump(p.power > 0);
      spawnParticles(p.x + 6, p.y + p.h, '#FDE68A', 5, 50);
    }
  }

  if (p.y > VIEW_H + 24) {
    if (game.inBonusRoom && game.bonusRoom && game.bonusRoom.isCloudHeaven) {
      // Drop safely from Cloud Heaven back into main world ahead of the vine!
      const retCol = game.bonusRoom.returnCol || 140;
      game.inBonusRoom = false;
      game.bonusRoom = null;
      p.x = retCol * TILE;
      p.y = -14;
      p.vx = 35; p.vy = 24; p.onGround = false;
      game.camX = Math.max(0, Math.min(game.level.width * TILE - viewport.w, p.x - viewport.w * 0.36));
      AudioSys.startMusic(desiredTrack(game.level.theme));
      return;
    }
    killPlayer();
    return;
  }
  if (p.onGround && Math.abs(p.vx) > 8) p.animTimer += dt * (3.2 + Math.abs(p.vx) * 0.068);
  else if (underwater && !p.onGround) {
    const swimSpeed = (p.swimAnimTimer > 0)
      ? 10.5
      : ((Math.abs(p.vx) > 18 || Math.abs(p.vy) > 18) ? 7.2 : 4.2);
    p.animTimer += dt * swimSpeed;
  }
  else p.animTimer = 0;
}

export function updatePSwitch(dt) {
  if (game.pSwitchTimer <= 0) return;
  game.pSwitchTimer = Math.max(0, game.pSwitchTimer - dt);
  game.pSwitchTickAccum = (game.pSwitchTickAccum || 0) + dt;
  const interval = game.pSwitchTimer <= 2.4 ? 0.22 : 0.44;
  if (game.pSwitchTickAccum >= interval) {
    game.pSwitchTickAccum = 0;
    AudioSys.sfx.pTick(game.pSwitchTimer <= 2.4);
  }
  if (game.pSwitchTimer <= 0) {
    restorePSwitch();
  }
}

export function updateItems(dt) {
  const p = game.player;
  const inBonus = !!game.inBonusRoom;
  const setPlayerPowerSafe = (targetPower, replaceExisting = false) => {
    const oldPower = p.power;
    if (oldPower === 0) {
      if (canStandHeight(p, 24)) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
      else { p.ducking = true; }
      p.growTimer = 0.42;
    }
    const nextPower = replaceExisting ? targetPower : Math.max(oldPower, targetPower);
    if (isExtraPowerupsEnabled()) {
      if (oldPower > 0 && nextPower !== oldPower) {
        storeReserveItem(powerToReserveKey(oldPower));
      } else if (oldPower > 0 && nextPower === oldPower) {
        storeReserveItem(powerToReserveKey(targetPower));
      }
    }
    p.power = nextPower;
    if (p.power !== 3) { p.tailTimer = 0; p.flyTimer = 0; p.pMeter = 0; p.flutterTimer = 0; }
    uiHooks.updateHud();
  };

  for (let i = game.items.length - 1; i >= 0; i--) {
    const it = game.items[i];
    if (!!it.inBonus !== inBonus) continue;
    if (it.emerging) { it.y -= 24 * dt; if (it.y <= it.targetY) { it.y = it.targetY; it.emerging = false; } continue; }

    if (it.type === 'pswitch') {
      if (it.pressed) {
        it.removeTimer -= dt;
        if (it.removeTimer <= 0) game.items.splice(i, 1);
        continue;
      }
      // Gentle gravity so P-Switches stay seated on ground/bricks
      it.vy = Math.min(280, (it.vy || 0) + 580 * dt);
      it.y += it.vy * dt;
      const fR = Math.floor((it.y + it.h) / TILE), cM = Math.floor((it.x + 7) / TILE);
      if (it.vy >= 0 && (isSolidTile(getTile(cM, fR)) || getTile(cM, fR) === '=')) {
        it.y = fR * TILE - it.h; it.vy = 0;
      }
      if (aabb(p, it)) {
        // Forgiving stomp activation (from above or running directly over it)
        if (p.vy >= -20 && (p.y + p.h) <= it.y + 11) {
          p.vy = -140; p.onGround = false;
        }
        triggerPSwitch(it);
      }
      continue;
    }

    if (it.fromReserve) {
      // Classic SMW Reserve Item parachute float straight down from top of screen
      it.y += 44 * dt;
      if (it.y > VIEW_H + 24) { game.items.splice(i, 1); continue; }
    } else if (it.type === 'leaf') {
      // Authentic SMB3 Super Leaf upward pop -> slow pendulum sine flutter!
      it.leafAge = (it.leafAge || 0) + dt;
      if (it.vy < 0) {
        it.vy = Math.min(24, it.vy + 420 * dt);
        it.y += it.vy * dt;
      } else {
        it.vx = Math.cos(it.leafAge * 4.4) * 52;
        it.x += it.vx * dt;
        it.y += 28 * dt;
      }
    } else if (it.type !== 'flower' && it.type !== 'ice') {
      it.vy = Math.min(320, it.vy + 620 * dt); it.x += it.vx * dt;
      if (isSolidTile(getTile(it.vx > 0 ? Math.floor((it.x + it.w) / TILE) : Math.floor(it.x / TILE), Math.floor((it.y + 7) / TILE)))) it.vx = -it.vx;
      it.y += it.vy * dt;
      const fR = Math.floor((it.y + it.h) / TILE), c1 = Math.floor((it.x + 2) / TILE), c2 = Math.floor((it.x + it.w - 2) / TILE);
      if (it.vy > 0 && (isSolidTile(getTile(c1, fR)) || isSolidTile(getTile(c2, fR)) || getTile(c1, fR) === '=' || getTile(c2, fR) === '=')) {
        it.y = fR * TILE - it.h; it.vy = it.type === 'star' ? -225 : 0;
      }
    }
    if (it.y > VIEW_H + 32) { game.items.splice(i, 1); continue; }
    if (aabb(p, it)) {
      if (it.type === 'mushroom') {
        if (p.power > 0 && isExtraPowerupsEnabled()) storeReserveItem('mushroom');
        setPlayerPowerSafe(1, false);
        AudioSys.sfx.powerUp(); addScore(1000, it.x + 7, it.y, 'SUPER!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#FF5252', 10, 90);
      } else if (it.type === 'flower') {
        setPlayerPowerSafe(2, true);
        AudioSys.sfx.powerUp(); addScore(1000, it.x + 7, it.y, 'FIRE!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#FFAB40', 12, 95);
      } else if (it.type === 'leaf') {
        setPlayerPowerSafe(3, true);
        AudioSys.sfx.leafTransform(); addScore(1000, it.x + 7, it.y, 'RACCOON!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#F59E0B', 14, 95);
      } else if (it.type === 'ice') {
        setPlayerPowerSafe(4, true);
        AudioSys.sfx.freeze(); addScore(1000, it.x + 7, it.y, 'ICE!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#38BDF8', 14, 95);
      } else if (it.type === 'hammer_suit') {
        setPlayerPowerSafe(5, true);
        AudioSys.sfx.powerUp(); addScore(1000, it.x + 7, it.y, 'HAMMER SUIT!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#94A3B8', 14, 95);
      } else if (it.type === 'frog_suit') {
        setPlayerPowerSafe(6, true);
        AudioSys.sfx.powerUp(); addScore(1000, it.x + 7, it.y, 'FROG SUIT!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#22C55E', 14, 95);
      } else if (it.type === 'tanooki_suit') {
        setPlayerPowerSafe(7, true);
        AudioSys.sfx.leafTransform(); addScore(1000, it.x + 7, it.y, 'TANOOKI!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#B45309', 14, 95);
      } else if (it.type === 'star') {
        p.starTimer = 10.5; AudioSys.sfx.powerUp(); AudioSys.startMusic('star');
        addScore(1000, it.x + 7, it.y, 'STAR!');
        spawnParticles(p.x + 6, p.y + p.h / 2, '#FFD54F', 14, 110);
      } else if (it.type === 'oneup') {
        game.lives++; AudioSys.sfx.oneUp();
        game.popups.push({ x: it.x + 7, y: it.y, text: '1-UP!', timer: 1.1, vy: -24, color: '#69F0AE' });
        spawnParticles(it.x + 7, it.y + 7, '#69F0AE', 10, 85);
      }
      game.items.splice(i, 1);
    }
  }
}

export function updateYoshis(dt) {
  const p = game.player;
  if (!game.yoshis || game.yoshis.length === 0) return;
  for (let i = game.yoshis.length - 1; i >= 0; i--) {
    const y = game.yoshis[i];
    if (y.state === 'egg') {
      y.vy = Math.min(280, (y.vy || 0) + 560 * dt);
      y.y += y.vy * dt;
      const fR = Math.floor((y.y + y.h) / TILE);
      const cM = Math.floor((y.x + y.w / 2) / TILE);
      if (y.vy >= 0 && (isSolidTile(getTile(cM, fR)) || getTile(cM, fR) === '=')) {
        y.y = fR * TILE - y.h; y.vy = 0; y.onGround = true;
      }
      y.hatchTimer -= dt;
      if (y.hatchTimer <= 0) {
        y.state = 'idle';
        AudioSys.sfx.yoshiMount();
        spawnParticles(y.x + 9, y.y + 9, '#FFFFFF', 8, 85);
        spawnParticles(y.x + 9, y.y + 9, '#4ADE80', 8, 70);
        game.popups.push({ x: y.x + 9, y: y.y - 6, text: 'YOSHI!', timer: 1.0, vy: -22, color: '#4ADE80' });
      }
      continue;
    }

    y.vy = Math.min(320, (y.vy || 0) + 640 * dt);
    y.x += (y.vx || 0) * dt;
    if (y.vx !== 0) {
      y.facing = y.vx > 0 ? 1 : -1;
      const edgeC = y.vx > 0 ? Math.floor((y.x + y.w) / TILE) : Math.floor(y.x / TILE);
      let hitWall = false;
      for (let r = Math.floor((y.y + 2) / TILE); r <= Math.floor((y.y + y.h - 2) / TILE); r++) {
        if (isSolidTile(getTile(edgeC, r))) { hitWall = true; break; }
      }
      if (hitWall) { y.x = y.vx > 0 ? edgeC * TILE - y.w : (edgeC + 1) * TILE; y.vx = -y.vx; }
    }
    y.y += y.vy * dt; y.onGround = false;
    const fR = Math.floor((y.y + y.h) / TILE);
    const cL = Math.floor((y.x + 2) / TILE), cR = Math.floor((y.x + y.w - 2) / TILE);
    if (y.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
      y.y = fR * TILE - y.h; y.vy = 0; y.onGround = true;
    }
    if (y.state === 'flee' && y.onGround) {
      const aheadCh = getTile(y.vx > 0 ? Math.floor((y.x + y.w + 2) / TILE) : Math.floor((y.x - 2) / TILE), Math.floor((y.y + y.h + 2) / TILE));
      if (!isSolidTile(aheadCh) && aheadCh !== '=') y.vx = -y.vx;
    }
    if (y.y > VIEW_H + 36) { game.yoshis.splice(i, 1); continue; }

    // Mount Yoshi when Mario touches a hatched Yoshi!
    if (!p.ridingYoshi && (p.yoshiMountGrace || 0) <= 0 && aabb(p, y)) {
      p.ridingYoshi = true;
      p.yoshiMouthFire = false;
      p.yoshiFlutter = 0;
      AudioSys.sfx.yoshiMount();
      spawnParticles(y.x + 9, y.y + 9, '#4ADE80', 10, 75);
      addScore(500, y.x + 9, y.y - 6, 'YOSHI!');
      game.yoshis.splice(i, 1);
    }
  }
}

export function updateIceBlocks(dt) {
  const p = game.player;
  if (!game.iceBlocks || game.iceBlocks.length === 0) return;
  for (let i = game.iceBlocks.length - 1; i >= 0; i--) {
    const ib = game.iceBlocks[i];
    ib.kickGrace = Math.max(0, (ib.kickGrace || 0) - dt);
    ib.timer -= dt;
    if (ib.timer <= 0) {
      AudioSys.sfx.shatter();
      spawnParticles(ib.x + 8, ib.y + 8, '#7DD3FC', 10, 95);
      spawnParticles(ib.x + 8, ib.y + 8, '#FFFFFF', 6, 70);
      game.iceBlocks.splice(i, 1);
      continue;
    }

    ib.vy = Math.min(340, (ib.vy || 0) + 650 * dt);
    ib.x += ib.vx * dt;

    // Horizontal wall collision: sliding ice blocks smash bricks & shatter cleanly!
    if (ib.sliding && ib.vx !== 0) {
      const edgeC = ib.vx > 0 ? Math.floor((ib.x + ib.w) / TILE) : Math.floor(ib.x / TILE);
      const midR = Math.floor((ib.y + 8) / TILE);
      const hitCh = getTile(edgeC, midR);
      if (isSolidTile(hitCh)) {
        if (hitCh === 'B' || hitCh === '?' || hitCh === 'M' || hitCh === 'S' || hitCh === '1' || hitCh === 'C') {
          hitBlockFromBelow(edgeC, midR, true);
        }
        AudioSys.sfx.shatter();
        spawnParticles(ib.x + 8, ib.y + 8, '#7DD3FC', 12, 110);
        spawnParticles(ib.x + 8, ib.y + 8, '#FFFFFF', 6, 85);
        game.iceBlocks.splice(i, 1);
        continue;
      }
    }

    ib.y += ib.vy * dt;
    const fR = Math.floor((ib.y + ib.h) / TILE), c1 = Math.floor((ib.x + 2) / TILE), c2 = Math.floor((ib.x + ib.w - 2) / TILE);
    if (ib.vy >= 0 && (isSolidTile(getTile(c1, fR)) || isSolidTile(getTile(c2, fR)) || getTile(c1, fR) === '=' || getTile(c2, fR) === '=')) {
      ib.y = fR * TILE - ib.h;
      ib.vy = 0;
    }

    if (ib.y > VIEW_H + 28 || ib.x < game.camX - 64 || ib.x > game.camX + viewport.w + 64) {
      game.iceBlocks.splice(i, 1);
      continue;
    }

    // Player kicking stationary Ice Block by walking into its side!
    if (!ib.sliding && ib.kickGrace <= 0 && aabb(p, ib) && (p.y + p.h) > ib.y + 5) {
      const dir = (p.x + p.w / 2 < ib.x + ib.w / 2) ? 1 : -1;
      ib.sliding = true;
      ib.vx = dir * 215;
      ib.kickGrace = 0.22;
      ib.timer = Math.max(ib.timer, 4.0);
      AudioSys.sfx.kick();
      addScore(200, ib.x + 8, ib.y, 'SLIDE!');
    }

    // Sliding Ice Block bowls through enemies with combo score!
    if (ib.sliding) {
      for (const e of game.enemies) {
        if (e.dead || e.type === 'boss' || e.type === 'thwomp' || (e.type === 'plant' && e.phase === 'hidden')) continue;
        if (aabb(ib, e)) {
          ib.combo = Math.min(4, (ib.combo || 0) + 1);
          const pts = [200, 400, 800, 1000, 2000][ib.combo];
          if (e.type === 'lakitu') game.lakituRespawnTimer = 7.5;
          flipEnemy(e, pts);
          spawnParticles(e.x + 7, e.y + 7, '#7DD3FC', 6, 80);
        }
      }
    }
  }
}

export function updateFireballs(dt) {
  for (let i = game.fireballs.length - 1; i >= 0; i--) {
    const fb = game.fireballs[i]; fb.life -= dt;
    if (fb.hammer) {
      fb.vy = Math.min(340, fb.vy + 620 * dt);
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      fb.rot = (fb.rot || 0) + dt * 15 * Math.sign(fb.vx || 1);
    } else {
      fb.vy = Math.min(280, fb.vy + (fb.ice ? 560 : 700) * dt); fb.x += fb.vx * dt;
      if (isSolidTile(getTile(fb.vx > 0 ? Math.floor((fb.x + fb.w) / TILE) : Math.floor(fb.x / TILE), Math.floor((fb.y + 3) / TILE)))) {
        spawnParticles(fb.x + 3, fb.y + 3, fb.ice ? '#7DD3FC' : '#FF7043', 5, 65); AudioSys.sfx.bump(); game.fireballs.splice(i, 1); continue;
      }
      fb.y += fb.vy * dt;
      const rF = Math.floor((fb.y + fb.h) / TILE), cM = Math.floor((fb.x + 3) / TILE);
      if (fb.vy > 0 && (isSolidTile(getTile(cM, rF)) || getTile(cM, rF) === '=')) { fb.y = rF * TILE - fb.h; fb.vy = fb.ice ? -145 : -165; }
    }
    if (fb.life <= 0 || fb.y > VIEW_H + 16 || fb.x < game.camX - 32 || fb.x > game.camX + viewport.w + 32) { game.fireballs.splice(i, 1); continue; }
    if (game.inBonusRoom) continue;
    let hit = false;
    for (const e of game.enemies) {
      if (e.dead || (e.type === 'plant' && e.phase === 'hidden')) continue;
      if (aabb(fb, e)) {
        hit = true;
        if (fb.hammer) {
          // SMB3 Hammer Suit pierces armored shells, Thwomps, Boos, Dry Bones, shrinks Pokeys & deals 2 damage to Bosses/Chuck!
          if (e.type === 'boss') {
            e.hp -= 2; e.hurtFlash = 0.25; AudioSys.sfx.kick(); spawnParticles(fb.x, fb.y, '#CBD5E1', 9, 85);
            if (e.hp <= 0) {
              if (e.falseBossType) {
                e.unmaskedType = e.falseBossType;
                game.popups.push({ x: e.x + 13, y: e.y - 12, text: 'FAKE BOWSER!', timer: 1.2, vy: -22, color: '#FFD54F' });
              }
              flipEnemy(e, 5000); AudioSys.sfx.bossCollapse();
            }
          } else if (e.type === 'pokey') {
            shrinkOrDefeatPokey(e);
          } else if (e.type === 'chuck') {
            e.hp = (e.hp || 3) - 2; e.hurtFlash = 0.3; AudioSys.sfx.kick(); spawnParticles(fb.x, fb.y, '#CBD5E1', 8, 80);
            if (e.hp <= 0) flipEnemy(e, 1000);
          } else {
            const pts = e.type === 'thwomp' || e.type === 'angry_sun' ? 1000 : 400;
            if (e.type === 'lakitu') game.lakituRespawnTimer = 7.5;
            flipEnemy(e, pts);
          }
          break;
        }
        if (fb.ice) {
          if (e.type === 'thwomp' || e.type === 'boo') {
            spawnParticles(fb.x + 3, fb.y + 3, '#BAE6FD', 6, 70);
            AudioSys.sfx.bump();
          } else if (e.type === 'pokey') {
            shrinkOrDefeatPokey(e);
          } else if (e.type === 'boss') {
            e.hp--; e.hurtFlash = 0.24; AudioSys.sfx.freeze(); spawnParticles(fb.x, fb.y, '#7DD3FC', 9, 85);
            if (e.hp <= 0) {
              if (e.falseBossType) {
                e.unmaskedType = e.falseBossType;
                game.popups.push({ x: e.x + 13, y: e.y - 12, text: 'FAKE BOWSER!', timer: 1.2, vy: -22, color: '#FFD54F' });
              }
              flipEnemy(e, 5000); AudioSys.sfx.bossCollapse();
            }
          } else if (e.type === 'angry_sun') {
            flipEnemy(e, 1000); AudioSys.sfx.freeze();
          } else {
            // Freeze enemy into a solid kickable/standable Ice Block! (Even freezes Buzzy Beetles & Dry Bones!)
            e.dead = true; e.flipped = false;
            if (e.type === 'lakitu') game.lakituRespawnTimer = 7.5;
            game.iceBlocks.push({
              x: Math.floor(e.x), y: Math.floor(e.y + e.h - 16), w: 16, h: 16,
              vx: 0, vy: 0, sliding: false, timer: 6.5, kickGrace: 0.12,
              enemyType: e.type, combo: 0,
            });
            AudioSys.sfx.freeze();
            addScore(200, e.x + 8, e.y, 'FREEZE!');
            spawnParticles(e.x + 8, e.y + 8, '#7DD3FC', 10, 85);
          }
        } else if (e.type === 'buzzy' || e.type === 'boo' || e.type === 'thwomp' || e.type === 'drybones' || e.type === 'angry_sun') {
          // Classic rule: Buzzy Beetles, Boos, Thwomps, Dry Bones & Angry Sun deflect fireballs!
          spawnParticles(fb.x + 3, fb.y + 3, '#93C5FD', 6, 70);
          AudioSys.sfx.bump();
        } else if (e.type === 'boss') {
          e.hp--; e.hurtFlash = 0.2; AudioSys.sfx.kick(); spawnParticles(fb.x, fb.y, '#FFAB40', 8, 80);
          if (e.hp <= 0) {
            if (e.falseBossType) {
              e.unmaskedType = e.falseBossType;
              game.popups.push({ x: e.x + 13, y: e.y - 12, text: 'FAKE BOWSER!', timer: 1.2, vy: -22, color: '#FFD54F' });
            }
            flipEnemy(e, 5000); AudioSys.sfx.bossCollapse();
          }
        } else if (e.type === 'pokey') {
          shrinkOrDefeatPokey(e);
        } else if (e.type === 'chuck') {
          e.hp = (e.hp || 3) - 1; e.hurtFlash = 0.25; AudioSys.sfx.kick(); spawnParticles(fb.x, fb.y, '#FFAB40', 7, 75);
          if (e.hp <= 0) flipEnemy(e, 1000);
          else addScore(100, e.x + 8, e.y - 6, `${e.hp} LEFT!`);
        } else {
          const pts = e.type === 'hammerbro' ? 1000 : (e.type === 'lakitu' ? 800 : 200);
          if (e.type === 'lakitu') game.lakituRespawnTimer = 7.5;
          flipEnemy(e, pts);
        }
        break;
      }
    }
    if (!hit && fb.hammer) {
      for (const b of game.bullets) {
        if (!b.dead && aabb(fb, b)) {
          hit = true; b.dead = true; b.vy = -120; AudioSys.sfx.kick(); addScore(200, b.x + 7, b.y);
          spawnParticles(b.x + 7, b.y + 6, '#CBD5E1', 6, 70);
          break;
        }
      }
    }
    if (hit) game.fireballs.splice(i, 1);
  }
}

export function updateBlastersAndBullets(dt) {
  const p = game.player;
  const diff = getDifficultyConfig();
  for (const bl of game.level.blasters) {
    const bx = bl.c * TILE, by = bl.r * TILE;
    if (bx < game.camX - 16 || bx > game.camX + viewport.w + 16) continue;
    bl.timer -= dt;
    if (bl.timer <= 0) {
      bl.timer = Math.max(1.1, (3.0 - game.loopCount * 0.35) * diff.dangerInterval);
      // Classic rule: Bill Blaster never fires if Mario stands right next to it!
      if (Math.abs((p.x + 6) - (bx + 8)) > 26) {
        const dir = p.x < bx ? -1 : 1;
        AudioSys.sfx.cannon();
        spawnParticles(bx + (dir > 0 ? 16 : 0), by + 8, '#E2E8F0', 5, 55);
        game.bullets.push({ x: bx + (dir > 0 ? 12 : -12), y: by + 1, w: 14, h: 12, vx: dir * (105 + game.loopCount * 14) * diff.speedMult, vy: 0, dead: false });
      }
    }
  }

  for (let i = game.bullets.length - 1; i >= 0; i--) {
    const b = game.bullets[i];
    if (b.dead) {
      b.vy += 580 * dt; b.y += b.vy * dt;
      if (b.y > VIEW_H + 30) game.bullets.splice(i, 1);
      continue;
    }
    b.x += b.vx * dt;
    if (b.x < game.camX - 48 || b.x > game.camX + viewport.w + 48) { game.bullets.splice(i, 1); continue; }
    if (aabb(p, b)) {
      if (p.starTimer > 0) { b.dead = true; b.vy = -120; AudioSys.sfx.kick(); addScore(200, b.x, b.y); continue; }
      if (p.statueTimer > 0) {
        if (p.vy > 40) { b.dead = true; b.vy = 60; AudioSys.sfx.stomp(); addScore(200, b.x + 7, b.y); }
        continue;
      }
      if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= b.y + 8) {
        p.vy = keys.jump ? -235 : -175; p.onGround = false;
        b.dead = true; b.vy = 60; AudioSys.sfx.stomp(); addScore(200, b.x + 7, b.y);
      } else {
        hurtPlayer();
      }
    }
  }
}

export function updateHammers(dt) {
  const p = game.player;
  for (let i = game.hammers.length - 1; i >= 0; i--) {
    const hm = game.hammers[i];
    hm.vy += 480 * dt;
    hm.x += hm.vx * dt;
    hm.y += hm.vy * dt;
    hm.rot += dt * 14;
    if (aabbRect(p, hm.x, hm.y, 9, 9)) hurtPlayer();
    if (hm.y > VIEW_H + 24) game.hammers.splice(i, 1);
  }
}

export function updateEnemies(dt) {
  const p = game.player;
  let livingLakitus = 0;
  for (let i = game.enemies.length - 1; i >= 0; i--) {
    const e = game.enemies[i];
    if (e.dead && e.flipped) { e.vy += 580 * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.y > VIEW_H + 40) game.enemies.splice(i, 1); continue; }
    if (e.dead && e.squishTimer > 0) { e.squishTimer -= dt; if (e.squishTimer <= 0) game.enemies.splice(i, 1); continue; }
    if (e.dead) { game.enemies.splice(i, 1); continue; }
    if (e.type === 'lakitu' && !e.dead) {
      livingLakitus++;
      if (livingLakitus > 1) { game.enemies.splice(i, 1); continue; }
    }
    if (!e.active) { if (e.x < game.camX + viewport.w + 48) e.active = true; else continue; }

    if (e.type === 'plant') {
      e.timer -= dt; const near = Math.abs((p.x + 6) - (e.x + 8)) < 26;
      if (e.phase === 'hidden') { e.y = e.baseY + 2; if (e.timer <= 0 && !near) { e.phase = 'rising'; e.timer = 0.65; } }
      else if (e.phase === 'rising') { e.y -= 32 * dt; if (e.y <= e.baseY - 22) { e.y = e.baseY - 22; e.phase = 'exposed'; e.timer = 1.5; } }
      else if (e.phase === 'exposed') { if (e.timer <= 0) { e.phase = 'lowering'; e.timer = 0.65; } }
      else if (e.phase === 'lowering') { e.y += 32 * dt; if (e.y >= e.baseY + 2) { e.y = e.baseY + 2; e.phase = 'hidden'; e.timer = 1.6; } }
      if (e.phase !== 'hidden' && aabbRect(p, e.x + 2, e.y + 2, e.w - 4, Math.max(4, e.baseY - e.y))) { if (p.starTimer > 0) flipEnemy(e, 200); else hurtPlayer(); }
      continue;
    }

    if (e.type === 'lakitu') {
      const stopCol = game.level.flagCol > 0 ? (game.level.flagCol - 14) * TILE : (game.level.width - 20) * TILE;
      const targetX = p.x < stopCol
        ? Math.max(game.camX + 20, Math.min(game.camX + viewport.w - 36, p.x + p.facing * 42))
        : stopCol - 64;
      const dx = targetX - e.x;
      e.vx += Math.max(-180, Math.min(180, dx * 3.2 - e.vx * 2.2)) * dt;
      e.vx = Math.max(-125, Math.min(125, e.vx));
      e.x += e.vx * dt;
      e.y = 26 + Math.sin(game.tick * 2.4) * 5;
      e.throwTimer -= dt;
      const onScreen = e.x >= game.camX + 6 && e.x <= game.camX + viewport.w - 14;
      if (e.throwTimer <= 0 && p.x < stopCol && onScreen) {
        const diff = getDifficultyConfig();
        e.throwTimer = (Math.max(1.65, 2.45 - game.loopCount * 0.22) + Math.random() * 0.55) * diff.dangerInterval;
        let nearbySpinies = 0;
        for (const o of game.enemies) {
          if (!o.dead && (o.type === 'spiny' || o.type === 'spiny_egg') && o.x >= game.camX - 48 && o.x <= game.camX + viewport.w + 48) {
            nearbySpinies++;
          }
        }
        const maxSpinies = diff.id === 'easy' ? 2 : (diff.id === 'extreme' ? 4 : 3);
        if (nearbySpinies < maxSpinies) {
          game.enemies.push({
            type: 'spiny_egg', x: e.x + 3, y: e.y + 6, w: 12, h: 11,
            vx: (p.x < e.x ? -28 : 28) + e.vx * 0.2, vy: -95, onGround: false,
            dead: false, flipped: false, active: true
          });
        }
      }
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 800); game.lakituRespawnTimer = 7.5; continue; }
        if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 12) {
          p.vy = keys.jump ? -235 : -175; p.onGround = false;
          flipEnemy(e, 800); AudioSys.sfx.stomp();
          game.lakituRespawnTimer = 7.5;
        } else hurtPlayer();
      }
      continue;
    }

    if (e.type === 'cheep') {
      if (e.mode === 'leap') {
        e.vy += 320 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y > VIEW_H + 28) { game.enemies.splice(i, 1); continue; }
        if (aabb(p, e)) {
          if (p.starTimer > 0) { flipEnemy(e, 200); continue; }
          if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 8) {
            p.vy = keys.jump ? -235 : -175; p.onGround = false;
            flipEnemy(e, 200); AudioSys.sfx.stomp();
          } else hurtPlayer();
        }
      } else {
        // Underwater swimming Cheep-Cheep (Red faster, Gray slower)
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(game.tick * 2.6 + e.phase) * 9;
        const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
        if (e.x < 8 || e.x > game.level.width * TILE - 32 || isSolidTile(getTile(edgeC, Math.floor((e.y + 6) / TILE)))) {
          e.vx = -e.vx;
        }
        if (aabb(p, e)) {
          if (p.starTimer > 0) { flipEnemy(e, 200); continue; }
          hurtPlayer();
        }
      }
      continue;
    }

    if (e.type === 'blooper') {
      e.timer -= dt;
      if (e.state === 'drift') {
        e.vx *= Math.max(0, 1 - 3.5 * dt);
        e.vy = 20;
        if (e.timer <= 0) {
          e.state = 'dart';
          e.timer = 0.42;
          e.vx = (p.x < e.x ? -58 : 58);
          e.vy = (e.y > p.y - 18) ? -72 : -46;
        }
      } else {
        if (e.timer <= 0) {
          e.state = 'drift';
          e.timer = 0.65 + Math.random() * 0.45;
        }
      }
      e.x += e.vx * dt;
      e.y = Math.max(18, Math.min(11 * TILE - 2, e.y + e.vy * dt));
      if (aabbRect(p, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) {
        if (p.starTimer > 0) { flipEnemy(e, 200); continue; }
        hurtPlayer();
      }
      continue;
    }

    if (e.type === 'spiny_egg') {
      e.vy = Math.min(310, e.vy + 560 * dt);
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const fR = Math.floor((e.y + e.h) / TILE);
      const cM = Math.floor((e.x + e.w / 2) / TILE);
      if (e.vy > 0 && (isSolidTile(getTile(cM, fR)) || getTile(cM, fR) === '=')) {
        e.type = 'spiny';
        e.w = 14; e.h = 14;
        e.y = fR * TILE - e.h;
        e.vy = 0; e.onGround = true;
        e.vx = (p.x < e.x ? -38 : 38) * (1 + game.loopCount * 0.14);
      }
      if (e.y > VIEW_H + 32) { game.enemies.splice(i, 1); continue; }
      if (aabb(p, e)) { if (p.starTimer > 0) flipEnemy(e, 200); else hurtPlayer(); }
      continue;
    }

    if (e.type === 'hammerbro') {
      e.vy = Math.min(300, e.vy + 540 * dt);
      e.x += e.vx * dt;
      if (e.x <= e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
      if (e.x >= e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
      e.y += e.vy * dt;
      const fR = Math.floor((e.y + e.h) / TILE);
      if (e.vy >= 0 && isSolidTile(getTile(Math.floor((e.x + 7) / TILE), fR))) { e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true; } else e.onGround = false;
      e.jumpTimer -= dt;
      if (e.jumpTimer <= 0 && e.onGround) { e.vy = -195; e.jumpTimer = 2.0 + Math.random() * 1.5; }
      e.throwTimer -= dt;
      if (e.throwTimer <= 0 && Math.abs(p.x - e.x) < 220) {
        e.throwTimer = (Math.max(0.95, 1.65 - game.loopCount * 0.2) + Math.random() * 0.7) * getDifficultyConfig().dangerInterval;
        const dir = p.x < e.x ? -1 : 1;
        game.hammers.push({ x: e.x + 4, y: e.y - 4, vx: dir * (78 + Math.random() * 28), vy: -220, rot: 0 });
      }
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 1000); continue; }
        if (p.statueTimer > 0) { if (p.vy > 40) { flipEnemy(e, 1000); AudioSys.sfx.stomp(); } continue; }
        if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 11) {
          p.vy = keys.jump ? -235 : -175; p.onGround = false;
          flipEnemy(e, 1000); AudioSys.sfx.stomp();
        } else hurtPlayer();
      }
      continue;
    }

    // 🏜 ANGRY SUN (SMB3 Desert stalker with dramatic swoop dive!)
    if (e.type === 'angry_sun') {
      const stopCol = game.level && game.level.flagCol > 0 ? (game.level.flagCol - 10) * TILE : (game.level ? (game.level.width - 14) * TILE : 99999);
      if (p.x > stopCol) {
        e.y -= 72 * dt;
        if (e.y < -36) game.enemies.splice(i, 1);
        continue;
      }
      if (e.state === 'hover') {
        const targetHoverX = game.camX + (e.side > 0 ? viewport.w - 42 : 26);
        e.x += (targetHoverX - e.x) * Math.min(1, 5.5 * dt);
        e.y = 26 + Math.sin(game.tick * 5.2) * 4;
        e.timer -= dt;
        if (e.timer <= 0) {
          e.state = 'swoop';
          e.swoopT = 0;
          e.startX = e.x;
          e.targetX = game.camX + (e.side > 0 ? 26 : viewport.w - 42);
          e.diveY = Math.min(10.6 * TILE, Math.max(88, p.y + 8));
        }
      } else {
        e.swoopT += dt * 0.78;
        const t = Math.min(1, e.swoopT);
        e.x = e.startX + (e.targetX - e.startX) * t;
        e.y = 26 + Math.sin(t * Math.PI) * (e.diveY - 26);
        if (Math.random() < 0.35) spawnParticles(e.x + 8, e.y + 8, '#FDE047', 1, 28);
        if (t >= 1) {
          e.state = 'hover';
          e.side = -e.side;
          e.timer = (2.6 + Math.random() * 1.1) * getDifficultyConfig().dangerInterval;
        }
      }
      if (aabbRect(p, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) {
        if (p.starTimer > 0) { flipEnemy(e, 1000); continue; }
        hurtPlayer();
      }
      continue;
    }

    // 🌵 POKEY (SMB2/SMW stacked desert cactus walker, non-stompable)
    if (e.type === 'pokey') {
      e.h = Math.max(1, e.segments || 3) * 11;
      e.vy = Math.min(300, e.vy + 580 * dt);
      e.x += e.vx * dt;
      const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
      let hitWall = false;
      for (let r = Math.floor((e.y + 2) / TILE); r <= Math.floor((e.y + e.h - 2) / TILE); r++) {
        if (isSolidTile(getTile(edgeC, r))) { hitWall = true; break; }
      }
      if (hitWall) { e.x = e.vx > 0 ? edgeC * TILE - e.w : (edgeC + 1) * TILE; e.vx = -e.vx; }
      e.y += e.vy * dt; e.onGround = false;
      const fR = Math.floor((e.y + e.h) / TILE);
      const cL = Math.floor((e.x + 2) / TILE), cR = Math.floor((e.x + e.w - 2) / TILE);
      if (e.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
        e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true;
      }
      if (e.onGround) {
        const aheadCh = getTile(e.vx > 0 ? Math.floor((e.x + e.w + 2) / TILE) : Math.floor((e.x - 2) / TILE), Math.floor((e.y + e.h + 2) / TILE));
        if (!isSolidTile(aheadCh) && aheadCh !== '=') e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 40) { game.enemies.splice(i, 1); continue; }
      if (aabbRect(p, e.x + 1, e.y + 2, e.w - 2, e.h - 2)) {
        if (p.starTimer > 0) { flipEnemy(e, 400); continue; }
        if (p.statueTimer > 0) { if (p.vy > 40) { flipEnemy(e, 400); AudioSys.sfx.stomp(); } continue; }
        if ((p.ridingYoshi || p.spinning) && p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 12) {
          p.vy = keys.jump ? -235 : -180; p.onGround = false; AudioSys.sfx.stomp();
          spawnParticles(e.x + 7, e.y + 2, '#FACC15', 5, 55);
          continue;
        }
        hurtPlayer();
      }
      continue;
    }

    // 👻 BOO (SMB3/SMW Look-Away Ghost — freezes & blushes when Mario faces it!)
    if (e.type === 'boo') {
      const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
      const dy = (p.y + p.h / 2) - (e.y + e.h / 2);
      const marioLookingAtBoo = (p.facing > 0 && dx < 0) || (p.facing < 0 && dx > 0);
      e.shy = marioLookingAtBoo;
      if (e.shy) {
        e.vx = 0; e.vy = 0;
      } else {
        const dist = Math.hypot(dx, dy) || 1;
        const spd = 38 + game.loopCount * 6;
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
        e.x += e.vx * dt;
        e.y = Math.max(16, Math.min(VIEW_H - 20, e.y + e.vy * dt));
        e.facing = dx >= 0 ? 1 : -1;
      }
      if (aabbRect(p, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) {
        if (p.starTimer > 0) { flipEnemy(e, 400); continue; }
        hurtPlayer();
      }
      continue;
    }

    // 💣 BOB-OMB (SMB3 Airship bomb — stomp to light fuse, kick into bricks/foes, explodes!)
    if (e.type === 'bobomb') {
      if (e.kickGrace > 0) e.kickGrace -= dt;
      e.vy = Math.min(340, e.vy + 640 * dt);
      e.x += e.vx * dt;
      if (e.vx !== 0) {
        const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
        let hitWall = false;
        for (let r = Math.floor((e.y + 2) / TILE); r <= Math.floor((e.y + e.h - 2) / TILE); r++) {
          if (isSolidTile(getTile(edgeC, r))) { hitWall = true; break; }
        }
        if (hitWall) { e.x = e.vx > 0 ? edgeC * TILE - e.w : (edgeC + 1) * TILE; e.vx = -e.vx; }
      }
      e.y += e.vy * dt; e.onGround = false;
      const fR = Math.floor((e.y + e.h) / TILE);
      const cL = Math.floor((e.x + 2) / TILE), cR = Math.floor((e.x + e.w - 2) / TILE);
      if (e.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
        e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true;
      }
      if (e.state === 'walk' && e.onGround) {
        const aheadCh = getTile(e.vx > 0 ? Math.floor((e.x + e.w + 2) / TILE) : Math.floor((e.x - 2) / TILE), Math.floor((e.y + e.h + 2) / TILE));
        if (!isSolidTile(aheadCh) && aheadCh !== '=') e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 36) { game.enemies.splice(i, 1); continue; }
      if (e.state === 'lit') {
        e.fuseTimer -= dt;
        if (Math.random() < 0.45) spawnParticles(e.x + 7, e.y - 1, '#F97316', 1, 45);
        if (e.fuseTimer <= 0) {
          const bx = e.x + e.w / 2, by = e.y + e.h / 2;
          AudioSys.sfx.explosion();
          game.shakeTimer = 0.24;
          spawnParticles(bx, by, '#F97316', 14, 130);
          spawnParticles(bx, by, '#FEF08A', 10, 95);
          spawnParticles(bx, by, '#FFFFFF', 6, 70);
          const bc0 = Math.floor((bx - 22) / TILE), bc1 = Math.floor((bx + 22) / TILE);
          const br0 = Math.floor((by - 22) / TILE), br1 = Math.floor((by + 22) / TILE);
          for (let r = br0; r <= br1; r++) {
            for (let c = bc0; c <= bc1; c++) {
              if (getTile(c, r) === 'B') { setTile(c, r, '.'); spawnBrickDebris(c, r); addScore(50); }
            }
          }
          for (const other of game.enemies) {
            if (other === e || other.dead || other.type === 'boss' || other.type === 'thwomp') continue;
            if (Math.hypot((other.x + other.w / 2) - bx, (other.y + other.h / 2) - by) < 34) flipEnemy(other, 200);
          }
          if (Math.hypot((p.x + p.w / 2) - bx, (p.y + p.h / 2) - by) < 24 && p.starTimer <= 0) hurtPlayer();
          game.enemies.splice(i, 1);
          continue;
        }
      }
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 200); continue; }
        if (p.statueTimer > 0) { if (p.vy > 40) { flipEnemy(e, 200); AudioSys.sfx.stomp(); } continue; }
        if (e.state === 'lit') {
          if (e.kickGrace <= 0) {
            e.vx = (p.x + p.w / 2 < e.x + e.w / 2) ? 185 : -185;
            e.kickGrace = 0.22;
            AudioSys.sfx.kick();
            addScore(200, e.x + 7, e.y);
          }
        } else if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 10) {
          p.vy = keys.jump ? -235 : -175; p.onGround = false;
          e.state = 'lit'; e.vx = 0; e.fuseTimer = 2.0; e.kickGrace = 0.20;
          AudioSys.sfx.stomp(); addScore(200, e.x + 7, e.y, 'LIT!');
        } else {
          hurtPlayer();
        }
      }
      continue;
    }

    // 🪨 THWOMP (SMB3/SMW Volcanic Fortress stone crusher)
    if (e.type === 'thwomp') {
      if (e.state === 'idle') {
        e.y = e.homeY; e.vy = 0;
        if (Math.abs((p.x + p.w / 2) - (e.x + e.w / 2)) < 44 && (p.y + p.h) > e.y) {
          e.state = 'slam'; e.vy = 40;
        }
      } else if (e.state === 'slam') {
        e.vy = Math.min(315, e.vy + 980 * dt);
        e.y += e.vy * dt;
        const fR = Math.floor((e.y + e.h) / TILE);
        const cL = Math.floor((e.x + 3) / TILE), cR = Math.floor((e.x + e.w - 3) / TILE);
        if (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || e.y >= 11.5 * TILE - e.h) {
          if (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR))) e.y = fR * TILE - e.h;
          else e.y = 11.5 * TILE - e.h;
          e.vy = 0; e.state = 'rest'; e.timer = 0.72;
          AudioSys.sfx.thwomp(); game.shakeTimer = 0.16;
          spawnParticles(e.x + e.w / 2, e.y + e.h, '#CBD5E1', 8, 70);
        }
      } else if (e.state === 'rest') {
        e.timer -= dt;
        if (e.timer <= 0) e.state = 'rise';
      } else if (e.state === 'rise') {
        e.y -= 48 * dt;
        if (e.y <= e.homeY) { e.y = e.homeY; e.state = 'idle'; }
      }
      if (aabbRect(p, e.x + 1, e.y + 1, e.w - 2, e.h - 2)) {
        if (p.starTimer > 0) { flipEnemy(e, 500); continue; }
        hurtPlayer();
      }
      continue;
    }

    // 💀 DRY BONES (SMB3/SMW Skeleton Koopa — crumbles on stomp & reassembles!)
    if (e.type === 'drybones') {
      if (e.state === 'crumbled') {
        e.crumbleTimer -= dt;
        if (e.crumbleTimer <= 0) {
          e.state = 'walk';
          e.vx = (p.x < e.x ? -34 : 34) * (1 + game.loopCount * 0.12);
          spawnParticles(e.x + 7, e.y + 12, '#F8FAFC', 5, 50);
        }
        continue;
      }
      e.vy = Math.min(340, e.vy + 640 * dt);
      e.x += e.vx * dt;
      if (e.vx !== 0) {
        const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
        let hitWall = false;
        for (let r = Math.floor((e.y + 2) / TILE); r <= Math.floor((e.y + e.h - 2) / TILE); r++) {
          if (isSolidTile(getTile(edgeC, r))) { hitWall = true; break; }
        }
        if (hitWall) { e.x = e.vx > 0 ? edgeC * TILE - e.w : (edgeC + 1) * TILE; e.vx = -e.vx; }
      }
      e.y += e.vy * dt; e.onGround = false;
      const fR = Math.floor((e.y + e.h) / TILE);
      const cL = Math.floor((e.x + 2) / TILE), cR = Math.floor((e.x + e.w - 2) / TILE);
      if (e.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
        e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true;
      }
      if (e.onGround) {
        const aheadCh = getTile(e.vx > 0 ? Math.floor((e.x + e.w + 2) / TILE) : Math.floor((e.x - 2) / TILE), Math.floor((e.y + e.h + 2) / TILE));
        if (!isSolidTile(aheadCh) && aheadCh !== '=') e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 36) { game.enemies.splice(i, 1); continue; }
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 400); continue; }
        if (p.statueTimer > 0) { if (p.vy > 40) { flipEnemy(e, 400); AudioSys.sfx.stomp(); } continue; }
        if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 12) {
          p.vy = keys.jump ? -235 : -175; p.onGround = false;
          e.state = 'crumbled'; e.vx = 0; e.crumbleTimer = 3.6;
          AudioSys.sfx.boneCrumble(); addScore(200, e.x + 7, e.y, 'CRUMBLE!');
          spawnParticles(e.x + 7, e.y + 12, '#F8FAFC', 7, 70);
        } else {
          hurtPlayer();
        }
      }
      continue;
    }

    // 🐛 WIGGLER (SMW Jungle Caterpillar — calm yellow until stomped, then angry red speedster!)
    if (e.type === 'wiggler') {
      e.vy = Math.min(320, e.vy + 600 * dt);
      e.x += e.vx * dt;
      const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
      if (isSolidTile(getTile(edgeC, Math.floor((e.y + 6) / TILE)))) { e.x = e.vx > 0 ? edgeC * TILE - e.w : (edgeC + 1) * TILE; e.vx = -e.vx; }
      e.y += e.vy * dt; e.onGround = false;
      const fR = Math.floor((e.y + e.h) / TILE);
      const cL = Math.floor((e.x + 2) / TILE), cR = Math.floor((e.x + e.w - 2) / TILE);
      if (e.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
        e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true;
      }
      if (e.onGround) {
        const aheadCh = getTile(e.vx > 0 ? Math.floor((e.x + e.w + 2) / TILE) : Math.floor((e.x - 2) / TILE), Math.floor((e.y + e.h + 2) / TILE));
        if (!isSolidTile(aheadCh) && aheadCh !== '=') e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 36) { game.enemies.splice(i, 1); continue; }
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 400); continue; }
        if (p.statueTimer > 0) { if (p.vy > 40) { flipEnemy(e, 400); AudioSys.sfx.stomp(); } continue; }
        if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 10) {
          p.vy = keys.jump ? -235 : -180; p.onGround = false; AudioSys.sfx.stomp();
          if (!e.angry) {
            e.angry = true; e.vy = -120; e.vx = (p.x < e.x ? 78 : -78);
            addScore(200, e.x + 16, e.y - 6, 'ANGRY!');
            spawnParticles(e.x + 16, e.y, '#EF4444', 8, 75);
          } else {
            addScore(100, e.x + 16, e.y);
          }
        } else hurtPlayer();
      }
      continue;
    }

    // 🚀 TORPEDO TED (SMW Sunken Ghost Ship underwater torpedo!)
    if (e.type === 'torpedo') {
      e.x += e.vx * dt;
      if (Math.random() < 0.25) game.particles.push({ x: e.x + e.w, y: e.y + 5, vx: 12, vy: -12, size: 3, color: '#BAE6FD', life: 0.45, grav: -10, bubble: true });
      if (e.x < game.camX - 48) { game.enemies.splice(i, 1); continue; }
      if (aabbRect(p, e.x + 2, e.y + 1, e.w - 4, e.h - 2)) {
        if (p.starTimer > 0) { flipEnemy(e, 400); continue; }
        hurtPlayer();
      }
      continue;
    }

    // 🏈 CHARGIN' CHUCK (SMW Star Road Football Koopa — charges faster after each hit, takes 3 stomps!)
    if (e.type === 'chuck') {
      if (e.hurtFlash > 0) e.hurtFlash -= dt;
      e.vy = Math.min(320, e.vy + 620 * dt);
      if (Math.abs(p.x - e.x) < 160) {
        e.charging = true;
        const dir = p.x < e.x ? -1 : 1;
        const chuckSpd = 76 + (3 - Math.max(1, e.hp || 3)) * 28;
        e.vx += (dir * chuckSpd - e.vx) * Math.min(1, 3.5 * dt);
      }
      e.x += e.vx * dt;
      const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
      if (isSolidTile(getTile(edgeC, Math.floor((e.y + 8) / TILE)))) { e.x = e.vx > 0 ? edgeC * TILE - e.w : (edgeC + 1) * TILE; e.vx = -e.vx; }
      e.y += e.vy * dt; e.onGround = false;
      const fR = Math.floor((e.y + e.h) / TILE);
      const cL = Math.floor((e.x + 2) / TILE), cR = Math.floor((e.x + e.w - 2) / TILE);
      if (e.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
        e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true;
      }
      if (e.onGround) {
        const aheadCh = getTile(e.vx > 0 ? Math.floor((e.x + e.w + 2) / TILE) : Math.floor((e.x - 2) / TILE), Math.floor((e.y + e.h + 2) / TILE));
        if (!isSolidTile(aheadCh) && aheadCh !== '=') e.vx = -e.vx;
      }
      if (e.y > VIEW_H + 36) { game.enemies.splice(i, 1); continue; }
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 1000); continue; }
        if (p.statueTimer > 0) { if (p.vy > 40) { flipEnemy(e, 1000); AudioSys.sfx.stomp(); } continue; }
        if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 11) {
          p.vy = keys.jump ? -245 : -190; p.onGround = false;
          e.hp = (e.hp || 3) - 1; e.hurtFlash = 0.35; e.vy = -125;
          AudioSys.sfx.stomp();
          if (e.hp <= 0) {
            flipEnemy(e, 1000);
          } else {
            addScore(200, e.x + 8, e.y - 6, `${e.hp} LEFT!`);
            spawnParticles(e.x + 8, e.y + 4, '#FDE047', 6, 65);
          }
        } else hurtPlayer();
      }
      continue;
    }

    if (e.type === 'boss') {
      if (e.hurtFlash > 0) e.hurtFlash -= dt;
      if (e.shellSpinTimer > 0) e.shellSpinTimer -= dt;
      e.facing = (p.x > e.x + 12) ? 1 : -1;
      const bKind = e.bossKind || 'bowser';

      if (bKind === 'kingboo') {
        // 👑 KING BOO (Ghost House / Haunted Keep Boss): glides ethereally & casts ghostly wisps!
        const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
        const dy = (p.y + p.h / 2) - (e.y + e.h / 2);
        e.shy = (p.facing > 0 && dx < 0) || (p.facing < 0 && dx > 0);
        if (!e.shy) {
          const dist = Math.hypot(dx, dy) || 1;
          e.x = Math.max(e.minX, Math.min(e.maxX, e.x + (dx / dist) * 44 * dt));
          e.y = Math.max(32, Math.min(9.2 * TILE, e.y + (dy / dist) * 36 * dt));
        } else {
          e.y = Math.max(32, Math.min(9.2 * TILE, e.y + Math.sin(game.tick * 4) * 14 * dt));
        }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && Math.abs(p.x - e.x) < 260) {
          const diff = getDifficultyConfig();
          e.fireTimer = (2.1 + Math.random() * 0.8) * diff.dangerInterval; AudioSys.sfx.bowserFire();
          const fDir = e.facing || -1;
          game.bossFlames.push({ x: e.x + 8, y: e.y + 10, w: 14, h: 8, vx: fDir * 105 * diff.speedMult, life: 3.2, magic: true });
        }
        if (aabbRect(p, e.x + 3, e.y + 3, e.w - 6, e.h - 4)) {
          if (p.starTimer > 0) { flipEnemy(e, 5000); continue; }
          if ((p.spinning || p.ridingYoshi) && p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 14 && e.hurtFlash <= 0) {
            p.vy = -230; p.onGround = false; e.hp--; e.hurtFlash = 0.55; AudioSys.sfx.stomp();
            spawnParticles(e.x + 12, e.y + 12, '#C4B5FD', 10, 85);
            if (e.hp <= 0) { flipEnemy(e, 5000); AudioSys.sfx.bossCollapse(); }
          } else hurtPlayer();
        }
        continue;
      }

      // Grounded bosses: Bowser, Boom Boom, Koopaling
      e.vy = Math.min(300, e.vy + 520 * dt);
      const spdMult = (bKind === 'boomboom' && e.shellSpinTimer > 0) ? 1.8 : ((bKind === 'koopaling' && e.shellSpinTimer > 0) ? 2.1 : 1.0);
      e.x += e.vx * spdMult * dt;
      if (e.x <= e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
      if (e.x >= e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
      e.y += e.vy * dt;
      const fR = Math.floor((e.y + e.h) / TILE);
      if (e.vy >= 0 && isSolidTile(getTile(Math.floor((e.x + 13) / TILE), fR))) { e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true; } else e.onGround = false;
      e.jumpTimer -= dt;
      if (e.jumpTimer <= 0 && e.onGround) {
        e.vy = bKind === 'boomboom' ? -220 : -185;
        e.jumpTimer = (bKind === 'boomboom' ? 1.35 : 1.8) + Math.random() * 1.1;
      }
      if (bKind !== 'boomboom') {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.shellSpinTimer <= 0 && Math.abs(p.x - e.x) < 280) {
          const diff = getDifficultyConfig();
          e.fireTimer = (Math.max(1.1, 2.1 - game.loopCount * 0.25) + Math.random() * 0.8) * diff.dangerInterval; AudioSys.sfx.bowserFire();
          const fDir = e.facing || -1;
          const fx = fDir > 0 ? e.x + 22 : e.x - 10;
          game.bossFlames.push({ x: fx, y: e.y + 8 + (Math.random() < 0.5 ? 0 : 8), w: 16, h: 8, vx: fDir * (110 + game.loopCount * 15) * diff.speedMult, life: 3.4, magic: bKind === 'koopaling' });
        }
      }
      if (bKind === 'bowser' && e.throwsHammers) {
        e.hammerTimer -= dt;
        if (e.hammerTimer <= 0 && Math.abs(p.x - e.x) < 240) {
          e.hammerTimer = (1.8 + Math.random() * 0.9) * getDifficultyConfig().dangerInterval;
          const hDir = e.facing || -1;
          game.hammers.push({ x: e.x + (hDir > 0 ? 18 : 2), y: e.y - 4, vx: hDir * (95 + Math.random() * 35), vy: -225, rot: 0 });
        }
      }
      if (aabbRect(p, e.x + 3, e.y + 3, e.w - 6, e.h - 4)) {
        if (p.starTimer > 0) { flipEnemy(e, 5000); continue; }
        if ((bKind === 'boomboom' || bKind === 'koopaling') && e.shellSpinTimer <= 0 && p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 14 && e.hurtFlash <= 0) {
          p.vy = keys.jump ? -245 : -195; p.onGround = false;
          e.hp--; e.hurtFlash = 0.55; e.shellSpinTimer = 1.1;
          AudioSys.sfx.stomp();
          spawnParticles(e.x + 13, e.y + 10, '#FDE047', 10, 90);
          if (e.hp <= 0) {
            flipEnemy(e, 5000); AudioSys.sfx.bossCollapse();
          } else {
            addScore(500, e.x + 13, e.y - 8, `${e.hp} HP!`);
          }
        } else {
          hurtPlayer();
        }
      }
      continue;
    }

    // Red Hovering Paratroopa (vertical sine flight)
    if (e.type === 'paratroopa' && e.color === 'red') {
      e.y = e.baseY + Math.sin(game.tick * 2.3 + e.phase) * e.amp;
      if (aabb(p, e)) {
        if (p.starTimer > 0) { flipEnemy(e, 200); continue; }
        if (p.statueTimer > 0) {
          if (p.vy > 40) { flipEnemy(e, 200); AudioSys.sfx.stomp(); }
          continue;
        }
        if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 12) {
          p.vy = keys.jump ? -235 : -175; p.onGround = false; p.stompCombo++;
          addScore(400, e.x + 7, e.y); AudioSys.sfx.stomp();
          e.type = 'koopa'; e.state = 'walk'; e.vx = (p.x < e.x ? 36 : -36); e.vy = 0;
        } else hurtPlayer();
      }
      continue;
    }

    const isShellMob = e.type === 'koopa' || e.type === 'buzzy';
    if (e.kickGrace > 0) e.kickGrace -= dt;
    if (isShellMob && e.state === 'shell') {
      e.shellTimer += dt;
      if (e.shellTimer >= 6.5) {
        const fullH = e.type === 'koopa' ? (e.giant ? 40 : 20) : 14;
        e.state = 'walk'; e.y -= (fullH - e.h); e.h = fullH;
        e.vx = (p.x < e.x ? -36 : 36); e.shellTimer = 0;
      }
    }
    e.vy = Math.min(340, e.vy + 640 * dt); e.x += e.vx * dt;
    if (e.vx !== 0) {
      const edgeC = e.vx > 0 ? Math.floor((e.x + e.w) / TILE) : Math.floor(e.x / TILE);
      let hitWall = false, hitRow = -1;
      for (let r = Math.floor((e.y + 2) / TILE); r <= Math.floor((e.y + e.h - 2) / TILE); r++) {
        if (isSolidTile(getTile(edgeC, r))) { hitWall = true; hitRow = r; break; }
      }
      if (hitWall) {
        e.x = e.vx > 0 ? edgeC * TILE - e.w : (edgeC + 1) * TILE;
        e.vx = -e.vx;
        if (isShellMob && e.state === 'slide') {
          // Classic NES rule: kicked sliding shell activates ? blocks & smashes bricks sideways!
          const hitCh = getTile(edgeC, hitRow);
          if ('?MSC1BV'.includes(hitCh)) hitBlockFromBelow(edgeC, hitRow, true);
          else AudioSys.sfx.bump();
        }
      }
    }
    e.y += e.vy * dt; e.onGround = false;
    const fR = Math.floor((e.y + e.h) / TILE), cL = Math.floor((e.x + 2) / TILE), cR = Math.floor((e.x + e.w - 2) / TILE);
    if (e.vy >= 0 && (isSolidTile(getTile(cL, fR)) || isSolidTile(getTile(cR, fR)) || getTile(cL, fR) === '=' || getTile(cR, fR) === '=')) {
      e.y = fR * TILE - e.h; e.vy = 0; e.onGround = true;
      if (e.type === 'paratroopa' && e.color === 'green') { e.vy = -205; e.onGround = false; }
    }
    if (e.type === 'koopa' && e.color === 'red' && e.state === 'walk' && e.onGround) {
      const bCh = getTile(e.vx > 0 ? Math.floor((e.x + e.w + 2) / TILE) : Math.floor((e.x - 2) / TILE), Math.floor((e.y + e.h + 2) / TILE));
      if (!isSolidTile(bCh) && bCh !== '=') e.vx = -e.vx;
    }
    if (e.y > VIEW_H + 36 || (e.type === 'spiny' && e.x < game.camX - 140)) { game.enemies.splice(i, 1); continue; }

    if (isShellMob && e.state === 'slide') {
      for (const other of game.enemies) {
        if (other === e || other.dead || other.type === 'boss' || other.type === 'thwomp' || (other.type === 'plant' && other.phase === 'hidden')) continue;
        if (aabb(e, other)) {
          e.combo++; const pts = [200, 400, 800, 1000];
          if (e.combo > pts.length) { game.lives++; AudioSys.sfx.oneUp(); flipEnemy(other, 0); game.popups.push({ x: other.x, y: other.y, text: '1-UP!', timer: 1.0, vy: -24, color: '#69F0AE' }); }
          else flipEnemy(other, pts[e.combo - 1]);
        }
      }
    }

    if (aabb(p, e)) {
      if (p.starTimer > 0) { flipEnemy(e, 200); continue; }
      if (p.statueTimer > 0) {
        if (p.vy > 40) { flipEnemy(e, 200); AudioSys.sfx.stomp(); }
        continue;
      }
      if (isShellMob && e.state === 'shell') {
        if (e.kickGrace <= 0) { e.state = 'slide'; e.vx = (p.x + 6 < e.x + 7) ? 215 : -215; e.kickGrace = 0.16; e.combo = 0; AudioSys.sfx.kick(); addScore(400, e.x + 7, e.y); }
        continue;
      }
      if (e.type === 'spiny') {
        if ((p.ridingYoshi || p.spinning) && p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + 11) {
          p.vy = keys.jump ? -235 : -180; p.onGround = false; AudioSys.sfx.stomp();
          spawnParticles(e.x + 7, e.y + 2, '#FFFFFF', 5, 55);
          continue;
        }
        hurtPlayer(); continue;
      }
      if (p.vy > 0 && (p.y + p.h - p.vy * dt) <= e.y + e.h * 0.58 + 4) {
        p.vy = keys.jump ? -235 : -175; p.onGround = false; p.stompCombo++;
        const ss = [100, 200, 400, 800, 1000];
        if (p.stompCombo > ss.length) { game.lives++; AudioSys.sfx.oneUp(); game.popups.push({ x: e.x, y: e.y - 6, text: '1-UP!', timer: 1.0, vy: -24, color: '#69F0AE' }); }
        else addScore(ss[p.stompCombo - 1], e.x + 7, e.y);
        if (e.type === 'goomba') { e.dead = true; e.squishTimer = 0.45; e.vx = 0; AudioSys.sfx.stomp(); spawnParticles(e.x + 7, e.y + 10, '#D7CCC8', 5, 50); }
        else if (e.type === 'paratroopa') { e.type = 'koopa'; e.state = 'walk'; e.vy = 0; AudioSys.sfx.stomp(); }
        else if (isShellMob) {
          const shellH = e.type === 'koopa' ? (e.giant ? 26 : 13) : 10;
          e.state = 'shell'; e.vx = 0; e.y += (e.h - shellH); e.h = shellH; e.shellTimer = 0; e.kickGrace = 0.18; AudioSys.sfx.stomp();
        }
      } else {
        if (isShellMob && e.state === 'slide' && e.kickGrace > 0) continue;
        hurtPlayer();
      }
    }
  }

  // Classic NES single-Lakitu respawn (never more than 1 Lakitu active at once!)
  if (livingLakitus === 0 && game.lakituRespawnTimer > 0 && game.level) {
    const stopCol = game.level.flagCol > 0 ? (game.level.flagCol - 18) * TILE : (game.level.width - 24) * TILE;
    if (p.x < stopCol) {
      game.lakituRespawnTimer -= dt;
      if (game.lakituRespawnTimer <= 0) {
        game.lakituRespawnTimer = 0;
        game.enemies.push({
          type: 'lakitu', x: game.camX + viewport.w + 18, y: 26, w: 16, h: 20, vx: -60, vy: 0,
          throwTimer: 1.4, dead: false, flipped: false, active: true
        });
      }
    } else {
      game.lakituRespawnTimer = 0;
    }
  }

  // Classic NES rule: walking ground enemies bounce off & reverse when colliding with each other!
  const isWalker = (m) => !m.dead && m.active && (
    m.type === 'goomba' || m.type === 'spiny' ||
    ((m.type === 'koopa' || m.type === 'buzzy') && m.state === 'walk')
  );
  for (let i = 0; i < game.enemies.length; i++) {
    const a = game.enemies[i];
    if (!isWalker(a)) continue;
    for (let j = i + 1; j < game.enemies.length; j++) {
      const b = game.enemies[j];
      if (!isWalker(b)) continue;
      if (aabb(a, b)) {
        if (a.x < b.x) { a.vx = -Math.abs(a.vx); b.vx = Math.abs(b.vx); a.x -= 0.6; b.x += 0.6; }
        else { a.vx = Math.abs(a.vx); b.vx = -Math.abs(b.vx); a.x += 0.6; b.x -= 0.6; }
      }
    }
  }
}

export function updateHazards(dt) {
  const p = game.player, lvl = game.level;
  for (const fb of lvl.fireBars) {
    fb.angle += fb.speed * dt;
    const cosA = Math.cos(fb.angle), sinA = Math.sin(fb.angle);
    for (let k = 1; k <= fb.count; k++) {
      if (aabbRect(p, fb.x + cosA * (k * 8.5) - 3.5, fb.y + sinA * (k * 8.5) - 3.5, 7, 7)) hurtPlayer();
      if (fb.doubleArm && aabbRect(p, fb.x - cosA * (k * 8.5) - 3.5, fb.y - sinA * (k * 8.5) - 3.5, 7, 7)) hurtPlayer();
    }
  }
  const podoInterval = getDifficultyConfig().dangerInterval;
  for (const pd of lvl.podoboos) {
    if (pd.wait > 0) { pd.wait -= dt; if (pd.wait <= 0) { pd.y = pd.baseY; pd.vy = -315; } }
    else { pd.vy += 470 * dt; pd.y += pd.vy * dt; if (pd.y >= pd.baseY && pd.vy > 0) { pd.y = pd.baseY; pd.wait = (1.1 + Math.random() * 0.9) * podoInterval; } if (aabbRect(p, pd.x - 5, pd.y - 5, 10, 10)) hurtPlayer(); }
  }
  for (let i = game.bossFlames.length - 1; i >= 0; i--) {
    const bf = game.bossFlames[i]; bf.x += bf.vx * dt; bf.life -= dt;
    if (aabb(p, bf)) hurtPlayer();
    if (bf.life <= 0) game.bossFlames.splice(i, 1);
  }
}

export function checkGoals() {
  const p = game.player, lvl = game.level;
  // 1. Collect oversized Golden Star Coins (3 per stage!)
  if (game.starCoins && game.starCoins.length) {
    for (const sc of game.starCoins) {
      if (!sc.collected && aabb(p, sc)) {
        sc.collected = true;
        const collectedNow = game.starCoins.filter((x) => x.collected).length;
        AudioSys.sfx.starCoin(collectedNow);
        spawnParticles(sc.x + 7, sc.y + 7, '#FFD54F', 12, 95);
        spawnParticles(sc.x + 7, sc.y + 7, '#FFFFFF', 6, 70);
        addScore(1000, sc.x + 7, sc.y - 4, `★ COIN ${collectedNow}/3!`);
        if (collectedNow === 3) {
          game.lives++;
          AudioSys.sfx.oneUp();
          game.popups.push({ x: sc.x + 7, y: sc.y - 16, text: 'ALL 3 ★ 1-UP!', timer: 1.4, vy: -24, color: '#69F0AE' });
        }
        if (!game.debugLevel && lvl) {
          const scMap = getCampaignStarCoinsMap();
          scMap[lvl.id] = (scMap[lvl.id] || 0) | (1 << sc.idx);
          flushSave();
        }
      }
    }
  }
  // 2a. Collect Hidden SMW Golden Key (carried behind Mario to unlock the Secret Keyhole Exit!)
  if (game.secretKey && !game.secretKey.collected && aabb(p, game.secretKey)) {
    game.secretKey.collected = true;
    p.hasSecretKey = true;
    AudioSys.sfx.starCoin(3);
    addScore(1000, game.secretKey.x + 6, game.secretKey.y - 6, '🔑 GOT SECRET KEY!');
    spawnParticles(game.secretKey.x + 6, game.secretKey.y + 6, '#FACC15', 14, 95);
    spawnParticles(game.secretKey.x + 6, game.secretKey.y + 6, '#FFFFFF', 6, 70);
  }
  // 2b. SMW Secret Keyhole / Red Flag Exit: LOCKED until Mario brings the Golden Key (never accidental!)
  if (game.secretGoal && !game.secretGoal.triggered && aabb(p, game.secretGoal)) {
    if (!p.hasSecretKey) {
      if ((game.tick - (game.secretGoal.lastHintTick || -10)) >= 1.5) {
        game.secretGoal.lastHintTick = game.tick;
        AudioSys.sfx.bump();
        game.popups.push({ x: game.secretGoal.x + 8, y: game.secretGoal.y - 6, text: '🔒 NEED GOLDEN KEY!', timer: 1.35, vy: -20, color: '#FDE047' });
        spawnParticles(game.secretGoal.x + 8, game.secretGoal.y + 12, '#94A3B8', 6, 55);
      }
    } else {
      p.hasSecretKey = false;
      game.secretGoal.triggered = true;
      clearAllInputs();
      AudioSys.stopMusic();
      AudioSys.sfx.secretExit();
      game.lives++;
      addScore(5000, game.secretGoal.x + 8, game.secretGoal.y - 6, '🔑 SECRET EXIT! +5000');
      spawnParticles(game.secretGoal.x + 8, game.secretGoal.y + 12, '#EF4444', 14, 110);
      spawnParticles(game.secretGoal.x + 8, game.secretGoal.y + 12, '#FFD54F', 14, 95);
      if (!game.debugLevel && lvl) {
        const secMap = getCampaignSecretExitsMap();
        secMap[lvl.id] = true;
        // Secret Exit bonus shortcut: unlock up to 2 stages ahead on Worlds 1-8!
        if (lvl.id <= 31) setCampaignUnlocked(Math.min(32, lvl.id + 2));
        flushSave();
      }
      finishLevelSuccess();
      return;
    }
  }
  if (lvl.checkpointCol > 0 && !game.checkpointReached && p.x + p.w >= lvl.checkpointCol * TILE && p.x <= lvl.checkpointCol * TILE + 16) {
    game.checkpointReached = true; AudioSys.sfx.checkpoint(); addScore(500, lvl.checkpointCol * TILE + 8, p.y - 10, 'CHECKPOINT!'); spawnParticles(lvl.checkpointCol * TILE + 8, p.y, '#69F0AE', 12, 90);
  }
  if (lvl.flagCol > 0) {
    const fx = lvl.flagCol * TILE + 6;
    const poleRight = lvl.flagCol * TILE + TILE + 2;
    if (p.x + p.w >= fx && p.x <= poleRight && p.y + p.h >= 2 * TILE) {
      if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
      clearAllInputs();
      game.mode = 'flag_anim'; game.flagAnimPhase = 0; game.flagTimer = 0; p.x = fx - p.w + 4; p.vx = 0; p.vy = 0; p.facing = 1;
      AudioSys.stopMusic(); AudioSys.sfx.flagpole();
      const ratio = Math.max(0, Math.min(1, (11 * TILE - p.y) / (8 * TILE)));
      const bonus = ratio > 0.85 ? 5000 : (ratio > 0.6 ? 2000 : (ratio > 0.35 ? 800 : 400));
      if (ratio > 0.85) game.topFlagHit = true;
      // Classic NES fireworks on timer last digit 1, 3, or 6!
      const lastDigit = Math.ceil(game.timeLeft) % 10;
      game.fireworksLeft = (lastDigit === 1 || lastDigit === 3 || lastDigit === 6) ? lastDigit : 2;
      addScore(bonus, fx + 8, p.y, `+${bonus}`); return;
    }
  }
  // Underground & Underwater Horizontal Exit Pipe -> Emerge into Authentic 1985 NES Outdoor Flagpole Yard (1-2, 2-2, 4-2, 7-2, 10-3)!
  if (lvl.exitGoalPipe && (p.onGround || activeTheme() === 'underwater' || activeTheme() === 'shipwreck')) {
    const ex = lvl.exitGoalPipe;
    const mouthX = ex.col * TILE;
    const mouthTop = ex.topRow * TILE;
    if (p.x + p.w >= mouthX - 3 && p.x <= mouthX + 6 && p.y + p.h <= (ex.topRow + 2) * TILE + 2 && p.y >= mouthTop - 10 && (keys.right || p.vx > 0)) {
      if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
      game.mode = 'pipe_anim';
      p.y = (ex.topRow + 2) * TILE - p.h;
      p.vx = 40; p.vy = 0; p.facing = 1; p.onGround = true; p.ducking = false;
      AudioSys.stopMusic();
      AudioSys.sfx.pipe();
      const yardTheme = lvl.exitYardTheme || (lvl.code === '7-2' ? 'night' : 'overworld');
      game.pipeAnim = {
        dir: 'right', timer: 0, duration: 0.62, hidePlayer: false,
        onComplete: () => {
          const yard = buildOutdoorFlagYard(yardTheme, lvl);
          game.level = yard;
          game.inBonusRoom = false;
          game.bonusRoom = null;
          game.enemies = []; game.items = []; game.fireballs = []; game.bossFlames = [];
          game.bullets = []; game.hammers = []; game.vines = []; game.particles = []; game.bumps = [];
          game.flagY = 3 * TILE + 6; game.flagAnimPhase = 0; game.flagTimer = 0;
          const ep = yard.emergePipe;
          const pipeTopY = ep.topRow * TILE;
          p.x = ep.col * TILE + 10;
          p.y = pipeTopY;
          p.vx = 0; p.vy = 0; p.facing = 1; p.onGround = false;
          game.camX = 0;
          AudioSys.sfx.pipe();
          AudioSys.startMusic(desiredTrack(yard.theme));
          game.pipeAnim = {
            dir: 'up', timer: 0, duration: p.h / 42, hidePlayer: false,
            onComplete: () => {
              p.y = pipeTopY - p.h;
              p.onGround = true;
              ensurePlayerNotStuck(p, game.level);
              game.mode = 'playing';
            }
          };
        }
      };
      return;
    }
  }
  if (lvl.axePos && aabbRect(p, lvl.axePos.x - 2, lvl.axePos.y - 6, 18, 22)) {
    if (p.ducking && p.power > 0) { p.y -= (24 - p.h); p.h = 24; p.ducking = false; }
    clearAllInputs();
    game.mode = 'axe_anim'; game.axeTimer = 0; game.axeClearPlayed = false; game.axeGoalReached = false; game.rescueShown = false;
    const axeCol = Math.floor(lvl.axePos.x / TILE);
    game.bridgeCollapseCol = axeCol - 2;
    let bStart = game.bridgeCollapseCol;
    while (bStart > 0 && getTile(bStart - 1, 10) === 'T') bStart--;
    game.bridgeStartCol = bStart;
    p.vx = 0; p.vy = 0; game.bossFlames = []; game.hammers = [];
    AudioSys.stopMusic(); AudioSys.sfx.bossCollapse(); game.shakeTimer = 0.45; lvl.axePos = null;
  }
}

export function updateFlagAnimation(dt) {
  const p = game.player;
  const baseTopY = 11 * TILE;
  const realGroundY = 12 * TILE;
  const fx = game.level.flagCol * TILE + 6;

  if (game.flagAnimPhase === 0) {
    // Phase 0: Slide down flagpole in climb pose
    p.vx = 0; p.vy = 0; p.onGround = false; p.facing = 1;
    if (p.y + p.h < baseTopY) p.y = Math.min(baseTopY - p.h, p.y + 115 * dt);
    if (game.flagY < baseTopY - 16) game.flagY = Math.min(baseTopY - 16, game.flagY + 125 * dt);
    if (p.y + p.h >= baseTopY && game.flagY >= baseTopY - 16) {
      game.flagAnimPhase = 1;
      game.flagTimer = 0.16;
      p.x = fx + 4;
      p.facing = -1;
    }
  } else if (game.flagAnimPhase === 1) {
    // Phase 1: Brief NES flip on opposite side of pole, then hop down onto ground
    game.flagTimer -= dt;
    if (game.flagTimer <= 0) {
      game.flagAnimPhase = 2;
      p.facing = 1;
      p.vx = 58;
      p.vy = -85;
      p.onGround = false;
      AudioSys.sfx.clear();
    }
  } else if (game.flagAnimPhase === 2) {
    // Phase 2: Land on real cobblestone ground (12*TILE) & walk with full run animation to castle!
    if (!p.onGround) {
      p.vy = Math.min(340, p.vy + 650 * dt);
      p.y += p.vy * dt;
      if (p.y + p.h >= realGroundY) {
        p.y = realGroundY - p.h;
        p.vy = 0;
        p.onGround = true;
        p.vx = 68;
      }
    } else {
      p.vx = 68;
      p.animTimer += dt * 11;
    }
    p.x += p.vx * dt;
    const maxCam = Math.max(0, game.level.width * TILE - viewport.w);
    const targetCam = Math.max(0, Math.min(maxCam, p.x - viewport.w * 0.36));
    game.camX += (targetCam - game.camX) * Math.min(1, dt * 6);

    const doorX = (game.level.flagCol + 5) * TILE + 8;
    if (p.x >= doorX && p.onGround) {
      game.flagAnimPhase = 3;
      game.timeTallyTimer = 0;
      game.timeTallyTotal = 0;
    }
  } else if (game.flagAnimPhase === 3) {
    // Phase 3: Classic NES Audible Timer-to-Score Tick-Down inside castle!
    if (game.timeLeft > 0) {
      const take = Math.min(game.timeLeft, Math.max(1, Math.ceil(420 * dt)));
      game.timeLeft = Math.max(0, game.timeLeft - take);
      const pts = Math.round(take) * 10;
      game.timeTallyTotal += pts;
      addScore(pts);
      game.timeTallyTimer -= dt;
      if (game.timeTallyTimer <= 0) {
        AudioSys.sfx.tick();
        game.timeTallyTimer = 0.048;
      }
    } else {
      const doorX = (game.level.flagCol + 5) * TILE + 8;
      if (game.timeTallyTotal > 0) {
        game.popups.push({ x: doorX, y: 7 * TILE, text: `TIME +${game.timeTallyTotal}`, timer: 1.0, vy: -22, color: '#FFD54F' });
      }
      game.flagAnimPhase = 4;
      game.flagTimer = 0.28;
    }
  } else {
    // Phase 4: Classic NES Fireworks!
    game.flagTimer -= dt;
    if (game.flagTimer <= 0) {
      if (game.fireworksLeft > 0) {
        game.fireworksLeft--;
        game.flagTimer = 0.34;
        const bx = (game.level.flagCol + 3 + Math.random() * 5) * TILE;
        const by = (2.5 + Math.random() * 3) * TILE;
        AudioSys.sfx.firework();
        spawnParticles(bx, by, ['#FFD54F', '#FF5252', '#38BDF8', '#4ADE80'][game.fireworksLeft % 4], 14, 105);
        addScore(500, bx, by, '+500');
      } else {
        finishLevelSuccess();
      }
    }
  }
}

export function updateAxeAnimation(dt) {
  game.axeTimer += dt;
  if (game.bridgeCollapseCol >= game.bridgeStartCol && game.axeTimer >= 0.06) {
    game.axeTimer = 0; setTile(game.bridgeCollapseCol, 10, '.');
    spawnParticles(game.bridgeCollapseCol * TILE + 8, 10 * TILE + 6, '#FFAB40', 5, 65); AudioSys.sfx.bump();
    game.bridgeCollapseCol--;
  }
  const boss = game.enemies.find((e) => e.type === 'boss');
  if (boss && !boss.dead) {
    const bossCol = Math.floor((boss.x + boss.w / 2) / TILE);
    if (bossCol > game.bridgeCollapseCol || game.bridgeCollapseCol < game.bridgeStartCol) {
      boss.vy += 520 * dt; boss.y += boss.vy * dt;
      if (boss.y > 13 * TILE) {
        boss.dead = true; boss.flipped = true;
        addScore(5000, boss.x + 12, 10 * TILE, '+5000');
        spawnParticles(boss.x + 12, 12.5 * TILE, '#FF7043', 18, 130);
        if (!game.axeClearPlayed) { game.axeClearPlayed = true; AudioSys.sfx.castleClear(); }
      }
    }
  }
  if (game.bridgeCollapseCol < game.bridgeStartCol) {
    if (!game.axeClearPlayed && (!boss || boss.dead)) {
      game.axeClearPlayed = true;
      AudioSys.sfx.castleClear();
    }
    const p = game.player, goalX = (game.level.width - 13) * TILE;
    if (p.x < goalX) {
      p.facing = 1;
      p.vx = 62;
      p.x += p.vx * dt;
      p.vy = Math.min(300, p.vy + 650 * dt); p.y += p.vy * dt;
      const fR = Math.floor((p.y + p.h) / TILE);
      if (isSolidTile(getTile(Math.floor((p.x + 6) / TILE), fR))) {
        p.y = fR * TILE - p.h; p.vy = 0; p.onGround = true; p.animTimer += dt * 10;
      } else {
        p.onGround = false;
      }
      const maxCam = Math.max(0, game.level.width * TILE - viewport.w);
      const targetCam = Math.max(0, Math.min(maxCam, p.x - viewport.w * 0.36));
      game.camX += (targetCam - game.camX) * Math.min(1, dt * 6);
    } else {
      p.vx = 0; p.animTimer = 0;
      if (!game.axeGoalReached) {
        game.axeGoalReached = true;
        game.rescueShown = true;
        game.axeTimer = 0;
        if (game.level.rescueNpc === 'princess') AudioSys.startMusic('ending', true);
      }
      const waitDur = game.level.rescueNpc === 'princess' ? 4.0 : (game.level.rescueNpc ? 2.5 : 0.9);
      if (game.axeTimer >= waitDur) {
        addScore(Math.floor(game.timeLeft) * 15);
        finishLevelSuccess();
      }
    }
  }
}

export function finishLevelSuccess() {
  const id = game.level.id, ls = game.score - game.levelStartScore;
  let stars = 1;
  if (game.levelCoins >= 14 || ls >= 3800) stars = 2;
  if (game.levelCoins >= 24 || game.topFlagHit || (!game.lostLifeInLevel && ls >= 6000)) stars = 3;
  if (!game.debugLevel) {
    const totalLevels = getActiveMetaList().length || WORLD_META.length;
    const starsMap = getCampaignStarsMap();
    const bestMap = getCampaignBestMap();
    if (stars > (starsMap[id] || 0)) starsMap[id] = stars;
    if (ls > (bestMap[id] || 0)) bestMap[id] = ls;
    if (id <= 32 && id + 1 <= totalLevels) setCampaignUnlocked(id + 1);
    if (id === 32 || id === totalLevels) save.worldsCleared++;
    if (game.score > save.bestScore) save.bestScore = game.score;
    flushSave();
  }
  game.mode = 'result';
  game.lastResultWon = true;
  uiHooks.showResultScreen(true, stars);
}
