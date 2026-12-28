/**
 * Unified keyboard + multi-touch pointer gamepad input manager with jump/fire buffering.
 */
import { game, save, selection } from './state.js';
import { AudioSys } from './audio.js';

export const keys = { left: false, right: false, down: false, jump: false, run: false, spin: false };
export const kbKeys = { left: false, right: false, down: false, jump: false, run: false, spin: false };
export const touchKeys = { left: false, right: false, down: false, jump: false, run: false, spin: false };
export const KEY_NAMES = ['left', 'right', 'down', 'jump', 'run', 'spin'];
export const inputTimers = { jumpBuffer: 0, fireBuffer: 0, downBuffer: 0, spinBuffer: 0 };

const activePointers = new Map();
let padBtns = [];

export function syncMergedKeys() {
  for (let i = 0; i < KEY_NAMES.length; i++) {
    const k = KEY_NAMES[i];
    const next = kbKeys[k] || touchKeys[k];
    if (next && !keys[k]) {
      if (k === 'jump') inputTimers.jumpBuffer = 0.13;
      if (k === 'run') inputTimers.fireBuffer = 0.12;
      if (k === 'down') inputTimers.downBuffer = 0.14;
      if (k === 'spin') inputTimers.spinBuffer = 0.13;
    }
    keys[k] = next;
  }
}

export function recomputeTouchKeys() {
  touchKeys.left = touchKeys.right = touchKeys.down = touchKeys.jump = touchKeys.run = touchKeys.spin = false;
  for (const k of activePointers.values()) touchKeys[k] = true;
  syncMergedKeys();
  for (let i = 0; i < padBtns.length; i++) {
    padBtns[i].classList.toggle('pressed', touchKeys[padBtns[i].dataset.key]);
  }
}

export function clearAllInputs() {
  for (let i = 0; i < KEY_NAMES.length; i++) kbKeys[KEY_NAMES[i]] = false;
  activePointers.clear();
  inputTimers.jumpBuffer = 0;
  inputTimers.fireBuffer = 0;
  inputTimers.downBuffer = 0;
  inputTimers.spinBuffer = 0;
  recomputeTouchKeys();
}

export const isTouchDevice = () =>
  typeof window !== 'undefined' && (
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  );

export function updateTouchDeckVisibility() {
  if (typeof document === 'undefined') return;
  const deck = document.getElementById('touch-deck');
  const dbar = document.getElementById('desktop-bar');
  const show = save.touchMode === 'on' || (save.touchMode === 'auto' && isTouchDevice());
  if (deck) deck.classList.toggle('hidden-pad', !show);
  if (dbar) dbar.classList.toggle('hidden', show && isTouchDevice());
  const bp = document.getElementById('btn-toggle-pad');
  if (bp) bp.textContent = show ? 'Touch Pad: On' : 'Touch Pad: Off';
  const tt = document.getElementById('tog-touch');
  if (tt) {
    tt.textContent = save.touchMode === 'auto' ? 'Auto' : (save.touchMode === 'on' ? 'Always On' : 'Off');
    tt.classList.toggle('on', show);
  }
}

const KEY_MAP = {
  ArrowLeft: 'left', KeyA: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', KeyD: 'right', d: 'right', D: 'right',
  ArrowDown: 'down', KeyS: 'down', s: 'down', S: 'down',
  ArrowUp: 'jump', KeyW: 'jump', w: 'jump', W: 'jump', Space: 'jump', ' ': 'jump', KeyZ: 'jump', z: 'jump', Z: 'jump', KeyK: 'jump', k: 'jump', K: 'jump',
  ShiftLeft: 'run', ShiftRight: 'run', Shift: 'run', KeyX: 'run', x: 'run', X: 'run', KeyJ: 'run', j: 'run', J: 'run', KeyF: 'run', f: 'run', F: 'run',
  KeyC: 'spin', c: 'spin', C: 'spin',
};

export function initInput(actions) {
  window.addEventListener('keydown', (e) => {
    AudioSys.ensureCtx();
    const k = e.key || '';
    if (e.code === 'KeyP' || e.code === 'Escape' || k === 'p' || k === 'P' || k === 'Escape') {
      if (game.mode === 'playing') { actions.setPaused(true); e.preventDefault(); }
      else if (game.mode === 'paused') { actions.setPaused(false); e.preventDefault(); }
      return;
    }
    if ((e.code === 'KeyM' || k === 'm' || k === 'M') && !e.ctrlKey && !e.metaKey) {
      actions.toggleQuickMute();
      return;
    }
    if (e.code === 'F5' || k === 'F5') {
      if (game.mode === 'playing' || game.mode === 'paused' || game.mode === 'intro') {
        e.preventDefault();
        actions.saveQuickState();
      }
      return;
    }
    if (e.code === 'F9' || k === 'F9') {
      e.preventDefault();
      actions.loadQuickState();
      return;
    }
    if ((e.code === 'KeyR' || k === 'r' || k === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey && (game.mode === 'playing' || game.mode === 'paused')) {
      actions.startLevel(game.worldIdx, false);
      e.preventDefault();
      return;
    }
    if ((e.code === 'KeyE' || e.code === 'Tab' || k === 'e' || k === 'E' || k === 'Tab') && !e.ctrlKey && !e.metaKey && !e.altKey && game.mode === 'playing') {
      if (actions.dropReserveItem && actions.dropReserveItem()) e.preventDefault();
      return;
    }
    if ((e.code === 'Enter' || k === 'Enter') && game.mode === 'title') {
      actions.startNewRun(selection.worldIdx);
      e.preventDefault();
      return;
    }
    const mapped = KEY_MAP[e.code] || KEY_MAP[k];
    if (mapped) {
      kbKeys[mapped] = true;
      syncMergedKeys();
      if (['Space', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) ||
          [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) {
        e.preventDefault();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    const m = KEY_MAP[e.code] || KEY_MAP[e.key || ''];
    if (m) { kbKeys[m] = false; syncMergedKeys(); }
  });

  padBtns = Array.from(document.querySelectorAll('.pad-btn'));
  window.addEventListener('blur', clearAllInputs);
  window.addEventListener('pagehide', clearAllInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearAllInputs();
  });

  const rel = (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
      recomputeTouchKeys();
    }
  };
  // Global fallback so dropped captures or off-button releases on mobile Chrome never leave a button stuck
  window.addEventListener('pointerup', rel);
  window.addEventListener('pointercancel', rel);
  const clearIfNoTouches = (e) => {
    if (e.touches && e.touches.length === 0 && activePointers.size > 0) {
      activePointers.clear();
      recomputeTouchKeys();
    }
  };
  window.addEventListener('touchend', clearIfNoTouches, { passive: true });
  window.addEventListener('touchcancel', clearIfNoTouches, { passive: true });

  padBtns.forEach((btn) => {
    const k = btn.dataset.key;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      AudioSys.ensureCtx();
      try { btn.setPointerCapture(e.pointerId); } catch {}
      // Prevent opposite horizontal D-pad deadlock if mobile Chrome ever dropped a prior pointerup
      if (k === 'left' || k === 'right') {
        const opp = k === 'left' ? 'right' : 'left';
        for (const [pid, keyName] of activePointers.entries()) {
          if (keyName === opp) activePointers.delete(pid);
        }
      }
      activePointers.set(e.pointerId, k);
      recomputeTouchKeys();
    });
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointercancel', rel);
    btn.addEventListener('lostpointercapture', rel);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}
