// ============================================================================
// timers.js — pausable timers / animation frames / input freeze.
// YouTube Playables requires that after onPause ALL execution stops (game loop,
// timers, audio, input, rendering) and only restarts on onResume. Everything in
// the game schedules work through later() and raf() so one switch can freeze it.
// (No Page Visibility API or window blur/focus is used anywhere.)
// ============================================================================
let paused = false;
let nextId = 1;
const timers = new Map();   // id -> { fn, remaining, start, handle }
let rafQueue = [];
let waiters = [];

export const isPaused = () => paused;

function arm(id, t) {
  t.start = performance.now();
  t.handle = setTimeout(() => { timers.delete(id); t.fn(); }, t.remaining);
}

// setTimeout that freezes while the game is paused
export function later(fn, ms = 0) {
  const id = nextId++;
  const t = { fn, remaining: Math.max(0, ms), start: 0, handle: 0 };
  timers.set(id, t);
  if (!paused) arm(id, t);
  return id;
}

export function cancelLater(id) {
  const t = timers.get(id);
  if (t) { clearTimeout(t.handle); timers.delete(id); }
}

// requestAnimationFrame that never fires while paused (a frame already in flight is parked)
export function raf(cb) {
  requestAnimationFrame((ts) => {
    if (paused) rafQueue.push(cb); else cb(ts);
  });
}

// resolves immediately, or once the game is resumed
export function waitIfPaused() {
  return paused ? new Promise((r) => waiters.push(r)) : Promise.resolve();
}

// pointer / key / touch events are swallowed while paused (capture phase on window, before any game listener)
const FROZEN_EVENTS = ['keydown', 'keyup', 'mousedown', 'mouseup', 'mousemove', 'pointerdown', 'pointerup', 'pointermove', 'pointercancel',
  'touchstart', 'touchmove', 'touchend', 'touchcancel', 'click', 'wheel', 'contextmenu'];
for (const name of FROZEN_EVENTS) {
  window.addEventListener(name, (e) => { if (paused) e.stopImmediatePropagation(); }, { capture: true, passive: true });
}

export function setPaused(on) {
  if (on === paused) return;
  paused = on;
  if (document.body) document.body.classList.toggle('yt-paused', on);
  if (on) {
    const now = performance.now();
    for (const t of timers.values()) { clearTimeout(t.handle); t.remaining = Math.max(0, t.remaining - (now - t.start)); }
  } else {
    for (const [id, t] of timers) arm(id, t);
    const q = rafQueue; rafQueue = [];
    for (const cb of q) requestAnimationFrame(cb);
    const w = waiters; waiters = [];
    for (const r of w) r();
  }
}
