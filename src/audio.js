/**
 * Authentic 4-channel NES 2A03 APU Web Audio synthesizer & chiptune sequencer.
 * Zero external audio assets — 100% procedural Web Audio with pulse duty waves & LFSR noise.
 */
import { game, save } from './state.js';

export const AudioSys = (() => {
  let ctx = null, masterGain = null, musicBus = null, sfxBus = null;
  let noiseBuf = null, waveCache = null;
  let schedulerTimer = null, currentTrack = null, stepIdx = 0, nextNoteTime = 0;
  let tempoMult = 1;
  const activeMusicNodes = new Set();

  function buildPulseWave(c, duty) {
    const N = 32;
    const real = new Float32Array(N);
    const imag = new Float32Array(N);
    for (let n = 1; n < N; n++) {
      const k = 2 * Math.PI * n * duty;
      real[n] = (2 / (n * Math.PI)) * Math.sin(k);
      imag[n] = (2 / (n * Math.PI)) * (1 - Math.cos(k));
    }
    return c.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.9;
      musicBus.connect(masterGain);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 1.0;
      sfxBus.connect(masterGain);
      waveCache = {
        p12: buildPulseWave(ctx, 0.125),
        p25: buildPulseWave(ctx, 0.25),
        p50: buildPulseWave(ctx, 0.5),
      };
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function applyOscType(osc, type) {
    if (waveCache && (type === 'p12' || type === 'p25' || type === 'p50')) {
      osc.setPeriodicWave(waveCache[type]);
    } else {
      osc.type = type || 'square';
    }
  }

  function getNoiseBuffer(c) {
    if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    const n = Math.max(1, Math.floor(c.sampleRate * 0.5));
    noiseBuf = c.createBuffer(1, n, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    // 15-bit NES LFSR-like gritty stepped noise
    let reg = 1;
    for (let i = 0; i < n; i++) {
      if ((i & 1) === 0) {
        const bit = (reg ^ (reg >> 1)) & 1;
        reg = (reg >> 1) | (bit << 14);
      }
      d[i] = (reg & 1) ? 0.9 : -0.9;
    }
    return noiseBuf;
  }

  const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // SFX tone helper (supports NES pulse duty 'p12'/'p25'/'p50', 'triangle', crisp flat gate or decay)
  function tone(freq, dur, type = 'p25', vol = 0.09, delay = 0, slideTo = null, sustain = false) {
    if (!save.sfx) return;
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator(), gain = c.createGain();
    applyOscType(osc, type);
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.003);
    if (sustain) {
      gain.gain.setValueAtTime(vol, t0 + Math.max(0.005, dur * 0.8));
      gain.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    } else {
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    osc.connect(gain); gain.connect(sfxBus);
    osc.onended = () => { try { osc.disconnect(); gain.disconnect(); } catch {} };
    osc.start(t0); osc.stop(t0 + dur + 0.015);
  }

  // Filtered NES noise helper for bricks, cannons, fireworks, Bowser fire
  function noise(dur, vol = 0.09, delay = 0, filterType = 'bandpass', freqStart = 1200, freqEnd = null) {
    if (!save.sfx) return;
    const c = ensureCtx();
    if (!c) return;
    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const t0 = c.currentTime + delay;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    if (filterType) {
      const flt = c.createBiquadFilter();
      flt.type = filterType;
      flt.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
      flt.Q.value = filterType === 'bandpass' ? 1.4 : 0.8;
      src.connect(flt); flt.connect(gain);
    } else {
      src.connect(gain);
    }
    gain.connect(sfxBus);
    src.onended = () => { try { src.disconnect(); gain.disconnect(); } catch {} };
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  // Helper to play a sequence of [midi, delaySec, durSec] on SFX bus
  function seqSfx(notes, type = 'p25', vol = 0.085, sustain = true) {
    for (let i = 0; i < notes.length; i++) {
      const [m, t, d] = notes[i];
      if (m > 0) tone(midiToHz(m), d, type, vol, t, null, sustain);
    }
  }

  const sfx = {
    // Classic NES jump: Small Mario higher snappy sweep, Super/Fire deeper fuller sweep
    jump(big) {
      if (big) {
        tone(185, 0.19, 'p25', 0.085, 0, 560, false);
        tone(130, 0.14, 'triangle', 0.06, 0, 340, true);
      } else {
        tone(310, 0.15, 'p25', 0.08, 0, 820, false);
      }
    },
    // Bubbly upward swim stroke
    swim() {
      tone(250, 0.075, 'p25', 0.06, 0, 520, false);
      tone(380, 0.065, 'triangle', 0.085, 0.02, 660, true);
    },
    // Springboard boing
    spring() {
      tone(165, 0.24, 'p25', 0.085, 0, 920, false);
      tone(240, 0.2, 'triangle', 0.08, 0.04, 1080, true);
    },
    // Authentic NES 100-second warning chromatic alarm
    hurryUp() {
      const lead = [
        [72, 0.00, 0.065], [76, 0.07, 0.065], [79, 0.14, 0.065],
        [73, 0.22, 0.065], [77, 0.29, 0.065], [80, 0.36, 0.065],
        [74, 0.44, 0.065], [78, 0.51, 0.065], [81, 0.58, 0.065],
        [75, 0.66, 0.07],  [79, 0.74, 0.07],  [82, 0.82, 0.14],
      ];
      seqSfx(lead, 'p25', 0.08, true);
      seqSfx([[48,0,0.18],[49,0.22,0.18],[50,0.44,0.18],[51,0.66,0.24]], 'triangle', 0.09, true);
    },
    // NES Beanstalk sprout arpeggio
    vine() {
      const ns = [55, 60, 64, 67, 72, 76, 79, 84, 88];
      ns.forEach((m, i) => tone(midiToHz(m), 0.065, 'p25', 0.06, i * 0.048, null, true));
    },
    // Timer-to-score crisp NES counter blip
    tick() { tone(1046.5, 0.032, 'p25', 0.055, 0, null, true); },
    // Warp Zone / Cloud Heaven chime
    warp() {
      [72, 76, 79, 84, 88, 91].forEach((m, i) => tone(midiToHz(m), 0.085, 'p25', 0.075, i * 0.05, null, true));
    },
    // Iconic NES Coin: B5 (75ms) -> ringing E6 (360ms) on 25% pulse!
    coin() {
      tone(987.77, 0.072, 'p25', 0.09, 0, null, true);
      tone(1318.51, 0.36, 'p25', 0.09, 0.07, null, false);
    },
    // Iconic NES Block Bump: muffled low triangle + pulse thud
    bump() {
      tone(130, 0.085, 'triangle', 0.15, 0, 58, true);
      tone(160, 0.055, 'p50', 0.055, 0, 72, false);
    },
    // Crunchy NES Brick Shatter: layered lowpass noise bursts + grit
    breakBrick() {
      noise(0.11, 0.14, 0, 'lowpass', 1500, 280);
      noise(0.13, 0.1, 0.045, 'bandpass', 900, 220);
      tone(195, 0.07, 'p12', 0.07, 0, 70, false);
    },
    // Authentic NES Goomba Stomp: snappy upward "bwip!" bounce
    stomp() {
      tone(210, 0.055, 'p25', 0.09, 0, 520, false);
      tone(520, 0.06, 'p12', 0.06, 0.04, 860, false);
      tone(160, 0.05, 'triangle', 0.09, 0, 320, true);
    },
    // Shell Kick / Koopa Smack
    kick() {
      tone(180, 0.075, 'triangle', 0.14, 0, 95, true);
      tone(480, 0.06, 'p25', 0.085, 0, 170, false);
      noise(0.05, 0.09, 0, 'bandpass', 1400, 500);
    },
    // Crisp NES Mario Fireball: very fast upward 12.5% pulse chirp!
    fireball() {
      tone(340, 0.055, 'p12', 0.075, 0, 980, false);
    },
    // SMB3 Raccoon Tail Whip / Flap whoosh
    tail() {
      noise(0.085, 0.11, 0, 'bandpass', 1100, 320);
      tone(290, 0.07, 'triangle', 0.11, 0, 115, true);
    },
    // SMB3 Super Leaf magic poof transformation
    leafTransform() {
      noise(0.09, 0.1, 0, 'bandpass', 1500, 500);
      [64, 67, 72, 76, 79, 84].forEach((m, i) => tone(midiToHz(m), 0.05, 'p25', 0.08, i * 0.036, null, true));
    },
    // Crisp crystalline Ice Ball launch
    iceball() {
      tone(680, 0.05, 'p12', 0.07, 0, 1480, false);
      tone(1320, 0.04, 'triangle', 0.06, 0.02, 920, true);
    },
    // Enemy frozen into solid Ice Block shimmer
    freeze() {
      [84, 88, 91, 96].forEach((m, i) => tone(midiToHz(m), 0.065, 'p25', 0.065, i * 0.028, null, true));
    },
    // Ice Block shatter burst
    shatter() {
      noise(0.11, 0.12, 0, 'highpass', 1800, 420);
      tone(1180, 0.05, 'p12', 0.06, 0, 540, false);
      tone(840, 0.06, 'p12', 0.05, 0.03, 380, false);
    },
    // Classic SMB3 / SMW P-Switch stomp activation chord
    pSwitch() {
      tone(190, 0.08, 'triangle', 0.13, 0, 95, true);
      [72, 76, 79, 84, 79, 84].forEach((m, i) => tone(midiToHz(m), 0.055, 'p25', 0.075, 0.03 + i * 0.045, null, true));
    },
    // Soft P-Switch rhythmic countdown tick
    pTick(urgent = false) {
      tone(urgent ? 1318.5 : 987.77, 0.028, 'p25', 0.045, 0, null, true);
    },
    // Classic SMW Reserve Item Box drop chime
    reserveDrop() {
      [79, 84, 88, 91].forEach((m, i) => tone(midiToHz(m), 0.06, 'p25', 0.075, i * 0.04, null, true));
    },
    // Heavy SMB3/SMW Thwomp seismic stone slam
    thwomp() {
      noise(0.18, 0.18, 0, 'lowpass', 480, 95);
      tone(110, 0.16, 'triangle', 0.18, 0, 38, true);
    },
    // Bob-omb detonation boom
    explosion() {
      noise(0.28, 0.2, 0, 'lowpass', 950, 110);
      tone(150, 0.22, 'triangle', 0.17, 0, 34, true);
      tone(220, 0.12, 'p12', 0.08, 0.02, 55, false);
    },
    // Dry Bones skeletal crumble rattle
    boneCrumble() {
      [980, 740, 1120, 620, 880].forEach((hz, i) => tone(hz, 0.03, 'p12', 0.065, i * 0.032, hz * 0.65, false));
    },
    // SMW Yoshi cheerful mount chirp!
    yoshiMount() {
      tone(520, 0.065, 'p25', 0.09, 0, 780, false);
      tone(660, 0.095, 'p25', 0.095, 0.065, 1180, false);
      tone(340, 0.07, 'triangle', 0.1, 0, 520, true);
    },
    // SMW Yoshi tongue whip pop
    yoshiTongue() {
      tone(420, 0.055, 'p12', 0.08, 0, 960, false);
      noise(0.045, 0.08, 0, 'bandpass', 1400, 500);
    },
    // SMW Yoshi gulp swallow blip
    yoshiGulp() {
      tone(380, 0.045, 'triangle', 0.12, 0, 220, true);
      tone(680, 0.07, 'p25', 0.08, 0.045, 1020, false);
    },
    // NSMB/SMW Giant Star Coin rising 3-note chime (scales up for coin 1, 2, 3!)
    starCoin(n = 1) {
      const base = n >= 3 ? 79 : (n === 2 ? 76 : 72);
      [base, base + 4, base + 7, base + 12].forEach((m, i) => tone(midiToHz(m), 0.11, 'p25', 0.085, i * 0.055, null, true));
    },
    // SMW Secret Keyhole / Red Flag Exit discovery fanfare!
    secretExit() {
      [72, 76, 79, 83, 84, 88, 91].forEach((m, i) => tone(midiToHz(m), 0.12, 'p25', 0.09, i * 0.065, null, true));
    },
    // SMW Spin Jump rhythmic twirl chirp!
    spinJump() {
      [440, 620, 820, 1080].forEach((hz, i) => tone(hz, 0.042, 'p12', 0.075, i * 0.032, hz * 1.15, false));
    },
    // NSMB Ground Pound heavy slam!
    groundPound() {
      noise(0.14, 0.16, 0, 'lowpass', 620, 110);
      tone(140, 0.14, 'triangle', 0.17, 0, 42, true);
    },
    // SMB3 Hammer Suit whoosh throw
    hammerThrow() {
      tone(320, 0.06, 'p25', 0.08, 0, 160, false);
      noise(0.05, 0.07, 0, 'bandpass', 950, 350);
    },
    // SMB3 Tanooki Jizo Stone Statue poof & resonant thud
    statueTransform() {
      noise(0.09, 0.12, 0, 'lowpass', 720, 140);
      tone(196, 0.14, 'triangle', 0.14, 0, 98, true);
    },
    // Ghost House creaky door open & chime
    door() {
      tone(240, 0.14, 'p25', 0.06, 0, 340, false);
      tone(440, 0.09, 'triangle', 0.075, 0.12, 330, true);
    },
    // Authentic NES Bowser Fire Breath: roaring bandpass-swept noise + low growl
    bowserFire() {
      noise(0.36, 0.13, 0, 'bandpass', 420, 950);
      noise(0.28, 0.09, 0.08, 'lowpass', 650, 180);
      tone(110, 0.22, 'triangle', 0.09, 0, 62, true);
    },
    // Bullet Bill Cannon Boom
    cannon() {
      noise(0.19, 0.15, 0, 'lowpass', 720, 120);
      tone(135, 0.15, 'triangle', 0.16, 0, 40, true);
    },
    // Authentic NES Warp Pipe / Power-Down 3-burst descending buzz!
    pipe() {
      for (let k = 0; k < 3; k++) {
        const d = k * 0.135;
        tone(415, 0.095, 'p25', 0.08, d, 130, false);
        tone(210, 0.095, 'triangle', 0.09, d, 75, true);
      }
    },
    // Same classic 3-burst shrink sound as NES when losing Super/Fire power
    hurt() {
      for (let k = 0; k < 3; k++) {
        const d = k * 0.125;
        tone(440 - k * 35, 0.09, 'p25', 0.085, d, 135, false);
        tone(220 - k * 20, 0.09, 'triangle', 0.09, d, 72, true);
      }
    },
    // Classic NES Pause chime: rapid E6 C6 E6 C6!
    pause() {
      [88, 84, 88, 84].forEach((m, i) => tone(midiToHz(m), 0.055, 'p25', 0.08, i * 0.058, null, true));
    },
    // Mushroom / Flower rising out of ? block
    powerSpawn() {
      const ns = [60, 64, 67, 72, 62, 66, 69, 74, 64, 68, 71, 76];
      ns.forEach((m, i) => tone(midiToHz(m), 0.042, 'p25', 0.065, i * 0.036, null, true));
    },
    // Iconic NES 3-chord rapid rising Power-Up arpeggio (C -> Ab -> Bb)!
    powerUp() {
      const ns = [
        60, 67, 72, 76, 79, 84,
        56, 63, 68, 72, 75, 80,
        58, 65, 70, 74, 77, 82,
      ];
      ns.forEach((m, i) => tone(midiToHz(m), 0.048, 'p25', 0.085, i * 0.04, null, true));
    },
    // Exact iconic NES 1-UP 6-note jingle: E5 G5 E6 C6 D6 G6!
    oneUp() {
      const ns = [76, 79, 88, 84, 86, 91];
      ns.forEach((m, i) => tone(midiToHz(m), i === 5 ? 0.24 : 0.09, 'p25', 0.09, i * 0.095, null, i < 5));
    },
    checkpoint() {
      [72, 76, 79, 84].forEach((m, i) => tone(midiToHz(m), i === 3 ? 0.16 : 0.07, 'p25', 0.075, i * 0.055, null, true));
    },
    // Authentic NES Mario Death Jingle!
    die() {
      const p1 = [
        [71, 0.00, 0.07], [77, 0.075, 0.11],
        [77, 0.34, 0.12], [77, 0.48, 0.12], [76, 0.62, 0.12], [74, 0.76, 0.12],
        [72, 0.90, 0.14], [64, 1.08, 0.10], [64, 1.24, 0.10], [60, 1.38, 0.22],
      ];
      const bass = [
        [43, 0.34, 0.12], [47, 0.48, 0.12], [45, 0.62, 0.12], [43, 0.76, 0.12],
        [48, 0.90, 0.14], [43, 1.08, 0.10], [43, 1.24, 0.10], [36, 1.38, 0.24],
      ];
      seqSfx(p1, 'p25', 0.09, true);
      seqSfx(bass, 'triangle', 0.11, true);
    },
    // Authentic NES Game Over Jingle!
    gameOver() {
      const p1 = [
        [72, 0.00, 0.14], [67, 0.26, 0.14], [64, 0.52, 0.22],
        [69, 0.78, 0.14], [71, 0.94, 0.14], [69, 1.10, 0.14],
        [68, 1.26, 0.14], [70, 1.42, 0.14], [68, 1.58, 0.14],
        [67, 1.74, 0.14], [66, 1.90, 0.14], [67, 2.06, 0.52],
      ];
      const p2 = [
        [64, 0.00, 0.14], [60, 0.26, 0.14], [55, 0.52, 0.22],
        [65, 0.78, 0.44], [63, 1.26, 0.44],
        [62, 1.74, 0.14], [60, 1.90, 0.14], [64, 2.06, 0.52],
      ];
      const tri = [
        [48, 0.00, 0.22], [43, 0.26, 0.22], [40, 0.52, 0.24],
        [41, 0.78, 0.44], [44, 1.26, 0.44], [43, 1.74, 0.28], [36, 2.06, 0.55],
      ];
      seqSfx(p1, 'p25', 0.08, true);
      seqSfx(p2, 'p50', 0.055, true);
      seqSfx(tri, 'triangle', 0.1, true);
    },
    // Flagpole slide down
    flagpole() {
      const ns = [81, 79, 76, 72, 69, 67, 64, 60, 57, 55, 52];
      ns.forEach((m, i) => tone(midiToHz(m), 0.07, 'p25', 0.075, i * 0.06, null, true));
    },
    // Castle Fireworks Boom
    firework() {
      noise(0.22, 0.13, 0, 'lowpass', 1100, 160);
      tone(520, 0.13, 'p25', 0.06, 0, 150, false);
    },
    // Authentic Koji Kondo NES Stage Clear Fanfare (C -> Ab -> Bb -> C)!
    clear() {
      const p1 = [
        // C-major rising triplet arpeggio
        [55, 0.00, 0.08], [60, 0.09, 0.08], [64, 0.18, 0.08],
        [67, 0.27, 0.08], [72, 0.36, 0.08], [76, 0.45, 0.08],
        [79, 0.54, 0.22], [76, 0.80, 0.22],
        // Ab-major rising triplet arpeggio
        [56, 1.06, 0.08], [60, 1.15, 0.08], [63, 1.24, 0.08],
        [68, 1.33, 0.08], [72, 1.42, 0.08], [75, 1.51, 0.08],
        [80, 1.60, 0.22], [75, 1.86, 0.22],
        // Bb-major rising triplet arpeggio -> triumphant C6!
        [58, 2.12, 0.08], [62, 2.21, 0.08], [65, 2.30, 0.08],
        [70, 2.39, 0.08], [74, 2.48, 0.08], [77, 2.57, 0.08],
        [82, 2.66, 0.22], [82, 2.92, 0.08], [82, 3.02, 0.08], [82, 3.12, 0.08],
        [84, 3.24, 0.62],
      ];
      const tri = [
        [48, 0.00, 0.48], [48, 0.54, 0.22], [43, 0.80, 0.22],
        [44, 1.06, 0.48], [44, 1.60, 0.22], [39, 1.86, 0.22],
        [46, 2.12, 0.48], [46, 2.66, 0.22], [46, 2.92, 0.26],
        [48, 3.24, 0.64],
      ];
      seqSfx(p1, 'p25', 0.085, true);
      seqSfx(tri, 'triangle', 0.1, true);
    },
    // Authentic NES Castle / World Clear Fanfare (after defeating Bowser!)
    castleClear() {
      const p1 = [
        [67, 0.00, 0.08], [72, 0.09, 0.08], [76, 0.18, 0.08], [79, 0.27, 0.16],
        [76, 0.45, 0.08], [79, 0.54, 0.18],
        [68, 0.78, 0.08], [72, 0.87, 0.08], [75, 0.96, 0.08], [80, 1.05, 0.16],
        [75, 1.23, 0.08], [80, 1.32, 0.18],
        [70, 1.56, 0.08], [74, 1.65, 0.08], [77, 1.74, 0.08], [82, 1.83, 0.16],
        [82, 2.02, 0.08], [82, 2.12, 0.08], [84, 2.24, 0.70],
      ];
      const p2 = [
        [64, 0.00, 0.24], [67, 0.27, 0.44],
        [63, 0.78, 0.24], [68, 1.05, 0.44],
        [65, 1.56, 0.24], [70, 1.83, 0.36], [76, 2.24, 0.70],
      ];
      const tri = [
        [48, 0.00, 0.70], [44, 0.78, 0.70], [46, 1.56, 0.62], [48, 2.24, 0.72],
      ];
      seqSfx(p1, 'p25', 0.085, true);
      seqSfx(p2, 'p50', 0.06, true);
      seqSfx(tri, 'triangle', 0.1, true);
    },
    // Bowser Roar + Bridge Collapse Rumble
    bossCollapse() {
      noise(0.32, 0.15, 0, 'lowpass', 620, 95);
      tone(145, 0.28, 'p12', 0.09, 0, 48, false);
      tone(100, 0.30, 'triangle', 0.12, 0.03, 38, true);
    },
  };

  // --- 4-CHANNEL NES TRACK DEFINITIONS ---
  // p1: Pulse 1 lead (25% duty), p2: Pulse 2 harmony, tri: Triangle bass, noi: 1=hat, 2=snare, 3=kick
  const OW_INTRO_P1  = [76,76,0,76, 0,72,76,0, 79,0,0,0, 67,0,0,0];
  const OW_INTRO_P2  = [66,66,0,66, 0,66,66,0, 71,0,0,0, 67,0,0,0];
  const OW_INTRO_TRI = [50,50,0,50, 0,50,50,0, 55,0,0,0, 43,0,0,0];
  const OW_INTRO_NOI = [1,0,2,0, 1,0,2,0, 2,0,0,0, 2,0,0,0];

  const OW_A_P1  = [72,0,0,67, 0,0,64,0, 0,69,0,71, 0,70,69,0, 67,76,79,81, 0,77,79,0, 76,0,72,74, 71,0,0,0];
  const OW_A_P2  = [64,0,0,60, 0,0,55,0, 0,60,0,62, 0,61,60,0, 60,67,71,72, 0,69,71,0, 67,0,64,65, 62,0,0,0];
  const OW_A_TRI = [43,0,0,40, 0,0,36,0, 0,41,0,43, 0,42,41,0, 40,48,52,53, 0,50,52,0, 48,0,45,47, 43,0,0,0];
  const OW_A_NOI = [3,0,1,2, 0,1,3,0, 1,2,0,1, 3,0,2,1, 3,0,1,2, 0,1,3,0, 1,2,0,1, 3,0,2,0];

  const OW_B1_P1  = [0,0,79,78, 77,75,0,76, 0,68,69,72, 0,69,72,74, 0,0,79,78, 77,75,0,76, 0,84,0,84, 84,0,0,0];
  const OW_B1_P2  = [0,0,76,75, 74,71,0,72, 0,64,65,67, 0,60,64,65, 0,0,76,75, 74,71,0,72, 0,79,0,79, 79,0,0,0];
  const OW_B1_TRI = [48,0,0,43, 0,0,48,0, 41,0,0,48, 48,0,41,0, 48,0,0,40, 0,0,43,48, 0,55,0,55, 55,0,43,0];

  const OW_B2_P1  = [0,0,79,78, 77,75,0,76, 0,68,69,72, 0,69,72,74, 0,0,75,0, 0,74,0,0, 72,0,0,0, 0,0,0,0];
  const OW_B2_P2  = [0,0,76,75, 74,71,0,72, 0,64,65,67, 0,60,64,65, 0,0,68,0, 0,65,0,0, 64,0,0,0, 0,0,0,0];
  const OW_B2_TRI = [48,0,0,43, 0,0,48,0, 41,0,0,48, 48,0,41,0, 44,0,0,46, 0,0,48,0, 0,43,0,43, 36,0,0,0];

  const TRACKS = {
    overworld: {
      tempo: 200, loopStart: 16, p1Wave: 'p25', p2Wave: 'p25',
      p1:  [...OW_INTRO_P1,  ...OW_A_P1,  ...OW_A_P1,  ...OW_B1_P1,  ...OW_B2_P1],
      p2:  [...OW_INTRO_P2,  ...OW_A_P2,  ...OW_A_P2,  ...OW_B1_P2,  ...OW_B2_P2],
      tri: [...OW_INTRO_TRI, ...OW_A_TRI, ...OW_A_TRI, ...OW_B1_TRI, ...OW_B2_TRI],
      noi: [...OW_INTRO_NOI, ...OW_A_NOI, ...OW_A_NOI, ...OW_A_NOI,  ...OW_A_NOI],
    },
    snow: {
      tempo: 196, loopStart: 16, p1Wave: 'p25', p2Wave: 'p12',
      p1:  [...OW_INTRO_P1,  ...OW_A_P1,  ...OW_A_P1,  ...OW_B1_P1,  ...OW_B2_P1],
      p2:  [...OW_INTRO_P2,  ...OW_A_P2,  ...OW_A_P2,  ...OW_B1_P2,  ...OW_B2_P2].map((n) => n ? n + 12 : 0),
      tri: [...OW_INTRO_TRI, ...OW_A_TRI, ...OW_A_TRI, ...OW_B1_TRI, ...OW_B2_TRI],
      noi: [...OW_INTRO_NOI, ...OW_A_NOI, ...OW_A_NOI, ...OW_A_NOI,  ...OW_A_NOI],
    },
    underground: {
      // Authentic NES 1-2 Underground: stark unison Pulse + Triangle riff with eerie silent pauses!
      tempo: 205, loopStart: 0, p1Wave: 'p25', p2Wave: 'p50',
      p1: [
        48,60,45,57, 46,58,0,0, 0,0,0,0, 0,0,0,0,
        48,60,45,57, 46,58,0,0, 0,0,0,0, 0,0,0,0,
        41,53,38,50, 39,51,0,0, 0,0,0,0, 0,0,0,0,
        41,53,38,50, 39,51,0,0, 51,50,49,48, 51,0,48,0,
        44,0,43,0, 49,0,48,0, 42,0,41,0, 40,0,46,0,
        45,0,44,0, 39,0,47,0, 46,0,45,0, 44,0,0,0,
      ],
      p2: [
        0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0,
        0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0,
        0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0,
        0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0,
        0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0,
        0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0,
      ],
      tri: [
        36,48,33,45, 34,46,0,0, 0,0,0,0, 0,0,0,0,
        36,48,33,45, 34,46,0,0, 0,0,0,0, 0,0,0,0,
        29,41,26,38, 27,39,0,0, 0,0,0,0, 0,0,0,0,
        29,41,26,38, 27,39,0,0, 39,38,37,36, 39,0,36,0,
        32,0,31,0, 37,0,36,0, 30,0,29,0, 28,0,34,0,
        33,0,32,0, 27,0,35,0, 34,0,33,0, 32,0,0,0,
      ],
      noi: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    },
    underwater: {
      // Authentic NES 2-2 Underwater 3/4 Waltz! (6 eighth-note steps per waltz bar)
      tempo: 158, loopStart: 12, p1Wave: 'p50', p2Wave: 'p25',
      p1: [
        // Pickup (12 steps): D4 E4 F#4 | G4 A4 A#4 | B4 B4 B4 B4 - G4
        62,0,64,0,66,0, 67,0,69,0,70,0,
        // Main waltz loop (96 steps = 16 bars of 3/4)
        71,0,71,0,71,0, 71,0,0,0,67,0,
        76,0,0,0,0,0,   75,0,0,0,0,0,
        76,0,0,0,0,0,   0,0,67,69,71,72,
        74,0,76,0,75,77, 76,0,0,0,0,0,
        74,0,0,0,0,0,   73,0,0,0,0,0,
        74,0,0,0,0,0,   0,0,67,69,71,72,
        73,0,74,0,67,77, 76,0,0,0,0,0,
        79,0,0,0,76,0,  72,0,0,0,0,0,
        77,0,0,0,74,0,  71,0,0,0,0,0,
        72,0,0,0,0,0,   0,0,0,0,67,0,
      ],
      p2: [
        0,0,0,0,0,0,    0,0,0,0,0,0,
        0,0,67,0,67,0,  0,0,67,0,67,0,
        0,0,67,0,67,0,  0,0,66,0,66,0,
        0,0,67,0,67,0,  0,0,64,0,64,0,
        0,0,67,0,67,0,  0,0,64,0,64,0,
        0,0,65,0,65,0,  0,0,64,0,64,0,
        0,0,65,0,65,0,  0,0,62,0,62,0,
        0,0,65,0,65,0,  0,0,64,0,64,0,
        0,0,67,0,67,0,  0,0,64,0,64,0,
        0,0,65,0,65,0,  0,0,62,0,62,0,
        0,0,64,0,64,0,  0,0,64,0,62,0,
      ],
      tri: [
        50,0,52,0,54,0, 55,0,57,0,58,0,
        55,0,59,0,62,0, 55,0,59,0,62,0,
        48,0,55,0,60,0, 47,0,54,0,59,0,
        48,0,55,0,60,0, 48,0,52,0,55,0,
        48,0,55,0,60,0, 48,0,52,0,55,0,
        50,0,55,0,59,0, 49,0,55,0,58,0,
        50,0,55,0,59,0, 43,0,50,0,55,0,
        50,0,55,0,59,0, 48,0,52,0,55,0,
        48,0,55,0,60,0, 45,0,52,0,57,0,
        50,0,57,0,62,0, 43,0,50,0,55,0,
        48,0,55,0,60,0, 48,0,52,0,55,0,
      ],
      noi: [0,0,0,0,0,0],
    },
    castle: {
      // Authentic NES Bowser's Castle: relentless rapid chromatic pulse ostinato + ominous bass!
      tempo: 265, loopStart: 0, p1Wave: 'p12', p2Wave: 'p25',
      p1: [
        62,61,62,61, 62,59,60,59, 62,61,62,61, 62,64,63,64,
        62,61,62,61, 62,59,60,59, 62,61,62,61, 62,64,63,64,
        67,66,67,66, 67,64,65,64, 67,66,67,66, 67,69,68,69,
        65,64,65,64, 65,62,63,62, 65,64,65,64, 65,67,66,67,
      ],
      p2: [
        56,55,56,55, 56,53,54,53, 56,55,56,55, 56,58,57,58,
        56,55,56,55, 56,53,54,53, 56,55,56,55, 56,58,57,58,
        61,60,61,60, 61,58,59,58, 61,60,61,60, 61,63,62,63,
        59,58,59,58, 59,56,57,56, 59,58,59,58, 59,61,60,61,
      ],
      tri: [
        44,0,0,0, 43,0,0,0, 44,0,0,0, 46,0,45,0,
        44,0,0,0, 43,0,0,0, 44,0,0,0, 46,0,45,0,
        49,0,0,0, 48,0,0,0, 49,0,0,0, 51,0,50,0,
        47,0,0,0, 46,0,0,0, 47,0,0,0, 49,0,48,0,
      ],
      noi: [3,0,1,0, 2,0,1,0, 3,0,1,0, 2,1,1,0],
    },
    star: {
      // Authentic NES Starman Invincibility: iconic alternating C5 / B4 syncopated groove!
      tempo: 255, loopStart: 0, p1Wave: 'p25', p2Wave: 'p25',
      p1: [
        72,72,72,0, 62,72,0,72, 62,72,62,72, 0,0,0,0,
        71,71,71,0, 60,71,0,71, 60,71,60,71, 0,0,0,0,
      ],
      p2: [
        65,65,65,0, 57,65,0,65, 57,65,57,65, 0,0,0,0,
        64,64,64,0, 55,64,0,64, 55,64,55,64, 0,0,0,0,
      ],
      tri: [
        50,0,57,0, 62,0,57,0, 50,0,57,0, 62,0,57,0,
        48,0,55,0, 60,0,55,0, 48,0,55,0, 60,0,55,0,
      ],
      noi: [3,1,2,1, 3,1,2,1, 3,1,2,1, 3,2,1,1],
    },
    sky: {
      // Bright NES Athletic/Treetops Overworld arrangement
      tempo: 208, loopStart: 16, p1Wave: 'p25', p2Wave: 'p25',
      p1:  [...OW_INTRO_P1,  ...OW_A_P1,  ...OW_B1_P1,  ...OW_B2_P1],
      p2:  [...OW_INTRO_P2,  ...OW_A_P2,  ...OW_B1_P2,  ...OW_B2_P2],
      tri: [...OW_INTRO_TRI, ...OW_A_TRI, ...OW_B1_TRI, ...OW_B2_TRI],
      noi: [...OW_INTRO_NOI, ...OW_A_NOI, ...OW_A_NOI,  ...OW_A_NOI],
    },
    mushroom: {
      tempo: 212, loopStart: 16, p1Wave: 'p25', p2Wave: 'p12',
      p1:  [...OW_INTRO_P1,  ...OW_A_P1,  ...OW_B1_P1,  ...OW_B2_P1],
      p2:  [...OW_INTRO_P2,  ...OW_A_P2,  ...OW_B1_P2,  ...OW_B2_P2],
      tri: [...OW_INTRO_TRI, ...OW_A_TRI, ...OW_B1_TRI, ...OW_B2_TRI],
      noi: [...OW_INTRO_NOI, ...OW_A_NOI, ...OW_A_NOI,  ...OW_A_NOI],
    },
    cloud: {
      // Classic NES Cloud Heaven / Coin Bonus upbeat loop
      tempo: 215, loopStart: 0, p1Wave: 'p25', p2Wave: 'p25',
      p1:  [...OW_B1_P1, ...OW_B2_P1],
      p2:  [...OW_B1_P2, ...OW_B2_P2],
      tri: [...OW_B1_TRI, ...OW_B2_TRI],
      noi: [...OW_A_NOI, ...OW_A_NOI],
    },
    night: {
      tempo: 194, loopStart: 16, p1Wave: 'p25', p2Wave: 'p50',
      p1:  [...OW_INTRO_P1,  ...OW_A_P1,  ...OW_B1_P1,  ...OW_B2_P1],
      p2:  [...OW_INTRO_P2,  ...OW_A_P2,  ...OW_B1_P2,  ...OW_B2_P2],
      tri: [...OW_INTRO_TRI, ...OW_A_TRI, ...OW_B1_TRI, ...OW_B2_TRI],
      noi: [...OW_INTRO_NOI, ...OW_A_NOI, ...OW_A_NOI,  ...OW_A_NOI],
    },
    ending: {
      // Classic 1985 NES Princess Rescue Ending Theme (jubilant C-major / F-major / G-major cadence)
      tempo: 152, loopStart: 0, p1Wave: 'p50', p2Wave: 'p25',
      p1: [
        72,0,76,0, 79,0,0,76, 77,0,81,0, 79,0,0,0,
        76,0,74,0, 72,0,74,0, 76,0,79,0, 74,0,0,0,
        72,0,76,0, 79,0,84,0, 83,0,81,0, 79,0,0,0,
        77,0,76,0, 74,0,76,0, 72,0,0,0, 0,0,0,0,
      ],
      p2: [
        64,0,67,0, 72,0,0,67, 69,0,72,0, 71,0,0,0,
        67,0,65,0, 64,0,65,0, 67,0,71,0, 67,0,0,0,
        64,0,67,0, 72,0,76,0, 74,0,72,0, 71,0,0,0,
        69,0,67,0, 65,0,67,0, 64,0,0,0, 0,0,0,0,
      ],
      tri: [
        48,0,55,0, 52,0,55,0, 53,0,57,0, 55,0,59,0,
        48,0,55,0, 50,0,55,0, 52,0,55,0, 55,0,50,0,
        48,0,55,0, 52,0,60,0, 55,0,57,0, 59,0,55,0,
        53,0,52,0, 50,0,55,0, 48,0,55,0, 48,0,0,0,
      ],
      noi: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    },
    // Desert Sunbaked Bouncy Groove (SMB3 World 2-inspired exotic Hijaz bounce)
    desert: {
      tempo: 186, loopStart: 0, p1Wave: 'p25', p2Wave: 'p12',
      p1: [
        69,0,70,73, 74,0,73,70, 69,0,73,0, 70,0,69,0,
        74,0,76,77, 76,0,74,73, 70,0,73,0, 69,0,0,0,
        76,0,77,81, 79,0,77,76, 74,0,76,74, 73,0,70,0,
        74,0,73,70, 69,0,70,73, 74,0,0,0,  0,0,0,0,
      ],
      p2: [
        64,0,65,69, 69,0,65,64, 61,0,64,0, 65,0,61,0,
        69,0,70,73, 70,0,69,65, 64,0,65,0, 61,0,0,0,
        69,0,70,74, 73,0,70,69, 69,0,70,69, 65,0,64,0,
        69,0,65,64, 61,0,64,65, 69,0,0,0,  0,0,0,0,
      ],
      tri: [
        50,0,0,57, 50,0,57,0, 45,0,0,52, 45,0,52,0,
        50,0,0,57, 50,0,57,0, 45,0,52,0, 45,0,52,0,
        53,0,0,60, 52,0,59,0, 50,0,57,0, 45,0,52,0,
        50,0,57,0, 45,0,52,0, 50,0,57,0, 50,0,0,0,
      ],
      noi: [3,0,1,0, 2,0,1,1, 3,0,1,0, 2,0,1,0],
    },
    // Haunted Ghost House Waltz (SMW-inspired eerie music-box organ)
    ghost: {
      tempo: 132, loopStart: 0, p1Wave: 'p12', p2Wave: 'p50',
      p1: [
        64,0,0,67, 66,0,0,63, 64,0,0,71, 70,0,0,0,
        72,0,0,71, 69,0,0,67, 66,0,0,63, 64,0,0,0,
        76,0,0,75, 76,0,0,79, 78,0,0,75, 76,0,0,0,
        72,0,0,71, 67,0,0,66, 64,0,0,0,  0,0,0,0,
      ],
      p2: [
        59,0,64,0, 58,0,63,0, 59,0,64,0, 58,0,63,0,
        60,0,64,0, 57,0,60,0, 59,0,63,0, 59,0,64,0,
        64,0,67,0, 63,0,66,0, 64,0,67,0, 63,0,66,0,
        60,0,64,0, 59,0,63,0, 59,0,0,0,  0,0,0,0,
      ],
      tri: [
        40,0,47,0, 39,0,46,0, 40,0,47,0, 46,0,47,0,
        48,0,52,0, 45,0,48,0, 47,0,51,0, 40,0,47,0,
        40,0,47,0, 43,0,47,0, 42,0,47,0, 40,0,47,0,
        48,0,52,0, 47,0,51,0, 40,0,0,0,  0,0,0,0,
      ],
      noi: [0,0,0,1, 0,0,0,0, 0,0,0,1, 0,0,0,0],
    },
    // Sky Airship Fleet March (SMB3-inspired driving brassy military cadence)
    airship: {
      tempo: 174, loopStart: 0, p1Wave: 'p25', p2Wave: 'p25',
      p1: [
        60,0,60,60, 63,0,67,0, 65,0,63,62, 60,0,55,0,
        60,0,60,60, 63,0,67,0, 70,0,69,67, 67,0,0,0,
        72,0,70,68, 67,0,63,0, 65,0,67,65, 63,0,62,0,
        60,0,63,67, 72,0,70,67, 65,0,62,0, 60,0,0,0,
      ],
      p2: [
        55,0,55,55, 58,0,60,0, 60,0,58,55, 55,0,50,0,
        55,0,55,55, 58,0,60,0, 63,0,62,60, 62,0,0,0,
        67,0,65,63, 63,0,58,0, 60,0,62,60, 58,0,55,0,
        55,0,58,60, 67,0,63,62, 60,0,55,0, 55,0,0,0,
      ],
      tri: [
        48,0,43,0, 48,0,43,0, 46,0,43,0, 48,0,43,0,
        48,0,43,0, 48,0,43,0, 46,0,45,0, 43,0,43,0,
        48,0,46,0, 44,0,43,0, 41,0,43,0, 44,0,43,0,
        48,0,46,0, 44,0,43,0, 41,0,43,0, 48,0,43,0,
      ],
      noi: [3,0,2,2, 3,0,2,0, 3,0,2,2, 3,2,2,0],
    },
    // Volcanic Dark Land Gallop (Intense minor rock-fortress pulse)
    volcano: {
      tempo: 196, loopStart: 0, p1Wave: 'p12', p2Wave: 'p25',
      p1: [
        62,65,69,65, 62,65,70,69, 62,65,69,65, 61,64,69,64,
        62,65,74,73, 74,70,69,65, 67,70,74,70, 69,0,64,0,
        74,0,73,74, 77,0,76,74, 73,0,70,69, 67,0,65,64,
        62,65,69,74, 73,69,64,61, 62,0,69,0,  62,0,0,0,
      ],
      p2: [
        57,0,62,0, 58,0,62,0, 57,0,62,0, 57,0,61,0,
        57,0,62,0, 58,0,62,0, 58,0,62,0, 61,0,57,0,
        62,0,61,62, 65,0,64,62, 61,0,58,57, 55,0,53,52,
        57,0,62,0, 61,0,57,0, 57,0,62,0,  57,0,0,0,
      ],
      tri: [
        38,38,45,38, 38,38,46,45, 38,38,45,38, 37,37,45,37,
        38,38,45,38, 46,46,45,43, 43,43,46,43, 45,45,40,37,
        38,0,45,0,  41,0,45,0,  45,0,43,0,  41,0,40,0,
        38,38,45,45, 37,37,45,45, 38,0,45,0,  38,0,0,0,
      ],
      noi: [3,1,2,1, 3,1,2,2, 3,1,2,1, 3,2,2,1],
    },
    // Emerald Jungle Swamp (Mysterious bouncy forest rhythm)
    jungle: {
      tempo: 152, loopStart: 0, p1Wave: 'p25', p2Wave: 'p50',
      p1: [
        69,0,72,0, 74,76,74,0, 72,0,69,0, 67,0,69,0,
        72,0,76,0, 79,76,74,0, 72,0,71,0, 69,0,0,0,
      ],
      p2: [
        64,0,69,0, 69,0,67,0, 64,0,62,0, 64,0,64,0,
        69,0,72,0, 74,0,71,0, 69,0,67,0, 64,0,0,0,
      ],
      tri: [
        45,0,45,48, 50,0,48,0, 45,0,43,0, 40,0,43,0,
        45,0,48,0,  52,0,50,0, 48,0,47,0, 45,0,40,0,
      ],
      noi: [3,0,1,2, 3,0,2,1, 3,0,1,2, 3,1,2,0],
    },
    // Giant Land Stomp (Heavy playful bass + bright brassy lead)
    giant: {
      tempo: 162, loopStart: 0, p1Wave: 'p25', p2Wave: 'p12',
      p1: [
        72,0,76,0, 79,0,76,72, 74,0,77,0, 81,0,79,0,
        84,0,81,79, 76,0,72,0, 74,76,74,72, 72,0,0,0,
      ],
      p2: [
        64,0,67,0, 72,0,67,64, 65,0,69,0, 72,0,71,0,
        76,0,72,71, 67,0,64,0, 65,67,65,64, 64,0,0,0,
      ],
      tri: [
        36,0,0,36, 43,0,36,0, 41,0,0,41, 43,0,38,0,
        36,0,40,0, 43,0,40,0, 38,0,43,0, 36,0,36,0,
      ],
      noi: [3,0,2,0, 3,0,2,1, 3,0,2,0, 3,2,2,0],
    },
    // Sunken Ghost Ship (Haunted deep-sea waltz)
    shipwreck: {
      tempo: 120, loopStart: 0, p1Wave: 'p50', p2Wave: 'p25',
      p1: [
        69,0,72,76, 75,0,72,0, 69,0,68,69, 72,0,0,0,
        76,0,79,76, 75,0,72,71, 69,0,68,0, 69,0,0,0,
      ],
      p2: [
        60,0,64,69, 68,0,64,0, 60,0,59,60, 64,0,0,0,
        69,0,72,69, 68,0,64,63, 60,0,59,0, 60,0,0,0,
      ],
      tri: [
        45,0,0,48, 45,0,0,44, 45,0,0,48, 45,0,40,0,
        45,0,0,48, 44,0,0,47, 45,0,40,0, 45,0,0,0,
      ],
      noi: [0,0,1,0, 0,0,1,0, 0,0,1,0, 0,0,1,0],
    },
    // Star Road Summit (Sparkling upbeat cosmic arpeggio!)
    star_road: {
      tempo: 184, loopStart: 0, p1Wave: 'p25', p2Wave: 'p12',
      p1: [
        79,83,86,91, 88,86,83,79, 81,84,88,91, 88,84,81,0,
        79,83,86,91, 93,91,88,86, 84,83,81,79, 83,0,86,0,
      ],
      p2: [
        71,74,79,83, 79,74,71,0,  72,76,79,84, 79,76,72,0,
        71,74,79,83, 84,83,79,74, 76,74,72,71, 74,0,79,0,
      ],
      tri: [
        43,0,47,0, 50,0,47,0, 48,0,52,0, 55,0,52,0,
        43,0,47,0, 50,0,52,0, 48,0,50,0, 43,0,43,0,
      ],
      noi: [3,1,2,1, 3,1,2,1, 3,1,2,1, 3,1,2,2],
    },
  };

  function scheduleOsc(c, midi, t0, dur, wave, vol, flatGate = false) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    applyOscType(osc, wave);
    osc.frequency.setValueAtTime(midiToHz(midi), t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
    if (flatGate) {
      gain.gain.setValueAtTime(vol, t0 + Math.max(0.008, dur * 0.82));
      gain.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    } else {
      gain.gain.setValueAtTime(vol * 0.85, t0 + Math.max(0.008, dur * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    }
    osc.connect(gain);
    gain.connect(musicBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.015);
    activeMusicNodes.add(osc);
    osc.onended = () => activeMusicNodes.delete(osc);
  }

  function scheduleDrum(c, kind, t0) {
    if (kind === 3) {
      // Punchy NES Triangle Kick
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, t0);
      osc.frequency.exponentialRampToValueAtTime(48, t0 + 0.055);
      g.gain.setValueAtTime(0.075, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      osc.connect(g); g.connect(musicBus);
      osc.start(t0); osc.stop(t0 + 0.065);
      activeMusicNodes.add(osc);
      osc.onended = () => activeMusicNodes.delete(osc);
      return;
    }
    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const flt = c.createBiquadFilter();
    const g = c.createGain();
    const dur = kind === 2 ? 0.055 : 0.025;
    flt.type = kind === 2 ? 'bandpass' : 'highpass';
    flt.frequency.setValueAtTime(kind === 2 ? 2200 : 5200, t0);
    g.gain.setValueAtTime(kind === 2 ? 0.032 : 0.018, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(musicBus);
    src.start(t0); src.stop(t0 + dur + 0.01);
    activeMusicNodes.add(src);
    src.onended = () => activeMusicNodes.delete(src);
  }

  function scheduleStep(c, tr, t0, stepDur) {
    const len = tr.p1.length;
    const idx = stepIdx < len ? stepIdx : (tr.loopStart + ((stepIdx - tr.loopStart) % Math.max(1, len - tr.loopStart)));
    const n1 = tr.p1[idx];
    const n2 = tr.p2[idx % tr.p2.length];
    const nb = tr.tri[idx % tr.tri.length];
    const nd = tr.noi[idx % tr.noi.length];
    if (n1 > 0) scheduleOsc(c, n1, t0, stepDur * 0.86, tr.p1Wave || 'p25', 0.044, false);
    if (n2 > 0) scheduleOsc(c, n2, t0, stepDur * 0.82, tr.p2Wave || 'p25', 0.026, false);
    if (nb > 0) scheduleOsc(c, nb, t0, stepDur * 0.88, 'triangle', 0.072, true);
    if (nd > 0) scheduleDrum(c, nd, t0);
    stepIdx++;
  }

  function tickScheduler() {
    const allowEnding = currentTrack === 'ending' && (game.mode === 'axe_anim' || game.mode === 'result');
    if (!save.music || !currentTrack || (!allowEnding && game.mode !== 'playing' && game.mode !== 'pipe_anim')) return;
    const c = ensureCtx();
    if (!c || c.state !== 'running') return;
    const tr = TRACKS[currentTrack];
    if (!tr) return;
    const mult = currentTrack === 'ending' ? 1 : (currentTrack === 'star' ? (tempoMult > 1 ? 1.18 : 1) : tempoMult);
    const effTempo = tr.tempo * mult;
    const stepDur = 60 / effTempo / 2;
    if (nextNoteTime < c.currentTime - 0.15) nextNoteTime = c.currentTime + 0.02;
    while (nextNoteTime < c.currentTime + 0.11) {
      scheduleStep(c, tr, nextNoteTime, stepDur);
      nextNoteTime += stepDur;
    }
  }

  function startMusic(name, forceRestart = false) {
    if (!forceRestart && currentTrack === name && schedulerTimer) return;
    stopMusic();
    const tr = TRACKS[name];
    if (!tr) return;
    currentTrack = name;
    stepIdx = 0;
    const c = ensureCtx();
    if (!c) return;
    nextNoteTime = c.currentTime + 0.03;
    schedulerTimer = setInterval(tickScheduler, 25);
    tickScheduler();
  }

  function setHurry(fast) {
    const nextMult = fast ? 1.32 : 1;
    if (tempoMult === nextMult) return;
    tempoMult = nextMult;
  }

  function stopMusic() {
    if (schedulerTimer) { clearInterval(schedulerTimer); schedulerTimer = null; }
    currentTrack = null;
    for (const node of activeMusicNodes) {
      try { node.stop(); } catch {}
    }
    activeMusicNodes.clear();
  }

  return { ensureCtx, sfx, startMusic, stopMusic, setHurry };
})();

