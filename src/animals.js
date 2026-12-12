// ============================================================================
// animals.js — 7 procedural cartoon animals (no model files). Every species has
// its own silhouette: chibi head, chubby body, stubby paws, glossy blinking eyes,
// rosy cheeks, bouncy ears and a wagging tail. Animated with squash & stretch.
// ============================================================================
import * as THREE from 'three';

const GRAD = (() => {
  const d = new Uint8Array([110, 190, 255]);
  const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
})();
const matCache = new Map();
export function toon(color, extra) {
  const k = color + '|' + (extra ? JSON.stringify(extra) : '');
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: GRAD }, extra || {})); matCache.set(k, m); }
  return m;
}
const basicCache = new Map();
export function basic(color) {
  let m = basicCache.get(color);
  if (!m) { m = new THREE.MeshBasicMaterial({ color }); basicCache.set(color, m); }
  return m;
}
export const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x40283f, side: THREE.BackSide });
export const SPH = new THREE.SphereGeometry(1, 22, 14);
const SPH_LO = new THREE.SphereGeometry(1, 12, 8);
export const CONE = new THREE.ConeGeometry(1, 1, 18);
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const SMILE = new THREE.TorusGeometry(1, 0.22, 6, 16, Math.PI);

let detailGeo = null;
export function setDetail(geo) { detailGeo = geo; }
// mesh helper: unit geometry scaled; optional cartoon outline (inverted hull)
export function part(parent, color, s, p, opt = {}) {
  const geo = opt.geo || detailGeo || SPH;
  const m = new THREE.Mesh(geo, opt.mat || toon(color));
  m.scale.set(s[0], s[1], s[2]);
  m.position.set(p[0], p[1], p[2]);
  if (opt.rot) m.rotation.set(opt.rot[0], opt.rot[1], opt.rot[2]);
  if (opt.outline !== false) {
    const o = new THREE.Mesh(geo, OUTLINE);
    const k = opt.ow || 0.07;
    o.scale.set(1 + k / Math.max(0.05, s[0]) * 0.18, 1 + k / Math.max(0.05, s[1]) * 0.18, 1 + k / Math.max(0.05, s[2]) * 0.18);
    m.add(o);
  }
  parent.add(m);
  return m;
}
function grp(parent, p, r) {
  const g = new THREE.Group();
  g.position.set(p[0], p[1], p[2]);
  if (r) g.rotation.set(r[0], r[1], r[2]);
  parent.add(g);
  return g;
}
// glossy cartoon eye with two white highlights; returns the group (scale.y used for blinking)
export function eye(parent, x, y, z, size = 1, dark = 0x241a2c) {
  const g = grp(parent, [x, y, z], [0, x * 1.1, 0]);
  part(g, dark, [0.085 * size, 0.112 * size, 0.06 * size], [0, 0, 0], { mat: toon(dark, { emissive: 0x0d0812 }), ow: 0.03 });
  part(g, 0, [0.034 * size, 0.034 * size, 0.02 * size], [0.025 * size, 0.042 * size, 0.05 * size], { mat: basic(0xffffff), outline: false, geo: SPH_LO });
  part(g, 0, [0.016 * size, 0.016 * size, 0.01 * size], [-0.024 * size, -0.036 * size, 0.054 * size], { mat: basic(0xffffff), outline: false, geo: SPH_LO });
  return g;
}
function smile(parent, x, y, z, r, color = 0x40283f) {
  const m = new THREE.Mesh(SMILE, basic(color));
  m.scale.setScalar(r);
  m.position.set(x, y, z);
  m.rotation.set(-0.25, 0, Math.PI);
  parent.add(m);
  return m;
}

