/**
 * SMB3 / SMW Interactive Pixel World Map & Toad House Bonus Chests.
 * Renders a themed miniature overworld map per World (1–10) with animated walking Mario,
 * dotted paths, Secret Exit trails, Boss Castle markers, and clickable Toad House stops.
 */
import {
  game, save, selection, flushSave, getActiveMetaList,
  getCampaignUnlocked, getCampaignStarsMap, getCampaignSecretExitsMap,
} from './state.js';
import { AudioSys } from './audio.js';

export const TOAD_HOUSE_POOL = [
  { id: 'tanooki_suit', icon: '🦝', label: 'Tanooki Suit' },
  { id: 'leaf', icon: '🍃', label: 'Super Leaf' },
  { id: 'ice', icon: '❄️', label: 'Ice Flower' },
  { id: 'hammer_suit', icon: '🔨', label: 'Hammer Suit' },
  { id: 'frog_suit', icon: '🐸', label: 'Frog Suit' },
  { id: 'flower', icon: '🔥', label: 'Fire Flower' },
];

export const MAP_W = 340;
export const MAP_H = 74;

// 5 winding path nodes per World: [X-1, X-2, Toad House, X-3, X-4 Boss]
export const MAP_NODES = [
  { kind: 'stage', offset: 0, x: 34,  y: 44 },
  { kind: 'stage', offset: 1, x: 102, y: 28 },
  { kind: 'toad',  offset: -1, x: 170, y: 46 },
  { kind: 'stage', offset: 2, x: 238, y: 28 },
  { kind: 'stage', offset: 3, x: 304, y: 42 },
];

const WORLD_MAP_THEMES = [
  { name: 'Grass Land',     bg: '#166534', hill: '#22C55E', hi: '#4ADE80', water: '#2563EB', road: '#FDE68A', accent: '#EF4444' }, // W1
  { name: 'Underground',    bg: '#1E293B', hill: '#334155', hi: '#64748B', water: '#0284C7', road: '#FDBA74', accent: '#38BDF8' }, // W2
  { name: 'Ice Land',       bg: '#1E3A8A', hill: '#60A5FA', hi: '#E0F2FE', water: '#1D4ED8', road: '#FFFFFF', accent: '#93C5FD' }, // W3
  { name: 'Mushroom Isle',  bg: '#14532D', hill: '#DC2626', hi: '#FCA5A5', water: '#0284C7', road: '#FEF08A', accent: '#FACC15' }, // W4
  { name: 'Sky Land',       bg: '#1D4ED8', hill: '#93C5FD', hi: '#FFFFFF', water: '#2563EB', road: '#FEF9C3', accent: '#FDE047' }, // W5
  { name: 'Twilight Vale',  bg: '#0F172A', hill: '#1E293B', hi: '#475569', water: '#1E3A8A', road: '#FDE047', accent: '#C084FC' }, // W6
  { name: 'Pipe Maze',      bg: '#064E3B', hill: '#059669', hi: '#34D399', water: '#0369A1', road: '#FDE68A', accent: '#10B981' }, // W7
  { name: 'Dark Land',      bg: '#2A0808', hill: '#5C1818', hi: '#EA580C', water: '#DC2626', road: '#FDBA74', accent: '#F97316' }, // W8
  { name: 'Bonus Realms',   bg: '#451A03', hill: '#B45309', hi: '#F59E0B', water: '#4C1D95', road: '#FEF08A', accent: '#FACC15' }, // ★9
  { name: 'Star Road',      bg: '#1E1B4B', hill: '#4C1D95', hi: '#A855F7', water: '#0E7490', road: '#67E8F9', accent: '#F472B6' }, // ★10
];

export function getToadHouseKey(worldGroup) {
  const prefix = save.campaign === 'remix' ? `r${save.remixSeed}` : 'c';
  return `${prefix}_w${worldGroup + 1}`;
}

export function isToadHouseClaimed(worldGroup) {
  const key = getToadHouseKey(worldGroup);
  return !!(save.toadHousesClaimed && save.toadHousesClaimed[key]);
}

export function claimToadHouse(worldGroup, chestIdx = 0) {
  const key = getToadHouseKey(worldGroup);
  if (!save.toadHousesClaimed || typeof save.toadHousesClaimed !== 'object') {
    save.toadHousesClaimed = {};
  }
  if (save.toadHousesClaimed[key]) {
    return { alreadyClaimed: true, prizeId: save.toadHousesClaimed[key] };
  }
  const seed = (worldGroup * 3 + Math.max(0, chestIdx | 0) + (save.campaign === 'remix' ? (save.remixSeed || 0) : 0)) % TOAD_HOUSE_POOL.length;
  const prize = TOAD_HOUSE_POOL[seed];
  save.toadHousesClaimed[key] = prize.id;
  game.toadHouseGift = prize.id;
  game.reserveItem = prize.id;
  flushSave();
  try { AudioSys.sfx.powerup(); } catch {}
  return { alreadyClaimed: false, prize };
}

