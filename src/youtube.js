// ============================================================================
// youtube.js — the ONLY file that talks to the YouTube Playables SDK (ytgame).
//
//  * ytgame is a global created by https://www.youtube.com/game_api/v1 (loaded first in
//    index.html). We only READ it, never assign it.
//  * Every SDK call is wrapped in try/catch and failures are reported with
//    ytgame.health.logError() / logWarning().
//  * Outside Playables (plain localhost) every function has a safe fallback: saves go
//    to localStorage, rewarded ads are simulated with a small dev dialog, interstitials
//    are a short dev banner. Inside Playables localStorage / sessionStorage / cookies are
//    NEVER touched.
// ============================================================================
import { t } from './i18n.js';

const sdk = () => (typeof ytgame !== 'undefined' ? ytgame : null);
export const inPlayables = () => { const y = sdk(); return !!(y && y.IN_PLAYABLES_ENV); };

let saveKey = 'hoppypaws_save_v1';
export function configure(o) { if (o && o.saveKey) saveKey = o.saveKey; }

// ---------------------------------------------------------------- health reporting
let reported = 0;
function report(kind, msg, err) {
  const text = '[HoppyPaws] ' + msg + (err ? ': ' + (err.message || err) : '');
  if (kind === 'error') console.error(text); else console.warn(text);
  if (reported++ > 30) return;           // the SDK rate-limits anyway
  try {
    const y = sdk();
    if (y && y.IN_PLAYABLES_ENV && y.health) { if (kind === 'error') y.health.logError(); else y.health.logWarning(); }
  } catch (e) { /* reporting is best effort */ }
}
export const logError = (msg, err) => report('error', msg, err);
export const logWarning = (msg, err) => report('warning', msg, err);

function withTimeout(promise, ms, label) {
  let h;
  const timeout = new Promise((_, rej) => { h = setTimeout(() => rej(new Error(label + ' timed out')), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(h));
}

// ---------------------------------------------------------------- lifecycle
let firstFrameDone = false, gameReadyDone = false;
export function firstFrameReady() {
  if (firstFrameDone) return;
  firstFrameDone = true;
  try { if (inPlayables()) sdk().game.firstFrameReady(); } catch (e) { logError('firstFrameReady failed', e); }
}
// gameReady() must never run before firstFrameReady() and only once the title screen is interactive
export function gameReady() {
  if (gameReadyDone) return;
  if (!firstFrameDone) firstFrameReady();
  gameReadyDone = true;
  try { if (inPlayables()) sdk().game.gameReady(); } catch (e) { logError('gameReady failed', e); }
}

// ---------------------------------------------------------------- system: audio / pause / language
let audioEnabled = true;
export function isAudioEnabled() {
  try { if (inPlayables()) audioEnabled = !!sdk().system.isAudioEnabled(); } catch (e) { logError('isAudioEnabled failed', e); }
  return audioEnabled;
}
export function initSystem(h) {
  if (!inPlayables()) return;
  const sys = sdk().system;
  const safe = (name, fn) => (...a) => { try { fn(...a); } catch (e) { logError(name + ' handler failed', e); } };
  try { sys.onAudioEnabledChange(safe('onAudioEnabledChange', (on) => { audioEnabled = !!on; h.onAudio(!!on); })); } catch (e) { logError('onAudioEnabledChange failed', e); }
  try { sys.onPause(safe('onPause', () => h.onPause())); } catch (e) { logError('onPause failed', e); }
  try { sys.onResume(safe('onResume', () => h.onResume())); } catch (e) { logError('onResume failed', e); }
}
// BCP-47 tag from the player's YouTube settings. (Never navigator.language.) Local dev defaults to English.
export async function getLanguage() {
  try { if (inPlayables()) return String(await withTimeout(sdk().system.getLanguage(), 4000, 'getLanguage')); } catch (e) { logWarning('getLanguage failed', e); }
  return 'en-US';
}

// ---------------------------------------------------------------- cloud save
let loaded = false, saveOk = true, inflight = false, pending = null;
export const cloudSaveOk = () => saveOk;

// resolves with the raw save string ('' when there is none). Nothing may be saved before this finished.
export async function loadSave() {
  if (inPlayables()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const s = await withTimeout(sdk().game.loadData(), 10000, 'loadData');
        loaded = true; saveOk = true;
        return typeof s === 'string' ? s : '';
      } catch (e) { logWarning('loadData failed (attempt ' + (attempt + 1) + ')', e); }
    }
    loaded = true; saveOk = false;          // never overwrite a cloud save we could not read
    return '';
  }
  loaded = true;
  try { return localStorage.getItem(saveKey) || ''; } catch (e) { return ''; }
}

