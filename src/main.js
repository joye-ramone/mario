/**
 * Application entry point: wires Renderer, Input, UI, and the visibility-aware
 * fixed-timestep (60 Hz) requestAnimationFrame loop.
 */
import { STEP } from './config.js';
import { game, consumeDirty, isDirty } from './state.js';
import { initInput } from './input.js';
import { startNewRun, startLevel, dropReserveItem, update } from './simulation.js';
import { saveQuickState, loadQuickState } from './storage.js';
import { initRenderer, render } from './renderer.js';
import { initUI, setPaused, toggleQuickMute } from './ui.js';

initRenderer();
initInput({
  setPaused,
  toggleQuickMute,
  saveQuickState,
  loadQuickState,
  startLevel,
  startNewRun,
  dropReserveItem,
});
initUI();

let lastTs = performance.now();
let accum = 0;
let titleRenderAccum = 0;
const TITLE_FRAME_INTERVAL = 1 / 15; // Throttle static title backdrop to ~15 FPS to save mobile battery

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
  lastTs = now;

  // Skip all simulation & canvas draws while the tab/app is backgrounded
  if (document.hidden) {
    accum = 0;
    requestAnimationFrame(frame);
    return;
  }

  if (game.mode === 'paused' || game.mode === 'result') {
    accum = 0;
    if (consumeDirty()) render();
  } else if (game.mode === 'title') {
    accum = 0;
    titleRenderAccum += dt;
    if (isDirty() || titleRenderAccum >= TITLE_FRAME_INTERVAL) {
      game.tick += titleRenderAccum;
      titleRenderAccum = 0;
      consumeDirty();
      render();
    }
  } else {
    accum += dt;
    while (accum >= STEP) {
      update(STEP);
      accum -= STEP;
    }
    render();
    consumeDirty();
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