let mapCanvas = null;
let mapCtx = null;
let mapRaf = null;
let mapHooks = null;
let mapTick = 0;

// Smoothly walking Mario marker on the World Map
const walker = { x: MAP_NODES[0].x, y: MAP_NODES[0].y, targetX: MAP_NODES[0].x, targetY: MAP_NODES[0].y, facing: 1, lastGroup: -1 };

function stageOffsetToNode(offset) {
  return MAP_NODES.find((n) => n.kind === 'stage' && n.offset === offset) || MAP_NODES[0];
}

export function syncWorldMapTarget(instant = false) {
  const group = selection.worldGroup || 0;
  const offset = Math.max(0, Math.min(3, (selection.worldIdx || 0) - group * 4));
  const node = stageOffsetToNode(offset);
  walker.targetX = node.x;
  walker.targetY = node.y;
  if (instant || walker.lastGroup !== group) {
    walker.x = node.x;
    walker.y = node.y;
    walker.lastGroup = group;
  } else if (Math.abs(walker.targetX - walker.x) > 1) {
    walker.facing = walker.targetX >= walker.x ? 1 : -1;
  }
  drawWorldMap();
}

export function moveWalkerToToadHouse() {
  const tn = MAP_NODES[2];
  walker.facing = tn.x >= walker.x ? 1 : -1;
  walker.targetX = tn.x;
  walker.targetY = tn.y;
  drawWorldMap();
}

function isStageUnlockedLocal(w) {
  return !!save.unlockAll || w.id >= 33 || w.id <= getCampaignUnlocked();
}

