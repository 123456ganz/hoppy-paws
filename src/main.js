// ============================================================================
// main.js — HOPPY PAWS: Coin Adventure. A cute 3D hop-and-collect platformer.
// Boot order for YouTube Playables:
//   first frame rendered -> firstFrameReady() -> await loadData() -> menu ready -> gameReady()
// ============================================================================
import * as THREE from 'three';
import * as yt from './youtube.js';
import { later, raf, setPaused, isPaused } from './timers.js';
import { t, setLanguage } from './i18n.js';
import { ANIMALS, STAGES, THEMES, REMIX_POOL, AD_IDS } from './config.js';
import { buildAnimal } from './animals.js';
import { buildStage, buildShowcase, glowTexture } from './world.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { defaultSave, parseSave, totalBest } from './save.js';

const $ = (id) => document.getElementById(id);
const SVG_HEART = '<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.8 4.3 7.3C19.5 16.4 12 21 12 21z"/></svg>';
const SVG_STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.2l2.9 6.4 7 .7-5.3 4.7 1.6 6.9L12 17.3l-6.2 3.6 1.6-6.9L2.1 9.3l7-.7z"/></svg>';

const G = window.HOPPY = {
  state: 'loading', ui: { screen: 'scrLoading' }, audio: new Audio(), save: defaultSave(),
  stageIdx: 0, remix: false, world: null, player: null, run: null, lastInterstitial: -1e9, adBusy: false, shopIdx: 0, rewardCd: 0,
};
yt.configure({ saveKey: 'hoppypaws_save_v1' });