function wellFormed(s) {
  if (typeof s.isWellFormed === 'function' && !s.isWellFormed()) return s.toWellFormed();
  return s;
}
function pump() {
  if (inflight || pending === null) return;
  const s = pending; pending = null; inflight = true;
  (async () => {
    try {
      if (inPlayables()) await sdk().game.saveData(s);
      else localStorage.setItem(saveKey, s);
    } catch (e) { logError('saveData failed', e); }
    finally { inflight = false; pump(); }
  })();
}
// saves are serialized and the newest one wins
export function writeSave(str) {
  if (!loaded || !saveOk) return false;
  const s = wellFormed(str);
  if (s.length * 2 > 3 * 1024 * 1024) { logError('save too large'); return false; }
  pending = s; pump();
  return true;
}

// ---------------------------------------------------------------- engagement
export function sendScore(value) {
  const v = Math.floor(value);
  if (!isFinite(v) || v < 0 || v > Number.MAX_SAFE_INTEGER || !inPlayables()) return;
  try {
    const p = sdk().engagement.sendScore({ value: v });
    if (p && p.catch) p.catch((e) => logWarning('sendScore failed', e));
  } catch (e) { logError('sendScore failed', e); }
}

// ---------------------------------------------------------------- ads
function devOverlay(buildButtons, ms) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.id = 'devAd';
    const finish = (v) => { el.remove(); resolve(v); };
    buildButtons(el, finish, ms);
    document.body.appendChild(el);
  });
}

// Interstitial at a natural break. Never rewards. Always resolves (never throws, never hangs the game).
export async function interstitial() {
  if (!inPlayables()) {
    await devOverlay((el, done, ms) => {
      el.innerHTML = '<div class="da-box"><b>' + t('devAdTitle') + '</b><p>Interstitial ad</p></div>';
      setTimeout(() => done(true), 1500);
    });
    return 'simulated';
  }
  try {
    const ads = sdk().ads;
    if (!ads || typeof ads.requestInterstitialAd !== 'function') return 'unavailable';
    await ads.requestInterstitialAd();
    return 'done';
  } catch (e) { logWarning('requestInterstitialAd failed', e); return 'error'; }
}

// Rewarded ad. Resolves { earned, error }. earned is true ONLY when the SDK resolved true.
export async function rewarded(rewardId) {
  if (!inPlayables()) {
    const earned = await devOverlay((el, done) => {
      el.innerHTML = '<div class="da-box"><b>' + t('devAdTitle') + '</b><p>Rewarded ad: ' + rewardId + '</p>' +
        '<button class="btn small primary" data-v="1"><span>' + t('devAdWatch') + '</span></button>' +
        '<button class="btn small" data-v="0"><span>' + t('devAdClose') + '</span></button></div>';
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) done(b.dataset.v === '1'); });
    });
    return { earned, error: false };
  }
  try {
    const ads = sdk().ads;
    if (!ads || typeof ads.requestRewardedAd !== 'function') return { earned: false, error: true };
    const ok = await ads.requestRewardedAd(rewardId);
    return { earned: ok === true, error: false };
  } catch (e) {
    logWarning('requestRewardedAd failed', e);
    return { earned: false, error: true, unavailable: !!(e && sdk().SdkErrorType && e.errorType === sdk().SdkErrorType.API_UNAVAILABLE) };
  }
}
