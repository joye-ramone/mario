/**
 * Centralized mutable game/save state, pure geometry helpers, and decoupled UI hooks.
 * Keeps simulation & storage 100% acyclic and runnable headlessly in Node.js tests.
 */
import { STORAGE_KEY, TILE, VIEW_H, WORLD_META, REMIX_META, DIFFICULTIES } from './config.js';

export const viewport = {
  w: 384,
  h: VIEW_H,
};

let _needsRender = true;
export const markDirty = () => { _needsRender = true; };
export const consumeDirty = () => { const v = _needsRender; _needsRender = false; return v; };
export const isDirty = () => _needsRender;

export const defaultSave = () => ({
  bestScore: 0, totalCoins: 0, highestUnlocked: 1,
  starsByLevel: {}, bestByLevel: {}, starCoinsByLevel: {}, secretExitsByLevel: {}, worldsCleared: 0,
  campaign: 'classic', remixSeed: 1985,
  highestUnlockedRemix: 1, starsByLevelRemix: {}, bestByLevelRemix: {}, starCoinsByLevelRemix: {}, secretExitsByLevelRemix: {},
  toadHousesClaimed: {},
  debugPermStar: true, debugBiome: 'overworld',
  theme: 'midnight', sfx: true, music: true, touchMode: 'auto', endlessContinues: true, unlockAll: false,
  extraPowerups: true, difficulty: 'normal',
});

export const save = defaultSave();

export function loadSaveFromStorage() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) Object.assign(save, defaultSave(), JSON.parse(raw));
    }
  } catch {}
  if (!save.starsByLevelRemix || typeof save.starsByLevelRemix !== 'object') save.starsByLevelRemix = {};
  if (!save.bestByLevelRemix || typeof save.bestByLevelRemix !== 'object') save.bestByLevelRemix = {};
  if (!save.starCoinsByLevel || typeof save.starCoinsByLevel !== 'object') save.starCoinsByLevel = {};
  if (!save.starCoinsByLevelRemix || typeof save.starCoinsByLevelRemix !== 'object') save.starCoinsByLevelRemix = {};
  if (!save.secretExitsByLevel || typeof save.secretExitsByLevel !== 'object') save.secretExitsByLevel = {};
  if (!save.secretExitsByLevelRemix || typeof save.secretExitsByLevelRemix !== 'object') save.secretExitsByLevelRemix = {};
  if (!save.toadHousesClaimed || typeof save.toadHousesClaimed !== 'object') save.toadHousesClaimed = {};
  if (!save.remixSeed || !Number.isFinite(save.remixSeed)) save.remixSeed = 1985;
  if (save.campaign !== 'classic' && save.campaign !== 'remix') save.campaign = 'classic';
  if (!save.difficulty || !(save.difficulty in DIFFICULTIES)) save.difficulty = 'normal';
}

export function resetSaveState() {
  Object.assign(save, defaultSave());
  flushSave();
}

export function flushSave() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    }
  } catch {}
}

loadSaveFromStorage();

export const getDifficultyConfig = () => DIFFICULTIES[save.difficulty] || DIFFICULTIES.normal;
export const getActiveMetaList = () => (save.campaign === 'remix' ? REMIX_META : WORLD_META);
export const getCampaignUnlocked = () => (save.campaign === 'remix' ? Math.max(1, save.highestUnlockedRemix || 1) : Math.max(1, save.highestUnlocked || 1));
export const setCampaignUnlocked = (id) => {
  if (save.campaign === 'remix') {
    if (id > (save.highestUnlockedRemix || 1)) save.highestUnlockedRemix = id;
  } else {
    if (id > (save.highestUnlocked || 1)) save.highestUnlocked = id;
  }
};
export const getCampaignStarsMap = () => (save.campaign === 'remix' ? save.starsByLevelRemix : save.starsByLevel);
export const getCampaignBestMap = () => (save.campaign === 'remix' ? save.bestByLevelRemix : save.bestByLevel);
export const getCampaignStarCoinsMap = () => (save.campaign === 'remix' ? save.starCoinsByLevelRemix : save.starCoinsByLevel);
export const getCampaignSecretExitsMap = () => (save.campaign === 'remix' ? save.secretExitsByLevelRemix : save.secretExitsByLevel);
export const isExtraPowerupsEnabled = () => save.extraPowerups !== false;