function drawWorldMap() {
  if (!mapCanvas || !mapCtx) return;
  const ctx = mapCtx;
  const g = Math.max(0, Math.min(WORLD_MAP_THEMES.length - 1, selection.worldGroup || 0));
  const th = WORLD_MAP_THEMES[g];
  const metaList = getActiveMetaList();
  const starsMap = getCampaignStarsMap();
  const secMap = getCampaignSecretExitsMap();
  const baseIdx = g * 4;

  // 1. Background terrain & decorative miniature pixel landscape
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  // Subtle top horizon & bottom water/lava border strip
  ctx.fillStyle = th.water;
  ctx.fillRect(0, MAP_H - 9, MAP_W, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  const waveShift = Math.floor(mapTick * 12) % 16;
  for (let wx = -16; wx < MAP_W + 16; wx += 16) {
    ctx.fillRect(wx + waveShift, MAP_H - 7, 7, 1);
  }

  // Miniature hills / stars / volcanoes across backdrop
  if (g === 9) {
    // Star Road twinkling cosmos
    const cols = ['#FFFFFF', '#FDE047', '#67E8F9', '#F472B6'];
    for (let s = 0; s < 26; s++) {
      const sx = (s * 37 + 11) % (MAP_W - 8);
      const sy = 6 + ((s * 23) % 52);
      ctx.fillStyle = cols[s % cols.length];
      const sz = ((Math.floor(mapTick * 3 + s) % 3) === 0) ? 2 : 1;
      ctx.fillRect(sx, sy, sz, sz);
    }
  } else {
    for (let hx = 8; hx < MAP_W; hx += 48) {
      const hh = (hx % 96 === 8) ? 20 : 14;
      ctx.fillStyle = th.hill;
      ctx.fillRect(hx, MAP_H - 9 - hh, 30, hh);
      ctx.fillRect(hx + 5, MAP_H - 13 - hh, 20, 4);
      ctx.fillStyle = th.hi;
      ctx.fillRect(hx + 5, MAP_H - 13 - hh, 10, 2);
      ctx.fillRect(hx + 2, MAP_H - 9 - hh, 6, 2);
    }
  }

  // World Banner top-left
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(5, 4, 118, 13);
  ctx.fillStyle = '#FDE68A';
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`W${g + 1} · ${th.name.toUpperCase()}`, 9, 13);

  // Hint top-right
  const claimed = isToadHouseClaimed(g);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(MAP_W - 114, 4, 109, 13);
  ctx.fillStyle = claimed ? '#94A3B8' : '#69F0AE';
  ctx.textAlign = 'right';
  ctx.fillText(claimed ? '🍄 TOAD HOUSE ✓' : '🍄 TAP TOAD HOUSE!', MAP_W - 9, 13);

  // 2. Winding dotted road connecting all 5 nodes
  for (let i = 0; i < MAP_NODES.length - 1; i++) {
    const a = MAP_NODES[i], b = MAP_NODES[i + 1];
    const steps = 10;
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const px = Math.round(a.x + (b.x - a.x) * t);
      const py = Math.round(a.y + (b.y - a.y) * t);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(px - 2, py - 1, 4, 3);
      ctx.fillStyle = th.road;
      ctx.fillRect(px - 1, py, 2, 1);
    }
  }

  // Secret Exit rainbow shortcut arc if X-1 or 9-2 secret exit was discovered!
  const firstStage = metaList[baseIdx];
  const secondStage = metaList[baseIdx + 1];
  const drawRainbowArc = (a, b) => {
    for (let s = 1; s < 14; s++) {
      const t = s / 14;
      const px = Math.round(a.x + (b.x - a.x) * t);
      const py = Math.round(a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 16);
      ctx.fillStyle = (Math.floor(mapTick * 8 + s) % 2 === 0) ? '#FDE047' : '#F472B6';
      ctx.fillRect(px, py, 2, 2);
    }
  };
  if (firstStage && secMap[firstStage.id]) drawRainbowArc(MAP_NODES[0], MAP_NODES[3]);
  if (secondStage && secMap[secondStage.id]) drawRainbowArc(MAP_NODES[1], MAP_NODES[4]);

  // 3. Draw 5 Interactive Nodes
  for (const node of MAP_NODES) {
    if (node.kind === 'toad') {
      // Classic SMB3 Red-Spotted Mushroom Toad House icon!
      const bob = (!claimed && Math.floor(mapTick * 4) % 2 === 0) ? -1 : 0;
      const nx = node.x, ny = node.y + bob;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(nx - 10, ny - 10, 20, 18);
      // Red mushroom cap roof
      ctx.fillStyle = claimed ? '#64748B' : '#EF4444';
      ctx.fillRect(nx - 9, ny - 9, 18, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(nx - 7, ny - 8, 4, 4);
      ctx.fillRect(nx + 3, ny - 8, 4, 4);
      ctx.fillRect(nx - 2, ny - 5, 4, 3);
      // Cream house wall + door
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(nx - 7, ny - 1, 14, 8);
      ctx.fillStyle = '#78350F';
      ctx.fillRect(nx - 2, ny + 1, 4, 6);
      // Pulsing golden '!' badge if unclaimed
      if (!claimed) {
        const pulse = Math.floor(mapTick * 5) % 2 === 0;
        ctx.fillStyle = pulse ? '#FDE047' : '#69F0AE';
        ctx.fillRect(nx - 1, ny - 16, 2, 4);
        ctx.fillRect(nx - 1, ny - 11, 2, 1);
      } else {
        ctx.fillStyle = '#4ADE80';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('✓', nx, ny - 11);
      }
      continue;
    }

    const idx = baseIdx + node.offset;
    const w = metaList[idx];
    if (!w) continue;
    const unlocked = isStageUnlockedLocal(w);
    const cleared = (starsMap[w.id] || 0) > 0;
    const selected = idx === selection.worldIdx;
    const nx = node.x, ny = node.y;

    // Selection halo ring
    if (selected) {
      ctx.fillStyle = (Math.floor(mapTick * 6) % 2 === 0) ? '#FDE047' : '#FFFFFF';
      ctx.fillRect(nx - 11, ny - 7, 22, 14);
    }

    if (node.offset === 3) {
      // Boss Castle / Summit Fort turret icon!
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(nx - 9, ny - 11, 18, 17);
      ctx.fillStyle = unlocked ? (cleared ? '#F59E0B' : '#94A3B8') : '#334155';
      ctx.fillRect(nx - 8, ny - 8, 16, 13);
      ctx.fillRect(nx - 8, ny - 11, 4, 4);
      ctx.fillRect(nx - 2, ny - 11, 4, 4);
      ctx.fillRect(nx + 4, ny - 11, 4, 4);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(nx - 3, ny - 1, 6, 6);
    } else {
      // Standard circular/square SMB3 map stage pad
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(nx - 9, ny - 5, 18, 10);
      ctx.fillStyle = !unlocked ? '#334155' : (cleared ? '#FACC15' : '#38BDF8');
      ctx.fillRect(nx - 8, ny - 4, 16, 8);
      ctx.fillStyle = !unlocked ? '#64748B' : '#FFFFFF';
      ctx.fillRect(nx - 6, ny - 2, 12, 4);
    }

    // Stage number label below node
    ctx.fillStyle = selected ? '#FDE047' : (unlocked ? '#F8FAFC' : '#64748B');
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(w.code, nx, ny + 15);
  }

  // 4. Animated Walking Pixel Mario Marker!
  const mx = Math.round(walker.x);
  const my = Math.round(walker.y) - 10;
  const moving = Math.hypot(walker.targetX - walker.x, walker.targetY - walker.y) > 1.2;
  const step = moving ? (Math.floor(mapTick * 14) % 2) : (Math.floor(mapTick * 3) % 2);
  const bobY = moving ? (step ? -2 : 0) : (step ? -1 : 0);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(mx - 4, my + 8, 8, 2);
  // Crisp 8x10 miniature pixel Mario (Red Cap, Peach Face, Blue Overalls, Brown Boots)
  ctx.fillStyle = '#000000'; ctx.fillRect(mx - 4, my - 3 + bobY, 8, 11);
  ctx.fillStyle = '#E52521'; ctx.fillRect(mx - 3, my - 2 + bobY, 6, 3); // Red cap
  ctx.fillStyle = '#FCB870'; ctx.fillRect(mx - 3, my + 1 + bobY, 6, 3); // Face
  ctx.fillStyle = '#000000'; ctx.fillRect(walker.facing > 0 ? mx + 1 : mx - 2, my + 1 + bobY, 1, 2); // Eye
  ctx.fillStyle = '#1E52DC'; ctx.fillRect(mx - 3, my + 4 + bobY, 6, 3); // Overalls
  ctx.fillStyle = '#FFD038'; ctx.fillRect(mx - 1, my + 5 + bobY, 2, 1); // Button
  ctx.fillStyle = '#7C380C';
  ctx.fillRect(mx - 3 + (step ? 1 : 0), my + 7 + bobY, 2, 2);
  ctx.fillRect(mx + 1 - (step ? 1 : 0), my + 7 + bobY, 2, 2);
}

