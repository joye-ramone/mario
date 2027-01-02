/**
 * UI controller: cached DOM references, diff-cached HUD, overlays, World Grid,
 * Settings modal, Install Guide (Android/iOS), Fullscreen Landscape, and PWA in-app updater.
 */
import { APP_VERSION, THEMES, DEBUG_BIOMES, WORLD_META, QUICKSAVE_KEY, DIFFICULTIES } from './config.js';
import {
  game, save, selection, defaultSave, resetSaveState, flushSave,
  createPlayer, isPermStarActive, isExtraPowerupsEnabled, desiredTrack, getDifficultyConfig, getActiveMetaList,
  getCampaignUnlocked, getCampaignStarsMap, getCampaignStarCoinsMap, getCampaignSecretExitsMap, markDirty, registerUIHooks,
} from './state.js';
import { AudioSys } from './audio.js';
import { isTouchDevice, updateTouchDeckVisibility } from './input.js';
import { buildLevel } from './levels/remix.js';
import { startNewRun, startDebugLevel, continueRun, startLevel, dropReserveItem, restorePSwitch } from './simulation.js';
import { readQuickSave, formatQuickSaveMeta, saveQuickState, loadQuickState } from './storage.js';
import {
  initWorldMap, syncWorldMapTarget, startWorldMapLoop, stopWorldMapLoop,
  isToadHouseClaimed, claimToadHouse, moveWalkerToToadHouse,
} from './worldmap.js';

const dom = {};
const hudCache = { score: -1, coins: -1, world: '', time: -1, lives: -1, power: '', reserve: '__init__', extraOn: null };
const RESERVE_ICONS = { mushroom: '🍄', flower: '🔥', leaf: '🍃', ice: '❄️', hammer_suit: '🔨', frog_suit: '🐸', tanooki_suit: '🦝' };
let actionToastTimer = null;
let deferredInstall = null;
let swReg = null;
let reloadingForUpdate = false;
let manualUpdateCheck = false;

const $ = (id) => document.getElementById(id);

export function showActionToast(msg) {
  const el = dom.actionToast;
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  if (actionToastTimer) clearTimeout(actionToastTimer);
  actionToastTimer = setTimeout(() => { el.classList.add('hidden'); }, 1750);
}

export function updateHud() {
  if (!dom.hudScore) return;
  if (game.score !== hudCache.score) {
    hudCache.score = game.score;
    dom.hudScore.textContent = String(game.score).padStart(6, '0');
  }
  if (game.coins !== hudCache.coins) {
    hudCache.coins = game.coins;
    dom.hudCoins.textContent = String(game.coins).padStart(2, '0');
  }
  const metaList = getActiveMetaList();
  const campTag = game.debugLevel ? 'DBG·' : (save.campaign === 'remix' ? 'B·' : '');
  const worldStr = campTag + (game.level ? game.level.code : metaList[selection.worldIdx].code) + (game.loopCount > 0 ? '+' : '');
  if (worldStr !== hudCache.world) {
    hudCache.world = worldStr;
    dom.hudWorld.textContent = worldStr;
  }
  const timeVal = Math.ceil(game.timeLeft);
  if (timeVal !== hudCache.time) {
    hudCache.time = timeVal;
    dom.hudTime.textContent = String(timeVal);
    dom.hudTime.style.color = (timeVal <= 100 && game.mode === 'playing') ? '#FF5252' : '';
  }
  const livesVal = Math.max(0, game.lives);
  if (livesVal !== hudCache.lives) {
    hudCache.lives = livesVal;
    dom.hudLives.textContent = `×${livesVal}`;
  }
  if (dom.hudPower && game.player) {
    const pw = game.player.power;
    const baseLabel = pw === 7 ? 'TANOOKI' : (pw === 6 ? 'FROG' : (pw === 5 ? 'HAMMER' : (pw === 4 ? 'ICE' : (pw === 3 ? 'RACCOON' : (pw === 2 ? 'FIRE' : (pw === 1 ? 'SUPER' : 'SMALL'))))));
    const powerStr = isPermStarActive()
      ? '★ STAR ∞'
      : (game.player.starTimer > 0 ? '★ STAR' : baseLabel);
    if (powerStr !== hudCache.power) {
      hudCache.power = powerStr;
      dom.hudPower.textContent = powerStr;
    }
  }
  if (dom.hudReserve && dom.hudReserveIcon) {
    const extraOn = isExtraPowerupsEnabled();
    const res = extraOn ? (game.reserveItem || '') : '';
    if (extraOn !== hudCache.extraOn || res !== hudCache.reserve) {
      hudCache.extraOn = extraOn;
      hudCache.reserve = res;
      dom.hudReserve.classList.toggle('hidden', !extraOn);
      dom.hudReserve.classList.toggle('has-item', !!res);
      dom.hudReserveIcon.textContent = res ? (RESERVE_ICONS[res] || '★') : '·';
    }
  }
}

export function hideAllOverlays() {
  stopWorldMapLoop();
  if (dom.toadHousePanel) dom.toadHousePanel.classList.add('hidden');
  if (dom.overlayTitle) dom.overlayTitle.classList.add('hidden');
  if (dom.overlayPause) dom.overlayPause.classList.add('hidden');
  if (dom.overlayResult) dom.overlayResult.classList.add('hidden');
}

export function closeSettings() {
  if (dom.modalSettings) dom.modalSettings.classList.add('hidden');
}

export function applyTheme(key) {
  const t = THEMES[key] || THEMES.midnight;
  save.theme = key in THEMES ? key : 'midnight';
  document.documentElement.style.backgroundColor = t.bg;
  document.body.style.backgroundColor = t.bg;
  document.body.style.color = t.text;
  if (dom.metaThemeColor) dom.metaThemeColor.setAttribute('content', t.bg);
  document.querySelectorAll('.modal-sheet').forEach((sheet) => {
    sheet.style.backgroundColor = t.surface;
    sheet.style.color = t.text;
  });
  renderThemeChips();
}

