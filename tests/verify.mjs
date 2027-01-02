#!/usr/bin/env node
/**
 * Automated zero-dependency Node.js verification suite for Super Mario PWA.
 * Run with: node tests/verify.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Lightweight in-memory localStorage mock for headless storage tests
const memStore = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
  setItem: (k, v) => memStore.set(k, String(v)),
  removeItem: (k) => memStore.delete(k),
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

import { APP_VERSION, QUICKSAVE_KEY, TILE, VIEW_H, isSolidTile } from '../src/config.js';
import { game, save, uiHooks, activeArea, isPermStarActive } from '../src/state.js';
import { keys, inputTimers } from '../src/input.js';
import { buildOutdoorFlagYard } from '../src/levels/builder.js';
import { buildClassicLevel } from '../src/levels/classic.js';
import { buildRemixLevel } from '../src/levels/remix.js';
import { startNewRun, startLevel, startDebugLevel, update, hitBlockFromBelow, hurtPlayer, dropReserveItem } from '../src/simulation.js';
import { saveQuickState, loadQuickState } from '../src/storage.js';
import {
  MARIO_SMALL, MARIO_BIG, SPR_LEAF, SPR_PSWITCH, SPR_PSWITCH_FLAT,
  SPR_STAR_COIN_1, SPR_STAR_COIN_2, SPR_SECRET_KEY, SPR_HAMMER_SUIT, SPR_FROG_SUIT, SPR_TANOOKI_SUIT,
  SPR_YOSHI_EGG, SPR_YOSHI_1, SPR_YOSHI_2, SPR_YOSHI_MOUTH,
  SPR_ANGRY_SUN, SPR_POKEY_HEAD, SPR_POKEY_BODY, SPR_BOO_CHASE, SPR_BOO_SHY,
  SPR_BOBOMB_1, SPR_BOBOMB_2, SPR_THWOMP_IDLE, SPR_THWOMP_MAD,
  SPR_DRYBONES_1, SPR_DRYBONES_2, SPR_DRYBONES_PILE,
  SPR_WIGGLER_HEAD, SPR_WIGGLER_BODY, SPR_TORPEDO, SPR_CHUCK_1, SPR_CHUCK_2,
  SPR_BOOMBOOM_1, SPR_BOOMBOOM_2, SPR_KOOPALING, SPR_KING_BOO,
} from '../src/sprites.js';
import { claimToadHouse, isToadHouseClaimed } from '../src/worldmap.js';
import '../src/renderer.js';
import '../src/ui.js';

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

// 0. Validate all Mario sprite poses (strictly 16px wide, valid tokens, required animation frames) + all Chunk 1-5 sprites
for (const pose of ['idle', 'run1', 'run2', 'run3', 'run4', 'jump', 'skid', 'climb', 'die', 'swim1', 'swim2', 'swim3']) {
  assert(Array.isArray(MARIO_SMALL[pose]) && MARIO_SMALL[pose].length >= 13, `MARIO_SMALL.${pose} missing/short`);
  for (const r of MARIO_SMALL[pose]) assert(r.length === 16 && /^[.RBDSHYWK]+$/.test(r), `MARIO_SMALL.${pose} bad row: ${r}`);
}
for (const pose of ['idle', 'run1', 'run2', 'run3', 'run4', 'jump', 'skid', 'duck', 'climb', 'fire', 'swim1', 'swim2', 'swim3']) {
  assert(Array.isArray(MARIO_BIG[pose]) && MARIO_BIG[pose].length >= 18, `MARIO_BIG.${pose} missing/short`);
  for (const r of MARIO_BIG[pose]) assert(r.length === 16 && /^[.RBDSHYWK]+$/.test(r), `MARIO_BIG.${pose} bad row: ${r}`);
}
for (const [name, spr] of Object.entries({
  SPR_LEAF, SPR_STAR_COIN_1, SPR_STAR_COIN_2, SPR_SECRET_KEY, SPR_HAMMER_SUIT, SPR_FROG_SUIT, SPR_TANOOKI_SUIT,
  SPR_YOSHI_EGG, SPR_YOSHI_1, SPR_YOSHI_2, SPR_YOSHI_MOUTH,
  SPR_ANGRY_SUN, SPR_POKEY_HEAD, SPR_POKEY_BODY, SPR_BOO_CHASE, SPR_BOO_SHY,
  SPR_BOBOMB_1, SPR_BOBOMB_2, SPR_THWOMP_IDLE, SPR_THWOMP_MAD,
  SPR_DRYBONES_1, SPR_DRYBONES_2, SPR_DRYBONES_PILE,
  SPR_WIGGLER_HEAD, SPR_WIGGLER_BODY, SPR_TORPEDO, SPR_CHUCK_1, SPR_CHUCK_2,
  SPR_BOOMBOOM_1, SPR_BOOMBOOM_2, SPR_KOOPALING, SPR_KING_BOO,
})) {
  assert(Array.isArray(spr) && spr.length >= 8, `${name} missing/short`);
  const w0 = spr[0].length;
  for (const row of spr) assert(row.length === w0, `${name} inconsistent row width`);
}
console.log('✓ Validated all 25 Mario sprite poses + 30 enemy/item/Yoshi/boss sprites');

// 1. Version markers & sw.js offline precache completeness
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
assert(sw.includes(`'mario-pwa-${APP_VERSION}'`), `sw.js CACHE_NAME must match ${APP_VERSION}`);
assert(html.includes(`id="title-version">${APP_VERSION}<`), `#title-version must match ${APP_VERSION}`);
assert(new RegExp(`id="settings-version"[^>]*>${APP_VERSION}<`).test(html), `#settings-version must match ${APP_VERSION}`);

const walkJs = (dir, rel = '') => {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...walkJs(path.join(dir, ent.name), r));
    else if (ent.name.endsWith('.js')) out.push(`./src/${r}`);
  }
  return out;
};
const allSrcModules = walkJs(path.join(ROOT, 'src'));
assert(sw.includes("'./styles.css'"), 'sw.js must pre-cache ./styles.css');
for (const mod of allSrcModules) {
  assert(sw.includes(`'${mod}'`), `sw.js must pre-cache ${mod} for 100% offline PWA play`);
}
console.log(`✓ Version (${APP_VERSION}) & sw.js precache verified (${allSrcModules.length} JS modules + styles.css)`);

// 2. Renderer zero per-frame gradient allocation check
const rendererSrc = fs.readFileSync(path.join(ROOT, 'src', 'renderer.js'), 'utf8');
const renderHot = rendererSrc.slice(rendererSrc.indexOf('export function render()'));
assert(!/createLinearGradient|createRadialGradient/.test(renderHot), 'renderer.js must not allocate gradients inside render()/drawScenery()');
console.log('✓ Zero per-frame Canvas gradient allocations verified in src/renderer.js');

// 3. Build all 80 stages (40 Classic + 40 Remix B) & verify shared entity schemas
let remixBlasters = 0;
for (let i = 0; i < 40; i++) {
  const c = buildClassicLevel(i);
  const r = buildRemixLevel(i, 1985);
  assert(c && c.grid && c.grid.length === 14, `Classic stage ${i} invalid`);
  assert(r && r.grid && r.grid.length === 14, `Remix stage ${i} invalid`);
  for (const bl of r.blasters) {
    assert(typeof bl.c === 'number' && typeof bl.r === 'number', `Remix ${r.code} blaster missing {c,r}`);
    remixBlasters++;
  }
}
console.log(`✓ Built all 80 stages (40 Classic + 40 Remix B; ${remixBlasters} Remix Bill Blasters verified)`);

// 4. Verify all 160 checkpoint restores (Classic + Remix B × Small & Super)
function checkNoOverlap(p, area) {
  const c0 = Math.floor(p.x / TILE), c1 = Math.floor((p.x + p.w - 0.01) / TILE);
  const r0 = Math.floor(p.y / TILE), r1 = Math.floor((p.y + p.h - 0.01) / TILE);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const ch = (r >= 0 && r < area.height && c >= 0 && c < area.width) ? area.grid[r][c] : '.';
      if (isSolidTile(ch) || ch === 'L' || ch === 'q') return { ok: false, ch, c, r };
    }
  }
  if (p.x < 2 || p.x + p.w > area.width * TILE - 2 || p.y < 2 || p.y + p.h > 13 * TILE + 2) {
    return { ok: false, ch: 'OOB', x: p.x, y: p.y, h: p.h };
  }
  return { ok: true };
}

let cpChecked = 0;
for (const camp of ['classic', 'remix']) {
  save.campaign = camp;
  for (let w = 0; w < 40; w++) {
    for (const pow of [0, 1]) {
      startLevel(w, true, pow);
      const res = checkNoOverlap(game.player, activeArea());
      assert(res.ok, `Checkpoint stuck on ${camp} idx=${w} pow=${pow}: ${JSON.stringify(res)}`);
      cpChecked++;
    }
  }
}
save.campaign = 'classic';
console.log(`✓ Verified ${cpChecked} checkpoint spawns: 0 stuck`);

// 5. Torture Quick Load anti-stuck rescue suite (12 scenarios × 30 physics frames each)
const torture = [
  { name: '1-1 ground', w: 0, p: 1, mut: (p) => { p.x = 12 * 16 + 2; p.y = 12 * 16 + 2; } },
  { name: '1-1 pipe', w: 0, p: 1, mut: (p) => { p.x = 28 * 16 + 4; p.y = 11 * 16; } },
  { name: '1-2 underground wall', w: 1, p: 1, mut: (p) => { p.x = 30 * 16; p.y = 12 * 16 + 2; }, check: (p) => assert(p.y >= 3 * 16, 'Escaped underground ceiling') },
  { name: '1-4 lava pit', w: 3, p: 1, mut: (p, l) => { for (let c = 10; c < l.width - 20; c++) if (l.grid[13][c] === 'L' && l.grid[12][c] === '.') { p.x = c * 16 + 2; p.y = 12 * 16 + 12; break; } } },
  { name: '8-4 lava pit', w: 31, p: 2, mut: (p, l) => { for (let c = 15; c < l.width - 25; c++) if (l.grid[13][c] === 'L' && l.grid[12][c] === '.') { p.x = c * 16 + 2; p.y = 13 * 16 + 4; break; } } },
  { name: '6-3 snow canopy clip', w: 22, p: 1, mut: (p, l) => { for (let c = 15; c < l.width - 20; c++) for (let r = 5; r <= 11; r++) if (l.grid[r][c] === '=') { p.x = c * 16 + 2; p.y = r * 16 - p.h + 9; return; } } },
  { name: '2-2 coral pillar', w: 5, p: 1, mut: (p, l) => { for (let c = 15; c < l.width - 20; c++) for (let r = 6; r <= 11; r++) if (isSolidTile(l.grid[r][c])) { p.x = c * 16 + 2; p.y = r * 16; return; } } },
  { name: 'OOB & NaN', w: 0, p: 1, mut: (p) => { p.x = NaN; p.y = 260; p.h = 14; p.ducking = false; } },
];
for (const tc of torture) {
  startLevel(tc.w, false, tc.p);
  game.mode = 'playing';
  saveQuickState();
  const snap = JSON.parse(localStorage.getItem(QUICKSAVE_KEY));
  tc.mut(snap.player, game.level);
  localStorage.setItem(QUICKSAVE_KEY, JSON.stringify(snap));
  assert(loadQuickState(), `loadQuickState failed: ${tc.name}`);
  const res = checkNoOverlap(game.player, activeArea());
  assert(res.ok, `Still stuck [${tc.name}]: ${JSON.stringify(res)}`);
  assert(game.player.invulnTimer >= 2.7, `Missing spawn immortality [${tc.name}]`);
  if (tc.check) tc.check(game.player);
  for (let f = 0; f < 30; f++) update(1 / 60);
  assert(game.mode === 'playing', `Died within 0.5s [${tc.name}]`);
}
console.log(`✓ Verified ${torture.length} Quick Load anti-stuck rescue torture cases`);

// 6. Verify Vine Climbing Quick Save/Load fix (Bug #1) + Cloud Heaven Riding Cloud Lift
startDebugLevel('cloud_vine', true);
game.mode = 'playing';
game.player.x = 15 * 16 + 2;
game.player.y = 6 * 16;
keys.jump = true;
update(1 / 60);
keys.jump = false;
assert(game.player.climbingVine && game.player.climbingVine.col === 15, 'Should grab starter vine at col 15');
saveQuickState();
loadQuickState();
assert(game.player.climbingVine && game.player.climbingVine.col === 15, 'Quick Load must restore main-world climbingVine!');

// Climb into Cloud Heaven & ride Cloud Lift
keys.jump = true;
for (let f = 0; f < 180 && !game.inBonusRoom; f++) update(1 / 60);
keys.jump = false;
assert(game.inBonusRoom && game.bonusRoom.isCloudHeaven, 'Should enter Cloud Heaven via vine');
const pl = game.bonusRoom.platforms[0];
assert(pl && pl.kind === 'cloud_ride' && !pl.triggered, 'Cloud Lift should wait idle');
game.player.x = pl.x + 12;
game.player.y = pl.y - game.player.h - 2;
game.player.vy = 20;
const startPlX = pl.x;
for (let f = 0; f < 100; f++) update(1 / 60);
assert(pl.triggered && pl.x > startPlX + 60, 'Cloud Lift should glide rightward carrying Mario');

// Also test Quick Save/Load while grabbing Cloud Heaven entry vine
game.player.x = 3 * 16 + 2;
game.player.y = 8 * 16;
keys.jump = true;
update(1 / 60);
keys.jump = false;
assert(game.player.climbingVine && game.player.climbingVine.col === 3, 'Should grab Cloud Heaven entry vine');
saveQuickState();
loadQuickState();
assert(
  game.player.climbingVine && game.player.climbingVine.col === 3 && Number.isFinite(game.player.climbingVine.baseY),
  'Quick Load must restore Cloud Heaven entryVine with valid topY/baseY!'
);
console.log('✓ Verified main-world & Cloud Heaven vine Quick Save/Load + Riding Cloud Lift');

// 7. Verify Remix B 4-2 vine + Sky Warp Zone & Castle Maze Loopbacks (4-4, 7-4, 8-4)
const r42 = buildRemixLevel(13, 1985);
assert(r42.grid[8][66] === 'V' && r42.grid[1][66] === '.' && r42.vineWarpZone.pipes.length === 3, 'Remix B 4-2 vine broken');
for (const wIdx of [15, 27, 31]) {
  startLevel(wIdx, false, 1);
  game.mode = 'playing';
  for (const ms of game.level.mazeSections) {
    game.player.x = ms.checkCol * 16 + 2;
    game.player.y = (ms.correctMaxY <= 8 * 16) ? (12 * 16 - game.player.h) : (7 * 16 - game.player.h);
    update(1 / 60);
    assert(checkNoOverlap(game.player, activeArea()).ok, `Castle maze loopback clipped on worldIdx=${wIdx}`);
  }
}
console.log('✓ Verified Remix B 4-2 vine + 4-4/7-4/8-4 castle maze loopbacks');

// 8. Verify Debug Permanent Star NEVER leaks into normal play & heals stale normal Quick Saves
save.debugPermStar = true;
startDebugLevel('castle', true);
assert(isPermStarActive() && game.player.starTimer === 99, 'Debug level should start with Perm Star active');
startNewRun(0);
game.mode = 'playing';
for (let f = 0; f < 30; f++) update(1 / 60);
assert(!isPermStarActive() && game.player.starTimer === 0, 'Normal run must NEVER inherit Debug Perm Star!');
// Simulate stale Quick Save from older version where permStar leaked into a non-debug level
saveQuickState();
const staleSnap = JSON.parse(localStorage.getItem(QUICKSAVE_KEY));
staleSnap.permStar = true;
staleSnap.player.starTimer = 99;
localStorage.setItem(QUICKSAVE_KEY, JSON.stringify(staleSnap));
loadQuickState();
assert(!isPermStarActive() && game.player.starTimer === 0, 'Quick Load must heal stale debug star on non-debug saves');
// Legitimate temporary Starman powerup (<12s) on normal save must still be preserved
game.player.starTimer = 8.0;
saveQuickState();
loadQuickState();
assert(!isPermStarActive() && game.player.starTimer >= 7.5 && game.player.starTimer <= 8.5, 'Normal temporary Starman must be preserved on Quick Load');
console.log('✓ Verified Debug Perm Star stays isolated to Debug levels & heals stale saves');

// 9. End-to-end level clear transitions (Flagpole -> Castle -> Fireworks -> Result -> Next Level, Underground Exit Yard, Castle Axe 1-4 & 8-4, Remix B)
{
  let lastResult = null;
  const origShowResult = uiHooks.showResultScreen;
  uiHooks.showResultScreen = (won, stars) => { lastResult = { won, stars, worldIdx: game.worldIdx, code: game.level.code }; };

  const stepUntilResult = (maxFrames, label) => {
    for (let f = 0; f < maxFrames && game.mode !== 'result'; f++) update(1 / 60);
    assert(game.mode === 'result' && lastResult && lastResult.won === true, `${label} failed to reach won result screen (mode=${game.mode}, phase=${game.flagAnimPhase})`);
  };

  // 9a. Classic 1-1 flagpole -> slide -> walk into castle -> time tally -> fireworks -> finishLevelSuccess -> startLevel(1)
  save.campaign = 'classic';
  save.highestUnlocked = 1;
  lastResult = null;
  startNewRun(0);
  game.mode = 'playing';
  game.player.x = game.level.flagCol * TILE + 4;
  game.player.y = 5 * TILE;
  update(1 / 60);
  assert(game.mode === 'flag_anim', '1-1 should enter flag_anim on flagpole contact');
  stepUntilResult(600, 'Classic 1-1 flagpole');
  assert(save.highestUnlocked >= 2 && (save.starsByLevel[1] || 0) >= 1, 'Classic 1-1 clear must unlock 1-2 and record stars');
  startLevel(1, false, game.player.power);
  assert(game.worldIdx === 1 && game.level.code === '1-2', 'Next World transition from 1-1 must load 1-2');

  // 9b. Underground 1-2 exit pipe -> outdoor flag yard -> flagpole -> castle -> clear
  lastResult = null;
  game.mode = 'playing';
  const ex = game.level.exitGoalPipe;
  assert(ex, '1-2 must have exitGoalPipe');
  game.player.x = ex.col * TILE - 10;
  game.player.y = (ex.topRow + 2) * TILE - game.player.h;
  game.player.onGround = true;
  keys.right = true;
  update(1 / 60);
  keys.right = false;
  assert(game.mode === 'pipe_anim', '1-2 should enter pipe_anim at horizontal exit pipe');
  for (let f = 0; f < 180 && game.mode !== 'playing'; f++) update(1 / 60);
  assert(game.mode === 'playing' && game.level.isExitYard, '1-2 exit pipe must emerge into outdoor flag yard');
  game.player.x = game.level.flagCol * TILE + 4;
  game.player.y = 6 * TILE;
  update(1 / 60);
  assert(game.mode === 'flag_anim', '1-2 exit yard should enter flag_anim');
  stepUntilResult(600, 'Classic 1-2 exit yard flagpole');
  assert(save.highestUnlocked >= 3, 'Classic 1-2 clear must unlock 1-3');

  // 9c. Castle 1-4 & Final Castle 8-4 axe -> bridge collapse -> Toad/Princess -> clear
  for (const wIdx of [3, 31]) {
    lastResult = null;
    const prevClears = save.worldsCleared;
    startLevel(wIdx, false, 1);
    game.mode = 'playing';
    if (game.level.mazeSections) game.level.mazeSections.forEach((m) => { m.cleared = true; });
    assert(game.level.axePos, `Castle worldIdx=${wIdx} missing axePos`);
    game.player.x = game.level.axePos.x;
    game.player.y = game.level.axePos.y - 4;
    update(1 / 60);
    assert(game.mode === 'axe_anim', `Castle worldIdx=${wIdx} should enter axe_anim`);
    stepUntilResult(900, `Castle worldIdx=${wIdx} axe clear`);
    if (wIdx === 31) assert(save.worldsCleared === prevClears + 1, '8-4 clear must increment worldsCleared');
  }

  // 9d. Remix B 1-1 flagpole -> castle -> unlock Remix 1-2
  save.campaign = 'remix';
  save.highestUnlockedRemix = 1;
  lastResult = null;
  startNewRun(0);
  game.mode = 'playing';
  game.player.x = game.level.flagCol * TILE + 4;
  game.player.y = 6 * TILE;
  update(1 / 60);
  stepUntilResult(600, 'Remix B 1-1 flagpole');
  assert(save.highestUnlockedRemix >= 2, 'Remix B 1-1 clear must unlock Remix 1-2');

  save.campaign = 'classic';
  uiHooks.showResultScreen = origShowResult;
}
console.log('✓ Verified end-to-end level clears (1-1 flag, 1-2 exit yard, 1-4/8-4 axe, Remix B 1-1)');

// 10. Static cross-module missing-import guard across all src/**/*.js
{
  const stripCommentsAndStrings = (src) => src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n]*/g, ' ')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/`(?:\\.|[^`\\$])*`/g, '``');

  const exportedAll = new Set();
  const fileInfo = [];
  for (const relMod of allSrcModules) {
    const abs = path.join(ROOT, relMod.slice(2));
    const raw = fs.readFileSync(abs, 'utf8');
    const clean = stripCommentsAndStrings(raw);
    const localDecls = new Set();
    for (const m of clean.matchAll(/\bexport\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) {
      exportedAll.add(m[1]);
      localDecls.add(m[1]);
    }
    for (const m of clean.matchAll(/\b(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/g)) localDecls.add(m[1]);
    for (const m of clean.matchAll(/\b(?:const|let|var)\s+\{([^}]+)\}\s*=/g)) {
      for (const part of m[1].split(',')) {
        const alias = part.trim().split(':').pop().split('=')[0].trim();
        if (alias && /^[A-Za-z_$][\w$]*$/.test(alias)) localDecls.add(alias);
      }
    }
    for (const m of clean.matchAll(/\bimport\s+\{([^}]+)\}\s+from\b/g)) {
      for (const part of m[1].split(',')) {
        const alias = part.trim().split(/\s+as\s+/).pop().trim();
        if (alias) localDecls.add(alias);
      }
    }
    for (const m of clean.matchAll(/\bimport\s+(?:\*\s+as\s+)?([A-Za-z_$][\w$]*)\s+from\b/g)) localDecls.add(m[1]);
    fileInfo.push({ relMod, clean, localDecls });
  }
  const missingImports = [];
  for (const { relMod, clean, localDecls } of fileInfo) {
    const body = clean.replace(/\bimport[\s\S]*?from\s+['"][^'"]+['"];?/g, '');
    for (const sym of exportedAll) {
      if (localDecls.has(sym) || sym.length <= 2) continue;
      // Match bare identifier usage (not object property access `.sym` and not object literal key `sym:`)
      const re = new RegExp(`(?<![.\\w$])\\b${sym}\\b(?!\\s*[:(]?\\s*\\{)`, 'g');
      let m;
      while ((m = re.exec(body)) !== null) {
        const after = body.slice(m.index + sym.length).trimStart();
        if (after.startsWith(':')) continue; // object property key
        // Skip method shorthand inside object literals like `updateHud() {}` in state.js uiHooks
        if (relMod === './src/state.js' && /^(updateHud|showResultScreen|syncQuickSaveUI|showTitleScreen|syncAudioUI|showActionToast)\b/.test(sym)) continue;
        missingImports.push(`${relMod} references unimported symbol "${sym}"`);
        break;
      }
    }
  }
  assert(missingImports.length === 0, `Missing ES module imports detected:\n  ${missingImports.join('\n  ')}`);
}
console.log(`✓ Static cross-module import check passed across all ${allSrcModules.length} modules`);

// 11. Extra Power-Ups toggle (Classic OFF vs Extra ON: Super Leaf, Ice Flower, P-Switch, Reserve Box)
{
  assert(SPR_LEAF.length === 14 && SPR_PSWITCH.length === 14 && SPR_PSWITCH_FLAT.length === 6, 'Extra sprites invalid');

  // 11a. Toggle OFF: pure 1985 SMB1 (zero P-Switches, M block always spawns Fire Flower when Super, no Reserve store)
  save.extraPowerups = false;
  startNewRun(0);
  game.mode = 'playing';
  assert(game.items.every((it) => it.type !== 'pswitch'), 'Toggle OFF must not spawn P-Switches');
  game.player.power = 1; game.player.h = 24;
  game.level.grid[8][20] = 'M';
  hitBlockFromBelow(20, 8);
  assert(game.items.some((it) => it.type === 'flower'), 'Toggle OFF M-block while Super must spawn Fire Flower');
  assert(game.reserveItem === null, 'Toggle OFF must not populate Reserve Box');

  // 11b. Toggle ON: P-Switch spawns & swaps B <-> o, then safely restores without trapping Mario
  save.extraPowerups = true;
  startNewRun(0);
  game.mode = 'playing';
  const sw = game.items.find((it) => it.type === 'pswitch');
  assert(sw, 'Toggle ON must place at least one P-Switch in 1-1');
  const bricksBefore = game.level.grid.flat().filter((ch) => ch === 'B').length;
  assert(bricksBefore > 0, '1-1 should contain bricks');
  game.player.x = sw.x;
  game.player.y = sw.y - game.player.h + 4;
  game.player.vy = 40;
  update(1 / 60);
  assert(sw.pressed && game.pSwitchTimer > 8.0, 'Stomping P-Switch must activate timer');
  assert(game.level.grid.flat().filter((ch) => ch === 'B').length !== bricksBefore, 'P-Switch must swap B <-> o');
  // Expire P-Switch timer and verify clean restore with Mario safe
  game.pSwitchTimer = 0.01;
  update(1 / 60);
  assert(game.pSwitchTimer === 0 && game.pSwitchSwapped.length === 0, 'P-Switch must restore cleanly on expiry');
  assert(checkNoOverlap(game.player, activeArea()).ok, 'P-Switch restore must never trap Mario');

  // 11c. Super Leaf -> Raccoon Mario (power 3): Reserve stores Mushroom, tail whip kills Goomba, hover slows fall, P-Flight works
  game.player.power = 1; game.player.h = 24;
  game.items.push({ type: 'leaf', x: game.player.x, y: game.player.y, w: 14, h: 14, vx: 0, vy: 0, emerging: false, inBonus: false, leafAge: 0 });
  update(1 / 60);
  assert(game.player.power === 3, 'Collecting Super Leaf must transform Mario to Raccoon (power=3)');
  assert(game.reserveItem === 'mushroom', 'Displaced Super Mushroom must be stored in Reserve Box');
  // Tail whip an adjacent Goomba
  const targetG = { type: 'goomba', x: game.player.x + 16, y: game.player.y + 8, w: 14, h: 14, vx: 0, vy: 0, onGround: true, dead: false, flipped: false, active: true };
  game.enemies.push(targetG);
  inputTimers.fireBuffer = 0.1;
  update(1 / 60);
  assert(game.player.tailTimer > 0 && targetG.dead, 'Raccoon Tail Whip must defeat adjacent Goomba');
  // Slow-fall hover check
  game.player.onGround = false;
  game.player.y = 4 * TILE;
  game.player.vy = 180;
  keys.jump = true;
  update(1 / 60);
  keys.jump = false;
  assert(game.player.vy <= 40, `Raccoon hover must cap fall velocity (got ${game.player.vy})`);

  // 11d. Ice Flower -> Ice Mario (power 4): stores Leaf in Reserve, freezes Buzzy Beetle into standable/kickable Ice Block
  game.items.push({ type: 'ice', x: game.player.x, y: game.player.y, w: 14, h: 14, vx: 0, vy: 0, emerging: false, inBonus: false });
  update(1 / 60);
  assert(game.player.power === 4 && game.reserveItem === 'leaf', 'Ice Flower must set power=4 and store Leaf in Reserve Box');
  const buzzy = { type: 'buzzy', x: game.player.x + 20, y: 12 * TILE - 14, w: 14, h: 14, vx: 0, vy: 0, onGround: true, state: 'walk', dead: false, flipped: false, active: true };
  game.enemies.push(buzzy);
  game.player.y = 12 * TILE - game.player.h;
  game.player.onGround = true;
  game.player.facing = 1;
  game.player.fireCooldown = 0;
  game.fireballs = [];
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 20 && game.iceBlocks.length === 0; f++) update(1 / 60);
  assert(buzzy.dead && game.iceBlocks.length >= 1, 'Ice Ball must freeze even fireproof Buzzy Beetle into a solid Ice Block');

  // 11e. Quick Save/Load preserves Ice power, Reserve Box, & Ice Blocks; hurt to Small auto-drops Reserve Item!
  saveQuickState();
  loadQuickState();
  assert(game.player.power === 4 && game.reserveItem === 'leaf' && game.iceBlocks.length >= 1, 'Quick Load must preserve Ice Mario, Reserve Box, and Ice Blocks');
  game.player.invulnTimer = 0;
  hurtPlayer(); // Ice(4) -> Super(1)
  assert(game.player.power === 1 && game.reserveItem === 'leaf', 'First hit from Ice drops to Super keeping Reserve');
  game.player.invulnTimer = 0;
  hurtPlayer(); // Super(1) -> Small(0) + auto-drops Reserve Leaf!
  assert(game.player.power === 0 && game.reserveItem === null && game.items.some((it) => it.fromReserve && it.type === 'leaf'), 'Shrinking to Small must auto-drop Reserve Item');
  // Also test manual dropReserveItem()
  game.reserveItem = 'flower';
  assert(dropReserveItem() && game.reserveItem === null && game.items.some((it) => it.fromReserve && it.type === 'flower'), 'Manual dropReserveItem() must drop stored Flower');
}
console.log('✓ Verified Extra Power-Ups toggle (Super Leaf, Ice Flower, P-Switch, Reserve Box & Quick Save)');

// 12. Flagpole over-jump & end-of-level return regression (1-1 maxX + Outdoor Flag Yard right-side pedestal)
{
  startNewRun(0);
  game.mode = 'playing';
  game.player.power = 3; game.player.h = 24;
  // Fly past flagpole to maxX at end of level
  game.player.x = (game.level.flagCol + 2) * TILE;
  game.player.y = 4 * TILE;
  keys.right = true;
  for (let f = 0; f < 100; f++) update(1 / 60);
  keys.right = false;
  assert(game.mode === 'playing' && game.player.onGround, 'Mario landing past flagpole should stay playable on ground');
  // Duck and stand up cleanly at maxX
  keys.down = true; update(1 / 60);
  assert(game.player.ducking === true, 'Ducking at end of level should work');
  keys.down = false; update(1 / 60);
  assert(game.player.ducking === false, 'Releasing down at end of level must stand up cleanly');
  // Walk back left from maxX and grab flagpole cleanly!
  keys.left = true;
  for (let f = 0; f < 180 && game.mode === 'playing'; f++) update(1 / 60);
  assert(game.mode === 'flag_anim' && !keys.left, 'Walking back left from maxX must grab flagpole and clear held inputs');

  // Outdoor Flag Yard (1-2/2-2/4-2/7-2) with solid pedestal 'X' at col 29: walking back left from right side must also grab flagpole!
  game.level = buildOutdoorFlagYard('overworld', { id: 2, code: '1-2', name: 'Yard', timeLimit: 400 });
  game.mode = 'playing';
  game.player.x = 32 * TILE; game.player.y = 12 * TILE - game.player.h; game.player.onGround = true; game.player.vx = 0;
  keys.left = true;
  for (let f = 0; f < 120 && game.mode === 'playing'; f++) update(1 / 60);
  assert(game.mode === 'flag_anim', 'Walking back left into Outdoor Flag Yard pedestal must cleanly grab flagpole');
}
console.log('✓ Verified flagpole over-jump recovery & Outdoor Flag Yard right-side grab');

// 13. World 9 Classic Biomes & 6 New Enemies (Desert, Ghost House, Sky Airship, Volcano) + Debug Biomes
{
  // 13a. 9-1 Desert: Quicksand hop-out, Angry Sun swoop, Pokey fireball shrink, & clearing 9-1 doesn't unlock 2-1
  save.campaign = 'classic';
  save.highestUnlocked = 1;
  startNewRun(32);
  game.mode = 'playing';
  assert(game.level.theme === 'desert' && game.level.code === '9-1', '9-1 must be Desert theme');
  // Quicksand slow-sink & jump escape at col 35
  game.player.x = 35 * TILE; game.player.y = 12 * TILE - 10; game.player.vy = 20; game.player.onGround = false;
  update(1 / 60);
  assert(game.player.vy <= 30, 'Quicksand must slow downward sink velocity');
  inputTimers.jumpBuffer = 0.1;
  update(1 / 60);
  assert(game.player.vy < -150, 'Jumping in quicksand must launch Mario upward to escape');
  // Angry Sun swoop check
  const sun = game.enemies.find((e) => e.type === 'angry_sun');
  assert(sun, '9-1 must contain Angry Sun');
  sun.timer = 0.01;
  for (let f = 0; f < 10; f++) update(1 / 60);
  assert(sun.state === 'swoop', 'Angry Sun must enter swoop state when timer expires');
  // Pokey fireball segment shrink
  const pokey = game.enemies.find((e) => e.type === 'pokey');
  assert(pokey && pokey.segments >= 3, '9-1 must contain multi-segment Pokey');
  const prevSegs = pokey.segments;
  game.camX = Math.max(0, pokey.x - 80);
  game.fireballs.push({ x: pokey.x + 4, y: pokey.y + 8, w: 6, h: 6, vx: 60, vy: 0, life: 2.0, ice: false });
  update(1 / 60);
  assert(pokey.segments === prevSegs - 1, 'Fireball must shrink Pokey by 1 segment');
  // Clearing 9-1 must NOT unlock 2-1 on a fresh save
  game.player.x = game.level.flagCol * TILE + 4; game.player.y = 5 * TILE;
  update(1 / 60);
  for (let f = 0; f < 600 && game.mode !== 'result'; f++) update(1 / 60);
  assert(game.mode === 'result' && save.highestUnlocked === 1, 'Clearing always-unlocked 9-1 must not unlock Worlds 2-8');

  // 13b. 9-2 Ghost House: Boo look-away shy vs chase + Haunted Puzzle Door teleport
  startNewRun(33);
  game.mode = 'playing';
  assert(game.level.theme === 'ghost' && game.level.doors.length >= 4, '9-2 must be Ghost House with doors');
  const boo = game.enemies.find((e) => e.type === 'boo');
  assert(boo, '9-2 must contain Boo');
  boo.active = true;
  game.player.x = boo.x - 48; game.player.y = boo.y; game.player.facing = 1; // Facing toward Boo
  update(1 / 60);
  assert(boo.shy === true && boo.vx === 0 && boo.vy === 0, 'Boo must freeze & turn shy when Mario looks at it');
  game.player.facing = -1; // Turn back on Boo
  const oldBooX = boo.x;
  for (let f = 0; f < 12; f++) update(1 / 60);
  assert(boo.shy === false && boo.x < oldBooX, 'Boo must chase Mario when Mario turns away');
  // Enter secret upper Door B (doors[1]) pressing Down
  const doorB = game.level.doors[1];
  game.player.x = doorB.col * TILE + 2;
  game.player.y = doorB.bottomRow * TILE - game.player.h;
  game.player.onGround = true;
  keys.down = true;
  update(1 / 60);
  keys.down = false;
  assert(Math.abs(game.player.x - (doorB.destCol * TILE + 2)) < 24, 'Ghost House door must teleport Mario to destination');

  // 13c. 9-3 Sky Airship: Bob-omb stomp -> lit -> explosion destroys adjacent brick!
  startNewRun(34);
  game.mode = 'playing';
  assert(game.level.theme === 'airship', '9-3 must be Airship theme');
  const bomb = game.enemies.find((e) => e.type === 'bobomb');
  assert(bomb, '9-3 must contain Bob-omb');
  bomb.active = true; bomb.x = 20 * TILE; bomb.y = 10 * TILE - 14; bomb.vx = 0; bomb.onGround = true;
  game.level.grid[9][21] = 'B'; // Place brick next to Bob-omb
  game.player.x = bomb.x; game.player.y = bomb.y - game.player.h + 4; game.player.vy = 60;
  update(1 / 60);
  assert(bomb.state === 'lit', 'Stomping Bob-omb must light its fuse');
  game.player.x = 12 * TILE; // Move Mario away from blast
  bomb.fuseTimer = 0.01;
  update(1 / 60);
  assert(!game.enemies.includes(bomb) && game.level.grid[9][21] === '.', 'Bob-omb explosion must remove Bob-omb and break nearby brick');

  // 13d. 9-4 Volcanic Dark Land: Thwomp slam + Dry Bones crumble & reassemble
  startNewRun(35);
  game.mode = 'playing';
  assert(game.level.theme === 'volcano' && game.level.axePos, '9-4 must be Volcano theme with Bowser Axe');
  const thw = game.enemies.find((e) => e.type === 'thwomp');
  const db = game.enemies.find((e) => e.type === 'drybones');
  assert(thw && db, '9-4 must contain Thwomp and Dry Bones');
  thw.active = true;
  game.player.x = thw.x + 4; game.player.y = 12 * TILE - game.player.h;
  update(1 / 60);
  assert(thw.state === 'slam', 'Thwomp must slam when Mario approaches underneath');
  game.player.x = thw.x - 64; // Step clear before impact
  for (let f = 0; f < 60 && thw.state === 'slam'; f++) update(1 / 60);
  assert(thw.state === 'rest', 'Thwomp must land in rest state on solid ground');
  // Dry Bones stomp -> crumbled -> reassembles
  db.active = true; db.x = 26 * TILE; db.y = 12 * TILE - 20; db.vx = 0;
  game.player.x = db.x; game.player.y = db.y - game.player.h + 4; game.player.vy = 60;
  update(1 / 60);
  assert(db.state === 'crumbled', 'Stomping Dry Bones must crumble it');
  db.crumbleTimer = 0.01;
  update(1 / 60);
  assert(db.state === 'walk', 'Crumbled Dry Bones must reassemble back into walk state');

  // 13e. All 4 World 9 Debug biomes build & start cleanly
  for (const bk of ['desert', 'ghost', 'airship', 'volcano']) {
    startDebugLevel(bk, true);
    assert(game.level.theme === bk && checkNoOverlap(game.player, activeArea()).ok, `Debug biome ${bk} spawn failed`);
  }
  game.debugLevel = null; game.permStar = false;
}
console.log('✓ Verified World 9 biomes (Desert, Ghost, Airship, Volcano), 6 new enemies & Debug biomes');

// 14. Chunk 1: Yoshi Companion (Mount, Tongue Gulp, Red Koopa 3-Way Fire Breath, Hit-Shield Dismount, Quick Save/Load)
{
  save.extraPowerups = true;
  save.campaign = 'classic';
  startNewRun(0);
  game.mode = 'playing';
  const starterYoshi = game.yoshis.find((y) => y.state === 'idle');
  assert(starterYoshi, '1-1 must spawn starter Green Yoshi when Extra Power-Ups ON');
  // Mount Yoshi from above
  game.player.x = starterYoshi.x;
  game.player.y = starterYoshi.y - game.player.h + 4;
  game.player.vy = 60;
  update(1 / 60);
  assert(game.player.ridingYoshi === true, 'Landing on Yoshi must mount Mario onto Yoshi');
  // Tongue gulp Red Koopa -> loads yoshiMouthFire, next tongue shoots 3-way fireballs!
  const rk = { type: 'koopa', color: 'red', state: 'walk', x: game.player.x + 26, y: game.player.y + 4, w: 14, h: 20, vx: 0, vy: 0, onGround: true, dead: false, flipped: false, active: true };
  game.enemies.push(rk);
  game.player.facing = 1;
  game.player.yoshiTongueCooldown = 0;
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 10 && !game.player.yoshiMouthFire; f++) update(1 / 60);
  assert(rk.dead && game.player.yoshiMouthFire === true, 'Yoshi tongue must gulp Red Koopa and charge Fire Breath');
  game.player.yoshiTongueCooldown = 0;
  game.player.yoshiTongueTimer = 0;
  game.fireballs = [];
  inputTimers.fireBuffer = 0.1;
  update(1 / 60);
  assert(game.fireballs.length >= 3 && !game.player.yoshiMouthFire, 'Yoshi Fire Breath must spit 3-way fireballs');
  // Rapid Fire presses during Yoshi tongue cooldown must NEVER fall through to Mario's own Fire/Ice/Hammer/Tail power!
  for (const pow of [2, 3, 4, 5]) {
    game.player.power = pow;
    game.player.yoshiTongueCooldown = 0.25;
    game.player.fireCooldown = 0;
    game.player.tailCooldown = 0;
    game.player.tailTimer = 0;
    game.fireballs = [];
    inputTimers.fireBuffer = 0.1;
    update(1 / 60);
    assert(game.fireballs.length === 0 && game.player.tailTimer === 0, `Rapid Fire on Yoshi during cooldown must not trigger Mario power=${pow}`);
  }
  game.player.power = 1;
  // Quick Save & Load preserves mounted Yoshi
  saveQuickState();
  game.player.ridingYoshi = false;
  loadQuickState();
  assert(game.player.ridingYoshi === true, 'Quick Load must restore ridingYoshi state');
  // Extra hit-shield dismount spawns fleeing Yoshi
  game.player.invulnTimer = 0;
  hurtPlayer();
  assert(game.player.ridingYoshi === false && game.yoshis.some((y) => y.state === 'flee'), 'Hurt while riding Yoshi must dismount & flee instead of shrinking Mario');
}
console.log('✓ Verified Chunk 1: Yoshi Companion (Mount, Tongue Gulp, 3-Way Fire Breath, Shield Dismount & Quick Save)');

// 15. Chunk 2: 3 Golden Star Coins per Stage + True SMW 2-Step Golden Key & Locked Keyhole Exit
{
  save.campaign = 'classic';
  save.starCoinsByLevel = {};
  save.secretExitsByLevel = {};
  startNewRun(0);
  game.mode = 'playing';
  assert(game.starCoins.length === 3, '1-1 must spawn 3 oversized Golden Star Coins');
  assert(game.secretKey && !game.secretKey.collected, '1-1 must hide an SMW Golden Key off the main path');
  assert(game.secretGoal && !game.secretGoal.triggered, '1-1 must spawn a locked SMW Secret Red Flag / Keyhole Exit');
  assert(game.secretKey.x < game.secretGoal.x && game.secretKey.y <= 5 * TILE, 'Hidden Golden Key must sit elevated and earlier than the Keyhole Exit');
  const startLives = game.lives;
  for (const sc of game.starCoins) {
    game.player.x = sc.x;
    game.player.y = sc.y;
    update(1 / 60);
  }
  assert(game.starCoins.every((s) => s.collected), 'All 3 Star Coins must be collectible');
  assert(save.starCoinsByLevel[1] === 7, `Collecting all 3 Star Coins must persist bitmask 7 (got ${save.starCoinsByLevel[1]})`);
  assert(game.lives === startLives + 1, 'Collecting 3/3 Star Coins must award 1-UP');

  // Touching Secret Goal WITHOUT Golden Key must NOT clear stage (locked, never accidental!)
  save.highestUnlocked = 1;
  const sg = game.secretGoal;
  game.player.x = sg.x;
  game.player.y = sg.y + 4;
  update(1 / 60);
  assert(!sg.triggered && !save.secretExitsByLevel[1] && game.mode === 'playing', 'Touching Secret Keyhole WITHOUT Golden Key must remain locked and never end the stage');

  // Grab Hidden Golden Key -> persists across Quick Save / Quick Load -> unlocks Secret Exit!
  game.player.x = game.secretKey.x;
  game.player.y = game.secretKey.y;
  update(1 / 60);
  assert(game.secretKey.collected && game.player.hasSecretKey === true, 'Picking up hidden Golden Key must set hasSecretKey=true');
  saveQuickState();
  game.player.hasSecretKey = false;
  loadQuickState();
  assert(game.player.hasSecretKey === true && game.secretKey.collected === true, 'Quick Load must restore carried Golden Key');

  // Now touch Secret Keyhole WITH Golden Key -> triggers secret clear, 🔑 badge & 2-stage shortcut!
  game.player.x = game.secretGoal.x;
  game.player.y = game.secretGoal.y + 4;
  update(1 / 60);
  assert(game.secretGoal.triggered && save.secretExitsByLevel[1] === true && game.mode === 'result' && save.highestUnlocked >= 3, 'Touching Secret Keyhole WITH Golden Key must unlock secret clear, persist 🔑 badge & 2-stage shortcut');

  // Verify every X-1 & 9-2 stage across Classic & Remix B spawns both Golden Key & Locked Keyhole cleanly
  for (const camp of ['classic', 'remix']) {
    save.campaign = camp;
    for (const idx of [0, 4, 8, 12, 16, 20, 24, 28, 32, 33, 36]) {
      startNewRun(idx);
      assert(game.secretKey && game.secretGoal && game.secretKey.x < game.secretGoal.x, `${camp} idx=${idx} (${game.level.code}) must spawn both Golden Key and Locked Keyhole`);
    }
  }
  save.campaign = 'classic';
}
console.log('✓ Verified Chunk 2: 3 Star Coins (1-UP & bitmask) + True SMW 2-Step Golden Key & Locked Keyhole Exits');

// 16. Chunk 3: SMW Spin Jump, NSMB Wall-Jump, Ground Pound, SMB3 Hammer Suit & Frog Suit
{
  save.extraPowerups = true;
  startNewRun(0);
  game.mode = 'playing';
  game.player.power = 1; game.player.h = 24;
  // 16a. Spin Jump launches with spinning=true & safely bounces off Spiny!
  game.player.onGround = true;
  inputTimers.spinBuffer = 0.1;
  update(1 / 60);
  assert(game.player.spinning === true && game.player.vy < -200, 'Spin Jump must launch with spinning=true');
  const sp = { type: 'spiny', x: game.player.x, y: game.player.y + 24, w: 14, h: 14, vx: 0, vy: 0, onGround: true, dead: false, flipped: false, active: true };
  game.enemies.push(sp);
  game.player.vy = 90;
  game.player.y = sp.y - game.player.h + 4;
  update(1 / 60);
  assert(game.player.vy <= -175 && game.player.power === 1, `Spin Jump must bounce safely off Spiny without taking damage (vy=${game.player.vy}, pow=${game.player.power})`);

  // 16b. Ground Pound smashes brick below!
  game.level.grid[10][24] = 'B';
  game.player.x = 24 * TILE + 1;
  game.player.y = 7 * TILE;
  game.player.onGround = false;
  game.player.spinning = false;
  game.player.vy = 10;
  inputTimers.downBuffer = 0.1;
  update(1 / 60);
  assert(game.player.groundPound === true, 'Airborne Down tap must initiate Ground Pound');
  for (let f = 0; f < 30 && game.level.grid[10][24] === 'B'; f++) update(1 / 60);
  assert(game.level.grid[10][24] === '.', 'Ground Pound slam must shatter brick block underneath');

  // 16c. NSMB Wall-Slide & Wall-Jump kicks away from solid wall!
  for (let r = 5; r <= 11; r++) game.level.grid[r][32] = 'X';
  game.player.x = 32 * TILE - game.player.w - 0.5;
  game.player.y = 7 * TILE;
  game.player.onGround = false;
  game.player.groundPound = false;
  game.player.vy = 80;
  keys.right = true;
  update(1 / 60);
  assert(game.player.wallSlideDir === 1, 'Pressing into solid wall while falling must activate wallSlideDir=1');
  inputTimers.jumpBuffer = 0.1;
  update(1 / 60);
  keys.right = false;
  assert(game.player.vx < -100 && game.player.vy < -200, 'Wall-Jump must kick Mario up and away from wall');

  // 16d. SMB3 Hammer Suit (power=5): piercing arc hammers defeat Thwomp!
  game.yoshis = []; game.player.ridingYoshi = false;
  game.player.x = 20 * TILE; game.player.y = 12 * TILE - game.player.h; game.player.vx = 0; game.player.vy = 0; game.player.onGround = true;
  game.camX = game.player.x - 80;
  game.items.push({ type: 'hammer_suit', x: game.player.x, y: game.player.y, w: 14, h: 14, vx: 0, vy: 0, emerging: false, inBonus: false });
  update(1 / 60);
  assert(game.player.power === 5, 'Collecting Hammer Suit must set power=5');
  const thw = { type: 'thwomp', state: 'idle', homeY: game.player.y - 16, x: game.player.x + 56, y: game.player.y - 16, w: 20, h: 24, vx: 0, vy: 0, dead: false, active: true };
  game.enemies = [thw];
  game.player.facing = 1; game.player.fireCooldown = 0; game.player.growTimer = 0; game.fireballs = [];
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 55 && !thw.dead; f++) update(1 / 60);
  assert(thw.dead, `Hammer Suit thrown hammer must defeat armored Thwomp (pow=${game.player.power}, yoshi=${game.player.ridingYoshi}, fbs=${game.fireballs.length}, thw=[${Math.round(thw.x)},${Math.round(thw.y)}])`);

  // 16e. SMB3 Frog Suit (power=6): turbo underwater 8-way swimming!
  startNewRun(5); // 2-2 Underwater
  game.mode = 'playing';
  game.items.push({ type: 'frog_suit', x: game.player.x, y: game.player.y, w: 14, h: 14, vx: 0, vy: 0, emerging: false, inBonus: false });
  update(1 / 60);
  assert(game.player.power === 6, 'Collecting Frog Suit must set power=6');
  keys.right = true;
  for (let f = 0; f < 10; f++) update(1 / 60);
  keys.right = false;
  assert(game.player.vx > 105, `Frog Suit must swim fast underwater (got vx=${game.player.vx})`);

  // 16f. SMB3 Tanooki Suit (power=7): Tail Whip + Down+Fire Invincible Stone Statue + falling Spiny crush!
  startNewRun(0);
  game.mode = 'playing';
  game.yoshis = []; game.player.ridingYoshi = false;
  game.items.push({ type: 'tanooki_suit', x: game.player.x, y: game.player.y, w: 14, h: 14, vx: 0, vy: 0, emerging: false, inBonus: false });
  update(1 / 60);
  assert(game.player.power === 7, 'Collecting Tanooki Suit must set power=7');
  // Down + Fire transforms into invincible Jizo Stone Statue!
  keys.down = true;
  inputTimers.fireBuffer = 0.1;
  update(1 / 60);
  assert(game.player.statueTimer > 3.5, 'Down + Fire as Tanooki Mario must activate Stone Statue');
  game.player.invulnTimer = 0;
  hurtPlayer();
  assert(game.player.power === 7 && game.player.statueTimer > 0, 'Stone Statue must be completely invincible to hurtPlayer()');
  // Falling Stone Statue crushes Spiny underneath!
  const stSpiny = { type: 'spiny', x: game.player.x, y: 12 * TILE - 14, w: 14, h: 14, vx: 0, vy: 0, onGround: true, dead: false, flipped: false, active: true };
  game.enemies = [stSpiny];
  game.player.y = stSpiny.y - game.player.h + 2;
  game.player.vy = 120;
  game.player.onGround = false;
  update(1 / 60);
  keys.down = false;
  assert(stSpiny.dead && game.player.power === 7, 'Falling Tanooki Stone Statue must crush Spiny safely');
}
console.log('✓ Verified Chunk 3: Spin Jump, Wall-Jump, Ground Pound, Hammer Suit, Frog Suit & Tanooki Suit');

// 17. Chunks 4 & 5: World 10 Iconic Biomes (Jungle, Giant Land 2x, Shipwreck, Star Road) + Boss Variety
{
  save.campaign = 'classic';
  // 17a. 10-1 Jungle: Wiggler turns angry-red & speeds up when stomped!
  startNewRun(36);
  game.mode = 'playing';
  assert(game.level.theme === 'jungle' && game.level.code === '10-1', '10-1 must be Jungle theme');
  const wig = game.enemies.find((e) => e.type === 'wiggler');
  assert(wig && !wig.angry, '10-1 must contain calm Wiggler');
  wig.active = true;
  game.player.x = wig.x + 4; game.player.y = wig.y - game.player.h + 4; game.player.vy = 60;
  update(1 / 60);
  assert(wig.angry === true && Math.abs(wig.vx) >= 70, 'Stomping Wiggler must enrage it into fast red charge');

  // 17b. 10-2 Giant Land: 2x double-sized Goomba & Koopa hitboxes!
  startNewRun(37);
  assert(game.level.theme === 'giant' && game.level.code === '10-2', '10-2 must be Giant Land theme');
  const gGoomba = game.enemies.find((e) => e.type === 'goomba' && e.giant);
  const gKoopa = game.enemies.find((e) => e.type === 'koopa' && e.giant);
  assert(gGoomba && gGoomba.w === 28 && gKoopa && gKoopa.h === 40, '10-2 must contain 2x Giant Goomba (w=28) and Giant Koopa (h=40)');

  // 17c. 10-3 Sunken Ghost Ship: underwater Torpedo Ted + Frog Suit!
  startNewRun(38);
  assert(game.level.theme === 'shipwreck' && game.level.code === '10-3', '10-3 must be Shipwreck theme');
  assert(game.enemies.some((e) => e.type === 'torpedo'), '10-3 must contain Torpedo Ted');

  // 17d. 10-4 Star Road Summit: Chargin' Chuck (3-stomp HP) + Boom Boom Boss!
  startNewRun(39);
  game.mode = 'playing';
  assert(game.level.theme === 'star_road' && game.level.code === '10-4', '10-4 must be Star Road theme');
  const chuck = game.enemies.find((e) => e.type === 'chuck');
  const boom = game.enemies.find((e) => e.type === 'boss');
  assert(chuck && chuck.hp === 3, '10-4 must contain 3-HP Chargin Chuck');
  assert(boom && boom.bossKind === 'boomboom', '10-4 must feature Boom Boom boss');
  chuck.active = true;
  game.player.x = chuck.x; game.player.y = chuck.y - game.player.h + 4; game.player.vy = 60;
  update(1 / 60);
  assert(chuck.hp === 2, 'First stomp on Chargin Chuck must drop HP from 3 to 2');

  // 17e. Real Boss Variety across Castles: 2-4 Boom Boom, 3-4 Koopaling (stompable!), 4-4 King Boo!
  startNewRun(7); // 2-4
  assert(game.enemies.find((e) => e.type === 'boss')?.bossKind === 'boomboom', '2-4 must feature Boom Boom');
  startNewRun(11); // 3-4
  game.mode = 'playing';
  const kpal = game.enemies.find((e) => e.type === 'boss');
  assert(kpal && kpal.bossKind === 'koopaling', '3-4 must feature Koopaling');
  const prevKpHp = kpal.hp;
  kpal.active = true;
  game.player.x = kpal.x + 4; game.player.y = kpal.y - game.player.h + 4; game.player.vy = 80;
  update(1 / 60);
  assert(kpal.hp === prevKpHp - 1 && kpal.shellSpinTimer > 0, 'Stomping Koopaling must deal 1 damage and trigger shell spin');
  startNewRun(15); // 4-4
  assert(game.enemies.find((e) => e.type === 'boss')?.bossKind === 'kingboo', '4-4 must feature King Boo');

  // 17f. All 4 World 10 Debug biomes build & start cleanly
  for (const bk of ['jungle', 'giant', 'shipwreck', 'star_road']) {
    startDebugLevel(bk, true);
    assert(game.level.theme === bk && checkNoOverlap(game.player, activeArea()).ok, `Debug biome ${bk} spawn failed`);
  }
  game.debugLevel = null; game.permStar = false;
}
console.log('✓ Verified Chunks 4 & 5: World 10 Biomes (Jungle, Giant 2x, Shipwreck, Star Road) & Boss Variety (Boom Boom, Koopaling, King Boo)');

// 18. Chunk 6: Interactive Pixel World Map + Toad House Bonus Chests
{
  save.campaign = 'classic';
  save.toadHousesClaimed = {};
  game.reserveItem = null;
  game.toadHouseGift = null;
  assert(!isToadHouseClaimed(0), 'World 1 Toad House should start unclaimed');
  const r1 = claimToadHouse(0, 1);
  assert(!r1.alreadyClaimed && r1.prize && game.reserveItem === r1.prize.id && game.toadHouseGift === r1.prize.id, 'Claiming Toad House must store prize in Reserve Box');
  assert(isToadHouseClaimed(0), 'World 1 Toad House must be marked claimed after pickup');
  const r2 = claimToadHouse(0, 2);
  assert(r2.alreadyClaimed === true, 'Re-claiming same World Toad House must return alreadyClaimed');
  // Starting a new run must carry the Toad House gift straight into game.reserveItem!
  startNewRun(0);
  assert(game.reserveItem === r1.prize.id && game.toadHouseGift === null, 'startNewRun must carry Toad House gift into active Reserve Box');
}
console.log('✓ Verified Chunk 6: Pixel World Map & Toad House Bonus Chests (claim, persist, carry into Reserve Box)');

// 19. v54 mario.md Gameplay-vs-Code Alignment Verification
{
  // 19a. 9-2 Boo Mansion has King Boo in both Classic and Remix B
  for (const camp of ['classic', 'remix']) {
    save.campaign = camp;
    startNewRun(33); // 9-2
    assert(game.level.code === '9-2' && game.level.theme === 'ghost', `${camp} 9-2 must be Ghost House`);
    const kb = game.enemies.find((e) => e.type === 'boss' && e.bossKind === 'kingboo');
    assert(kb, `${camp} 9-2 Boo Mansion must contain King Boo boss`);
  }
  save.campaign = 'classic';

  // 19b. Small Mario (power=0) riding Yoshi carries Yoshi into next stage on clear!
  startNewRun(0);
  game.mode = 'playing';
  game.player.power = 0;
  game.player.ridingYoshi = true;
  startLevel(1, false, 0);
  assert(game.player.ridingYoshi === true && game.player.power === 0, 'Small Mario riding Yoshi must keep Yoshi across stage clear');

  // 19c. Bullet Bill knocked out by Tail Whip, Hammer Suit, and falling Tanooki Stone Statue
  startNewRun(0);
  game.mode = 'playing';
  game.player.ridingYoshi = false;
  game.player.power = 3; // Raccoon Tail Whip
  game.player.facing = 1;
  game.player.fireCooldown = 0;
  game.bullets = [{ x: game.player.x + 14, y: game.player.y + 4, w: 14, h: 12, vx: -95, vy: 0, dead: false }];
  inputTimers.fireBuffer = 0.1;
  update(1 / 60);
  assert(game.bullets.length === 0 || game.bullets[0].dead, 'Tail Whip must knock out Bullet Bill');

  // Hammer Suit vs Bullet Bill (placed along the hammer's parabolic arc apex)
  game.player.power = 5;
  game.player.fireCooldown = 0;
  game.fireballs = [];
  const bbHam = { x: game.player.x + 52, y: game.player.y - 34, w: 14, h: 12, vx: -10, vy: 0, dead: false };
  game.bullets = [bbHam];
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 55 && !bbHam.dead; f++) update(1 / 60);
  assert(bbHam.dead, 'Hammer Suit hammer must knock out Bullet Bill');

  // Falling Tanooki Stone Statue vs Bullet Bill (mid-air drop)
  game.player.power = 7;
  keys.down = true;
  game.player.statueTimer = 3.0;
  game.player.y = 8 * TILE;
  const bbStat = { x: game.player.x, y: game.player.y + game.player.h - 2, w: 14, h: 12, vx: -40, vy: 0, dead: false };
  game.bullets = [bbStat];
  game.player.vy = 120;
  game.player.onGround = false;
  update(1 / 60);
  keys.down = false;
  assert(bbStat.dead && game.player.statueTimer > 0, 'Falling Tanooki Stone Statue must crush Bullet Bill');

  // 19d. Pokey shrinks segment-by-segment on Tail Whip, Ice Ball, and Hammer Suit
  startNewRun(0);
  game.mode = 'playing';
  game.player.ridingYoshi = false;
  game.player.facing = 1;
  const pk = { type: 'pokey', x: game.player.x + 16, y: 12 * TILE - 44, w: 14, h: 44, segments: 4, vx: 0, vy: 0, dead: false, flipped: false, active: true };
  game.enemies = [pk];
  // Tail Whip removes 1 segment
  game.player.power = 3; game.player.fireCooldown = 0;
  inputTimers.fireBuffer = 0.1;
  update(1 / 60);
  assert(!pk.dead && pk.segments === 3 && pk.h === 33, `Tail Whip must shrink Pokey to 3 segments (got segs=${pk.segments}, h=${pk.h})`);
  // Ice Ball removes 1 segment
  game.player.power = 4; game.player.fireCooldown = 0; game.fireballs = [];
  pk.x = game.player.x + 26;
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 25 && pk.segments === 3; f++) update(1 / 60);
  assert(!pk.dead && pk.segments === 2 && pk.h === 22, `Ice Ball must shrink Pokey to 2 segments (got segs=${pk.segments})`);
  // Hammer Suit removes 1 segment (placed on descending hammer arc)
  game.player.power = 5; game.player.fireCooldown = 0; game.fireballs = [];
  pk.x = game.player.x + 88;
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 65 && pk.segments === 2; f++) update(1 / 60);
  assert(!pk.dead && pk.segments === 1 && pk.h === 11, `Hammer Suit must shrink Pokey to 1 segment (got segs=${pk.segments})`);

  // 19e. Giant Koopa (10-2) preserves 2x shell (h=26) & wake-up (h=40) heights
  startNewRun(37); // 10-2
  game.mode = 'playing';
  const gk = game.enemies.find((e) => e.type === 'koopa' && e.giant);
  assert(gk && gk.h === 40, 'Giant Koopa starts at h=40');
  gk.active = true; gk.vx = 0;
  game.player.x = gk.x + 6; game.player.y = gk.y - game.player.h + 4; game.player.vy = 80;
  update(1 / 60);
  assert(gk.state === 'shell' && gk.h === 26, `Stomped Giant Koopa shell must have h=26 (got state=${gk.state}, h=${gk.h})`);
  gk.shellTimer = 6.5;
  game.player.x = gk.x + 90; // move Mario away so no collision on wake
  update(1 / 60);
  assert(gk.state === 'walk' && gk.h === 40, `Awakened Giant Koopa must restore h=40 (got state=${gk.state}, h=${gk.h})`);

  // 19f. Chargin' Chuck takes 1 HP from Fireball, 2 HP from Hammer Suit, and accelerates as HP drops
  startNewRun(39); // 10-4
  game.mode = 'playing';
  game.player.ridingYoshi = false;
  const ch = game.enemies.find((e) => e.type === 'chuck');
  assert(ch && ch.hp === 3, 'Chargin Chuck starts with 3 HP');
  ch.active = true;
  ch.x = game.player.x + 48; ch.y = game.player.y - 4;
  game.enemies = [ch];
  update(1 / 60);
  const spd3 = Math.abs(ch.vx);
  // Fireball deals 1 HP (3 -> 2)
  game.player.power = 2; game.player.facing = 1; game.player.fireCooldown = 0; game.fireballs = [];
  ch.x = game.player.x + 30; ch.y = game.player.y - 2;
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 30 && ch.hp === 3; f++) update(1 / 60);
  assert(!ch.dead && ch.hp === 2, `Fireball must deal 1 HP to Chargin Chuck (got hp=${ch.hp}, dead=${ch.dead})`);
  ch.x = game.player.x + 70;
  update(1 / 60);
  const spd2 = Math.abs(ch.vx);
  assert(spd2 > spd3, `Chargin Chuck must charge faster at 2 HP (${spd2}) than 3 HP (${spd3})`);
  // Hammer Suit deals 2 HP (2 -> 0 -> defeated)
  game.player.power = 5; game.player.facing = 1; game.player.fireCooldown = 0; game.fireballs = [];
  ch.x = game.player.x + 150; ch.y = game.player.y - 4; ch.vx = 0;
  inputTimers.fireBuffer = 0.1;
  for (let f = 0; f < 65 && !ch.dead; f++) update(1 / 60);
  assert(ch.dead, `Hammer Suit must deal 2 HP and defeat 2-HP Chargin Chuck (hp=${ch.hp})`);

  // 19g. Falling Tanooki Stone Statue crushes specialized mobs (Hammer Bro, Dry Bones, Wiggler, Red Paratroopa)
  startNewRun(0);
  game.mode = 'playing';
  game.player.ridingYoshi = false;
  game.player.power = 7;
  const mobs = [
    { type: 'hammerbro', x: game.player.x, y: 12 * TILE - 22, w: 16, h: 22, vx: 0, vy: 0, throwTimer: 2, jumpTimer: 2, minX: 0, maxX: 999, dead: false, active: true },
    { type: 'drybones', x: game.player.x, y: 12 * TILE - 20, w: 15, h: 20, vx: 0, vy: 0, state: 'walk', crumbleTimer: 0, dead: false, active: true },
    { type: 'wiggler', x: game.player.x, y: 12 * TILE - 16, w: 26, h: 16, vx: 0, vy: 0, angry: false, dead: false, active: true },
    { type: 'paratroopa', color: 'red', baseY: 12 * TILE - 20, amp: 0, phase: 0, x: game.player.x, y: 12 * TILE - 20, w: 14, h: 20, vx: 0, vy: 0, dead: false, active: true },
  ];
  keys.down = true;
  for (const m of mobs) {
    game.enemies = [m];
    game.player.statueTimer = 3.0;
    game.player.y = m.y - game.player.h + 3;
    game.player.vy = 120;
    game.player.onGround = false;
    update(1 / 60);
    assert(m.dead && game.player.statueTimer > 0, `Falling Tanooki Stone Statue must crush ${m.type}`);
  }
  keys.down = false;
}
console.log('✓ Verified v54 Doc-Alignment Fixes: 9-2 King Boo, Small+Yoshi carry, Bullet Bill counters, Pokey shrink, Giant Koopa 2x shell, Chargin Chuck HP/speed & Stone Statue crush');

// 20. v55 Underwater Swim Animation (Normal rapid-tap + Frog Suit continuous cycle + bubbles + 10-3 mid-water exit pipe)
{
  const SWIM_CYCLE = ['swim1', 'swim2', 'swim3', 'swim2'];

  // 20a. Normal Mario rapid-tapping Jump in 2-2 Coral Reef must cycle through ALL 3 swim poses (never stuck on swim2!)
  startNewRun(5); // 2-2 Underwater
  game.mode = 'playing';
  game.player.y = 6 * TILE;
  game.player.onGround = false;
  const seenNormal = new Set();
  for (let f = 0; f < 45; f++) {
    if (f % 6 === 0) inputTimers.jumpBuffer = 0.1; // rapid 10 taps/sec swimming
    update(1 / 60);
    seenNormal.add(SWIM_CYCLE[Math.floor(game.player.animTimer) % 4]);
  }
  assert(seenNormal.has('swim1') && seenNormal.has('swim2') && seenNormal.has('swim3'), `Normal rapid underwater swimming must cycle swim1/swim2/swim3 (got ${[...seenNormal].join(',')})`);

  // 20b. Frog Suit holding Jump + Right in 10-3 Shipwreck must cycle through ALL 3 swim poses & emit bubbles!
  startNewRun(38); // 10-3 Shipwreck
  game.mode = 'playing';
  game.player.power = 6;
  game.player.y = 6 * TILE;
  game.player.onGround = false;
  game.particles = [];
  keys.jump = true; keys.right = true;
  const seenFrog = new Set();
  for (let f = 0; f < 60; f++) {
    update(1 / 60);
    seenFrog.add(SWIM_CYCLE[Math.floor(game.player.animTimer) % 4]);
  }
  keys.jump = false; keys.right = false;
  assert(seenFrog.has('swim1') && seenFrog.has('swim2') && seenFrog.has('swim3'), `Frog Suit swimming while holding Jump must cycle swim1/swim2/swim3 (got ${[...seenFrog].join(',')})`);
  assert(game.particles.some((pt) => pt.bubble), 'Frog Suit underwater swimming must spawn bubble particles');

  // 20c. 10-3 Shipwreck mid-water exitGoalPipe entry works while swimming off the floor!
  const ex = game.level.exitGoalPipe;
  assert(ex, '10-3 Shipwreck must have exitGoalPipe');
  game.player.x = ex.col * TILE - game.player.w + 2;
  game.player.y = ex.topRow * TILE;
  game.player.onGround = false;
  game.player.vx = 80;
  keys.right = true;
  update(1 / 60);
  keys.right = false;
  assert(game.mode === 'pipe_anim', `10-3 mid-water exit pipe must trigger pipe_anim (got mode=${game.mode})`);
}
console.log('✓ Verified v55 Underwater Swim Animation: rapid-tap breaststroke, Frog Suit continuous swim & bubbles, and 10-3 mid-water exit pipe');

// 21. v58 Abstract Difficulty Presets (Easy / Normal / Hard / Extreme)
{
  save.campaign = 'classic';
  const mobCounts = {};
  const bossHps = {};
  const stormTimers = {};
  const startLives = {};
  for (const d of ['easy', 'normal', 'hard', 'extreme']) {
    save.difficulty = d;
    startNewRun(0); // 1-1
    assert(checkNoOverlap(game.player, activeArea()).ok, `Difficulty ${d} 1-1 spawn must not overlap solid`);
    mobCounts[d] = game.enemies.length;
    startLives[d] = game.lives;
    stormTimers[d] = game.cheepSpawnTimer;

    startNewRun(3); // 1-4 Castle Boss
    const boss = game.enemies.find((e) => e.type === 'boss');
    assert(boss, `Difficulty ${d} 1-4 must still preserve Boss`);
    bossHps[d] = boss.hp;
  }
  assert(mobCounts.easy < mobCounts.normal && mobCounts.normal < mobCounts.hard && mobCounts.hard < mobCounts.extreme,
    `Mob counts must strictly increase with difficulty (got ${JSON.stringify(mobCounts)})`);
  assert(bossHps.easy < bossHps.normal && bossHps.normal < bossHps.hard && bossHps.hard < bossHps.extreme,
    `Boss HP must strictly scale with difficulty (got ${JSON.stringify(bossHps)})`);
  assert(stormTimers.easy > stormTimers.normal && stormTimers.normal > stormTimers.hard && stormTimers.hard > stormTimers.extreme,
    `Flying hazard spawn intervals must tighten with difficulty (got ${JSON.stringify(stormTimers)})`);
  assert(startLives.easy === 5 && startLives.normal === 3 && startLives.hard === 3 && startLives.extreme === 2,
    `Starting lives must match difficulty presets (got ${JSON.stringify(startLives)})`);
  // Reset back to normal
  save.difficulty = 'normal';
}
console.log('✓ Verified v58 Difficulty Levels: Easy / Normal / Hard / Extreme mob density, flying danger intervals, boss HP & lives');

console.log(`\nALL ${APP_VERSION} MODULAR ARCHITECTURE & ENGINE TESTS PASSED!`);
