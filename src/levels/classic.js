/**
 * All 32 authentic Classic NES Super Mario Worlds (1-1 through 8-4).
 * Uses shared primitives from src/levels/builder.js.
 */
import { createLevelContext } from './builder.js';

export function buildClassicLevel(worldIdx) {
  const {
    ctx, fill, set, rect, ground, pipe, stairs, canopy,
    addBlaster, addFireBar, addPodoboo, addCastleEnd, addUnderwaterExit, wrap: baseWrap,
  } = createLevelContext(160);

  const {
    enemies, platforms, pulleys, fireBars, podoboos, plants, blasters,
    warpPipes, warpZonePipes, trunks, springs, whirlpools, mazeSections, doors,
  } = ctx;

  let flagCol = 0, checkpointCol = 0, spawn = ctx.spawn;
  let cheepSpawner = false, bulletStorm = false, bowserFireApproach = false;
  let warpZoneBanner = null, mazeSection = null, vineReturnCol = 140, vineWarpZone = null;

  const wrap = (extra) => baseWrap({
    spawn, flagCol, checkpointCol,
    cheepSpawner, bulletStorm, bowserFireApproach,
    warpZoneBanner, mazeSection, vineReturnCol, vineWarpZone,
    ...extra,
  });

  /* -------------------- WORLD 1 -------------------- */
  if (worldIdx === 0) {
    // 1-1: MUSHROOM PLAINS
    const W = 208, g = fill(W);
    ground(g, 0, 68); ground(g, 71, 85); ground(g, 89, 152); ground(g, 155, W - 1);
    set(g, 16, 8, '?');
    set(g, 20, 8, 'B'); set(g, 21, 8, 'M'); set(g, 22, 8, 'B'); set(g, 23, 8, '?'); set(g, 24, 8, 'B');
    set(g, 22, 4, '?');
    enemies.push({ type: 'goomba', x: 22 * 16, y: 11 * 16 });
    pipe(g, 28, 10, false, plants); pipe(g, 38, 9, false, plants);
    enemies.push({ type: 'goomba', x: 42 * 16, y: 11 * 16 });
    pipe(g, 46, 8, true, plants);
    enemies.push({ type: 'goomba', x: 51 * 16, y: 11 * 16 }, { type: 'goomba', x: 53 * 16, y: 11 * 16 });
    pipe(g, 57, 8, false, plants);
    warpPipes.push({ col: 57, topRow: 8, exitCol: 163, exitRow: 10 });
    set(g, 64, 7, '1'); set(g, 66, 7, 'H');
    set(g, 77, 8, 'B'); set(g, 78, 8, 'M'); set(g, 79, 8, 'B');
    rect(g, 80, 4, 8, 1, 'B');
    enemies.push({ type: 'goomba', x: 81 * 16, y: 3 * 16 }, { type: 'goomba', x: 83 * 16, y: 3 * 16 });
    rect(g, 91, 4, 3, 1, 'B'); set(g, 94, 4, '?'); set(g, 94, 8, 'C');
    checkpointCol = 96;
    enemies.push({ type: 'goomba', x: 98 * 16, y: 11 * 16 }, { type: 'goomba', x: 100 * 16, y: 11 * 16 });
    set(g, 100, 8, 'B'); set(g, 101, 8, 'S');
    set(g, 106, 8, '?'); set(g, 109, 8, '?'); set(g, 112, 8, '?'); set(g, 109, 4, 'M');
    enemies.push({ type: 'koopa', color: 'green', x: 108 * 16, y: 10 * 16 });
    enemies.push({ type: 'goomba', x: 115 * 16, y: 11 * 16 }, { type: 'goomba', x: 117 * 16, y: 11 * 16 });
    set(g, 118, 8, 'B'); rect(g, 121, 4, 3, 1, 'B');
    set(g, 128, 4, 'B'); set(g, 129, 4, '?'); set(g, 130, 4, '?'); set(g, 131, 4, 'B');
    set(g, 129, 8, 'B'); set(g, 130, 8, 'B');
    enemies.push({ type: 'goomba', x: 125 * 16, y: 11 * 16 }, { type: 'goomba', x: 127 * 16, y: 11 * 16 });
    stairs(g, 134, 4, 1); stairs(g, 140, 4, -1);
    stairs(g, 148, 4, 1); rect(g, 152, 8, 1, 4, 'X'); stairs(g, 155, 4, -1);
    pipe(g, 163, 10, false, plants);
    set(g, 168, 8, 'B'); set(g, 169, 8, 'B'); set(g, 170, 8, '?'); set(g, 171, 8, 'B');
    enemies.push({ type: 'goomba', x: 173 * 16, y: 11 * 16 }, { type: 'goomba', x: 175 * 16, y: 11 * 16 });
    pipe(g, 179, 10, true, plants);
    stairs(g, 181, 8, 1); rect(g, 189, 4, 1, 8, 'X'); flagCol = 197;
    return wrap({ id: 1, code: '1-1', name: 'Mushroom Plains', theme: 'overworld', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 1) {
    // 1-2: UNDERGROUND CAVERNS + CLASSIC NES WARP ZONE (2-1, 3-1, 4-1)!
    const W = 210, g = fill(W);
    rect(g, 5, 1, 139, 1, 'B'); rect(g, 152, 2, 21, 1, 'B');
    ground(g, 0, 79); ground(g, 83, 120); ground(g, 124, 138); ground(g, 152, W - 1);
    set(g, 10, 8, 'M'); set(g, 11, 8, '?'); set(g, 12, 8, '?'); set(g, 13, 8, '?'); set(g, 14, 8, '?');
    enemies.push({ type: 'goomba', x: 15 * 16, y: 11 * 16 }, { type: 'goomba', x: 17 * 16, y: 11 * 16 });
    rect(g, 18, 11, 1, 1, 'X'); rect(g, 20, 10, 1, 2, 'X'); rect(g, 22, 9, 1, 3, 'X');
    rect(g, 24, 8, 1, 4, 'X'); rect(g, 26, 8, 1, 4, 'X'); rect(g, 28, 9, 1, 3, 'X');
    set(g, 29, 7, 'C');
    enemies.push({ type: 'koopa', color: 'green', x: 32 * 16, y: 10 * 16 });
    rect(g, 39, 7, 8, 1, 'B'); for (let c = 40; c <= 45; c++) set(g, c, 6, 'o'); set(g, 43, 7, 'S');
    rect(g, 51, 8, 6, 1, 'B');
    enemies.push({ type: 'buzzy', x: 48 * 16, y: 11 * 16 }, { type: 'goomba', x: 54 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 60 * 16, y: 10 * 16 });
    rect(g, 66, 7, 8, 1, 'B'); set(g, 69, 7, 'M'); set(g, 72, 4, '1');
    for (let c = 67; c <= 73; c++) set(g, c, 10, 'o');
    checkpointCol = 77;
    set(g, 80, 8, 'o'); set(g, 81, 7, 'o'); set(g, 82, 8, 'o');
    pipe(g, 92, 9, true, plants);
    pipe(g, 100, 8, false, plants); warpPipes.push({ col: 100, topRow: 8, exitCol: 115, exitRow: 10 });
    enemies.push({ type: 'goomba', x: 96 * 16, y: 11 * 16 }, { type: 'buzzy', x: 106 * 16, y: 11 * 16 });
    pipe(g, 110, 9, true, plants); pipe(g, 115, 10, false, plants);
    rect(g, 128, 8, 7, 1, 'B'); set(g, 131, 8, 'M');
    enemies.push({ type: 'buzzy', x: 130 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 135 * 16, y: 10 * 16 });
    platforms.push(
      { x: 140 * 16, y: 10 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 36, dir: -1 },
      { x: 146.5 * 16, y: 5 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 36, dir: 1 }
    );
    set(g, 141, 4, 'o'); set(g, 142, 4, 'o'); set(g, 147, 3, 'o'); set(g, 148, 3, 'o');
    enemies.push({ type: 'goomba', x: 156 * 16, y: 11 * 16 }, { type: 'koopa', color: 'green', x: 160 * 16, y: 10 * 16 });
    for (let r = 3; r < 12; r++) { set(g, 169, r, '{'); set(g, 170, r, '}'); }
    rect(g, 171, 3, 2, 9, 'B');
    set(g, 167, 10, 'E'); set(g, 168, 10, 'E'); set(g, 167, 11, 'E'); set(g, 168, 11, 'E');
    const exitGoalPipe = { col: 167, topRow: 10 };
    pipe(g, 180, 9, false, plants); pipe(g, 188, 9, false, plants); pipe(g, 196, 9, false, plants);
    rect(g, 206, 0, 4, 12, 'B');
    warpZoneBanner = { col: 189, row: 4 };
    warpZonePipes.push(
      { col: 180, topRow: 9, destWorldIdx: 4,  label: '2-1' },
      { col: 188, topRow: 9, destWorldIdx: 8,  label: '3-1' },
      { col: 196, topRow: 9, destWorldIdx: 12, label: '4-1' }
    );
    return wrap({ id: 2, code: '1-2', name: 'Underground Caverns', theme: 'underground', timeLimit: 400, width: W, grid: g, flagCol: 0, exitGoalPipe });
  }

  if (worldIdx === 2) {
    // 1-3: TREETOP BRIDGES
    const W = 180, g = fill(W);
    ground(g, 0, 16); ground(g, 154, W - 1);
    set(g, 10, 8, 'M'); set(g, 11, 8, '?');
    canopy(g, 19, 10, 8); for (let c = 20; c <= 25; c++) set(g, c, 8, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 23 * 16, y: 8 * 16 });
    canopy(g, 29, 8, 9); set(g, 33, 4, '?');
    enemies.push({ type: 'goomba', x: 32 * 16, y: 7 * 16 }, { type: 'goomba', x: 35 * 16, y: 7 * 16 });
    canopy(g, 40, 11, 9); springs.push({ col: 41, groundRow: 11, comp: 0 });
    canopy(g, 42, 6, 7); set(g, 45, 2, '1'); for (let c = 43; c <= 47; c++) set(g, c, 5, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 45 * 16, y: 9 * 16 });
    platforms.push({ x: 51 * 16, y: 9 * 16, w: 48, h: 8, axis: 'x', min: 50.5 * 16, max: 56.5 * 16, speed: 40, dir: 1 });
    set(g, 54, 6, 'o'); set(g, 55, 6, 'o'); set(g, 56, 6, 'o');
    canopy(g, 61, 9, 14); set(g, 66, 5, 'M'); set(g, 67, 5, 'C');
    enemies.push({ type: 'paratroopa', color: 'green', x: 69 * 16, y: 7 * 16 });
    checkpointCol = 73;
    platforms.push({ x: 77 * 16, y: 9 * 16, w: 44, h: 8, axis: 'y', min: 5 * 16, max: 11 * 16, speed: 42, dir: -1 });
    canopy(g, 82, 6, 9); set(g, 86, 2, 'S'); for (let c = 83; c <= 89; c++) set(g, c, 5, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 87 * 16, y: 4 * 16 });
    canopy(g, 93, 9, 13);
    enemies.push({ type: 'goomba', x: 96 * 16, y: 8 * 16 }, { type: 'goomba', x: 99 * 16, y: 8 * 16 }, { type: 'koopa', color: 'red', x: 102 * 16, y: 7 * 16 });
    enemies.push({ type: 'paratroopa', color: 'red', x: 106.5 * 16, y: 6.5 * 16, baseY: 6.5 * 16, amp: 28 });
    canopy(g, 108, 7, 11);
    enemies.push({ type: 'paratroopa', color: 'green', x: 112 * 16, y: 5 * 16 }, { type: 'goomba', x: 116 * 16, y: 6 * 16 });
    for (let c = 109; c <= 117; c += 2) set(g, c, 5, 'o');
    pulleys.push({ xA: 122.5 * 16, xB: 131.5 * 16, yA: 7.5 * 16, yB: 8.5 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    set(g, 124, 5, 'o'); set(g, 125, 5, 'o'); set(g, 132, 5, 'o'); set(g, 133, 5, 'o');
    canopy(g, 139, 8, 11); set(g, 144, 4, 'M');
    enemies.push({ type: 'koopa', color: 'red', x: 145 * 16, y: 6 * 16 });
    stairs(g, 157, 6, 1); rect(g, 163, 6, 1, 6, 'X'); flagCol = 169;
    return wrap({ id: 3, code: '1-3', name: 'Treetop Bridges', theme: 'sky', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 3) {
    // 1-4: LAVA FORTRESS (Pure NES Castle Hazards + False Bowser -> Goomba)
    const W = 180, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    ground(g, 0, 20, 'X'); set(g, 12, 8, 'M'); set(g, 14, 8, '?');
    addPodoboo(22.5, 0.6); set(g, 22, 8, 'o'); set(g, 23, 8, 'o');
    ground(g, 25, 60, 'X');
    addFireBar(g, 33, 9, 2.0, 5, 0);
    addFireBar(g, 44, 7, -2.2, 5, Math.PI); for (let c = 42; c <= 46; c++) set(g, c, 10, 'o');
    addFireBar(g, 54, 9, 2.1, 5, 0.8); set(g, 52, 8, 'C');
    rect(g, 63, 10, 3, 4, 'X'); addPodoboo(61.5, 0.2); addPodoboo(67.5, 1.2);
    set(g, 64, 7, 'o'); set(g, 68, 7, 'o');
    ground(g, 71, 102, 'X'); checkpointCol = 74; set(g, 78, 8, 'M'); set(g, 80, 5, '1');
    rect(g, 84, 2, 12, 3, 'X'); addFireBar(g, 89, 9, 2.3, 5, 0.5);
    addFireBar(g, 97, 8, -2.2, 4, 1.2);
    platforms.push({ x: 104 * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: 103.5 * 16, max: 114.5 * 16, speed: 42, dir: 1 });
    addPodoboo(109, 0.9); set(g, 108, 7, 'o'); set(g, 110, 6, 'o'); set(g, 112, 7, 'o');
    ground(g, 119, 137, 'X'); set(g, 125, 8, 'M'); set(g, 127, 8, '?'); set(g, 129, 8, '?');
    addFireBar(g, 133, 9, 2.1, 4, 0.3);
    addCastleEnd(g, W, 138, 18, { hp: 5, fireTimer: 1.5, jumpTimer: 2.2, falseBossType: 'goomba' }, 'toad');
    return wrap({ id: 4, code: '1-4', name: 'Lava Fortress', theme: 'castle', timeLimit: 360, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 2 -------------------- */
  if (worldIdx === 4) {
    // 2-1: SPRINGBOARD VALLEY (Authentic NES 2-1: Pipes, Koopas, Paratroopas, Springboard, Cloud Vine & Bonus Pipe!)
    const W = 208, g = fill(W);
    ground(g, 0, 58); ground(g, 62, 118); ground(g, 122, 162); ground(g, 166, W - 1);
    vineReturnCol = 168;
    set(g, 12, 8, 'M'); set(g, 14, 8, '?'); set(g, 15, 8, 'B'); set(g, 16, 8, '?');
    enemies.push({ type: 'koopa', color: 'green', x: 19 * 16, y: 10 * 16 }, { type: 'goomba', x: 24 * 16, y: 11 * 16 }, { type: 'goomba', x: 26 * 16, y: 11 * 16 });
    pipe(g, 30, 10, true, plants); pipe(g, 38, 8, true, plants);
    rect(g, 43, 8, 6, 1, 'B'); set(g, 45, 8, 'C'); set(g, 47, 8, '?');
    enemies.push({ type: 'paratroopa', color: 'green', x: 46 * 16, y: 10 * 16 });
    pipe(g, 53, 9, false, plants); warpPipes.push({ col: 53, topRow: 9, exitCol: 170, exitRow: 10, variant: 'stepped' });
    set(g, 59, 8, 'o'); set(g, 60, 7, 'o'); set(g, 61, 8, 'o');
    springs.push({ col: 65, groundRow: 12, comp: 0 });
    rect(g, 68, 8, 12, 1, 'B'); set(g, 77, 8, 'V');
    rect(g, 70, 4, 8, 1, 'B'); set(g, 73, 8, 'M'); set(g, 74, 4, '1');
    enemies.push({ type: 'koopa', color: 'red', x: 72 * 16, y: 6 * 16 }, { type: 'goomba', x: 71 * 16, y: 11 * 16 }, { type: 'goomba', x: 75 * 16, y: 11 * 16 });
    checkpointCol = 84;
    pipe(g, 90, 9, true, plants); pipe(g, 99, 8, true, plants);
    set(g, 94, 7, 'S'); set(g, 103, 8, 'H');
    enemies.push({ type: 'paratroopa', color: 'green', x: 106 * 16, y: 10 * 16 }, { type: 'goomba', x: 111 * 16, y: 11 * 16 }, { type: 'koopa', color: 'green', x: 114 * 16, y: 10 * 16 });
    set(g, 119, 7, 'o'); set(g, 120, 6, 'o'); set(g, 121, 7, 'o');
    rect(g, 127, 8, 10, 1, 'B'); set(g, 131, 8, 'M'); set(g, 132, 8, '?');
    enemies.push({ type: 'koopa', color: 'red', x: 132 * 16, y: 6 * 16 }, { type: 'goomba', x: 130 * 16, y: 11 * 16 }, { type: 'goomba', x: 135 * 16, y: 11 * 16 });
    pipe(g, 143, 9, true, plants); pipe(g, 152, 8, true, plants);
    enemies.push({ type: 'paratroopa', color: 'green', x: 148 * 16, y: 10 * 16 });
    set(g, 163, 7, 'o'); set(g, 164, 6, 'o'); set(g, 165, 7, 'o');
    pipe(g, 170, 10, false, plants); enemies.push({ type: 'koopa', color: 'red', x: 176 * 16, y: 10 * 16 });
    springs.push({ col: 180, groundRow: 12, comp: 0 });
    stairs(g, 184, 8, 1); rect(g, 192, 4, 1, 8, 'X'); flagCol = 197;
    return wrap({ id: 5, code: '2-1', name: 'Springboard Hills', theme: 'overworld', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 5) {
    // 2-2: CORAL REEF (Underwater)
    const W = 176, g = fill(W);
    spawn = { x: 40, y: 7 * 16 };
    ground(g, 0, 44); ground(g, 49, 96); ground(g, 101, 132); ground(g, 136, W - 1);
    whirlpools.push({ c0: 45, c1: 48 }, { c0: 97, c1: 100 });
    set(g, 12, 8, 'M'); set(g, 13, 8, '?'); for (let c = 16; c <= 21; c++) set(g, c, 6, 'o');
    rect(g, 24, 9, 2, 3, 'X'); rect(g, 31, 4, 4, 2, 'B'); for (let c = 31; c <= 34; c++) set(g, c, 8, 'o');
    enemies.push(
      { type: 'cheep', color: 'gray', mode: 'swim', x: 20 * 16, y: 5 * 16 },
      { type: 'cheep', color: 'red',  mode: 'swim', x: 30 * 16, y: 9 * 16 },
      { type: 'blooper', x: 39 * 16, y: 6 * 16 }
    );
    set(g, 45, 7, 'o'); set(g, 46, 6, 'o'); set(g, 47, 6, 'o'); set(g, 48, 7, 'o');
    rect(g, 54, 8, 2, 4, 'X'); rect(g, 60, 2, 2, 4, 'X');
    set(g, 64, 7, 'M'); set(g, 65, 7, '?'); set(g, 66, 4, '1');
    rect(g, 72, 9, 3, 3, 'X'); for (let c = 71; c <= 76; c++) set(g, c, 5, 'o');
    enemies.push(
      { type: 'cheep', color: 'red',  mode: 'swim', x: 56 * 16, y: 6 * 16 },
      { type: 'blooper', x: 67 * 16, y: 5 * 16 },
      { type: 'cheep', color: 'gray', mode: 'swim', x: 75 * 16, y: 8 * 16 },
      { type: 'cheep', color: 'red',  mode: 'swim', x: 82 * 16, y: 4 * 16 }
    );
    checkpointCol = 86;
    rect(g, 90, 8, 3, 4, 'X'); set(g, 91, 5, 'o'); set(g, 92, 5, 'o');
    set(g, 98, 6, 'o'); set(g, 99, 6, 'o');
    rect(g, 106, 2, 10, 2, 'B'); rect(g, 108, 10, 6, 2, 'X'); set(g, 111, 7, 'M');
    for (let c = 107; c <= 114; c++) set(g, c, 5, 'o');
    enemies.push(
      { type: 'blooper', x: 104 * 16, y: 7 * 16 },
      { type: 'cheep', color: 'red',  mode: 'swim', x: 118 * 16, y: 6 * 16 },
      { type: 'cheep', color: 'gray', mode: 'swim', x: 124 * 16, y: 9 * 16 },
      { type: 'blooper', x: 130 * 16, y: 5 * 16 }
    );
    for (let c = 139; c <= 146; c += 2) set(g, c, 7, 'o'); rect(g, 144, 9, 2, 3, 'X');
    enemies.push(
      { type: 'cheep', color: 'red', mode: 'swim', x: 142 * 16, y: 4 * 16 },
      { type: 'cheep', color: 'red', mode: 'swim', x: 150 * 16, y: 8 * 16 }
    );
    const exitGoalPipe = addUnderwaterExit(g, W, 159);
    return wrap({ id: 6, code: '2-2', name: 'Coral Reef', theme: 'underwater', timeLimit: 400, width: W, grid: g, flagCol: 0, exitGoalPipe });
  }

  if (worldIdx === 6) {
    // 2-3: CHEEP-CHEEP BRIDGE (Authentic 218-tile pure daytime leaping Cheep-Cheep sprint!)
    const W = 218, g = fill(W);
    ground(g, 0, 17); ground(g, 186, W - 1);
    cheepSpawner = true;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    rect(g, 18, 11, 20, 1, 'T'); rect(g, 38, 11, 2, 3, 'X'); rect(g, 40, 11, 18, 1, 'T');
    for (let c = 23; c <= 31; c++) set(g, c, 7, 'o');
    rect(g, 44, 7, 6, 1, 'B'); set(g, 47, 7, 'C');
    set(g, 59, 7, 'o'); set(g, 60, 6, 'o');
    rect(g, 61, 11, 2, 3, 'X'); rect(g, 63, 11, 26, 1, 'T');
    rect(g, 71, 7, 5, 1, 'B'); set(g, 73, 7, 'M');
    for (let c = 79; c <= 85; c += 2) set(g, c, 8, 'o');
    rect(g, 89, 11, 9, 3, 'X'); checkpointCol = 93; set(g, 95, 7, 'S');
    rect(g, 98, 11, 22, 1, 'T'); rect(g, 120, 11, 2, 3, 'X'); rect(g, 122, 11, 18, 1, 'T');
    for (let c = 104; c <= 114; c += 2) set(g, c, 7, 'o');
    rect(g, 127, 7, 6, 1, 'B'); set(g, 130, 7, '?');
    set(g, 141, 7, 'o'); set(g, 142, 6, 'o');
    rect(g, 143, 11, 2, 3, 'X'); rect(g, 145, 11, 41, 1, 'T');
    rect(g, 155, 7, 7, 1, 'B'); set(g, 158, 7, 'M'); set(g, 159, 4, '1');
    for (let c = 167; c <= 177; c += 2) set(g, c, 7, 'o');
    stairs(g, 192, 8, 1); rect(g, 200, 4, 1, 8, 'X'); flagCol = 207;
    return wrap({ id: 7, code: '2-3', name: 'Cheep-Cheep Bridge', theme: 'overworld', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 7) {
    // 2-4: FORTRESS KEEP (Pure NES Castle: Twin Wrapping Elevators, Fire Bars, Podoboos, False Bowser -> Koopa Troopa)
    const W = 186, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 22, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addPodoboo(24.5, 0.4);
    ground(g, 27, 66, 'X');
    addFireBar(g, 35, 9, 2.2, 5, 0);
    addFireBar(g, 46, 7, -2.3, 5, Math.PI);
    addFireBar(g, 57, 9, 2.2, 5, 0.9); set(g, 60, 8, 'C');
    platforms.push(
      { x: 68 * 16, y: 10 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 2 * 16, max: 14.2 * 16, speed: 38, dir: -1 },
      { x: 74 * 16, y: 6 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 2 * 16, max: 14.2 * 16, speed: 38, dir: 1 }
    );
    addPodoboo(71.5, 0.7);
    ground(g, 80, 116, 'X'); checkpointCol = 83; set(g, 87, 8, 'M'); set(g, 89, 5, '1');
    rect(g, 94, 8, 10, 1, 'B');
    addFireBar(g, 99, 8, -2.1, 4, 0.5);
    addFireBar(g, 109, 8, 2.4, 5, 0);
    platforms.push({ x: 118 * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: 117.5 * 16, max: 127.5 * 16, speed: 46, dir: 1 });
    addPodoboo(122, 0.5);
    ground(g, 132, 143, 'X'); set(g, 136, 8, 'M'); set(g, 138, 8, '?');
    addFireBar(g, 141, 9, -2.2, 4, 0.2);
    addCastleEnd(g, W, 144, 18, { hp: 5, fireTimer: 1.4, jumpTimer: 2.1, falseBossType: 'koopa' }, 'toad');
    return wrap({ id: 8, code: '2-4', name: 'Fortress Keep', theme: 'castle', timeLimit: 360, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 3 (STARLIGHT NIGHT) -------------------- */
  if (worldIdx === 8) {
    // 3-1: STARRY HILLS (Night Debut, Hammer Bros, Classic Koopa Stair Bounce, Beanstalk Vine -> Cloud Heaven!)
    const W = 200, g = fill(W);
    ground(g, 0, 62); ground(g, 66, 122); ground(g, 126, 162); ground(g, 166, W - 1);
    vineReturnCol = 152;
    set(g, 12, 8, 'M'); set(g, 14, 8, '?'); set(g, 15, 8, 'B'); set(g, 16, 8, '?');
    enemies.push({ type: 'paratroopa', color: 'green', x: 20 * 16, y: 10 * 16 }, { type: 'goomba', x: 25 * 16, y: 11 * 16 });
    pipe(g, 30, 9, true, plants);
    // Classic 3-1 Twin Brick Hammer Bro Arena!
    rect(g, 38, 8, 10, 1, 'B'); rect(g, 38, 4, 10, 1, 'B');
    set(g, 42, 8, 'C'); set(g, 43, 4, 'M');
    enemies.push(
      { type: 'hammerbro', x: 42 * 16, y: 8 * 16 - 20, minX: 38 * 16, maxX: 47 * 16, throwTimer: 1.1, jumpTimer: 2.4 },
      { type: 'hammerbro', x: 45 * 16, y: 4 * 16 - 20, minX: 39 * 16, maxX: 47 * 16, throwTimer: 1.8, jumpTimer: 2.8 }
    );
    pipe(g, 55, 9, false, plants); warpPipes.push({ col: 55, topRow: 9, exitCol: 132, exitRow: 10, variant: 'vault' });
    set(g, 63, 7, 'o'); set(g, 64, 6, 'o'); set(g, 65, 7, 'o');
    // Secret Beanstalk Vine Brick + Starman
    rect(g, 74, 8, 8, 1, 'B'); set(g, 77, 8, 'V'); set(g, 79, 8, 'S');
    enemies.push({ type: 'koopa', color: 'green', x: 75 * 16, y: 10 * 16 }, { type: 'goomba', x: 82 * 16, y: 11 * 16 });
    checkpointCol = 88;
    pipe(g, 94, 8, true, plants);
    set(g, 102, 8, 'M'); set(g, 104, 4, '1');
    enemies.push({ type: 'paratroopa', color: 'green', x: 108 * 16, y: 10 * 16 }, { type: 'buzzy', x: 115 * 16, y: 11 * 16 });
    set(g, 123, 7, 'o'); set(g, 124, 6, 'o'); set(g, 125, 7, 'o');
    pipe(g, 132, 10, false, plants);
    rect(g, 140, 8, 8, 1, 'B'); set(g, 143, 8, '?'); set(g, 145, 8, 'M');
    enemies.push({ type: 'hammerbro', x: 144 * 16, y: 8 * 16 - 20, minX: 140 * 16, maxX: 147 * 16, throwTimer: 1.2, jumpTimer: 2.3 });
    // Iconic 3-1 End Staircase with Koopas descending!
    stairs(g, 170, 8, 1); rect(g, 178, 4, 1, 8, 'X');
    enemies.push({ type: 'koopa', color: 'green', x: 175 * 16, y: 5 * 16 }, { type: 'koopa', color: 'green', x: 172 * 16, y: 8 * 16 });
    flagCol = 186;
    return wrap({ id: 9, code: '3-1', name: 'Starry Hills', theme: 'night', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 9) {
    // 3-2: KOOPA NIGHT RUN (Fast Flat Starry Dash + Shell Chain Heaven!)
    const W = 196, g = fill(W);
    ground(g, 0, 84); ground(g, 88, 144); ground(g, 148, W - 1);
    set(g, 12, 8, 'M'); set(g, 15, 8, '?');
    enemies.push(
      { type: 'koopa', color: 'green', x: 20 * 16, y: 10 * 16 },
      { type: 'goomba', x: 24 * 16, y: 11 * 16 }, { type: 'goomba', x: 26 * 16, y: 11 * 16 }, { type: 'goomba', x: 28 * 16, y: 11 * 16 }
    );
    pipe(g, 34, 9, true, plants);
    set(g, 42, 8, 'B'); set(g, 43, 8, 'S'); set(g, 44, 8, 'B');
    // Packed Starman Sprint Corridor!
    for (let c = 48; c <= 74; c += 5) {
      enemies.push({ type: c % 10 === 0 ? 'koopa' : 'goomba', color: 'green', x: c * 16, y: 10 * 16 });
    }
    pipe(g, 78, 9, true, plants);
    checkpointCol = 82;
    set(g, 85, 7, 'o'); set(g, 86, 6, 'o'); set(g, 87, 7, 'o');
    rect(g, 94, 8, 9, 1, 'B'); set(g, 98, 8, 'M'); set(g, 100, 4, '1');
    enemies.push({ type: 'paratroopa', color: 'green', x: 96 * 16, y: 6 * 16 }, { type: 'buzzy', x: 106 * 16, y: 11 * 16 }, { type: 'buzzy', x: 109 * 16, y: 11 * 16 });
    pipe(g, 114, 8, true, plants);
    set(g, 122, 8, 'C'); set(g, 124, 8, '?');
    enemies.push({ type: 'koopa', color: 'green', x: 128 * 16, y: 10 * 16 }, { type: 'goomba', x: 132 * 16, y: 11 * 16 }, { type: 'goomba', x: 135 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 140 * 16, y: 10 * 16 });
    set(g, 145, 7, 'o'); set(g, 146, 6, 'o'); set(g, 147, 7, 'o');
    pipe(g, 154, 9, true, plants);
    enemies.push({ type: 'koopa', color: 'red', x: 162 * 16, y: 10 * 16 });
    stairs(g, 168, 8, 1); rect(g, 176, 4, 1, 8, 'X'); flagCol = 184;
    return wrap({ id: 10, code: '3-2', name: 'Koopa Night Run', theme: 'night', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 10) {
    // 3-3: CANOPY SCALES (Classic NES 3-3 Athletic Treetops + 2 Twin Pulley Balance Scales!)
    const W = 188, g = fill(W);
    ground(g, 0, 16); ground(g, 160, W - 1);
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    canopy(g, 19, 10, 9); for (let c = 21; c <= 26; c++) set(g, c, 8, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 24 * 16, y: 8 * 16 });
    canopy(g, 31, 8, 8); enemies.push({ type: 'goomba', x: 34 * 16, y: 7 * 16 });
    // Pulley Scale #1
    pulleys.push({ xA: 42 * 16, xB: 51 * 16, yA: 7.5 * 16, yB: 9 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    set(g, 44, 5, 'o'); set(g, 52, 6, 'o');
    canopy(g, 57, 9, 11); set(g, 62, 5, 'C');
    enemies.push({ type: 'paratroopa', color: 'green', x: 63 * 16, y: 7 * 16 });
    canopy(g, 71, 7, 12); set(g, 76, 3, 'M'); checkpointCol = 79;
    enemies.push({ type: 'koopa', color: 'red', x: 75 * 16, y: 5 * 16 });
    platforms.push({ x: 85 * 16, y: 8.5 * 16, w: 44, h: 8, axis: 'x', min: 84.5 * 16, max: 93 * 16, speed: 44, dir: 1 });
    canopy(g, 97, 8, 10); set(g, 101, 4, '1');
    enemies.push({ type: 'paratroopa', color: 'red', x: 109 * 16, y: 6.5 * 16, baseY: 6.5 * 16, amp: 28 });
    canopy(g, 112, 9, 10); enemies.push({ type: 'koopa', color: 'red', x: 116 * 16, y: 7 * 16 });
    // Pulley Scale #2
    pulleys.push({ xA: 125 * 16, xB: 134 * 16, yA: 7 * 16, yB: 9.5 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    set(g, 127, 4, 'o'); set(g, 135, 6, 'o');
    canopy(g, 142, 8, 14); set(g, 147, 4, 'M');
    enemies.push({ type: 'paratroopa', color: 'green', x: 150 * 16, y: 6 * 16 });
    stairs(g, 164, 7, 1); rect(g, 171, 5, 1, 7, 'X'); flagCol = 177;
    return wrap({ id: 11, code: '3-3', name: 'Canopy Scales', theme: 'sky', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 11) {
    // 3-4: EMBER KEEP (False Bowser -> Buzzy Beetle)
    const W = 180, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 22, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    // Lava Pillar Corridor with Podoboos
    rect(g, 25, 10, 4, 4, 'X'); rect(g, 32, 9, 4, 5, 'X'); rect(g, 39, 10, 4, 4, 'X');
    addPodoboo(23.5, 0.3); addPodoboo(30.5, 0.9); addPodoboo(37.5, 0.5); addPodoboo(44.5, 1.1);
    set(g, 26, 7, 'o'); set(g, 33, 6, 'o'); set(g, 40, 7, 'o');
    ground(g, 46, 82, 'X');
    addFireBar(g, 54, 8, 2.2, 5, 0);
    addFireBar(g, 64, 9, -2.3, 5, 1.2);
    addFireBar(g, 71, 7, 2.1, 4, 0.4);
    set(g, 74, 8, 'C'); checkpointCol = 78;
    platforms.push(
      { x: 84 * 16, y: 10 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 90 * 16, y: 9 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    addPodoboo(88, 0.6);
    ground(g, 96, 135, 'X'); set(g, 101, 8, 'M'); set(g, 103, 5, '1');
    addFireBar(g, 112, 8, 2.1, 6, 0, true);
    addFireBar(g, 124, 9, -2.2, 5, 0.8);
    set(g, 131, 8, 'M');
    addCastleEnd(g, W, 136, 18, { hp: 6, fireTimer: 1.35, jumpTimer: 2.0, falseBossType: 'buzzy' }, 'toad');
    return wrap({ id: 12, code: '3-4', name: 'Ember Keep', theme: 'castle', timeLimit: 360, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 4 (MUSHROOM HIGHLANDS) -------------------- */
  if (worldIdx === 12) {
    // 4-1: LAKITU MEADOWS (Classic NES 4-1 Lakitu & Spiny Debut!)
    const W = 200, g = fill(W);
    ground(g, 0, 58); ground(g, 62, 118); ground(g, 122, 160); ground(g, 164, W - 1);
    set(g, 12, 8, 'M'); set(g, 14, 8, '?'); set(g, 15, 8, '?');
    enemies.push({ type: 'lakitu', x: 24 * 16, y: 2.2 * 16, throwTimer: 1.6 });
    pipe(g, 28, 9, true, plants);
    rect(g, 36, 8, 8, 1, 'B'); for (let c = 37; c <= 42; c++) set(g, c, 7, 'o');
    pipe(g, 48, 8, false, plants); warpPipes.push({ col: 48, topRow: 8, exitCol: 146, exitRow: 10, variant: 'stepped' });
    set(g, 54, 7, '1');
    set(g, 59, 7, 'o'); set(g, 60, 6, 'o'); set(g, 61, 7, 'o');
    rect(g, 68, 8, 9, 1, 'B'); set(g, 72, 8, 'M'); set(g, 74, 8, 'C');
    pipe(g, 82, 9, true, plants);
    checkpointCol = 88;
    rect(g, 94, 7, 10, 1, 'B'); set(g, 99, 7, 'S');
    enemies.push({ type: 'spiny', x: 96 * 16, y: 11 * 16 }, { type: 'spiny', x: 108 * 16, y: 11 * 16 });
    pipe(g, 112, 8, true, plants);
    set(g, 119, 7, 'o'); set(g, 120, 6, 'o'); set(g, 121, 7, 'o');
    rect(g, 128, 8, 8, 1, 'B'); set(g, 131, 8, 'M');
    pipe(g, 146, 10, false, plants);
    pipe(g, 154, 9, true, plants);
    stairs(g, 170, 8, 1); rect(g, 178, 4, 1, 8, 'X'); flagCol = 186;
    return wrap({ id: 13, code: '4-1', name: 'Lakitu Meadows', theme: 'overworld', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 13) {
    // 4-2: TWIN-WARP CAVERN (Secret Beanstalk Vine -> Sky Warp 6-1/7-1/8-1 AND Ceiling Warp -> 5-1!)
    const W = 212, g = fill(W);
    rect(g, 5, 1, 141, 1, 'B'); rect(g, 154, 2, 22, 1, 'B');
    ground(g, 0, 48); ground(g, 52, 96); ground(g, 100, 140); ground(g, 154, W - 1);
    vineReturnCol = 128;
    vineWarpZone = {
      pipes: [
        { col: 14, topRow: 8, destWorldIdx: 20, label: '6-1' },
        { col: 22, topRow: 8, destWorldIdx: 24, label: '7-1' },
        { col: 30, topRow: 8, destWorldIdx: 28, label: '8-1' },
      ]
    };
    set(g, 10, 8, 'M'); set(g, 11, 8, '?'); set(g, 12, 8, '?');
    enemies.push({ type: 'goomba', x: 16 * 16, y: 11 * 16 }, { type: 'buzzy', x: 21 * 16, y: 11 * 16 });
    pipe(g, 28, 9, true, plants);
    rect(g, 36, 8, 8, 1, 'B'); set(g, 39, 8, 'C');
    enemies.push({ type: 'koopa', color: 'red', x: 42 * 16, y: 10 * 16 });
    set(g, 49, 7, 'o'); set(g, 50, 6, 'o'); set(g, 51, 7, 'o');
    // Famous 4-2 Secret Beanstalk Vine Block ('V' at col 64, row 8) — opens ceiling gap above so Mario climbs straight to Sky Warp Zone (6, 7, 8)!
    rect(g, 61, 8, 7, 1, 'B'); set(g, 64, 8, 'V'); set(g, 64, 1, '.'); set(g, 63, 1, '.'); set(g, 65, 1, '.');
    set(g, 62, 8, 'M');
    enemies.push({ type: 'buzzy', x: 66 * 16, y: 11 * 16 }, { type: 'buzzy', x: 74 * 16, y: 11 * 16 });
    pipe(g, 78, 8, false, plants); warpPipes.push({ col: 78, topRow: 8, exitCol: 116, exitRow: 10 });
    checkpointCol = 88;
    pipe(g, 90, 9, true, plants);
    set(g, 97, 7, 'o'); set(g, 98, 6, 'o'); set(g, 99, 7, 'o');
    rect(g, 105, 8, 7, 1, 'B'); set(g, 108, 8, 'S'); set(g, 110, 4, '1');
    pipe(g, 116, 10, false, plants);
    enemies.push({ type: 'koopa', color: 'red', x: 122 * 16, y: 10 * 16 }, { type: 'buzzy', x: 132 * 16, y: 11 * 16 });
    // Elevators up to ceiling Warp Zone (5-1)
    platforms.push(
      { x: 142 * 16, y: 10 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 38, dir: -1 },
      { x: 148 * 16, y: 5 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 38, dir: 1 }
    );
    enemies.push({ type: 'buzzy', x: 158 * 16, y: 11 * 16 });
    for (let r = 3; r < 12; r++) { set(g, 171, r, '{'); set(g, 172, r, '}'); }
    rect(g, 173, 3, 2, 9, 'B');
    set(g, 169, 10, 'E'); set(g, 170, 10, 'E'); set(g, 169, 11, 'E'); set(g, 170, 11, 'E');
    const exitGoalPipe = { col: 169, topRow: 10 };
    // Ceiling Warp Zone behind wall -> World 5-1!
    pipe(g, 188, 9, false, plants);
    rect(g, 206, 0, 6, 12, 'B');
    warpZoneBanner = { col: 189, row: 4 };
    warpZonePipes.push({ col: 188, topRow: 9, destWorldIdx: 16, label: '5-1' });
    return wrap({ id: 14, code: '4-2', name: 'Twin-Warp Cavern', theme: 'underground', timeLimit: 400, width: W, grid: g, flagCol: 0, exitGoalPipe });
  }

  if (worldIdx === 14) {
    // 4-3: MUSHROOM CANOPY (Giant Spotted Mushroom Islands + Pulleys + Falling Lifts!)
    const W = 186, g = fill(W);
    ground(g, 0, 16); ground(g, 158, W - 1);
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    canopy(g, 19, 10, 8); for (let c = 20; c <= 25; c++) set(g, c, 8, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 23 * 16, y: 8 * 16 });
    canopy(g, 29, 8, 9); enemies.push({ type: 'paratroopa', color: 'green', x: 33 * 16, y: 6 * 16 });
    pulleys.push({ xA: 41 * 16, xB: 49.5 * 16, yA: 7.5 * 16, yB: 9 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    set(g, 43, 5, 'o'); set(g, 44, 5, 'o'); set(g, 50, 6, 'o'); set(g, 51, 6, 'o');
    canopy(g, 56, 10, 10); springs.push({ col: 58, groundRow: 10, comp: 0 });
    canopy(g, 59, 5, 7); set(g, 62, 2, '1'); for (let c = 60; c <= 64; c++) set(g, c, 4, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 62 * 16, y: 8 * 16 });
    canopy(g, 70, 9, 13); set(g, 74, 5, 'M'); set(g, 75, 5, 'C'); checkpointCol = 80;
    enemies.push({ type: 'paratroopa', color: 'green', x: 76 * 16, y: 7 * 16 });
    platforms.push(
      { x: 85.5 * 16, y: 9 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 92 * 16, y: 7.5 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    set(g, 87, 6, 'o'); set(g, 93, 5, 'o');
    canopy(g, 99, 8, 12); set(g, 104, 4, 'S');
    enemies.push({ type: 'paratroopa', color: 'red', x: 112.5 * 16, y: 6.5 * 16, baseY: 6.5 * 16, amp: 28 });
    canopy(g, 115, 7, 10); enemies.push({ type: 'koopa', color: 'red', x: 119 * 16, y: 5 * 16 });
    pulleys.push({ xA: 128.5 * 16, xB: 137.5 * 16, yA: 7 * 16, yB: 9.5 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    set(g, 130, 4, 'o'); set(g, 138, 6, 'o');
    canopy(g, 144, 8, 11); set(g, 149, 4, 'M');
    enemies.push({ type: 'paratroopa', color: 'green', x: 150 * 16, y: 6 * 16 });
    stairs(g, 162, 7, 1); rect(g, 169, 5, 1, 7, 'X'); flagCol = 175;
    return wrap({ id: 15, code: '4-3', name: 'Mushroom Canopy', theme: 'mushroom', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 15) {
    // 4-4: LABYRINTH CASTLE (First NES Maze Castle: Gate 1 UPPER, Gate 2 LOWER, False Bowser -> Spiny!)
    const W = 204, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 22, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addPodoboo(24.5, 0.5);
    // Maze Gate 1 (cols 28..64): Take UPPER deck (row 7) — gold coins hint!
    ground(g, 27, 68, 'X');
    rect(g, 29, 10, 2, 2, 'X'); rect(g, 33, 7, 30, 1, 'X');
    for (let c = 38; c <= 48; c += 2) set(g, c, 5, 'o');
    addFireBar(g, 48, 7, 2.2, 4, 0);
    addFireBar(g, 56, 11, -2.1, 4, 0.7);
    mazeSections.push({ checkCol: 63, loopBackX: 29 * 16, correctMinY: 0, correctMaxY: 7.5 * 16, hint: 'TRY UPPER PATH!', cleared: false });
    // Mid Checkpoint + Lava Bridge
    checkpointCol = 69;
    ground(g, 69, 84, 'X'); set(g, 74, 8, 'M'); set(g, 76, 5, '1');
    addFireBar(g, 80, 9, -2.3, 5, 0.5);
    // Maze Gate 2 (cols 88..126): Take LOWER floor (row 12) — gold coins hint!
    ground(g, 88, 130, 'X');
    rect(g, 90, 10, 2, 2, 'X'); rect(g, 94, 7, 30, 1, 'X');
    for (let c = 98; c <= 108; c += 2) set(g, c, 10, 'o');
    addFireBar(g, 110, 11, 2.1, 4, 1.0);
    addFireBar(g, 118, 7, -2.2, 4, 0.2);
    mazeSections.push({ checkCol: 124, loopBackX: 90 * 16, correctMinY: 8.5 * 16, correctMaxY: 14 * 16, hint: 'TRY LOWER PATH!', cleared: false });
    // Pre-Boss Gauntlet
    platforms.push({ x: 132 * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: 131.5 * 16, max: 142 * 16, speed: 46, dir: 1 });
    addPodoboo(137, 0.4);
    ground(g, 146, 159, 'X'); set(g, 151, 8, 'M'); set(g, 153, 8, '?');
    addFireBar(g, 156, 9, 2.2, 4, 0.5);
    addCastleEnd(g, W, 160, 18, { hp: 6, fireTimer: 1.3, jumpTimer: 1.95, falseBossType: 'spiny' }, 'toad');
    return wrap({ id: 16, code: '4-4', name: 'Labyrinth Castle', theme: 'castle', timeLimit: 400, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 5 (FROSTBITE FRONTIER) -------------------- */
  if (worldIdx === 16) {
    // 5-1: FROSTY PLAINS (Snow Biome + Bullet Bill Storm + Falling Platforms + Vine -> Cloud Heaven!)
    const W = 196, g = fill(W);
    ground(g, 0, 48); ground(g, 62, 114); ground(g, 128, W - 1);
    bulletStorm = true; vineReturnCol = 142;
    set(g, 12, 8, 'M'); set(g, 14, 8, '?'); set(g, 15, 8, 'B'); set(g, 16, 8, '?');
    enemies.push({ type: 'buzzy', x: 20 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 26 * 16, y: 10 * 16 });
    pipe(g, 32, 9, false, plants); warpPipes.push({ col: 32, topRow: 9, exitCol: 134, exitRow: 9 });
    set(g, 38, 8, 'H'); set(g, 39, 8, 'H'); rect(g, 40, 5, 5, 1, 'B'); set(g, 42, 5, 'C');
    platforms.push(
      { x: 50.5 * 16, y: 10 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 56.5 * 16, y: 8.5 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    set(g, 52, 7, 'o'); set(g, 53, 7, 'o'); set(g, 57, 6, 'o'); set(g, 58, 6, 'o');
    rect(g, 69, 8, 9, 1, 'B'); set(g, 71, 8, 'M'); set(g, 74, 8, 'V');
    enemies.push({ type: 'hammerbro', x: 74 * 16, y: 8 * 16 - 20, minX: 70 * 16, maxX: 77 * 16, throwTimer: 1.1, jumpTimer: 2.4 });
    checkpointCol = 82;
    stairs(g, 88, 4, 1); stairs(g, 92, 4, -1); set(g, 100, 7, 'S');
    enemies.push({ type: 'buzzy', x: 102 * 16, y: 11 * 16 }, { type: 'buzzy', x: 106 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 111 * 16, y: 10 * 16 });
    platforms.push(
      { x: 116.5 * 16, y: 9.5 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 122.5 * 16, y: 8 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    set(g, 118, 6, 'o'); set(g, 123, 5, 'o');
    pipe(g, 134, 9, false, plants); set(g, 146, 8, 'M'); set(g, 148, 4, '1');
    enemies.push({ type: 'koopa', color: 'red', x: 152 * 16, y: 10 * 16 }, { type: 'buzzy', x: 158 * 16, y: 11 * 16 });
    springs.push({ col: 164, groundRow: 12, comp: 0 });
    stairs(g, 168, 8, 1); rect(g, 176, 4, 1, 8, 'X'); flagCol = 184;
    return wrap({ id: 17, code: '5-1', name: 'Frosty Plains', theme: 'snow', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 17) {
    // 5-2: BLIZZARD STRONGHOLD (Snowy Brick Towers, Twin Hammer Bros, Blasters & Springboard Vault!)
    const W = 198, g = fill(W);
    ground(g, 0, 52); ground(g, 56, 108); ground(g, 112, 156); ground(g, 160, W - 1);
    set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    enemies.push({ type: 'buzzy', x: 18 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 24 * 16, y: 10 * 16 });
    addBlaster(g, 30, 9); addBlaster(g, 38, 8);
    rect(g, 42, 8, 7, 1, 'B'); set(g, 45, 8, 'C');
    enemies.push({ type: 'koopa', color: 'red', x: 46 * 16, y: 10 * 16 });
    set(g, 53, 7, 'o'); set(g, 54, 6, 'o'); set(g, 55, 7, 'o');
    // Twin Hammer Bro Snow Fortress!
    rect(g, 62, 8, 11, 1, 'B'); rect(g, 64, 4, 7, 1, 'B');
    set(g, 67, 8, 'M'); set(g, 67, 4, '1');
    enemies.push(
      { type: 'hammerbro', x: 66 * 16, y: 8 * 16 - 20, minX: 62 * 16, maxX: 72 * 16, throwTimer: 1.0, jumpTimer: 2.2 },
      { type: 'hammerbro', x: 69 * 16, y: 4 * 16 - 20, minX: 64 * 16, maxX: 70 * 16, throwTimer: 1.7, jumpTimer: 2.6 }
    );
    pipe(g, 79, 9, false, plants);
    warpPipes.push({ col: 79, topRow: 9, exitCol: 148, exitRow: 10, kind: 'water' });
    checkpointCol = 85;
    springs.push({ col: 90, groundRow: 12, comp: 0 });
    rect(g, 94, 5, 10, 1, 'B'); for (let c = 95; c <= 102; c++) set(g, c, 4, 'o'); set(g, 98, 5, 'S');
    addBlaster(g, 105, 9);
    set(g, 109, 7, 'o'); set(g, 110, 6, 'o'); set(g, 111, 7, 'o');
    rect(g, 118, 8, 10, 1, 'B'); set(g, 122, 8, 'M');
    enemies.push({ type: 'hammerbro', x: 123 * 16, y: 8 * 16 - 20, minX: 118 * 16, maxX: 127 * 16, throwTimer: 1.0, jumpTimer: 2.3 });
    addBlaster(g, 134, 9); addBlaster(g, 142, 8);
    pipe(g, 148, 10, false, plants);
    enemies.push({ type: 'buzzy', x: 145 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 153 * 16, y: 10 * 16 });
    springs.push({ col: 164, groundRow: 12, comp: 0 });
    stairs(g, 170, 8, 1); rect(g, 178, 4, 1, 8, 'X'); flagCol = 186;
    return wrap({ id: 18, code: '5-2', name: 'Blizzard Stronghold', theme: 'snow', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 18) {
    // 5-3: SKYLINE BULLET RUN (Classic NES 5-3 Hard Treetops + Bullet Bill Storm!)
    const W = 186, g = fill(W);
    ground(g, 0, 16); ground(g, 158, W - 1);
    bulletStorm = true;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    canopy(g, 19, 10, 8); enemies.push({ type: 'koopa', color: 'red', x: 23 * 16, y: 8 * 16 });
    canopy(g, 30, 8, 8); set(g, 33, 4, 'C');
    enemies.push({ type: 'paratroopa', color: 'green', x: 34 * 16, y: 6 * 16 });
    platforms.push(
      { x: 41 * 16, y: 9 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 47 * 16, y: 7.5 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    canopy(g, 54, 8, 10); for (let c = 56; c <= 61; c++) set(g, c, 6, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 59 * 16, y: 6 * 16 });
    canopy(g, 67, 9, 12); set(g, 71, 5, 'M'); checkpointCol = 76;
    enemies.push({ type: 'paratroopa', color: 'red', x: 81.5 * 16, y: 6.5 * 16, baseY: 6.5 * 16, amp: 28 });
    canopy(g, 84, 7, 10); set(g, 88, 3, 'S');
    pulleys.push({ xA: 97 * 16, xB: 106 * 16, yA: 7 * 16, yB: 9 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    canopy(g, 113, 8, 11); enemies.push({ type: 'paratroopa', color: 'green', x: 118 * 16, y: 6 * 16 });
    platforms.push({ x: 127 * 16, y: 9 * 16, w: 44, h: 8, axis: 'x', min: 126.5 * 16, max: 136 * 16, speed: 46, dir: 1 });
    canopy(g, 141, 8, 13); set(g, 147, 4, 'M'); set(g, 149, 4, '1');
    enemies.push({ type: 'koopa', color: 'red', x: 146 * 16, y: 6 * 16 });
    stairs(g, 162, 7, 1); rect(g, 169, 5, 1, 7, 'X'); flagCol = 175;
    return wrap({ id: 19, code: '5-3', name: 'Skyline Bullet Run', theme: 'sky', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 19) {
    // 5-4: WHIRLING FLAME KEEP (Long 8-Orb & Double-Arm Fire Bars, False Bowser -> Lakitu!)
    const W = 184, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 20, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addPodoboo(22.5, 0.3);
    ground(g, 25, 64, 'X');
    addFireBar(g, 34, 8, 1.85, 8, 0); // Long classic 5-4 giant Fire Bar!
    addFireBar(g, 44, 10, 2.2, 4, 0.8);
    addFireBar(g, 52, 8, -2.1, 5, 0, true); // Double-arm!
    set(g, 59, 8, 'C');
    platforms.push(
      { x: 66 * 16, y: 10 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 2 * 16, max: 14.2 * 16, speed: 40, dir: -1 },
      { x: 72 * 16, y: 5.5 * 16, w: 44, h: 8, axis: 'y', wrap: true, min: 2 * 16, max: 14.2 * 16, speed: 40, dir: 1 }
    );
    addPodoboo(69.5, 0.7);
    ground(g, 78, 118, 'X'); checkpointCol = 82; set(g, 86, 8, 'M'); set(g, 88, 5, '1');
    addFireBar(g, 97, 8, 1.9, 8, 1.2);
    addFireBar(g, 110, 7, -2.2, 5, 0, true);
    platforms.push(
      { x: 120 * 16, y: 10 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 126 * 16, y: 9 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    addPodoboo(124, 0.5);
    ground(g, 132, 141, 'X'); set(g, 136, 8, 'M');
    addCastleEnd(g, W, 142, 18, { hp: 6, fireTimer: 1.25, jumpTimer: 1.95, falseBossType: 'lakitu' }, 'toad');
    return wrap({ id: 20, code: '5-4', name: 'Whirling Flame Keep', theme: 'castle', timeLimit: 380, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 6 (MIDNIGHT SUMMIT) -------------------- */
  if (worldIdx === 20) {
    // 6-1: SPINY NIGHTFALL (Lakitu & Spinies over Night Brick Stairs!)
    const W = 198, g = fill(W);
    ground(g, 0, 50); ground(g, 54, 108); ground(g, 112, 158); ground(g, 162, W - 1);
    set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    enemies.push({ type: 'lakitu', x: 22 * 16, y: 2.2 * 16, throwTimer: 1.4 });
    stairs(g, 24, 4, 1); stairs(g, 30, 4, -1);
    rect(g, 38, 7, 8, 1, 'B'); set(g, 42, 7, 'C');
    set(g, 51, 7, 'o'); set(g, 52, 6, 'o'); set(g, 53, 7, 'o');
    pipe(g, 59, 9, true, plants);
    rect(g, 66, 8, 9, 1, 'B'); set(g, 70, 8, 'M'); set(g, 72, 4, '1');
    enemies.push({ type: 'spiny', x: 74 * 16, y: 11 * 16 }, { type: 'spiny', x: 80 * 16, y: 11 * 16 });
    checkpointCol = 84;
    rect(g, 89, 7, 10, 1, 'B'); set(g, 94, 7, 'S');
    pipe(g, 102, 8, true, plants);
    set(g, 109, 7, 'o'); set(g, 110, 6, 'o'); set(g, 111, 7, 'o');
    stairs(g, 118, 5, 1); stairs(g, 125, 5, -1);
    rect(g, 138, 8, 8, 1, 'B'); set(g, 141, 8, 'M');
    pipe(g, 150, 9, true, plants);
    stairs(g, 168, 8, 1); rect(g, 176, 4, 1, 8, 'X'); flagCol = 184;
    return wrap({ id: 21, code: '6-1', name: 'Spiny Nightfall', theme: 'night', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 21) {
    // 6-2: PIPE LABYRINTH (Classic NES 6-2 Pipe Forest + Bonus Pipe + Vine -> Cloud Heaven!)
    const W = 204, g = fill(W);
    ground(g, 0, 62); ground(g, 66, 130); ground(g, 134, W - 1);
    vineReturnCol = 152;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    pipe(g, 18, 10, true, plants); pipe(g, 25, 8, true, plants); pipe(g, 33, 9, true, plants);
    enemies.push({ type: 'buzzy', x: 22 * 16, y: 11 * 16 }, { type: 'koopa', color: 'green', x: 30 * 16, y: 10 * 16 });
    pipe(g, 42, 8, false, plants); warpPipes.push({ col: 42, topRow: 8, exitCol: 142, exitRow: 10, kind: 'water' });
    pipe(g, 51, 9, true, plants);
    enemies.push({ type: 'buzzy', x: 47 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 56 * 16, y: 10 * 16 });
    set(g, 63, 7, 'o'); set(g, 64, 6, 'o'); set(g, 65, 7, 'o');
    rect(g, 72, 8, 9, 1, 'B'); set(g, 76, 8, 'V'); set(g, 74, 8, 'M');
    pipe(g, 84, 8, true, plants); checkpointCol = 90;
    pipe(g, 94, 10, true, plants); pipe(g, 102, 7, true, plants); pipe(g, 110, 9, true, plants);
    set(g, 98, 6, 'S'); set(g, 106, 4, '1');
    enemies.push({ type: 'buzzy', x: 98 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 115 * 16, y: 10 * 16 });
    pipe(g, 121, 8, true, plants);
    set(g, 131, 7, 'o'); set(g, 132, 6, 'o'); set(g, 133, 7, 'o');
    pipe(g, 142, 10, false, plants); pipe(g, 156, 8, true, plants);
    set(g, 149, 8, 'M'); set(g, 150, 8, 'C');
    enemies.push({ type: 'buzzy', x: 162 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 168 * 16, y: 10 * 16 });
    stairs(g, 174, 8, 1); rect(g, 182, 4, 1, 8, 'X'); flagCol = 190;
    return wrap({ id: 22, code: '6-2', name: 'Pipe Labyrinth', theme: 'night', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 22) {
    // 6-3: FROSTED TREETOPS (Winter Athletic Stage + Bullet Bill Storm + Springboard + Pulleys!)
    const W = 188, g = fill(W);
    ground(g, 0, 16); ground(g, 160, W - 1);
    bulletStorm = true;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    canopy(g, 19, 10, 7); enemies.push({ type: 'koopa', color: 'red', x: 22 * 16, y: 8 * 16 });
    platforms.push(
      { x: 29 * 16, y: 9 * 16, w: 40, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 35 * 16, y: 8 * 16, w: 40, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    canopy(g, 42, 8, 9); springs.push({ col: 44, groundRow: 8, comp: 0 });
    canopy(g, 54, 6, 8); for (let c = 56; c <= 60; c++) set(g, c, 4, 'o');
    pulleys.push({ xA: 65 * 16, xB: 74 * 16, yA: 7 * 16, yB: 9 * 16, topY: 2.5 * 16, w: 44, h: 8, vyA: 0, vyB: 0, snapped: false, maxDrop: 66 });
    canopy(g, 81, 8, 12); set(g, 85, 4, 'M'); checkpointCol = 89;
    enemies.push({ type: 'paratroopa', color: 'green', x: 87 * 16, y: 6 * 16 });
    platforms.push(
      { x: 96 * 16, y: 9 * 16, w: 40, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 40, dir: -1 },
      { x: 103 * 16, y: 6 * 16, w: 40, h: 8, axis: 'y', wrap: true, min: 1.5 * 16, max: 14.5 * 16, speed: 40, dir: 1 }
    );
    canopy(g, 110, 7, 10); set(g, 114, 3, '1');
    enemies.push({ type: 'paratroopa', color: 'red', x: 122.5 * 16, y: 6.5 * 16, baseY: 6.5 * 16, amp: 28 });
    canopy(g, 125, 8, 9); enemies.push({ type: 'koopa', color: 'red', x: 129 * 16, y: 6 * 16 });
    platforms.push(
      { x: 137 * 16, y: 9 * 16, w: 40, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 143 * 16, y: 8 * 16, w: 40, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    canopy(g, 150, 8, 7); set(g, 153, 4, 'M');
    stairs(g, 164, 7, 1); rect(g, 171, 5, 1, 7, 'X'); flagCol = 177;
    return wrap({ id: 23, code: '6-3', name: 'Frosted Treetops', theme: 'snow', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 23) {
    // 6-4: HAMMER KEEP (First Hammer-Throwing Bowser! False Bowser -> Blooper!)
    const W = 186, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 22, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addPodoboo(24.5, 0.4);
    ground(g, 27, 68, 'X');
    addFireBar(g, 36, 8, 2.2, 5, 0, true);
    addFireBar(g, 46, 9, -2.1, 5, 0.4);
    addFireBar(g, 55, 7, -2.3, 6, 1.0);
    addFireBar(g, 63, 9, 2.2, 4, 0.8);
    platforms.push({ x: 70 * 16, y: 10 * 16, w: 44, h: 8, axis: 'x', min: 69.5 * 16, max: 80 * 16, speed: 46, dir: 1 });
    addPodoboo(75, 0.6);
    ground(g, 84, 120, 'X'); checkpointCol = 87; set(g, 91, 8, 'M'); set(g, 93, 5, '1');
    rect(g, 98, 8, 10, 1, 'B');
    addFireBar(g, 103, 8, -2.2, 5, 0.6);
    addFireBar(g, 114, 8, 2.0, 7, 0);
    platforms.push(
      { x: 122 * 16, y: 10 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 128 * 16, y: 9 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    addPodoboo(126, 0.4);
    ground(g, 134, 143, 'X'); set(g, 138, 8, 'M'); set(g, 140, 8, '?');
    addCastleEnd(g, W, 144, 18, { hp: 7, fireTimer: 1.25, jumpTimer: 1.9, throwsHammers: true, hammerTimer: 2.1, falseBossType: 'blooper' }, 'toad');
    return wrap({ id: 24, code: '6-4', name: 'Hammer Keep', theme: 'castle', timeLimit: 380, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 7 (ABYSSAL GAUNTLET) -------------------- */
  if (worldIdx === 24) {
    // 7-1: CANNON FORTRESS (Towering Bill Blaster Walls, Twin Hammer Bros, Buzzy Beetles, Bonus Pipe!)
    const W = 200, g = fill(W);
    ground(g, 0, 58); ground(g, 62, 118); ground(g, 122, 162); ground(g, 166, W - 1);
    set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addBlaster(g, 20, 10); addBlaster(g, 26, 8); addBlaster(g, 33, 9);
    enemies.push({ type: 'buzzy', x: 29 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 38 * 16, y: 10 * 16 });
    pipe(g, 46, 8, false, plants); warpPipes.push({ col: 46, topRow: 8, exitCol: 148, exitRow: 10, variant: 'vault' });
    set(g, 52, 7, 'C');
    set(g, 59, 7, 'o'); set(g, 60, 6, 'o'); set(g, 61, 7, 'o');
    // Twin Hammer Bro Cannon Yard
    rect(g, 68, 8, 11, 1, 'B'); rect(g, 70, 4, 7, 1, 'B');
    set(g, 73, 8, 'M'); set(g, 73, 4, '1');
    enemies.push(
      { type: 'hammerbro', x: 72 * 16, y: 8 * 16 - 20, minX: 68 * 16, maxX: 78 * 16, throwTimer: 1.0, jumpTimer: 2.2 },
      { type: 'hammerbro', x: 75 * 16, y: 4 * 16 - 20, minX: 70 * 16, maxX: 76 * 16, throwTimer: 1.6, jumpTimer: 2.5 }
    );
    checkpointCol = 84;
    addBlaster(g, 90, 9); addBlaster(g, 96, 7); addBlaster(g, 102, 10);
    set(g, 93, 5, 'S');
    enemies.push({ type: 'buzzy', x: 108 * 16, y: 11 * 16 }, { type: 'buzzy', x: 113 * 16, y: 11 * 16 });
    set(g, 119, 7, 'o'); set(g, 120, 6, 'o'); set(g, 121, 7, 'o');
    springs.push({ col: 126, groundRow: 12, comp: 0 });
    addBlaster(g, 132, 8); addBlaster(g, 140, 9);
    pipe(g, 148, 10, false, plants); set(g, 155, 8, 'M');
    enemies.push({ type: 'paratroopa', color: 'green', x: 158 * 16, y: 10 * 16 });
    stairs(g, 172, 8, 1); rect(g, 180, 4, 1, 8, 'X'); flagCol = 188;
    return wrap({ id: 25, code: '7-1', name: 'Cannon Fortress', theme: 'overworld', timeLimit: 400, width: W, grid: g });
  }

  if (worldIdx === 25) {
    // 7-2: ABYSSAL TRENCH (Second & Hardest Underwater Ocean + 3 Strong Whirlpools!)
    const W = 184, g = fill(W);
    spawn = { x: 40, y: 7 * 16 };
    ground(g, 0, 34); ground(g, 39, 76); ground(g, 81, 118); ground(g, 123, W - 1);
    whirlpools.push({ c0: 35, c1: 38 }, { c0: 77, c1: 80 }, { c0: 119, c1: 122 });
    set(g, 11, 8, 'M'); set(g, 12, 8, '?');
    rect(g, 18, 8, 2, 4, 'X'); rect(g, 25, 2, 4, 3, 'B');
    for (let c = 24; c <= 29; c++) set(g, c, 7, 'o');
    enemies.push({ type: 'cheep', color: 'red', mode: 'swim', x: 22 * 16, y: 5 * 16 }, { type: 'blooper', x: 31 * 16, y: 6 * 16 });
    set(g, 35, 6, 'o'); set(g, 36, 5, 'o'); set(g, 37, 5, 'o'); set(g, 38, 6, 'o');
    rect(g, 44, 7, 2, 5, 'X'); rect(g, 52, 2, 8, 2, 'B'); set(g, 56, 7, 'M'); rect(g, 64, 9, 3, 3, 'X');
    enemies.push(
      { type: 'cheep', color: 'red', mode: 'swim', x: 48 * 16, y: 5 * 16 },
      { type: 'blooper', x: 58 * 16, y: 5 * 16 },
      { type: 'cheep', color: 'gray', mode: 'swim', x: 66 * 16, y: 7 * 16 },
      { type: 'cheep', color: 'red', mode: 'swim', x: 73 * 16, y: 4 * 16 }
    );
    checkpointCol = 84;
    set(g, 78, 6, 'o'); set(g, 79, 6, 'o');
    rect(g, 90, 8, 3, 4, 'X'); rect(g, 98, 2, 10, 2, 'B'); set(g, 103, 7, 'M'); set(g, 105, 4, '1');
    for (let c = 99; c <= 106; c++) set(g, c, 5, 'o');
    enemies.push(
      { type: 'blooper', x: 94 * 16, y: 6 * 16 },
      { type: 'cheep', color: 'red', mode: 'swim', x: 108 * 16, y: 5 * 16 },
      { type: 'blooper', x: 114 * 16, y: 6 * 16 }
    );
    set(g, 120, 6, 'o'); set(g, 121, 6, 'o');
    rect(g, 130, 8, 2, 4, 'X'); rect(g, 140, 3, 2, 4, 'X');
    for (let c = 134; c <= 146; c += 2) set(g, c, 8, 'o');
    enemies.push(
      { type: 'cheep', color: 'red', mode: 'swim', x: 136 * 16, y: 4 * 16 },
      { type: 'blooper', x: 146 * 16, y: 5 * 16 },
      { type: 'cheep', color: 'red', mode: 'swim', x: 152 * 16, y: 7 * 16 }
    );
    const exitGoalPipe = addUnderwaterExit(g, W, 165);
    return wrap({ id: 26, code: '7-2', name: 'Abyssal Trench', theme: 'underwater', timeLimit: 400, width: W, grid: g, flagCol: 0, exitGoalPipe });
  }

  if (worldIdx === 26) {
    // 7-3: CHEEP-CHEEP EXPRESS (Authentic 222-tile harder daytime Cheep-Cheep Bridge + Koopas!)
    const W = 222, g = fill(W);
    ground(g, 0, 17); ground(g, 190, W - 1);
    cheepSpawner = true;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    rect(g, 18, 11, 18, 1, 'T'); rect(g, 36, 11, 2, 3, 'X'); rect(g, 38, 11, 20, 1, 'T');
    for (let c = 22; c <= 30; c++) set(g, c, 7, 'o');
    enemies.push({ type: 'koopa', color: 'green', x: 28 * 16, y: 9 * 16 });
    rect(g, 43, 7, 6, 1, 'B'); set(g, 46, 7, 'C');
    set(g, 59, 7, 'o'); set(g, 60, 6, 'o');
    rect(g, 61, 11, 2, 3, 'X'); rect(g, 63, 11, 28, 1, 'T');
    rect(g, 71, 7, 6, 1, 'B'); set(g, 74, 7, 'M');
    enemies.push({ type: 'koopa', color: 'green', x: 76 * 16, y: 9 * 16 }, { type: 'koopa', color: 'green', x: 84 * 16, y: 9 * 16 });
    rect(g, 91, 11, 9, 3, 'X'); checkpointCol = 95; set(g, 97, 7, 'S');
    rect(g, 100, 11, 22, 1, 'T'); rect(g, 122, 11, 2, 3, 'X'); rect(g, 124, 11, 20, 1, 'T');
    for (let c = 105; c <= 116; c += 2) set(g, c, 7, 'o');
    enemies.push({ type: 'koopa', color: 'red', x: 112 * 16, y: 9 * 16 }, { type: 'koopa', color: 'green', x: 133 * 16, y: 9 * 16 });
    set(g, 145, 7, 'o'); set(g, 146, 6, 'o');
    rect(g, 147, 11, 2, 3, 'X'); rect(g, 149, 11, 41, 1, 'T');
    rect(g, 159, 7, 7, 1, 'B'); set(g, 162, 7, 'M'); set(g, 163, 4, '1');
    enemies.push({ type: 'koopa', color: 'green', x: 168 * 16, y: 9 * 16 }, { type: 'koopa', color: 'red', x: 179 * 16, y: 9 * 16 });
    stairs(g, 196, 8, 1); rect(g, 204, 4, 1, 8, 'X'); flagCol = 211;
    return wrap({ id: 27, code: '7-3', name: 'Cheep-Cheep Express', theme: 'overworld', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 27) {
    // 7-4: TWIN-MAZE CITADEL (Second NES Maze Castle: Gate 1 LOWER, Gate 2 UPPER, False Bowser -> Hammer Bro!)
    const W = 206, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 22, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addPodoboo(24.5, 0.4);
    // Maze Gate 1 (cols 27..66): Take LOWER floor (row 12)!
    ground(g, 27, 68, 'X');
    rect(g, 29, 10, 2, 2, 'X'); rect(g, 33, 7, 30, 1, 'X');
    for (let c = 38; c <= 48; c += 2) set(g, c, 10, 'o');
    addFireBar(g, 49, 11, 2.2, 4, 0.4);
    addFireBar(g, 57, 7, -2.1, 4, 0.9);
    mazeSections.push({ checkCol: 63, loopBackX: 29 * 16, correctMinY: 8.5 * 16, correctMaxY: 14 * 16, hint: 'TRY LOWER PATH!', cleared: false });
    // Mid Checkpoint + Double-Arm Fire Bar
    checkpointCol = 70;
    ground(g, 69, 86, 'X'); set(g, 74, 8, 'M'); set(g, 76, 5, '1');
    addFireBar(g, 81, 8, -2.2, 5, 0, true);
    // Maze Gate 2 (cols 90..128): Take UPPER deck (row 7)!
    ground(g, 90, 132, 'X');
    rect(g, 92, 10, 2, 2, 'X'); rect(g, 96, 7, 30, 1, 'X');
    for (let c = 100; c <= 112; c += 2) set(g, c, 5, 'o');
    addFireBar(g, 112, 7, 2.3, 4, 0);
    addFireBar(g, 120, 11, -2.2, 4, 0.5);
    mazeSections.push({ checkCol: 126, loopBackX: 92 * 16, correctMinY: 0, correctMaxY: 7.5 * 16, hint: 'TRY UPPER PATH!', cleared: false });
    platforms.push(
      { x: 134 * 16, y: 10 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false },
      { x: 140 * 16, y: 9 * 16, w: 44, h: 8, kind: 'fall', vy: 0, triggered: false }
    );
    addPodoboo(138, 0.5);
    ground(g, 146, 161, 'X'); set(g, 151, 8, 'M'); set(g, 153, 8, '?');
    addFireBar(g, 156, 8, 2.3, 5, 0, true);
    addCastleEnd(g, W, 162, 18, { hp: 7, fireTimer: 1.2, jumpTimer: 1.9, throwsHammers: true, hammerTimer: 2.0, falseBossType: 'hammerbro' }, 'toad');
    return wrap({ id: 28, code: '7-4', name: 'Twin-Maze Citadel', theme: 'castle', timeLimit: 400, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 8 (DARK KOOPA KINGDOM) -------------------- */
  if (worldIdx === 28) {
    // 8-1: DARK KOOPA RUN (Iconic 312-tile Long Marathon Sprint with Tight 300s Timer, Fast Chasms & Packed Enemies!)
    const W = 312, g = fill(W);
    ground(g, 0, 44); ground(g, 48, 86); ground(g, 90, 134); ground(g, 138, 178);
    ground(g, 182, 222); ground(g, 226, 266); ground(g, 270, W - 1);
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    enemies.push(
      { type: 'goomba', x: 18 * 16, y: 11 * 16 }, { type: 'goomba', x: 20 * 16, y: 11 * 16 }, { type: 'goomba', x: 22 * 16, y: 11 * 16 },
      { type: 'koopa', color: 'green', x: 28 * 16, y: 10 * 16 }, { type: 'buzzy', x: 35 * 16, y: 11 * 16 }
    );
    pipe(g, 38, 9, true, plants);
    set(g, 45, 7, 'o'); set(g, 46, 6, 'o'); set(g, 47, 7, 'o');
    pipe(g, 52, 8, false, plants); warpPipes.push({ col: 52, topRow: 8, exitCol: 146, exitRow: 10, variant: 'vault' });
    set(g, 60, 7, '1');
    enemies.push({ type: 'paratroopa', color: 'green', x: 64 * 16, y: 10 * 16 }, { type: 'buzzy', x: 72 * 16, y: 11 * 16 }, { type: 'buzzy', x: 76 * 16, y: 11 * 16 });
    pipe(g, 80, 9, true, plants);
    set(g, 87, 7, 'o'); set(g, 88, 6, 'o'); set(g, 89, 7, 'o');
    rect(g, 96, 8, 9, 1, 'B'); set(g, 100, 8, 'S'); set(g, 102, 8, 'M');
    enemies.push({ type: 'koopa', color: 'green', x: 106 * 16, y: 10 * 16 }, { type: 'goomba', x: 110 * 16, y: 11 * 16 }, { type: 'goomba', x: 112 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 118 * 16, y: 10 * 16 });
    stairs(g, 124, 4, 1); stairs(g, 129, 4, -1);
    set(g, 135, 7, 'o'); set(g, 136, 6, 'o'); set(g, 137, 7, 'o');
    pipe(g, 146, 10, false, plants); checkpointCol = 152;
    rect(g, 156, 8, 8, 1, 'B'); set(g, 160, 8, 'M'); set(g, 162, 8, 'C');
    enemies.push({ type: 'buzzy', x: 166 * 16, y: 11 * 16 }, { type: 'buzzy', x: 170 * 16, y: 11 * 16 }, { type: 'koopa', color: 'green', x: 174 * 16, y: 10 * 16 });
    set(g, 179, 7, 'o'); set(g, 180, 6, 'o'); set(g, 181, 7, 'o');
    pipe(g, 188, 9, true, plants); pipe(g, 198, 8, true, plants); pipe(g, 208, 9, true, plants);
    enemies.push({ type: 'paratroopa', color: 'green', x: 193 * 16, y: 10 * 16 }, { type: 'goomba', x: 203 * 16, y: 11 * 16 }, { type: 'goomba', x: 205 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 215 * 16, y: 10 * 16 });
    set(g, 223, 7, 'o'); set(g, 224, 6, 'o'); set(g, 225, 7, 'o');
    stairs(g, 232, 4, 1); stairs(g, 238, 4, -1);
    rect(g, 246, 8, 7, 1, 'B'); set(g, 249, 8, 'M');
    enemies.push({ type: 'buzzy', x: 254 * 16, y: 11 * 16 }, { type: 'koopa', color: 'red', x: 259 * 16, y: 10 * 16 });
    springs.push({ col: 264, groundRow: 12, comp: 0 });
    set(g, 275, 8, 'M'); set(g, 277, 8, 'C');
    enemies.push({ type: 'paratroopa', color: 'green', x: 281 * 16, y: 10 * 16 });
    stairs(g, 286, 8, 1); rect(g, 294, 4, 1, 8, 'X'); flagCol = 301;
    return wrap({ id: 29, code: '8-1', name: 'Dark Koopa Run', theme: 'overworld', timeLimit: 300, width: W, grid: g });
  }

  if (worldIdx === 29) {
    // 8-2: BLASTER CANYON (232-tile Lakitu, Towering Bill Blasters, High Springboard Vault & Cloud Vine!)
    const W = 232, g = fill(W);
    ground(g, 0, 56); ground(g, 60, 114); ground(g, 118, 166); ground(g, 170, 196); ground(g, 200, W - 1);
    vineReturnCol = 180;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    enemies.push({ type: 'lakitu', x: 24 * 16, y: 2.2 * 16, throwTimer: 1.5 });
    addBlaster(g, 26, 9); addBlaster(g, 34, 7);
    springs.push({ col: 42, groundRow: 12, comp: 0 });
    rect(g, 46, 5, 8, 1, 'B'); for (let c = 47; c <= 52; c++) set(g, c, 4, 'o');
    set(g, 57, 7, 'o'); set(g, 58, 6, 'o'); set(g, 59, 7, 'o');
    rect(g, 66, 8, 9, 1, 'B'); set(g, 70, 8, 'V'); set(g, 68, 8, 'M');
    addBlaster(g, 79, 8); addBlaster(g, 85, 9);
    checkpointCol = 92;
    set(g, 97, 7, 'S'); set(g, 99, 4, '1');
    enemies.push({ type: 'buzzy', x: 101 * 16, y: 11 * 16 }, { type: 'paratroopa', color: 'green', x: 107 * 16, y: 10 * 16 });
    addBlaster(g, 112, 8);
    set(g, 115, 7, 'o'); set(g, 116, 6, 'o'); set(g, 117, 7, 'o');
    pipe(g, 124, 9, true, plants);
    addBlaster(g, 134, 7); addBlaster(g, 142, 9);
    enemies.push({ type: 'buzzy', x: 138 * 16, y: 11 * 16 }, { type: 'spiny', x: 148 * 16, y: 11 * 16 });
    stairs(g, 154, 4, 1); stairs(g, 159, 4, -1);
    set(g, 167, 7, 'o'); set(g, 168, 6, 'o'); set(g, 169, 7, 'o');
    addBlaster(g, 176, 8); addBlaster(g, 186, 7); set(g, 182, 8, 'M');
    enemies.push({ type: 'buzzy', x: 190 * 16, y: 11 * 16 });
    stairs(g, 204, 8, 1); rect(g, 212, 4, 1, 8, 'X'); flagCol = 219;
    return wrap({ id: 30, code: '8-2', name: 'Blaster Canyon', theme: 'overworld', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 30) {
    // 8-3: HAMMER BRO RAMPARTS (232-tile Iconic NES 8-3: Back-to-Back Hammer Bro Pairs + Bullet Bills!)
    const W = 232, g = fill(W);
    ground(g, 0, 56); ground(g, 60, 116); ground(g, 120, 168); ground(g, 172, 198); ground(g, 202, W - 1);
    bulletStorm = true;
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    rect(g, 24, 8, 10, 1, 'B'); rect(g, 26, 4, 6, 1, 'B'); set(g, 29, 8, 'M');
    enemies.push(
      { type: 'hammerbro', x: 27 * 16, y: 8 * 16 - 20, minX: 24 * 16, maxX: 33 * 16, throwTimer: 0.9, jumpTimer: 2.1 },
      { type: 'hammerbro', x: 30 * 16, y: 4 * 16 - 20, minX: 26 * 16, maxX: 31 * 16, throwTimer: 1.5, jumpTimer: 2.4 }
    );
    pipe(g, 42, 9, true, plants);
    enemies.push({ type: 'koopa', color: 'red', x: 49 * 16, y: 10 * 16 });
    set(g, 57, 7, 'o'); set(g, 58, 6, 'o'); set(g, 59, 7, 'o');
    rect(g, 66, 8, 11, 1, 'B'); rect(g, 68, 4, 7, 1, 'B'); set(g, 71, 8, 'C'); set(g, 72, 4, '1');
    enemies.push(
      { type: 'hammerbro', x: 69 * 16, y: 8 * 16 - 20, minX: 66 * 16, maxX: 76 * 16, throwTimer: 1.0, jumpTimer: 2.2 },
      { type: 'hammerbro', x: 73 * 16, y: 4 * 16 - 20, minX: 68 * 16, maxX: 74 * 16, throwTimer: 1.6, jumpTimer: 2.5 }
    );
    checkpointCol = 84;
    set(g, 90, 8, 'M'); set(g, 92, 8, 'S');
    rect(g, 98, 8, 10, 1, 'B');
    enemies.push(
      { type: 'hammerbro', x: 101 * 16, y: 8 * 16 - 20, minX: 98 * 16, maxX: 107 * 16, throwTimer: 0.9, jumpTimer: 2.0 },
      { type: 'hammerbro', x: 105 * 16, y: 12 * 16 - 20, minX: 98 * 16, maxX: 109 * 16, throwTimer: 1.5, jumpTimer: 2.3 }
    );
    set(g, 117, 7, 'o'); set(g, 118, 6, 'o'); set(g, 119, 7, 'o');
    rect(g, 128, 8, 11, 1, 'B'); set(g, 133, 8, 'M');
    enemies.push(
      { type: 'hammerbro', x: 131 * 16, y: 8 * 16 - 20, minX: 128 * 16, maxX: 138 * 16, throwTimer: 0.9, jumpTimer: 2.1 },
      { type: 'hammerbro', x: 136 * 16, y: 12 * 16 - 20, minX: 128 * 16, maxX: 140 * 16, throwTimer: 1.4, jumpTimer: 2.3 }
    );
    pipe(g, 148, 9, true, plants);
    enemies.push({ type: 'buzzy', x: 158 * 16, y: 11 * 16 });
    set(g, 169, 7, 'o'); set(g, 170, 6, 'o'); set(g, 171, 7, 'o');
    rect(g, 176, 8, 10, 1, 'B'); set(g, 181, 8, 'M');
    enemies.push({ type: 'hammerbro', x: 180 * 16, y: 8 * 16 - 20, minX: 176 * 16, maxX: 185 * 16, throwTimer: 1.0, jumpTimer: 2.1 });
    pipe(g, 191, 9, true, plants);
    stairs(g, 206, 8, 1); rect(g, 214, 4, 1, 8, 'X'); flagCol = 221;
    return wrap({ id: 31, code: '8-3', name: 'Hammer Bro Ramparts', theme: 'overworld', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 31) {
    // 8-4: BOWSER'S ROYAL KEEP (Grand Finale: 2 Maze Gates + Double/Long Fire Bars + Hammer Bro + TRUE KING KOOPA & PRINCESS PEACH!)
    const W = 216, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;
    ground(g, 0, 22, 'X'); set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    addPodoboo(24.5, 0.3);
    // Opening Double-Arm Fire Bar Corridor
    ground(g, 27, 42, 'X');
    addFireBar(g, 35, 8, 2.2, 5, 0, true);
    // Maze Gate 1 (cols 44..82): UPPER coin deck!
    ground(g, 44, 84, 'X');
    rect(g, 46, 10, 2, 2, 'X'); rect(g, 50, 7, 30, 1, 'X');
    for (let c = 54; c <= 66; c += 2) set(g, c, 5, 'o');
    addFireBar(g, 62, 7, 2.2, 4, 0);
    enemies.push({ type: 'buzzy', x: 69 * 16, y: 6 * 16 }, { type: 'buzzy', x: 72 * 16, y: 11 * 16 });
    mazeSections.push({ checkCol: 80, loopBackX: 46 * 16, correctMinY: 0, correctMaxY: 7.5 * 16, hint: 'TRY UPPER PATH!', cleared: false });
    // Checkpoint + Long 9-Orb Fire Bar + Hammer Bro
    checkpointCol = 86;
    ground(g, 85, 116, 'X'); set(g, 89, 8, 'M'); set(g, 91, 5, '1');
    addFireBar(g, 98, 8, 1.8, 9, 0.5);
    rect(g, 106, 8, 8, 1, 'B');
    enemies.push({ type: 'hammerbro', x: 110 * 16, y: 8 * 16 - 20, minX: 106 * 16, maxX: 113 * 16, throwTimer: 0.9, jumpTimer: 2.1 });
    // Iconic 1985 NES 8-4 Pipe Maze Chamber (cols 120..162): pick the right pipe -> Underwater Castle Sub-Section!
    ground(g, 120, 165, 'X');
    pipe(g, 127, 9, false, plants);
    pipe(g, 139, 9, false, plants);
    pipe(g, 151, 9, false, plants);
    // Subtle gold-coin arch hinting the middle pipe!
    set(g, 138, 6, 'o'); set(g, 139, 5, 'o'); set(g, 140, 5, 'o'); set(g, 141, 6, 'o');
    addFireBar(g, 134, 8, 2.2, 4, 0.4);
    addFireBar(g, 146, 8, -2.2, 4, 1.2);
    enemies.push({ type: 'buzzy', x: 145 * 16, y: 11 * 16 });
    // Stone divider wall blocking passage unless Mario takes the correct Underwater Castle pipe!
    rect(g, 163, 2, 3, 10, 'X');
    warpPipes.push(
      { col: 127, topRow: 9, loopBackCol: 121, loopBackRow: 10 },
      { col: 139, topRow: 9, exitCol: 168, exitRow: 10, kind: 'water_castle' },
      { col: 151, topRow: 9, loopBackCol: 121, loopBackRow: 10 }
    );
    // Pre-Boss Final Deck + Exit Pipe from Underwater Castle + TRUE KING KOOPA + PRINCESS PEACH!
    ground(g, 166, 179, 'X');
    pipe(g, 168, 10, false, plants);
    set(g, 174, 8, 'M'); set(g, 176, 8, '?');
    addCastleEnd(g, W, 180, 20, { hp: 8, fireTimer: 1.1, jumpTimer: 1.85, throwsHammers: true, hammerTimer: 1.85, falseBossType: null }, 'princess');
    return wrap({ id: 32, code: '8-4', name: 'Bowser Royal Keep', theme: 'castle', timeLimit: 400, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 9: CLASSIC REALMS BONUS TOUR -------------------- */
  if (worldIdx === 32) {
    // 9-1: SUNBAKED PYRAMIDS (SMB3 World 2 Desert — Quicksand Traps, Stacked Pokeys & Swooping Angry Sun!)
    const W = 204, g = fill(W);
    ground(g, 0, 32);
    rect(g, 33, 12, 8, 2, 'q'); // Quicksand basin #1
    ground(g, 41, 78);
    rect(g, 79, 12, 9, 2, 'q'); // Quicksand basin #2
    ground(g, 88, 128);
    rect(g, 129, 12, 10, 2, 'q'); // Quicksand basin #3
    ground(g, 139, W - 1);

    // Opening sandstone oasis & power-up
    set(g, 12, 8, 'M'); set(g, 14, 8, '?'); set(g, 16, 8, 'B'); set(g, 18, 8, '?');
    enemies.push({ type: 'pokey', segments: 3, x: 24 * 16, y: 12 * 16 - 33 });
    // Brick bridge + coins over Quicksand #1
    rect(g, 35, 8, 4, 1, 'B'); for (let c = 34; c <= 39; c++) set(g, c, 6, 'o');
    // Pyramid #1 + Pokey patrol
    stairs(g, 45, 5, 1); stairs(g, 50, 5, -1);
    set(g, 49, 4, 'C'); set(g, 50, 4, 'S');
    enemies.push(
      { type: 'pokey', segments: 4, x: 60 * 16, y: 12 * 16 - 44 },
      { type: 'koopa', color: 'red', x: 68 * 16, y: 10 * 16 },
      { type: 'angry_sun', x: 74 * 16, y: 26 }
    );
    pipe(g, 72, 9, true, plants);
    // Quicksand #2 with floating stone stepping blocks & coins
    rect(g, 81, 9, 2, 1, 'X'); rect(g, 85, 8, 2, 1, 'X');
    for (let c = 80; c <= 87; c++) set(g, c, 6, 'o');
    // Checkpoint oasis + P-Switch brick treasure room!
    checkpointCol = 96;
    set(g, 92, 8, 'M'); set(g, 94, 8, 'P');
    rect(g, 102, 8, 8, 1, 'B');
    for (let c = 102; c <= 109; c++) set(g, c, 5, 'o');
    enemies.push(
      { type: 'pokey', segments: 3, x: 112 * 16, y: 12 * 16 - 33 },
      { type: 'paratroopa', color: 'green', x: 120 * 16, y: 9 * 16 }
    );
    // Quicksand #3 with moving sandstone lift!
    platforms.push({ x: 131 * 16, y: 9 * 16, w: 48, h: 8, axis: 'x', min: 130 * 16, max: 137 * 16, speed: 44, dir: 1, kind: 'std' });
    for (let c = 131; c <= 137; c++) set(g, c, 6, 'o');
    // Pyramid #2 + Piranha Pipes + Final Sandstone Stairs
    pipe(g, 146, 9, true, plants);
    stairs(g, 152, 4, 1); stairs(g, 156, 4, -1);
    set(g, 155, 5, 'M'); set(g, 156, 5, '1');
    enemies.push(
      { type: 'pokey', segments: 4, x: 165 * 16, y: 12 * 16 - 44 },
      { type: 'goomba', x: 171 * 16, y: 11 * 16 }
    );
    stairs(g, 176, 8, 1); rect(g, 184, 4, 1, 8, 'X'); flagCol = 191;
    return wrap({ id: 33, code: '9-1', name: 'Sunbaked Pyramids', theme: 'desert', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 33) {
    // 9-2: BOO MANSION (SMW Ghost House — Look-Away Boos, Dry Bones, Haunted Puzzle Doors & Moonlit Exit!)
    const W = 196, g = fill(W);
    rect(g, 0, 0, W, 2, 'X'); // Haunted mansion rafters roof
    ground(g, 0, 64);
    rect(g, 65, 2, 3, 12, 'X'); // Sealed timber wall separating Chamber 1 & Chamber 2
    ground(g, 68, 146);
    rect(g, 147, 2, 3, 12, 'X'); // Sealed wall separating Chamber 2 & Moonlit Veranda
    ground(g, 150, W - 1);

    // Chamber 1 (cols 0..64): Haunted foyer with Boos, Dry Bones & upper secret door!
    set(g, 12, 8, 'M'); set(g, 14, 8, '?');
    rect(g, 20, 9, 8, 1, 'B'); for (let c = 21; c <= 26; c++) set(g, c, 8, 'o');
    enemies.push(
      { type: 'boo', x: 26 * 16, y: 6.5 * 16 },
      { type: 'drybones', x: 34 * 16, y: 12 * 16 - 20 },
      { type: 'boo', x: 44 * 16, y: 5.5 * 16 }
    );
    // Stepping ledges leading up to the upper secret balcony (row 7)
    rect(g, 38, 10, 4, 1, 'X');
    rect(g, 44, 8, 5, 1, 'X');
    rect(g, 51, 7, 10, 1, 'X');
    for (let c = 52; c <= 55; c++) set(g, c, 5, 'o'); // Coin hint toward Secret Upper Door!
    set(g, 46, 5, 'P');
    // Decoy ground door loops back; upper balcony door enters Chamber 2!
    doors.push(
      { col: 58, bottomRow: 12, destCol: 14, destRow: 12, msg: 'HAUNTED LOOP!', isExit: false },
      { col: 56, bottomRow: 7, destCol: 72, destRow: 12, msg: 'SECRET HALL!', isExit: false }
    );

    // Chamber 2 (cols 68..146): Grand Haunted Gallery + Checkpoint + Moving Lift + Secret Rafters Exit Door!
    checkpointCol = 74;
    set(g, 79, 8, 'M'); set(g, 81, 8, '?'); set(g, 83, 8, 'C');
    rect(g, 88, 9, 10, 1, 'B');
    enemies.push(
      { type: 'boo', x: 92 * 16, y: 5.5 * 16 },
      { type: 'drybones', x: 96 * 16, y: 12 * 16 - 20 },
      { type: 'boo', x: 108 * 16, y: 7.5 * 16 },
      { type: 'drybones', x: 118 * 16, y: 12 * 16 - 20 },
      { type: 'boo', x: 126 * 16, y: 5.0 * 16 },
      { type: 'boss', bossKind: 'kingboo', hp: 3, x: 116 * 16, y: 4.5 * 16, minX: 90 * 16, maxX: 138 * 16 }
    );
    // Haunted lift carrying Mario up to the high balcony rafters!
    platforms.push({ x: 112 * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'y', min: 6.5 * 16, max: 10.5 * 16, speed: 36, dir: -1, kind: 'std' });
    rect(g, 120, 7, 20, 1, 'X');
    set(g, 125, 4, 'S'); set(g, 127, 4, '1');
    for (let c = 131; c <= 135; c++) set(g, c, 5, 'o');
    doors.push(
      { col: 139, bottomRow: 12, destCol: 82, destRow: 12, msg: 'SPOOKY TRICK!', isExit: false },
      { col: 136, bottomRow: 7, destCol: 155, destRow: 12, msg: 'MANSION EXIT!', isExit: true }
    );

    // Moonlit Veranda (cols 150..195): Safe open finish gallery + Flagpole!
    for (let c = 158; c <= 165; c++) set(g, c, 9, 'o');
    stairs(g, 168, 7, 1); rect(g, 175, 5, 1, 7, 'X'); flagCol = 182;
    return wrap({ id: 34, code: '9-2', name: 'Boo Mansion', theme: 'ghost', timeLimit: 380, width: W, grid: g });
  }

  if (worldIdx === 34) {
    // 9-3: KOOPA SKY FLEET (SMB3 World 8 Airship — Riveted Hull Decks, Bob-ombs, Cannons & Fire Bars!)
    const W = 212, g = fill(W);
    spawn = { x: 40, y: 128 };
    bulletStorm = true;

    // Airship #1 (cols 0..42): Launching Frigate
    rect(g, 0, 10, 42, 4, 'G');
    rect(g, 18, 7, 10, 1, 'B'); set(g, 11, 6, 'M'); set(g, 13, 6, '?');
    addBlaster(g, 28, 8);
    enemies.push(
      { type: 'bobomb', x: 20 * 16, y: 10 * 16 - 14 },
      { type: 'bobomb', x: 35 * 16, y: 10 * 16 - 14 }
    );
    // Sky gap #1 + Moving Lift
    platforms.push({ x: 44 * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'x', min: 43 * 16, max: 49 * 16, speed: 44, dir: 1, kind: 'std' });
    for (let c = 44; c <= 50; c++) set(g, c, 6, 'o');

    // Airship #2 (cols 52..86): Gunship Cruiser with Brick Bulkhead & Bob-ombs!
    rect(g, 52, 10, 34, 4, 'G');
    rect(g, 62, 7, 2, 3, 'B'); // Blastable brick bulkhead concealing secret 1-Up!
    set(g, 65, 8, '1'); set(g, 67, 8, 'M');
    addBlaster(g, 74, 7);
    addFireBar(g, 80, 8, 2.0, 4, 0);
    enemies.push(
      { type: 'bobomb', x: 58 * 16, y: 10 * 16 - 14 },
      { type: 'paratroopa', color: 'red', x: 70 * 16, y: 5.5 * 16, amp: 24, phase: 0 }
    );
    // Sky gap #2
    platforms.push({ x: 87 * 16, y: 9 * 16, w: 48, h: 8, axis: 'y', min: 6.5 * 16, max: 10.5 * 16, speed: 38, dir: -1, kind: 'std' });

    // Airship #3 (cols 92..132): Mid-Fleet Carrier + Checkpoint!
    rect(g, 92, 10, 40, 4, 'G');
    checkpointCol = 97;
    set(g, 101, 6, 'M'); set(g, 103, 6, 'P');
    rect(g, 108, 7, 12, 1, 'B'); for (let c = 109; c <= 118; c++) set(g, c, 6, 'o');
    addBlaster(g, 124, 8);
    enemies.push(
      { type: 'bobomb', x: 112 * 16, y: 10 * 16 - 14 },
      { type: 'hammerbro', x: 115 * 16, y: 7 * 16 - 20, minX: 108 * 16, maxX: 119 * 16, throwTimer: 1.0, jumpTimer: 2.2 },
      { type: 'bobomb', x: 128 * 16, y: 10 * 16 - 14 }
    );
    // Sky gap #3
    platforms.push({ x: 134 * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'x', min: 133 * 16, max: 139 * 16, speed: 46, dir: 1, kind: 'std' });

    // Airship #4 (cols 142..170): Dreadnought Battery
    rect(g, 142, 10, 28, 4, 'G');
    addBlaster(g, 148, 8);
    addFireBar(g, 155, 8, -2.2, 4, 0.8);
    set(g, 160, 6, 'S'); set(g, 162, 6, 'M');
    enemies.push(
      { type: 'bobomb', x: 152 * 16, y: 10 * 16 - 14 },
      { type: 'paratroopa', color: 'green', x: 164 * 16, y: 8 * 16 }
    );
    // Stern Landing Deck + Koopaling Airship Captain + Flagpole!
    ground(g, 174, W - 1);
    enemies.push({ type: 'boss', bossKind: 'koopaling', x: 179 * 16, y: 12 * 16 - 26, minX: 174 * 16, maxX: 183 * 16, hp: 3, fireTimer: 1.7, jumpTimer: 1.9 });
    stairs(g, 184, 7, 1); rect(g, 191, 5, 1, 7, 'X'); flagCol = 198;
    return wrap({ id: 35, code: '9-3', name: 'Koopa Sky Fleet', theme: 'airship', timeLimit: 380, width: W, grid: g });
  }

  if (worldIdx === 35) {
    // 9-4: OBSIDIAN CALDERA (Volcanic Dark Land — Thwomps, Dry Bones, Podoboos, Fire Bars & Bowser Finale!)
    const W = 212, g = fill(W);
    rect(g, 0, 13, W, 1, 'L');
    bowserFireApproach = true;

    // Basalt Entry Span + Opening Thwomp & Dry Bones
    ground(g, 0, 30, 'G');
    set(g, 10, 8, 'M'); set(g, 12, 8, '?');
    enemies.push(
      { type: 'thwomp', x: 20 * 16, y: 3.5 * 16 },
      { type: 'drybones', x: 26 * 16, y: 12 * 16 - 20 }
    );
    addPodoboo(32.5, 0.3);

    // Caldera Bridge #1: Dual Thwomp Gauntlet + Podoboos
    ground(g, 35, 62, 'G');
    rect(g, 42, 8, 8, 1, 'B'); set(g, 45, 8, 'C');
    enemies.push(
      { type: 'thwomp', x: 40 * 16, y: 3.2 * 16 },
      { type: 'drybones', x: 48 * 16, y: 12 * 16 - 20 },
      { type: 'thwomp', x: 55 * 16, y: 3.5 * 16 }
    );
    addPodoboo(65.5, 0.7);
    // Moving volcanic lift across magma chasm
    platforms.push({ x: 68 * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: 66 * 16, max: 80 * 16, speed: 46, dir: 1, kind: 'std' });
    for (let c = 68; c <= 81; c += 2) set(g, c, 7, 'o');
    addPodoboo(75.5, 1.1);

    // Checkpoint Bastion (cols 86..120)
    ground(g, 86, 120, 'G');
    checkpointCol = 92;
    set(g, 96, 8, 'M'); set(g, 98, 5, '1');
    addFireBar(g, 104, 8, 2.0, 5, 0, true);
    enemies.push(
      { type: 'drybones', x: 111 * 16, y: 12 * 16 - 20 },
      { type: 'thwomp', x: 116 * 16, y: 3.2 * 16 }
    );
    addPodoboo(123, 0.5);

    // Obsidian Keep Approach (cols 126..170)
    ground(g, 126, 146, 'G');
    rect(g, 132, 8, 9, 1, 'B'); set(g, 136, 8, 'S');
    enemies.push(
      { type: 'thwomp', x: 130 * 16, y: 3.5 * 16 },
      { type: 'drybones', x: 138 * 16, y: 12 * 16 - 20 },
      { type: 'hammerbro', x: 141 * 16, y: 8 * 16 - 20, minX: 132 * 16, maxX: 140 * 16, throwTimer: 1.0, jumpTimer: 2.1 }
    );
    addPodoboo(149, 0.4);
    ground(g, 152, 173, 'G');
    addFireBar(g, 159, 8, -2.1, 5, 0.7);
    set(g, 166, 8, 'M'); set(g, 168, 8, '?');
    enemies.push({ type: 'thwomp', x: 163 * 16, y: 3.2 * 16 });

    // Grand Volcanic Bowser Bridge + Axe Finale!
    addCastleEnd(g, W, 174, 20, { hp: 8, fireTimer: 1.15, jumpTimer: 1.85, throwsHammers: true, hammerTimer: 1.9, falseBossType: null }, 'princess');
    return wrap({ id: 36, code: '9-4', name: 'Obsidian Caldera', theme: 'volcano', timeLimit: 400, width: W, grid: g, flagCol: 0 });
  }

  /* -------------------- WORLD 10: LOST WORLDS BONUS TOUR -------------------- */
  if (worldIdx === 36) {
    // 10-1: EMERALD SWAMP (SMW Forest of Illusion — Poison Swamp, Wigglers, Giant Canopies & Swamp Lifts!)
    const W = 204, g = fill(W);
    rect(g, 0, 13, W, 1, 'L'); // Bubbling purple poison swamp beneath the forest islands!
    ground(g, 0, 34);
    ground(g, 42, 78);
    ground(g, 88, 128);
    ground(g, 138, W - 1);

    set(g, 12, 8, 'M'); set(g, 14, 8, '?'); set(g, 16, 8, 'B');
    enemies.push({ type: 'wiggler', x: 24 * 16, y: 12 * 16 - 14 });
    // Swamp Crossing #1 with overhanging canopy & moving lift
    canopy(g, 35, 9, 6); for (let c = 36; c <= 40; c++) set(g, c, 7, 'o');
    // Mossy Forest Island #2
    pipe(g, 48, 9, true, plants);
    rect(g, 56, 8, 8, 1, 'B'); set(g, 60, 8, 'C');
    enemies.push(
      { type: 'wiggler', x: 62 * 16, y: 12 * 16 - 14 },
      { type: 'spiny', x: 72 * 16, y: 11 * 16 }
    );
    // Swamp Crossing #2 with horizontal wooden ferry
    platforms.push({ x: 80 * 16, y: 10 * 16, w: 48, h: 8, axis: 'x', min: 79 * 16, max: 85 * 16, speed: 42, dir: 1, kind: 'std' });
    for (let c = 80; c <= 86; c++) set(g, c, 7, 'o');
    // Checkpoint Clearing
    checkpointCol = 95;
    set(g, 99, 8, 'M'); set(g, 101, 5, '1');
    canopy(g, 104, 8, 10);
    enemies.push(
      { type: 'wiggler', x: 107 * 16, y: 8 * 16 - 14 },
      { type: 'wiggler', x: 118 * 16, y: 12 * 16 - 14 }
    );
    // Swamp Crossing #3
    canopy(g, 130, 9, 7); for (let c = 131; c <= 135; c++) set(g, c, 6, 'o');
    // Final Jungle Glade & Flagpole
    pipe(g, 146, 9, true, plants);
    rect(g, 154, 8, 7, 1, 'B'); set(g, 157, 8, 'S');
    enemies.push({ type: 'wiggler', x: 162 * 16, y: 12 * 16 - 14 });
    stairs(g, 174, 8, 1); rect(g, 182, 4, 1, 8, 'X'); flagCol = 190;
    return wrap({ id: 37, code: '10-1', name: 'Emerald Swamp', theme: 'jungle', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 37) {
    // 10-2: COLOSSUS VALLEY (SMB3 World 4 Giant Land — 2× Giant Goombas, 2× Giant Koopas & Oversized Arches!)
    const W = 204, g = fill(W);
    ground(g, 0, 56); ground(g, 60, 118); ground(g, 122, 162); ground(g, 166, W - 1);
    set(g, 11, 8, 'M'); set(g, 13, 8, '?');
    // Giant 2×2 Block Pillars & Giant Enemies!
    rect(g, 20, 7, 6, 2, 'B'); set(g, 22, 7, '?'); set(g, 23, 7, 'M');
    enemies.push(
      { type: 'goomba', giant: true, x: 28 * 16, y: 12 * 16 - 28 },
      { type: 'koopa', color: 'green', giant: true, x: 42 * 16, y: 12 * 16 - 40 }
    );
    pipe(g, 48, 8, true, plants);
    for (let c = 57; c <= 59; c++) set(g, c, 7, 'o');
    // Giant Plaza #2
    rect(g, 66, 7, 8, 2, 'B'); set(g, 69, 7, 'C'); set(g, 70, 7, 'S');
    enemies.push(
      { type: 'goomba', giant: true, x: 75 * 16, y: 12 * 16 - 28 },
      { type: 'koopa', color: 'red', giant: true, x: 86 * 16, y: 12 * 16 - 40 }
    );
    checkpointCol = 96;
    set(g, 100, 8, 'M'); set(g, 102, 4, '1');
    enemies.push({ type: 'goomba', giant: true, x: 108 * 16, y: 12 * 16 - 28 });
    for (let c = 119; c <= 121; c++) set(g, c, 7, 'o');
    // Colossus Approach
    pipe(g, 130, 8, true, plants);
    rect(g, 138, 7, 6, 2, 'B');
    enemies.push(
      { type: 'koopa', color: 'green', giant: true, x: 145 * 16, y: 12 * 16 - 40 },
      { type: 'goomba', giant: true, x: 155 * 16, y: 12 * 16 - 28 }
    );
    for (let c = 163; c <= 165; c++) set(g, c, 7, 'o');
    stairs(g, 174, 8, 1); rect(g, 182, 4, 1, 8, 'X'); flagCol = 190;
    return wrap({ id: 38, code: '10-2', name: 'Colossus Valley', theme: 'giant', timeLimit: 360, width: W, grid: g });
  }

  if (worldIdx === 38) {
    // 10-3: SUNKEN GHOST SHIP (SMW Underwater Haunted Galleon — Frog Suit, Sunken Boos & Torpedo Teds!)
    const W = 196, g = fill(W);
    spawn = { x: 40, y: 7 * 16 };
    ground(g, 0, 58); ground(g, 63, 126); ground(g, 131, W - 1);
    whirlpools.push({ c0: 59, c1: 62 }, { c0: 127, c1: 130 });
    set(g, 11, 8, 'M'); set(g, 13, 8, '?'); // M block gives Frog Suit in underwater/shipwreck!
    rect(g, 24, 9, 3, 3, 'X'); rect(g, 38, 2, 4, 3, 'B');
    for (let c = 28; c <= 35; c++) set(g, c, 6, 'o');
    enemies.push(
      { type: 'boo', x: 34 * 16, y: 6 * 16 },
      { type: 'torpedo', x: 52 * 16, y: 7 * 16 },
      { type: 'cheep', color: 'red', mode: 'swim', x: 68 * 16, y: 5 * 16 }
    );
    checkpointCol = 88;
    set(g, 92, 8, 'M'); set(g, 94, 5, '1');
    rect(g, 76, 8, 3, 4, 'X'); rect(g, 102, 2, 5, 3, 'B');
    for (let c = 96; c <= 104; c++) set(g, c, 7, 'o');
    enemies.push(
      { type: 'boo', x: 108 * 16, y: 6 * 16 },
      { type: 'torpedo', x: 120 * 16, y: 8 * 16 },
      { type: 'blooper', x: 142 * 16, y: 5 * 16 },
      { type: 'torpedo', x: 158 * 16, y: 6 * 16 },
      { type: 'boo', x: 164 * 16, y: 7 * 16 }
    );
    const exitGoalPipe = addUnderwaterExit(g, W, W - 18);
    return wrap({ id: 39, code: '10-3', name: 'Sunken Ghost Ship', theme: 'shipwreck', timeLimit: 400, width: W, grid: g, exitGoalPipe, exitYardTheme: 'night' });
  }

  // 10-4: STAR ROAD SUMMIT (SMW Star World — Cosmic Nebula, Rainbow Bridges, Chargin' Chucks & Boom Boom Summit!)
  const W = 210, g = fill(W);
  ground(g, 0, 32);
  ground(g, 38, 72);
  ground(g, 82, 122);
  ground(g, 132, 168);
  ground(g, 174, W - 1);

  set(g, 10, 8, 'M'); set(g, 12, 8, '?'); set(g, 14, 8, 'S');
  enemies.push({ type: 'chuck', x: 24 * 16, y: 12 * 16 - 18 });
  // Rainbow Star Bridge #1
  platforms.push({ x: 33 * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'x', min: 32 * 16, max: 36 * 16, speed: 44, dir: 1, kind: 'std' });
  for (let c = 33; c <= 37; c++) set(g, c, 6, 'o');
  // Star Platform #2
  rect(g, 48, 8, 10, 1, 'B'); set(g, 52, 8, 'M'); set(g, 54, 8, 'C');
  enemies.push(
    { type: 'chuck', x: 56 * 16, y: 12 * 16 - 18 },
    { type: 'paratroopa', color: 'red', x: 66 * 16, y: 6 * 16, amp: 24, phase: 0 }
  );
  // Star Gap #2
  platforms.push({ x: 74 * 16, y: 9 * 16, w: 48, h: 8, axis: 'x', min: 73 * 16, max: 79 * 16, speed: 48, dir: 1, kind: 'std' });
  for (let c = 74; c <= 80; c++) set(g, c, 6, 'o');
  // Checkpoint Observatory
  checkpointCol = 92;
  set(g, 96, 8, 'M'); set(g, 98, 5, '1');
  rect(g, 104, 8, 8, 1, 'B');
  enemies.push(
    { type: 'chuck', x: 108 * 16, y: 12 * 16 - 18 },
    { type: 'hammerbro', x: 107 * 16, y: 8 * 16 - 20, minX: 104 * 16, maxX: 111 * 16, throwTimer: 1.0, jumpTimer: 2.1 }
  );
  // Star Gap #3
  platforms.push({ x: 124 * 16, y: 9.5 * 16, w: 48, h: 8, axis: 'x', min: 123 * 16, max: 129 * 16, speed: 50, dir: 1, kind: 'std' });
  for (let c = 124; c <= 130; c++) set(g, c, 6, 'o');
  // Summit Arena + Boom Boom Champion + Grand Star Road Flagpole!
  set(g, 140, 8, 'M'); set(g, 142, 8, 'S');
  enemies.push(
    { type: 'chuck', x: 148 * 16, y: 12 * 16 - 18 },
    { type: 'boss', bossKind: 'boomboom', x: 160 * 16, y: 12 * 16 - 26, minX: 152 * 16, maxX: 166 * 16, hp: 3, fireTimer: 2.0, jumpTimer: 1.4 }
  );
  stairs(g, 180, 8, 1); rect(g, 188, 4, 1, 8, 'X'); flagCol = 196;
  return wrap({ id: 40, code: '10-4', name: 'Star Road Summit', theme: 'star_road', timeLimit: 400, width: W, grid: g });
}


