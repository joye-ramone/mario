/**
 * Seeded 32-level Remix B procedural campaign + campaign level router & Debug biome overrides.
 * Shares all geometry/entity primitives from src/levels/builder.js.
 */
import { REMIX_META, TILE } from '../config.js';
import { game, save } from '../state.js';
import { createLevelContext } from './builder.js';
import { buildClassicLevel } from './classic.js';

export function buildRemixLevel(worldIdx, seed = 1985) {
  // Deterministic seeded 36-level Remix B campaign — 9 Worlds including Desert, Ghost House, Sky Airship & Volcano!
  const REMIX_SPECS = [
    // World 1
    { arch: 'ground',      theme: 'overworld',   W: 214, time: 400, bonus: { variant: 'classic' } },
    { arch: 'underground', theme: 'underground', W: 214, time: 400, bonus: { variant: 'classic' }, warpType: '1-2' },
    { arch: 'treetop',     theme: 'sky',         W: 196, time: 360 },
    { arch: 'castle',      theme: 'castle',      W: 184, time: 360, bossType: 'goomba', bossHp: 5 },
    // World 2 (2-1 Remix -> Desert!)
    { arch: 'desert',      theme: 'desert',      W: 206, time: 380, quicksand: true, angrySun: true },
    { arch: 'underwater',  theme: 'underwater',  W: 192, time: 400, whirlpools: 2 },
    { arch: 'bridge',      theme: 'overworld',   W: 218, time: 360, cheepSpawner: true },
    { arch: 'castle',      theme: 'castle',      W: 190, time: 360, bossType: 'koopa', bossHp: 5, wrapLifts: true },
    // World 3 (3-2 Remix -> Ghost House!)
    { arch: 'ground',      theme: 'night',       W: 212, time: 400, bonus: { variant: 'vault' }, hasVine: true, hammerBros: true },
    { arch: 'ghost',       theme: 'ghost',       W: 196, time: 380 },
    { arch: 'treetop',     theme: 'sky',         W: 204, time: 360, pulleys: 2 },
    { arch: 'castle',      theme: 'castle',      W: 188, time: 360, bossType: 'buzzy', bossHp: 6 },
    // World 4
    { arch: 'ground',      theme: 'overworld',   W: 210, time: 400, bonus: { variant: 'stepped' }, lakitu: true },
    { arch: 'underground', theme: 'underground', W: 216, time: 400, bonus: { variant: 'classic' }, warpType: '4-2', hasVine: true },
    { arch: 'treetop',     theme: 'mushroom',    W: 202, time: 360, pulleys: 2 },
    { arch: 'castle',      theme: 'castle',      W: 208, time: 400, mazeGates: 2, bossType: 'spiny', bossHp: 6 },
    // World 5
    { arch: 'ground',      theme: 'snow',        W: 208, time: 400, bonus: { variant: 'classic' }, hasVine: true, bulletStorm: true, springs: true },
    { arch: 'ground',      theme: 'snow',        W: 212, time: 400, bonus: { kind: 'water' }, blasters: true, hammerBros: true, springs: true },
    { arch: 'treetop',     theme: 'sky',         W: 202, time: 360, bulletStorm: true },
    { arch: 'castle',      theme: 'castle',      W: 192, time: 380, bossType: 'lakitu', bossHp: 6, wrapLifts: true, longBars: true },
    // World 6
    { arch: 'ground',      theme: 'night',       W: 210, time: 400, lakitu: true },
    { arch: 'ground',      theme: 'night',       W: 216, time: 400, bonus: { kind: 'water' }, hasVine: true, pipeHeavy: true },
    { arch: 'treetop',     theme: 'snow',        W: 204, time: 360, bulletStorm: true, springs: true, wrapLifts: true },
    { arch: 'castle',      theme: 'castle',      W: 192, time: 380, bossType: 'blooper', bossHp: 7, throwsHammers: true },
    // World 7 (7-1 Remix -> Sky Airship!)
    { arch: 'airship',     theme: 'airship',     W: 210, time: 380, bulletStorm: true },
    { arch: 'underwater',  theme: 'underwater',  W: 198, time: 400, whirlpools: 3, exitYardTheme: 'night' },
    { arch: 'bridge',      theme: 'overworld',   W: 222, time: 360, cheepSpawner: true, hardBridge: true },
    { arch: 'castle',      theme: 'castle',      W: 210, time: 400, mazeGates: 2, bossType: 'hammerbro', bossHp: 7, throwsHammers: true },
    // World 8 (8-2 Remix -> Volcanic Dark Land!)
    { arch: 'ground',      theme: 'overworld',   W: 304, time: 300, bonus: { variant: 'vault' }, springs: true, marathon: true },
    { arch: 'volcano',     theme: 'volcano',     W: 212, time: 380, hasBoss: false },
    { arch: 'ground',      theme: 'overworld',   W: 230, time: 360, hammerBros: true, bulletStorm: true, ramparts: true },
    { arch: 'castle',      theme: 'castle',      W: 220, time: 400, mazeGates: 1, waterCastle84: true, bossType: null, bossHp: 8, throwsHammers: true },
    // World 9: Classic Realms Bonus Tour (Always Unlocked!)
    { arch: 'desert',      theme: 'desert',      W: 208, time: 360, quicksand: true, angrySun: true },
    { arch: 'ghost',       theme: 'ghost',       W: 198, time: 380 },
    { arch: 'airship',     theme: 'airship',     W: 212, time: 380, bulletStorm: true },
    { arch: 'volcano',     theme: 'volcano',     W: 214, time: 400, hasBoss: true, bossHp: 8, throwsHammers: true },
    // World 10: Lost Worlds Bonus Tour (Always Unlocked!)
    { arch: 'jungle',      theme: 'jungle',      W: 206, time: 360 },
    { arch: 'giant',       theme: 'giant',       W: 204, time: 360 },
    { arch: 'shipwreck',   theme: 'shipwreck',   W: 196, time: 400, whirlpools: 2, exitYardTheme: 'night' },
    { arch: 'star_road',   theme: 'star_road',   W: 210, time: 400 },
  ];

  const idx = Math.max(0, Math.min(39, worldIdx | 0));
  const spec = REMIX_SPECS[idx];
  const meta = REMIX_META[idx];
  const worldNum = Math.floor(idx / 4); // 0..8 difficulty tier

  // Mulberry32 deterministic PRNG seeded per (seed, worldIdx)
  let st = (((seed | 0) * 2654435761) ^ ((idx + 1) * 2246822519) ^ 0x9E3779B9) >>> 0;
  const rnd = () => {
    st = (st + 0x6D2B79F5) >>> 0;
    let t = Math.imul(st ^ (st >>> 15), 1 | st);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  const H = 14, W = spec.W;
  const {
    ctx, fill, set: setG, rect: rectG, ground: groundG, pipe: pipeG, stairs: stairsG, canopy: canopyG,
    addBlaster: addBlasterG, addFireBar: addFireBarG, addPodoboo, addCastleEnd: addCastleEndG, wrap: baseWrap,
  } = createLevelContext(10 * 16);
  const g = fill(W);
  const {
    enemies, platforms, pulleys, fireBars, podoboos, plants, blasters,
    warpPipes, warpZonePipes, trunks, springs, whirlpools, mazeSections, doors,
  } = ctx;

  const set = (c, r, ch) => setG(g, c, r, ch);
  const rect = (c0, r0, w, h, ch) => rectG(g, c0, r0, w, h, ch);
  const ground = (c0, c1, ch = 'G') => groundG(g, c0, c1, ch);
  const pipe = (c, topRow, withPlant = false) => pipeG(g, c, topRow, withPlant, plants);
  const stairs = (c0, steps, dir = 1) => stairsG(g, c0, steps, dir);
  const canopy = (c0, row, w) => canopyG(g, c0, row, w);
  const addBlaster = (c, topRow) => addBlasterG(g, c, topRow, 1.0 + rnd() * 1.4);
  const addFireBar = (c, r, speed = 2.1, count = 5, angle = 0, doubleArm = false) => addFireBarG(g, c, r, speed, count, angle, doubleArm);
  const addCastleEnd = (bridgeStart, bridgeLen, bossOpts, npcType) => {
    addCastleEndG(g, W, bridgeStart, bridgeLen, bossOpts, npcType);
    rect(W - 3, 2, 3, 10, 'X');
  };

  let flagCol = 0, checkpointCol = 0, spawn = ctx.spawn;
  let warpZoneBanner = null, vineReturnCol = 0, cloudWarpConfig = null, exitGoalPipe = null;
  let cheepSpawner = !!spec.cheepSpawner, bulletStorm = !!spec.bulletStorm, bowserFireApproach = false;

    const pickGroundEnemy = (c, allowTough = true) => {
    const pool = worldNum === 0
      ? ['goomba', 'goomba', 'koopa']
      : worldNum <= 2
        ? ['goomba', 'koopa', 'koopa', 'paratroopa']
        : worldNum <= 5
          ? ['buzzy', 'koopa', 'paratroopa', 'goomba']
          : ['buzzy', 'koopa', 'paratroopa', 'buzzy'];
    const t = allowTough ? pick(pool) : pick(['goomba', 'koopa']);
    if (t === 'koopa') enemies.push({ type: 'koopa', color: rnd() < 0.45 ? 'red' : 'green', x: c * 16, y: 10 * 16 });
    else if (t === 'paratroopa') enemies.push({ type: 'paratroopa', color: 'green', x: c * 16, y: 10 * 16 });
    else if (t === 'buzzy') enemies.push({ type: 'buzzy', x: c * 16, y: 11 * 16 });
    else enemies.push({ type: 'goomba', x: c * 16, y: 11 * 16 });
  };

  /* ---------- 1. GROUND ARCHETYPE (Overworld / Night / Snow) ---------- */
  if (spec.arch === 'ground') {
    const endZoneStart = W - 26;
    ground(0, 17);
    // Opening power-up block row (randomized pattern!)
    const pCol = ri(9, 12);
    set(pCol, 8, 'M'); set(pCol + 2, 8, '?');
    if (rnd() < 0.6) { set(pCol + 1, 8, 'B'); set(pCol + 3, 8, 'B'); }
    if (spec.lakitu) enemies.push({ type: 'lakitu', x: 22 * 16, y: 2.2 * 16, throwTimer: Math.max(1.3, 1.8 - worldNum * 0.06) });

    let cur = 18;
    let placedBonus = false, placedVine = false, placedStar = false, placed1Up = false, placedCp = false;
    let bonusEnterPipe = null, bonusExitCol = -1;
    const cpTarget = Math.floor(W * 0.47);
    const exitPipeTarget = Math.floor(W * 0.74);

    while (cur < endZoneStart - 16) {
      // Optional safe jumpable chasm (never on flatSprint, never right at checkpoint)
      const wantGap = !spec.flatSprint && cur > 28 && cur < endZoneStart - 22 && Math.abs(cur - cpTarget) > 8 && Math.abs(cur - exitPipeTarget) > 8 && rnd() < (spec.marathon ? 0.55 : 0.36);
      if (wantGap) {
        const gapW = ri(2, worldNum >= 5 ? 4 : 3);
        for (let c = cur; c < cur + gapW; c++) set(c, (c === cur || c === cur + gapW - 1) ? 7 : 6, 'o');
        cur += gapW;
      }

      // Reserve clean checkpoint flat pad near midpoint
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 10);
        checkpointCol = cur + 4;
        set(cur + 7, 8, 'M');
        if (!placed1Up) { set(cur + 8, 4, '1'); placed1Up = true; }
        cur += 11;
        placedCp = true;
        continue;
      }

      // Reserve clean emergence pipe for bonus room around 74% mark
      if (spec.bonus && placedBonus && bonusExitCol < 0 && cur >= exitPipeTarget) {
        ground(cur, cur + 11);
        bonusExitCol = cur + 4;
        pipe(bonusExitCol, 10, false);
        pickGroundEnemy(cur + 8);
        cur += 12;
        continue;
      }

      const rem = endZoneStart - cur;
      const chunkW = Math.min(rem, ri(16, 22));
      ground(cur, cur + chunkW - 1);

      // Choose a modular NES chunk flavor appropriate to this stage!
      const flavors = ['pipes', 'terrace', 'stairs', 'arches'];
      if (spec.pipeHeavy) flavors.push('pipes', 'pipes');
      if (spec.blasters) flavors.push('blasters', 'blasters');
      if (spec.hammerBros) flavors.push('hammerbro', 'hammerbro');
      if (spec.ramparts) flavors.push('hammerbro', 'hammerbro', 'hammerbro');
      if (spec.springs) flavors.push('spring');
      const flav = pick(flavors);

      if (spec.bonus && !placedBonus && cur >= 34 && cur < cpTarget - 8 && chunkW >= 16) {
        // Bonus Room Entry Pipe chunk!
        const pc = cur + 6;
        const pr = pick([8, 9]);
        pipe(pc, pr, false);
        bonusEnterPipe = { col: pc, topRow: pr, kind: spec.bonus.kind, variant: spec.bonus.variant };
        set(pc - 3, 8, '?'); set(pc + 4, 8, 'C');
        pickGroundEnemy(cur + 12);
        placedBonus = true;
      } else if (spec.hasVine && !placedVine && cur >= 48 && cur < endZoneStart - 34 && chunkW >= 16) {
        // Cloud Heaven Beanstalk Vine chunk!
        rect(cur + 3, 8, 9, 1, 'B');
        set(cur + 7, 8, 'V');
        set(cur + 5, 8, 'M');
        pickGroundEnemy(cur + 4); pickGroundEnemy(cur + 11);
        placedVine = true;
      } else if (flav === 'pipes') {
        const p1 = cur + 3, p2 = cur + 10;
        pipe(p1, ri(8, 10), rnd() < 0.75);
        if (p2 + 2 < cur + chunkW) pipe(p2, ri(8, 10), rnd() < 0.8);
        pickGroundEnemy(cur + 7);
        if (cur + 14 < cur + chunkW) pickGroundEnemy(cur + 14);
      } else if (flav === 'blasters') {
        addBlaster(cur + 4, ri(8, 10));
        if (cur + 12 < cur + chunkW) addBlaster(cur + 12, ri(7, 9));
        set(cur + 8, 7, !placedStar ? (placedStar = true, 'S') : '?');
        pickGroundEnemy(cur + 9);
      } else if (flav === 'hammerbro') {
        const rw = Math.min(10, chunkW - 5);
        rect(cur + 3, 8, rw, 1, 'B');
        if (rnd() < 0.65) rect(cur + 4, 4, Math.max(5, rw - 2), 1, 'B');
        set(cur + 3 + Math.floor(rw / 2), 8, rnd() < 0.5 ? 'M' : 'C');
        enemies.push({ type: 'hammerbro', x: (cur + 5) * 16, y: 8 * 16 - 20, minX: (cur + 3) * 16, maxX: (cur + 2 + rw) * 16, throwTimer: 0.95 + rnd() * 0.4, jumpTimer: 2.1 + rnd() * 0.5 });
        if (spec.ramparts && rnd() < 0.65) {
          enemies.push({ type: 'hammerbro', x: (cur + 7) * 16, y: 12 * 16 - 20, minX: (cur + 3) * 16, maxX: (cur + 3 + rw) * 16, throwTimer: 1.5, jumpTimer: 2.4 });
        }
      } else if (flav === 'spring') {
        springs.push({ col: cur + 4, groundRow: 12, comp: 0 });
        rect(cur + 7, 5, Math.min(8, chunkW - 8), 1, 'B');
        for (let c = cur + 8; c < cur + Math.min(14, chunkW - 2); c++) set(c, 4, 'o');
        set(cur + 10, 5, rnd() < 0.5 ? 'M' : '?');
        pickGroundEnemy(cur + 11);
      } else if (flav === 'stairs') {
        const sh = ri(3, 5);
        stairs(cur + 3, sh, 1);
        if (cur + 3 + sh * 2 + 2 < cur + chunkW) stairs(cur + 4 + sh, sh, -1);
        for (let c = cur + 4; c < cur + 4 + sh; c++) set(c, 5, 'o');
        pickGroundEnemy(cur + chunkW - 4);
      } else {
        // Brick Terrace / Coin Arches
        const tw = Math.min(10, chunkW - 6);
        rect(cur + 3, 8, tw, 1, 'B');
        set(cur + 3 + Math.floor(tw / 2), 8, !placedStar && cur > cpTarget ? (placedStar = true, 'S') : (rnd() < 0.45 ? 'M' : '?'));
        if (rnd() < 0.55) {
          rect(cur + 5, 4, Math.max(4, tw - 4), 1, 'B');
          set(cur + 6, 4, !placed1Up ? (placed1Up = true, '1') : 'C');
        }
        for (let c = cur + 4; c < cur + 3 + tw; c += 2) set(c, 6, 'o');
        pickGroundEnemy(cur + 5);
        if (cur + 12 < cur + chunkW) pickGroundEnemy(cur + 12);
      }
      cur += chunkW;
    }

    // Clean End Zone + Guaranteed Bonus Exit Pipe (if not yet placed) + 8-Step Pyramid + Flagpole!
    ground(cur, W - 1);
    if (bonusEnterPipe) {
      if (bonusExitCol < 0) {
        bonusExitCol = Math.max(cur + 1, endZoneStart - 4);
        pipe(bonusExitCol, 10, false);
      }
      warpPipes.push({ col: bonusEnterPipe.col, topRow: bonusEnterPipe.topRow, exitCol: bonusExitCol, exitRow: 10, kind: bonusEnterPipe.kind, variant: bonusEnterPipe.variant });
    }
    if (spec.hasVine) vineReturnCol = Math.min(W - 30, Math.max(cur - 8, endZoneStart - 12));
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.48);
    const stCol = W - 22;
    stairs(stCol, 8, 1); rect(stCol + 8, 4, 1, 8, 'X'); flagCol = W - 11;
  }

  /* ---------- 2. UNDERGROUND ARCHETYPE (1-2, 4-2) ---------- */
  else if (spec.arch === 'underground') {
    rect(0, 1, W - 4, 1, 'B');
    ground(0, 44); ground(48, 88); ground(92, 134); ground(154, W - 1);
    // Opening cavern blocks
    set(10, 8, 'M'); set(12, 8, '?'); set(14, 8, '?');
    pickGroundEnemy(18, false); pickGroundEnemy(22, false);
    // Randomize cavern obstacles across 3 main segments
    for (let seg = 0; seg < 3; seg++) {
      const s0 = seg === 0 ? 24 : (seg === 1 ? 52 : 96);
      const s1 = seg === 0 ? 42 : (seg === 1 ? 84 : 130);
      if (seg === 1) {
        checkpointCol = 76;
        rect(55, 8, 8, 1, 'B'); set(58, 8, 'M'); set(61, 4, '1');
        if (spec.hasVine) {
          rect(64, 8, 5, 1, 'B');
          set(66, 8, 'V');
          set(65, 1, '.'); set(66, 1, '.'); set(67, 1, '.');
          vineReturnCol = 128;
          cloudWarpConfig = {
            pipes: [
              { col: 14, topRow: 8, destWorldIdx: 20, label: '6-1' },
              { col: 22, topRow: 8, destWorldIdx: 24, label: '7-1' },
              { col: 30, topRow: 8, destWorldIdx: 28, label: '8-1' },
            ]
          };
        }
        for (let c = 56; c <= 62; c++) set(c, 10, 'o');
        enemies.push({ type: 'buzzy', x: 63 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 70 * 16, y: 10 * 16 });
      } else if (seg === 2) {
        const pA = ri(98, 102), pB = pA + 14;
        pipe(pA, 8, false);
        pipe(pB, 10, false);
        warpPipes.push({ col: pA, topRow: 8, exitCol: pB, exitRow: 10, variant: pick(['classic', 'stepped', 'vault']) });
        pipe(pA + 7, 9, true);
        enemies.push({ type: 'buzzy', x: (pA + 4) * 16, y: 11 * 16 }, { type: 'koopa', color: 'green', x: (pB + 5) * 16, y: 10 * 16 });
        rect(pB + 4, 8, 7, 1, 'B'); set(pB + 7, 8, 'M');
      } else {
        const mode = ri(0, 1);
        if (mode === 0) {
          rect(26, 9, 4, 3, 'B'); rect(33, 7, 4, 5, 'B');
          for (let c = 27; c <= 36; c += 2) set(c, 5, 'o');
        } else {
          pipe(27, 9, true); pipe(35, 8, true);
          for (let c = 29; c <= 34; c++) set(c, 6, 'o');
        }
        enemies.push({ type: 'buzzy', x: 31 * 16, y: 11 * 16 }, { type: 'goomba', x: 39 * 16, y: 11 * 16 });
      }
      if (seg < 2) {
        const gc = s1 + 3;
        set(gc, 8, 'o'); set(gc + 1, 7, 'o'); set(gc + 2, 8, 'o');
      }
    }
    // Wrapping Vertical Elevator Shaft (cols 135..153)!
    const dirA = rnd() < 0.5 ? -1 : 1;
    platforms.push(
      { x: 138 * 16, y: 9 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 36 + worldNum * 2, dir: dirA },
      { x: 145 * 16, y: 5 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 36 + worldNum * 2, dir: -dirA }
    );
    set(139, 4, 'o'); set(140, 4, 'o'); set(146, 3, 'o'); set(147, 3, 'o');
    enemies.push({ type: 'buzzy', x: 158 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 162 * 16, y: 10 * 16 });
    // Horizontal Exit Pipe -> Outdoor Flagpole Yard + Ceiling-Run Warp Zone past it!
    const exCol = W - 45;
    for (let r = 3; r < 12; r++) { set(exCol + 2, r, '{'); set(exCol + 3, r, '}'); }
    rect(exCol + 4, 3, 2, 9, 'B');
    set(exCol, 10, 'E'); set(exCol + 1, 10, 'E'); set(exCol, 11, 'E'); set(exCol + 1, 11, 'E');
    exitGoalPipe = { col: exCol, topRow: 10 };
    rect(W - 4, 0, 4, 12, 'B');
    if (spec.warpType === '1-2') {
      pipe(W - 34, 9, false); pipe(W - 26, 9, false); pipe(W - 18, 9, false);
      warpZoneBanner = { col: W - 25, row: 4 };
      warpZonePipes.push(
        { col: W - 34, topRow: 9, destWorldIdx: 4,  label: '2-1' },
        { col: W - 26, topRow: 9, destWorldIdx: 8,  label: '3-1' },
        { col: W - 18, topRow: 9, destWorldIdx: 12, label: '4-1' }
      );
    } else {
      pipe(W - 22, 9, false);
      warpZoneBanner = { col: W - 21, row: 4 };
      warpZonePipes.push({ col: W - 22, topRow: 9, destWorldIdx: 16, label: '5-1' });
    }
  }

  /* ---------- 3. TREETOP / MUSHROOM ARCHETYPE (1-3, 3-3, 4-3, 5-3, 6-3) ---------- */
  else if (spec.arch === 'treetop') {
    const endStart = W - 26;
    ground(0, 15); ground(endStart, W - 1);
    set(9, 8, 'M'); set(11, 8, '?');
    let cur = 18, prevRow = 9, placedCp = false, pulleyCount = 0;
    const cpTarget = Math.floor(W * 0.45);
    while (cur < endStart - 14) {
      if (!placedCp && cur >= cpTarget) {
        const r = ri(7, 9);
        canopy(cur, r, 12);
        set(cur + 4, r - 4, 'M');
        checkpointCol = cur + 7;
        cur += 14; prevRow = r; placedCp = true;
        continue;
      }
      const roll = rnd();
      if (pulleyCount < (spec.pulleys || 1) && cur > 45 && cur < endStart - 28 && roll < 0.28) {
        // Twin Pulley Scale!
        pulleys.push({ xA: (cur + 1) * 16, xB: (cur + 9) * 16, yA: 7.5 * 16, yB: 9 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
        set(cur + 2, 5, 'o'); set(cur + 3, 5, 'o'); set(cur + 10, 6, 'o'); set(cur + 11, 6, 'o');
        cur += 14; prevRow = 8; pulleyCount++;
      } else if (spec.wrapLifts && cur > 50 && cur < endStart - 26 && roll < 0.45) {
        // Wrapping Vertical Elevators!
        platforms.push(
          { x: (cur + 1) * 16, y: 9 * 16, w: 40, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 38, dir: -1 },
          { x: (cur + 7) * 16, y: 5 * 16, w: 40, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 38, dir: 1 }
        );
        cur += 12; prevRow = 8;
      } else if (cur > 30 && cur < endStart - 22 && roll < 0.58) {
        // Moving horizontal or falling platform pair!
        if (rnd() < 0.55) {
          platforms.push({ x: (cur + 1) * 16, y: prevRow * 16, w: 44, h: 8, axis: 'x', min: cur * 16, max: (cur + 7) * 16, speed: 40 + worldNum * 2, dir: 1 });
          set(cur + 4, prevRow - 3, 'o'); set(cur + 5, prevRow - 3, 'o');
          cur += 12;
        } else {
          platforms.push(
            { x: (cur + 1) * 16, y: 9 * 16, w: 40, h: 8, kind: 'fall', vy: 0, triggered: false },
            { x: (cur + 6) * 16, y: 8 * 16, w: 40, h: 8, kind: 'fall', vy: 0, triggered: false }
          );
          cur += 11; prevRow = 8;
        }
      } else {
        // Guaranteed-reachable Canopy / Mushroom Island (|Δrow| <= 2, gap 2..3)!
        const nextRow = Math.max(6, Math.min(10, prevRow + ri(-2, 2)));
        const cw = Math.min(endStart - cur - 2, ri(8, 12));
        if (cw < 6) break;
        canopy(cur, nextRow, cw);
        if (rnd() < 0.55) {
          for (let c = cur + 1; c < cur + cw - 1; c += 2) set(c, nextRow - 2, 'o');
        } else {
          set(cur + Math.floor(cw / 2), Math.max(2, nextRow - 4), rnd() < 0.35 ? 'M' : '?');
        }
        if (spec.springs && cur < cpTarget && rnd() < 0.35 && nextRow >= 8) {
          springs.push({ col: cur + 2, groundRow: nextRow, comp: 0 });
        } else if (rnd() < 0.78) {
          const et = pick(['koopa', 'paratroopa', 'goomba']);
          if (et === 'koopa') enemies.push({ type: 'koopa', color: 'red', x: (cur + Math.floor(cw / 2)) * 16, y: (nextRow - 2) * 16 });
          else if (et === 'paratroopa') enemies.push({ type: 'paratroopa', color: rnd() < 0.4 ? 'red' : 'green', x: (cur + Math.floor(cw / 2)) * 16, y: (nextRow - 2) * 16, baseY: (nextRow - 2) * 16, amp: 24 });
          else enemies.push({ type: 'goomba', x: (cur + Math.floor(cw / 2)) * 16, y: (nextRow - 1) * 16 });
        }
        cur += cw + ri(2, 3);
        prevRow = nextRow;
      }
    }
    // Guarantee safe bridge to endStart if gap > 2
    if (endStart - cur > 2) canopy(cur, 9, Math.max(4, endStart - cur - 2));
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.45);
    stairs(endStart + 4, 7, 1); rect(endStart + 11, 5, 1, 7, 'X'); flagCol = endStart + 16;
  }

  /* ---------- 4. CHEEP-CHEEP BRIDGE ARCHETYPE (2-3, 7-3) ---------- */
  else if (spec.arch === 'bridge') {
    const endStart = W - 30;
    ground(0, 17); ground(endStart, W - 1);
    set(10, 8, 'M'); set(12, 8, '?');
    let cur = 18, placedCp = false;
    const cpTarget = Math.floor(W * 0.45);
    while (cur < endStart - 10) {
      if (!placedCp && cur >= cpTarget) {
        rect(cur, 11, 9, 3, 'X');
        checkpointCol = cur + 4;
        set(cur + 6, 7, 'S');
        cur += 9; placedCp = true;
        continue;
      }
      const span = Math.min(endStart - cur, ri(16, 26));
      rect(cur, 11, span, 1, 'T');
      if (rnd() < 0.55) {
        const bx = cur + Math.floor(span / 2) - 3;
        rect(bx, 7, 6, 1, 'B'); set(bx + 3, 7, rnd() < 0.5 ? 'M' : 'C');
      } else {
        for (let c = cur + 4; c < cur + span - 4; c += 2) set(c, 7, 'o');
      }
      if (spec.hardBridge && span >= 16) {
        enemies.push({ type: 'koopa', color: rnd() < 0.4 ? 'red' : 'green', x: (cur + Math.floor(span / 2)) * 16, y: 9 * 16 });
      }
      cur += span;
      if (cur < endStart - 6) {
        if (rnd() < 0.4) {
          set(cur, 7, 'o'); set(cur + 1, 6, 'o');
          cur += 2;
        }
        rect(cur, 11, 2, 3, 'X');
        cur += 2;
      }
    }
    if (cur < endStart) rect(cur, 11, endStart - cur, 1, 'T');
    stairs(endStart + 6, 8, 1); rect(endStart + 14, 4, 1, 8, 'X'); flagCol = endStart + 21;
  }

  /* ---------- 5. UNDERWATER REEF ARCHETYPE (2-2, 7-2) ---------- */
  else if (spec.arch === 'underwater') {
    spawn = { x: 40, y: 7 * 16 };
    const nWhirl = spec.whirlpools || 2;
    const whirlCols = [];
    for (let i = 0; i < nWhirl; i++) whirlCols.push(Math.floor(((i + 1) * (W - 36)) / (nWhirl + 1)) + ri(-4, 4));
    whirlCols.sort((a, b) => a - b);
    let prev = 0;
    for (const wc of whirlCols) {
      ground(prev, wc - 1);
      whirlpools.push({ c0: wc, c1: wc + 3 });
      set(wc, 7, 'o'); set(wc + 1, 6, 'o'); set(wc + 2, 6, 'o'); set(wc + 3, 7, 'o');
      prev = wc + 4;
    }
    ground(prev, W - 1);
    set(11, 8, 'M'); set(12, 8, '?');
    checkpointCol = Math.floor(W * 0.48);
    // Ensure checkpointCol isn't inside a whirlpool
    while (whirlpools.some((wp) => checkpointCol >= wp.c0 - 1 && checkpointCol <= wp.c1 + 1)) checkpointCol += 4;
    for (let c = 18; c < W - 26; c += ri(14, 18)) {
      if (Math.abs(c - checkpointCol) < 4) continue;
      if (whirlpools.some((wp) => c >= wp.c0 - 3 && c <= wp.c1 + 3)) continue;
      const style = ri(0, 2);
      if (style === 0) {
        const ph = ri(3, 4);
        rect(c, 12 - ph, ri(2, 3), ph, 'X');
        for (let cc = c - 1; cc <= c + 3; cc++) set(cc, 5, 'o');
      } else if (style === 1) {
        rect(c, 2, ri(4, 7), 2, 'B');
        set(c + 2, 7, rnd() < 0.4 ? 'M' : '?');
        for (let cc = c; cc <= c + 5; cc++) set(cc, 9, 'o');
      } else {
        rect(c, 9, 2, 3, 'X'); rect(c + 6, 2, 2, 4, 'X');
        for (let cc = c + 2; cc <= c + 5; cc++) set(cc, 6, 'o');
      }
      if (rnd() < 0.45) enemies.push({ type: 'blooper', x: (c + 5) * 16, y: ri(4, 7) * 16 });
      else enemies.push({ type: 'cheep', color: rnd() < 0.65 ? 'red' : 'gray', mode: 'swim', x: (c + 4) * 16, y: ri(4, 9) * 16 });
    }
    const exitCol = W - 18;
    for (let r = 0; r < 12; r++) { set(exitCol + 2, r, '{'); set(exitCol + 3, r, '}'); }
    rect(exitCol + 4, 0, W - (exitCol + 4), 12, 'X');
    set(exitCol, 10, 'E'); set(exitCol + 1, 10, 'E'); set(exitCol, 11, 'E'); set(exitCol + 1, 11, 'E');
    exitGoalPipe = { col: exitCol, topRow: 10 };
  }

  /* ---------- 5b. DESERT ARCHETYPE (2-1 Remix, 9-1 Remix, Debug Desert) ---------- */
  else if (spec.arch === 'desert') {
    const endStart = W - 26;
    ground(0, 22);
    set(10, 8, 'M'); set(12, 8, '?'); set(14, 8, 'B'); set(16, 8, '?');
    enemies.push({ type: 'pokey', segments: ri(3, 4), x: 19 * 16, y: 12 * 16 - 44 });
    let cur = 23, placedCp = false, placedSun = false;
    const cpTarget = Math.floor(W * 0.46);
    while (cur < endStart - 16) {
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 12);
        checkpointCol = cur + 5;
        set(cur + 8, 8, 'M'); set(cur + 10, 8, 'P');
        cur += 13; placedCp = true;
        continue;
      }
      const wantQs = cur > 26 && cur < endStart - 22 && Math.abs(cur - cpTarget) > 8 && rnd() < 0.42;
      if (wantQs) {
        const qw = ri(6, 9);
        rect(cur, 12, qw, 2, 'q');
        if (rnd() < 0.5) {
          rect(cur + 2, 8, Math.max(2, qw - 4), 1, 'B');
        } else {
          platforms.push({ x: (cur + 1) * 16, y: 9 * 16, w: 48, h: 8, axis: 'x', min: cur * 16, max: (cur + qw - 3) * 16, speed: 42, dir: 1, kind: 'std' });
        }
        for (let c = cur + 1; c < cur + qw - 1; c++) set(c, 6, 'o');
        cur += qw;
        continue;
      }
      const chunkW = Math.min(endStart - cur, ri(16, 22));
      ground(cur, cur + chunkW - 1);
      const roll = rnd();
      if (roll < 0.38) {
        const sh = ri(3, 5);
        stairs(cur + 2, sh, 1);
        if (cur + 2 + sh * 2 < cur + chunkW) stairs(cur + 2 + sh, sh, -1);
        set(cur + 2 + sh - 1, Math.max(3, 10 - sh), rnd() < 0.4 ? 'S' : 'C');
        enemies.push({ type: 'pokey', segments: ri(3, 4), x: (cur + chunkW - 4) * 16, y: 12 * 16 - 44 });
      } else if (roll < 0.7) {
        pipe(cur + 4, ri(8, 10), true);
        if (cur + 13 < cur + chunkW) pipe(cur + 12, ri(8, 10), rnd() < 0.7);
        enemies.push({ type: 'pokey', segments: 3, x: (cur + 8) * 16, y: 12 * 16 - 33 });
      } else {
        const tw = Math.min(9, chunkW - 5);
        rect(cur + 3, 8, tw, 1, 'B');
        set(cur + 3 + Math.floor(tw / 2), 8, rnd() < 0.45 ? 'M' : '?');
        for (let c = cur + 4; c < cur + 3 + tw; c += 2) set(c, 6, 'o');
        enemies.push({ type: 'koopa', color: 'red', x: (cur + 6) * 16, y: 10 * 16 });
      }
      if (spec.angrySun && !placedSun && cur >= 54) {
        enemies.push({ type: 'angry_sun', x: (cur + 8) * 16, y: 26 });
        placedSun = true;
      }
      cur += chunkW;
    }
    ground(cur, W - 1);
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.46);
    stairs(W - 22, 8, 1); rect(W - 14, 4, 1, 8, 'X'); flagCol = W - 11;
  }

  /* ---------- 5c. GHOST HOUSE ARCHETYPE (3-2 Remix, 9-2 Remix, Debug Ghost) ---------- */
  else if (spec.arch === 'ghost') {
    rect(0, 0, W, 2, 'X');
    const wall1 = Math.floor(W * 0.34);
    const wall2 = Math.floor(W * 0.76);
    ground(0, wall1 - 1);
    rect(wall1, 2, 3, 12, 'X');
    ground(wall1 + 3, wall2 - 1);
    rect(wall2, 2, 3, 12, 'X');
    ground(wall2 + 3, W - 1);

    // Chamber 1: haunted hall with Boos, Dry Bones & balcony door puzzle!
    set(10, 8, 'M'); set(12, 8, '?');
    rect(18, 9, 8, 1, 'B'); for (let c = 19; c <= 24; c++) set(c, 8, 'o');
    enemies.push(
      { type: 'boo', x: 24 * 16, y: 6 * 16 },
      { type: 'drybones', x: 32 * 16, y: 12 * 16 - 20 },
      { type: 'boo', x: (wall1 - 16) * 16, y: 5.5 * 16 }
    );
    const bal1 = wall1 - 14;
    rect(bal1 - 12, 10, 4, 1, 'X');
    rect(bal1 - 6, 8, 4, 1, 'X');
    rect(bal1, 7, 11, 1, 'X');
    set(bal1 - 4, 5, '?');
    for (let c = bal1 + 1; c <= bal1 + 4; c++) set(c, 5, 'o');
    const c1UpperWins = rnd() < 0.7;
    doors.push(
      { col: wall1 - 6, bottomRow: 12, destCol: c1UpperWins ? 12 : wall1 + 7, destRow: 12, msg: c1UpperWins ? 'HAUNTED LOOP!' : 'SECRET HALL!', isExit: false },
      { col: bal1 + 6, bottomRow: 7, destCol: c1UpperWins ? wall1 + 7 : 12, destRow: 12, msg: c1UpperWins ? 'SECRET HALL!' : 'HAUNTED LOOP!', isExit: false }
    );

    // Chamber 2: Checkpoint + Boos + Dry Bones + Haunted Lift + Exit Door!
    checkpointCol = wall1 + 8;
    set(wall1 + 13, 8, 'M'); set(wall1 + 15, 8, 'C');
    const mid2 = Math.floor((wall1 + wall2) / 2);
    rect(mid2 - 6, 9, 10, 1, 'B');
    enemies.push(
      { type: 'boo', x: (wall1 + 22) * 16, y: 5.5 * 16 },
      { type: 'drybones', x: mid2 * 16, y: 12 * 16 - 20 },
      { type: 'boo', x: (mid2 + 12) * 16, y: 7 * 16 },
      { type: 'drybones', x: (wall2 - 22) * 16, y: 12 * 16 - 20 },
      { type: 'boo', x: (wall2 - 14) * 16, y: 5 * 16 }
    );
    if (meta.code === '9-2') {
      enemies.push({ type: 'boss', bossKind: 'kingboo', hp: 3, x: (mid2 + 8) * 16, y: 4.5 * 16, minX: (wall1 + 16) * 16, maxX: (wall2 - 10) * 16 });
    }
    const bal2 = wall2 - 20;
    platforms.push({ x: (bal2 - 7) * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'y', min: 6.5 * 16, max: 10.5 * 16, speed: 36, dir: -1, kind: 'std' });
    rect(bal2, 7, 17, 1, 'X');
    set(bal2 + 3, 4, 'S'); set(bal2 + 5, 4, '1');
    for (let c = bal2 + 8; c <= bal2 + 12; c++) set(c, 5, 'o');
    doors.push(
      { col: wall2 - 6, bottomRow: 12, destCol: wall1 + 14, destRow: 12, msg: 'SPOOKY TRICK!', isExit: false },
      { col: bal2 + 13, bottomRow: 7, destCol: wall2 + 7, destRow: 12, msg: 'MANSION EXIT!', isExit: true }
    );

    // Moonlit Veranda + Flagpole!
    for (let c = wall2 + 10; c <= wall2 + 16; c++) set(c, 9, 'o');
    stairs(W - 22, 7, 1); rect(W - 15, 5, 1, 7, 'X'); flagCol = W - 11;
  }

  /* ---------- 5d. SKY AIRSHIP ARCHETYPE (7-1 Remix, 9-3 Remix, Debug Airship) ---------- */
  else if (spec.arch === 'airship') {
    spawn = { x: 40, y: 128 };
    const endStart = W - 34;
    rect(0, 10, 34, 4, 'G');
    set(10, 6, 'M'); set(12, 6, '?');
    addBlaster(24, 8);
    enemies.push({ type: 'bobomb', x: 18 * 16, y: 10 * 16 - 14 });
    let cur = 34, placedCp = false;
    const cpTarget = Math.floor(W * 0.45);
    while (cur < endStart - 16) {
      // Sky gap with moving lift
      const gapW = ri(6, 8);
      if (rnd() < 0.6) {
        platforms.push({ x: (cur + 1) * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'x', min: cur * 16, max: (cur + gapW - 3) * 16, speed: 44, dir: 1, kind: 'std' });
      } else {
        platforms.push({ x: (cur + 2) * 16, y: 9 * 16, w: 48, h: 8, axis: 'y', min: 6.5 * 16, max: 10.5 * 16, speed: 38, dir: -1, kind: 'std' });
      }
      for (let c = cur + 1; c < cur + gapW - 1; c++) set(c, 6, 'o');
      cur += gapW;
      const shipW = Math.min(endStart - cur, ri(22, 32));
      if (shipW < 14) break;
      rect(cur, 10, shipW, 4, 'G');
      if (!placedCp && cur >= cpTarget) {
        checkpointCol = cur + 5;
        set(cur + 9, 6, 'M'); set(cur + 11, 6, 'P');
        placedCp = true;
      } else {
        if (rnd() < 0.5) rect(cur + 8, 7, 2, 3, 'B');
        set(cur + 12, 6, rnd() < 0.4 ? 'M' : '?');
      }
      addBlaster(cur + shipW - 6, ri(7, 8));
      if (shipW >= 24 && rnd() < 0.6) addFireBar(cur + Math.floor(shipW / 2), 8, (rnd() < 0.5 ? 1 : -1) * 2.1, 4, rnd() * Math.PI);
      enemies.push({ type: 'bobomb', x: (cur + 5) * 16, y: 10 * 16 - 14 });
      if (shipW >= 24) enemies.push({ type: 'bobomb', x: (cur + shipW - 10) * 16, y: 10 * 16 - 14 });
      if (rnd() < 0.45) {
        rect(cur + 6, 7, 8, 1, 'B');
        enemies.push({ type: 'hammerbro', x: (cur + 9) * 16, y: 7 * 16 - 20, minX: (cur + 6) * 16, maxX: (cur + 13) * 16, throwTimer: 1.0, jumpTimer: 2.1 });
      }
      cur += shipW;
    }
    ground(endStart, W - 1);
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.45);
    stairs(endStart + 8, 7, 1); rect(endStart + 15, 5, 1, 7, 'X'); flagCol = endStart + 22;
  }

  /* ---------- 5e. VOLCANIC DARK LAND ARCHETYPE (8-2 Remix, 9-4 Remix, Debug Volcano) ---------- */
  else if (spec.arch === 'volcano') {
    rect(0, 13, W, 1, 'L');
    bowserFireApproach = !!spec.hasBoss;
    ground(0, 26, 'G');
    set(10, 8, 'M'); set(12, 8, '?');
    enemies.push(
      { type: 'thwomp', x: 18 * 16, y: 3.4 * 16 },
      { type: 'drybones', x: 23 * 16, y: 12 * 16 - 20 }
    );
    addPodoboo(28.5, 0.35);
    const endZone = spec.hasBoss ? (W - 38) : (W - 28);
    let cur = 31, placedCp = false;
    const cpTarget = Math.floor(W * 0.45);
    while (cur < endZone - 16) {
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 16, 'G');
        checkpointCol = cur + 4;
        set(cur + 8, 8, 'M'); set(cur + 10, 5, '1');
        addFireBar(cur + 14, 8, 2.0, 5, 0, true);
        cur += 19; addPodoboo(cur - 1.5, 0.5); placedCp = true;
        continue;
      }
      const roll = rnd();
      if (cur + 18 < endZone && roll < 0.34) {
        platforms.push({ x: (cur + 1) * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: cur * 16, max: (cur + 10) * 16, speed: 46, dir: 1, kind: 'std' });
        for (let c = cur + 1; c <= cur + 11; c += 2) set(c, 7, 'o');
        addPodoboo(cur + 6, 0.7);
        cur += 15;
      } else {
        const segW = Math.min(endZone - cur - 2, ri(18, 26));
        if (segW < 10) break;
        ground(cur, cur + segW - 1, 'G');
        enemies.push({ type: 'thwomp', x: (cur + 5) * 16, y: 3.2 * 16 });
        enemies.push({ type: 'drybones', x: (cur + Math.floor(segW / 2)) * 16, y: 12 * 16 - 20 });
        if (segW >= 18) enemies.push({ type: 'thwomp', x: (cur + segW - 6) * 16, y: 3.4 * 16 });
        if (rnd() < 0.5) addFireBar(cur + Math.floor(segW / 2), 8, (rnd() < 0.5 ? 1 : -1) * 2.1, 4, rnd() * Math.PI);
        set(cur + Math.floor(segW / 2) - 2, 8, rnd() < 0.4 ? 'M' : 'C');
        cur += segW + 3;
        addPodoboo(cur - 1.5, 0.45);
      }
    }
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.45);
    if (spec.hasBoss) {
      ground(Math.min(cur, endZone - 12), endZone - 1, 'G');
      set(endZone - 6, 8, 'M'); set(endZone - 4, 8, '?');
      addCastleEnd(endZone, 18, {
        hp: spec.bossHp || 8, fireTimer: 1.15, jumpTimer: 1.85,
        throwsHammers: !!spec.throwsHammers, hammerTimer: 1.9, falseBossType: null,
      }, 'princess');
    } else {
      ground(endZone, W - 1, 'G');
      stairs(endZone + 4, 8, 1); rect(endZone + 12, 4, 1, 8, 'X'); flagCol = endZone + 17;
    }
  }

  /* ---------- 5f. JUNGLE & POISON SWAMP ARCHETYPE (10-1 Remix, Debug Jungle) ---------- */
  else if (spec.arch === 'jungle') {
    rect(0, 13, W, 1, 'L');
    const endStart = W - 26;
    ground(0, 26); set(10, 8, 'M'); set(12, 8, '?');
    enemies.push({ type: 'wiggler', x: 20 * 16, y: 12 * 16 - 14 });
    let cur = 27, placedCp = false;
    const cpTarget = Math.floor(W * 0.45);
    while (cur < endStart - 16) {
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 14);
        checkpointCol = cur + 5;
        set(cur + 9, 8, 'M'); set(cur + 11, 5, '1');
        cur += 15; placedCp = true; continue;
      }
      const gapW = ri(6, 8);
      if (rnd() < 0.55) canopy(cur + 1, 9, gapW - 2);
      else platforms.push({ x: (cur + 1) * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: cur * 16, max: (cur + gapW - 3) * 16, speed: 42, dir: 1, kind: 'std' });
      for (let c = cur + 1; c < cur + gapW - 1; c++) set(c, 6, 'o');
      cur += gapW;
      const islW = Math.min(endStart - cur, ri(18, 24));
      if (islW < 12) break;
      ground(cur, cur + islW - 1);
      if (rnd() < 0.5) pipe(cur + 4, 9, true);
      else { rect(cur + 4, 8, 7, 1, 'B'); set(cur + 7, 8, rnd() < 0.4 ? 'M' : 'C'); }
      enemies.push({ type: 'wiggler', x: (cur + Math.floor(islW / 2)) * 16, y: 12 * 16 - 14 });
      cur += islW;
    }
    ground(endStart, W - 1);
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.45);
    stairs(W - 22, 8, 1); rect(W - 14, 4, 1, 8, 'X'); flagCol = W - 11;
  }

  /* ---------- 5g. GIANT LAND 2x ARCHETYPE (10-2 Remix, Debug Giant) ---------- */
  else if (spec.arch === 'giant') {
    const endStart = W - 26;
    ground(0, 26); set(10, 8, 'M'); set(12, 8, '?');
    enemies.push({ type: 'goomba', giant: true, x: 20 * 16, y: 12 * 16 - 28 });
    let cur = 27, placedCp = false;
    const cpTarget = Math.floor(W * 0.46);
    while (cur < endStart - 16) {
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 14);
        checkpointCol = cur + 5;
        set(cur + 9, 8, 'M'); set(cur + 11, 4, '1');
        cur += 15; placedCp = true; continue;
      }
      if (cur > 30 && rnd() < 0.4) {
        for (let c = cur; c < cur + 3; c++) set(c, 7, 'o');
        cur += 3;
      }
      const chunkW = Math.min(endStart - cur, ri(18, 24));
      ground(cur, cur + chunkW - 1);
      rect(cur + 4, 7, 6, 2, 'B'); set(cur + 6, 7, rnd() < 0.45 ? 'M' : '?');
      if (rnd() < 0.5) enemies.push({ type: 'goomba', giant: true, x: (cur + 12) * 16, y: 12 * 16 - 28 });
      else enemies.push({ type: 'koopa', color: rnd() < 0.5 ? 'red' : 'green', giant: true, x: (cur + 12) * 16, y: 12 * 16 - 40 });
      if (chunkW >= 20 && rnd() < 0.5) pipe(cur + chunkW - 5, 8, true);
      cur += chunkW;
    }
    ground(endStart, W - 1);
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.46);
    stairs(W - 22, 8, 1); rect(W - 14, 4, 1, 8, 'X'); flagCol = W - 11;
  }

  /* ---------- 5h. SUNKEN GHOST SHIP ARCHETYPE (10-3 Remix, Debug Shipwreck) ---------- */
  else if (spec.arch === 'shipwreck') {
    spawn = { x: 40, y: 7 * 16 };
    ground(0, 56); ground(61, 124); ground(129, W - 1);
    whirlpools.push({ c0: 57, c1: 60 }, { c0: 125, c1: 128 });
    set(11, 8, 'M'); set(13, 8, '?');
    checkpointCol = 86;
    for (let c = 20; c < W - 26; c += ri(14, 18)) {
      if (Math.abs(c - checkpointCol) < 5 || (c >= 54 && c <= 63) || (c >= 122 && c <= 131)) continue;
      if (rnd() < 0.5) { rect(c, 9, 3, 3, 'X'); for (let cc = c; cc <= c + 4; cc++) set(cc, 5, 'o'); }
      else { rect(c, 2, 4, 3, 'B'); set(c + 2, 7, rnd() < 0.4 ? 'M' : '?'); }
      if (rnd() < 0.45) enemies.push({ type: 'boo', x: (c + 5) * 16, y: ri(5, 8) * 16 });
      else enemies.push({ type: 'torpedo', x: (c + 6) * 16, y: ri(5, 9) * 16 });
    }
    const exitCol = W - 18;
    for (let r = 0; r < 12; r++) { set(exitCol + 2, r, '{'); set(exitCol + 3, r, '}'); }
    rect(exitCol + 4, 0, W - (exitCol + 4), 12, 'X');
    set(exitCol, 10, 'E'); set(exitCol + 1, 10, 'E'); set(exitCol, 11, 'E'); set(exitCol + 1, 11, 'E');
    exitGoalPipe = { col: exitCol, topRow: 10 };
  }

  /* ---------- 5i. STAR ROAD SUMMIT ARCHETYPE (10-4 Remix, Debug Star Road) ---------- */
  else if (spec.arch === 'star_road') {
    const endStart = W - 28;
    ground(0, 26); set(10, 8, 'M'); set(12, 8, 'S');
    enemies.push({ type: 'chuck', x: 20 * 16, y: 12 * 16 - 18 });
    let cur = 27, placedCp = false;
    const cpTarget = Math.floor(W * 0.45);
    while (cur < endStart - 16) {
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 14);
        checkpointCol = cur + 5;
        set(cur + 9, 8, 'M'); set(cur + 11, 5, '1');
        cur += 15; placedCp = true; continue;
      }
      const gapW = ri(6, 8);
      platforms.push({ x: (cur + 1) * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'x', min: cur * 16, max: (cur + gapW - 3) * 16, speed: 46, dir: 1, kind: 'std' });
      for (let c = cur + 1; c < cur + gapW - 1; c++) set(c, 6, 'o');
      cur += gapW;
      const islW = Math.min(endStart - cur, ri(18, 24));
      if (islW < 12) break;
      ground(cur, cur + islW - 1);
      rect(cur + 4, 8, 8, 1, 'B'); set(cur + 8, 8, rnd() < 0.45 ? 'M' : 'C');
      enemies.push({ type: 'chuck', x: (cur + Math.floor(islW / 2)) * 16, y: 12 * 16 - 18 });
      cur += islW;
    }
    ground(endStart, W - 1);
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.45);
    stairs(W - 22, 8, 1); rect(W - 14, 4, 1, 8, 'X'); flagCol = W - 11;
  }

  /* ---------- 6. CASTLE ARCHETYPE (1-4..8-4) ---------- */
  else {
    rect(0, 0, W, 2, 'X'); rect(0, 13, W, 1, 'L');
    bowserFireApproach = worldNum >= 1;
    ground(0, 22, 'X'); set(11, 8, 'M'); set(13, 8, '?');
    addPodoboo(23.5, 0.4);
    const bossStart = W - 38;
    let cur = 25, placedCp = false, mazesLeft = spec.mazeGates || 0;
    const cpTarget = Math.floor(W * 0.44);

    // If 8-4: reserve cols bossStart-48..bossStart-1 for the 3-Pipe Choice Chamber -> Underwater Castle!
    const pipeChamberStart = spec.waterCastle84 ? (bossStart - 52) : bossStart;

    while (cur < pipeChamberStart - 16) {
      if (!placedCp && cur >= cpTarget) {
        ground(cur, cur + 14, 'X');
        checkpointCol = cur + 3;
        set(cur + 7, 8, 'M'); set(cur + 9, 5, '1');
        addFireBar(cur + 12, 8, (rnd() < 0.5 ? 1 : -1) * (2.0 + worldNum * 0.06), spec.longBars ? 6 : 5, 0, worldNum >= 3);
        cur += 16; placedCp = true;
        continue;
      }
      if (mazesLeft > 0 && cur + 38 <= pipeChamberStart) {
        // Randomized Upper/Lower Castle Maze Gate!
        const upperWins = rnd() < 0.5;
        ground(cur, cur + 36, 'X');
        rect(cur + 2, 10, 2, 2, 'X');
        rect(cur + 6, 7, 26, 1, 'X');
        const hintRow = upperWins ? 5 : 10;
        for (let c = cur + 10; c <= cur + 22; c += 2) set(c, hintRow, 'o');
        addFireBar(cur + 19, upperWins ? 7 : 11, 2.2, 4, 0.3);
        addFireBar(cur + 26, upperWins ? 11 : 7, -2.1, 4, 0.9);
        if (spec.waterCastle84) enemies.push({ type: 'buzzy', x: (cur + 23) * 16, y: (upperWins ? 6 : 11) * 16 });
        mazeSections.push({
          checkCol: cur + 32, loopBackX: (cur + 2) * 16,
          correctMinY: upperWins ? 0 : 8.5 * 16,
          correctMaxY: upperWins ? 7.5 * 16 : 14 * 16,
          hint: upperWins ? 'TRY UPPER PATH!' : 'TRY LOWER PATH!', cleared: false
        });
        cur += 38; mazesLeft--;
        continue;
      }
      const roll = rnd();
      if (spec.wrapLifts && cur + 16 < pipeChamberStart && roll < 0.35) {
        platforms.push(
          { x: cur * 16, y: 10 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 2 * 16, max: 14.2 * 16, speed: 38, dir: -1 },
          { x: (cur + 6) * 16, y: 5.5 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 2 * 16, max: 14.2 * 16, speed: 38, dir: 1 }
        );
        addPodoboo(cur + 3.5, 0.6);
        cur += 11;
      } else if (cur + 16 < pipeChamberStart && roll < 0.52) {
        if (rnd() < 0.5) {
          platforms.push({ x: cur * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: (cur - 0.5) * 16, max: (cur + 9.5) * 16, speed: 44, dir: 1 });
          addPodoboo(cur + 5, 0.5);
          cur += 14;
        } else {
          rect(cur + 1, 10, 4, 4, 'X'); rect(cur + 8, 9, 4, 5, 'X');
          addPodoboo(cur, 0.3); addPodoboo(cur + 6.5, 0.9); addPodoboo(cur + 13, 0.5);
          cur += 14;
        }
      } else {
        const segW = Math.min(pipeChamberStart - cur - 2, ri(20, 28));
        if (segW < 10) break;
        ground(cur, cur + segW - 1, 'X');
        const barCount = spec.longBars ? ri(6, 8) : ri(4, 6);
        addFireBar(cur + 7, ri(7, 9), (rnd() < 0.5 ? 1 : -1) * (2.0 + worldNum * 0.05), barCount, rnd() * Math.PI, worldNum >= 4 && rnd() < 0.45);
        if (segW >= 18) addFireBar(cur + 16, ri(7, 9), (rnd() < 0.5 ? 1 : -1) * 2.2, ri(4, 5), rnd() * Math.PI, false);
        set(cur + 11, 8, rnd() < 0.4 ? 'M' : 'C');
        cur += segW + 2;
        addPodoboo(cur - 1, 0.4);
      }
    }

    if (pipeChamberStart - cur > 3) {
      ground(cur, pipeChamberStart - 3, 'X');
      addPodoboo(pipeChamberStart - 1.5, 0.5);
    }
    if (spec.waterCastle84) {
      // World 8-4 Remix: 3-Pipe Choice Chamber with SEEDED winning pipe -> Underwater Castle Sub-Section!
      const p0 = pipeChamberStart;
      ground(p0, p0 + 42, 'X');
      const pCols = [p0 + 6, p0 + 18, p0 + 30];
      const winIdx = ri(0, 2);
      for (let i = 0; i < 3; i++) {
        pipe(pCols[i], 9, false);
        if (i === winIdx) {
          set(pCols[i] - 1, 6, 'o'); set(pCols[i], 5, 'o'); set(pCols[i] + 1, 5, 'o'); set(pCols[i] + 2, 6, 'o');
          warpPipes.push({ col: pCols[i], topRow: 9, exitCol: bossStart - 8, exitRow: 10, kind: 'water_castle' });
        } else {
          warpPipes.push({ col: pCols[i], topRow: 9, loopBackCol: p0 + 1, loopBackRow: 10 });
        }
      }
      addFireBar(p0 + 13, 8, 2.2, 4, 0.4);
      addFireBar(p0 + 25, 8, -2.2, 4, 1.1);
      rect(p0 + 40, 2, 3, 10, 'X');
      // Pre-Boss Deck + Exit Pipe + Iconic Hammer Bro before True Bowser!
      ground(bossStart - 10, bossStart - 1, 'X');
      pipe(bossStart - 8, 10, false);
      set(bossStart - 4, 8, 'M');
      enemies.push({ type: 'hammerbro', x: (bossStart - 3) * 16, y: 12 * 16 - 20, minX: (bossStart - 6) * 16, maxX: (bossStart - 1) * 16, throwTimer: 1.0, jumpTimer: 2.1 });
    } else {
      ground(Math.min(cur, bossStart - 12), bossStart - 1, 'X');
      set(bossStart - 6, 8, 'M'); set(bossStart - 4, 8, '?');
    }
    if (!checkpointCol) checkpointCol = Math.floor(W * 0.44);
    addCastleEnd(bossStart, 18, {
      hp: spec.bossHp, fireTimer: Math.max(1.1, 1.5 - worldNum * 0.05),
      jumpTimer: Math.max(1.85, 2.2 - worldNum * 0.05),
      throwsHammers: !!spec.throwsHammers, hammerTimer: 1.9,
      falseBossType: spec.bossType
    }, spec.waterCastle84 ? 'princess' : 'toad');
  }

  return {
    id: meta.id, code: meta.code, name: meta.name, theme: spec.theme,
    timeLimit: spec.time, width: W, height: H, grid: g,
    spawn, flagCol, checkpointCol, axePos: ctx.axePos, exitGoalPipe, exitYardTheme: spec.exitYardTheme || null,
    rescueNpc: ctx.rescueNpc, cheepSpawner, bulletStorm, bowserFireApproach,
    vineReturnCol, vineWarpZone: cloudWarpConfig,
    enemies, plants, platforms, pulleys, fireBars, podoboos, blasters,
    warpPipes, warpZonePipes, warpZoneBanner, trunks, springs, whirlpools, mazeSections, doors,
  };
}