function renderThemeChips() {
  if (!dom.themeGrid) return;
  dom.themeGrid.innerHTML = Object.entries(THEMES).map(([k, t]) => `
    <button class="theme-chip ${save.theme === k ? 'active' : ''}" data-theme="${k}"
      style="background:${t.bg}; color:${t.text}; box-shadow:inset 0 0 0 1px rgba(148,163,214,0.28);">${t.name}</button>
  `).join('');
  dom.themeGrid.querySelectorAll('.theme-chip').forEach((b) =>
    b.addEventListener('click', () => { applyTheme(b.dataset.theme); flushSave(); })
  );
}

const isStageUnlocked = (w) => !!save.unlockAll || w.id >= 33 || w.id <= getCampaignUnlocked();

function syncCampaignButtons() {
  const isRemix = save.campaign === 'remix';
  if (dom.btnCampClassic) dom.btnCampClassic.classList.toggle('active', !isRemix);
  if (dom.btnCampRemix) dom.btnCampRemix.classList.toggle('active', isRemix);
  if (dom.btnCampReroll) {
    dom.btnCampReroll.classList.toggle('hidden', !isRemix);
    dom.btnCampReroll.textContent = `🎲 #${save.remixSeed}`;
  }
}

function selectCampaign(nextCamp) {
  save.campaign = nextCamp === 'remix' ? 'remix' : 'classic';
  const metaList = getActiveMetaList();
  const curStage = metaList[selection.worldIdx];
  if (!curStage || !isStageUnlocked(curStage)) {
    const maxId = save.unlockAll ? metaList.length : getCampaignUnlocked();
    selection.worldIdx = Math.max(0, Math.min(metaList.length - 1, maxId - 1));
  }
  flushSave();
  game.level = buildLevel(selection.worldIdx);
  game.inBonusRoom = false;
  game.camX = 0;
  markDirty();
  renderWorldGrid();
  updateHud();
}

function syncToadHouseUI() {
  const claimed = isToadHouseClaimed(selection.worldGroup);
  if (dom.btnToadHouse) {
    dom.btnToadHouse.classList.toggle('claimed', claimed);
    dom.btnToadHouse.textContent = claimed ? '🍄 Toad House ✓' : '🍄 Toad House!';
  }
}

function openToadHousePanel(worldGroup) {
  if (!dom.toadHousePanel) return;
  const claimed = isToadHouseClaimed(worldGroup);
  if (claimed) {
    showActionToast(`🍄 World ${worldGroup + 1} Toad House already claimed!`);
    dom.toadHousePanel.classList.add('hidden');
    return;
  }
  moveWalkerToToadHouse();
  if (dom.toadHouseTitle) {
    dom.toadHouseTitle.textContent = `🍄 WORLD ${worldGroup + 1} TOAD HOUSE · Pick 1 Chest!`;
  }
  dom.toadHousePanel.querySelectorAll('.toad-chest-btn').forEach((btn, idx) => {
    btn.disabled = false;
    btn.innerHTML = `🎁<small>Chest ${idx + 1}</small>`;
  });
  dom.toadHousePanel.classList.remove('hidden');
}

export function renderWorldGrid() {
  syncCampaignButtons();
  const metaList = getActiveMetaList();
  const starsMap = getCampaignStarsMap();
  const totalStars = Object.values(starsMap || {}).reduce((a, b) => a + b, 0);
  const maxStars = metaList.length * 3;
  const numWorlds = Math.ceil(metaList.length / 4);
  selection.worldGroup = Math.floor(Math.max(0, Math.min(metaList.length - 1, selection.worldIdx)) / 4);

  const campLabel = save.campaign === 'remix' ? `Remix B #${save.remixSeed}` : 'Classic NES';
  const diffCfg = getDifficultyConfig();
  const diffTag = diffCfg.id !== 'normal' ? ` · ${diffCfg.badge}` : '';
  if (dom.titleBestLine) {
    dom.titleBestLine.textContent = save.bestScore > 0
      ? `${campLabel}${diffTag} · Best ${save.bestScore.toLocaleString()} · ★ ${totalStars}/${maxStars}`
      : `${campLabel}${diffTag} · ${metaList.length} Stages (1-1 to 10-4) · World ${selection.worldGroup + 1}/${numWorlds}`;
  }
  const selStage = metaList[selection.worldIdx];
  if (dom.btnStart && selStage) {
    const tag = save.campaign === 'remix' ? 'B·' : '';
    dom.btnStart.textContent = `▶ Play ${tag}${selStage.code} · ${selStage.name}`;
  }

  if (dom.worldTabs) {
    let tabsHtml = '';
    for (let g = 0; g < numWorlds; g++) {
      const base = g * 4;
      const groupStages = metaList.slice(base, base + 4);
      const groupUnlocked = groupStages.some(isStageUnlocked);
      const groupStars = groupStages.reduce((acc, s) => acc + (starsMap[s.id] || 0), 0);
      const active = g === selection.worldGroup;
      const isBonus = g >= 8;
      const badge = !groupUnlocked ? '🔒' : (groupStars > 0 ? `★${groupStars}` : (isBonus ? 'NEW' : '·'));
      tabsHtml += `<button class="world-tab ${isBonus ? 'bonus-tab' : ''} ${active ? 'active' : ''}" data-group="${g}" role="tab" aria-selected="${active}" ${groupUnlocked ? '' : 'disabled'}><span>${isBonus ? `★${g + 1}` : `W${g + 1}`}</span><span class="wt-dot">${badge}</span></button>`;
    }
    dom.worldTabs.innerHTML = tabsHtml;
    dom.worldTabs.querySelectorAll('.world-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const g = Number(tab.dataset.group);
        const base = g * 4;
        let pick = base;
        for (let j = base; j < base + 4; j++) {
          if (metaList[j] && isStageUnlocked(metaList[j])) { pick = j; break; }
        }
        selection.worldIdx = pick;
        selection.worldGroup = g;
        if (dom.toadHousePanel) dom.toadHousePanel.classList.add('hidden');
        game.level = buildLevel(selection.worldIdx);
        game.inBonusRoom = false;
        game.camX = 0;
        markDirty();
        renderWorldGrid();
        updateHud();
      });
    });
  }

  if (dom.worldGrid) {
    const start = selection.worldGroup * 4;
    const slice = metaList.slice(start, start + 4);
    const scMap = getCampaignStarCoinsMap();
    const secMap = getCampaignSecretExitsMap();
    const popCount = (mask) => ((mask & 1) ? 1 : 0) + ((mask & 2) ? 1 : 0) + ((mask & 4) ? 1 : 0);
    dom.worldGrid.innerHTML = slice.map((w, offset) => {
      const idx = start + offset;
      const unlocked = isStageUnlocked(w);
      const st = starsMap[w.id] || 0;
      const scCount = popCount(scMap[w.id] || 0);
      const hasSec = !!secMap[w.id];
      const scBadge = unlocked && (scCount > 0 || hasSec)
        ? `<span style="font-size:8.5px; color:#FDE68A;">${scCount > 0 ? `🪙${scCount}/3` : ''}${hasSec ? ' 🔑' : ''}</span>`
        : '';
      return `
        <button class="world-btn ${idx === selection.worldIdx ? 'selected' : ''}" data-idx="${idx}" ${unlocked ? '' : 'disabled'}>
          <span class="world-num">${w.code}</span>
          <span style="font-size:10px; opacity:0.78;">${w.short}</span>
          <span class="world-stars">${unlocked ? '★'.repeat(st) + '☆'.repeat(3 - st) : '🔒'}</span>
          ${scBadge}
        </button>`;
    }).join('');
    dom.worldGrid.querySelectorAll('.world-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selection.worldIdx = Number(btn.dataset.idx);
        if (dom.toadHousePanel) dom.toadHousePanel.classList.add('hidden');
        game.level = buildLevel(selection.worldIdx);
        game.inBonusRoom = false;
        game.camX = 0;
        markDirty();
        renderWorldGrid();
        updateHud();
      });
    });
  }
  syncToadHouseUI();
  syncWorldMapTarget();
}

