/**
 * Quick Save / Quick Load state snapshots with universal anti-stuck rescue,
 * spawn immortality, and accurate vine-climbing state restoration.
 */
import { QUICKSAVE_KEY, TILE, SPAWN_IMMORTAL_SEC, WORLD_META } from './config.js';
import {
  game, save, viewport, selection, uiHooks,
  createPlayer, activeArea, isPermStarActive, desiredTrack,
  flushSave, markDirty,
} from './state.js';
import { AudioSys } from './audio.js';
import { clearAllInputs } from './input.js';
import { buildOutdoorFlagYard } from './levels/builder.js';
import { buildLevel, buildActiveLevelForStart } from './levels/remix.js';
import { ensurePlayerNotStuck } from './simulation.js';

export function readQuickSave() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(QUICKSAVE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap.worldIdx !== 'number' || !WORLD_META[snap.worldIdx] || !snap.player) return null;
    return snap;
  } catch {
    return null;
  }
}

export function formatQuickSaveMeta(snap) {
  if (!snap) return 'No saved state yet';
  const pw = snap.player ? snap.player.power : 0;
  const pwr = pw === 4 ? 'ICE' : (pw === 3 ? 'RACCOON' : (pw === 2 ? 'FIRE' : (pw === 1 ? 'SUPER' : 'SMALL')));
  const loopTag = snap.loopCount > 0 ? '+' : '';
  const campTag = snap.campaign === 'remix' ? 'B·' : '';
  const areaTag = snap.inBonusRoom ? ' · Bonus' : (snap.inExitYard ? ' · Exit' : '');
  return `Saved: World ${campTag}${snap.worldCode || WORLD_META[snap.worldIdx].code}${loopTag}${areaTag} · ${Math.ceil(snap.timeLeft || 0)}s · ${pwr}`;
}

export function saveQuickState() {
  if (!game.level || !game.player || (game.mode !== 'playing' && game.mode !== 'paused' && game.mode !== 'intro')) {
    uiHooks.showActionToast('Start a level first to save');
    return false;
  }
  const p = game.player;
  // Bug Fix #1: store vine column & bonus-room flag cleanly (main-world vines use {col, baseY, topY}, not .x!)
  const climbRef = p.climbingVine
    ? {
        col: p.climbingVine.col,
        baseY: p.climbingVine.baseY,
        isEntry: !!game.inBonusRoom,
      }
    : null;

  const snap = {
    v: 3,
    savedAt: Date.now(),
    campaign: save.campaign || 'classic',
    remixSeed: save.remixSeed || 1985,
    debugLevel: game.debugLevel ? { ...game.debugLevel } : null,
    permStar: !!game.permStar,
    reserveItem: game.reserveItem || null,
    pSwitchTimer: game.pSwitchTimer || 0,
    pSwitchSwapped: Array.isArray(game.pSwitchSwapped) ? game.pSwitchSwapped : [],
    inExitYard: !!(game.level && game.level.isExitYard),
    exitYardTheme: (game.level && game.level.isExitYard) ? game.level.theme : null,
    worldIdx: game.worldIdx,
    worldCode: game.level.code,
    worldName: game.level.name,
    loopCount: game.loopCount,
    continuesUsed: game.continuesUsed || 0,
    score: game.score,
    levelStartScore: game.levelStartScore,
    coins: game.coins,
    levelCoins: game.levelCoins,
    lives: game.lives,
    timeLeft: game.timeLeft,
    camX: game.camX,
    tick: game.tick,
    hurryTriggered: game.hurryTriggered,
    cheepSpawnTimer: game.cheepSpawnTimer,
    bulletStormTimer: game.bulletStormTimer,
    bowserApproachTimer: game.bowserApproachTimer,
    checkpointReached: game.checkpointReached,
    lostLifeInLevel: game.lostLifeInLevel,
    topFlagHit: game.topFlagHit,
    inBonusRoom: game.inBonusRoom,
    levelGrid: game.level.grid.map((row) => row.join('')),
    levelRuntime: {
      platforms: game.level.platforms,
      pulleys: game.level.pulleys,
      fireBars: game.level.fireBars,
      podoboos: game.level.podoboos,
      blasters: game.level.blasters,
      springs: game.level.springs,
      mazeSections: game.level.mazeSections,
    },
    bonusRoom: game.bonusRoom
      ? { ...game.bonusRoom, grid: game.bonusRoom.grid.map((row) => row.join('')) }
      : null,
    player: { ...p, climbingVine: climbRef },
    enemies: game.enemies,
    items: game.items,
    iceBlocks: game.iceBlocks || [],
    yoshis: game.yoshis || [],
    starCoins: game.starCoins || [],
    secretKey: game.secretKey || null,
    secretGoal: game.secretGoal || null,
    fireballs: game.fireballs,
    bossFlames: game.bossFlames,
    bullets: game.bullets,
    hammers: game.hammers,
    vines: game.vines,
    coinBlocks: Array.from(game.coinBlocks.entries()),
  };
  try {
    localStorage.setItem(QUICKSAVE_KEY, JSON.stringify(snap));
    flushSave();
    AudioSys.sfx.coin();
    uiHooks.syncQuickSaveUI();
    const tag = game.debugLevel ? 'DBG·' : (save.campaign === 'remix' ? 'B·' : '');
    uiHooks.showActionToast(`💾 Saved World ${tag}${game.level.code} (${Math.ceil(game.timeLeft)}s)`);
    return true;
  } catch {
    uiHooks.showActionToast('Could not save (storage full)');
    return false;
  }
}

