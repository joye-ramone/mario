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
  SPR_ANGRY_SUN, SPR_POKEY_HEAD, SPR_POKEY_BODY, SPR_BOO_CHASE, SPR_BOO_SHY,
  SPR_BOBOMB_1, SPR_BOBOMB_2, SPR_THWOMP_IDLE, SPR_THWOMP_MAD,
  SPR_DRYBONES_1, SPR_DRYBONES_2, SPR_DRYBONES_PILE,
} from '../src/sprites.js';
import '../src/renderer.js';
import '../src/ui.js';

function assert(cond, msg) {
  if (!cond) throw new Error('ASSERTION FAILED: ' + msg);
}

// 0. Validate all Mario sprite poses (strictly 16px wide, valid tokens, required animation frames) + 12 new biome enemy sprites
for (const pose of ['idle', 'run1', 'run2', 'run3', 'run4', 'jump', 'skid', 'climb', 'die', 'swim1', 'swim2', 'swim3']) {
  assert(Array.isArray(MARIO_SMALL[pose]) && MARIO_SMALL[pose].length >= 13, `MARIO_SMALL.${pose} missing/short`);
  for (const r of MARIO_SMALL[pose]) assert(r.length === 16 && /^[.RBDSHYWK]+$/.test(r), `MARIO_SMALL.${pose} bad row: ${r}`);
}
for (const pose of ['idle', 'run1', 'run2', 'run3', 'run4', 'jump', 'skid', 'duck', 'climb', 'fire', 'swim1', 'swim2', 'swim3']) {
  assert(Array.isArray(MARIO_BIG[pose]) && MARIO_BIG[pose].length >= 18, `MARIO_BIG.${pose} missing/short`);
  for (const r of MARIO_BIG[pose]) assert(r.length === 16 && /^[.RBDSHYWK]+$/.test(r), `MARIO_BIG.${pose} bad row: ${r}`);
}
for (const [name, spr] of Object.entries({
  SPR_ANGRY_SUN, SPR_POKEY_HEAD, SPR_POKEY_BODY, SPR_BOO_CHASE, SPR_BOO_SHY,
  SPR_BOBOMB_1, SPR_BOBOMB_2, SPR_THWOMP_IDLE, SPR_THWOMP_MAD,
  SPR_DRYBONES_1, SPR_DRYBONES_2, SPR_DRYBONES_PILE,
})) {
  assert(Array.isArray(spr) && spr.length >= 8, `${name} missing/short`);
  const w0 = spr[0].length;
  for (const row of spr) assert(row.length === w0, `${name} inconsistent row width`);
}
console.log('✓ Validated all 25 Mario sprite poses + 12 new biome enemy sprites');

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

// 3. Build all 72 stages (36 Classic + 36 Remix B) & verify shared entity schemas
let remixBlasters = 0;
for (let i = 0; i < 36; i++) {
  const c = buildClassicLevel(i);
  const r = buildRemixLevel(i, 1985);
  assert(c && c.grid && c.grid.length === 14, `Classic stage ${i} invalid`);
  assert(r && r.grid && r.grid.length === 14, `Remix stage ${i} invalid`);
  for (const bl of r.blasters) {
    assert(typeof bl.c === 'number' && typeof bl.r === 'number', `Remix ${r.code} blaster missing {c,r}`);
    remixBlasters++;
  }
}
console.log(`✓ Built all 72 stages (36 Classic + 36 Remix B; ${remixBlasters} Remix Bill Blasters verified)`);

// 4. Verify all 144 checkpoint restores (Classic + Remix B × Small & Super)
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
  for (let w = 0; w < 36; w++) {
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

  // 13e. All 4 new Debug biomes build & start cleanly
  for (const bk of ['desert', 'ghost', 'airship', 'volcano']) {
    startDebugLevel(bk, true);
    assert(game.level.theme === bk && checkNoOverlap(game.player, activeArea()).ok, `Debug biome ${bk} spawn failed`);
  }
  game.debugLevel = null; game.permStar = false;
}
console.log('✓ Verified World 9 biomes (Desert, Ghost, Airship, Volcano), 6 new enemies & Debug biomes');

console.log(`\nALL ${APP_VERSION} MODULAR ARCHITECTURE & ENGINE TESTS PASSED!`);