export function syncQuickSaveUI() {
  const snap = readQuickSave();
  const hasSave = !!snap;
  const canSaveNow = !!(game.level && game.player && (game.mode === 'playing' || game.mode === 'paused' || game.mode === 'intro'));
  const metaText = formatQuickSaveMeta(snap);

  if (dom.btnTitleLoad) {
    dom.btnTitleLoad.style.display = hasSave ? 'inline-flex' : 'none';
    if (hasSave) dom.btnTitleLoad.textContent = `📂 Load ${snap.campaign === 'remix' ? 'B·' : ''}${snap.worldCode || WORLD_META[snap.worldIdx].code}`;
  }
  if (dom.btnPauseSave) dom.btnPauseSave.disabled = !canSaveNow;
  if (dom.btnPauseLoad) dom.btnPauseLoad.disabled = !hasSave;
  if (dom.pauseSaveMeta) dom.pauseSaveMeta.textContent = metaText;

  if (dom.btnSettingsSave) dom.btnSettingsSave.disabled = !canSaveNow;
  if (dom.btnSettingsLoad) dom.btnSettingsLoad.disabled = !hasSave;
  if (dom.settingsSaveMeta) {
    dom.settingsSaveMeta.textContent = metaText;
    dom.settingsSaveMeta.style.color = hasSave ? '#69F0AE' : '#94A3B8';
  }

  if (dom.btnDeckSave) dom.btnDeckSave.disabled = !canSaveNow;
  if (dom.btnDeckLoad) dom.btnDeckLoad.disabled = !hasSave;
  if (dom.btnResLoad) {
    dom.btnResLoad.style.display = (hasSave && game.mode === 'result' && !game.lastResultWon) ? 'inline-flex' : 'none';
  }
}

export function syncContinuesUI() {
  if (!dom.togContinues) return;
  const on = save.endlessContinues !== false;
  dom.togContinues.textContent = on ? 'On (∞)' : 'Off';
  dom.togContinues.classList.toggle('on', on);
}

export function syncUnlockAllUI() {
  if (!dom.togUnlockAll) return;
  const on = !!save.unlockAll;
  dom.togUnlockAll.textContent = on ? 'On (All 40)' : 'Off';
  dom.togUnlockAll.classList.toggle('on', on);
}

export function syncExtraPowerupsUI() {
  if (!dom.togExtraPowerups) return;
  const on = isExtraPowerupsEnabled();
  dom.togExtraPowerups.textContent = on ? 'On' : 'Off (Classic)';
  dom.togExtraPowerups.classList.toggle('on', on);
}