export function loadQuickState() {
  const snap = readQuickSave();
  if (!snap) {
    uiHooks.showActionToast('No saved game yet');
    return false;
  }
  if (snap.campaign === 'remix' || snap.campaign === 'classic') save.campaign = snap.campaign;
  if (snap.remixSeed && Number.isFinite(snap.remixSeed)) save.remixSeed = snap.remixSeed;
  game.debugLevel = snap.debugLevel ? { ...snap.debugLevel } : null;
  game.permStar = !!(game.debugLevel && snap.permStar);

  const baseLvl = game.debugLevel
    ? buildActiveLevelForStart(snap.worldIdx)
    : buildLevel(snap.worldIdx, save.campaign, save.remixSeed);
  const lvl = snap.inExitYard
    ? buildOutdoorFlagYard(snap.exitYardTheme || baseLvl.exitYardTheme || 'overworld', baseLvl)
    : baseLvl;
  if (Array.isArray(snap.levelGrid) && snap.levelGrid.length === lvl.height) {
    lvl.grid = snap.levelGrid.map((row) => row.split(''));
  }
  const origPlatforms = lvl.platforms.map((pl) => ({ ...pl }));
  if (snap.levelRuntime) {
    if (Array.isArray(snap.levelRuntime.platforms)) lvl.platforms = snap.levelRuntime.platforms;
    if (Array.isArray(snap.levelRuntime.pulleys)) lvl.pulleys = snap.levelRuntime.pulleys;
    if (Array.isArray(snap.levelRuntime.fireBars)) lvl.fireBars = snap.levelRuntime.fireBars;
    if (Array.isArray(snap.levelRuntime.podoboos)) lvl.podoboos = snap.levelRuntime.podoboos;
    if (Array.isArray(snap.levelRuntime.blasters)) lvl.blasters = snap.levelRuntime.blasters;
    if (Array.isArray(snap.levelRuntime.springs)) lvl.springs = snap.levelRuntime.springs;
    if (Array.isArray(snap.levelRuntime.mazeSections)) lvl.mazeSections = snap.levelRuntime.mazeSections;
  }
  lvl.platforms.forEach((pl, idx) => {
    if (pl.prevX === undefined) pl.prevX = pl.x;
    if (pl.prevY === undefined) pl.prevY = pl.y;
    if (pl.startY === undefined) pl.startY = origPlatforms[idx] ? origPlatforms[idx].y : pl.y;
  });
  if (lvl.pulleys) {
    lvl.pulleys.forEach((pu) => {
      if (pu.prevYA === undefined) pu.prevYA = pu.yA;
      if (pu.prevYB === undefined) pu.prevYB = pu.yB;
    });
  }

  game.worldIdx = snap.worldIdx;
  selection.worldIdx = snap.worldIdx;
  game.loopCount = snap.loopCount || 0;
  game.continuesUsed = snap.continuesUsed || 0;
  game.level = lvl;
  game.mainLevel = lvl;
  game.inBonusRoom = !!snap.inBonusRoom;
  game.bonusRoom = (snap.bonusRoom && Array.isArray(snap.bonusRoom.grid))
    ? { ...snap.bonusRoom, grid: snap.bonusRoom.grid.map((row) => row.split('')) }
    : null;
  if (game.inBonusRoom && !game.bonusRoom) game.inBonusRoom = false;

  game.score = snap.score || 0;
  game.levelStartScore = snap.levelStartScore || 0;
  game.coins = snap.coins || 0;
  game.levelCoins = snap.levelCoins || 0;
  game.lives = Math.max(1, snap.lives || 3);
  game.timeLeft = Math.max(1, snap.timeLeft || lvl.timeLimit);
  game.camX = snap.camX || 0;
  game.tick = snap.tick || 0;
  game.shakeTimer = 0;
  game.introTimer = 0;
  game.hurryTriggered = !!snap.hurryTriggered;
  game.cheepSpawnTimer = snap.cheepSpawnTimer ?? 1.5;
  game.bulletStormTimer = snap.bulletStormTimer ?? 2.2;
  game.bowserApproachTimer = snap.bowserApproachTimer ?? 4.2;
  game.timeTallyTimer = 0;
  game.timeTallyTotal = 0;
  game.lakituRespawnTimer = 0;
  game.checkpointReached = !!snap.checkpointReached;
  game.lostLifeInLevel = !!snap.lostLifeInLevel;
  game.topFlagHit = !!snap.topFlagHit;
  game.rescueShown = false;

  game.enemies = Array.isArray(snap.enemies) ? snap.enemies : [];
  game.items = Array.isArray(snap.items) ? snap.items : [];
  game.iceBlocks = Array.isArray(snap.iceBlocks) ? snap.iceBlocks : [];
  game.yoshis = Array.isArray(snap.yoshis) ? snap.yoshis : [];
  game.starCoins = Array.isArray(snap.starCoins) ? snap.starCoins : [];
  game.secretKey = snap.secretKey || null;
  game.secretGoal = snap.secretGoal || null;
  game.reserveItem = snap.reserveItem || null;
  game.pSwitchTimer = Number.isFinite(snap.pSwitchTimer) ? snap.pSwitchTimer : 0;
  game.pSwitchTickAccum = 0;
  game.pSwitchSwapped = Array.isArray(snap.pSwitchSwapped) ? snap.pSwitchSwapped : [];
  game.fireballs = Array.isArray(snap.fireballs) ? snap.fireballs : [];
  game.bossFlames = Array.isArray(snap.bossFlames) ? snap.bossFlames : [];
  game.bullets = Array.isArray(snap.bullets) ? snap.bullets : [];
  game.hammers = Array.isArray(snap.hammers) ? snap.hammers : [];
  game.vines = Array.isArray(snap.vines) ? snap.vines : [];
  game.particles = [];
  game.popups = [];
  game.bumps = [];
  game.coinBlocks = new Map(Array.isArray(snap.coinBlocks) ? snap.coinBlocks : []);
  game.flagY = 3 * TILE + 6;
  game.flagAnimPhase = 0;
  game.flagTimer = 0;
  game.fireworksLeft = 0;
  game.axeTimer = 0;
  game.dyingTimer = 0;
  game.pipeAnim = null;

  const baseP = createPlayer(lvl.spawn.x, lvl.spawn.y, snap.player.power || 0);
  game.player = Object.assign(baseP, snap.player, { climbingVine: null });
  game.player.h = (game.player.power > 0 && !game.player.ducking) ? 24 : 14;
  if (snap.player.climbingVine) {
    const ref = snap.player.climbingVine;
    if (ref.isEntry && game.bonusRoom && game.bonusRoom.entryVine) {
      const ev = game.bonusRoom.entryVine;
      game.player.climbingVine = { col: ev.col, topY: ev.topRow * TILE, baseY: ev.bottomRow * TILE };
    } else if (ref.col !== undefined) {
      const found = game.vines.find((v) => v.col === ref.col && Math.abs(v.baseY - ref.baseY) < 4);
      if (found) game.player.climbingVine = found;
    }
  }

  // Universal anti-stuck guard: snap cleanly onto platforms & rescue Mario out of any solid tile, pipe, pit, or lava
  const restoreArea = activeArea();
  const wasRescued = ensurePlayerNotStuck(game.player, restoreArea);
  const maxCam = Math.max(0, restoreArea.width * TILE - viewport.w);
  if (wasRescued) {
    game.camX = Math.max(0, Math.min(maxCam, game.player.x - viewport.w * 0.36));
  } else {
    game.camX = Math.max(0, Math.min(maxCam, Number.isFinite(game.camX) ? game.camX : 0));
  }

  clearAllInputs();

  // Short spawn immortality on Quick Load so Mario never dies instantly on restore!
  game.player.invulnTimer = Math.max(game.player.invulnTimer || 0, SPAWN_IMMORTAL_SEC);
  if (isPermStarActive()) game.player.starTimer = 99;
  else if (!game.debugLevel && game.player.starTimer > 12) game.player.starTimer = 0;
  game.popups.push({ x: game.player.x + 8, y: game.player.y - 10, text: '🛡 SAFE LOAD', timer: 1.4, vy: -14, color: '#69F0AE' });

  uiHooks.closeSettings();
  uiHooks.hideAllOverlays();
  game.mode = 'playing';
  AudioSys.ensureCtx();
  AudioSys.setHurry(game.hurryTriggered);
  AudioSys.startMusic(desiredTrack());
  AudioSys.sfx.checkpoint();
  uiHooks.updateHud();
  uiHooks.syncQuickSaveUI();
  markDirty();
  uiHooks.showActionToast(`📂 Loaded World ${lvl.code} (🛡 Safe ${SPAWN_IMMORTAL_SEC.toFixed(1)}s)`);
  return true;
}