export const selection = {
  worldIdx: 0,
  worldGroup: 0,
};

export const game = {
  mode: 'title', // 'title' | 'intro' | 'playing' | 'paused' | 'pipe_anim' | 'flag_anim' | 'axe_anim' | 'dying' | 'result'
  worldIdx: 0, loopCount: 0, continuesUsed: 0,
  level: null, mainLevel: null, inBonusRoom: false, bonusRoom: null,
  score: 0, levelStartScore: 0, coins: 0, levelCoins: 0, lives: 3, timeLeft: 400,
  camX: 0, tick: 0, shakeTimer: 0, introTimer: 0, hurryTriggered: false, cheepSpawnTimer: 1.5,
  bulletStormTimer: 2.2, bowserApproachTimer: 4.2, timeTallyTimer: 0, timeTallyTotal: 0,
  lakituRespawnTimer: 0,
  checkpointReached: false, lostLifeInLevel: false, topFlagHit: false, rescueShown: false, lastResultWon: false,
  player: null, enemies: [], items: [], fireballs: [], bossFlames: [], bullets: [], hammers: [],
  vines: [], particles: [], popups: [], bumps: [], coinBlocks: new Map(),
  iceBlocks: [], yoshis: [], starCoins: [], secretKey: null, secretGoal: null, reserveItem: null, toadHouseGift: null, pSwitchTimer: 0, pSwitchTickAccum: 0, pSwitchSwapped: [],
  flagY: 0, flagAnimPhase: 0, flagTimer: 0, fireworksLeft: 0,
  axeTimer: 0, bridgeCollapseCol: 0, bridgeStartCol: 132, dyingTimer: 0,
  permStar: false, debugLevel: null,
  pipeAnim: null,
};

export const createPlayer = (x, y, power = 0) => ({
  x, y, vx: 0, vy: 0, w: 12, h: power > 0 ? 24 : 14, facing: 1, power,
  onGround: false, coyoteTimer: 0, invulnTimer: 0, growTimer: 0, starTimer: 0, ducking: false,
  climbingVine: null, animTimer: 0, swimAnimTimer: 0, bubbleTimer: 0.9, skidding: false, stompCombo: 0, fireCooldown: 0,
  tailTimer: 0, tailCooldown: 0, pMeter: 0, flyTimer: 0, flutterTimer: 0,
  ridingYoshi: false, yoshiTongueTimer: 0, yoshiTongueCooldown: 0, yoshiMouthFire: false, yoshiMountGrace: 0, yoshiFlutter: 0,
  spinning: false, wallSlideDir: 0, groundPound: false, gpHang: 0,
  statueTimer: 0, statueCooldown: 0, hasSecretKey: false,
});

export const activeArea = () => (game.inBonusRoom ? game.bonusRoom : game.level);
export const activeTheme = () => (game.inBonusRoom ? game.bonusRoom.theme : (game.level ? game.level.theme : 'overworld'));
export const isPermStarActive = () => !!(game.debugLevel && game.permStar);
export const desiredTrack = (fallbackTheme) => {
  const th = fallbackTheme || activeTheme();
  return (game.player && game.player.starTimer > 0 && !isPermStarActive()) ? 'star' : th;
};

export function getTile(c, r) {
  const area = activeArea();
  if (!area || r < 0 || r >= area.height || c < 0 || c >= area.width) return '.';
  return area.grid[r][c];
}

export function setTile(c, r, ch) {
  const area = activeArea();
  if (area && r >= 0 && r < area.height && c >= 0 && c < area.width) area.grid[r][c] = ch;
}

export const aabb = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export const aabbRect = (a, bx, by, bw, bh) => a.x < bx + bw && a.x + a.w > bx && a.y < by + bh && a.y + a.h > by;

// Decoupled UI callbacks registered by src/ui.js (safe no-ops during headless Node tests)
export const uiHooks = {
  updateHud() {},
  showResultScreen() {},
  showActionToast() {},
  syncQuickSaveUI() {},
  hideAllOverlays() {},
  closeSettings() {},
  setPaused() {},
};

export function registerUIHooks(hooks) {
  Object.assign(uiHooks, hooks);
}