export function syncDifficultyUI() {
  const cfg = getDifficultyConfig();
  if (dom.diffBar) {
    dom.diffBar.querySelectorAll('.diff-btn').forEach((btn) => {
      const active = btn.dataset.diff === cfg.id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
  if (dom.difficultyDesc) dom.difficultyDesc.textContent = cfg.desc;
}

export function syncDebugUI() {
  const on = game.debugLevel ? !!game.permStar : (save.debugPermStar !== false);
  if (dom.togPermStar) {
    dom.togPermStar.textContent = on ? '★ Debug Star: On' : '★ Debug Star: Off';
    dom.togPermStar.classList.toggle('on', on);
  }
  if (dom.debugBiome && save.debugBiome && DEBUG_BIOMES[save.debugBiome]) {
    dom.debugBiome.value = save.debugBiome;
  }
}

export function syncAudioUI() {
  const on = save.sfx || save.music;
  if (dom.iconSoundOn) dom.iconSoundOn.style.display = on ? 'block' : 'none';
  if (dom.iconSoundOff) dom.iconSoundOff.style.display = on ? 'none' : 'block';
  if (dom.togSfx) { dom.togSfx.textContent = save.sfx ? 'On' : 'Off'; dom.togSfx.classList.toggle('on', save.sfx); }
  if (dom.togMusic) { dom.togMusic.textContent = save.music ? 'On' : 'Off'; dom.togMusic.classList.toggle('on', save.music); }
}

export function toggleQuickMute() {
  const on = save.sfx || save.music;
  save.sfx = !on;
  save.music = !on;
  if (!save.music) AudioSys.stopMusic();
  else if (game.mode === 'playing') AudioSys.startMusic(desiredTrack());
  syncAudioUI();
  flushSave();
}

export function showTitleScreen() {
  game.mode = 'title';
  game.lastResultWon = false;
  game.debugLevel = null;
  game.permStar = false;
  AudioSys.setHurry(false);
  AudioSys.stopMusic();
  game.inBonusRoom = false;
  game.level = buildLevel(selection.worldIdx);
  game.camX = 0;
  game.player = createPlayer(40, 160, 0);
  hideAllOverlays();
  renderWorldGrid();
  if (dom.overlayTitle) dom.overlayTitle.classList.remove('hidden');
  startWorldMapLoop();
  syncQuickSaveUI();
  markDirty();
  updateHud();
}

export function setPaused(paused) {
  if (paused && game.mode === 'playing') {
    game.mode = 'paused';
    AudioSys.stopMusic();
    AudioSys.sfx.pause();
    const prefix = game.debugLevel ? 'Debug · ' : (save.campaign === 'remix' ? 'Remix B · ' : '');
    const diffCfg = getDifficultyConfig();
    const diffTag = diffCfg.id !== 'normal' ? ` · ${diffCfg.badge}` : '';
    if (dom.pauseWorldName) dom.pauseWorldName.textContent = `${prefix}World ${game.level.code} · ${game.level.name}${diffTag}`;
    if (dom.overlayPause) dom.overlayPause.classList.remove('hidden');
    syncQuickSaveUI();
    markDirty();
  } else if (!paused && game.mode === 'paused') {
    game.mode = 'playing';
    if (dom.overlayPause) dom.overlayPause.classList.add('hidden');
    AudioSys.startMusic(desiredTrack());
    syncQuickSaveUI();
    markDirty();
  }
}

export function showResultScreen(won, stars = 0) {
  const metaList = getActiveMetaList();
  const isDebug = !!game.debugLevel;
  const isFinalVictory = !!won && !isDebug && (game.worldIdx === 31 || game.worldIdx === metaList.length - 1);
  game.mode = 'result';
  game.lastResultWon = !!won;
  AudioSys.setHurry(false);
  if (!isFinalVictory) AudioSys.stopMusic();
  hideAllOverlays();
  if (dom.resScore) dom.resScore.textContent = game.score.toLocaleString();
  if (dom.resCoins) dom.resCoins.textContent = String(game.levelCoins);
  if (dom.resStars) dom.resStars.textContent = won ? ('★'.repeat(stars) + '☆'.repeat(3 - stars)) : (save.endlessContinues !== false ? '∞' : '—');
  const btnPrim = dom.btnResPrimary;
  if (won) {
    if (isDebug) {
      const dl = game.debugLevel;
      dom.resTitle.textContent = 'DEBUG STAGE CLEAR!';
      dom.resSub.textContent = `${dl.label} #${dl.seed} complete! Generate another ${dl.label} stage?`;
      btnPrim.textContent = `🎲 Next ${dl.label}`;
      btnPrim.onclick = () => startDebugLevel(dl.biomeKey, game.permStar);
    } else if (game.worldIdx === 31 && metaList.length > 32) {
      dom.resTitle.textContent = 'QUEST COMPLETE!';
      dom.resSub.textContent = `THANK YOU MARIO! Rescued the Princess across Worlds 1–8 (${save.campaign === 'remix' ? 'Remix B' : 'Classic'})! Ready for World 9 & 10 Bonus Realms?`;
      btnPrim.textContent = '★ World 9 Bonus →';
      btnPrim.onclick = () => startLevel(32, false, game.player.power);
    } else if (game.worldIdx === metaList.length - 1) {
      dom.resTitle.textContent = 'ALL 10 WORLDS COMPLETE!';
      dom.resSub.textContent = 'Conquered Star Road Summit & every Bonus Realm! Play Loop+?';
      btnPrim.textContent = 'Play Loop + →';
      btnPrim.onclick = () => { game.loopCount++; startLevel(0, false, game.player.power); };
    } else {
      const nextMeta = metaList[game.worldIdx + 1];
      const nextIsNewWorld = nextMeta && nextMeta.code.endsWith('-1');
      dom.resTitle.textContent = `WORLD ${game.level.code} CLEAR!`;
      dom.resSub.textContent = `Next up: ${nextMeta.code} · ${nextMeta.name}`;
      btnPrim.textContent = nextIsNewWorld ? `Next World (${nextMeta.code}) →` : `Next Stage (${nextMeta.code}) →`;
      btnPrim.onclick = () => startLevel(game.worldIdx + 1, false, game.player.power);
    }
  } else {
    AudioSys.sfx.gameOver();
    if (save.endlessContinues !== false) {
      dom.resTitle.textContent = 'CONTINUE?';
      const cpTag = game.checkpointReached ? ' · From Checkpoint' : '';
      const cUsed = game.continuesUsed > 0 ? ` · Continues: ${game.continuesUsed}` : '';
      dom.resSub.textContent = `World ${game.level.code} · ${game.level.name}${cpTag}${cUsed} · Endless ∞`;
      btnPrim.textContent = '▶ Continue (∞)';
      btnPrim.onclick = () => continueRun();
    } else {
      dom.resTitle.textContent = 'GAME OVER';
      dom.resSub.textContent = `World ${game.level.code} · ${game.level.name}`;
      btnPrim.textContent = '↻ Try Again';
      btnPrim.onclick = () => startNewRun(game.worldIdx);
    }
  }
  if (dom.overlayResult) dom.overlayResult.classList.remove('hidden');
  syncQuickSaveUI();
  markDirty();
}

export async function enterLandscapeFullscreen() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' }).catch(() => el.requestFullscreen());
    } else if (!document.webkitFullscreenElement && el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  } catch {}
  try {
    if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape');
  } catch {}
}

export async function toggleFullscreenLandscape() {
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch {}
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } catch {}
  } else {
    await enterLandscapeFullscreen();
  }
}

