/**
 * Layered NES + 16-bit-infused Canvas renderer.
 * Uses pre-baked SPRITE_CACHE, GRADIENT_CACHE, and GLOW_CACHE canvases for zero per-frame allocations.
 */
import { TILE, VIEW_H, PALETTES, isSolidTile } from './config.js';
import { game, viewport, selection, activeArea, activeTheme, markDirty } from './state.js';
import { getCheckpointSurfaceY } from './levels/builder.js';
import { buildLevel } from './levels/remix.js';
import * as Spr from './sprites.js';

const {
  SPRITE_CACHE, drawMatrix, getCachedTile, getCachedGlow, getCachedVGradient,
  PAL_TREE_CANOPY, PAL_SNOW_CANOPY, COIN_SEQ, COIN_PALS,
  MARIO_SMALL, MARIO_BIG,
  SPR_MUSHROOM, SPR_FLOWER, SPR_STAR, SPR_LEAF, SPR_PSWITCH, SPR_PSWITCH_FLAT, SPR_COIN,
  SPR_STAR_COIN_1, SPR_STAR_COIN_2, SPR_SECRET_KEY, SPR_HAMMER_SUIT, SPR_FROG_SUIT, SPR_TANOOKI_SUIT,
  SPR_YOSHI_EGG, SPR_YOSHI_1, SPR_YOSHI_2, SPR_YOSHI_MOUTH,
  SPR_ANGRY_SUN, SPR_POKEY_HEAD, SPR_POKEY_BODY, SPR_BOO_CHASE, SPR_BOO_SHY,
  SPR_BOBOMB_1, SPR_BOBOMB_2, SPR_THWOMP_IDLE, SPR_THWOMP_MAD,
  SPR_DRYBONES_1, SPR_DRYBONES_2, SPR_DRYBONES_PILE,
  SPR_WIGGLER_HEAD, SPR_WIGGLER_BODY, SPR_TORPEDO, SPR_CHUCK_1, SPR_CHUCK_2,
  SPR_BOOMBOOM_1, SPR_BOOMBOOM_2, SPR_KOOPALING, SPR_KING_BOO,
  SPR_GOOMBA_1, SPR_GOOMBA_2, SPR_GOOMBA_FLAT,
  SPR_KOOPA_1, SPR_KOOPA_2, SPR_SHELL, SPR_SHELL_PEEK, SPR_WING_UP, SPR_WING_DN,
  SPR_BUZZY_1, SPR_BUZZY_2, SPR_BUZZY_SHELL,
  SPR_SPINY_1, SPR_SPINY_2, SPR_SPINY_EGG, SPR_LAKITU,
  SPR_PIRANHA_1, SPR_PIRANHA_2, SPR_BULLET,
  SPR_HAMMER_BRO_1, SPR_HAMMER_BRO_2, SPR_HAMMER,
  SPR_CHEEP_1, SPR_CHEEP_2, SPR_BLOOPER_1, SPR_BLOOPER_2,
  SPR_BOSS_1, SPR_BOSS_2, SPR_FIREBALL_1, SPR_FIREBALL_2,
  SPR_BOSS_FLAME_1, SPR_BOSS_FLAME_2, SPR_AXE, SPR_TOAD, SPR_PRINCESS,
  SPR_CLOUD_L, SPR_CLOUD_M, SPR_CLOUD_R, SPR_BUSH_L, SPR_BUSH_M, SPR_BUSH_R,
  PAL_CLOUD_DAY, PAL_CLOUD_NIGHT, PAL_BUSH_DAY, PAL_BUSH_NIGHT, PAL_BUSH_SNOW,
} = Spr;

let canvas = null;
let canvasFrame = null;
let ctx = null;

const dm = (key, rows, palette, x, y, flipX = false, flipY = false) =>
  drawMatrix(ctx, key, rows, palette, x, y, flipX, flipY);

export function syncViewportAspect() {
  if (!canvas || typeof window === 'undefined') return;
  const portraitMobile = window.innerHeight > window.innerWidth && window.innerWidth <= 640;
  const nextW = portraitMobile ? 272 : 384;
  if (viewport.w !== nextW || canvas.width !== nextW) {
    viewport.w = nextW;
    canvas.width = viewport.w;
    canvas.height = VIEW_H;
    ctx.imageSmoothingEnabled = false;
    markDirty();
  }
  if (canvasFrame) canvasFrame.style.aspectRatio = `${viewport.w} / ${VIEW_H}`;
}

export function initRenderer() {
  canvas = document.getElementById('game-canvas');
  canvasFrame = document.querySelector('.canvas-frame');
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  window.addEventListener('resize', syncViewportAspect);
  window.addEventListener('orientationchange', () => setTimeout(syncViewportAspect, 120));
  syncViewportAspect();
}

function getSkyGradient(theme, isWC, pal) {
  const key = 'sky_' + (isWC ? 'water_castle' : theme);
  const stopsMap = {
    overworld:    [[0, '#4680F2'], [0.62, '#6BA8FF'], [1, '#B4DCFF']],
    sky:          [[0, '#3874EC'], [0.58, '#6EAFFF'], [1, '#CEE9FF']],
    mushroom:     [[0, '#3874EC'], [0.58, '#6EAFFF'], [1, '#CEE9FF']],
    cloud:        [[0, '#306CE8'], [0.55, '#68B2FF'], [0.88, '#D8F0FF'], [1, '#FFF7D8']],
    snow:         [[0, '#3660A8'], [0.54, '#76ACE0'], [1, '#D8EEFF']],
    night:        [[0, '#040716'], [0.58, '#0C193E'], [1, '#1A3468']],
    water_castle: [[0, '#0B1E4E'], [0.55, '#071538'], [1, '#040B22']],
    underwater:   [[0, '#1E64EE'], [0.52, '#1238B4'], [1, '#071A64']],
    underground:  [[0, '#040A12'], [0.55, '#081826'], [1, '#040C14']],
    desert:       [[0, '#EA580C'], [0.42, '#F59E0B'], [0.78, '#FCD34D'], [1, '#FEF3C7']],
    ghost:        [[0, '#0D061A'], [0.55, '#1D1135'], [1, '#2D1B4E']],
    airship:      [[0, '#1E1B3A'], [0.45, '#5B2A52'], [0.78, '#C2593F'], [1, '#F59E0B']],
    volcano:      [[0, '#0B0408'], [0.52, '#2B0A10'], [0.82, '#6E1414'], [1, '#B91C1C']],
    jungle:       [[0, '#062018'], [0.48, '#0E3B2C'], [0.82, '#1A5E42'], [1, '#2E7D54']],
    giant:        [[0, '#2B72E8'], [0.55, '#5FA8FF'], [0.88, '#A9D6FF'], [1, '#DDF2FF']],
    shipwreck:    [[0, '#081C2E'], [0.48, '#0D334C'], [0.82, '#134A66'], [1, '#072233']],
    star_road:    [[0, '#060318'], [0.42, '#160B3B'], [0.75, '#2E1065'], [1, '#4C1D95']],
  };
  const stops = stopsMap[isWC ? 'water_castle' : theme] || [[0, pal.sky], [1, pal.sky]];
  return getCachedVGradient(ctx, key, 0, VIEW_H, stops);
}

function getCachedBeam(key, topW, h, slantX, stops) {
  let c = SPRITE_CACHE.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = topW + slantX + 16;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, slantX, h);
  for (const [off, col] of stops) grad.addColorStop(off, col);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(topW, 0);
  g.lineTo(topW + slantX, h);
  g.lineTo(Math.max(0, slantX - 14), h);
  g.closePath();
  g.fill();
  SPRITE_CACHE.set(key, c);
  return c;
}

/** Shared brick-wall helper for both standard and tall end-of-stage NES castles. */
function drawCastleBrickWall(g, bx, by, bw, bh) {
  g.fillStyle = '#000000';
  g.fillRect(bx, by, bw, bh);
  const rows = Math.ceil(bh / 8);
  for (let rr = 0; rr < rows; rr++) {
    const ry = by + rr * 8;
    const rh = Math.min(7, by + bh - ry - 1);
    if (rh <= 0) continue;
    const stagger = (rr % 2) * 4;
    for (let rx = bx - stagger; rx < bx + bw; rx += 8) {
      const x0 = Math.max(bx + 1, rx + 1);
      const x1 = Math.min(bx + bw - 1, rx + 8);
      const cw = x1 - x0;
      if (cw <= 0) continue;
      g.fillStyle = '#C84C0C';
      g.fillRect(x0, ry + 1, cw, rh);
      g.fillStyle = '#FCBCB0';
      g.fillRect(x0, ry + 1, cw, 1);
      g.fillRect(x0, ry + 1, 1, Math.max(1, rh - 1));
    }
  }
}

function drawNesCloud(x, y, middles, night = false) {
  const bx = Math.floor(x), by = Math.floor(y);
  const pal = night ? PAL_CLOUD_NIGHT : PAL_CLOUD_DAY;
  const pfx = night ? 'clN' : 'cl';
  dm(pfx + 'L', SPR_CLOUD_L, pal, bx, by);
  for (let i = 0; i < middles; i++) {
    dm(pfx + 'M', SPR_CLOUD_M, pal, bx + 16 + i * 16, by);
  }
  dm(pfx + 'R', SPR_CLOUD_R, pal, bx + 16 + middles * 16, by);
}

function drawNesBush(x, groundY, middles, mode = 'day') {
  const bx = Math.floor(x), by = Math.floor(groundY - 16);
  const pal = mode === 'night' ? PAL_BUSH_NIGHT : (mode === 'snow' ? PAL_BUSH_SNOW : PAL_BUSH_DAY);
  const pfx = mode === 'night' ? 'buN' : (mode === 'snow' ? 'buS' : 'bu');
  dm(pfx + 'L', SPR_BUSH_L, pal, bx, by);
  for (let i = 0; i < middles; i++) {
    dm(pfx + 'M', SPR_BUSH_M, pal, bx + 16 + i * 16, by);
  }
  dm(pfx + 'R', SPR_BUSH_R, pal, bx + 16 + middles * 16, by);
}

// Classic 1985 NES World 1-3 Leafy Treetop Canopy Platform Tiles (16x16 flush with trunk below!)
const SPR_TREE_L = [
  '....KKKKKKKKKKKK',
  '..KKLLLLLLLLLLLL',
  '.KLLLLLLLLLLLLLL',
  '.KLLGLLLLLLGLLLL',
  'KLLGGLLLLGGLLLLL',
  'KLLGGGGGGGGGGGGG',
  'KGGGGLLGGGGGGLLG',
  'KGGGGGGLGGGGGGGL',
  'KGGGGGGGGGGGGGGG',
  'KGGDGGGGGGDGGGGG',
  'KGGDDGGGGDDGGGGG',
  '.KDDDDGGDDDDGGDD',
  '.KDDDDDDDDDDDDDD',
  '..KDDDDDDDDDDDDD',
  '...KKDDDDDDDDDDD',
  '.....KKKKKKKKKKK',
];
const SPR_TREE_M = [
  'KKKKKKKKKKKKKKKK',
  'LLLLLLLLLLLLLLLL',
  'LLLLLLLLLLLLLLLL',
  'LLGLLLLLLGLLLLLG',
  'LGGLLLLGGGLLLLGG',
  'GGGGGGGGGGGGGGGG',
  'GGGLLGGGGGGLLGGG',
  'GGGGGLGGGGGGGLGG',
  'GGGGGGGGGGGGGGGG',
  'GGDGGGGGGDGGGGGD',
  'GDDGGGGGGDDGGGDD',
  'DDDDGGDDDDGGDDDD',
  'DDDDDDDDDDDDDDDD',
  'DDDDDDDDDDDDDDDD',
  'DDDDDDDDDDDDDDDD',
  'KKKKKKKKKKKKKKKK',
];
const SPR_TREE_R = [
  'KKKKKKKKKKKK....',
  'LLLLLLLLLLLLKK..',
  'LLLLLLLLLLLLLLK.',
  'LLLLGLLLLLLGLLK.',
  'LLLLLGGLLLLGGLLK',
  'GGGGGGGGGGGGGLLK',
  'GLLGGGGGGLLGGGGK',
  'LGGGGGGGLGGGGGGK',
  'GGGGGGGGGGGGGGGK',
  'GGGGGDGGGGGGDGGK',
  'GGGGGDDGGGGDDGGK',
  'DDGGDDDDGGDDDDK.',
  'DDDDDDDDDDDDDDK.',
  'DDDDDDDDDDDDDK..',
  'DDDDDDDDDDDKK...',
  'KKKKKKKKKKK.....',
];

// Classic 1985 NES World 4-3 Giant Spotted Mushroom Island Canopy Tiles (16x16 flush with stalk!)
const SPR_MUSH_L = [
  '.....KKKKKKKKKKK',
  '...KKOOOOOOOOOOO',
  '..KOOORRRRRROOOO',
  '.KOOORRRRRWWWRRO',
  '.KOORRRRRWWWWWRR',
  'KOORRRRRRWWWWWRR',
  'KORRRWWWRRWWWRRR',
  'KRRRWWWWWRRRRRRR',
  'KRRRWWWWWRRRRRRR',
  'KRRRRWWWRRRRRRRR',
  'KRRRRRRRRRRRRRRR',
  '.KRRRRRRRRRRWWRR',
  '.KSSSSSSSSSSWWSS',
  '..KSSSSSSSSSSSSS',
  '...KKSSSSSSSSSSS',
  '.....KKKKKKKKKKK',
];
const SPR_MUSH_M = [
  'KKKKKKKKKKKKKKKK',
  'OOOOOOOOOOOOOOOO',
  'RRRRROOOOOORRRRR',
  'RRRRRRRWWWRRRRRR',
  'RRRRRRWWWWWRRRRR',
  'RRRRRRWWWWWRRRRR',
  'RRWWRRRWWWRRRRRR',
  'RWWWWWRRRRRRWWWR',
  'RWWWWWRRRRRWWWWR',
  'RRWWRRRRRRRWWWWR',
  'RRRRRRRRRRRRWWWR',
  'RRRRRRRRRRRRRRRR',
  'SSSSSSSSSSSSSSSS',
  'SSSSSSSSSSSSSSSS',
  'SSSSSSSSSSSSSSSS',
  'KKKKKKKKKKKKKKKK',
];
const SPR_MUSH_R = [
  'KKKKKKKKKKK.....',
  'OOOOOOOOOOOKK...',
  'OOOORRRRRROOOK..',
  'ORRWWWRRRRROOOK.',
  'RRWWWWWRRRRROOK.',
  'RRWWWWWRRRRRROOK',
  'RRRWWWRRWWWRRROK',
  'RRRRRRRWWWWWRRRK',
  'RRRRRRRWWWWWRRRK',
  'RRRRRRRRWWWRRRRK',
  'RRRRRRRRRRRRRRRK',
  'RRWWRRRRRRRRRRK.',
  'SSWWSSSSSSSSSSK.',
  'SSSSSSSSSSSSSK..',
  'SSSSSSSSSSSKK...',
  'KKKKKKKKKKK.....',
];
const PAL_MUSH_CANOPY = { K: '#000000', R: '#D82800', O: '#FC7400', W: '#FFF4C4', S: '#901800' };

// Classic 1985 NES Climbable Beanstalk Vine Segment (16x16) & Cloud Heaven Solid Cloud Tile (16x16)
const SPR_VINE_SEG = [
  '......KGGK......',
  '....KKGLLGK.....',
  '..KKLLGLLGKK....',
  '.KLLLLGDDGLLK...',
  '.KGGLLGDDGGLK...',
  '..KKKGGLLGKK....',
  '.....KGLLG......',
  '.....KGDDGKK....',
  '.....KGDDGLLKK..',
  '....KKGLLGLLLLK.',
  '...KLLGLLGLLGGK.',
  '...KGGGDDGKKKK..',
  '....KKGDDG......',
  '......GLLG......',
  '......GLLG......',
  '......GDDG......',
];
const PAL_VINE = { K: '#000000', L: '#80D010', G: '#00A800', D: '#006800' };

const SPR_CLOUD_TILE = [
  '..KKKK....KKKK..',
  '.KWWWWKKKKWWWWK.',
  'KWWWWWWWWWWWWWWK',
  'KWWWWWWWWWWWWWWK',
  'KWWWWWWWWWWWWWWK',
  'KWWKWWWWWWWWWWWK',
  'KWWWWWWWWKWWWWWK',
  'KWWWWWWWWWWWWWWK',
  'KWWWWWWWWWWWWWWK',
  'KWWSSWWWWWWSSWWK',
  'KSSSSSWWWWSSSSSK',
  'KWWSSSWWWWSSSWWK',
  '.KSSSSWWWWSSSSK.',
  '.KSSSSSSSSSSSSK.',
  '..KKSSSSSSSSKK..',
  '....KKKKKKKK....',
];

// Authentic 1985 NES Underwater Kelp/Seaweed Vines (16x16 seamless swaying segments!)
const SPR_KELP_TOP = [
  '.......KK.......',
  '......KLLK......',
  '......KLGK......',
  '.....KLLGGK.....',
  '..KK.KLGGDK.....',
  '.KLLKKLGGDK.KK..',
  '.KLGGKGGDKKLLK..',
  '..KGGKGGDKLGGK..',
  '...KKKGGDKGGK...',
  '....KLGGDKKK....',
  '...KLLGGDK......',
  '..KLGGGDDK..KK..',
  '..KGGDKGGKKLLK..',
  '...KK.KGGKLGGK..',
  '......KGGDKKK...',
  '......KGDK......',
];
const SPR_KELP_SEG_A = [
  '......KGDK......',
  '.....KLGGDK.....',
  '..KK.KLGGDK.....',
  '.KLLKKGGDK..KK..',
  '.KLGGKGGDKKLLK..',
  '..KGGKGDKKLGGK..',
  '...KKKGDK.KGGK..',
  '.....KGDK..KK...',
  '.....KLGDK......',
  '....KLLGGDK.....',
  '.KK.KLGGDK..KK..',
  'KLLKKGGDKKKLLK..',
  'KLGGKGGDK.KLGK..',
  '.KGGKGDK...KK...',
  '..KKKGDK........',
  '......KGDK......',
];
const SPR_KELP_SEG_B = [
  '......KGDK......',
  '......KLGDK.....',
  '.....KLGGDK.KK..',
  '..KK..KGGKKLLK..',
  '.KLLKKKGGKLGGK..',
  '.KLGGKKGDKGGK...',
  '..KGGK.KGDKK....',
  '...KK..KGDK.....',
  '......KLGDK.....',
  '.....KLGGDK.....',
  '..KK..KLGGDK.KK.',
  '.KLLKKKGGDKKLLK.',
  '.KLGK.KGGDKLGGK.',
  '..KK...KGDKGGK..',
  '.......KGDKKK...',
  '......KGDK......',
];
const PAL_KELP = { K: '#002810', D: '#00682C', G: '#00A844', L: '#78F058' };

// Authentic 1985 NES Underwater Pink Coral Reef Pillar Block (16x16)
const SPR_CORAL_TILE = [
  '.KKKK..KKKKK.KK.',
  'KHCCCKKHCCCKKHCK',
  'KHCCCKKHCCCKKHCK',
  'KCCDDKKCCDDKKCDK',
  '.KKKKKHCCCCKKKK.',
  'KKHCCKHCCCCKHCCK',
  'KHCCCKKCDDDKHCCK',
  'KCCDDKKCCCCKCCDK',
  'KCCDDKKCDDDKKDDK',
  '.KKKKKKCCCCKKKK.',
  'KHCCCKKHCCCKKHCK',
  'KHCCCKKHCCCKKHCK',
  'KCCDDKKCCDDKKCDK',
  'KDDDDKKDDDDKKDDK',
  '.KKKK..KKKK..KK.',
  'KDDKKDDKKDDKKDDK',
];
const PAL_CORAL = { K: '#000000', D: '#8C1844', C: '#E04878', H: '#FFA8C8' };

function getNesHillCanvas(big, mode = 'day') {
  const key = (big ? 'nes_hill_big' : 'nes_hill_sm') + '_' + mode;
  let c = SPRITE_CACHE.get(key);
  if (c) return c;
  const h = big ? 35 : 19;
  const w = big ? 80 : 48;
  const cx = Math.floor(w / 2);
  c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const mainCol = mode === 'night' ? '#006868' : (mode === 'snow' ? '#CBE4FA' : '#00A800');
  const hiCol   = mode === 'night' ? '#38B8A8' : (mode === 'snow' ? '#FFFFFF' : '#80D010');
  const shCol   = mode === 'night' ? '#004048' : (mode === 'snow' ? '#7AA4CC' : '#006800');
  const outCol  = mode === 'snow' ? '#1E3A5F' : '#000000';
  for (let row = 0; row < h; row++) {
    const half = row < 2 ? 4 + row * 2 : (row < 4 ? 7 + (row - 2) * 2 : Math.min(w / 2, 10 + (row - 3)));
    const x0 = Math.floor(cx - half);
    const span = Math.floor(half * 2);
    g.fillStyle = outCol;
    g.fillRect(x0, row, span, 1);
    if (row >= 2 && span > 4) {
      g.fillStyle = (mode === 'snow' && row < 8) ? '#FFFFFF' : mainCol;
      g.fillRect(x0 + 2, row, span - 4, 1);
      if (row >= 3 && row % 2 === 1 && span > 8) {
        g.fillStyle = hiCol;
        g.fillRect(x0 + 3, row, 1, 1);
      }
    }
  }
  const drawMarkPair = (sx, sy) => {
    g.fillStyle = outCol;
    g.fillRect(sx, sy + 1, 2, 4); g.fillRect(sx + 1, sy, 1, 6);
    g.fillStyle = shCol;
    g.fillRect(sx + 2, sy + 1, 1, 4);
    g.fillStyle = outCol;
    g.fillRect(sx + 5, sy + 3, 2, 4); g.fillRect(sx + 6, sy + 2, 1, 6);
    g.fillStyle = shCol;
    g.fillRect(sx + 7, sy + 3, 1, 4);
  };
  if (big) {
    drawMarkPair(cx - 4, h - 27);
    drawMarkPair(cx - 17, h - 13);
    drawMarkPair(cx + 8, h - 13);
  } else {
    drawMarkPair(cx - 4, h - 12);
  }
  SPRITE_CACHE.set(key, c);
  return c;
}

function drawNesHill(x, groundY, big, mode = 'day') {
  const spr = getNesHillCanvas(big, mode);
  ctx.drawImage(spr, Math.floor(x), groundY - spr.height);
}

const SPR_SMALL_TREE = [
  '.....KKKKKK.....',
  '...KKWWWWWWKK...',
  '..KWWWWWWWWWWK..',
  '.KWWWWWWWWWWWWK.',
  '.KWWWSWWWWWWWWK.',
  'KWWWSSWWWWWWWWWK',
  'KWWWWWWWWWWWSWWK',
  'KWWWWWWWWWWSSWWK',
  'KWWWWWWWWWWWWWWK',
  '.KWWWSWWWWWWWWK.',
  '.KWWSSWWWWWSWWK.',
  'KWWWWWWWWWSSWWWK',
  'KWWWWWWWWWWWWWWK',
  'KWWSSWWWWWWSSWWK',
  '.KSSSSWWWWSSSSK.',
  '..KSSSSSSSSSSK..',
  '...KKKKKKKKKK...',
];
const PAL_SMALL_TREE = { K: '#000000', W: '#80D010', S: '#00A800' };
const PAL_SMALL_TREE_SNOW = { K: '#1E3A5F', W: '#FFFFFF', S: '#93C5FD' };

function drawNesSmallTree(x, groundY, tall, snow = false) {
  const bx = Math.floor(x);
  const trunkH = tall ? 14 : 8;
  const topY = groundY - trunkH - 20;
  ctx.fillStyle = snow ? '#1E3A5F' : '#000000';
  ctx.fillRect(bx + 5, groundY - trunkH, 6, trunkH);
  ctx.fillStyle = snow ? '#7898B8' : '#C86818';
  ctx.fillRect(bx + 6, groundY - trunkH, 4, trunkH);
  ctx.fillStyle = snow ? '#E8F4FF' : '#FCBC3C';
  ctx.fillRect(bx + 6, groundY - trunkH, 1, trunkH);
  dm(snow ? 'nsTreeS' : 'nsTree', SPR_SMALL_TREE, snow ? PAL_SMALL_TREE_SNOW : PAL_SMALL_TREE, bx, topY + 3);
}