function stepMapAnim() {
  mapRaf = null;
  if (!mapCanvas || game.mode !== 'title') return;
  mapTick += 0.016;
  const dx = walker.targetX - walker.x;
  const dy = walker.targetY - walker.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.8) {
    const step = Math.min(dist, 3.6);
    walker.x += (dx / dist) * step;
    walker.y += (dy / dist) * step;
  } else {
    walker.x = walker.targetX;
    walker.y = walker.targetY;
  }
  drawWorldMap();
  mapRaf = requestAnimationFrame(stepMapAnim);
}

export function startWorldMapLoop() {
  if (typeof requestAnimationFrame === 'undefined' || !mapCanvas) return;
  syncWorldMapTarget();
  if (!mapRaf) mapRaf = requestAnimationFrame(stepMapAnim);
}

export function stopWorldMapLoop() {
  if (mapRaf && typeof cancelAnimationFrame !== 'undefined') {
    cancelAnimationFrame(mapRaf);
    mapRaf = null;
  }
}

export function initWorldMap(callbacks) {
  mapHooks = callbacks;
  mapCanvas = document.getElementById('world-map-canvas');
  if (!mapCanvas) return;
  mapCanvas.width = MAP_W;
  mapCanvas.height = MAP_H;
  mapCtx = mapCanvas.getContext('2d');
  mapCtx.imageSmoothingEnabled = false;

  mapCanvas.addEventListener('click', (ev) => {
    const rect = mapCanvas.getBoundingClientRect();
    const cx = ((ev.clientX - rect.left) / rect.width) * MAP_W;
    const cy = ((ev.clientY - rect.top) / rect.height) * MAP_H;
    let best = null;
    let bestDist = 28;
    for (const node of MAP_NODES) {
      const d = Math.hypot(cx - node.x, cy - node.y);
      if (d < bestDist) { bestDist = d; best = node; }
    }
    if (!best) return;
    if (best.kind === 'toad') {
      moveWalkerToToadHouse();
      if (mapHooks && mapHooks.onOpenToadHouse) mapHooks.onOpenToadHouse(selection.worldGroup);
      return;
    }
    const metaList = getActiveMetaList();
    const idx = selection.worldGroup * 4 + best.offset;
    const w = metaList[idx];
    if (!w || !isStageUnlockedLocal(w)) return;
    if (idx === selection.worldIdx) {
      if (mapHooks && mapHooks.onLaunchStage) mapHooks.onLaunchStage(idx);
    } else {
      if (mapHooks && mapHooks.onSelectStage) mapHooks.onSelectStage(idx);
    }
  });

  syncWorldMapTarget(true);
  startWorldMapLoop();
}