function initPwaAndInstallUI() {
  const hadSwController = ('serviceWorker' in navigator) && !!navigator.serviceWorker.controller;

  const setUpdateStatus = (msg, color = '#93C5FD') => {
    if (!dom.updateStatus) return;
    dom.updateStatus.textContent = msg;
    dom.updateStatus.style.color = color;
    dom.updateStatus.classList.toggle('hidden', !msg);
  };

  const showUpdateToast = (verLabel = '') => {
    if (!dom.updateToast) return;
    if (dom.updateToastText) dom.updateToastText.textContent = verLabel ? `Update ready (${verLabel})` : 'New version ready!';
    dom.updateToast.classList.remove('hidden');
  };

  const applyUpdateReload = () => {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    if (swReg && swReg.waiting) {
      try { swReg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch {}
    }
    setTimeout(() => { window.location.reload(); }, 120);
  };

  if (dom.btnReloadUpdate) dom.btnReloadUpdate.addEventListener('click', applyUpdateReload);

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSwController || reloadingForUpdate) return;
      if (manualUpdateCheck) applyUpdateReload();
      else showUpdateToast();
    });

    const watchReg = (reg) => {
      swReg = reg;
      if (reg.waiting && hadSwController) showUpdateToast();
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && hadSwController) {
            if (manualUpdateCheck) applyUpdateReload();
            else showUpdateToast();
          }
        });
      });
    };

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => { watchReg(reg); return reg.update(); })
        .catch(() => {});
    });
  }

  if (dom.btnCheckUpdate) {
    dom.btnCheckUpdate.addEventListener('click', async () => {
      if (location.protocol === 'file:') {
        setUpdateStatus(`Local file mode (${APP_VERSION})`, '#94A3B8');
        return;
      }
      if (!navigator.onLine) {
        setUpdateStatus('Offline — connect to internet to check', '#FDE68A');
        return;
      }
      dom.btnCheckUpdate.disabled = true;
      dom.btnCheckUpdate.textContent = 'Checking…';
      setUpdateStatus('Checking for updates…', '#93C5FD');
      try {
        let remoteVer = null;
        const res = await fetch(`./sw.js?t=${Date.now()}`, { cache: 'no-store' });
        if (res && res.ok) {
          const text = await res.text();
          const m = text.match(/CACHE_NAME\s*=\s*['"]mario-pwa-(v[0-9A-Za-z._-]+)['"]/);
          if (m) remoteVer = m[1];
        }
        if ('serviceWorker' in navigator) {
          if (!swReg) swReg = await navigator.serviceWorker.getRegistration();
          if (swReg) await swReg.update();
        }
        const hasNew = (remoteVer && remoteVer !== APP_VERSION) || (swReg && (swReg.waiting || swReg.installing));
        if (hasNew) {
          manualUpdateCheck = true;
          setUpdateStatus(`Updating to ${remoteVer || 'latest'}…`, '#69F0AE');
          showUpdateToast(remoteVer || '');
          if (swReg && swReg.installing) {
            const nw = swReg.installing;
            await new Promise((resolve) => {
              nw.addEventListener('statechange', () => {
                if (nw.state === 'installed' || nw.state === 'activated' || nw.state === 'redundant') resolve();
              });
              setTimeout(resolve, 2500);
            });
          }
          applyUpdateReload();
          return;
        }
        setUpdateStatus(`Up to date (${APP_VERSION})`, '#69F0AE');
      } catch {
        setUpdateStatus('Could not reach server — try again online', '#FDE68A');
      } finally {
        dom.btnCheckUpdate.disabled = false;
        dom.btnCheckUpdate.textContent = '↻ Check Update';
      }
    });
  }

  // Android/iOS Install Guide modal
  const isStandaloneMode = () =>
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) ||
    window.navigator.standalone === true;

  const isIOSDevice = () =>
    /iPad|iPhone|iPod/.test(navigator.userAgent || '') ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const syncInstallUI = () => {
    const standalone = isStandaloneMode();
    if (dom.titleInstallRow) dom.titleInstallRow.classList.toggle('hidden', standalone);
    if (dom.installBadgeOk) dom.installBadgeOk.classList.toggle('hidden', !standalone);
    const canPrompt = !!deferredInstall && !standalone;
    if (dom.btnInstallPwa) dom.btnInstallPwa.style.display = canPrompt ? 'inline-flex' : 'none';
    if (dom.installNativeWrap) dom.installNativeWrap.style.display = canPrompt ? 'flex' : 'none';
  };

  const selectInstallTab = (platform) => {
    const isIos = platform === 'ios';
    if (dom.tabInstallAndroid) {
      dom.tabInstallAndroid.classList.toggle('active', !isIos);
      dom.tabInstallAndroid.setAttribute('aria-selected', String(!isIos));
    }
    if (dom.tabInstallIos) {
      dom.tabInstallIos.classList.toggle('active', isIos);
      dom.tabInstallIos.setAttribute('aria-selected', String(isIos));
    }
    if (dom.panelInstallAndroid) dom.panelInstallAndroid.classList.toggle('hidden', isIos);
    if (dom.panelInstallIos) dom.panelInstallIos.classList.toggle('hidden', !isIos);
  };

  const openInstallGuide = () => {
    closeSettings();
    selectInstallTab(isIOSDevice() ? 'ios' : 'android');
    syncInstallUI();
    if (dom.modalInstall) dom.modalInstall.classList.remove('hidden');
  };

  const closeInstallGuide = () => {
    if (dom.modalInstall) dom.modalInstall.classList.add('hidden');
  };

  const triggerNativeInstall = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    syncInstallUI();
  };

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; syncInstallUI(); });
  window.addEventListener('appinstalled', () => { deferredInstall = null; syncInstallUI(); });
  if (dom.btnInstallPwa) dom.btnInstallPwa.addEventListener('click', triggerNativeInstall);
  if (dom.btnInstallNowModal) dom.btnInstallNowModal.addEventListener('click', triggerNativeInstall);
  if (dom.btnTitleInstall) dom.btnTitleInstall.addEventListener('click', openInstallGuide);
  if (dom.btnOpenInstall) dom.btnOpenInstall.addEventListener('click', openInstallGuide);
  if (dom.btnCloseInstall) dom.btnCloseInstall.addEventListener('click', closeInstallGuide);
  if (dom.modalInstall) {
    dom.modalInstall.addEventListener('click', (e) => { if (e.target === dom.modalInstall) closeInstallGuide(); });
  }
  if (dom.tabInstallAndroid) dom.tabInstallAndroid.addEventListener('click', () => selectInstallTab('android'));
  if (dom.tabInstallIos) dom.tabInstallIos.addEventListener('click', () => selectInstallTab('ios'));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dom.modalInstall && !dom.modalInstall.classList.contains('hidden')) closeInstallGuide();
  });
  syncInstallUI();
}