function drawNesFence(x, groundY, posts) {
  const bx = Math.floor(x);
  for (let i = 0; i < posts; i++) {
    const px = bx + i * 16;
    // Horizontal wooden rails
    ctx.fillStyle = '#000000';
    ctx.fillRect(px, groundY - 12, 16, 4);
    ctx.fillRect(px, groundY - 6, 16, 4);
    ctx.fillStyle = '#E49C40';
    ctx.fillRect(px, groundY - 11, 16, 2);
    ctx.fillRect(px, groundY - 5, 16, 2);
    // Vertical picket post
    ctx.fillStyle = '#000000';
    ctx.fillRect(px + 4, groundY - 16, 8, 16);
    ctx.fillStyle = '#FCFCB8';
    ctx.fillRect(px + 5, groundY - 15, 6, 15);
    ctx.fillStyle = '#C86818';
    ctx.fillRect(px + 9, groundY - 14, 2, 14);
  }
}

export function render() {
  const area = activeArea() || buildLevel(selection.worldIdx);
  const theme = activeTheme();
  const pal = PALETTES[theme];

  if (game.mode === 'intro' && game.level) {
    // Authentic 1985 NES solid black stage intro card ("WORLD X-Y · Mario × N")
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, viewport.w, VIEW_H);
    const cx = Math.floor(viewport.w / 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`WORLD ${game.level.code}${game.loopCount > 0 ? '+' : ''}`, cx, 78);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 9px monospace';
    ctx.fillText(game.level.name.toUpperCase(), cx, 96);
    const palM = (game.player && game.player.power === 2) ? MARIO_PAL_FIRE : MARIO_PAL_NORM;
    dm('intro_m_' + (game.player && game.player.power === 2 ? 'f' : 'n'), MARIO_SMALL.idle, palM, cx - 26, 114);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`×  ${Math.max(0, game.lives)}`, cx - 4, 127);
    return;
  }

  ctx.save();
  if (game.shakeTimer > 0) { const m = game.shakeTimer * 18; ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }

  // Cached atmospheric sky/void gradient per biome (zero per-frame allocations!)
  const isWC = theme === 'underwater' && !!(area && area.isWaterCastle);
  ctx.fillStyle = getSkyGradient(theme, isWC, pal);
  ctx.fillRect(0, 0, viewport.w, VIEW_H);

  const camX = Math.floor(game.camX);
  drawScenery(theme, area, camX);

  // Draw World 1-3 Striped Tree Trunks, World 4-3 Giant Mushroom Stalks & World 6-3 Frosted Winter Trunks behind tiles
  if (!game.inBonusRoom && game.level && game.level.trunks) {
    for (const tr of game.level.trunks) {
      const tx = Math.floor((tr.c0 + 1) * TILE - camX);
      const tw = Math.max(16, (tr.w - 2) * TILE);
      if (tx + tw < -10 || tx > viewport.w + 10) continue;
      const ty = (tr.r !== undefined ? tr.r : tr.topRow) * TILE;
      const th = VIEW_H - ty;
      if (theme === 'mushroom') {
        // Classic 1985 NES giant cream-peach mushroom stalk!
        const stalkW = Math.max(18, Math.min(34, Math.floor(tw * 0.52)));
        const sx = tx + Math.floor((tw - stalkW) / 2);
        ctx.fillStyle = '#000000'; ctx.fillRect(sx - 1, ty, stalkW + 2, th);
        ctx.fillStyle = '#FCE0A8'; ctx.fillRect(sx + 1, ty, stalkW - 2, th);
        ctx.fillStyle = '#FFF8DC'; ctx.fillRect(sx + 3, ty, 4, th);
        ctx.fillStyle = '#E49C40'; ctx.fillRect(sx + stalkW - 5, ty, 4, th);
        ctx.fillStyle = '#C86818'; ctx.fillRect(sx + stalkW - 2, ty, 1, th);
        for (let gy = ty + 6; gy < VIEW_H; gy += 12) {
          ctx.fillStyle = '#E49C40';
          ctx.fillRect(sx + 4, gy, 3, 2);
          ctx.fillRect(sx + stalkW - 9, gy + 5, 3, 2);
        }
        ctx.fillStyle = '#901800'; ctx.fillRect(sx + 1, ty, stalkW - 2, 4);
        ctx.fillStyle = '#C86818'; ctx.fillRect(sx + 1, ty + 4, stalkW - 2, 2);
      } else if (theme === 'snow') {
        // Classic 1985 NES World 6-3 frosted silver-blue winter tree trunks!
        ctx.fillStyle = '#14243D'; ctx.fillRect(tx - 1, ty, tw + 2, th);
        ctx.fillStyle = '#8AA8C8'; ctx.fillRect(tx + 1, ty, tw - 2, th);
        ctx.fillStyle = '#E8F4FF'; ctx.fillRect(tx + 3, ty, 3, th);
        ctx.fillStyle = '#4B6B8C'; ctx.fillRect(tx + tw - 4, ty, 3, th);
        for (let gx = tx + 10; gx < tx + tw - 6; gx += 12) {
          ctx.fillStyle = '#527294'; ctx.fillRect(gx, ty, 2, th);
          ctx.fillStyle = '#D4EAFF'; ctx.fillRect(gx + 2, ty, 1, th);
        }
        for (let gy = ty + 8; gy < VIEW_H; gy += 16) {
          ctx.fillStyle = '#4B6B8C'; ctx.fillRect(tx + 2, gy, tw - 4, 1);
        }
        ctx.fillStyle = '#2C4666'; ctx.fillRect(tx + 1, ty, tw - 2, 4);
        ctx.fillStyle = '#4B6B8C'; ctx.fillRect(tx + 1, ty + 4, tw - 2, 2);
      } else {
        ctx.fillStyle = '#000000'; ctx.fillRect(tx - 1, ty, tw + 2, th);
        ctx.fillStyle = '#C86818'; ctx.fillRect(tx + 1, ty, tw - 2, th);
        ctx.fillStyle = '#FCBC3C'; ctx.fillRect(tx + 3, ty, 3, th);
        ctx.fillStyle = '#783400'; ctx.fillRect(tx + tw - 4, ty, 3, th);
        for (let gx = tx + 10; gx < tx + tw - 6; gx += 12) {
          ctx.fillStyle = '#8C4410'; ctx.fillRect(gx, ty, 2, th);
          ctx.fillStyle = '#E49C40'; ctx.fillRect(gx + 2, ty, 1, th);
        }
        for (let gy = ty + 8; gy < VIEW_H; gy += 16) {
          ctx.fillStyle = '#783400'; ctx.fillRect(tx + 2, gy, tw - 4, 1);
        }
        ctx.fillStyle = '#502000'; ctx.fillRect(tx + 1, ty, tw - 2, 4);
        ctx.fillStyle = '#783400'; ctx.fillRect(tx + 1, ty + 4, tw - 2, 2);
      }
    }
  }

  // Draw Underwater Trench Whirlpool Suction Currents (Worlds 2-2 & 3-3)!
  if (!game.inBonusRoom && theme === 'underwater' && game.level && game.level.whirlpools) {
    for (const wp of game.level.whirlpools) {
      const wx = Math.floor(wp.c0 * TILE - camX);
      const ww = (wp.c1 - wp.c0 + 1) * TILE;
      if (wx + ww < -16 || wx > viewport.w + 16) continue;
      ctx.fillStyle = 'rgba(0, 24, 144, 0.34)';
      ctx.fillRect(wx + 2, 14, ww - 4, VIEW_H - 14);
      const flowY = Math.floor(game.tick * 56) % 24;
      for (let y = 18 + flowY; y < VIEW_H; y += 24) {
        const sway = Math.round(Math.sin(game.tick * 6 + y * 0.08) * 3);
        const cx = wx + Math.floor(ww / 2) + sway;
        ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.fillRect(cx - 10, y, 4, 2); ctx.fillRect(cx + 6, y, 4, 2);
        ctx.fillRect(cx - 6, y + 2, 4, 2); ctx.fillRect(cx + 2, y + 2, 4, 2);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(cx - 2, y + 4, 4, 2);
      }
    }
  }

  const cStart = Math.max(0, Math.floor(camX / TILE) - 1);
  const cEnd = Math.min(area.width - 1, Math.ceil((camX + viewport.w) / TILE) + 1);

  if (!game.inBonusRoom && game.level) {
    if (game.level.checkpointCol > 0) drawCheckpoint(game.level.checkpointCol * TILE - camX, theme);
    if (game.level.flagCol > 0) drawFlagpoleAndCastle(game.level.flagCol * TILE - camX);
    if (game.level.axePos) drawAxe(game.level.axePos.x - camX, game.level.axePos.y);
    if (game.level.doors && game.level.doors.length > 0) {
      for (const dr of game.level.doors) {
        const dx = Math.floor(dr.col * TILE - camX), dy = Math.floor((dr.bottomRow - 2) * TILE);
        if (dx < -24 || dx > viewport.w + 24) continue;
        // Arched SMW haunted wooden door
        ctx.fillStyle = '#0D0718'; ctx.fillRect(dx - 1, dy + 2, 18, 30); ctx.fillRect(dx + 1, dy, 14, 32);
        ctx.fillStyle = '#6D3B1E'; ctx.fillRect(dx + 1, dy + 2, 14, 29); ctx.fillRect(dx + 2, dy + 1, 12, 30);
        ctx.fillStyle = '#8C4D27'; ctx.fillRect(dx + 2, dy + 3, 12, 2); ctx.fillRect(dx + 3, dy + 7, 4, 9); ctx.fillRect(dx + 9, dy + 7, 4, 9);
        ctx.fillRect(dx + 3, dy + 19, 4, 9); ctx.fillRect(dx + 9, dy + 19, 4, 9);
        ctx.fillStyle = '#3E1F0D'; ctx.fillRect(dx + 7, dy + 2, 2, 29);
        ctx.fillStyle = '#FCD34D'; ctx.fillRect(dx + 11, dy + 16, 2, 2);
        if (game.player && Math.abs((game.player.x + 6) - (dr.col * TILE + 8)) <= 14 && Math.abs((game.player.y + game.player.h) - dr.bottomRow * TILE) < 6) {
          ctx.fillStyle = '#FDE68A'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
          ctx.fillText('▼', dx + 8, dy - 3 - (Math.floor(game.tick * 6) % 2));
        }
      }
    }
  }

  // Draw emerging power-up items BEHIND tiles so they slide smoothly out of ? blocks!
  if (!game.inBonusRoom) {
    for (const it of game.items) if (it.emerging) drawItem(it, camX);
  }

  // Draw non-pipe tiles
  const hasBumps = game.bumps.length > 0;
  for (let r = 0; r < area.height; r++) for (let c = cStart; c <= cEnd; c++) {
    const ch = area.grid[r][c];
    if (ch === '.' || ch === '1' || ch === 'H' || ch === 'E' || '[]{}'.includes(ch)) continue;
    let bumpY = 0;
    if (hasBumps) {
      for (let bi = 0; bi < game.bumps.length; bi++) {
        const b = game.bumps[bi];
        if (b.c === c && b.r === r) { bumpY = -Math.sin((b.timer / 0.14) * Math.PI) * 5; break; }
      }
    }
    drawTile(ch, c * TILE - camX, r * TILE + bumpY, pal, r, c, area, theme);
  }

  // Draw Climbing Beanstalk Vines (Main World & Cloud Heaven!)
  const drawVineSegs = (col, topY, baseY) => {
    const vx = Math.floor(col * TILE - camX);
    if (vx + 16 < 0 || vx > viewport.w) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(vx, Math.max(0, Math.floor(topY)), TILE, Math.max(0, Math.ceil(baseY - Math.max(0, topY))));
    ctx.clip();
    for (let vy = Math.floor(baseY) - TILE; vy >= Math.floor(topY) - TILE; vy -= TILE) {
      dm('vine_seg', SPR_VINE_SEG, PAL_VINE, vx, vy);
    }
    ctx.restore();
  };
  if (game.inBonusRoom && game.bonusRoom && game.bonusRoom.entryVine) {
    const ev = game.bonusRoom.entryVine;
    drawVineSegs(ev.col, ev.topRow * TILE, ev.bottomRow * TILE);
  } else if (!game.inBonusRoom && game.vines.length > 0) {
    for (const v of game.vines) drawVineSegs(v.col, v.topY, v.baseY);
  }

  // Shared helper for Authentic 1985 NES Segmented Girder Lifts (Moving, Falling & Pulley!)
  const drawGirderLift = (px, py, pw, ph, isFall = false) => {
    if (px + pw < -10 || px > viewport.w + 10) return;
    ctx.fillStyle = '#000000';
    ctx.fillRect(px + 1, py, pw - 2, ph);
    ctx.fillRect(px, py + 1, pw, ph - 2);
    ctx.fillStyle = isFall ? '#C84C0C' : '#D82800';
    ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
    ctx.fillStyle = isFall ? '#E0F2FE' : '#FCBC3C';
    ctx.fillRect(px + 1, py + 1, pw - 2, 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px + 2, py + 1, pw - 4, 1);
    ctx.fillStyle = '#8C1800';
    ctx.fillRect(px + 1, py + ph - 2, pw - 2, 1);
    const innerW = pw - 2;
    const segCount = Math.max(3, Math.round(innerW / 8));
    for (let i = 0; i < segCount; i++) {
      const x0 = px + 1 + Math.round((i * innerW) / segCount);
      const x1 = px + 1 + Math.round(((i + 1) * innerW) / segCount);
      if (i > 0) {
        ctx.fillStyle = '#B03000'; ctx.fillRect(x0, py + 1, 1, 2);
        ctx.fillStyle = '#000000'; ctx.fillRect(x0, py + 3, 1, ph - 4);
      }
      const ax = i > 0 ? x0 + 1 : x0;
      const aw = x1 - ax;
      if (aw >= 5) {
        ctx.fillStyle = isFall ? '#93C5FD' : '#FC9838';
        ctx.fillRect(ax + 1, py + 3, aw - 2, 1);
        ctx.fillRect(ax, py + 4, 2, 2);
        ctx.fillRect(x1 - 2, py + 4, 2, 2);
        ctx.fillStyle = '#000000';
        ctx.fillRect(ax + 2, py + 4, Math.max(1, aw - 4), 2);
        ctx.fillRect(ax + Math.floor(aw / 2), py + ph - 2, 1, 1);
      }
    }
  };

  const drawCloudLift = (px, py, pw, ph) => {
    if (px + pw < -12 || px > viewport.w + 12) return;
    const lobes = Math.max(2, Math.round(pw / 16));
    const lobeW = Math.floor(pw / lobes);
    // Dark-blue NES outline base
    ctx.fillStyle = '#0B2452';
    ctx.fillRect(px + 2, py + 1, pw - 4, ph - 1);
    ctx.fillRect(px + 1, py + 2, pw - 2, ph - 3);
    for (let i = 0; i < lobes; i++) {
      const lx = px + i * lobeW;
      ctx.fillRect(lx + 3, py - 1, lobeW - 6, 3);
      ctx.fillRect(lx + 1, py, lobeW - 2, 3);
    }
    // Pure-white fluffy NES cloud puffs
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
    for (let i = 0; i < lobes; i++) {
      const lx = px + i * lobeW;
      ctx.fillRect(lx + 4, py, lobeW - 8, 3);
      ctx.fillRect(lx + 2, py + 1, lobeW - 4, 3);
    }
    // Soft cyan-blue underside shading + puff scallops
    ctx.fillStyle = '#7CD4FF';
    ctx.fillRect(px + 3, py + ph - 3, pw - 6, 2);
    for (let i = 0; i < lobes; i++) {
      const lx = px + i * lobeW;
      ctx.fillRect(lx + 2, py + ph - 4, 2, 1);
      ctx.fillRect(lx + lobeW - 4, py + ph - 4, 2, 1);
    }
    // Cute classic SMB1 cloud eyes on center lobe
    const midX = px + Math.floor(pw / 2);
    ctx.fillStyle = '#0B2452';
    ctx.fillRect(midX - 3, py + 3, 2, 3);
    ctx.fillRect(midX + 2, py + 3, 2, 3);
  };

  // Draw Moving Platforms (including Cloud Heaven Riding Cloud Lift!), Falling Platforms, Pulley Lifts & Springboards!
  if (area && area.platforms) {
    for (const pl of area.platforms) {
      const px = Math.floor(pl.x - camX), py = Math.floor(pl.y);
      const pw = Math.floor(pl.w), ph = Math.max(8, Math.floor(pl.h));
      if (pl.kind === 'cloud_ride') drawCloudLift(px, py, pw, ph);
      else drawGirderLift(px, py, pw, ph, pl.kind === 'fall');
    }
  }
  if (!game.inBonusRoom && game.level) {
    if (game.level.pulleys) {
      for (const pu of game.level.pulleys) {
        const xA = Math.floor(pu.xA - camX), xB = Math.floor(pu.xB - camX);
        const pw = Math.floor(pu.w), ph = Math.max(8, Math.floor(pu.h));
        if (xB + pw < -24 || xA > viewport.w + 24) continue;
        const cxA = xA + Math.floor(pw / 2), cxB = xB + Math.floor(pw / 2);
        const ty = Math.floor(pu.topY);
        // Overhead rope crossbar & twin vertical ropes (unless snapped!)
        if (!pu.snapped) {
          ctx.fillStyle = '#000000';
          ctx.fillRect(cxA, ty - 1, cxB - cxA, 4);
          ctx.fillRect(cxA - 2, ty + 2, 4, Math.max(0, Math.floor(pu.yA) - ty - 2));
          ctx.fillRect(cxB - 2, ty + 2, 4, Math.max(0, Math.floor(pu.yB) - ty - 2));
          ctx.fillStyle = '#FFF4B8';
          ctx.fillRect(cxA, ty, cxB - cxA, 2);
          ctx.fillRect(cxA - 1, ty + 2, 2, Math.max(0, Math.floor(pu.yA) - ty - 2));
          ctx.fillRect(cxB - 1, ty + 2, 2, Math.max(0, Math.floor(pu.yB) - ty - 2));
        }
        // Twin Pulley Wheels mounted at top beam
        for (const wx of [cxA, cxB]) {
          ctx.fillStyle = '#000000'; ctx.fillRect(wx - 4, ty - 4, 8, 8);
          ctx.fillStyle = '#D82800'; ctx.fillRect(wx - 3, ty - 3, 6, 6);
          ctx.fillStyle = '#FCBC3C'; ctx.fillRect(wx - 2, ty - 2, 4, 4);
          ctx.fillStyle = '#000000'; ctx.fillRect(wx - 1, ty - 1, 2, 2);
        }
        drawGirderLift(xA, Math.floor(pu.yA), pw, ph, false);
        drawGirderLift(xB, Math.floor(pu.yB), pw, ph, false);
      }
    }
    // Draw Classic NES Red-and-Cream Springboards!
    if (game.level.springs) {
      for (const sp of game.level.springs) {
        const sx = Math.floor(sp.col * TILE - camX);
        if (sx + 18 < 0 || sx > viewport.w + 18) continue;
        const syBase = sp.groundRow * TILE;
        const fullH = Math.max(11, Math.round(22 - sp.comp * 10));
        const syTop = syBase - fullH;
        // Coiled green/cream spring bars
        const coilH = Math.max(3, fullH - 8);
        ctx.fillStyle = '#000000'; ctx.fillRect(sx + 2, syTop + 4, 12, coilH);
        ctx.fillStyle = '#00A800'; ctx.fillRect(sx + 3, syTop + 4, 10, coilH);
        for (let cy = syTop + 5; cy < syBase - 4; cy += 3) {
          ctx.fillStyle = '#FCBC3C'; ctx.fillRect(sx + 4, cy, 8, 1);
          ctx.fillStyle = '#006800'; ctx.fillRect(sx + 3, cy + 1, 10, 1);
        }
        // Top red-and-gold bounce cap
        ctx.fillStyle = '#000000'; ctx.fillRect(sx, syTop, 16, 5);
        ctx.fillStyle = '#D82800'; ctx.fillRect(sx + 1, syTop + 1, 14, 3);
        ctx.fillStyle = '#FCBC3C'; ctx.fillRect(sx + 2, syTop + 1, 12, 1);
        // Bottom metal base plate
        ctx.fillStyle = '#000000'; ctx.fillRect(sx, syBase - 4, 16, 4);
        ctx.fillStyle = '#D82800'; ctx.fillRect(sx + 1, syBase - 3, 14, 2);
        ctx.fillStyle = '#FCBCB0'; ctx.fillRect(sx + 2, syBase - 3, 4, 1);
      }
    }
  }

  // Draw Mario BEHIND pipes when sliding down/up/right into a warp or exit pipe!
  const marioBehindPipe = game.mode === 'pipe_anim';
  if (marioBehindPipe && game.player && !(game.pipeAnim && game.pipeAnim.hidePlayer)) {
    drawMario(game.player, camX);
  }

  // Draw Piranha Plants BEHIND pipes so they emerge cleanly from inside pipe mouths
  if (!game.inBonusRoom) {
    for (const e of game.enemies) if (e.type === 'plant') drawPiranhaPlant(e, camX);
  }

  // Draw Pipes ON TOP of Piranha Plants (and Mario during pipe_anim)
  for (let r = 0; r < area.height; r++) for (let c = cStart; c <= cEnd; c++) {
    const ch = area.grid[r][c];
    if ('[]{}'.includes(ch)) drawTile(ch, c * TILE - camX, r * TILE, pal, r, c);
  }

  // Draw Secret Warp Zone Banner & Destination Labels ("WELCOME TO WARP ZONE!" in 1-2, 4-2 ceiling & 4-2 Sky Warp Zone!)
  if (area && area.warpZoneBanner) {
    const wb = area.warpZoneBanner;
    const bx = Math.floor(wb.col * TILE - camX);
    if (bx > -160 && bx < viewport.w + 160) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText('WELCOME TO WARP ZONE!', bx + 1, wb.row * TILE + 1);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('WELCOME TO WARP ZONE!', bx, wb.row * TILE);
      if (area.warpZonePipes) {
        for (const wz of area.warpZonePipes) {
          const px = Math.floor(wz.col * TILE - camX + 16);
          const py = wz.topRow * TILE - 18;
          ctx.font = 'bold 10px monospace';
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillText(wz.label, px + 1, py + 1);
          ctx.fillStyle = '#FFD54F';
          ctx.fillText(wz.label, px, py);
          const wy = wz.topRow * TILE - 8 + Math.sin(game.tick * 6) * 2;
          ctx.fillStyle = 'rgba(255, 213, 79, 0.9)';
          ctx.fillRect(px - 2, wy - 4, 4, 4);
          ctx.fillRect(px - 4, wy, 8, 2);
          ctx.fillRect(px - 2, wy + 2, 4, 2);
        }
      }
    }
  }

  // Draw Underground & Underwater Horizontal L-Shaped Exit Pipe ON TOP of Mario during walk-in (main levels & underwater bonus/8-4 rooms)!
  if (area && area.exitGoalPipe) {
    const ex = area.exitGoalPipe;
    const px = Math.floor(ex.col * TILE - camX), py = ex.topRow * TILE;
    if (px + 48 >= -10 && px <= viewport.w + 20) {
      ctx.fillStyle = '#000000'; ctx.fillRect(px + 10, py + 2, 24, 28);
      ctx.fillStyle = '#00A800'; ctx.fillRect(px + 11, py + 3, 22, 26);
      ctx.fillStyle = '#80D010'; ctx.fillRect(px + 11, py + 5, 22, 6);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(px + 11, py + 7, 22, 2);
      ctx.fillStyle = '#006800'; ctx.fillRect(px + 11, py + 21, 22, 7);
      ctx.fillStyle = '#000000'; ctx.fillRect(px, py, 12, 32);
      ctx.fillStyle = '#00A800'; ctx.fillRect(px + 1, py + 1, 10, 30);
      ctx.fillStyle = '#80D010'; ctx.fillRect(px + 1, py + 4, 10, 7);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(px + 1, py + 6, 10, 2);
      ctx.fillStyle = '#006800'; ctx.fillRect(px + 1, py + 22, 10, 8);
      const ax = px - 12 + Math.sin(game.tick * 6) * 2, ay = py + 16;
      ctx.fillStyle = 'rgba(255, 213, 79, 0.9)';
      ctx.fillRect(ax - 4, ay - 2, 5, 4);
      ctx.fillRect(ax + 1, ay - 4, 2, 8);
      ctx.fillRect(ax + 3, ay - 2, 2, 4);
    }
  }

  // Draw subtle downward arrow hint on enterable pipes (and bonus room exit pipe)!
  if (game.inBonusRoom && game.bonusRoom && game.bonusRoom.exitPipe) {
    const ex = game.bonusRoom.exitPipe;
    const wx = ex.col * TILE - camX + 16, wy = ex.topRow * TILE - 10 + Math.sin(game.tick * 6) * 2;
    ctx.fillStyle = 'rgba(255, 213, 79, 0.9)';
    ctx.fillRect(wx - 2, wy - 4, 4, 4);
    ctx.fillRect(wx - 4, wy, 8, 2);
    ctx.fillRect(wx - 2, wy + 2, 4, 2);
  } else if (!game.inBonusRoom && game.level) {
    for (const wp of game.level.warpPipes) {
      const wx = wp.col * TILE - camX + 16, wy = wp.topRow * TILE - 10 + Math.sin(game.tick * 6) * 2;
      if (wx < -20 || wx > viewport.w + 20) continue;
      ctx.fillStyle = 'rgba(255, 213, 79, 0.85)';
      ctx.fillRect(wx - 2, wy - 4, 4, 4);
      ctx.fillRect(wx - 4, wy, 8, 2);
      ctx.fillRect(wx - 2, wy + 2, 4, 2);
    }
  }

  // Draw Castle Rescue NPC (World 1-4..7-4 Toad, World 8-4 Princess Peach!)
  if (!game.inBonusRoom && game.level && game.level.rescueNpc) {
    const rx = Math.floor((game.level.width - 10) * TILE - camX);
    if (rx > -24 && rx < viewport.w + 24) {
      if (game.level.rescueNpc === 'toad') {
        dm('npc_toad', SPR_TOAD, {
          K: '#000000', W: '#FFFFFF', R: '#E52521', S: '#FCBC74', B: '#1D4ED8', H: '#78350F'
        }, rx, 12 * TILE - 21);
      } else {
        dm('npc_peach', SPR_PRINCESS, {
          K: '#000000', Y: '#FCBC3C', R: '#E52521', S: '#FCBC74', P: '#F472B6', W: '#FFFFFF'
        }, rx, 12 * TILE - 23);
      }
    }
  }

  // Draw Active Items, Ice Blocks, Enemies, Bullets, Hammers, Hazards
  const curBonus = !!game.inBonusRoom;
  for (const it of game.items) if (!it.emerging && !!it.inBonus === curBonus) drawItem(it, camX);
  if (!game.inBonusRoom) {
    drawIceBlocks(camX);
    for (const e of game.enemies) if (e.type !== 'plant') drawEnemy(e, camX);
    for (const b of game.bullets) drawBullet(b, camX);
    for (const hm of game.hammers) drawHammer(hm, camX);
    if (game.level) drawHazards(game.level, camX);
  } else if (game.bonusRoom) {
    if (game.bonusRoom.enemies) for (const e of game.bonusRoom.enemies) drawEnemy(e, camX);
    if (game.bonusRoom.fireBars && game.bonusRoom.fireBars.length) {
      drawHazards({ fireBars: game.bonusRoom.fireBars, podoboos: [] }, camX);
    }
  }

  // Draw Player Fireballs, Ice Balls & Hammer Suit Hammers!
  for (const fb of game.fireballs) {
    if (fb.hammer) { drawHammer(fb, camX); continue; }
    const fx = Math.floor(fb.x - camX) - 1, fy = Math.floor(fb.y) - 1;
    const spin = Math.floor(game.tick * 22) % 4;
    const spr = (spin % 2 === 0) ? SPR_FIREBALL_1 : SPR_FIREBALL_2;
    const palOrb = fb.ice
      ? { R: '#0284C7', O: '#38BDF8', Y: '#BAE6FD', W: '#FFFFFF' }
      : { R: '#D82800', O: '#FC7400', Y: '#FCBC3C', W: '#FFFFFF' };
    dm((fb.ice ? 'pib_' : 'pfb_') + (spin % 2), spr, palOrb, fx, fy, spin >= 2, spin === 1 || spin === 2);
  }

  // Draw Loose Yoshis & Hatching Yoshi Eggs!
  if (!game.inBonusRoom && game.yoshis && game.yoshis.length) {
    const palYoshi = { K: '#000000', G: '#22C55E', W: '#FFFFFF', R: '#EF4444', O: '#F97316' };
    for (const yo of game.yoshis) {
      const yx = Math.floor(yo.x - camX) - 1, yy = Math.floor(yo.y) - 1;
      if (yx < -28 || yx > viewport.w + 28) continue;
      if (yo.state === 'egg') {
        const wob = Math.round(Math.sin(game.tick * 36) * 1.4);
        dm('yegg', SPR_YOSHI_EGG, { K: '#000000', W: '#FFFFFF', G: '#22C55E' }, yx + 2 + wob, yy + 4);
      } else {
        const st = Math.abs(yo.vx) > 6 ? (Math.floor(game.tick * 12) % 2) : (Math.floor(game.tick * 3) % 2);
        dm('yoshi_' + st, st ? SPR_YOSHI_2 : SPR_YOSHI_1, palYoshi, yx, yy, yo.facing < 0);
      }
    }
  }

  // Draw 3 Oversized Golden Star Coins & SMW Secret Red Flag / Keyhole Exit!
  if (!game.inBonusRoom && game.starCoins && game.starCoins.length) {
    const scFrame = Math.floor(game.tick * 7) % 2;
    const scPal = { K: '#78350F', Y: '#FACC15', H: '#FEF9C3', O: '#EA580C' };
    const scGlow = getCachedGlow('sc_gl', 14, [
      [0, 'rgba(253, 224, 71, 0.45)'], [0.6, 'rgba(245, 158, 11, 0.16)'], [1, 'rgba(245, 158, 11, 0)'],
    ]);
    for (const sc of game.starCoins) {
      if (sc.collected) continue;
      const sx = Math.floor(sc.x - camX), sy = Math.floor(sc.y + Math.sin(game.tick * 4.5 + sc.idx) * 2.5);
      if (sx < -24 || sx > viewport.w + 24) continue;
      ctx.save();
      if (sc.previouslyCollected) ctx.globalAlpha = 0.55;
      ctx.drawImage(scGlow, sx - 7, sy - 7);
      dm('sc_' + scFrame, scFrame ? SPR_STAR_COIN_2 : SPR_STAR_COIN_1, scPal, sx, sy);
      ctx.restore();
    }
  }
  // Draw Hidden SMW Golden Key (off the main path!)
  if (!game.inBonusRoom && game.secretKey && !game.secretKey.collected) {
    const sk = game.secretKey;
    const kx = Math.floor(sk.x - camX), ky = Math.floor(sk.y + Math.sin(game.tick * 5) * 2.5);
    if (kx >= -24 && kx <= viewport.w + 24) {
      const kGlow = getCachedGlow('skey_gl', 13, [
        [0, 'rgba(253, 224, 71, 0.52)'], [0.6, 'rgba(245, 158, 11, 0.18)'], [1, 'rgba(245, 158, 11, 0)'],
      ]);
      ctx.drawImage(kGlow, kx - 7, ky - 7);
      dm('skey', SPR_SECRET_KEY, { K: '#78350F', Y: '#FACC15', H: '#FEF9C3' }, kx, ky);
    }
  }
  // Draw SMW Secret Red Flag / Keyhole Exit (LOCKED iron keyhole until Mario carries the Golden Key!)
  if (!game.inBonusRoom && game.secretGoal && !game.secretGoal.triggered) {
    const sg = game.secretGoal;
    const gx = Math.floor(sg.x - camX), gy = Math.floor(sg.y);
    if (gx >= -24 && gx <= viewport.w + 24) {
      const hasKey = !!(game.player && game.player.hasSecretKey);
      if (hasKey) {
        const uGlow = getCachedGlow('sgoal_gl', 18, [
          [0, 'rgba(253, 224, 71, 0.45)'], [0.6, 'rgba(239, 68, 68, 0.16)'], [1, 'rgba(239, 68, 68, 0)'],
        ]);
        ctx.drawImage(uGlow, gx - 10, gy - 4);
      }
      // Secret Red Flagpole + waving red pennant
      ctx.fillStyle = '#0F172A'; ctx.fillRect(gx + 6, gy + 4, 4, 28);
      ctx.fillStyle = hasKey ? '#FEF08A' : '#CBD5E1'; ctx.fillRect(gx + 7, gy + 4, 2, 28);
      const wave = Math.sin(game.tick * (hasKey ? 10 : 5)) * 1.5;
      ctx.fillStyle = hasKey ? '#EF4444' : '#991B1B';
      ctx.fillRect(gx - 5, gy + 6 + Math.round(wave), 12, 8);
      ctx.fillStyle = hasKey ? '#FDE047' : '#CBD5E1';
      ctx.fillRect(gx - 2, gy + 8 + Math.round(wave), 4, 4);
      // Keyhole Gate Lock Emblem on pole (dark iron when locked, glowing gold when unlocked!)
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(gx + 3, gy + 18, 10, 11);
      ctx.fillStyle = hasKey ? '#FACC15' : '#64748B';
      ctx.fillRect(gx + 4, gy + 19, 8, 9);
      // Classic keyhole silhouette
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(gx + 6, gy + 21, 4, 3);
      ctx.fillRect(gx + 7, gy + 24, 2, 3);
    }
  }

  // Draw Mario (normal foreground)
  if (!marioBehindPipe && game.player && !(game.mode === 'flag_anim' && game.flagAnimPhase >= 3)) {
    drawMario(game.player, camX);
    // Carried SMW Golden Key bobbing behind Mario's shoulder!
    if (game.player.hasSecretKey) {
      const p = game.player;
      const kx = Math.floor(p.x - camX + (p.facing < 0 ? p.w + 3 : -13));
      const ky = Math.floor(p.y - 2 + Math.sin(game.tick * 7) * 2);
      const kGlow = getCachedGlow('skey_gl', 13, [
        [0, 'rgba(253, 224, 71, 0.52)'], [0.6, 'rgba(245, 158, 11, 0.18)'], [1, 'rgba(245, 158, 11, 0)'],
      ]);
      ctx.drawImage(kGlow, kx - 7, ky - 7);
      dm('skey', SPR_SECRET_KEY, { K: '#78350F', Y: '#FACC15', H: '#FEF9C3' }, kx, ky);
    }
  }

  // Compact in-canvas SMB3 P-Meter, 3-Star-Coin tracker, carried Key badge, & P-Switch countdown badge
  if (game.mode === 'playing') {
    if (!game.inBonusRoom && game.starCoins && game.starCoins.length === 3) {
      const scX = viewport.w - (game.pSwitchTimer > 0 ? 114 : 52), scY = 8;
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.fillRect(scX, scY, 44, 13);
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1;
      ctx.strokeRect(scX + 0.5, scY + 0.5, 43, 12);
      for (let i = 0; i < 3; i++) {
        const got = game.starCoins[i].collected || game.starCoins[i].previouslyCollected;
        ctx.fillStyle = game.starCoins[i].collected ? '#FACC15' : (got ? 'rgba(250,204,21,0.45)' : 'rgba(148,163,184,0.3)');
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★', scX + 9 + i * 13, scY + 10);
      }
      if (game.player && game.player.hasSecretKey) {
        const kbX = scX - 20;
        ctx.fillStyle = 'rgba(15,23,42,0.78)';
        ctx.fillRect(kbX, scY, 17, 13);
        ctx.strokeStyle = '#FACC15';
        ctx.strokeRect(kbX + 0.5, scY + 0.5, 16, 12);
        dm('skey', SPR_SECRET_KEY, { K: '#78350F', Y: '#FACC15', H: '#FEF9C3' }, kbX + 3, scY + 1);
      }
    }
    if (game.player && (game.player.power === 3 || game.player.power === 7) && (game.player.pMeter > 0.08 || game.player.flyTimer > 0)) {
      const px = 8, py = 8;
      const filled = Math.min(6, Math.round(game.player.pMeter * 6));
      const full = game.player.pMeter >= 0.96 || game.player.flyTimer > 0;
      const flash = full && Math.floor(game.tick * 16) % 2 === 0;
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.fillRect(px, py, 68, 12);
      ctx.strokeStyle = full ? '#FFD54F' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, 67, 11);
      for (let k = 0; k < 6; k++) {
        ctx.fillStyle = k < filled ? (flash ? '#FFFFFF' : '#FFD54F') : 'rgba(255,255,255,0.22)';
        ctx.fillRect(px + 4 + k * 7, py + 4, 5, 4);
      }
      ctx.fillStyle = full ? (flash ? '#FFFFFF' : '#F59E0B') : 'rgba(255,255,255,0.35)';
      ctx.fillRect(px + 48, py + 2, 16, 8);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('P', px + 56, py + 9);
    }
    if (game.pSwitchTimer > 0) {
      const bx = viewport.w - 62, by = 8;
      const urgent = game.pSwitchTimer <= 2.4 && Math.floor(game.tick * 12) % 2 === 0;
      ctx.fillStyle = urgent ? 'rgba(220,38,38,0.85)' : 'rgba(2,132,199,0.85)';
      ctx.fillRect(bx, by, 54, 13);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, 53, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`P ${Math.ceil(game.pSwitchTimer)}s`, bx + 27, by + 10);
    }
  }

  // Particles
  for (const pt of game.particles) {
    const px = Math.floor(pt.x - camX), py = Math.floor(pt.y);
    if (pt.coinPop) {
      const cf = [0, 1, 2, 1][Math.floor(game.tick * 22) % 4];
      dm('cpop_' + cf, SPR_COIN[cf], { K: '#000000', Y: '#FCBC3C', H: '#FFF8B8', O: '#C84C0C' }, px - 6, py - 7);
    } else if (pt.bubble) {
      // Crisp 1985 NES hollow-ring underwater air bubble with bright specular highlight
      const r = pt.size >= 4 ? 2 : 1;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(px - r, py - r, r * 2 + 1, 1);
      ctx.fillRect(px - r, py + r, r * 2 + 1, 1);
      ctx.fillRect(px - r, py - r, 1, r * 2 + 1);
      ctx.fillRect(px + r, py - r, 1, r * 2 + 1);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(px - r + 1, py - r, 1, 1);
      ctx.fillRect(px - r, py - r + 1, 1, 1);
    } else {
      ctx.fillStyle = pt.color; ctx.fillRect(px - pt.size / 2, py - pt.size / 2, pt.size, pt.size);
    }
  }

  // Score Popups
  ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
  for (const pp of game.popups) {
    const px = Math.floor(pp.x - camX), py = Math.floor(pp.y);
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillText(pp.text, px + 1, py + 1);
    ctx.fillStyle = pp.color || '#FFFFFF'; ctx.fillText(pp.text, px, py);
  }

  // Classic NES Castle Rescue Dialogue Banner (Toad 1-4 / Princess 2-4!)
  if (game.mode === 'axe_anim' && game.rescueShown && game.level && game.level.rescueNpc) {
    const cx = Math.floor(viewport.w / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(cx - 122, 46, 244, 46);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - 121.5, 46.5, 243, 45);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('THANK YOU MARIO!', cx, 64);
    ctx.font = 'bold 8px monospace';
    if (game.level.rescueNpc === 'toad') {
      ctx.fillStyle = '#FDE68A';
      ctx.fillText('BUT OUR PRINCESS IS IN ANOTHER CASTLE!', cx, 80);
    } else {
      ctx.fillStyle = '#F9A8D4';
      ctx.fillText('YOUR QUEST IS OVER! WE PRESENT A NEW QUEST!', cx, 80);
    }
  }

  ctx.restore();
}

