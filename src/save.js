// ============================================================================
// save.js — save format. Older / partial saves always load (fields are merged
// over defaults). Language is NEVER stored here.
// ============================================================================
import { ANIMALS, STAGES } from './config.js';
export const SAVE_VERSION = 1;
export function defaultSave() {
  return { v: SAVE_VERSION, coins: 0, owned: ['mochi', 'bubu'], sel: 'mochi', stages: {}, unlocked: 1, remixBest: 0, best: 0, plays: 0 };
}
export function parseSave(str) {
  const d = defaultSave();
  if (!str) return d;
  try {
    const o = JSON.parse(str);
    if (!o || typeof o !== 'object') return d;
    if (Number.isFinite(o.coins)) d.coins = Math.max(0, Math.floor(o.coins));
    if (Array.isArray(o.owned)) d.owned = Array.from(new Set(['mochi', 'bubu'].concat(o.owned.filter((id) => ANIMALS.some((a) => a.id === id)))));
    if (typeof o.sel === 'string' && d.owned.includes(o.sel)) d.sel = o.sel;
    if (o.stages && typeof o.stages === 'object') {
      for (const s of STAGES) {
        const v = o.stages[s.id];
        if (v && typeof v === 'object') d.stages[s.id] = { best: Math.max(0, Math.floor(v.best) || 0), stars: Array.isArray(v.stars) ? [0, 1, 2].map((i) => !!v.stars[i]) : [false, false, false], time: Number.isFinite(v.time) ? v.time : 0, cleared: !!v.cleared };
      }
    }
    if (Number.isFinite(o.unlocked)) d.unlocked = Math.max(1, Math.min(STAGES.length, Math.floor(o.unlocked)));
    if (Number.isFinite(o.remixBest)) d.remixBest = Math.max(0, Math.floor(o.remixBest));
    if (Number.isFinite(o.plays)) d.plays = Math.max(0, Math.floor(o.plays));
  } catch (e) { return defaultSave(); }
  d.best = totalBest(d);
  return d;
}
export function totalBest(d) {
  let s = d.remixBest || 0;
  for (const st of STAGES) if (d.stages[st.id]) s += d.stages[st.id].best || 0;
  return s;
}