export function initUI() {
  // Cache all DOM handles once to avoid repeated getElementById lookups
  Object.assign(dom, {
    titleVer: $('title-version'), settingsVer: $('settings-version'),
    updateStatus: $('update-status'), updateToast: $('update-toast'), updateToastText: $('update-toast-text'),
    btnCheckUpdate: $('btn-check-update'), btnReloadUpdate: $('btn-reload-update'),
    btnInstallPwa: $('btn-install-pwa'), modalInstall: $('modal-install'),
    btnTitleInstall: $('btn-title-install'), titleInstallRow: $('title-install-row'),
    btnOpenInstall: $('btn-open-install'), btnCloseInstall: $('btn-close-install'),
    btnInstallNowModal: $('btn-install-now-modal'), installNativeWrap: $('install-native-wrap'),
    installBadgeOk: $('install-installed-badge'),
    tabInstallAndroid: $('tab-install-android'), tabInstallIos: $('tab-install-ios'),
    panelInstallAndroid: $('panel-install-android'), panelInstallIos: $('panel-install-ios'),
    actionToast: $('action-toast'), metaThemeColor: $('meta-theme-color'),
    hudScore: $('hud-score'), hudCoins: $('hud-coins'), hudWorld: $('hud-world'),
    hudTime: $('hud-time'), hudLives: $('hud-lives'), hudPower: $('hud-power'),
    hudReserve: $('hud-reserve'), hudReserveIcon: $('hud-reserve-icon'),
    overlayTitle: $('overlay-title'), overlayPause: $('overlay-pause'), overlayResult: $('overlay-result'),
    btnCampClassic: $('btn-camp-classic'), btnCampRemix: $('btn-camp-remix'), btnCampReroll: $('btn-camp-reroll'),
    titleBestLine: $('title-best-line'), worldTabs: $('world-tabs'), worldGrid: $('world-grid'),
    btnToadHouse: $('btn-toad-house'), toadHousePanel: $('toad-house-panel'),
    toadHouseTitle: $('toad-house-title'), btnCloseToadHouse: $('btn-close-toad-house'),
    btnStart: $('btn-start'), btnTitleLoad: $('btn-title-load'), btnPauseSave: $('btn-pause-save'), btnPauseLoad: $('btn-pause-load'),
    pauseSaveMeta: $('pause-save-meta'), btnSettingsSave: $('btn-settings-save'), btnSettingsLoad: $('btn-settings-load'),
    settingsSaveMeta: $('settings-save-meta'), btnDeckSave: $('btn-deck-save'), btnDeckLoad: $('btn-deck-load'),
    btnResLoad: $('btn-res-load'), togContinues: $('tog-continues'), togUnlockAll: $('tog-unlock-all'),
    togExtraPowerups: $('tog-extra-powerups'), diffBar: $('diff-bar'), difficultyDesc: $('difficulty-desc'),
    togPermStar: $('tog-perm-star'), debugBiome: $('debug-biome-select'), btnDebugPlay: $('btn-debug-play'),
    pauseWorldName: $('pause-world-name'), resScore: $('res-score'), resCoins: $('res-coins'),
    resStars: $('res-stars'), resTitle: $('res-title'), resSub: $('res-sub'), btnResPrimary: $('btn-res-primary'),
    iconSoundOn: $('icon-sound-on'), iconSoundOff: $('icon-sound-off'),
    togSfx: $('tog-sfx'), togMusic: $('tog-music'), themeGrid: $('theme-grid'),
    modalSettings: $('modal-settings'),
  });

  if (dom.titleVer) dom.titleVer.textContent = APP_VERSION;
  if (dom.settingsVer) dom.settingsVer.textContent = APP_VERSION;

  registerUIHooks({
    updateHud, showResultScreen, showActionToast, syncQuickSaveUI,
    hideAllOverlays, closeSettings, setPaused,
  });

  initPwaAndInstallUI();

  initWorldMap({
    onSelectStage: (idx) => {
      selection.worldIdx = idx;
      if (dom.toadHousePanel) dom.toadHousePanel.classList.add('hidden');
      game.level = buildLevel(selection.worldIdx);
      game.inBonusRoom = false;
      game.camX = 0;
      markDirty();
      renderWorldGrid();
      updateHud();
    },
    onLaunchStage: (idx) => {
      AudioSys.ensureCtx();
      if (isTouchDevice()) enterLandscapeFullscreen();
      startNewRun(idx);
      syncQuickSaveUI();
    },
    onOpenToadHouse: (worldGroup) => {
      AudioSys.ensureCtx();
      openToadHousePanel(worldGroup);
    },
  });

  if (dom.btnToadHouse) dom.btnToadHouse.addEventListener('click', () => {
    AudioSys.ensureCtx();
    openToadHousePanel(selection.worldGroup);
  });
  if (dom.btnCloseToadHouse) dom.btnCloseToadHouse.addEventListener('click', () => {
    if (dom.toadHousePanel) dom.toadHousePanel.classList.add('hidden');
    syncWorldMapTarget();
  });
  if (dom.toadHousePanel) {
    dom.toadHousePanel.querySelectorAll('.toad-chest-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        AudioSys.ensureCtx();
        const chestIdx = Number(btn.dataset.chest) || 0;
        const res = claimToadHouse(selection.worldGroup, chestIdx);
        if (res.alreadyClaimed) {
          showActionToast(`🍄 World ${selection.worldGroup + 1} Toad House already claimed!`);
          dom.toadHousePanel.classList.add('hidden');
          return;
        }
        const { prize } = res;
        btn.innerHTML = `${prize.icon}<small>${prize.label}</small>`;
        dom.toadHousePanel.querySelectorAll('.toad-chest-btn').forEach((b) => { b.disabled = true; });
        if (dom.toadHouseTitle) {
          dom.toadHouseTitle.textContent = `🎉 Got ${prize.icon} ${prize.label} → Reserve Box!`;
        }
        syncToadHouseUI();
        syncWorldMapTarget();
        updateHud();
        showActionToast(`🍄 Toad House! ${prize.icon} ${prize.label} added to Reserve Box!`);
        setTimeout(() => {
          if (dom.toadHousePanel) dom.toadHousePanel.classList.add('hidden');
        }, 1250);
      });
    });
  }

  if (dom.hudReserve) dom.hudReserve.addEventListener('click', () => {
    AudioSys.ensureCtx();
    if (!dropReserveItem() && isExtraPowerupsEnabled()) {
      showActionToast('Reserve Box empty — collect a spare power-up!');
    }
  });

  if (dom.btnCampClassic) dom.btnCampClassic.addEventListener('click', () => selectCampaign('classic'));
  if (dom.btnCampRemix) dom.btnCampRemix.addEventListener('click', () => selectCampaign('remix'));
  if (dom.btnCampReroll) dom.btnCampReroll.addEventListener('click', () => {
    save.remixSeed = ((save.remixSeed * 1664525 + 1013904223) >>> 0) % 9000 + 1000;
    flushSave();
    game.level = buildLevel(selection.worldIdx);
    game.inBonusRoom = false;
    game.camX = 0;
    markDirty();
    renderWorldGrid();
    updateHud();
    showActionToast(`🎲 Regenerated 40 Remix B Levels (Seed #${save.remixSeed})`);
  });

  $('btn-start').addEventListener('click', () => {
    AudioSys.ensureCtx();
    if (isTouchDevice()) enterLandscapeFullscreen();
    startNewRun(selection.worldIdx);
    syncQuickSaveUI();
  });
  if (dom.btnTitleLoad) dom.btnTitleLoad.addEventListener('click', () => {
    AudioSys.ensureCtx();
    if (isTouchDevice()) enterLandscapeFullscreen();
    loadQuickState();
  });
  $('btn-fullscreen').addEventListener('click', toggleFullscreenLandscape);
  $('btn-deck-landscape').addEventListener('click', toggleFullscreenLandscape);
  dom.btnDeckSave.addEventListener('click', () => { AudioSys.ensureCtx(); saveQuickState(); });
  dom.btnDeckLoad.addEventListener('click', () => { AudioSys.ensureCtx(); loadQuickState(); });
  $('btn-deck-restart').addEventListener('click', () => {
    if (game.mode === 'playing' || game.mode === 'paused') startLevel(game.worldIdx, false);
  });
  $('btn-pause').addEventListener('click', () => {
    if (game.mode === 'playing') setPaused(true); else if (game.mode === 'paused') setPaused(false);
  });
  $('btn-resume').addEventListener('click', () => setPaused(false));
  $('btn-restart-level').addEventListener('click', () => startLevel(game.worldIdx, false));
  $('btn-quit-title').addEventListener('click', showTitleScreen);
  dom.btnPauseSave.addEventListener('click', () => { AudioSys.ensureCtx(); saveQuickState(); });
  dom.btnPauseLoad.addEventListener('click', () => { AudioSys.ensureCtx(); loadQuickState(); });
  dom.btnResLoad.addEventListener('click', () => { AudioSys.ensureCtx(); loadQuickState(); });
  $('btn-res-secondary').addEventListener('click', showTitleScreen);
  $('btn-audio').addEventListener('click', toggleQuickMute);

  const selectSettingsTab = (tabKey) => {
    if (!dom.modalSettings) return;
    dom.modalSettings.querySelectorAll('.settings-tab').forEach((btn) => {
      const active = btn.dataset.setTab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    ['play', 'app', 'debug'].forEach((k) => {
      const panel = $(`panel-set-${k}`);
      if (panel) panel.classList.toggle('hidden', k !== tabKey);
    });
  };
  if (dom.modalSettings) {
    dom.modalSettings.querySelectorAll('.settings-tab').forEach((btn) => {
      btn.addEventListener('click', () => selectSettingsTab(btn.dataset.setTab || 'play'));
    });
  }

  const openSettings = () => {
    if (game.mode === 'playing') setPaused(true);
    syncQuickSaveUI();
    syncContinuesUI();
    syncUnlockAllUI();
    syncExtraPowerupsUI();
    syncDifficultyUI();
    syncDebugUI();
    dom.modalSettings.classList.remove('hidden');
  };
  $('btn-settings').addEventListener('click', openSettings);
  const btnTitleSettings = $('btn-title-settings');
  if (btnTitleSettings) btnTitleSettings.addEventListener('click', openSettings);
  const btnPauseSettings = $('btn-pause-settings');
  if (btnPauseSettings) btnPauseSettings.addEventListener('click', openSettings);
  $('btn-close-settings').addEventListener('click', closeSettings);
  dom.modalSettings.addEventListener('click', (e) => { if (e.target === dom.modalSettings) closeSettings(); });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dom.modalSettings && !dom.modalSettings.classList.contains('hidden')) closeSettings();
  });

  if (dom.diffBar) {
    dom.diffBar.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextDiff = btn.dataset.diff;
        if (!nextDiff || !(nextDiff in DIFFICULTIES)) return;
        save.difficulty = nextDiff;
        syncDifficultyUI();
        flushSave();
        renderWorldGrid();
        const cfg = getDifficultyConfig();
        showActionToast(`Difficulty: ${cfg.badge} (applies to next stage/run)`);
      });
    });
  }

  dom.btnSettingsSave.addEventListener('click', () => { AudioSys.ensureCtx(); saveQuickState(); });
  dom.btnSettingsLoad.addEventListener('click', () => { AudioSys.ensureCtx(); loadQuickState(); });
  dom.togContinues.addEventListener('click', () => {
    save.endlessContinues = !(save.endlessContinues !== false);
    syncContinuesUI();
    flushSave();
  });
  dom.togUnlockAll.addEventListener('click', () => {
    save.unlockAll = !save.unlockAll;
    syncUnlockAllUI();
    flushSave();
    renderWorldGrid();
  });
  if (dom.togExtraPowerups) dom.togExtraPowerups.addEventListener('click', () => {
    const next = !isExtraPowerupsEnabled();
    save.extraPowerups = next;
    if (!next) {
      game.reserveItem = null;
      restorePSwitch();
    }
    syncExtraPowerupsUI();
    flushSave();
    updateHud();
    markDirty();
    showActionToast(next ? '🍃 Extra Power-Ups ON (Leaf · Ice · P-Switch · Box)' : '🍄 Classic 1985 Power-Ups Only');
  });

  if (dom.debugBiome) dom.debugBiome.addEventListener('change', () => {
    save.debugBiome = dom.debugBiome.value;
    flushSave();
  });
  if (dom.togPermStar) dom.togPermStar.addEventListener('click', () => {
    const next = !(game.debugLevel ? !!game.permStar : (save.debugPermStar !== false));
    save.debugPermStar = next;
    if (game.debugLevel) {
      game.permStar = next;
      if (game.player) game.player.starTimer = next ? 99 : 0;
    } else {
      game.permStar = false;
    }
    syncDebugUI();
    flushSave();
    updateHud();
    markDirty();
    showActionToast(next ? '★ Debug Star: ON (Debug only)' : '★ Debug Star: OFF');
  });
  if (dom.btnDebugPlay) dom.btnDebugPlay.addEventListener('click', () => {
    AudioSys.ensureCtx();
    const biomeKey = (dom.debugBiome && dom.debugBiome.value) || save.debugBiome || 'overworld';
    closeSettings();
    hideAllOverlays();
    if (isTouchDevice()) enterLandscapeFullscreen();
    startDebugLevel(biomeKey, save.debugPermStar !== false);
    syncDebugUI();
    syncQuickSaveUI();
  });

  dom.togSfx.addEventListener('click', () => { save.sfx = !save.sfx; syncAudioUI(); flushSave(); });
  dom.togMusic.addEventListener('click', () => {
    save.music = !save.music;
    if (!save.music) AudioSys.stopMusic();
    else if (game.mode === 'playing') AudioSys.startMusic(desiredTrack());
    syncAudioUI();
    flushSave();
  });
  $('tog-touch').addEventListener('click', () => {
    save.touchMode = { auto: 'on', on: 'off', off: 'auto' }[save.touchMode] || 'auto';
    updateTouchDeckVisibility();
    flushSave();
  });
  $('btn-toggle-pad').addEventListener('click', () => {
    const showing = !$('touch-deck').classList.contains('hidden-pad');
    save.touchMode = showing ? 'off' : 'on';
    updateTouchDeckVisibility();
    flushSave();
  });
  $('btn-reset-save').addEventListener('click', () => {
    if (!confirm('Reset all Super Mario scores, stars, quick saves, and unlocked worlds?')) return;
    try { localStorage.removeItem(QUICKSAVE_KEY); } catch {}
    resetSaveState();
    applyTheme(save.theme);
    syncAudioUI();
    syncContinuesUI();
    syncUnlockAllUI();
    syncExtraPowerupsUI();
    syncDifficultyUI();
    syncDebugUI();
    updateTouchDeckVisibility();
    closeSettings();
    showTitleScreen();
  });

  window.addEventListener('pagehide', flushSave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushSave();
      if (game.mode === 'playing') setPaused(true);
      else AudioSys.stopMusic();
    } else if (game.mode === 'pipe_anim' && save.music) {
      AudioSys.startMusic(desiredTrack());
    }
  });

  applyTheme(save.theme);
  syncAudioUI();
  syncContinuesUI();
  syncUnlockAllUI();
  syncExtraPowerupsUI();
  syncDifficultyUI();
  syncDebugUI();
  updateTouchDeckVisibility();
  showTitleScreen();
}