function drawScenery(theme, area, camX) {
  // 🌴 JUNGLE / SWAMP BIOME: Towering misty emerald canopy trunks, hanging vines, glowing fireflies & poison mist!
  if (theme === 'jungle') {
    const fCam = Math.floor(camX * 0.22);
    const fSpan = 92;
    for (let i = Math.floor((fCam - 60) / fSpan); i <= Math.ceil((fCam + viewport.w + 60) / fSpan); i++) {
      const tx = i * fSpan - fCam;
      const w = (Math.abs(i) % 2 === 0) ? 26 : 18;
      ctx.fillStyle = '#072A1E';
      ctx.fillRect(tx, 14, w, 184);
      ctx.fillStyle = '#0F4532';
      ctx.fillRect(tx + 3, 14, Math.max(4, Math.floor(w * 0.4)), 184);
      // Canopy arch overhead
      ctx.fillStyle = '#0B3A26';
      ctx.fillRect(tx - 18, 0, w + 36, 26);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(tx - 12, 0, w + 24, 14);
    }
    // Midground hanging jungle lianas & broad fern fronds (0.45x parallax)
    const mCam = Math.floor(camX * 0.45);
    const mSpan = 76;
    for (let i = Math.floor((mCam - 40) / mSpan); i <= Math.ceil((mCam + viewport.w + 40) / mSpan); i++) {
      const vx = i * mSpan - mCam + 18;
      const len = 48 + (Math.abs(i * 19) % 52);
      const sway = Math.round(Math.sin(game.tick * 2.2 + i) * 3);
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(vx, 0, 2, len);
      ctx.fillRect(vx + sway, len - 12, 2, 16);
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(vx - 3, Math.floor(len * 0.4), 3, 2);
      ctx.fillRect(vx + 2, Math.floor(len * 0.7), 3, 2);
    }
    // Drifting bioluminescent jungle fireflies + subtle purple swamp mist along bottom
    ctx.fillStyle = 'rgba(168, 85, 247, 0.14)';
    ctx.fillRect(0, 174, viewport.w, 38);
    for (let k = 0; k < 14; k++) {
      const fx = ((k * 47 + Math.floor(game.tick * 12) - Math.floor(camX * 0.35)) % (viewport.w + 32) + viewport.w + 32) % (viewport.w + 32) - 16;
      const fy = 44 + ((k * 29) % 128) + Math.round(Math.sin(game.tick * 3 + k) * 6);
      const pulse = Math.sin(game.tick * 6 + k * 1.7) > 0;
      ctx.fillStyle = pulse ? '#D9F99D' : '#86EFAC';
      ctx.fillRect(fx, fy, 2, 2);
    }
    return;
  }

  // 🦕 GIANT LAND BIOME (SMB3 World 4): Colossal double-sized cheerful hills, oversized floating blocks & giant clouds!
  if (theme === 'giant') {
    // Oversized puffy SMB3 clouds (0.2x parallax)
    const cCam = Math.floor(camX * 0.2);
    const cSpan = 160;
    for (let i = Math.floor((cCam - 90) / cSpan); i <= Math.ceil((cCam + viewport.w + 90) / cSpan); i++) {
      const cx = i * cSpan - cCam;
      const cy = 22 + (Math.abs(i) % 2) * 18;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx + 8, cy - 2, 52, 26); ctx.fillRect(cx, cy + 6, 68, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx + 10, cy, 48, 22); ctx.fillRect(cx + 2, cy + 8, 64, 14);
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(cx + 4, cy + 18, 60, 4);
      // Giant cute cloud eyes
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx + 26, cy + 8, 3, 6); ctx.fillRect(cx + 38, cy + 8, 3, 6);
    }
    // Colossal SMB3 rounded green mega-hills (0.4x parallax)
    const hCam = Math.floor(camX * 0.4);
    const hSpan = 144;
    for (let i = Math.floor((hCam - 100) / hSpan); i <= Math.ceil((hCam + viewport.w + 100) / hSpan); i++) {
      const hx = i * hSpan - hCam;
      const hh = (Math.abs(i) % 2 === 0) ? 108 : 78;
      const hw = 78;
      const topY = 196 - hh;
      ctx.fillStyle = '#064E3B';
      ctx.fillRect(hx + 6, topY - 2, hw - 12, hh + 4);
      ctx.fillRect(hx, topY + 10, hw, hh - 8);
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(hx + 8, topY, hw - 16, hh);
      ctx.fillRect(hx + 2, topY + 12, hw - 4, hh - 10);
      ctx.fillStyle = '#4ADE80';
      ctx.fillRect(hx + 10, topY + 2, 16, hh - 4);
      // Giant SMB3 hill spots & cute eyes
      ctx.fillStyle = '#064E3B';
      ctx.fillRect(hx + 26, topY + 16, 4, 8); ctx.fillRect(hx + 44, topY + 16, 4, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(hx + 27, topY + 17, 2, 3); ctx.fillRect(hx + 45, topY + 17, 2, 3);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(hx + 14, topY + 42, 10, 8); ctx.fillRect(hx + 52, topY + 54, 12, 8);
    }
    return;
  }

  // ⚓ SUNKEN GHOST SHIP BIOME (SMW): Deep teal seabed abyss, sunken wooden ship hulls, broken masts, portholes & drifting bubbles!
  if (theme === 'shipwreck') {
    // Sunken timber bulkhead walls & glowing portholes (0.28x parallax)
    const wCam = Math.floor(camX * 0.28);
    const wSpan = 128;
    for (let i = Math.floor((wCam - 80) / wSpan); i <= Math.ceil((wCam + viewport.w + 80) / wSpan); i++) {
      const wx = i * wSpan - wCam;
      // Distant sunken mast & tattered sail silhouette
      ctx.fillStyle = '#062030';
      ctx.fillRect(wx + 56, 8, 8, 186);
      ctx.fillRect(wx + 24, 34, 72, 6);
      ctx.fillStyle = '#0B2F44';
      ctx.fillRect(wx + 28, 40, 26, 46); ctx.fillRect(wx + 66, 40, 24, 38);
      // Sunken timber rib beams
      ctx.fillStyle = '#113A4D';
      ctx.fillRect(wx + 12, 104, 104, 88);
      ctx.fillStyle = '#082636';
      ctx.fillRect(wx + 16, 108, 96, 80);
      // Glowing ghostly brass porthole
      const px = wx + 56, py = 136;
      const pGlow = getCachedGlow('ship_ph', 18, [
        [0, 'rgba(94, 234, 212, 0.36)'], [0.6, 'rgba(45, 212, 191, 0.14)'], [1, 'rgba(20, 184, 166, 0)'],
      ]);
      ctx.drawImage(pGlow, px - 12, py - 12);
      ctx.fillStyle = '#92400E'; ctx.fillRect(px - 2, py - 2, 16, 16);
      ctx.fillStyle = '#2DD4BF'; ctx.fillRect(px + 1, py + 1, 10, 10);
      ctx.fillStyle = '#CCFBF1'; ctx.fillRect(px + 3, py + 3, 4, 4);
    }
    // Underwater rising micro-bubbles & eerie light beams
    for (let b = 0; b < 14; b++) {
      const bx = ((b * 37 - Math.floor(camX * 0.45)) % (viewport.w + 20) + viewport.w + 20) % (viewport.w + 20) - 10;
      const by = (210 - ((Math.floor(game.tick * 18 + b * 29)) % 210));
      ctx.fillStyle = 'rgba(153, 246, 228, 0.42)';
      ctx.fillRect(bx, by, 2, 2);
    }
    return;
  }

  // 🌌 STAR ROAD SUMMIT BIOME (SMW Special World): Deep cosmic nebula, rainbow starlight aurora, twinkling stars & floating star rings!
  if (theme === 'star_road') {
    // Twinkling multi-color starfield (0.12x parallax)
    const sCam = Math.floor(camX * 0.12);
    const starCols = ['#FFFFFF', '#FDE047', '#67E8F9', '#F472B6', '#C084FC'];
    for (let s = 0; s < 42; s++) {
      const sx = ((s * 43 - sCam) % (viewport.w + 24) + viewport.w + 24) % (viewport.w + 24) - 12;
      const sy = 8 + ((s * 31) % 162);
      const tw = (Math.floor(game.tick * 4 + s) % 3) === 0;
      ctx.fillStyle = starCols[s % starCols.length];
      ctx.fillRect(sx, sy, tw ? 2 : 1, tw ? 2 : 1);
      if (tw && s % 4 === 0) {
        ctx.fillRect(sx - 1, sy, 4, 1); ctx.fillRect(sx, sy - 1, 1, 4);
      }
    }
    // Shimmering Rainbow Star Road Aurora Ribbon across the cosmos
    const rCols = ['rgba(244,114,182,0.22)', 'rgba(250,204,21,0.20)', 'rgba(52,211,153,0.20)', 'rgba(56,189,248,0.22)', 'rgba(167,139,250,0.24)'];
    for (let x = 0; x < viewport.w; x += 8) {
      const waveY = 74 + Math.round(Math.sin((x + camX * 0.25) * 0.025 + game.tick * 1.6) * 18);
      for (let b = 0; b < rCols.length; b++) {
        ctx.fillStyle = rCols[b];
        ctx.fillRect(x, waveY + b * 4, 8, 4);
      }
    }
    // Distant cosmic golden warp stars (0.28x parallax)
    const stCam = Math.floor(camX * 0.28);
    const stSpan = 148;
    const starHalo = getCachedGlow('sr_star', 24, [
      [0, 'rgba(253, 224, 71, 0.42)'], [0.55, 'rgba(192, 132, 252, 0.16)'], [1, 'rgba(76, 29, 149, 0)'],
    ]);
    for (let i = Math.floor((stCam - 60) / stSpan); i <= Math.ceil((stCam + viewport.w + 60) / stSpan); i++) {
      const gx = i * stSpan - stCam + 40;
      const gy = 38 + (Math.abs(i) % 3) * 34 + Math.round(Math.sin(game.tick * 2 + i) * 5);
      ctx.drawImage(starHalo, gx - 20, gy - 20);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(gx - 2, gy - 6, 4, 12); ctx.fillRect(gx - 6, gy - 2, 12, 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(gx - 1, gy - 2, 2, 4); ctx.fillRect(gx - 2, gy - 1, 4, 2);
    }
    return;
  }

  // 🏜 DESERT BIOME: Golden sunset sky, two-tone sunlit pyramids, desert dunes, cacti & drifting sand motes!
  if (theme === 'desert') {
    // Distant golden sun halo
    const sunHalo = getCachedGlow('des_sun', 46, [
      [0, 'rgba(255, 251, 235, 0.55)'], [0.45, 'rgba(253, 224, 71, 0.25)'], [1, 'rgba(245, 158, 11, 0)'],
    ]);
    ctx.drawImage(sunHalo, Math.floor(viewport.w * 0.72) - 46, 10);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(Math.floor(viewport.w * 0.72) - 10, 46, 20, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(Math.floor(viewport.w * 0.72) - 7, 49, 14, 14);
    // Layered distant pyramids (0.22x parallax)
    const pCam = Math.floor(camX * 0.22);
    const span = 148;
    const fP = Math.floor((pCam - 120) / span), lP = Math.ceil((pCam + viewport.w + 120) / span);
    for (let i = fP; i <= lP; i++) {
      const px = i * span - pCam;
      const h = (Math.abs(i) % 2 === 0) ? 74 : 52;
      const baseY = 192;
      for (let row = 0; row < h; row += 2) {
        const hw = Math.floor((row / h) * (h * 0.92));
        // Sunlit left face + shaded amber right face
        ctx.fillStyle = '#D97706';
        ctx.fillRect(px - hw, baseY - h + row, Math.max(1, hw), 2);
        ctx.fillStyle = '#92400E';
        ctx.fillRect(px, baseY - h + row, Math.max(1, hw), 2);
        if (row % 8 === 0 && hw > 4) {
          ctx.fillStyle = '#FCD34D';
          ctx.fillRect(px - hw, baseY - h + row, Math.max(1, hw - 1), 1);
        }
      }
    }
    // Midground desert mesa dunes & saguaro cacti (0.45x parallax)
    const mCam = Math.floor(camX * 0.45);
    const mSpan = 128;
    for (let i = Math.floor((mCam - 80) / mSpan); i <= Math.ceil((mCam + viewport.w + 80) / mSpan); i++) {
      const mx = i * mSpan - mCam;
      ctx.fillStyle = '#B45309';
      ctx.fillRect(mx, 174, 68, 18); ctx.fillRect(mx + 8, 166, 52, 8);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(mx + 8, 166, 52, 2);
      // Pixel saguaro cactus
      const cx = mx + 92;
      ctx.fillStyle = '#065F46';
      ctx.fillRect(cx, 160, 6, 32);
      ctx.fillRect(cx - 6, 168, 6, 4); ctx.fillRect(cx - 6, 162, 4, 8);
      ctx.fillRect(cx + 6, 172, 6, 4); ctx.fillRect(cx + 8, 165, 4, 9);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(cx + 1, 161, 2, 30);
    }
    // Drifting desert sand dust motes
    ctx.fillStyle = 'rgba(254, 243, 199, 0.55)';
    for (let k = 0; k < 14; k++) {
      const sx = (((k * 43) - Math.floor(game.tick * (24 + (k % 3) * 10) + camX * 0.6)) % viewport.w + viewport.w) % viewport.w;
      const sy = 44 + ((k * 31) % 140);
      ctx.fillRect(sx, sy, 3, 1);
    }
    return;
  }

  // 👻 GHOST HOUSE BIOME: Haunted purple-indigo wainscot halls, arched moonlit windows, curtains & flickering candelabra!
  if (theme === 'ghost') {
    const bgOff = Math.floor(camX * 0.32);
    // Vertical haunted wood plank paneling
    ctx.fillStyle = '#1E1333';
    ctx.fillRect(0, 16, viewport.w, 192);
    ctx.fillStyle = '#120A22';
    for (let x = -(bgOff % 16); x < viewport.w; x += 16) ctx.fillRect(x, 16, 1, 192);
    // Horizontal chair rail molding
    ctx.fillStyle = '#3B285E'; ctx.fillRect(0, 140, viewport.w, 4);
    ctx.fillStyle = '#0D0718'; ctx.fillRect(0, 144, viewport.w, 2);
    // Arched gothic windows with moonbeams & tattered crimson drapes (0.45x parallax)
    const wCam = Math.floor(camX * 0.45);
    const bayW = 118;
    for (let b = Math.floor((wCam - 60) / bayW); b <= Math.ceil((wCam + viewport.w + 60) / bayW); b++) {
      const wx = b * bayW - wCam;
      // Arched window pane
      ctx.fillStyle = '#0B0616'; ctx.fillRect(wx + 24, 42, 36, 62); ctx.fillRect(wx + 28, 36, 28, 6);
      ctx.fillStyle = '#312E81'; ctx.fillRect(wx + 26, 44, 32, 56); ctx.fillRect(wx + 30, 38, 24, 6);
      ctx.fillStyle = '#6366F1'; ctx.fillRect(wx + 30, 42, 12, 12); // Distant moon glow in pane
      ctx.fillStyle = '#E0E7FF'; ctx.fillRect(wx + 32, 44, 6, 6);
      // Window mullions
      ctx.fillStyle = '#0D0718';
      ctx.fillRect(wx + 41, 38, 2, 62); ctx.fillRect(wx + 26, 68, 32, 2);
      // Tattered crimson curtains
      ctx.fillStyle = '#7F1D1D';
      ctx.fillRect(wx + 20, 40, 8, 56); ctx.fillRect(wx + 56, 40, 8, 56);
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(wx + 22, 42, 3, 48); ctx.fillRect(wx + 58, 42, 3, 48);
      // Flickering haunted wall sconce candelabra with cached violet/amber halo
      const cx = wx + 90, cy = 84;
      const fl = Math.floor(game.tick * 8 + b) % 2;
      const glow = getCachedGlow(fl ? 'gh_gl_1' : 'gh_gl_0', 22, [
        [0, fl ? 'rgba(251, 191, 36, 0.34)' : 'rgba(167, 139, 250, 0.28)'],
        [1, 'rgba(139, 92, 246, 0)'],
      ]);
      ctx.drawImage(glow, cx - 22, cy - 22);
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(cx - 5, cy + 4, 10, 2); ctx.fillRect(cx - 1, cy + 4, 2, 8);
      ctx.fillStyle = '#FEF3C7'; ctx.fillRect(cx - 5, cy, 2, 4); ctx.fillRect(cx + 3, cy, 2, 4);
      ctx.fillStyle = fl ? '#FDE047' : '#FB923C';
      ctx.fillRect(cx - 5, cy - 3, 2, 3); ctx.fillRect(cx + 3, cy - 3, 2, 3);
    }
    return;
  }

  // ⚓ SKY AIRSHIP BIOME: Stormy sunset cloud sea, distant Koopa fleet ships, wooden masts & spinning propellers!
  if (theme === 'airship') {
    // Distant silhouetted Koopa airships cruising in the sunset clouds (0.18x parallax)
    const sCam = Math.floor(camX * 0.18);
    const span = 180;
    for (let i = Math.floor((sCam - 90) / span); i <= Math.ceil((sCam + viewport.w + 90) / span); i++) {
      const sx = i * span - sCam;
      const sy = 56 + ((Math.abs(i) * 19) % 30) + Math.round(Math.sin(game.tick * 1.8 + i) * 2);
      ctx.fillStyle = '#2E1A36';
      ctx.fillRect(sx, sy + 12, 46, 12); ctx.fillRect(sx + 6, sy + 24, 34, 5);
      ctx.fillRect(sx + 20, sy - 6, 3, 18); // Mast
      ctx.fillStyle = '#7C2D12';
      ctx.fillRect(sx + 23, sy - 4, 14, 7); // Sail pennant
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(sx + 8, sy + 16, 4, 3); ctx.fillRect(sx + 20, sy + 16, 4, 3); ctx.fillRect(sx + 32, sy + 16, 4, 3);
    }
    // Lower billowing amber-lit storm cloud deck (0.35x parallax)
    const cCam = Math.floor(camX * 0.35);
    for (let x = -((cCam) % 64) - 64; x < viewport.w + 64; x += 64) {
      ctx.fillStyle = '#FDBA74'; ctx.fillRect(x + 8, 174, 48, 8); ctx.fillRect(x + 16, 168, 32, 6);
      ctx.fillStyle = '#C2410C'; ctx.fillRect(x, 182, 64, 42);
      ctx.fillStyle = '#7C2D12'; ctx.fillRect(x, 196, 64, 28);
    }
    // Tall timber airship masts, rigging ropes & spinning rear propeller accents (0.55x parallax)
    const mCam = Math.floor(camX * 0.55);
    const mSpan = 144;
    for (let i = Math.floor((mCam - 60) / mSpan); i <= Math.ceil((mCam + viewport.w + 60) / mSpan); i++) {
      const mx = i * mSpan - mCam;
      ctx.fillStyle = '#271204'; ctx.fillRect(mx + 40, 22, 10, 170);
      ctx.fillStyle = '#78350F'; ctx.fillRect(mx + 41, 22, 8, 170);
      ctx.fillStyle = '#B45309'; ctx.fillRect(mx + 42, 22, 2, 170);
      // Crossbeam yardarm & Koopa red pennant
      ctx.fillStyle = '#451A03'; ctx.fillRect(mx + 14, 48, 62, 5);
      const flap = Math.floor(game.tick * 8 + i) % 2;
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(mx + 50, 24, 22, 9);
      ctx.fillRect(mx + 72, 25 + flap, 10, 6);
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(mx + 56, 26, 5, 5);
      // Spinning ship propeller
      const spinH = (Math.floor(game.tick * 24 + i) % 2 === 0) ? 18 : 6;
      ctx.fillStyle = '#D97706';
      ctx.fillRect(mx + 96, 152 - Math.floor(spinH / 2), 4, spinH);
      ctx.fillStyle = '#1C1917'; ctx.fillRect(mx + 92, 150, 5, 4);
    }
    return;
  }

  // 🌋 VOLCANIC DARK LAND BIOME: Jagged obsidian volcanoes with glowing magma veins & rising embers!
  if (theme === 'volcano') {
    const vCam = Math.floor(camX * 0.25);
    const span = 156;
    for (let i = Math.floor((vCam - 100) / span); i <= Math.ceil((vCam + viewport.w + 100) / span); i++) {
      const vx = i * span - vCam;
      const vh = (Math.abs(i) % 2 === 0) ? 92 : 68;
      const baseY = 196;
      // Volcanic crater glow behind peak
      const cGlow = getCachedGlow('volc_pk', 34, [
        [0, 'rgba(251, 146, 60, 0.45)'], [0.5, 'rgba(220, 38, 38, 0.2)'], [1, 'rgba(185, 28, 28, 0)'],
      ]);
      ctx.drawImage(cGlow, vx - 34, baseY - vh - 24);
      for (let row = 0; row < vh; row += 3) {
        const hw = 10 + Math.floor((row / vh) * (vh * 0.85));
        ctx.fillStyle = '#1F0C10';
        ctx.fillRect(vx - hw, baseY - vh + row, hw * 2, 3);
        ctx.fillStyle = '#381318';
        ctx.fillRect(vx - hw, baseY - vh + row, Math.max(2, Math.floor(hw * 0.3)), 3);
      }
      // Glowing molten lava river trickling down volcano flank
      const pulse = Math.floor(game.tick * 6 + i) % 2;
      ctx.fillStyle = pulse ? '#F97316' : '#EF4444';
      ctx.fillRect(vx - 4, baseY - vh, 8, 5);
      for (let s = 5; s < vh; s += 8) {
        const sx = vx + Math.round(Math.sin(s * 0.14 + i) * 6);
        ctx.fillRect(sx - 1, baseY - vh + s, 3, 8);
      }
    }
    // Lower molten magma haze
    ctx.fillStyle = 'rgba(234, 88, 12, 0.18)';
    ctx.fillRect(0, 172, viewport.w, 52);
    // Rising glowing ash embers
    for (let k = 0; k < 18; k++) {
      const ex = (((k * 37) - Math.floor(camX * 0.55) + Math.round(Math.sin(game.tick * 2 + k) * 6)) % viewport.w + viewport.w) % viewport.w;
      const ey = (VIEW_H - ((Math.floor(game.tick * (22 + (k % 4) * 8) + k * 29)) % VIEW_H));
      ctx.fillStyle = (k % 3 === 0) ? '#FEF08A' : '#FB923C';
      ctx.fillRect(ex, ey, 2, 2);
    }
    return;
  }

  // Underground & Coin Bonus Rooms: atmospheric dark-teal subterranean cavern with rock walls, stalactites, distant arches & crystal glints!
  if (theme === 'underground') {
    // 1. Subtle recessed dark-teal cavern stone courses (0.3x parallax)
    const bgOff = Math.floor(camX * 0.3);
    const courseH = 16, blockW = 28;
    ctx.fillStyle = '#091824';
    ctx.fillRect(0, 24, viewport.w, 184);
    ctx.fillStyle = '#040C14';
    for (let row = 0; row < 12; row++) {
      const ry = 24 + row * courseH;
      ctx.fillRect(0, ry, viewport.w, 1);
      const stag = (row % 2) * 14;
      const startX = -((bgOff + stag) % blockW);
      for (let bx = startX; bx < viewport.w; bx += blockW) {
        ctx.fillRect(bx, ry, 1, courseH);
        if (((Math.floor((bx + bgOff + stag) / blockW) + row * 5) & 3) === 0) {
          ctx.fillStyle = '#06121C';
          ctx.fillRect(bx + 1, ry + 1, blockW - 1, courseH - 1);
          ctx.fillStyle = '#040C14';
        }
      }
    }
    // 2. Distant subterranean arched rock pillars & hanging stalactites (0.48x parallax)
    const pCam = Math.floor(camX * 0.48);
    const bayW = 112;
    const firstBay = Math.floor((pCam - 64) / bayW);
    const lastBay = Math.ceil((pCam + viewport.w + 64) / bayW);
    for (let b = firstBay; b <= lastBay; b++) {
      const px = b * bayW - pCam;
      // Recessed teal rock support column
      ctx.fillStyle = '#050F18'; ctx.fillRect(px - 1, 24, 20, 184);
      ctx.fillStyle = '#0E2434'; ctx.fillRect(px, 24, 18, 184);
      ctx.fillStyle = '#173A52'; ctx.fillRect(px + 1, 24, 3, 184);
      ctx.fillStyle = '#0A1A26'; ctx.fillRect(px + 14, 24, 4, 184);
      // Stepped rocky cavern arch spanning across top of bay
      ctx.fillStyle = '#0C1F2E';
      ctx.fillRect(px + 18, 24, bayW - 18, 10);
      ctx.fillRect(px + 18, 34, 14, 8);
      ctx.fillRect(px + bayW - 14, 34, 14, 8);
      ctx.fillRect(px + 18, 42, 6, 6);
      ctx.fillRect(px + bayW - 6, 42, 6, 6);
      // Crisp pixel-art hanging stalactites
      const st1 = px + 44, st2 = px + 78;
      ctx.fillStyle = '#143146';
      ctx.fillRect(st1, 32, 10, 5); ctx.fillRect(st1 + 2, 37, 6, 6); ctx.fillRect(st1 + 4, 43, 2, 5);
      ctx.fillStyle = '#1E4A66';
      ctx.fillRect(st1 + 1, 33, 2, 4); ctx.fillRect(st1 + 3, 37, 1, 5);
      ctx.fillStyle = '#143146';
      ctx.fillRect(st2, 32, 8, 4); ctx.fillRect(st2 + 2, 36, 4, 5); ctx.fillRect(st2 + 3, 41, 2, 4);
      // Subtle glowing cyan-emerald cavern crystal glint embedded in rock wall
      const crX = px + 62, crY = 92 + ((Math.abs(b) * 29) % 44);
      const pulse = ((Math.floor(game.tick * 3) + Math.abs(b)) % 4) === 0;
      const cGlow = getCachedGlow(pulse ? 'ug_cr_hi' : 'ug_cr_lo', 12, [
        [0, pulse ? 'rgba(125, 211, 252, 0.24)' : 'rgba(56, 189, 248, 0.14)'],
        [1, 'rgba(56, 189, 248, 0)'],
      ]);
      ctx.drawImage(cGlow, crX - 11, crY - 11);
      ctx.fillStyle = '#0E7490';
      ctx.fillRect(crX - 1, crY, 4, 5); ctx.fillRect(crX, crY - 2, 2, 2);
      ctx.fillStyle = pulse ? '#E0F2FE' : '#38BDF8';
      ctx.fillRect(crX, crY, 2, 3);
    }
    return;
  }

  // Underwater Reef (2-2, 7-2, 5-2/6-2 water bonus & 8-4 flooded castle): depth gradient, sunbeams, kelp, coral & submerged castle!
  if (theme === 'underwater') {
    const isWaterCastle = !!(area && area.isWaterCastle);
    if (!isWaterCastle) {
      // 1. Soft shimmering diagonal ocean sunbeams slanting from top surface
      const beamOff = Math.floor(camX * 0.25);
      const beamSway = Math.sin(game.tick * 1.4) * 6;
      const uwWide = getCachedBeam('uw_beam_w', 26, 184, 42, [
        [0, 'rgba(155, 232, 255, 0.14)'], [0.65, 'rgba(96, 195, 255, 0.05)'], [1, 'rgba(56, 160, 255, 0)'],
      ]);
      const uwThin = getCachedBeam('uw_beam_t', 16, 184, 42, [
        [0, 'rgba(155, 232, 255, 0.14)'], [0.65, 'rgba(96, 195, 255, 0.05)'], [1, 'rgba(56, 160, 255, 0)'],
      ]);
      for (let i = 0; i < 6; i++) {
        const bx = Math.floor(((i * 88 - beamOff) % (viewport.w + 96) + (viewport.w + 96)) % (viewport.w + 96) - 48 + beamSway);
        ctx.drawImage((i % 2 === 0) ? uwWide : uwThin, bx, 12);
      }

      // 2. Distant deep-sea ocean floor reef silhouette ridges (0.28x parallax)
      const rCam = Math.floor(camX * 0.28);
      const segW = 96;
      const rStart = Math.floor((rCam - 48) / segW);
      const rEnd = Math.ceil((rCam + viewport.w + 48) / segW);
      for (let s = rStart; s <= rEnd; s++) {
        const rx = s * segW - rCam;
        const h1 = 36 + ((Math.abs(s * 17) % 3) * 10);
        ctx.fillStyle = '#0C257C';
        ctx.fillRect(rx, 196 - h1, 56, h1 + 12);
        ctx.fillRect(rx + 8, 196 - h1 - 8, 40, 8);
        ctx.fillRect(rx + 16, 196 - h1 - 14, 24, 6);
        ctx.fillStyle = '#13349C';
        ctx.fillRect(rx + 16, 196 - h1 - 14, 24, 2);
        ctx.fillRect(rx + 48, 196 - 24, 48, 36);
        ctx.fillRect(rx + 56, 196 - 32, 32, 8);
      }

      // 3. Animated 1985 NES scalloped ocean surface wave strip along top (y = 0..14)
      const waveShift = Math.floor(game.tick * 14) % 16;
      ctx.fillStyle = '#001488'; ctx.fillRect(0, 0, viewport.w, 8);
      ctx.fillStyle = '#0C24B8'; ctx.fillRect(0, 8, viewport.w, 4);
      for (let wx = -16; wx < viewport.w + 16; wx += 16) {
        const sx = wx - waveShift;
        ctx.fillStyle = '#2498F8';
        ctx.fillRect(sx, 7, 12, 3);
        ctx.fillRect(sx + 2, 6, 8, 2);
        ctx.fillStyle = '#88E0FF';
        ctx.fillRect(sx + 2, 6, 7, 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(sx + 3, 6, 4, 1);
        ctx.fillStyle = '#1E64EE';
        ctx.fillRect(sx + 11, 9, 5, 3);
      }
      // 4. World-anchored pixel-art swaying seaweed/kelp vines & hollow seafloor bubbles!
      const groundY = 12 * TILE;
      const firstCol = Math.max(0, Math.floor(camX / (TILE * 5)) * 5);
      const swayPhase = Math.floor(game.tick * 2.2) % 2;
      for (let c = firstCol; c < firstCol + 35; c += 5) {
        if (c >= area.width || !isSolidTile(area.grid[12][c])) continue;
        // Don't draw kelp directly behind a solid coral pillar or brick block at row 11
        if (isSolidTile(area.grid[11][c])) continue;
        const kx = Math.floor(c * TILE - camX);
        if (kx < -20 || kx > viewport.w + 20) continue;
        const tall = (c % 15 === 0) ? 4 : ((c % 10 === 0) ? 3 : 2);
        const flipBase = (c % 10 === 0);
        for (let seg = 0; seg < tall; seg++) {
          const sy = groundY - (seg + 1) * TILE;
          const isTop = seg === tall - 1;
          const alt = ((swayPhase + seg + (c % 2)) % 2) === 0;
          if (isTop) {
            dm('kelp_top', SPR_KELP_TOP, PAL_KELP, kx, sy, alt ? flipBase : !flipBase, false);
          } else {
            const spr = alt ? SPR_KELP_SEG_A : SPR_KELP_SEG_B;
            dm(alt ? 'kelp_seg_a' : 'kelp_seg_b', spr, PAL_KELP, kx, sy, flipBase, false);
          }
        }
        // Gentle rising hollow-ring seafloor air bubble
        if (c % 10 === 0) {
          const bubY = groundY - 12 - ((Math.floor(game.tick * 22 + c * 19)) % (groundY - 28));
          const bubX = kx + 7 + Math.round(Math.sin(game.tick * 2.8 + c) * 3);
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(bubX - 1, bubY - 1, 4, 1);
          ctx.fillRect(bubX - 1, bubY + 2, 4, 1);
          ctx.fillRect(bubX - 1, bubY - 1, 1, 4);
          ctx.fillRect(bubX + 2, bubY - 1, 1, 4);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(bubX, bubY, 1, 1);
        }
      }
    } else {
      // World 8-4 Flooded Castle: submerged stone courses, sunken gothic columns, barred underwater arches & rising bubbles!
      const bgOff = Math.floor(camX * 0.35);
      ctx.fillStyle = '#09193D';
      for (let row = 0; row < 12; row++) {
        const ry = 16 + row * 16;
        ctx.fillRect(0, ry, viewport.w, 1);
        const stag = (row % 2) * 16;
        for (let bx = -((bgOff + stag) % 32); bx < viewport.w; bx += 32) ctx.fillRect(bx, ry, 1, 16);
      }
      const pCam = Math.floor(camX * 0.5);
      const bayW = 128;
      const firstBay = Math.floor((pCam - 64) / bayW);
      const lastBay = Math.ceil((pCam + viewport.w + 64) / bayW);
      for (let b = firstBay; b <= lastBay; b++) {
        const px = b * bayW - pCam;
        // Flooded stone pillar
        ctx.fillStyle = '#0E2454'; ctx.fillRect(px, 16, 20, 176);
        ctx.fillStyle = '#183A7A'; ctx.fillRect(px + 1, 16, 3, 176);
        ctx.fillStyle = '#081534'; ctx.fillRect(px + 16, 16, 4, 176);
        // Flooded arched window with iron bars
        const wx = px + 54;
        ctx.fillStyle = '#132D66';
        ctx.fillRect(wx - 2, 44, 24, 42); ctx.fillRect(wx + 2, 40, 16, 4);
        ctx.fillStyle = '#061130';
        ctx.fillRect(wx + 2, 46, 16, 36); ctx.fillRect(wx + 5, 42, 10, 4);
        ctx.fillStyle = '#1D428A';
        ctx.fillRect(wx + 7, 44, 2, 38); ctx.fillRect(wx + 12, 44, 2, 38);
        // Rising submerged bubbles
        const bubY = 12 * TILE - 14 - ((Math.floor(game.tick * 20 + Math.abs(b) * 37)) % 148);
        const bubX = wx + 8 + Math.round(Math.sin(game.tick * 2.5 + b) * 3);
        ctx.fillStyle = '#7DD3FC';
        ctx.fillRect(bubX, bubY, 3, 1); ctx.fillRect(bubX, bubY + 2, 3, 1);
        ctx.fillRect(bubX, bubY, 1, 3); ctx.fillRect(bubX + 2, bubY, 1, 3);
      }
    }
    return;
  }

  // Castle: moody NES/16-bit Bowser's Fortress hall (recessed stone courses, full-height Gothic pillars, barred windows, flickering torches & lava underglow)
  if (theme === 'castle') {
    // 1. Subtle parallax recessed fortress stone wall courses
    const bgOff = Math.floor(camX * 0.35);
    const courseH = 16, blockW = 32;
    ctx.fillStyle = '#11141F';
    ctx.fillRect(0, 32, viewport.w, 176);
    ctx.fillStyle = '#090B12';
    for (let row = 0; row < 11; row++) {
      const ry = 32 + row * courseH;
      ctx.fillRect(0, ry, viewport.w, 1);
      const stag = (row % 2) * 16;
      const startX = -((bgOff + stag) % blockW);
      for (let bx = startX; bx < viewport.w; bx += blockW) {
        ctx.fillRect(bx, ry, 1, courseH);
        // Subtle darker recessed stone variation
        if (((Math.floor((bx + bgOff + stag) / blockW) + row * 3) & 3) === 0) {
          ctx.fillStyle = '#0D1019';
          ctx.fillRect(bx + 1, ry + 1, blockW - 1, courseH - 1);
          ctx.fillStyle = '#090B12';
        }
      }
    }

    // 2. Smooth molten lava atmospheric underglow rising from the lower fortress pit
    ctx.fillStyle = getCachedVGradient(ctx, 'castle_lava_glow', 138, 214, [
      [0, 'rgba(180, 26, 0, 0)'], [0.55, 'rgba(205, 38, 0, 0.13)'], [1, 'rgba(245, 76, 0, 0.28)'],
    ]);
    ctx.fillRect(0, 138, viewport.w, 76);

    // 3. Full-height Gothic stone pillars, barred arched windows & flickering wall sconces (0.5x parallax)
    const pCam = Math.floor(camX * 0.5);
    const bayW = 128; // 8 tiles per fortress bay
    const firstBay = Math.floor((pCam - 64) / bayW);
    const lastBay = Math.ceil((pCam + viewport.w + 64) / bayW);
    const flameF = Math.floor(game.tick * 9) % 3;

    for (let b = firstBay; b <= lastBay; b++) {
      const px = b * bayW - pCam;

      // Full-height fluted stone pillar (ceiling y=32 down to y=208)
      ctx.fillStyle = '#08090F'; ctx.fillRect(px - 1, 32, 24, 176);
      ctx.fillStyle = '#1B1F2E'; ctx.fillRect(px, 32, 22, 176);
      ctx.fillStyle = '#2A3044'; ctx.fillRect(px + 1, 32, 3, 176);
      ctx.fillStyle = '#141724'; ctx.fillRect(px + 17, 32, 4, 176);
      // Pillar flutes & horizontal stone band joints
      ctx.fillStyle = '#121520';
      ctx.fillRect(px + 7, 40, 2, 160);
      ctx.fillRect(px + 13, 40, 2, 160);
      // Stone capital at top under ceiling
      ctx.fillStyle = '#2E344A'; ctx.fillRect(px - 3, 32, 28, 4);
      ctx.fillStyle = '#1E2334'; ctx.fillRect(px - 2, 36, 26, 4);
      ctx.fillStyle = '#090B12'; ctx.fillRect(px - 3, 40, 28, 1);

      // Gothic arched barred fortress window centered in bay
      const wx = px + 56;
      // Recessed stone arch frame
      ctx.fillStyle = '#08090F';
      ctx.fillRect(wx - 3, 48, 28, 46);
      ctx.fillRect(wx - 1, 44, 24, 4);
      ctx.fillRect(wx + 3, 41, 16, 3);
      ctx.fillStyle = '#252A3D';
      ctx.fillRect(wx - 2, 49, 26, 44);
      ctx.fillRect(wx, 45, 22, 4);
      ctx.fillRect(wx + 4, 42, 14, 3);
      ctx.fillStyle = '#363D56';
      ctx.fillRect(wx - 2, 49, 2, 43);
      ctx.fillRect(wx + 4, 42, 14, 1);
      // Stormy twilight-crimson sky inside arched opening
      ctx.fillStyle = '#1B0E26';
      ctx.fillRect(wx + 6, 45, 10, 3);
      ctx.fillRect(wx + 3, 48, 16, 4);
      ctx.fillRect(wx + 2, 52, 18, 20);
      ctx.fillStyle = '#321426';
      ctx.fillRect(wx + 2, 72, 18, 12);
      ctx.fillStyle = '#4B1922';
      ctx.fillRect(wx + 2, 84, 18, 6);
      // Crisp wrought-iron window bars + stone sill
      ctx.fillStyle = '#090B12';
      ctx.fillRect(wx + 7, 46, 2, 44);
      ctx.fillRect(wx + 13, 46, 2, 44);
      ctx.fillRect(wx + 2, 62, 18, 2);
      ctx.fillRect(wx + 2, 76, 18, 2);
      ctx.fillStyle = '#363D56';
      ctx.fillRect(wx - 4, 90, 30, 3);
      ctx.fillStyle = '#181C28';
      ctx.fillRect(wx - 4, 93, 30, 2);

      // Flickering pixel-art Wall Torch sconce on every pillar!
      const tx = px + 8, ty = 86;
      const glowR = flameF === 1 ? 26 : 23;
      const tGlow = getCachedGlow(flameF === 1 ? 'torch_hi' : 'torch_lo', glowR, [
        [0, 'rgba(255, 188, 60, 0.28)'], [0.45, 'rgba(255, 108, 20, 0.12)'], [1, 'rgba(255, 80, 0, 0)'],
      ]);
      ctx.drawImage(tGlow, tx + 3 - glowR, ty - 3 - glowR);
      // Iron wall bracket & torch cup
      ctx.fillStyle = '#08090F';
      ctx.fillRect(tx, ty, 6, 4);
      ctx.fillRect(tx + 1, ty + 4, 4, 7);
      ctx.fillStyle = '#52586A';
      ctx.fillRect(tx + 1, ty + 1, 4, 2);
      ctx.fillRect(tx + 2, ty + 4, 2, 6);
      ctx.fillStyle = '#8C94AA';
      ctx.fillRect(tx + 1, ty + 1, 2, 1);
      // Animated 3-frame pixel torch flame
      const fShift = flameF === 0 ? 0 : (flameF === 1 ? -1 : 1);
      ctx.fillStyle = '#D82800';
      ctx.fillRect(tx, ty - 5, 6, 5);
      ctx.fillRect(tx + 1 + fShift, ty - 8, 4, 3);
      ctx.fillStyle = '#FC7418';
      ctx.fillRect(tx + 1, ty - 4, 4, 4);
      ctx.fillRect(tx + 2 + fShift, ty - 7, 2, 3);
      ctx.fillStyle = '#FCBC3C';
      ctx.fillRect(tx + 2, ty - 3, 2, 3);
      if (flameF !== 2) {
        ctx.fillStyle = '#FFF4B8';
        ctx.fillRect(tx + 2, ty - 2, 2, 1);
      }
    }

    // 4. Slow rising molten heat embers drifting up from below
    for (let i = 0; i < 14; i++) {
      const ex = ((i * 47 + Math.floor(Math.sin(game.tick * 1.6 + i) * 7) - Math.floor(camX * 0.65)) % (viewport.w + 16) + (viewport.w + 16)) % (viewport.w + 16) - 8;
      const ey = 204 - ((i * 23 + Math.floor(game.tick * (14 + (i % 3) * 6))) % 96);
      ctx.fillStyle = (i % 3 === 0) ? '#FCBC3C' : ((i % 2 === 0) ? '#FC7418' : '#D82800');
      ctx.fillRect(ex, ey, (i % 4 === 0) ? 2 : 1, (i % 4 === 0) ? 2 : 1);
    }
    return;
  }

  const isNight = theme === 'night';
  const isSnow = theme === 'snow';
  const scMode = isNight ? 'night' : (isSnow ? 'snow' : 'day');
  if (isNight) {
    // 1. Crisp twinkling NES pixel stars
    const pStar = Math.floor(camX * 0.16);
    for (let i = 0; i < 32; i++) {
      const sx = ((i * 53 + 17 - pStar) % (viewport.w + 24) + (viewport.w + 24)) % (viewport.w + 24) - 12;
      const sy = 8 + ((i * 37) % 108);
      const twinkle = ((Math.floor(game.tick * 3) + i) % 5) === 0;
      ctx.fillStyle = twinkle ? '#93C5FD' : '#FFFFFF';
      ctx.fillRect(sx, sy, twinkle ? 1 : 2, twinkle ? 1 : 2);
    }
    // 2. Pixel-art Crescent Moon with soft lunar halo (slow parallax)
    const mx = viewport.w - 64 - Math.floor((camX * 0.05) % 48), my = 38;
    const mGlow = getCachedGlow('moon_halo', 36, [
      [0, 'rgba(220, 238, 255, 0.24)'], [0.5, 'rgba(147, 197, 253, 0.08)'], [1, 'rgba(147, 197, 253, 0)'],
    ]);
    ctx.drawImage(mGlow, mx - 36, my - 36);
    ctx.fillStyle = '#FEF9C3';
    ctx.fillRect(mx - 6, my - 8, 12, 16);
    ctx.fillRect(mx - 8, my - 5, 16, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(mx - 7, my - 4, 4, 8);
    ctx.fillStyle = '#070E26'; // Crescent cutout matching night sky
    ctx.fillRect(mx - 1, my - 7, 9, 13);
    ctx.fillRect(mx - 3, my - 4, 9, 7);
    // 3. Distant dark-indigo moonlit rolling silhouette hills (0.24x parallax)
    const nCam = Math.floor(camX * 0.24);
    const hW = 112;
    for (let b = Math.floor((nCam - 48) / hW); b <= Math.ceil((nCam + viewport.w + 48) / hW); b++) {
      const hx = b * hW - nCam;
      const hh = 36 + ((Math.abs(b * 13) % 3) * 10);
      ctx.fillStyle = '#0D1E48';
      ctx.fillRect(hx + 6, 192 - hh, 74, hh + 36);
      ctx.fillRect(hx + 16, 192 - hh - 10, 54, 10);
      ctx.fillRect(hx + 28, 192 - hh - 16, 30, 6);
      ctx.fillStyle = '#18346E';
      ctx.fillRect(hx + 28, 192 - hh - 16, 30, 2);
      ctx.fillRect(hx + 16, 192 - hh - 10, 12, 2);
      ctx.fillStyle = '#112656';
      ctx.fillRect(hx + 62, 192 - 26, 56, 62);
      ctx.fillRect(hx + 72, 192 - 34, 36, 8);
    }
    // 4. Subtle moonlit river surface at very bottom of bridge chasm
    ctx.fillStyle = '#0B2466'; ctx.fillRect(0, VIEW_H - 12, viewport.w, 12);
    const wOff = Math.floor(game.tick * 16) % 16;
    for (let wx = -16; wx < viewport.w + 16; wx += 16) {
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(wx - wOff, VIEW_H - 12, 8, 2);
    }
  } else if (isSnow) {
    // 1. Distant crisp snow-capped alpine mountain peaks (0.22x parallax)
    const sCam = Math.floor(camX * 0.22);
    const mW = 128;
    for (let b = Math.floor((sCam - 64) / mW); b <= Math.ceil((sCam + viewport.w + 64) / mW); b++) {
      const mx = b * mW - sCam;
      const mh = 54 + ((Math.abs(b * 11) % 3) * 12);
      const baseY = 196;
      // Stepped pixel mountain silhouette
      for (let step = 0; step < mh; step += 4) {
        const halfW = Math.floor(((step + 4) / mh) * 44);
        const yy = baseY - mh + step;
        ctx.fillStyle = step < 18 ? '#F0F9FF' : '#5882B8';
        ctx.fillRect(mx + 44 - halfW, yy, halfW * 2, 4);
        ctx.fillStyle = step < 18 ? '#BAE6FD' : '#43699B';
        ctx.fillRect(mx + 44, yy, halfW, 4);
      }
      ctx.fillStyle = '#4B74A8';
      ctx.fillRect(mx, baseY, mW, VIEW_H - baseY);
      // Secondary smaller peak in gap
      const mh2 = 34 + ((Math.abs(b * 7) % 2) * 10);
      for (let step = 0; step < mh2; step += 4) {
        const halfW = Math.floor(((step + 4) / mh2) * 30);
        const yy = baseY - mh2 + step;
        ctx.fillStyle = step < 12 ? '#E8F6FF' : '#6893C6';
        ctx.fillRect(mx + 100 - halfW, yy, halfW * 2, 4);
        ctx.fillStyle = step < 12 ? '#BAE6FD' : '#527AB0';
        ctx.fillRect(mx + 100, yy, halfW, 4);
      }
    }
    // 2. Crisp drifting NES winter snowfall
    for (let i = 0; i < 26; i++) {
      const sx = ((i * 61 + Math.floor(Math.sin(game.tick + i) * 6) - Math.floor(camX * 0.35 + game.tick * 12)) % (viewport.w + 24) + (viewport.w + 24)) % (viewport.w + 24) - 12;
      const sy = (i * 29 + Math.floor(game.tick * (22 + (i % 3) * 8))) % (VIEW_H - 16);
      ctx.fillStyle = (i % 3 === 0) ? '#E0F2FE' : '#FFFFFF';
      ctx.fillRect(sx, sy, 2, 2);
    }
  } else if (theme === 'overworld') {
    // Distant All-Stars pastel blue-green mountain ridges (0.22x parallax) behind classic NES scenery
    const oCam = Math.floor(camX * 0.22);
    const mW = 144;
    for (let b = Math.floor((oCam - 64) / mW); b <= Math.ceil((oCam + viewport.w + 64) / mW); b++) {
      const mx = b * mW - oCam;
      const mh = 36 + ((Math.abs(b * 19) % 3) * 10);
      ctx.fillStyle = '#4E8AE0';
      ctx.fillRect(mx + 8, 192 - mh, 86, mh + 48);
      ctx.fillRect(mx + 20, 192 - mh - 10, 62, 10);
      ctx.fillRect(mx + 34, 192 - mh - 16, 34, 6);
      ctx.fillStyle = '#78B4FF';
      ctx.fillRect(mx + 34, 192 - mh - 16, 34, 2);
      ctx.fillRect(mx + 20, 192 - mh - 10, 14, 2);
      ctx.fillStyle = '#5D98EB';
      ctx.fillRect(mx + 76, 192 - 24, 72, 72);
      ctx.fillRect(mx + 88, 192 - 32, 48, 8);
      ctx.fillStyle = '#84C0FF';
      ctx.fillRect(mx + 88, 192 - 32, 48, 2);
    }
  } else if (theme === 'sky' || theme === 'mushroom') {
    // High-altitude misty valley peaks + sunlit sea of clouds far below treetops & giant mushrooms!
    const sCam = Math.floor(camX * 0.18);
    const segW = 112;
    for (let b = Math.floor((sCam - 48) / segW); b <= Math.ceil((sCam + viewport.w + 48) / segW); b++) {
      const sx = b * segW - sCam;
      const ph = 32 + ((Math.abs(b * 13) % 3) * 10);
      ctx.fillStyle = '#6FAEF4';
      ctx.fillRect(sx + 10, 196 - ph, 70, ph + 44);
      ctx.fillRect(sx + 22, 196 - ph - 10, 46, 10);
      ctx.fillStyle = '#99CEFF';
      ctx.fillRect(sx + 22, 196 - ph - 10, 46, 2);
    }
    // Billowing white horizon cloud sea at the bottom of the sky
    const cCam = Math.floor(camX * 0.28);
    for (let b = Math.floor((cCam - 48) / 64); b <= Math.ceil((cCam + viewport.w + 48) / 64); b++) {
      const cx = b * 64 - cCam;
      const cy = 204 + ((Math.abs(b * 7) % 2) * 4);
      ctx.fillStyle = '#E8F5FF';
      ctx.fillRect(cx + 8, cy - 8, 44, 44);
      ctx.fillRect(cx + 16, cy - 14, 28, 8);
      ctx.fillRect(cx - 6, cy, 76, 40);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx + 16, cy - 14, 28, 3);
      ctx.fillRect(cx + 8, cy - 8, 12, 3);
      ctx.fillStyle = '#B8DEFF';
      ctx.fillRect(cx - 6, cy + 16, 76, 24);
    }
  } else if (theme === 'cloud') {
    // Cloud Heaven: soft diagonal golden sunbeams + lush radiant cloud sea below the Riding Cloud Lift!
    const sunBeam = getCachedBeam('cloud_sunbeam', 28, 184, 54, [
      [0, 'rgba(255, 250, 210, 0.16)'], [1, 'rgba(255, 250, 210, 0)'],
    ]);
    for (let i = 0; i < 4; i++) ctx.drawImage(sunBeam, 32 + i * 108, 0);
    const cCam = Math.floor(camX * 0.3);
    for (let b = Math.floor((cCam - 48) / 64); b <= Math.ceil((cCam + viewport.w + 48) / 64); b++) {
      const cx = b * 64 - cCam;
      const cy = 212 + ((Math.abs(b * 5) % 2) * 4);
      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(cx + 6, cy - 8, 48, 36);
      ctx.fillRect(cx + 14, cy - 14, 30, 8);
      ctx.fillRect(cx - 8, cy, 80, 32);
      ctx.fillStyle = '#CFEAFF';
      ctx.fillRect(cx - 8, cy + 12, 80, 20);
    }
  }

  // Sparkling daytime river surface beneath Cheep-Cheep Bridges (2-3, 7-3) so leaping fish splash out of visible water!
  if (area && area.cheepSpawner && !isNight) {
    const wy = VIEW_H - 22;
    ctx.fillStyle = getCachedVGradient(ctx, 'day_river_grad', wy, VIEW_H, [
      [0, '#1E88F0'], [0.5, '#1260CC'], [1, '#093892'],
    ]);
    ctx.fillRect(0, wy + 2, viewport.w, VIEW_H - wy);
    // Animated scrolling scalloped wave crests with bright sunlit foam glints
    const rShift = (Math.floor(game.tick * 18) + Math.floor(camX * 0.6)) % 16;
    for (let wx = -16; wx < viewport.w + 16; wx += 16) {
      const sx = wx - rShift;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(sx, wy + 1, 13, 3);
      ctx.fillRect(sx + 2, wy, 9, 2);
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(sx + 2, wy, 7, 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(sx + 4, wy, 4, 1);
      // Rippling sunlit reflection streaks inside the river body
      ctx.fillStyle = '#60A5FA';
      ctx.fillRect(sx + 3, wy + 8, 6, 1);
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(sx + 9, wy + 14, 5, 1);
    }
  }

  // Overworld, Snow, Sky, Mushroom, Cloud & Night: authentic 1985 NES 48-tile repeating world-anchored scenery!
  const groundY = 12 * TILE;
  const hasGroundSpan = (c0, len) => {
    for (let c = c0; c < c0 + len; c++) {
      if (c < 0 || c >= area.width) return false;
      if (!isSolidTile(area.grid[12][c])) return false;
    }
    return true;
  };

  const startBlock = Math.max(0, Math.floor((camX / TILE - 6) / 48));
  const endBlock   = Math.ceil(((camX + viewport.w) / TILE + 6) / 48);

  for (let b = startBlock; b <= endBlock; b++) {
    const base = b * 48;

    // Classic 1985 NES Cloud Pattern (1-hump, 1-hump, 3-hump, 2-hump across 48 tiles)
    drawNesCloud((base + 8)  * TILE - camX, 2.0 * TILE, 0, isNight);
    drawNesCloud((base + 19) * TILE - camX, 1.0 * TILE, 0, isNight);
    drawNesCloud((base + 27) * TILE - camX, 1.9 * TILE, 2, isNight);
    drawNesCloud((base + 36) * TILE - camX, 1.1 * TILE, 1, isNight);
    if (theme === 'cloud') continue;

    // Classic NES Ground Scenery (only drawn where solid ground exists — never floating over pits!)
    if (theme === 'overworld' || isNight || isSnow) {
      if (hasGroundSpan(base + 0, 5))  drawNesHill((base + 0) * TILE - camX, groundY, true, scMode);
      if (hasGroundSpan(base + 11, 4)) drawNesBush((base + 11) * TILE - camX, groundY, 2, scMode);
      if (hasGroundSpan(base + 16, 3)) drawNesHill((base + 16) * TILE - camX, groundY, false, scMode);
      if (hasGroundSpan(base + 23, 2)) drawNesBush((base + 23) * TILE - camX, groundY, 0, scMode);
      if (hasGroundSpan(base + 41, 3)) drawNesBush((base + 41) * TILE - camX, groundY, 1, scMode);
      if (isSnow) {
        if (hasGroundSpan(base + 6, 1))  drawNesSmallTree((base + 6) * TILE - camX, groundY, true, true);
        if (hasGroundSpan(base + 28, 1)) drawNesSmallTree((base + 28) * TILE - camX, groundY, false, true);
        if (hasGroundSpan(base + 32, 3)) drawNesFence((base + 32) * TILE - camX, groundY, 3);
        if (hasGroundSpan(base + 36, 1)) drawNesSmallTree((base + 36) * TILE - camX, groundY, true, true);
      } else if (game.level && (game.level.id === 5 || isNight)) {
        if (hasGroundSpan(base + 32, 3)) drawNesFence((base + 32) * TILE - camX, groundY, 3);
        if (!isNight && hasGroundSpan(base + 36, 1)) drawNesSmallTree((base + 36) * TILE - camX, groundY, true, false);
      }
      if (isNight && hasGroundSpan(base + 5, 4)) drawNesFence((base + 5) * TILE - camX, groundY, 4);
    } else if (theme === 'sky' || theme === 'mushroom') {
      // World 1-3 & 3-2: Classic wooden picket fences & little green NES trees on ground islands!
      if (hasGroundSpan(base + 2, 4))  drawNesFence((base + 2) * TILE - camX, groundY, 4);
      if (hasGroundSpan(base + 7, 1))  drawNesSmallTree((base + 7) * TILE - camX, groundY, true, false);
      if (hasGroundSpan(base + 11, 3)) drawNesBush((base + 11) * TILE - camX, groundY, 1, 'day');
      if (hasGroundSpan(base + 14, 1)) drawNesSmallTree((base + 14) * TILE - camX, groundY, false, false);
    }
  }
}

function drawTile(ch, x, y, pal, r, c, area, theme) {
  x = Math.floor(x); y = Math.floor(y);
  if (ch === 'q') {
    // Animated swirling SMB3 Desert Quicksand tile (non-solid: sinks Mario slowly, hop to escape!)
    const sw = Math.floor(game.tick * 12) % 16;
    ctx.fillStyle = '#D97706'; ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x, y, TILE, 3);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(x + (sw % 8), y + 1, 5, 1);
    ctx.fillRect(x + ((sw + 6) % 12), y + 6, 4, 1);
    ctx.fillStyle = '#92400E';
    ctx.fillRect(x + ((15 - sw) % 10), y + 4, 6, 2);
    ctx.fillRect(x + ((sw + 3) % 10), y + 10, 6, 2);
    ctx.fillRect(x + ((11 - sw) % 11), y + 14, 5, 1);
    return;
  }
  if (ch === 'G') {
    const snowTop = theme === 'snow' && (!area || r === 0 || area.grid[r - 1][c] !== 'G');
    const desertTop = theme === 'desert' && (!area || r === 0 || area.grid[r - 1][c] !== 'G');
    const mossyTop = (theme === 'jungle' || theme === 'giant') && (!area || r === 0 || area.grid[r - 1][c] !== 'G');
    const topTag = snowTop ? '_top' : (desertTop ? '_dtop' : (mossyTop ? '_mtop' : ''));
    const spr = getCachedTile('tG_' + theme + topTag, (g) => {
      if (theme === 'underwater') {
        // Classic 1985 NES bumpy green coral seabed stone blocks!
        g.fillStyle = '#002810'; g.fillRect(0, 0, TILE, TILE);
        g.fillStyle = '#008840';
        g.fillRect(1, 2, 6, 5); g.fillRect(2, 1, 4, 7);
        g.fillRect(8, 2, 7, 5); g.fillRect(9, 1, 5, 7);
        g.fillRect(1, 9, 8, 6); g.fillRect(2, 8, 6, 7);
        g.fillRect(10, 9, 5, 6); g.fillRect(11, 8, 3, 7);
        g.fillStyle = '#80E860';
        g.fillRect(2, 2, 3, 1); g.fillRect(9, 2, 4, 1);
        g.fillRect(2, 9, 4, 1); g.fillRect(11, 9, 2, 1);
        return;
      }
      if (theme === 'shipwreck') {
        // SMW Sunken Ghost Ship waterlogged barnacle-crusted timber hull planks!
        g.fillStyle = '#04141F'; g.fillRect(0, 0, TILE, TILE);
        g.fillStyle = '#1E4E5F'; g.fillRect(1, 1, 14, 6); g.fillRect(1, 9, 14, 6);
        g.fillStyle = '#2DD4BF'; g.fillRect(1, 1, 14, 1); g.fillRect(1, 9, 14, 1);
        g.fillStyle = '#134E4A'; g.fillRect(5, 2, 3, 4); g.fillRect(10, 10, 4, 4);
        g.fillStyle = '#99F6E4'; g.fillRect(2, 3, 2, 2); g.fillRect(12, 11, 2, 2);
        return;
      }
      if (theme === 'star_road') {
        // SMW Special Star Road luminous indigo crystal blocks with rainbow trim!
        g.fillStyle = '#1E1B4B'; g.fillRect(0, 0, TILE, TILE);
        g.fillStyle = '#4C1D95'; g.fillRect(1, 1, 14, 14);
        g.fillStyle = '#F472B6'; g.fillRect(1, 1, 4, 2);
        g.fillStyle = '#FACC15'; g.fillRect(5, 1, 4, 2);
        g.fillStyle = '#34D399'; g.fillRect(9, 1, 3, 2);
        g.fillStyle = '#38BDF8'; g.fillRect(12, 1, 3, 2);
        g.fillStyle = '#C4B5FD'; g.fillRect(3, 5, 10, 6);
        g.fillStyle = '#6D28D9'; g.fillRect(4, 6, 8, 4);
        g.fillStyle = '#FEF08A'; g.fillRect(7, 7, 2, 2);
        return;
      }
      if (theme === 'airship') {
        // SMB3 riveted wooden airship deck hull planks!
        g.fillStyle = '#271204'; g.fillRect(0, 0, TILE, TILE);
        g.fillStyle = '#92400E'; g.fillRect(1, 1, 14, 6); g.fillRect(1, 9, 14, 6);
        g.fillStyle = '#D97706'; g.fillRect(1, 1, 14, 2); g.fillRect(1, 9, 14, 2);
        g.fillStyle = '#FDE68A'; g.fillRect(2, 2, 2, 2); g.fillRect(12, 2, 2, 2); g.fillRect(2, 10, 2, 2); g.fillRect(12, 10, 2, 2);
        g.fillStyle = '#451A03'; g.fillRect(7, 1, 1, 6); g.fillRect(11, 9, 1, 6);
        return;
      }
      if (theme === 'ghost') {
        // SMW haunted wood-plank floorboards!
        g.fillStyle = '#0D0718'; g.fillRect(0, 0, TILE, TILE);
        g.fillStyle = '#4C3B63'; g.fillRect(1, 1, 14, 4); g.fillRect(1, 6, 14, 4); g.fillRect(1, 11, 14, 4);
        g.fillStyle = '#7C659C'; g.fillRect(1, 1, 14, 1); g.fillRect(1, 6, 14, 1); g.fillRect(1, 11, 14, 1);
        g.fillStyle = '#1E1333'; g.fillRect(9, 1, 1, 4); g.fillRect(4, 6, 1, 4); g.fillRect(11, 11, 1, 4);
        return;
      }
      if (theme === 'volcano') {
        // Charred obsidian volcanic basalt with subtle glowing magma cracks!
        g.fillStyle = '#0C0304'; g.fillRect(0, 0, TILE, TILE);
        g.fillStyle = '#3F272B'; g.fillRect(1, 1, 8, 6); g.fillRect(10, 1, 5, 6); g.fillRect(1, 9, 5, 6); g.fillRect(7, 9, 8, 6);
        g.fillStyle = '#6B4248'; g.fillRect(1, 1, 7, 1); g.fillRect(10, 1, 4, 1); g.fillRect(7, 9, 7, 1);
        g.fillStyle = '#EA580C'; g.fillRect(9, 4, 1, 4); g.fillRect(4, 8, 4, 1);
        g.fillStyle = '#FDBA74'; g.fillRect(9, 5, 1, 2);
        return;
      }
      g.fillStyle = pal.groundLine; g.fillRect(0, 0, TILE, TILE);
      g.fillStyle = pal.ground;
      g.fillRect(1, 1, 9, 7); g.fillRect(11, 1, 4, 7);
      g.fillRect(1, 9, 4, 6); g.fillRect(6, 9, 9, 6);
      g.fillStyle = pal.groundHi;
      g.fillRect(1, 1, 8, 1); g.fillRect(1, 1, 1, 6);
      g.fillRect(11, 1, 3, 1);
      g.fillRect(6, 9, 8, 1); g.fillRect(6, 9, 1, 5);
      if (snowTop) {
        // Crisp snow-frosted cap on top of exposed winter ground blocks!
        g.fillStyle = '#FFFFFF';
        g.fillRect(0, 0, TILE, 4);
        g.fillRect(2, 4, 4, 1); g.fillRect(10, 4, 5, 1);
        g.fillStyle = '#93C5FD';
        g.fillRect(0, 4, 2, 1); g.fillRect(6, 4, 4, 1); g.fillRect(15, 4, 1, 1);
      } else if (desertTop) {
        // Sunbaked golden sand crust along desert floor top!
        g.fillStyle = '#FEF08A';
        g.fillRect(0, 0, TILE, 3);
        g.fillStyle = '#F59E0B';
        g.fillRect(0, 3, TILE, 1);
      } else if (mossyTop) {
        // Lush emerald grass / jungle moss cap!
        g.fillStyle = theme === 'jungle' ? '#22C55E' : '#4ADE80';
        g.fillRect(0, 0, TILE, 3);
        g.fillStyle = '#15803D';
        g.fillRect(0, 3, TILE, 2);
        g.fillRect(2, 5, 3, 1); g.fillRect(10, 5, 4, 1);
      }
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === 'B' || ch === 'C' || ch === 'V') {
    const spr = getCachedTile('tB_' + theme, (g) => {
      g.fillStyle = pal.brick; g.fillRect(0, 0, TILE, TILE);
      g.fillStyle = pal.brickLine;
      g.fillRect(0, 7, TILE, 1); g.fillRect(0, 15, TILE, 1);
      g.fillRect(7, 0, 1, 7); g.fillRect(15, 0, 1, 7);
      g.fillRect(3, 8, 1, 7); g.fillRect(11, 8, 1, 7);
      g.fillStyle = pal.brickHi;
      g.fillRect(0, 0, 7, 1); g.fillRect(8, 0, 7, 1);
      g.fillRect(4, 8, 7, 1);
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === 'Q') {
    dm('tCloudQ', SPR_CLOUD_TILE, { K: '#1E3A8A', W: '#FFFFFF', S: '#93C5FD' }, x, y);
    return;
  }
  if (ch === '?' || ch === 'M' || ch === 'S') {
    const pulse = Math.floor(game.tick * 5) % 4;
    const spr = getCachedTile('tQ_' + pulse, (g) => {
      const gold = ['#FCBC3C', '#E49400', '#B86400', '#E49400'][pulse];
      g.fillStyle = '#000000'; g.fillRect(0, 0, TILE, TILE);
      g.fillStyle = gold; g.fillRect(1, 1, TILE - 2, TILE - 2);
      g.fillStyle = '#FCE0A8'; g.fillRect(1, 1, TILE - 3, 1); g.fillRect(1, 1, 1, TILE - 3);
      g.fillStyle = '#000000';
      g.fillRect(2, 2, 1, 1); g.fillRect(13, 2, 1, 1);
      g.fillRect(2, 13, 1, 1); g.fillRect(13, 13, 1, 1);
      g.fillRect(6, 4, 6, 2); g.fillRect(10, 6, 2, 3); g.fillRect(8, 8, 3, 2); g.fillRect(8, 12, 2, 2);
      g.fillStyle = '#8C3400';
      g.fillRect(5, 3, 6, 2); g.fillRect(9, 5, 2, 3); g.fillRect(7, 7, 3, 2); g.fillRect(7, 11, 2, 2);
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === 'U') {
    const spr = getCachedTile(theme === 'castle' ? 'tU_castle' : 'tU', (g) => {
      g.fillStyle = '#080A10'; g.fillRect(0, 0, TILE, TILE);
      if (theme === 'castle') {
        // Forged dark-steel castle fire-bar pivot / used block with silver rim & 4 iron rivets
        g.fillStyle = '#586070'; g.fillRect(1, 1, TILE - 2, TILE - 2);
        g.fillStyle = '#A8B0C2'; g.fillRect(1, 1, TILE - 3, 1); g.fillRect(1, 1, 1, TILE - 3);
        g.fillStyle = '#2E3440'; g.fillRect(2, TILE - 2, TILE - 3, 1); g.fillRect(TILE - 2, 2, 1, TILE - 3);
        g.fillStyle = '#080A10';
        g.fillRect(2, 2, 2, 2); g.fillRect(12, 2, 2, 2);
        g.fillRect(2, 12, 2, 2); g.fillRect(12, 12, 2, 2);
        g.fillStyle = '#C8D0E0';
        g.fillRect(2, 2, 1, 1); g.fillRect(12, 2, 1, 1);
        g.fillRect(2, 12, 1, 1); g.fillRect(12, 12, 1, 1);
      } else {
        g.fillStyle = '#8C5838'; g.fillRect(1, 1, TILE - 2, TILE - 2);
        g.fillStyle = '#000000';
        g.fillRect(2, 2, 2, 2); g.fillRect(12, 2, 2, 2);
        g.fillRect(2, 12, 2, 2); g.fillRect(12, 12, 2, 2);
      }
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === 'X') {
    if (theme === 'underwater') {
      if (area && area.isWaterCastle) {
        const spr = getCachedTile('tX_water_castle', (g) => {
          g.fillStyle = '#182034'; g.fillRect(0, 0, TILE, TILE);
          g.fillStyle = '#7888A0';
          g.fillRect(1, 1, 7, 6); g.fillRect(9, 1, 6, 6);
          g.fillRect(1, 9, 3, 6); g.fillRect(5, 9, 7, 6); g.fillRect(13, 9, 2, 6);
          g.fillStyle = '#C8D4E8';
          g.fillRect(1, 1, 6, 1); g.fillRect(9, 1, 5, 1);
          g.fillRect(1, 9, 2, 1); g.fillRect(5, 9, 6, 1);
        });
        ctx.drawImage(spr, x, y);
        return;
      }
      dm('tX_coral', SPR_CORAL_TILE, PAL_CORAL, x, y);
      return;
    }
    if (theme === 'castle') {
      // Iconic 1985 NES SMB1 Castle 2-Row Staggered Ashlar Stone Masonry!
      const spr = getCachedTile('tX_castle_nes', (g) => {
        g.fillStyle = '#080A10'; g.fillRect(0, 0, TILE, TILE);
        const drawBrick = (bx, by, bw, bh) => {
          g.fillStyle = '#8C92A0'; g.fillRect(bx, by, bw, bh);
          g.fillStyle = '#E4E8F2'; g.fillRect(bx, by, bw, 1); g.fillRect(bx, by, 1, bh - 1);
          g.fillStyle = '#545A68'; g.fillRect(bx, by + bh - 1, bw, 1); g.fillRect(bx + bw - 1, by + 1, 1, bh - 1);
        };
        // Top course: two 7px stone bricks
        drawBrick(1, 1, 7, 6);
        drawBrick(9, 1, 6, 6);
        // Bottom course (staggered): half-brick + full brick + half-brick
        drawBrick(1, 9, 3, 6);
        drawBrick(5, 9, 7, 6);
        drawBrick(13, 9, 2, 6);
        // Subtle chiselled stone specks for tactile pixel grit
        g.fillStyle = '#6E7484';
        g.fillRect(4, 4, 2, 1); g.fillRect(11, 3, 2, 1); g.fillRect(8, 12, 2, 1);
      });
      ctx.drawImage(spr, x, y);
      return;
    }
    const spr = getCachedTile('tX_' + theme, (g) => {
      g.fillStyle = '#000000'; g.fillRect(0, 0, TILE, TILE);
      g.fillStyle = pal.stone; g.fillRect(1, 1, TILE - 2, TILE - 2);
      g.fillStyle = pal.brickHi; g.fillRect(1, 1, TILE - 3, 2); g.fillRect(1, 1, 2, TILE - 3);
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(2, TILE - 3, TILE - 3, 2); g.fillRect(TILE - 3, 2, 2, TILE - 3);
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === 'K' || ch === 'k') {
    const spr = getCachedTile('tBl_' + ch, (g) => {
      g.fillStyle = '#000000'; g.fillRect(0, 0, TILE, TILE);
      g.fillStyle = '#262A34'; g.fillRect(1, 1, TILE - 2, TILE - 2);
      g.fillStyle = '#94A3B8'; g.fillRect(2, 2, 3, TILE - 4);
      if (ch === 'K') {
        g.fillStyle = '#FFFFFF'; g.fillRect(5, 4, 6, 5);
        g.fillStyle = '#000000'; g.fillRect(6, 5, 1, 2); g.fillRect(9, 5, 1, 2);
        g.fillStyle = '#E2E8F0'; g.fillRect(0, 3, 2, 10); g.fillRect(14, 3, 2, 10);
      } else {
        g.fillStyle = '#475569'; g.fillRect(6, 2, 6, TILE - 4);
      }
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === '=') {
    if (theme === 'castle') {
      const spr = getCachedTile('tEq_castle', (g) => {
        g.fillStyle = '#000000'; g.fillRect(0, 0, TILE, 10);
        g.fillStyle = '#787C88'; g.fillRect(0, 1, TILE, 8);
        g.fillStyle = '#BCBEC8'; g.fillRect(0, 1, TILE, 2);
        g.fillStyle = '#383C46'; g.fillRect(0, 7, TILE, 2);
        g.fillStyle = '#181820'; g.fillRect(2, 4, 2, 2); g.fillRect(12, 4, 2, 2);
      });
      ctx.drawImage(spr, x, y);
      return;
    }
    const hasL = area && c > 0 && area.grid[r][c - 1] === '=';
    const hasR = area && c < area.width - 1 && area.grid[r][c + 1] === '=';
    if (theme === 'mushroom') {
      // Classic 1985 NES World 4-3 Giant Red-and-Cream Spotted Mushroom Island Canopy!
      const spr = !hasL ? SPR_MUSH_L : (!hasR ? SPR_MUSH_R : SPR_MUSH_M);
      const key = !hasL ? 'mshL' : (!hasR ? 'mshR' : 'mshM');
      dm(key, spr, PAL_MUSH_CANOPY, x, y);
      return;
    }
    if (theme === 'snow') {
      // Classic 1985 NES World 6-3 Frosted Snow-Capped Treetop Canopy!
      const spr = !hasL ? SPR_TREE_L : (!hasR ? SPR_TREE_R : SPR_TREE_M);
      const key = !hasL ? 'snowTrL' : (!hasR ? 'snowTrR' : 'snowTrM');
      dm(key, spr, PAL_SNOW_CANOPY, x, y);
      return;
    }
    // Classic 1985 NES World 1-3 Lush Green Leafy Treetop Canopy (16x16 flush with trunk below!)
    const spr = !hasL ? SPR_TREE_L : (!hasR ? SPR_TREE_R : SPR_TREE_M);
    const key = !hasL ? 'trL' : (!hasR ? 'trR' : 'trM');
    dm(key, spr, PAL_TREE_CANOPY, x, y);
    return;
  }
  if (ch === 'T') {
    // Classic 1985 NES Bridge (cached golden suspension rail + underside chain links)
    const spr = getCachedTile('tBridge', (g) => {
      g.fillStyle = '#000000'; g.fillRect(0, 0, TILE, 10);
      g.fillStyle = '#FCBC3C'; g.fillRect(0, 1, TILE, 2);
      g.fillStyle = '#FFF4B8'; g.fillRect(0, 1, TILE, 1);
      g.fillStyle = '#C86818'; g.fillRect(0, 3, TILE, 2);
      g.fillStyle = '#782800'; g.fillRect(7, 1, 1, 4); g.fillRect(15, 1, 1, 4);
      for (const lx of [1, 9]) {
        g.fillStyle = '#FCBC3C'; g.fillRect(lx, 5, 6, 1);
        g.fillStyle = '#E49400'; g.fillRect(lx + 1, 6, 4, 2);
        g.fillStyle = '#984000'; g.fillRect(lx + 2, 8, 2, 2);
        g.fillStyle = '#000000'; g.fillRect(lx + 2, 6, 2, 1);
      }
    });
    ctx.drawImage(spr, x, y);
    // Classic NES diagonal steel bridge chain ONLY in castles leading up to the Axe!
    if (theme === 'castle' && area && c < area.width - 1 && area.grid[r][c + 1] !== 'T') {
      for (let k = 0; k < 8; k++) {
        const cxp = x + 6 + k * 2, cyp = y - 1 - k * 2;
        ctx.fillStyle = '#BCBEC8'; ctx.fillRect(cxp, cyp, 3, 3);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(cxp, cyp, 2, 1);
        ctx.fillStyle = '#484C5C'; ctx.fillRect(cxp + 1, cyp + 1, 1, 1);
      }
    }
    return;
  }
  if ('[]{}'.includes(ch)) {
    const spr = getCachedTile('tPipe_' + ch, (g) => {
      const isTop = ch === '[' || ch === ']', isLeft = ch === '[' || ch === '{', px = isTop ? 0 : (isLeft ? 2 : 0), pw = isTop ? TILE : TILE - 2;
      g.fillStyle = '#000000'; g.fillRect(px, 0, pw, TILE);
      g.fillStyle = '#00A800'; g.fillRect(px + (isLeft ? 1 : 0), isTop ? 1 : 0, pw - 1, TILE - (isTop ? 2 : 0));
      if (isLeft) {
        g.fillStyle = '#80D010'; g.fillRect(px + 2, isTop ? 2 : 0, 5, TILE - (isTop ? 3 : 0));
        g.fillStyle = '#FFFFFF'; g.fillRect(px + 4, isTop ? 2 : 0, 2, TILE - (isTop ? 3 : 0));
      } else {
        g.fillStyle = '#006800'; g.fillRect(px + pw - 6, isTop ? 2 : 0, 5, TILE - (isTop ? 3 : 0));
        g.fillStyle = '#80D010'; g.fillRect(px + 1, isTop ? 2 : 0, 2, TILE - (isTop ? 3 : 0));
      }
    });
    ctx.drawImage(spr, x, y);
    return;
  }
  if (ch === 'o') {
    const cf = COIN_SEQ[Math.floor(game.tick * 7 + c * 0.35) % COIN_SEQ.length];
    const shim = Math.floor(game.tick * 4) % 3;
    const bob = Math.sin(game.tick * 4 + c) * 1.1;
    dm(`coin_${cf}_${shim}`, SPR_COIN[cf], COIN_PALS[shim], x + 2, y + 1 + bob);
    return;
  }
  if (ch === 'L') {
    // Classic NES animated double-crest molten castle lava — or bubbling toxic purple swamp in Jungle!
    const isPoison = theme === 'jungle';
    const shift = Math.floor(game.tick * (isPoison ? 10 : 14)) % 8;
    ctx.fillStyle = isPoison ? '#3B0764' : '#9C1400'; ctx.fillRect(x, y + 4, TILE, TILE);
    ctx.fillStyle = isPoison ? '#6B21A8' : '#D82800'; ctx.fillRect(x, y + 4, TILE, 8);
    ctx.fillStyle = isPoison ? '#9333EA' : '#FC5400'; ctx.fillRect(x, y + 4, TILE, 3);
    // Subtle shimmering streaks / toxic bubbles in lower body
    const s2 = (shift + c * 3) % 12;
    ctx.fillStyle = isPoison ? '#C084FC' : '#FC7418';
    ctx.fillRect(x + (s2 % 10), y + 9, 5, 1);
    ctx.fillStyle = isPoison ? '#E9D5FF' : '#FCBC3C';
    ctx.fillRect(x + ((s2 + 5) % 11), y + 12, 4, 1);
    // Seamless scrolling scalloped surface crests
    for (let wx = -8; wx < TILE + 8; wx += 8) {
      const sx = x + wx + shift;
      const drawClip = (dx, dy, dw, dh, col) => {
        const x0 = Math.max(x, sx + dx), x1 = Math.min(x + TILE, sx + dx + dw);
        if (x1 > x0) { ctx.fillStyle = col; ctx.fillRect(x0, y + dy, x1 - x0, dh); }
      };
      drawClip(0, 2, 7, 3, isPoison ? '#7E22CE' : '#D82800');
      drawClip(1, 1, 5, 3, isPoison ? '#A855F7' : '#FC7400');
      drawClip(2, 0, 3, 2, isPoison ? '#D8B4FE' : '#FCBC3C');
      drawClip(3, 0, 1, 1, isPoison ? '#FAF5FF' : '#FFF4B8');
    }
  }
}

function drawCheckpoint(x, theme) {
  const gy = (game.level && game.level.checkpointCol > 0)
    ? getCheckpointSurfaceY(game.level)
    : (theme === 'sky' ? 9 * TILE : 12 * TILE);
  ctx.fillStyle = '#000000'; ctx.fillRect(x + 5, gy - 39, 5, 39);
  ctx.fillStyle = '#E2E8F0'; ctx.fillRect(x + 6, gy - 38, 3, 38);
  ctx.fillStyle = '#FFD54F'; ctx.fillRect(x + 5, gy - 42, 5, 4);
  const fy = game.checkpointReached ? gy - 36 : gy - 18;
  ctx.fillStyle = game.checkpointReached ? '#22C55E' : '#EF4444'; ctx.fillRect(x + 9, fy, 13, 9);
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x + 12, fy + 3, 5, 3);
}

function getEndCastleCanvas() {
  let c = SPRITE_CACHE.get('nes_end_castle');
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 80; c.height = 80;
  const g = c.getContext('2d');
  const drawBrickArea = (bx, by, bw, bh) => drawCastleBrickWall(g, bx, by, bw, bh);
  // Upper 3-Tile Keep Tower
  drawBrickArea(16, 8, 48, 24);
  g.fillStyle = '#000000'; g.fillRect(16, 7, 48, 2);
  const upperM = [16, 34, 52];
  for (let i = 0; i < upperM.length; i++) {
    const mx = upperM[i];
    if (i < upperM.length - 1) {
      g.fillStyle = '#000000'; g.fillRect(mx + 12, 4, 6, 4);
      g.fillStyle = '#782400'; g.fillRect(mx + 13, 5, 4, 2);
    }
    drawBrickArea(mx, 0, 12, 8);
  }
  for (const wx of [21, 49]) {
    g.fillStyle = '#782400'; g.fillRect(wx - 1, 12, 12, 16);
    g.fillStyle = '#000000';
    g.fillRect(wx + 3, 13, 4, 1); g.fillRect(wx + 2, 14, 6, 1);
    g.fillRect(wx + 1, 15, 8, 2); g.fillRect(wx, 17, 10, 11);
    g.fillStyle = '#FCBCB0'; g.fillRect(wx - 1, 28, 12, 1);
  }
  // Lower 5-Tile Fortress Base
  drawBrickArea(0, 40, 80, 40);
  g.fillStyle = '#000000'; g.fillRect(0, 39, 80, 2);
  for (let i = 0; i < 5; i++) {
    const mx = i * 17;
    if (i < 4) {
      g.fillStyle = '#000000'; g.fillRect(mx + 12, 35, 5, 5);
      g.fillStyle = '#782400'; g.fillRect(mx + 13, 36, 3, 3);
    }
    drawBrickArea(mx, 32, 12, 8);
  }
  // Centered Arched Doorway
  const dx = 32, dy = 48;
  g.fillStyle = '#782400';
  g.fillRect(dx + 4, dy - 1, 8, 2); g.fillRect(dx + 2, dy + 1, 12, 2); g.fillRect(dx - 1, dy + 4, 18, 28);
  g.fillStyle = '#000000';
  g.fillRect(dx + 5, dy, 6, 1); g.fillRect(dx + 3, dy + 1, 10, 1);
  g.fillRect(dx + 2, dy + 2, 12, 2); g.fillRect(dx + 1, dy + 4, 14, 2); g.fillRect(dx, dy + 6, 16, 26);
  SPRITE_CACHE.set('nes_end_castle', c);
  return c;
}

function getTallCastleCanvas() {
  const cached = SPRITE_CACHE.get('nes_tall_castle');
  if (cached) return cached;
  // Authentic 1985 NES X-3 Grand Multi-Story Fortress (112×128) leading into each X-4 Castle!
  const c = document.createElement('canvas'); c.width = 112; c.height = 128;
  const g = c.getContext('2d');
  const drawBrickArea = (x0, y0, w, h) => drawCastleBrickWall(g, x0, y0, w, h);
  const drawArchWindow = (wx, wy) => {
    g.fillStyle = '#782400'; g.fillRect(wx - 1, wy - 1, 12, 17);
    g.fillStyle = '#000000';
    g.fillRect(wx + 3, wy, 4, 1); g.fillRect(wx + 2, wy + 1, 6, 1);
    g.fillRect(wx + 1, wy + 2, 8, 2); g.fillRect(wx, wy + 4, 10, 11);
    g.fillStyle = '#FCBCB0'; g.fillRect(wx - 1, wy + 15, 12, 1);
  };
  // Tier 3: Top Keep Tower (48px wide, centered x=32..80)
  drawBrickArea(32, 8, 48, 32);
  g.fillStyle = '#000000'; g.fillRect(32, 7, 48, 2);
  for (const mx of [32, 50, 68]) drawBrickArea(mx, 0, 12, 8);
  drawArchWindow(37, 15); drawArchWindow(65, 15);
  // Tier 2: Mid Keep (80px wide, centered x=16..96)
  drawBrickArea(16, 48, 80, 32);
  g.fillStyle = '#000000'; g.fillRect(16, 47, 80, 2);
  for (let i = 0; i < 5; i++) drawBrickArea(16 + i * 17, 40, 12, 8);
  drawArchWindow(23, 55); drawArchWindow(51, 55); drawArchWindow(79, 55);
  // Tier 1: Grand Base Fortress (112px wide, x=0..112)
  drawBrickArea(0, 88, 112, 40);
  g.fillStyle = '#000000'; g.fillRect(0, 87, 112, 2);
  for (let i = 0; i < 7; i++) drawBrickArea(i * 16 + 2, 80, 12, 8);
  drawArchWindow(14, 96); drawArchWindow(88, 96);
  // Centered Arched Grand Doorway (aligned at x=48..64 so Mario enters cleanly!)
  const dx = 48, dy = 96;
  g.fillStyle = '#782400';
  g.fillRect(dx + 4, dy - 1, 8, 2); g.fillRect(dx + 2, dy + 1, 12, 2); g.fillRect(dx - 1, dy + 4, 18, 28);
  g.fillStyle = '#000000';
  g.fillRect(dx + 5, dy, 6, 1); g.fillRect(dx + 3, dy + 1, 10, 1);
  g.fillRect(dx + 2, dy + 2, 12, 2); g.fillRect(dx + 1, dy + 4, 14, 2); g.fillRect(dx, dy + 6, 16, 26);
  SPRITE_CACHE.set('nes_tall_castle', c);
  return c;
}

function drawFlagpoleAndCastle(x) {
  const fx = Math.floor(x);
  if (fx + 168 < 0 || fx - 24 > viewport.w) return;
  // Classic NES Green Flagpole + Pixel-Art Finial Ball
  ctx.fillStyle = '#000000'; ctx.fillRect(fx + 5, 3 * TILE, 6, 8 * TILE);
  ctx.fillStyle = '#00A800'; ctx.fillRect(fx + 6, 3 * TILE, 4, 8 * TILE);
  ctx.fillStyle = '#80D010'; ctx.fillRect(fx + 6, 3 * TILE, 2, 8 * TILE);
  const by = 3 * TILE - 5;
  ctx.fillStyle = '#000000';
  ctx.fillRect(fx + 5, by, 6, 10); ctx.fillRect(fx + 3, by + 2, 10, 6); ctx.fillRect(fx + 4, by + 1, 8, 8);
  ctx.fillStyle = '#00A800';
  ctx.fillRect(fx + 5, by + 1, 6, 8); ctx.fillRect(fx + 4, by + 2, 8, 6);
  ctx.fillStyle = '#80D010'; ctx.fillRect(fx + 5, by + 2, 3, 3);
  ctx.fillStyle = '#FFFFFF'; ctx.fillRect(fx + 6, by + 2, 1, 1);

  // Crisp Pixel-Art Flag Pennant
  const fy = Math.floor(game.flagY);
  for (let r = 0; r < 16; r++) {
    const dist = Math.abs(r - 7.5);
    const w = Math.max(1, Math.round(16 - dist * 2));
    ctx.fillStyle = '#000000';
    ctx.fillRect(fx + 6 - w - 1, fy + r, w + 1, 1);
    if (r >= 1 && r <= 14 && w > 2) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(fx + 6 - w + 1, fy + r, w - 1, 1);
    }
  }
  ctx.fillStyle = '#00A800'; ctx.fillRect(fx - 3, fy + 5, 5, 6);
  ctx.fillStyle = '#80D010'; ctx.fillRect(fx - 2, fy + 6, 3, 4);

  // Flagpole Beveled Stone Base Block
  ctx.fillStyle = '#000000'; ctx.fillRect(fx, 11 * TILE, 16, 16);
  ctx.fillStyle = '#C84C0C'; ctx.fillRect(fx + 1, 11 * TILE + 1, 14, 14);
  ctx.fillStyle = '#FCBCB0'; ctx.fillRect(fx + 1, 11 * TILE + 1, 13, 2); ctx.fillRect(fx + 1, 11 * TILE + 1, 2, 13);
  ctx.fillStyle = '#782400'; ctx.fillRect(fx + 13, 11 * TILE + 2, 2, 13); ctx.fillRect(fx + 2, 11 * TILE + 13, 13, 2);

  // Tall Multi-Story Grand Castle on X-3 stages, classic Small Castle on X-1 / X-2!
  const isTall = (game.worldIdx % 4) === 2;
  const castleImg = isTall ? getTallCastleCanvas() : getEndCastleCanvas();
  const cx = isTall ? (fx + 32) : (fx + 48);
  const cy = 12 * TILE - castleImg.height;
  const flagOffX = isTall ? 55 : 39;
  if ((game.mode === 'flag_anim' && game.flagAnimPhase >= 3) || (game.mode === 'result' && game.lastResultWon)) {
    ctx.fillStyle = '#000000'; ctx.fillRect(cx + flagOffX, cy - 18, 2, 18);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(cx + flagOffX - 8, cy - 17, 16, 11);
    ctx.fillStyle = '#000000';
    ctx.fillRect(cx + flagOffX - 9, cy - 18, 18, 1); ctx.fillRect(cx + flagOffX - 9, cy - 6, 18, 1);
    ctx.fillRect(cx + flagOffX - 9, cy - 18, 1, 13); ctx.fillRect(cx + flagOffX + 8, cy - 18, 1, 13);
    ctx.fillStyle = '#E52521';
    ctx.fillRect(cx + flagOffX - 1, cy - 15, 2, 7);
    ctx.fillRect(cx + flagOffX - 4, cy - 13, 8, 2);
    ctx.fillRect(cx + flagOffX - 3, cy - 11, 6, 2);
  }
  ctx.drawImage(castleImg, cx, cy);
}

function drawAxe(x, y) {
  const bob = Math.round(Math.sin(game.tick * 7) * 1.5);
  const shim = Math.floor(game.tick * 6) % 3;
  const blade = ['#FCBC3C', '#FCE068', '#E49400'][shim];
  const edge  = ['#FFFFFF', '#FFF8C4', '#FCE068'][shim];
  dm('axe_' + shim, SPR_AXE, {
    K: '#000000', W: edge, Y: blade, O: '#C86818', T: '#A44810'
  }, Math.floor(x) - 2, Math.floor(y) + bob);
}

function drawItem(it, camX) {
  const x = Math.floor(it.x - camX) - 1, y = Math.floor(it.y) - 1;
  ctx.save();
  if (it.emerging && it.blockTopY !== undefined) {
    ctx.beginPath();
    ctx.rect(0, 0, viewport.w, it.blockTopY);
    ctx.clip();
  }
  if (it.fromReserve) {
    // Classic SMW sparkling highlight ring for parachuting Reserve Item
    const pulse = Math.floor(game.tick * 14) % 2;
    ctx.strokeStyle = pulse ? '#FFD54F' : '#FFFFFF';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 1.5, y - 1.5, 19, 19);
  }
  if (it.type === 'mushroom' || it.type === 'oneup') {
    const isOneUp = it.type === 'oneup';
    dm(isOneUp ? 'item_1up' : 'item_mush', SPR_MUSHROOM, {
      K: '#000000', R: isOneUp ? '#00A800' : '#E52521', W: '#FFFFFF', T: '#FDE68A'
    }, x, y);
  } else if (it.type === 'flower') {
    const b = Math.floor(game.tick * 10) % 2;
    dm('item_flw_' + b, SPR_FLOWER, {
      K: '#000000', R: b ? '#E52521' : '#FF7043', Y: b ? '#FCBC3C' : '#FFFFFF', W: '#FFFFFF', G: '#00A800'
    }, x, y);
  } else if (it.type === 'ice') {
    const b = Math.floor(game.tick * 10) % 2;
    dm('item_ice_' + b, SPR_FLOWER, {
      K: '#0C2D48', R: b ? '#0284C7' : '#38BDF8', Y: b ? '#BAE6FD' : '#FFFFFF', W: '#FFFFFF', G: '#22C55E'
    }, x, y);
  } else if (it.type === 'leaf') {
    const flip = (it.vx || 0) < 0;
    dm('item_leaf', SPR_LEAF, {
      K: '#000000', H: '#FDE68A', O: '#EA580C', D: '#7C2D12'
    }, x, y + 1, flip);
  } else if (it.type === 'hammer_suit') {
    dm('item_hsuit', SPR_HAMMER_SUIT, {
      K: '#000000', W: '#F8FAFC', D: '#1E293B'
    }, x, y + 1);
  } else if (it.type === 'frog_suit') {
    dm('item_fsuit', SPR_FROG_SUIT, {
      K: '#000000', G: '#22C55E', W: '#FEF9C3'
    }, x, y + 1);
  } else if (it.type === 'tanooki_suit') {
    dm('item_tsuit', SPR_TANOOKI_SUIT, {
      K: '#000000', B: '#9A4B16', L: '#D97706', T: '#FDE68A'
    }, x, y + 1);
  } else if (it.type === 'pswitch') {
    if (it.pressed) {
      dm('item_psw_flat', SPR_PSWITCH_FLAT, {
        K: '#000000', B: '#2563EB', S: '#E2E8F0', G: '#94A3B8'
      }, x, y + 9);
    } else {
      const b = Math.floor(game.tick * 6) % 2;
      dm('item_psw_' + b, SPR_PSWITCH, {
        K: '#000000', B: b ? '#2563EB' : '#3B82F6', L: '#93C5FD', W: '#FFFFFF', S: '#E2E8F0', G: '#94A3B8'
      }, x, y + 1);
    }
  } else {
    const cols = ['#FFD54F', '#FF7043', '#4ADE80', '#38BDF8'];
    const i = Math.floor(game.tick * 14) % 4;
    dm('item_star_' + i, SPR_STAR, { K: '#000000', Y: cols[i], H: '#FFFFFF' }, x, y);
  }
  ctx.restore();
}

function drawIceBlocks(camX) {
  if (!game.iceBlocks || game.iceBlocks.length === 0) return;
  for (const ib of game.iceBlocks) {
    const wobble = (!ib.sliding && ib.timer < 1.2) ? ((Math.floor(game.tick * 28) % 2 === 0) ? -1 : 1) : 0;
    const x = Math.floor(ib.x - camX) + wobble, y = Math.floor(ib.y);
    if (x < -20 || x > viewport.w + 20) continue;
    // Translucent crystal ice block encapsulating frozen enemy!
    ctx.fillStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.fillRect(x, y, 16, 16);
    // Dark inner silhouette hint of frozen foe
    ctx.fillStyle = 'rgba(12, 74, 110, 0.52)';
    ctx.fillRect(x + 3, y + 4, 10, 9);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.fillRect(x + 5, y + 6, 2, 2);
    ctx.fillRect(x + 9, y + 6, 2, 2);
    // Crisp crystalline facet highlights & border
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x + 1, y + 1, 14, 1);
    ctx.fillRect(x + 1, y + 2, 3, 2);
    ctx.fillRect(x + 2, y + 4, 2, 3);
    ctx.fillRect(x + 11, y + 11, 3, 2);
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(x + 1, y + 14, 14, 1);
    ctx.fillRect(x + 14, y + 2, 1, 12);
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, 15, 15);
  }
}

function drawPiranhaPlant(e, camX) {
  if (e.dead && !e.flipped) return;
  const x = Math.floor(e.x - camX), y = Math.floor(e.y);
  ctx.save();
  if (!e.flipped) { ctx.beginPath(); ctx.rect(x - 4, y - 4, 24, Math.max(0, e.baseY - y + 4)); ctx.clip(); }
  const chomp = Math.floor(game.tick * 6) % 2;
  const th = activeTheme();
  const darkPipe = th === 'underground' || th === 'night';
  const palP = darkPipe
    ? { K: '#000000', W: '#FFFFFF', R: '#64D0E8', G: '#007898', D: '#004860' }
    : { K: '#000000', W: '#FFFFFF', R: '#E52521', G: '#00A800', D: '#006800' };
  dm((darkPipe ? 'piranha_u_' : 'piranha_') + chomp, chomp ? SPR_PIRANHA_1 : SPR_PIRANHA_2, palP, x, y, false, e.flipped);
  ctx.restore();
}

function drawBullet(b, camX) {
  const x = Math.floor(b.x - camX), y = Math.floor(b.y);
  dm('bullet', SPR_BULLET, { K: '#000000', D: '#222630', W: '#FFFFFF' }, x, y, b.vx > 0, b.dead);
}

function drawHammer(hm, camX) {
  const x = Math.floor(hm.x - camX), y = Math.floor(hm.y);
  ctx.save();
  ctx.translate(x + 5, y + 7);
  ctx.rotate(hm.rot);
  dm('hammer', SPR_HAMMER, { K: '#000000', W: '#E2E8F0', T: '#D97706' }, -5, -7);
  ctx.restore();
}

function drawEnemy(e, camX) {
  const x = Math.floor(e.x - camX), y = Math.floor(e.y);
  if (x + e.w < -48 || x > viewport.w + 48) return;

  if (e.type === 'goomba') {
    const drawG = (gx, gy) => {
      if (e.dead && !e.flipped) {
        dm('goomba_flat', SPR_GOOMBA_FLAT, { B: '#A44810', T: '#FDE68A', K: '#000000' }, gx - 1, gy - 1);
        return;
      }
      const st = Math.floor(game.tick * 7) % 2;
      const pal = activeTheme() === 'underground'
        ? { B: '#006880', T: '#B4E4F0', W: '#FFFFFF', K: '#000000' }
        : { B: '#A44810', T: '#FDE68A', W: '#FFFFFF', K: '#000000' };
      const key = (activeTheme() === 'underground' ? 'gu_' : 'go_') + st;
      dm(key, st ? SPR_GOOMBA_1 : SPR_GOOMBA_2, pal, gx - 1, gy - 2, false, e.flipped);
    };
    if (e.giant) {
      ctx.save(); ctx.translate(x, y); ctx.scale(2, 2); drawG(0, 0); ctx.restore();
    } else {
      drawG(x, y);
    }
  } else if (e.type === 'koopa' || e.type === 'paratroopa') {
    const drawK = (kx, ky) => {
      const isRed = e.color === 'red';
      const pal = {
        G: isRed ? '#E52521' : '#00A800',
        D: isRed ? '#991B1B' : '#006800',
        W: '#FFFFFF', Y: '#FCBC3C', K: '#000000'
      };
      if (e.type === 'koopa' && (e.state === 'shell' || e.state === 'slide')) {
        const waking = e.state === 'shell' && e.shellTimer > 4.8;
        const sh = waking ? Math.sin(game.tick * 45) * 1.2 : 0;
        const peek = waking && Math.floor(game.tick * 10) % 2 === 0;
        dm((peek ? 'shellp_' : 'shell_') + e.color, peek ? SPR_SHELL_PEEK : SPR_SHELL, pal, kx - 1 + sh, ky, false, e.flipped);
      } else {
        const st = Math.floor(game.tick * 7) % 2;
        const faceLeft = e.vx === 0 ? (game.player ? game.player.x < e.x : true) : (e.vx < 0);
        dm('koopa_' + e.color + '_' + st, st ? SPR_KOOPA_1 : SPR_KOOPA_2, pal, kx - 1, ky - 3, faceLeft, e.flipped);
        if (e.type === 'paratroopa' && !e.dead) {
          const wf = Math.floor(game.tick * 11) % 2;
          const wingPal = { K: '#000000', W: '#FFFFFF', S: '#93C5FD' };
          const wx = faceLeft ? (kx + 5) : (kx - 1);
          dm('wing_' + wf, wf ? SPR_WING_UP : SPR_WING_DN, wingPal, wx, ky - 1 + (wf ? 0 : 3), faceLeft, false);
        }
      }
    };
    if (e.giant) {
      ctx.save(); ctx.translate(x, y); ctx.scale(2, 2); drawK(0, 0); ctx.restore();
    } else {
      drawK(x, y);
    }
  } else if (e.type === 'buzzy') {
    const pal = { K: '#000000', B: '#172554', L: '#60A5FA', W: '#FFFFFF', T: '#FCBC74' };
    if (e.state === 'shell' || e.state === 'slide') {
      const waking = e.state === 'shell' && e.shellTimer > 4.8;
      const sh = waking ? Math.sin(game.tick * 45) * 1.2 : 0;
      dm('buzzy_sh', SPR_BUZZY_SHELL, pal, x - 1 + sh, y + 1, false, e.flipped);
    } else {
      const st = Math.floor(game.tick * 7) % 2;
      dm('buzzy_' + st, st ? SPR_BUZZY_1 : SPR_BUZZY_2, pal, x - 1, y - 1, e.vx > 0, e.flipped);
    }
  } else if (e.type === 'spiny') {
    const st = Math.floor(game.tick * 8) % 2;
    dm('spiny_' + st, st ? SPR_SPINY_1 : SPR_SPINY_2, {
      K: '#000000', R: '#E52521', W: '#FFFFFF', T: '#FCBC74'
    }, x - 1, y - 1, e.vx > 0, e.flipped);
  } else if (e.type === 'spiny_egg') {
    const flipE = Math.floor(game.tick * 14) % 2 === 1;
    dm('spiny_egg', SPR_SPINY_EGG, { K: '#000000', R: '#E52521', W: '#FFFFFF' }, x, y, flipE, e.flipped);
  } else if (e.type === 'lakitu') {
    const pal = { K: '#000000', G: '#00A800', Y: '#FCBC3C', W: '#FFFFFF', S: '#93C5FD' };
    dm('lakitu', SPR_LAKITU, pal, x, y - 3, game.player && game.player.x > e.x, e.flipped);
  } else if (e.type === 'cheep') {
    const fl = Math.floor(game.tick * 9) % 2;
    const isRed = e.color === 'red';
    const pal = isRed
      ? { K: '#000000', R: '#E52521', W: '#FFFFFF', Y: '#FCBC3C' }
      : { K: '#000000', R: '#94A3B8', W: '#FFFFFF', Y: '#E2E8F0' };
    dm(`cheep_${e.color}_${fl}`, fl ? SPR_CHEEP_1 : SPR_CHEEP_2, pal, x - 1, y - 2, e.vx > 0, e.flipped);
  } else if (e.type === 'blooper') {
    const tucked = e.state === 'dart';
    dm('blooper_' + (tucked ? '2' : '1'), tucked ? SPR_BLOOPER_2 : SPR_BLOOPER_1, {
      K: '#000000', W: '#FFFFFF'
    }, x - 1, y - 4, false, e.flipped);
  } else if (e.type === 'hammerbro') {
    const st = (e.throwTimer < 0.35 || Math.floor(game.tick * 5) % 2 === 1) ? 1 : 0;
    dm('hbro_' + st, st ? SPR_HAMMER_BRO_2 : SPR_HAMMER_BRO_1, { G: '#00A800', D: '#006800', W: '#FFFFFF', Y: '#FCBC3C', K: '#000000' }, x - 1, y - 4, game.player.x > e.x, e.flipped);
  } else if (e.type === 'angry_sun') {
    const fl = Math.floor(game.tick * 12) % 2;
    const sGlow = getCachedGlow('asun_gl', 16, [
      [0, 'rgba(253, 224, 71, 0.52)'], [0.6, 'rgba(249, 115, 22, 0.25)'], [1, 'rgba(234, 88, 12, 0)'],
    ]);
    ctx.drawImage(sGlow, x - 8, y - 8);
    dm('asun_' + fl, SPR_ANGRY_SUN, {
      O: fl ? '#EA580C' : '#F97316', Y: fl ? '#FDE047' : '#FEF08A', R: '#DC2626', K: '#000000'
    }, x, y, fl === 1, e.flipped);
  } else if (e.type === 'pokey') {
    const segs = Math.max(1, e.segments || 3);
    const palPk = { K: '#000000', Y: '#FACC15', O: '#EA580C', G: '#16A34A' };
    for (let s = 0; s < segs; s++) {
      const sy = Math.floor(y + e.h - (s + 1) * 11);
      const sway = Math.round(Math.sin(game.tick * 5 + s * 1.1) * 1.5);
      const isHead = s === segs - 1;
      dm(isHead ? 'pok_h' : 'pok_b', isHead ? SPR_POKEY_HEAD : SPR_POKEY_BODY, palPk, x + sway - 1, sy, e.vx > 0, e.flipped);
    }
  } else if (e.type === 'boo') {
    const shy = !!e.shy;
    const palBoo = { K: '#1E1B4B', W: '#FFFFFF', R: '#DC2626', P: '#F9A8D4' };
    dm(shy ? 'boo_shy' : 'boo_ch', shy ? SPR_BOO_SHY : SPR_BOO_CHASE, palBoo, x - 1, y - 1, e.facing > 0, e.flipped);
  } else if (e.type === 'bobomb') {
    const st = Math.floor(game.tick * (e.state === 'lit' ? 18 : 7)) % 2;
    const flash = e.state === 'lit' && Math.floor(game.tick * 20) % 2 === 0;
    const palBo = flash
      ? { K: '#000000', B: '#EF4444', W: '#FFFFFF', Y: '#FEF08A', O: '#F97316', F: '#FFFFFF' }
      : { K: '#000000', B: '#1E293B', W: '#FFFFFF', Y: '#FACC15', O: '#F97316', F: '#EF4444' };
    dm((flash ? 'bob_f_' : 'bob_') + st, st ? SPR_BOBOMB_2 : SPR_BOBOMB_1, palBo, x - 1, y - 2, e.vx > 0, e.flipped);
  } else if (e.type === 'thwomp') {
    const mad = e.state === 'slam' || e.state === 'rest';
    const palTw = { K: '#0F172A', S: '#64748B', L: '#CBD5E1', G: '#475569', D: '#334155', W: '#FFFFFF', R: '#EF4444' };
    dm(mad ? 'thw_mad' : 'thw_id', mad ? SPR_THWOMP_MAD : SPR_THWOMP_IDLE, palTw, x - 1, y - 1);
  } else if (e.type === 'drybones') {
    const palDb = { K: '#0F172A', W: '#F8FAFC', G: '#64748B' };
    if (e.state === 'crumbled') {
      const jit = (e.crumbleTimer < 1.0 && Math.floor(game.tick * 28) % 2 === 0) ? 1 : 0;
      dm('db_pile', SPR_DRYBONES_PILE, palDb, x - 1 + jit, y + e.h - 9);
    } else {
      const st = Math.floor(game.tick * 6) % 2;
      dm('db_' + st, st ? SPR_DRYBONES_2 : SPR_DRYBONES_1, palDb, x - 1, y - 2, e.vx > 0, e.flipped);
    }
  } else if (e.type === 'wiggler') {
    const angry = !!e.angry;
    const faceR = e.vx > 0;
    const palW = angry
      ? { K: '#000000', Y: '#EF4444', O: '#991B1B', W: '#FFFFFF', G: '#4ADE80', R: '#FDE047' }
      : { K: '#000000', Y: '#FACC15', O: '#D97706', W: '#FFFFFF', G: '#22C55E', R: '#EA580C' };
    const tag = angry ? 'wiga_' : 'wig_';
    const spd = angry ? 14 : 6;
    const headX = faceR ? x + 20 : x;
    const b1X = faceR ? x + 10 : x + 10;
    const b2X = faceR ? x : x + 20;
    const bob1 = Math.round(Math.sin(game.tick * spd + 1.2) * 1.4);
    const bob2 = Math.round(Math.sin(game.tick * spd + 2.4) * 1.4);
    dm(tag + 'b', SPR_WIGGLER_BODY, palW, b2X, y + bob2, faceR, e.flipped);
    dm(tag + 'b', SPR_WIGGLER_BODY, palW, b1X, y + bob1, faceR, e.flipped);
    dm(tag + 'h', SPR_WIGGLER_HEAD, palW, headX, y, faceR, e.flipped);
  } else if (e.type === 'torpedo') {
    const palTp = { K: '#000000', D: '#1E293B', W: '#FFFFFF', R: '#EF4444' };
    const flipR = e.vx > 0;
    dm('torp', SPR_TORPEDO, palTp, x, y, flipR, e.flipped);
    // Propeller fizz trail behind torpedo
    if (Math.floor(game.tick * 16) % 2 === 0) {
      ctx.fillStyle = '#99F6E4';
      ctx.fillRect(flipR ? x - 3 : x + 16, y + 3, 2, 2);
      ctx.fillRect(flipR ? x - 6 : x + 19, y + 5, 2, 2);
    }
  } else if (e.type === 'chuck') {
    const st = Math.floor(game.tick * 10) % 2;
    const fl = e.hurtFlash > 0 && Math.floor(game.tick * 24) % 2 === 0;
    const palCh = fl
      ? { K: '#FFFFFF', G: '#FFFFFF', W: '#FFFFFF', Y: '#FFFFFF', O: '#E2E8F0' }
      : { K: '#000000', G: '#16A34A', W: '#FFFFFF', Y: '#FACC15', O: '#EA580C' };
    dm((fl ? 'ch_f_' : 'ch_') + st, st ? SPR_CHUCK_2 : SPR_CHUCK_1, palCh, x, y, e.vx > 0, e.flipped);
  } else if (e.type === 'boss') {
    if (e.unmaskedType) {
      // Classic 1985 NES False Bowsers (Worlds 1-4..7-4) unmasked as their true disguised minion on fireball kill!
      const ut = e.unmaskedType;
      if (ut === 'hammerbro') {
        dm('hbro_unmask', SPR_HAMMER_BRO_1, { G: '#00A800', D: '#006800', W: '#FFFFFF', Y: '#FCBC3C', K: '#000000' }, x + 4, y + 2, false, true);
      } else if (ut === 'koopa') {
        dm('koopa_unmask', SPR_KOOPA_1, { G: '#00B800', L: '#80E840', D: '#006800', W: '#FFFFFF', Y: '#FCBC3C', O: '#E88818', K: '#000000' }, x + 4, y + 3, false, true);
      } else if (ut === 'buzzy') {
        dm('buzzy_unmask', SPR_BUZZY_1, { K: '#000000', B: '#172554', L: '#60A5FA', W: '#FFFFFF', T: '#FCBC74' }, x + 4, y + 6, false, true);
      } else if (ut === 'spiny') {
        dm('spiny_unmask', SPR_SPINY_1, { K: '#000000', R: '#E52521', W: '#FFFFFF', T: '#FCBC74' }, x + 4, y + 6, false, true);
      } else if (ut === 'lakitu') {
        dm('lakitu_unmask', SPR_LAKITU, { K: '#000000', G: '#00A800', Y: '#FCBC3C', W: '#FFFFFF', S: '#93C5FD' }, x + 4, y + 2, false, true);
      } else if (ut === 'blooper') {
        dm('blooper_unmask', SPR_BLOOPER_1, { K: '#000000', W: '#FFFFFF' }, x + 4, y + 2, false, true);
      } else {
        dm('goomba_unmask', SPR_GOOMBA_1, { B: '#A44810', T: '#FDE68A', W: '#FFFFFF', K: '#000000' }, x + 4, y + 6, false, true);
      }
      return;
    }
    const fl = e.hurtFlash > 0 && Math.floor(game.tick * 30) % 2 === 0;
    const bKind = e.bossKind || 'bowser';
    if (bKind === 'boomboom') {
      const spin = e.shellSpinTimer > 0;
      const st = Math.floor(game.tick * (spin ? 18 : 8)) % 2;
      const palBB = fl
        ? { K: '#FFFFFF', O: '#FFFFFF', Y: '#FFFFFF', W: '#FFFFFF', R: '#FFFFFF' }
        : { K: '#000000', O: '#EA580C', Y: '#FACC15', W: '#FFFFFF', R: '#DC2626' };
      if (spin) {
        // Spiked retracted shell whirl during counter-dash
        ctx.fillStyle = '#000000'; ctx.fillRect(x + 2, y + 8, 22, 16);
        ctx.fillStyle = fl ? '#FFFFFF' : '#DC2626'; ctx.fillRect(x + 4, y + 10, 18, 12);
        ctx.fillStyle = '#FDE047'; ctx.fillRect(x + (st ? 6 : 12), y + 7, 6, 4);
      } else {
        dm((fl ? 'bb_f_' : 'bb_') + st, st ? SPR_BOOMBOOM_2 : SPR_BOOMBOOM_1, palBB, x + 2, y + 4, e.facing > 0, e.flipped);
      }
    } else if (bKind === 'koopaling') {
      const spin = e.shellSpinTimer > 0;
      const palKL = fl
        ? { K: '#FFFFFF', P: '#FFFFFF', G: '#FFFFFF', W: '#FFFFFF', Y: '#FFFFFF', R: '#FFFFFF', O: '#FFFFFF' }
        : { K: '#000000', P: '#A855F7', G: '#22C55E', W: '#FFFFFF', Y: '#FDE047', R: '#EF4444', O: '#F97316' };
      if (spin) {
        const st = Math.floor(game.tick * 22) % 2;
        ctx.fillStyle = '#000000'; ctx.fillRect(x + 3, y + 10, 20, 14);
        ctx.fillStyle = fl ? '#FFFFFF' : '#A855F7'; ctx.fillRect(x + 5, y + 12, 16, 10);
        ctx.fillStyle = '#FDE047'; ctx.fillRect(x + (st ? 7 : 13), y + 14, 6, 4);
      } else {
        dm(fl ? 'kl_f' : 'kl', SPR_KOOPALING, palKL, x + 2, y + 4, e.facing > 0, e.flipped);
      }
    } else if (bKind === 'kingboo') {
      const kbGlow = getCachedGlow('kboo_gl', 20, [
        [0, 'rgba(192, 132, 252, 0.36)'], [0.6, 'rgba(126, 34, 206, 0.16)'], [1, 'rgba(76, 29, 149, 0)'],
      ]);
      ctx.drawImage(kbGlow, x - 6, y - 6);
      const palKB = fl
        ? { K: '#FFFFFF', Y: '#FFFFFF', R: '#FFFFFF', W: '#FFFFFF' }
        : { K: '#1E1B4B', Y: '#FACC15', R: '#DC2626', W: '#FFFFFF' };
      const bob = Math.round(Math.sin(game.tick * 4) * 2);
      dm(fl ? 'kb_f' : 'kb', SPR_KING_BOO, palKB, x + 2, y + 2 + bob, e.facing > 0, e.flipped);
    } else {
      const pal = fl
        ? { G: '#FFFFFF', L: '#FFFFFF', D: '#E2E8F0', W: '#FFFFFF', Y: '#FFFFFF', O: '#E2E8F0', R: '#FFFFFF', K: '#FFFFFF' }
        : { G: '#00B800', L: '#58E028', D: '#006800', W: '#FFFFFF', Y: '#FCBC3C', O: '#C86818', R: '#E52521', K: '#000000' };
      const roar = e.fireTimer < 0.45 || Math.floor(game.tick * 4) % 2 === 1;
      dm((fl ? 'boss_fl_' : 'boss_') + (roar ? '2' : '1'), roar ? SPR_BOSS_2 : SPR_BOSS_1, pal, x - 3, y - 6, e.facing > 0, e.flipped);
    }
    if (!e.dead) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(x, y - 12, 26, 4);
      ctx.fillStyle = bKind === 'kingboo' ? '#C084FC' : (bKind === 'koopaling' ? '#38BDF8' : (bKind === 'boomboom' ? '#F59E0B' : '#E52521'));
      ctx.fillRect(x + 1, y - 11, Math.max(0, (e.hp / e.maxHp) * 24), 2);
    }
  }
}

function drawHazards(lvl, camX) {
  const flick = Math.floor(game.tick * 16) % 2;
  const drawOrb = (fx, fy) => {
    ctx.fillStyle = '#D82800';
    ctx.fillRect(fx - 3, fy - 4, 6, 8); ctx.fillRect(fx - 4, fy - 3, 8, 6);
    ctx.fillStyle = '#FC9838';
    ctx.fillRect(fx - 2, fy - 3, 4, 6); ctx.fillRect(fx - 3, fy - 2, 6, 4);
    ctx.fillStyle = flick ? '#FCFC80' : '#FFFFFF';
    ctx.fillRect(fx - 1, fy - 1, 3, 3);
  };
  for (const fb of lvl.fireBars) {
    const px = fb.x - camX; if (px < -90 || px > viewport.w + 90) continue;
    const cosA = Math.cos(fb.angle), sinA = Math.sin(fb.angle);
    for (let k = 0; k <= fb.count; k++) {
      drawOrb(Math.floor(px + cosA * (k * 8.5)), Math.floor(fb.y + sinA * (k * 8.5)));
      if (fb.doubleArm && k > 0) {
        drawOrb(Math.floor(px - cosA * (k * 8.5)), Math.floor(fb.y - sinA * (k * 8.5)));
      }
    }
  }
  for (const pd of lvl.podoboos) {
    if (pd.wait > 0) continue;
    const px = Math.floor(pd.x - camX), py = Math.floor(pd.y);
    const rising = pd.vy <= 0;
    const tailDir = rising ? 1 : -1;
    // Classic NES teardrop Podoboo flame
    ctx.fillStyle = '#D82800';
    ctx.fillRect(px - 5, py - 4, 10, 8);
    ctx.fillRect(px - 4, py - 6, 8, 12);
    ctx.fillRect(px - 2, py + tailDir * 6, 4, 3);
    ctx.fillRect(px - 1 + (flick ? 1 : -1), py + tailDir * 8, 2, 2);
    ctx.fillStyle = '#FC9838';
    ctx.fillRect(px - 4, py - 3, 8, 6);
    ctx.fillRect(px - 3, py - 5, 6, 10);
    ctx.fillStyle = '#FCFC80';
    ctx.fillRect(px - 2, py - 3, 4, 6);
    // Classic tiny dark flame eyes
    ctx.fillStyle = '#000000';
    ctx.fillRect(px - 3, py - (rising ? 2 : 0), 2, 2);
    ctx.fillRect(px + 1, py - (rising ? 2 : 0), 2, 2);
  }
  for (const bf of game.bossFlames) {
    const bx = Math.floor(bf.x - camX) - 4, by = Math.floor(bf.y) - 1;
    if (bf.magic) {
      // Koopaling / King Boo shimmering arcane magic wisp!
      const mgGlow = getCachedGlow('bmag_gl', 11, [
        [0, 'rgba(192, 132, 252, 0.55)'], [0.6, 'rgba(56, 189, 248, 0.28)'], [1, 'rgba(126, 34, 206, 0)'],
      ]);
      ctx.drawImage(mgGlow, bx - 2, by - 6);
      dm('bmag_' + flick, flick ? SPR_BOSS_FLAME_2 : SPR_BOSS_FLAME_1, {
        R: '#7E22CE', O: '#C084FC', Y: '#38BDF8', W: '#FFFFFF'
      }, bx, by, bf.vx > 0);
    } else {
      dm('bfl_' + flick, flick ? SPR_BOSS_FLAME_2 : SPR_BOSS_FLAME_1, {
        R: '#D82800', O: '#FC7400', Y: '#FCBC3C', W: '#FFFFFF'
      }, bx, by, bf.vx > 0);
    }
  }
}

const MARIO_PAL_NORM    = { R: '#E52521', B: '#1E52DC', D: '#12349C', S: '#FCB870', H: '#6E3008', Y: '#FFD038', W: '#FFFFFF', K: '#000000' };
const MARIO_PAL_FIRE    = { R: '#FFFFFF', B: '#E52521', D: '#A81410', S: '#FCB870', H: '#7C380C', Y: '#FFD038', W: '#FFE8B8', K: '#000000' };
const MARIO_PAL_ICE     = { R: '#38BDF8', B: '#E0F2FE', D: '#93C5FD', S: '#FCB870', H: '#0C4A6E', Y: '#FFD038', W: '#FFFFFF', K: '#000000' };
const MARIO_PAL_HAMMER  = { R: '#1E293B', B: '#0F172A', D: '#334155', S: '#FCB870', H: '#0F172A', Y: '#E2E8F0', W: '#FFFFFF', K: '#000000' };
const MARIO_PAL_FROG    = { R: '#22C55E', B: '#15803D', D: '#166534', S: '#FCB870', H: '#14532D', Y: '#FEF08A', W: '#FEF9C3', K: '#000000' };
const MARIO_PAL_TANOOKI = { R: '#9A4B16', B: '#B45309', D: '#78350F', S: '#FCB870', H: '#5C2808', Y: '#FDE68A', W: '#FEF3C7', K: '#000000' };
const MARIO_PAL_STARS = [
  { R: '#FFD54F', B: '#16A34A', D: '#117A38', S: '#FFE4B5', H: '#9A3412', Y: '#FFFFFF', W: '#FFFFFF', K: '#000000' },
  { R: '#38BDF8', B: '#E52521', D: '#A81410', S: '#FDE68A', H: '#1E3A8A', Y: '#FFFFFF', W: '#FFFFFF', K: '#000000' },
  { R: '#4ADE80', B: '#EA580C', D: '#B23E06', S: '#FFF3C4', H: '#065F46', Y: '#FFFFFF', W: '#FFFFFF', K: '#000000' },
  { R: '#F472B6', B: '#2563EB', D: '#1842B0', S: '#FFEDD5', H: '#831843', Y: '#FFD54F', W: '#FFFFFF', K: '#000000' },
];

const RUN_CYCLE = ['run1', 'run2', 'run3', 'run4'];

function drawMario(p, camX) {
  if (p.invulnTimer > 0 && Math.floor(game.tick * 22) % 2 === 0) return;
  const faceL = p.facing < 0;
  const yStep = p.ridingYoshi
    ? ((!p.onGround && (p.yoshiFlutter || 0) > 0)
      ? (Math.floor(game.tick * 22) % 2)
      : (Math.abs(p.vx) > 8 ? (Math.floor(p.animTimer) % 2) : 0))
    : 0;
  const x = Math.floor(p.x - camX) - 2;
  const marioX = p.ridingYoshi ? (x + (faceL ? 2 : -2)) : x;
  const saddleLift = p.ridingYoshi ? (7 - yStep) : 0;
  const y = Math.floor(p.y) - saddleLift;

  // Classic SMB3 Tanooki Suit Jizo Stone Statue!
  if ((p.statueTimer || 0) > 0) {
    const warnBlink = p.statueTimer < 0.9 && Math.floor(game.tick * 18) % 2 === 0;
    const sx = x + 1, sy = Math.floor(p.y + p.h) - 22;
    const stoneDark = warnBlink ? '#475569' : '#334155';
    const stoneMid  = warnBlink ? '#CBD5E1' : '#94A3B8';
    const stoneHi   = warnBlink ? '#FFFFFF' : '#E2E8F0';
    // Carved stone outline + rounded Jizo head & body
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(sx + 2, sy, 10, 8);
    ctx.fillRect(sx + 1, sy + 7, 12, 11);
    ctx.fillRect(sx, sy + 18, 14, 4);
    // Stone body fill & bevel highlights
    ctx.fillStyle = stoneMid;
    ctx.fillRect(sx + 3, sy + 1, 8, 6);
    ctx.fillRect(sx + 2, sy + 8, 10, 9);
    ctx.fillRect(sx + 1, sy + 19, 12, 2);
    ctx.fillStyle = stoneHi;
    ctx.fillRect(sx + 3, sy + 1, 3, 5);
    ctx.fillRect(sx + 2, sy + 8, 3, 8);
    ctx.fillRect(sx + 1, sy + 19, 10, 1);
    // Serene closed stone eyes + classic red Jizo scarf bib!
    ctx.fillStyle = stoneDark;
    ctx.fillRect(sx + 4, sy + 4, 2, 1);
    ctx.fillRect(sx + 8, sy + 4, 2, 1);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(sx + 3, sy + 8, 8, 3);
    ctx.fillRect(sx + 4, sy + 11, 6, 1);
    ctx.fillStyle = '#FCA5A5';
    ctx.fillRect(sx + 4, sy + 8, 3, 1);
    return;
  }

  const big = p.power > 0, fire = p.power === 2, raccoon = p.power === 3, ice = p.power === 4, hammer = p.power === 5, frog = p.power === 6, tanooki = p.power === 7;
  const hasRaccoon = raccoon || tanooki;

  if (p.ridingYoshi) {
    const yx = x - 2, yy = Math.floor(p.y + p.h) - 19;
    const tongueOut = (p.yoshiTongueTimer || 0) > 0;
    const palYo = p.yoshiMouthFire
      ? { K: '#000000', G: '#22C55E', W: '#FEF08A', R: '#EF4444', O: '#F97316' }
      : { K: '#000000', G: '#22C55E', W: '#FFFFFF', R: '#EF4444', O: '#F97316' };
    if (tongueOut) {
      const tProg = Math.sin((p.yoshiTongueTimer / 0.22) * Math.PI);
      const tLen = Math.max(6, Math.round(32 * tProg));
      const tx0 = faceL ? (yx + 2 - tLen) : (yx + 18);
      const ty0 = yy + 8;
      ctx.fillStyle = '#000000';
      ctx.fillRect(tx0 - 1, ty0 - 1, tLen + 2, 5);
      ctx.fillStyle = '#FB7185';
      ctx.fillRect(tx0, ty0, tLen, 3);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(faceL ? tx0 : tx0 + tLen - 4, ty0 - 1, 4, 5);
    }
    const yKey = (p.yoshiMouthFire ? 'yof_' : 'yo_') + (tongueOut ? 'm' : yStep);
    dm(yKey, tongueOut ? SPR_YOSHI_MOUTH : (yStep ? SPR_YOSHI_2 : SPR_YOSHI_1), palYo, yx, yy, faceL);
  }

  let palKey = tanooki ? 'tan' : (hammer ? 'ham' : (frog ? 'frog' : (fire ? 'fire' : (ice ? 'ice' : 'norm'))));
  let pal = tanooki ? MARIO_PAL_TANOOKI : (hammer ? MARIO_PAL_HAMMER : (frog ? MARIO_PAL_FROG : (fire ? MARIO_PAL_FIRE : (ice ? MARIO_PAL_ICE : MARIO_PAL_NORM))));

  if (p.starTimer > 0) {
    const idx = Math.floor(game.tick * 16) % 4;
    palKey = 'star_' + idx;
    pal = MARIO_PAL_STARS[idx];
  }

  const spinFlip = !p.ridingYoshi && (p.spinning || (p.groundPound && p.gpHang > 0)) && (Math.floor(game.tick * 30) % 2 === 1);
  const tailSpinFlip = !p.ridingYoshi && hasRaccoon && p.tailTimer > 0 && (Math.floor(p.tailTimer * 28) % 2 === 1);
  const flipX = p.climbingVine
    ? (Math.floor(p.animTimer) % 2 === 1)
    : ((!p.ridingYoshi && p.wallSlideDir) ? (p.wallSlideDir > 0) : (((p.facing < 0) !== tailSpinFlip) !== spinFlip));
  const step = Math.floor(p.animTimer) % 4;
  const underwater = activeTheme() === 'underwater' || activeTheme() === 'shipwreck';

  const showSmall = !big || (p.growTimer > 0 && Math.floor(p.growTimer * 28) % 2 === 1);
  const onClimb = !!p.climbingVine || (game.mode === 'flag_anim' && (game.flagAnimPhase === 0 || game.flagAnimPhase === 1));
  const SWIM_CYCLE = ['swim1', 'swim2', 'swim3', 'swim2'];
  const swimFrame = () => SWIM_CYCLE[Math.floor(p.animTimer) % 4];

  if (showSmall) {
    let frame = 'idle';
    if (game.mode === 'dying') frame = 'die';
    else if (p.ridingYoshi) frame = 'idle'; // Seated on Yoshi's saddle — Yoshi's legs animate below!
    else if (onClimb) frame = 'climb';
    else if (!p.onGround) frame = underwater ? swimFrame() : 'jump';
    else if (p.skidding) frame = 'skid';
    else if (Math.abs(p.vx) > 8) frame = RUN_CYCLE[step];
    const rows = MARIO_SMALL[frame];
    const sy = y + p.h - rows.length;
    dm(`ms_${palKey}_${frame}`, rows, pal, marioX, sy, flipX, false);
  } else {
    let frame = 'idle';
    if (p.ridingYoshi) {
      // Seated cleanly on Yoshi's saddle: duck when ducking, point forward during tongue attack, otherwise seated idle!
      if (p.ducking) frame = 'duck';
      else if ((p.yoshiTongueTimer || 0) > 0) frame = 'fire';
      else frame = 'idle';
    } else if (onClimb) frame = 'climb';
    else if (p.ducking) frame = 'duck';
    else if ((fire || ice) && p.fireCooldown > 0.14 && p.onGround) frame = 'fire';
    else if (!p.onGround) frame = underwater ? swimFrame() : 'jump';
    else if (p.skidding) frame = 'skid';
    else if (Math.abs(p.vx) > 8) frame = RUN_CYCLE[step];
    const rows = MARIO_BIG[frame];
    const sy = y + p.h - rows.length;

    // Raccoon / Tanooki striped tail drawn behind Mario (wags up/down when fluttering/flying!)
    if (hasRaccoon) {
      const dir = flipX ? -1 : 1;
      const tailWag = (p.flutterTimer > 0 || p.flyTimer > 0)
        ? (Math.floor(game.tick * 24) % 2 === 0 ? -2 : 2)
        : (Math.abs(p.vx) > 10 ? (step % 2 === 0 ? -1 : 1) : 0);
      const baseTx = dir > 0 ? (marioX - 5) : (marioX + 14);
      const baseTy = sy + (p.ducking ? 12 : 14) + tailWag;
      ctx.fillStyle = '#000000';
      ctx.fillRect(baseTx - 1, baseTy - 1, 9, 7);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(baseTx, baseTy, 7, 5);
      ctx.fillStyle = '#5C2406';
      ctx.fillRect(baseTx + 1, baseTy, 2, 5);
      ctx.fillRect(baseTx + 4, baseTy, 2, 5);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(dir > 0 ? baseTx : baseTx + 6, baseTy + 1, 1, 3);
    }

    dm(`mb_${palKey}_${frame}`, rows, pal, marioX, sy, flipX, false);

    // Clearly visible pointed SMB3 Raccoon / Tanooki ears (4×5 triangles) + sweeping tail-whip arc
    if (hasRaccoon) {
      const bounceY = (frame === 'run2' || frame === 'run4') ? 1 : 0;
      const earY = sy + bounceY - 4;
      const earX1 = flipX ? marioX + 4 : marioX + 3;
      const earX2 = flipX ? marioX + 9 : marioX + 8;
      for (const ex of [earX1, earX2]) {
        // Pointed triangular black outline
        ctx.fillStyle = '#000000';
        ctx.fillRect(ex + 1, earY, 2, 1);
        ctx.fillRect(ex, earY + 1, 4, 4);
        // Warm raccoon brown outer fur
        ctx.fillStyle = '#B45309';
        ctx.fillRect(ex + 1, earY + 1, 2, 4);
        // Bright cream inner ear highlight
        ctx.fillStyle = '#FEF3C7';
        ctx.fillRect(ex + 1, earY + 3, 2, 2);
      }
      if (p.tailTimer > 0) {
        // Golden-brown whipping swoosh arc across front/back of Mario
        const sweepX = p.facing > 0 ? (x + 12) : (x - 8);
        const sweepY = sy + 14;
        ctx.fillStyle = '#FDE68A';
        ctx.fillRect(sweepX, sweepY, 12, 3);
        ctx.fillStyle = '#EA580C';
        ctx.fillRect(sweepX + 2, sweepY + 1, 8, 2);
        ctx.fillStyle = '#5C2406';
        ctx.fillRect(sweepX + 4, sweepY + 1, 2, 2);
        ctx.fillRect(sweepX + 8, sweepY + 1, 2, 2);
      }
    }
  }
}