export function buildAnimal(def) {
  const c = def.colors, sp = def.species;
  const root = new THREE.Group();
  const rig = grp(root, [0, 0, 0]);          // squash & stretch from the feet
  const spin = grp(rig, [0, 0.62, 0]);       // somersault around the belly
  const inner = grp(spin, [0, -0.62, 0]);    // parts are authored in "feet at y=0" space
  const A = { root, rig, spin, inner, ears: [], eyes: [], legs: [], arms: [], tail: null, head: null, earMode: 'stiff', tailMode: 'wag' };
  const isFrog = sp === 'frog', isPanda = sp === 'panda';

  // ---- body
  const bodyCol = c.body;
  part(inner, bodyCol, [0.43, 0.4, 0.39], [0, 0.5, 0]);
  part(inner, c.belly, [0.3, 0.28, 0.2], [0, 0.46, 0.235], { outline: false });
  if (isPanda) part(inner, c.accent, [0.445, 0.16, 0.4], [0, 0.72, -0.01], { outline: false }); // black shoulders band
  if (sp === 'cat') for (let i = 0; i < 3; i++) part(inner, c.accent, [0.2 - i * 0.03, 0.045, 0.12], [0, 0.72 - i * 0.14, -0.33 + i * 0.02], { rot: [0.5 + i * 0.25, 0, 0], outline: false });

  // ---- legs (pivot at hip) and stubby feet
  for (const sx of [-1, 1]) {
    const leg = grp(inner, [0.18 * sx, 0.22, 0.02]);
    const fw = isFrog ? 0.2 : 0.15;
    part(leg, c.feet, [fw, 0.11, isFrog ? 0.24 : 0.2], [0, -0.12, 0.07]);
    if (!isFrog && !isPanda && sp !== 'fox') part(leg, c.inner, [0.07, 0.04, 0.03], [0, -0.11, 0.26], { outline: false, mat: toon(0xffb3c3) });
    A.legs.push(leg);
  }
  // ---- arms (pivot at shoulder) with round paws
  for (const sx of [-1, 1]) {
    const arm = grp(inner, [0.37 * sx, 0.62, 0.06], [0, 0, 0.5 * sx]);
    part(arm, isPanda ? c.accent : (sp === 'fox' ? c.accent : bodyCol), [0.11, 0.17, 0.11], [0, -0.12, 0]);
    A.arms.push(arm);
  }

  // ---- head
  const head = grp(inner, [0, 1.1, 0.02]);
  A.head = head;
  if (isFrog) part(head, bodyCol, [0.6, 0.44, 0.5], [0, -0.04, 0]);
  else part(head, bodyCol, [0.56, 0.5, 0.52], [0, 0, 0]);

  // species faces
  if (isFrog) {
    for (const sx of [-1, 1]) {
      const bulb = part(head, 0xffffff, [0.17, 0.17, 0.16], [0.25 * sx, 0.34, 0.16]);
      part(head, bodyCol, [0.19, 0.12, 0.18], [0.25 * sx, 0.26, 0.13], { outline: false });
      A.eyes.push(eye(head, 0.25 * sx, 0.36, 0.29, 1.05));
      void bulb;
    }
    smile(head, 0, -0.06, 0.47, 0.2);
    for (const sx of [-1, 1]) part(head, 0xff9fb0, [0.1, 0.06, 0.04], [0.37 * sx, -0.06, 0.34], { outline: false, rot: [0, 0.7 * sx, 0] });
    for (const sx of [-1, 1]) part(head, 0x3a5a2a, [0.018, 0.012, 0.01], [0.06 * sx, 0.08, 0.49], { outline: false, mat: basic(0x3a5a2a) });
  } else {
    if (isPanda) for (const sx of [-1, 1]) part(head, c.accent, [0.15, 0.18, 0.07], [0.2 * sx, 0.01, 0.455], { rot: [0, 0.35 * sx, -0.55 * sx], outline: false });
    if (sp === 'puppy') part(head, c.accent, [0.15, 0.15, 0.07], [0.21, 0.07, 0.43], { rot: [0, 0.4, 0], outline: false });
    if (sp === 'fox') for (const sx of [-1, 1]) part(head, 0xffffff, [0.22, 0.17, 0.2], [0.17 * sx, -0.18, 0.34], { outline: false });
    for (const sx of [-1, 1]) A.eyes.push(eye(head, 0.2 * sx, 0.05, 0.465, isPanda ? 1.05 : 1, 0x241a2c));
    // muzzle / snout
    const snoutCol = (sp === 'bear') ? c.belly : (sp === 'cat' || sp === 'bunny' || sp === 'puppy' || isPanda || sp === 'fox') ? 0xffffff : c.belly;
    if (sp === 'fox') part(head, 0xffffff, [0.15, 0.11, 0.17], [0, -0.13, 0.47]);
    else if (sp === 'bear') part(head, snoutCol, [0.19, 0.14, 0.13], [0, -0.14, 0.46]);
    else part(head, snoutCol, [0.17, 0.11, 0.1], [0, -0.14, 0.47], { outline: false });
    const noseZ = sp === 'fox' ? 0.64 : sp === 'bear' ? 0.59 : 0.565;
    part(head, c.nose, [sp === 'bear' ? 0.07 : 0.05, sp === 'bear' ? 0.05 : 0.035, 0.035], [0, -0.09, noseZ], { mat: toon(c.nose, { emissive: 0x100808 }), ow: 0.02 });
    smile(head, -0.035, -0.19, noseZ - 0.04, 0.035);
    smile(head, 0.035, -0.19, noseZ - 0.04, 0.035);
    if (sp === 'puppy') part(head, 0xff7f96, [0.045, 0.06, 0.03], [0, -0.25, noseZ - 0.06], { outline: false, rot: [0.3, 0, 0] });
    // cheeks
    for (const sx of [-1, 1]) part(head, 0xff8fa8, [0.085, 0.055, 0.035], [0.32 * sx, -0.12, 0.39], { outline: false, rot: [0, 0.65 * sx, 0], mat: toon(0xff94ad, { transparent: true, opacity: 0.85 }) });
    // whiskers
    if (sp === 'cat' || sp === 'fox' || sp === 'bunny') for (const sx of [-1, 1]) for (const k of [-1, 1]) {
      const w = new THREE.Mesh(CYL, basic(0x40283f));
      w.scale.set(0.007, 0.22, 0.007);
      w.position.set(0.24 * sx, -0.13 + k * 0.03, 0.46);
      w.rotation.set(0, 0, Math.PI / 2 + k * 0.15 * sx);
      head.add(w);
    }
  }

  // ---- ears (pivot groups so they can bounce)
  const earPair = (fn) => { for (const sx of [-1, 1]) A.ears.push(fn(sx)); };
  if (sp === 'cat' || sp === 'fox') {
    const big = sp === 'fox';
    earPair((sx) => {
      const g = grp(head, [0.29 * sx, 0.36, -0.02], [0, 0, -0.38 * sx]);
      part(g, bodyCol, big ? [0.19, 0.38, 0.11] : [0.16, 0.27, 0.1], [0, big ? 0.15 : 0.1, 0], { geo: CONE });
      part(g, big ? c.accent : c.inner, big ? [0.11, 0.24, 0.05] : [0.1, 0.17, 0.05], [0, big ? 0.13 : 0.08, 0.06], { geo: CONE, outline: false });
      return g;
    });
  } else if (sp === 'bunny') {
    A.earMode = 'floppy';
    earPair((sx) => {
      const g = grp(head, [0.17 * sx, 0.38, -0.04], [0, 0, -0.12 * sx]);
      part(g, bodyCol, [0.12, 0.38, 0.08], [0, 0.32, 0]);
      part(g, c.inner, [0.07, 0.28, 0.04], [0, 0.32, 0.055], { outline: false });
      return g;
    });
  } else if (sp === 'bear' || sp === 'panda') {
    earPair((sx) => {
      const g = grp(head, [0.37 * sx, 0.34, -0.03]);
      part(g, isPanda ? c.accent : bodyCol, [0.15, 0.15, 0.08], [0, 0, 0]);
      part(g, c.inner, [0.08, 0.08, 0.04], [0, 0, 0.055], { outline: false });
      return g;
    });
  } else if (sp === 'puppy') {
    A.earMode = 'floppy';
    earPair((sx) => {
      const g = grp(head, [0.42 * sx, 0.22, 0], [0, 0, 0.25 * sx]);
      part(g, c.accent, [0.13, 0.27, 0.08], [0.02 * sx, -0.17, 0]);
      return g;
    });
  }

  // ---- tails
  if (sp === 'cat') {
    A.tailMode = 'swish';
    const g = grp(inner, [0, 0.32, -0.36]);
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 18, Math.PI * 1.4), toon(bodyCol));
    t1.rotation.set(0, Math.PI / 2, 0.4); t1.position.set(0, 0.2, -0.12);
    const o = new THREE.Mesh(t1.geometry, OUTLINE); o.scale.setScalar(1.12); t1.add(o);
    g.add(t1); A.tail = g;
  } else if (sp === 'bunny' || sp === 'bear' || isPanda) {
    A.tailMode = 'bob';
    const g = grp(inner, [0, 0.38, -0.38]);
    part(g, sp === 'bunny' ? 0xffffff : (isPanda ? c.body : bodyCol), sp === 'bunny' ? [0.13, 0.13, 0.13] : [0.08, 0.08, 0.08], [0, 0, 0]);
    A.tail = g;
  } else if (sp === 'puppy') {
    A.tailMode = 'wagfast';
    const g = grp(inner, [0, 0.45, -0.34], [-0.7, 0, 0]);
    part(g, c.body, [0.07, 0.19, 0.07], [0, 0.16, 0]);
    part(g, c.accent, [0.065, 0.07, 0.065], [0, 0.32, 0], { outline: false });
    A.tail = g;
  } else if (sp === 'fox') {
    A.tailMode = 'swish';
    const g = grp(inner, [0, 0.33, -0.33], [-0.9, 0, 0]);
    part(g, bodyCol, [0.2, 0.36, 0.2], [0, 0.3, 0]);
    part(g, 0xffffff, [0.14, 0.15, 0.14], [0, 0.6, 0]);
    A.tail = g;
  } else if (isFrog) {
    A.tailMode = 'none';
  }

  // ---- animation state
  const S = { t: Math.random() * 10, phase: 0, sq: 0, sqv: 0, blink: 2 + Math.random() * 2, blinkT: 0, earV: 0, ear: 0, flip: 0, flipping: false };
  A.squash = (amount) => { S.sq = amount; S.sqv = 0; };
  A.startFlip = () => { S.flipping = true; S.flip = 0; };
  // st: { speed01, grounded, vy, dance, wave, dt }
  A.update = (dt, st) => {
    S.t += dt;
    const sp01 = st.speed01 || 0;
    // squash spring
    S.sqv += (-170 * S.sq - 11 * S.sqv) * dt; S.sq += S.sqv * dt;
    const q = Math.max(-0.35, Math.min(0.35, S.sq));
    rig.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6);
    // somersault for the double jump
    if (S.flipping) { S.flip += dt * 2.6; if (S.flip >= 1) { S.flip = 0; S.flipping = false; } }
    spin.rotation.x = S.flipping ? S.flip * Math.PI * 2 : 0;
    // walk / run cycle
    let bob = 0;
    if (st.grounded && sp01 > 0.05) {
      S.phase += dt * (7 + 9 * sp01);
      const s = Math.sin(S.phase);
      A.legs[0].rotation.x = s * 0.9 * sp01; A.legs[1].rotation.x = -s * 0.9 * sp01;
      A.arms[0].rotation.x = -s * 0.8 * sp01; A.arms[1].rotation.x = s * 0.8 * sp01;
      A.arms[0].rotation.z = -0.5; A.arms[1].rotation.z = 0.5;
      bob = Math.abs(Math.cos(S.phase)) * 0.09 * sp01;
      inner.rotation.z = s * 0.06 * sp01;
      inner.rotation.x = 0.12 * sp01;
    } else if (!st.grounded) {
      const k = Math.min(1, dt * 12);
      A.legs[0].rotation.x += (-0.6 - A.legs[0].rotation.x) * k; A.legs[1].rotation.x += (0.3 - A.legs[1].rotation.x) * k;
      A.arms[0].rotation.x += (-0.4 - A.arms[0].rotation.x) * k; A.arms[1].rotation.x += (-0.4 - A.arms[1].rotation.x) * k;
      A.arms[0].rotation.z += (-1.9 - A.arms[0].rotation.z) * k; A.arms[1].rotation.z += (1.9 - A.arms[1].rotation.z) * k;
      inner.rotation.z *= 0.9; inner.rotation.x *= 0.9;
    } else {
      const k = Math.min(1, dt * 8);
      for (const l of A.legs) l.rotation.x *= (1 - k);
      const wave = st.dance ? Math.sin(S.t * 9) : 0;
      A.arms[0].rotation.x *= (1 - k); A.arms[1].rotation.x *= (1 - k);
      A.arms[0].rotation.z += ((st.dance ? -2.4 + wave * 0.4 : -0.45 - Math.sin(S.t * 2) * 0.05) - A.arms[0].rotation.z) * k;
      A.arms[1].rotation.z += ((st.dance ? 2.4 + wave * 0.4 : 0.45 + Math.sin(S.t * 2) * 0.05) - A.arms[1].rotation.z) * k;
      inner.rotation.z = st.dance ? Math.sin(S.t * 6) * 0.15 : inner.rotation.z * 0.9;
      inner.rotation.x *= 0.9;
      bob = st.dance ? Math.abs(Math.sin(S.t * 6)) * 0.25 : Math.sin(S.t * 2.2) * 0.012;
    }
    spin.position.y = 0.62 + bob;
    // breathing + head tilt
    head.rotation.z = Math.sin(S.t * 1.7) * 0.06;
    head.rotation.x = st.grounded ? Math.sin(S.t * 1.3) * 0.03 : -0.1;
    // blink
    S.blink -= dt;
    if (S.blink <= 0) { S.blinkT = 0.13; S.blink = 2 + Math.random() * 3; }
    let eyeY = 1;
    if (S.blinkT > 0) { S.blinkT -= dt; eyeY = 0.12; }
    for (const e of A.eyes) e.scale.y = eyeY;
    // ears spring with vertical motion
    const target = Math.max(-0.6, Math.min(0.6, -(st.vy || 0) * 0.04)) + (st.grounded ? Math.sin(S.phase) * 0.12 * sp01 : 0);
    S.earV += ((target - S.ear) * 120 - S.earV * 9) * dt; S.ear += S.earV * dt;
    A.ears.forEach((e, i) => {
      const sx = i === 0 ? -1 : 1;
      if (A.earMode === 'floppy') { e.rotation.x = S.ear * 1.4; e.rotation.z = (sp === 'puppy' ? 0.25 : -0.12) * sx + S.ear * 0.5 * sx; }
      else { e.rotation.x = S.ear * 0.4; }
    });
    // tail
    if (A.tail) {
      if (A.tailMode === 'wagfast') A.tail.rotation.z = Math.sin(S.t * 18) * 0.6;
      else if (A.tailMode === 'swish') A.tail.rotation.z = Math.sin(S.t * 3.5) * 0.35;
      else A.tail.position.y = 0.38 + Math.sin(S.t * 6) * 0.01;
    }
  };
  root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return A;
}