// ------------------------------------------------------------------ renderer
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 420);
let vw = 1, vh = 1;
function resize() {
  vw = Math.max(1, window.innerWidth || 0); vh = Math.max(1, window.innerHeight || 0);
  renderer.setSize(vw, vh, false);
  camera.aspect = vw / vh;
  camera.fov = camera.aspect < 0.8 ? 66 : camera.aspect < 1.2 ? 60 : 52;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const showcase = buildShowcase('meadow');
let menuAnimal = null, menuAnimalId = null;
function setMenuAnimal(id) {
  if (menuAnimalId === id && menuAnimal) return;
  if (menuAnimal) showcase.scene.remove(menuAnimal.root);
  menuAnimal = buildAnimal(ANIMALS.find((a) => a.id === id));
  menuAnimal.root.position.set(0, 0, 0.4); menuAnimal.root.scale.setScalar(1.35);
  showcase.scene.add(menuAnimal.root);
  menuAnimalId = id;
}

// ------------------------------------------------------------------ audio / input
const input = new Input(canvas, () => G.audio.unlock());
input.onPause = () => { if (G.state === 'playing') openPause(); else if (G.state === 'pausemenu') closePause(); };

// ------------------------------------------------------------------ UI helpers
const SCREENS = ['scrLoading', 'scrMenu', 'scrStages', 'scrAnimals', 'hud', 'scrPause', 'scrClear', 'scrFail'];
function show(...ids) {
  for (const s of SCREENS) $(s).classList.toggle('on', ids.includes(s));
  G.ui.screen = ids[0];
  document.body.classList.toggle('playing', ids.includes('hud') && !ids.includes('scrPause') && !ids.includes('scrClear') && !ids.includes('scrFail'));
}
function applyTexts() {
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  $('howto').textContent = input.touchMode ? t('howtoTouch') : t('howto');
}
let toastH = 0;
function toast(msg) { const el = $('toast'); el.textContent = msg; el.classList.add('on'); clearTimeout(toastH); toastH = setTimeout(() => el.classList.remove('on'), 2600); }
function banner(msg) { const el = $('banner'); el.textContent = msg; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
const floaters = [];
function floater(text, pos, color = '#fff') {
  const el = document.createElement('div'); el.className = 'floater'; el.textContent = text; el.style.color = color;
  $('floaters').appendChild(el);
  floaters.push({ el, pos: pos.clone(), t: 0 });
}
function updateFloaters(dt) {
  const v = new THREE.Vector3();
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.t += dt; f.pos.y += dt * 1.6;
    v.copy(f.pos).project(camera);
    f.el.style.left = ((v.x * 0.5 + 0.5) * vw) + 'px'; f.el.style.top = ((-v.y * 0.5 + 0.5) * vh) + 'px';
    f.el.style.opacity = String(Math.max(0, 1 - f.t / 0.9));
    if (f.t > 0.9 || v.z > 1) { f.el.remove(); floaters.splice(i, 1); }
  }
}
function clearFloaters() { for (const f of floaters) f.el.remove(); floaters.length = 0; }
const fmtTime = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function stageName(i) { return i === 'remix' ? t('st_remix') : t('st_' + STAGES[i].id); }
function animalDef() { return ANIMALS.find((a) => a.id === G.save.sel) || ANIMALS[0]; }

// ------------------------------------------------------------------ saving
function persist() {
  G.save.best = totalBest(G.save);
  yt.writeSave(JSON.stringify(G.save));
}
function syncScore() { if (G.save.best > 0 && yt.cloudSaveOk()) yt.sendScore(G.save.best); }

// ------------------------------------------------------------------ menus
function refreshCoins() { document.querySelectorAll('.vCoins').forEach((e) => { e.textContent = String(G.save.coins); }); $('vBest').textContent = String(G.save.best); }
function openMenu() {
  G.state = 'menu'; show('scrMenu'); setMenuAnimal(G.save.sel); refreshCoins(); applyTexts();
  G.audio.setMusic(true, THEMES.meadow.music);
  input.active = false;
}
function openStages() {
  G.state = 'stages'; show('scrStages');
  const list = $('stageList'); list.innerHTML = '';
  const items = STAGES.map((s, i) => i).concat(['remix']);
  items.forEach((i, k) => {
    const locked = i === 'remix' ? G.save.unlocked < 2 && !(G.save.stages.meadow && G.save.stages.meadow.cleared) : i >= G.save.unlocked;
    const rec = i === 'remix' ? null : G.save.stages[STAGES[i].id];
    const b = document.createElement('button');
    b.className = 'stageCard c' + k + (locked ? ' locked' : '');
    const stars = rec ? rec.stars : [false, false, false];
    b.innerHTML = '<b>' + (i === 'remix' ? '' : (k + 1) + '. ') + stageName(i) + '</b>' +
      (i === 'remix' ? '<small>' + t('remixDesc') + '</small><small>' + t('best') + ': ' + G.save.remixBest + '</small>'
        : '<span class="st">' + stars.map((s) => SVG_STAR.replace('<svg', '<svg class="' + (s ? 'on' : '') + '"')).join('') + '</span><small>' + t('best') + ': ' + (rec ? rec.best : 0) + '</small>') +
      (locked ? '<small>' + t('stageLocked') + '</small>' : '');
    b.addEventListener('click', () => { G.audio.click(); if (locked) { toast(t('stageLocked')); return; } startStage(i); });
    list.appendChild(b);
  });
}
function openAnimals() {
  G.state = 'animals'; show('scrAnimals');
  G.shopIdx = Math.max(0, ANIMALS.findIndex((a) => a.id === G.save.sel));
  refreshShop();
}
function refreshShop() {
  const a = ANIMALS[G.shopIdx];
  setMenuAnimal(a.id);
  $('aName').textContent = a.name;
  $('aSpecies').textContent = t('sp_' + a.species);
  $('aPerk').textContent = t('perk_' + a.perk);
  const owned = G.save.owned.includes(a.id);
  const btn = $('aAction');
  if (owned) { btn.firstChild.textContent = G.save.sel === a.id ? t('selected') : t('select'); btn.disabled = G.save.sel === a.id; btn.className = 'btn mid primary'; }
  else { btn.firstChild.textContent = t('buy', { n: a.price }); btn.disabled = false; btn.className = 'btn mid ' + (G.save.coins >= a.price ? 'primary' : 'sky'); }
  $('aDots').innerHTML = ANIMALS.map((x, i) => '<i class="' + (i === G.shopIdx ? 'on' : '') + '"></i>').join('');
  refreshCoins(); adBtnKey = ''; refreshAdButton();
}
let adBtnKey = '';
function refreshAdButton() {
  const b = $('aAd');
  const left = Math.ceil((G.rewardCd - performance.now()) / 1000);
  const key = G.adBusy + '|' + Math.max(0, left);
  if (key === adBtnKey) return; adBtnKey = key;
  if (G.adBusy === 'coins') { b.firstChild.textContent = t('adLoading'); b.disabled = true; }
  else if (left > 0) { b.firstChild.textContent = t('adCooldown', { s: left }); b.disabled = true; }
  else { b.firstChild.textContent = t('adCoins'); b.disabled = false; }
}
$('bPlay').addEventListener('click', () => { G.audio.click(); startStage(Math.min(G.save.unlocked, STAGES.length) - 1 >= 0 ? nextPlayable() : 0); });
function nextPlayable() { for (let i = 0; i < STAGES.length; i++) { const r = G.save.stages[STAGES[i].id]; if (!r || !r.cleared) return Math.min(i, G.save.unlocked - 1); } return 0; }
$('bStages').addEventListener('click', () => { G.audio.click(); openStages(); });
$('bAnimals').addEventListener('click', () => { G.audio.click(); openAnimals(); });
document.querySelectorAll('.bBack').forEach((b) => b.addEventListener('click', () => { G.audio.click(); openMenu(); }));
$('aPrev').addEventListener('click', () => { G.audio.click(); G.shopIdx = (G.shopIdx + ANIMALS.length - 1) % ANIMALS.length; refreshShop(); menuAnimal.squash(0.3); });
$('aNext').addEventListener('click', () => { G.audio.click(); G.shopIdx = (G.shopIdx + 1) % ANIMALS.length; refreshShop(); menuAnimal.squash(0.3); });
$('aAction').addEventListener('click', () => {
  const a = ANIMALS[G.shopIdx];
  if (G.save.owned.includes(a.id)) { G.save.sel = a.id; G.audio.click(); }
  else if (G.save.coins >= a.price) { G.save.coins -= a.price; G.save.owned.push(a.id); G.save.sel = a.id; G.audio.buy(); toast(t('unlocked', { name: a.name })); menuAnimal.startFlip(); }
  else { toast(t('notEnough')); return; }
  persist(); refreshShop();
});
// rewarded #1: +150 coins in the animal shop (opt-in, cooldown)
$('aAd').addEventListener('click', async () => {
  if (G.adBusy || performance.now() < G.rewardCd) return;
  G.adBusy = 'coins'; refreshAdButton();
  const r = await playRewarded(AD_IDS.coins);
  G.adBusy = false;
  if (r.earned) { G.save.coins += 150; persist(); G.audio.buy(); toast(t('adOkCoins')); G.rewardCd = performance.now() + 60000; }
  else toast(r.error ? t('adNone') : t('adSkipped'));
  refreshShop();
});

async function playRewarded(id) {
  G.audio.setPaused(true);
  try { return await yt.rewarded(id); }
  finally { G.audio.setPaused(isPaused()); }
}
async function maybeInterstitial() {
  const now = performance.now();
  if (now - G.lastInterstitial < 120000) return;
  G.lastInterstitial = now;
  const prev = G.state; G.state = 'adbreak';
  G.audio.setPaused(true);
  try { await yt.interstitial(); } finally { G.audio.setPaused(isPaused()); G.state = prev; }
}

// ------------------------------------------------------------------ particles (confetti / dust / sparkles)
function makeParticles(scene) {
  const N = 260;
  const geo = new THREE.BoxGeometry(0.16, 0.16, 0.05);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  m.frustumCulled = false; scene.add(m);
  const P = []; for (let i = 0; i < N; i++) P.push({ life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, s: 1, g: 1, rot: 0 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  let next = 0;
  for (let i = 0; i < N; i++) m.setColorAt(i, C.setRGB(1, 1, 1));
  return {
    burst(x, y, z, n, opt = {}) {
      for (let k = 0; k < n; k++) {
        const p = P[next]; next = (next + 1) % N;
        const a = Math.random() * Math.PI * 2, sp = (opt.speed || 6) * (0.4 + Math.random() * 0.8);
        p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = (opt.up || 6) * (0.5 + Math.random());
        p.life = (opt.life || 1.2) * (0.6 + Math.random() * 0.6); p.s = opt.size || 1; p.g = opt.grav === undefined ? 1 : opt.grav; p.rot = Math.random() * 6;
        if (opt.color) C.set(opt.color); else C.setHSL(Math.random(), 0.9, 0.62);
        m.setColorAt((next + N - 1) % N, C);
      }
      m.instanceColor.needsUpdate = true;
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        const p = P[i];
        if (p.life <= 0) { V.set(0, -999, 0); S.setScalar(0); }
        else {
          p.life -= dt; p.vy -= 14 * p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 0.98; p.vz *= 0.98; p.rot += dt * 8;
          V.set(p.x, p.y, p.z); S.setScalar(p.s * Math.min(1, p.life * 3));
        }
        E.set(p.rot, p.rot * 0.7, 0); Q.setFromEuler(E); M.compose(V, Q, S); m.setMatrixAt(i, M);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

// ------------------------------------------------------------------ stages
function remixStage() {
  const R = Math.random;
  const themes = Object.keys(THEMES);
  const pool = REMIX_POOL.slice().sort(() => R() - 0.5).slice(0, 8);
  const chunks = ['start'];
  const stars = ['mushroom*', 'secret*', 'stairs*'];
  pool.forEach((c, i) => { chunks.push(c); if (i === 2 || i === 5) chunks.push('checkpoint'); if (i % 3 === 1 && stars.length) chunks.push(stars.shift()); });
  while (stars.length) chunks.push(stars.shift());
  chunks.push('goal');
  return { id: 'remix', theme: themes[Math.floor(R() * themes.length)], seed: 1 + Math.floor(R() * 1e6), par: 120, chunks };
}

function startStage(idx) {
  clearFloaters();
  G.remix = idx === 'remix';
  G.stageIdx = idx;
  const def = G.remix ? remixStage() : STAGES[idx];
  const W = buildStage(def);
  W.def = def;
  W.particles = makeParticles(W.scene);
  G.world = W;
  const adef = animalDef();
  const A = buildAnimal(adef);
  W.scene.add(A.root);
  // fever aura
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe066, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
  aura.scale.set(3.4, 3.4, 1); aura.visible = false; W.scene.add(aura);
  // blob shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x3a2050, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; W.scene.add(shadow);
  const st = adef.stats;
  const maxH = 3 + (st.hearts || 0);
  G.player = {
    A, aura, shadow, def: adef,
    pos: new THREE.Vector3(W.start.x, W.start.y, W.start.z), vel: new THREE.Vector3(), facing: Math.PI,
    grounded: null, coyote: 0, jumpBuf: 0, jumps: 0, dashT: 0, dashCd: 0, inv: 0, boostT: 0, padRise: false, airDash: false,
    stats: { speed: st.speed || 1, jump: Math.sqrt(st.jump || 1), pad: st.pad || 1, magnet: st.magnet || 1, coins: st.coins || 1, dash: st.dash || 1 },
  };
  G.run = { coins: 0, value: 0, stars: [false, false, false], pops: 0, time: 0, hearts: maxH, maxHearts: maxH, combo: 0, lastCoin: -9, fever: 0, feverT: 0,
    cp: { x: W.start.x, y: W.start.y, z: W.start.z, h: 0 }, done: false, doubled: false };
  G.cam = { yaw: 0, drag: 0, dragIdle: 0, pos: new THREE.Vector3(W.start.x, W.start.y + 6, W.start.z + 12), look: new THREE.Vector3(W.start.x, W.start.y + 1, W.start.z), pathI: 0, lookY: W.start.y };
  G.state = 'playing';
  input.reset(); input.active = true;
  show('hud'); applyTexts(); renderHearts(); renderHudStars(); $('hCoins').textContent = '0';
  G.audio.setMusic(true, THEMES[def.theme].music);
  banner(t('go'));
  G.save.plays++;
}

function renderHearts(lostIdx = -1) {
  const r = G.run; let h = '';
  for (let i = 0; i < r.maxHearts; i++) h += SVG_HEART.replace('<svg', '<svg class="' + (i < r.hearts ? '' : 'off') + (i === lostIdx ? ' lost' : '') + '"');
  $('hearts').innerHTML = h;
}
function renderHudStars() { $('hStars').innerHTML = G.run.stars.map((s) => SVG_STAR.replace('<svg', '<svg class="' + (s ? 'on' : '') + '"')).join(''); }

// ------------------------------------------------------------------ player physics & interactions
const tmpV = new THREE.Vector3();
function updatePlayer(dt) {
  const P = G.player, W = G.world, R = G.run, A = P.A;
  const ctl = input.consume();
  const mv = input.move();
  const yaw = G.cam.yaw;
  let mx = Math.sin(yaw) * mv.y + Math.cos(yaw) * mv.x;
  let mz = -Math.cos(yaw) * mv.y + Math.sin(yaw) * mv.x;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const fever = R.feverT > 0;
  const speed = 7.2 * P.stats.speed * (P.boostT > 0 ? 1.7 : 1) * (fever ? 1.08 : 1);
  P.dashT -= dt; P.dashCd -= dt; P.boostT -= dt; P.inv -= dt; P.coyote -= dt; P.jumpBuf -= dt;
  if (P.dashT <= 0) {
    const acc = (P.grounded ? 55 : 28) * dt;
    const tx = mx * speed, tz = mz * speed;
    const dx = tx - P.vel.x, dz = tz - P.vel.z, dl = Math.hypot(dx, dz);
    const k = dl > acc ? acc / dl : 1;
    P.vel.x += dx * k; P.vel.z += dz * k;
  }
  if (ml > 0.1) {
    const want = Math.atan2(mx, mz);
    let d = want - P.facing; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
    P.facing += d * Math.min(1, dt * 14);
  }
  // jump & double jump (with coyote time and buffering so it always feels fair)
  if (ctl.jump) P.jumpBuf = 0.14;
  if (P.jumpBuf > 0) {
    if (P.grounded || P.coyote > 0) {
      P.vel.y = 11.6 * P.stats.jump; P.jumps = 1; P.grounded = null; P.coyote = 0; P.jumpBuf = 0; P.padRise = false;
      A.squash(-0.28); G.audio.jump();
      W.particles.burst(P.pos.x, P.pos.y + 0.1, P.pos.z, 6, { color: 0xffffff, speed: 2.5, up: 1.5, life: 0.4, size: 1.3, grav: 0.2 });
    } else if (P.jumps < 2) {
      P.vel.y = 10.6 * P.stats.jump; P.jumps = 2; P.jumpBuf = 0; P.padRise = false;
      A.startFlip(); A.squash(-0.2); G.audio.doubleJump();
      W.particles.burst(P.pos.x, P.pos.y + 0.5, P.pos.z, 12, { speed: 3.5, up: 2, life: 0.6, size: 0.9, grav: 0.3 });
    }
  }
  // cute hop-dash
  if (ctl.dash && P.dashCd <= 0 && !(P.airDash && !P.grounded)) {
    let dx = mx, dz = mz; if (ml < 0.1) { dx = Math.sin(P.facing); dz = Math.cos(P.facing); }
    const dl = Math.hypot(dx, dz) || 1;
    P.vel.x = dx / dl * 17; P.vel.z = dz / dl * 17; P.vel.y = Math.max(P.vel.y, P.grounded ? 5 : 3.5);
    if (!P.grounded) P.airDash = true; P.grounded = null; P.dashT = 0.24; P.dashCd = 0.9 * P.stats.dash;
    A.squash(0.2); G.audio.dash();
    W.particles.burst(P.pos.x, P.pos.y + 0.4, P.pos.z, 10, { color: 0xbfe9ff, speed: 3, up: 1, life: 0.4, grav: 0 });
  }
  // gravity (lighter while holding jump = higher jump)
  let g = 38;
  if (P.vel.y > 0) g = P.padRise ? 30 : (input.held ? 27 : 52);
  P.vel.y = Math.max(-26, P.vel.y - g * dt);
  // ride moving / spinning platforms
  const gp = P.grounded;
  if (gp) {
    P.pos.x += gp.dx || 0; P.pos.y += gp.dy || 0; P.pos.z += gp.dz || 0;
    if (gp.dRy) {
      const ox = P.pos.x - gp.x, oz = P.pos.z - gp.z, c = Math.cos(gp.dRy), s = Math.sin(gp.dRy);
      P.pos.x = gp.x + ox * c + oz * s; P.pos.z = gp.z - ox * s + oz * c; P.facing += gp.dRy;
    }
  }
  const prevY = P.pos.y, px0 = P.pos.x, pz0 = P.pos.z;
  P.pos.addScaledVector(P.vel, dt);
  // collisions
  const was = P.grounded; P.grounded = null;
  let best = null, bestTop = -1e9;
  for (const p of W.platforms) {
    if (p.gone) continue;
    let lx = P.pos.x - p.x, lz = P.pos.z - p.z;
    if (p.type === 'box') { const c = Math.cos(p.ry), s = Math.sin(p.ry); const tx = lx * c - lz * s; lz = lx * s + lz * c; lx = tx; }
    const top = p.y;
    const inside = p.type === 'box' ? (Math.abs(lx) < p.hw + 0.22 && Math.abs(lz) < p.hd + 0.22) : (lx * lx + lz * lz < (p.r + 0.22) * (p.r + 0.22));
    const stick = was === p ? 0.4 : 0;
    if (inside && P.vel.y <= 0.01 && prevY >= top - 0.08 - stick && P.pos.y <= top + stick && top > bestTop) { best = p; bestTop = top; }
    if (p.solid && p.type === 'cyl' && P.pos.y < top - 0.35 && P.pos.y > top - p.h) {
      const rr = p.r + 0.35, d = Math.hypot(lx, lz);
      const pd = Math.hypot(px0 - p.x, pz0 - p.z);
      if (d < rr && pd >= rr - 0.3 && d > 0.001) {
        P.pos.x = p.x + lx / d * rr; P.pos.z = p.z + lz / d * rr;
        const nx = lx / d, nz = lz / d, vn = P.vel.x * nx + P.vel.z * nz;
        if (vn < 0) { P.vel.x -= vn * nx; P.vel.z -= vn * nz; }
      }
    }
  }
  if (best) {
    P.pos.y = bestTop;
    if (best.kind === 'pad') {
      P.vel.y = best.bounce * P.stats.pad; P.padRise = true; P.jumps = 1; P.airDash = false; best.sq = 0.5;
      A.squash(0.35); later(() => A.squash(-0.3), 70);
      G.audio.boing(); floater(t('boing'), tmpV.set(P.pos.x, P.pos.y + 2, P.pos.z), '#ff7fb5');
      W.particles.burst(P.pos.x, P.pos.y, P.pos.z, 14, { speed: 4, up: 4, life: 0.8 });
    } else {
      if (!was) {
        const impact = Math.min(1, Math.max(0.15, -P.vel.y / 22));
        A.squash(0.32 * impact);
        if (impact > 0.4) W.particles.burst(P.pos.x, P.pos.y + 0.05, P.pos.z, 6, { color: 0xffffff, speed: 2.5, up: 1.2, life: 0.35, size: 1.2, grav: 0.2 });
      }
      P.grounded = best; P.vel.y = 0; P.jumps = 0; P.coyote = 0.11; P.padRise = false; P.airDash = false;
      if (best.kind === 'crumble' && !best.state) { best.state = 1; best.timer = 0.6; G.audio.crumble(); }
    }
  }
  // boost pads
  if (P.grounded) for (const b of W.boosts) {
    const lx0 = P.pos.x - b.x, lz0 = P.pos.z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry);
    const lx = lx0 * c - lz0 * s, lz = lx0 * s + lz0 * c;
    if (Math.abs(lx) < b.hw && Math.abs(lz) < b.hd && Math.abs(P.pos.y - b.y) < 0.5 && P.boostT < 0.8) {
      P.boostT = 1.3; P.vel.x = b.dx * 18; P.vel.z = b.dz * 18; P.dashT = 0.3; P.facing = Math.atan2(b.dx, b.dz);
      G.audio.dash(); G.audio.tone(600, 0.3, { type: 'square', vol: 0.06, slide: 2 });
      W.particles.burst(P.pos.x, P.pos.y + 0.3, P.pos.z, 14, { color: 0x7fe0ff, speed: 3, up: 2, life: 0.5 });
    }
  }
  // fell off the world
  if (P.pos.y < W.killY) {
    if (W.waterY !== undefined) { G.audio.splash(); W.particles.burst(P.pos.x, W.waterY + 0.2, P.pos.z, 20, { color: 0xffffff, speed: 3, up: 7, life: 0.8 }); }
    else G.audio.fall();
    damage(true);
    if (G.state !== 'playing') return;
  }
  // critters: jump on them to pop, touch from the side = gentle bonk
  for (const c of W.critters) {
    if (!c.alive) continue;
    const dx = P.pos.x - c.x, dz = P.pos.z - c.z, d = Math.hypot(dx, dz);
    if (d > 1.05) continue;
    const rel = P.pos.y - c.y;
    if (rel < -0.6 || rel > 1.25) continue;
    if (P.vel.y < 0 && rel > 0.45) {
      c.alive = false; c.popT = 0.25; R.pops++;
      P.vel.y = 14 * P.stats.jump; P.jumps = 1; P.padRise = true; P.airDash = false; A.squash(-0.3);
      G.audio.pop(); G.audio.boing();
      W.particles.burst(c.x, c.y + 0.6, c.z, 30, { speed: 6, up: 7, life: 1.2 });
      addCoins(5, tmpV.set(c.x, c.y + 1.5, c.z));
      floater('+5', tmpV.set(c.x, c.y + 1.8, c.z), '#ffd23f');
    } else if (P.inv <= 0) {
      P.vel.x = (dx / (d || 1)) * 9; P.vel.z = (dz / (d || 1)) * 9; P.vel.y = 8; P.grounded = null; P.dashT = 0.25;
      damage(false);
      if (G.state !== 'playing') return;
    }
  }
  // coins (+ magnet)
  const magR = fever ? 6.5 : (P.stats.magnet > 1 ? 2.8 : 0);
  const cx = P.pos.x, cy = P.pos.y + 0.8, cz = P.pos.z;
  for (const c of W.coins) {
    if (c.taken) continue;
    let dx = cx - c.x, dy = cy - c.y, dz = cz - c.z;
    let d2 = dx * dx + dy * dy + dz * dz;
    if (magR > 0 && d2 < magR * magR) {
      const d = Math.sqrt(d2), step = Math.min(d, dt * 16);
      c.x += dx / d * step; c.y += dy / d * step; c.z += dz / d * step;
      dx = cx - c.x; dy = cy - c.y; dz = cz - c.z; d2 = dx * dx + dy * dy + dz * dz;
    }
    if (d2 < 1.1) { c.taken = true; c.t = 0; collectCoin(); }
  }
  // big stars
  for (const s of W.stars) {
    if (s.taken) continue;
    const dx = cx - s.x, dy = cy - s.g.position.y, dz = cz - s.z;
    if (dx * dx + dy * dy + dz * dz < 2.6) {
      s.taken = true; R.stars[s.idx] = true; renderHudStars();
      G.audio.star(); banner(t('bigStar'));
      W.particles.burst(s.x, s.g.position.y, s.z, 40, { speed: 7, up: 6, life: 1.5 });
    }
  }
  // checkpoints
  for (const cp of W.checkpoints) {
    if (cp.active) continue;
    if (Math.hypot(P.pos.x - cp.x, P.pos.z - cp.z) < 2.2 && Math.abs(P.pos.y - cp.y) < 3) {
      cp.active = true; cp.flag.material = cp.flag.material.clone(); cp.flag.material.color.set(0xff5fa2);
      R.cp = { x: cp.x, y: cp.y, z: cp.z, h: cp.h };
      G.audio.checkpoint(); banner(t('checkpoint'));
      W.particles.burst(cp.x, cp.y + 2.6, cp.z, 30, { speed: 5, up: 6, life: 1.2 });
      if (R.hearts < R.maxHearts) { R.hearts++; renderHearts(); }
    }
  }
  // goal
  const goal = W.goal;
  if (goal && Math.hypot(P.pos.x - goal.x, P.pos.z - goal.z) < 2.8 && Math.abs(P.pos.y - goal.y) < 3.5) stageClear();

  // animation
  const hs = Math.hypot(P.vel.x, P.vel.z);
  A.root.position.copy(P.pos);
  A.root.rotation.y = P.facing;
  A.root.visible = !(P.inv > 0 && Math.floor(P.inv * 12) % 2 === 0);
  A.update(dt, { speed01: Math.min(1, hs / 7.2), grounded: !!P.grounded, vy: P.vel.y });
  P.aura.visible = fever; if (fever) { P.aura.position.set(P.pos.x, P.pos.y + 0.8, P.pos.z); P.aura.material.color.setHSL((performance.now() / 600) % 1, 0.9, 0.7); }
  // blob shadow on the ground below
  let gy = -1e9;
  for (const p of W.platforms) {
    if (p.gone || p.y > P.pos.y + 0.05) continue;
    let lx = P.pos.x - p.x, lz = P.pos.z - p.z;
    if (p.type === 'box') { const c = Math.cos(p.ry), s = Math.sin(p.ry); const tx = lx * c - lz * s; lz = lx * s + lz * c; lx = tx; }
    const inside = p.type === 'box' ? (Math.abs(lx) < p.hw && Math.abs(lz) < p.hd) : (lx * lx + lz * lz < p.r * p.r);
    if (inside && p.y > gy) gy = p.y;
  }
  P.shadow.visible = gy > -1e8;
  if (P.shadow.visible) { const h = P.pos.y - gy; P.shadow.position.set(P.pos.x, gy + 0.03, P.pos.z); P.shadow.scale.setScalar(Math.max(0.35, 1 - h * 0.08)); }
  // fever
  if (R.feverT > 0) { R.feverT -= dt; if (R.feverT <= 0) { R.fever = 0; document.body.classList.remove('fever'); } }
  else R.fever = Math.max(0, R.fever - dt * 0.05);
  $('fever').firstChild.style.width = (R.feverT > 0 ? (R.feverT / 8) * 100 : R.fever * 100) + '%';
}

function collectCoin() {
  const R = G.run, now = R.time;
  R.combo = now - R.lastCoin < 0.7 ? R.combo + 1 : 0; R.lastCoin = now;
  G.audio.coin(R.combo);
  addCoins(1);
  if (R.feverT <= 0) {
    R.fever += 0.045;
    if (R.fever >= 1) { R.fever = 1; R.feverT = 8; document.body.classList.add('fever'); banner(t('fever')); G.audio.fever(); }
  }
}
function addCoins(n) {
  const R = G.run;
  R.coins += n; R.value += n * (R.feverT > 0 ? 2 : 1);
  $('hCoins').textContent = String(R.value);
}
function damage(fell) {
  const P = G.player, R = G.run;
  if (!fell && P.inv > 0) return;
  R.hearts--; renderHearts(R.hearts);
  if (!fell) { G.audio.hurt(); P.A.squash(0.3); }
  P.inv = 1.6;
  if (R.hearts <= 0) { fail(); return; }
  if (fell) respawn();
}
function respawn() {
  const P = G.player, R = G.run;
  P.pos.set(R.cp.x, R.cp.y + 0.5, R.cp.z); P.vel.set(0, 0, 0); P.grounded = null; P.jumps = 0; P.inv = 1.6;
  G.cam.yaw = R.cp.h; G.cam.drag = 0;
  G.cam.pos.set(P.pos.x - Math.sin(R.cp.h) * 10, P.pos.y + 6, P.pos.z + Math.cos(R.cp.h) * 10);
}
function fail() {
  G.state = 'fail'; input.active = false; input.reset();
  show('hud', 'scrFail');
  document.body.classList.remove('fever');
  const b = $('fAd'); b.disabled = false; b.firstChild.textContent = t('adRevive');
}
// rewarded #3: continue at the checkpoint with full hearts
$('fAd').addEventListener('click', async () => {
  if (G.adBusy || G.state !== 'fail') return;
  const b = $('fAd'); G.adBusy = 'revive'; b.disabled = true; b.firstChild.textContent = t('adLoading');
  const r = await playRewarded(AD_IDS.revive);
  G.adBusy = false;
  if (r.earned && G.state === 'fail') {
    G.run.hearts = G.run.maxHearts; renderHearts(); respawn();
    G.state = 'playing'; input.active = true; show('hud'); toast(t('adOkRevive'));
  } else { toast(r.error ? t('adNone') : t('adSkipped')); b.disabled = false; b.firstChild.textContent = t('adRevive'); }
});
$('fRetry').addEventListener('click', () => { G.audio.click(); startStage(G.stageIdx); });
$('fMenu').addEventListener('click', () => { G.audio.click(); openMenu(); });

function openPause() { if (G.state !== 'playing') return; G.state = 'pausemenu'; input.reset(); show('hud', 'scrPause'); persist(); }
function closePause() { if (G.state !== 'pausemenu') return; G.state = 'playing'; show('hud'); }
$('bPause').addEventListener('click', () => { G.audio.click(); openPause(); });
$('pResume').addEventListener('click', () => { G.audio.click(); closePause(); });
$('pRestart').addEventListener('click', () => { G.audio.click(); startStage(G.stageIdx); });
$('pMenu').addEventListener('click', () => { G.audio.click(); openMenu(); });

// ------------------------------------------------------------------ stage clear
function stageClear() {
  const R = G.run, W = G.world, P = G.player;
  if (R.done) return;
  R.done = true; G.state = 'clear'; input.active = false; input.reset();
  document.body.classList.remove('fever');
  const def = W.def;
  const earned = Math.round(R.value * P.stats.coins);
  R.earned = earned;
  const nStars = R.stars.filter(Boolean).length;
  const score = R.value * 10 + nStars * 1000 + R.pops * 100 + Math.max(0, Math.round((def.par - R.time) * 25)) + R.hearts * 200;
  R.score = score;
  const S = G.save;
  S.coins += earned;
  let newBest = false;
  if (G.remix) { if (score > S.remixBest) { S.remixBest = score; newBest = true; } }
  else {
    const rec = S.stages[def.id] || (S.stages[def.id] = { best: 0, stars: [false, false, false], time: 0, cleared: false });
    if (score > rec.best) { rec.best = score; newBest = true; }
    rec.stars = rec.stars.map((s, i) => s || R.stars[i]);
    if (!rec.time || R.time < rec.time) rec.time = Math.round(R.time * 10) / 10;
    rec.cleared = true;
    S.unlocked = Math.max(S.unlocked, Math.min(STAGES.length, G.stageIdx + 2));
  }
  persist(); syncScore();
  G.audio.fanfare();
  W.particles.burst(P.pos.x, P.pos.y + 2, P.pos.z, 120, { speed: 8, up: 10, life: 2.2 });
  later(() => { if (G.world === W) W.particles.burst(P.pos.x, P.pos.y + 3, P.pos.z, 80, { speed: 7, up: 9, life: 2 }); }, 600);
  later(() => {
    if (G.state !== 'clear' || G.world !== W) return;
    show('hud', 'scrClear');
    $('cCoins').textContent = String(earned); $('cTime').textContent = fmtTime(R.time); $('cPops').textContent = String(R.pops); $('cScore').textContent = String(score);
    $('cBest').classList.toggle('on', newBest);
    const sv = $('cStars'); sv.innerHTML = R.stars.map((s) => SVG_STAR.replace('<svg', '<svg class="' + (s ? 'on' : '') + '"')).join('');
    [...sv.children].forEach((el, i) => later(() => { el.classList.add('show'); if (el.classList.contains('on')) G.audio.tone(880 + i * 220, 0.2, { type: 'triangle', vol: 0.15 }); }, 250 + i * 280));
    const last = !G.remix && G.stageIdx >= STAGES.length - 1;
    $('cNext').firstChild.textContent = G.remix ? t('replay') : last ? t('menu') : t('next');
    const ad = $('cAd'); ad.disabled = earned <= 0; ad.style.display = earned > 0 ? '' : 'none'; ad.firstChild.textContent = t('adDouble');
    if (last) toast(t('allClear'));
  }, 1400);
}
// rewarded #2: double the coins earned in this stage
$('cAd').addEventListener('click', async () => {
  const R = G.run;
  if (G.adBusy || R.doubled || G.state !== 'clear') return;
  const b = $('cAd'); G.adBusy = 'double'; b.disabled = true; b.firstChild.textContent = t('adLoading');
  const r = await playRewarded(AD_IDS.doubleCoins);
  G.adBusy = false;
  if (r.earned && !R.doubled) {
    R.doubled = true; G.save.coins += R.earned; persist();
    $('cCoins').textContent = String(R.earned * 2); G.audio.buy(); toast(t('adOkDouble', { n: R.earned }));
    b.style.display = 'none';
  } else { toast(r.error ? t('adNone') : t('adSkipped')); b.disabled = false; b.firstChild.textContent = t('adDouble'); }
});
// interstitials only at this natural break: leaving the stage clear screen
$('cNext').addEventListener('click', async () => {
  if (G.adBusy) return;
  G.audio.click();
  await maybeInterstitial();
  if (G.remix) startStage('remix');
  else if (G.stageIdx >= STAGES.length - 1) openMenu();
  else startStage(G.stageIdx + 1);
});
$('cReplay').addEventListener('click', async () => { if (G.adBusy) return; G.audio.click(); await maybeInterstitial(); startStage(G.stageIdx); });
$('cMenu').addEventListener('click', async () => { if (G.adBusy) return; G.audio.click(); await maybeInterstitial(); openMenu(); });

// ------------------------------------------------------------------ camera
function updateGameCamera(dt) {
  const P = G.player, W = G.world, C = G.cam;
  // follow the stage path so the camera is always behind the action
  const path = W.path;
  let bi = C.pathI, bd = 1e9;
  for (let i = Math.max(0, C.pathI - 3); i < Math.min(path.length, C.pathI + 4); i++) { const d = Math.hypot(path[i].x - P.pos.x, path[i].z - P.pos.z); if (d < bd) { bd = d; bi = i; } }
  C.pathI = bi;
  const a = path[bi], b = path[Math.min(path.length - 1, bi + 1)];
  let target = a.h;
  if (b !== a) target = Math.atan2(b.x - a.x, -(b.z - a.z));
  const drag = input.takeCam();
  if (drag) { C.drag += drag * 0.006; C.dragIdle = 0; } else C.dragIdle += dt;
  if (C.dragIdle > 2.5) C.drag *= Math.pow(0.4, dt);
  let d = target + C.drag - C.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  C.yaw += d * Math.min(1, dt * (drag ? 10 : 1.4));
  const portrait = camera.aspect < 0.9;
  const dist = portrait ? 12.5 : 10.5, hgt = portrait ? 7.4 : 6.4;
  C.lookY += (P.pos.y - C.lookY) * Math.min(1, dt * (P.pos.y < C.lookY - 2 ? 6 : 3));
  const fx = Math.sin(C.yaw), fz = -Math.cos(C.yaw);
  tmpV.set(P.pos.x - fx * dist, C.lookY + hgt, P.pos.z - fz * dist);
  C.pos.lerp(tmpV, 1 - Math.exp(-dt * 7));
  camera.position.copy(C.pos);
  C.look.set(P.pos.x + fx * 2.5, C.lookY + 1.3, P.pos.z + fz * 2.5);
  camera.lookAt(C.look);
}

// ------------------------------------------------------------------ main loop
let lastTs = null, showT = 0;
G.frames = 0;
function frame(ts) {
  G.frames++;
  if (lastTs === null) lastTs = ts;
  const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
  lastTs = ts;
  try { step(dt); } catch (e) { yt.logError('frame failed', e); }
  raf(frame);
}
function step(dt) {
  showT += dt;
  G.audio.update();
  const inGame = ['playing', 'pausemenu', 'clear', 'fail', 'adbreak'].includes(G.state) && G.world;
  if (inGame) {
    const W = G.world;
    if (G.state === 'playing') {
      G.run.time += dt;
      W.update(dt);
      updatePlayer(dt);
      $('hTime').textContent = fmtTime(G.run.time);
    } else if (G.state === 'clear') {
      W.update(dt);
      const P = G.player;
      P.A.update(dt, { speed01: 0, grounded: true, vy: 0, dance: true });
      P.facing += (G.cam.yaw + Math.PI - P.facing) * Math.min(1, dt * 3);
      P.A.root.rotation.y = P.facing; P.A.root.visible = true;
      G.cam.yaw += dt * 0.25;
    }
    if (G.state !== 'pausemenu' && G.state !== 'adbreak') W.particles.update(dt);
    if (G.state === 'playing' || G.state === 'clear' || G.state === 'fail') updateGameCamera(dt);
    W.sky.position.copy(camera.position);
    W.sunSpr.position.set(camera.position.x + 80, camera.position.y + 90, camera.position.z - 160);
    updateFloaters(dt);
    renderer.render(W.scene, camera);
  } else {
    // menus: cute animal on its little island
    showcase.update(showT);
    if (menuAnimal) {
      const dance = G.state === 'menu' && Math.sin(showT * 0.8) > 0.6;
      menuAnimal.update(dt, { speed01: 0, grounded: true, vy: 0, dance });
      menuAnimal.root.rotation.y = Math.sin(showT * 0.7) * 0.35;
    }
    const portrait = camera.aspect < 0.9;
    const sway = Math.sin(showT * 0.15) * 0.5;
    if (G.state === 'animals') { if (portrait) { camera.position.set(0, 2.2, 8.4); camera.lookAt(0, 0.2, 0); } else { camera.position.set(1.7, 1.6, 6.0); camera.lookAt(1.7, 1.1, 0); } }
    else if (portrait) { camera.position.set(sway, 2.4, 10.5); camera.lookAt(0, 1.2, 0); }
    else { camera.position.set(-2.3 + sway, 1.9, 7.0); camera.lookAt(-2.3, 1.0, 0); }
    showcase.sky.position.copy(camera.position);
    renderer.render(showcase.scene, camera);
  }
  if (G.state === 'animals') refreshAdButton();
}

G.api = { startStage, openMenu, openAnimals };
// ------------------------------------------------------------------ YouTube lifecycle
yt.initSystem({
  onAudio: (on) => G.audio.setEnabled(on),
  onPause: () => { setPaused(true); G.audio.setPaused(true); input.reset(); if (G.state === 'playing') openPause(); persist(); },
  onResume: () => { lastTs = null; setPaused(false); G.audio.setPaused(false); },
});
G.audio.setEnabled(yt.isAudioEnabled());

async function boot() {
  setMenuAnimal('mochi');
  renderer.render(showcase.scene, camera);          // first frame (loading screen over the scene)
  yt.firstFrameReady();
  const raw = await yt.loadSave();                   // nothing is ever saved before this resolves
  G.save = parseSave(raw);
  if (!yt.cloudSaveOk()) later(() => toast(t('saveWarn')), 600);
  setLanguage(await yt.getLanguage());
  applyTexts();
  setMenuAnimal(G.save.sel);
  openMenu();
  raf(frame);
  raf(() => { yt.gameReady(); syncScore(); });        // the title screen is now interactive
}
boot().catch((e) => { yt.logError('boot failed', e); openMenu(); raf(frame); yt.gameReady(); });