export function buildLevel(worldIdx, campaignOverride = null, seedOverride = null) {
  const camp = campaignOverride || (save && save.campaign) || 'classic';
  if (camp === 'remix') {
    const s = seedOverride !== null ? seedOverride : ((save && save.remixSeed) || 1985);
    return buildRemixLevel(worldIdx, s);
  }
  return buildClassicLevel(worldIdx);
}

export function buildActiveLevelForStart(worldIdx) {
  if (game.debugLevel) {
    const dl = game.debugLevel;
    const lvl = buildRemixLevel(dl.templateIdx, dl.seed);
    lvl.isDebug = true;
    lvl.name = `Debug · ${dl.label} #${dl.seed}`;
    if (dl.biomeKey === 'cloud_vine') {
      // Starter Beanstalk showcase: bumpable 'V' brick at col 11 + pre-grown climbable vine at col 15 -> Cloud Heaven!
      for (let c = 8; c <= 17 && c < lvl.width; c++) {
        for (let r = 0; r < 12; r++) lvl.grid[r][c] = '.';
        lvl.grid[12][c] = 'G'; lvl.grid[13][c] = 'G';
      }
      for (let c = 9; c <= 13; c++) lvl.grid[8][c] = 'B';
      lvl.grid[8][11] = 'V';
      lvl.grid[6][11] = 'o';
      lvl.vineReturnCol = Math.min(lvl.width - 24, 96);
      lvl.vineWarpZone = null;
      lvl.initialVines = [{ col: 15, baseY: 12 * TILE, topY: 0, targetTopY: 0, growing: false }];
    }
    return lvl;
  }
  return buildLevel(worldIdx);
}
