// ============================================================================
// world.js — builds a bright, bouncy 3D stage from a chunk recipe (config.js).
// Everything is procedural Three.js; static meshes are baked into a handful of
// merged geometries (one per material) so draw calls stay tiny on phones.
// ============================================================================
import * as THREE from 'three';
import { toon, basic, part, eye, SPH, CONE, CYL, OUTLINE, setDetail } from './animals.js';
import { THEMES } from './config.js';

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
const lerp = (a, b, t) => a + (b - a) * t;

// --------------------------------------------------------------- shared textures (canvas, no image files)
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
let checkerTex = null;
function checkerTexture() {
  if (checkerTex) return checkerTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 48;
  const g = c.getContext('2d');
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#ffffff' : '#ff4f8b'; g.fillRect(x * 16, y * 16, 16, 16); }
  checkerTex = new THREE.CanvasTexture(c); checkerTex.colorSpace = THREE.SRGBColorSpace; checkerTex.magFilter = THREE.NearestFilter;
  return checkerTex;
}

// --------------------------------------------------------------- sky
export function makeSky(th) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(th.skyTop) }, bot: { value: new THREE.Color(th.skyBot) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h = clamp(vP.y * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, smoothstep(0.45, 0.95, h)), 1.0);\n#include <colorspace_fragment>\n}',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

// --------------------------------------------------------------- bake static meshes into merged geometry
export function bake(root, target) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    let l = byMat.get(o.material); if (!l) byMat.set(o.material, (l = []));
    l.push(g);
  });
  for (const [mat, list] of byMat) {
    let n = 0; for (const g of list) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    let off = 0;
    for (const g of list) { pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3); off += g.attributes.position.count; g.dispose(); }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    bg.computeBoundingSphere();
    target.add(new THREE.Mesh(bg, mat));
  }
}

// --------------------------------------------------------------- geometry builders
const CYL_HI = new THREE.CylinderGeometry(1, 0.97, 1, 32);
const CONE_HI = new THREE.ConeGeometry(1, 1, 32);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const HALF_SPH = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const TORUS = new THREE.TorusGeometry(1, 0.12, 8, 24);
const SPHW = new THREE.SphereGeometry(1, 10, 7);   // low-poly spheres for scenery
const SPHT = new THREE.SphereGeometry(1, 6, 4);    // tiny details (petals, chips)
const SPHC = new THREE.SphereGeometry(1, 12, 8);   // fluffy clouds
function mesh(parent, geo, mat, s, p, r) {
  const m = new THREE.Mesh(geo, mat);
  if (s) m.scale.set(s[0], s[1], s[2]);
  if (p) m.position.set(p[0], p[1], p[2]);
  if (r) m.rotation.set(r[0], r[1], r[2]);
  parent.add(m); return m;
}

function islandMesh(th, themeKey, r, depth, R, pillar) {
  const g = new THREE.Group();
  mesh(g, CYL_HI, toon(th.top), [r, 0.55, r], [0, -0.275, 0]);
  mesh(g, CYL_HI, toon(th.rim), [r * 0.985, 0.35, r * 0.985], [0, -0.7, 0]);
  if (pillar) { const pg = new THREE.CylinderGeometry(0.93, 1.08, 1, 28); mesh(g, pg, toon(th.dirt), [r, depth, r], [0, -0.85 - depth / 2, 0]); }
  else mesh(g, CONE_HI, toon(th.dirt), [r * 0.95, depth, r * 0.95], [0, -0.85 - depth / 2, 0], [Math.PI, 0, 0]);
  mesh(g, CYL_HI, toon(th.dirt2), [r * 0.955, 0.3, r * 0.955], [0, -1.0, 0]);
  if (themeKey === 'sky' || themeKey === 'snow') {
    const n = Math.max(5, Math.round(r * 2.4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.3, s = 0.45 + R() * 0.35;
      mesh(g, SPHW, toon(themeKey === 'sky' ? (i % 2 ? 0xffffff : th.rim) : 0xffffff), [s, s * 0.8, s], [Math.cos(a) * r * 0.97, -0.35, Math.sin(a) * r * 0.97]);
    }
  } else {
    // grass/sand lip with little bumps
    const n = Math.max(4, Math.round(r * 2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R(), s = 0.18 + R() * 0.15;
      mesh(g, SPHW, toon(th.rim), [s, s * 0.7, s], [Math.cos(a) * r * 0.99, -0.55, Math.sin(a) * r * 0.99]);
    }
  }
  return g;
}

function decorMesh(type, th, R) {
  const g = new THREE.Group();
  if (type === 'tree') {
    mesh(g, CYL, toon(0x9c6a3e), [0.18, 1.4, 0.18], [0, 0.7, 0]);
    const c = [0x5fcf4a, 0x7ee05a, 0x4cbf45][Math.floor(R() * 3)];
    mesh(g, SPHW, toon(c), [0.95, 0.85, 0.95], [0, 1.9, 0]);
    mesh(g, SPHW, toon(c), [0.6, 0.55, 0.6], [0.5, 1.55, 0.2]);
    mesh(g, SPHW, toon(c), [0.55, 0.5, 0.55], [-0.45, 1.6, -0.2]);
    if (R() < 0.5) for (let i = 0; i < 3; i++) mesh(g, SPHW, toon(0xff5a6a), [0.11, 0.11, 0.11], [Math.cos(i * 2.1) * 0.75, 1.8 + (i % 2) * 0.3, Math.sin(i * 2.1) * 0.75]);
  } else if (type === 'flower') {
    const pc = [0xff6fa8, 0xffd23f, 0xb48cff, 0xffffff, 0xff8a5c][Math.floor(R() * 5)];
    for (let k = 0; k < 3; k++) {
      const ox = (R() - 0.5) * 0.9, oz = (R() - 0.5) * 0.9, hgt = 0.35 + R() * 0.25;
      mesh(g, CYL, toon(0x4cbf45), [0.03, hgt, 0.03], [ox, hgt / 2, oz]);
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; mesh(g, SPHT, toon(pc), [0.09, 0.05, 0.09], [ox + Math.cos(a) * 0.1, hgt, oz + Math.sin(a) * 0.1]); }
      mesh(g, SPHT, toon(0xffe066), [0.06, 0.05, 0.06], [ox, hgt + 0.02, oz]);
    }
  } else if (type === 'bush') {
    for (let i = 0; i < 3; i++) mesh(g, SPHW, toon(0x5cc94a), [0.5, 0.42, 0.5], [(i - 1) * 0.45, 0.3, (R() - 0.5) * 0.3]);
  } else if (type === 'lollipop') {
    mesh(g, CYL, toon(0xffffff), [0.07, 1.8, 0.07], [0, 0.9, 0]);
    const c = [0xff6fb5, 0x7ee0ff, 0xb48cff, 0xffd23f][Math.floor(R() * 4)];
    mesh(g, SPHW, toon(c), [0.7, 0.7, 0.22], [0, 2.1, 0], [0, R() * 3, 0]);
    mesh(g, TORUS, toon(0xffffff), [0.42, 0.42, 1.2], [0, 2.1, 0], [0, 0, 0]).rotation.y = g.children[1].rotation.y;
  } else if (type === 'candy') {
    const c = [0xff8fc8, 0x9ff0d0, 0xffe58f][Math.floor(R() * 3)];
    mesh(g, SPHW, toon(c), [0.35, 0.28, 0.28], [0, 0.3, 0]);
    mesh(g, CONE, toon(c), [0.18, 0.25, 0.18], [0.42, 0.3, 0], [0, 0, Math.PI / 2]);
    mesh(g, CONE, toon(c), [0.18, 0.25, 0.18], [-0.42, 0.3, 0], [0, 0, -Math.PI / 2]);
  } else if (type === 'cloudpuff') {
    for (let i = 0; i < 3; i++) mesh(g, SPHW, toon(0xffffff), [0.55, 0.45, 0.55], [(i - 1) * 0.5, 0.35 + (i === 1 ? 0.2 : 0), 0]);
  } else if (type === 'palm') {
    for (let i = 0; i < 6; i++) mesh(g, CYL, toon(i % 2 ? 0xb07a45 : 0xc98f55), [0.17 - i * 0.012, 0.42, 0.17 - i * 0.012], [i * 0.07, 0.21 + i * 0.4, 0], [0, 0, -0.08]);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; const leaf = mesh(g, SPHW, toon(0x3fbf5a), [0.9, 0.08, 0.28], [0.42 + Math.cos(a) * 0.75, 2.55, Math.sin(a) * 0.75], [0, -a, -0.35]); void leaf; }
    mesh(g, SPHW, toon(0x8a5a2a), [0.14, 0.14, 0.14], [0.45, 2.38, 0.12]);
    mesh(g, SPHW, toon(0x8a5a2a), [0.14, 0.14, 0.14], [0.35, 2.38, -0.12]);
  } else if (type === 'umbrella') {
    mesh(g, CYL, toon(0xffffff), [0.05, 2, 0.05], [0, 1, 0]);
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(1, 4, 6, (i / 8) * Math.PI * 2, Math.PI / 4, 0, Math.PI / 2), toon(i % 2 ? 0xffffff : [0xff5a5a, 0x3fb8ff, 0xffd23f][Math.floor(R() * 3)]));
      seg.scale.set(1.1, 0.45, 1.1); seg.position.y = 1.95; g.add(seg);
    }
    mesh(g, BOX, toon(0x3fb8ff), [0.7, 0.05, 1.4], [0.9, 0.05, 0.3]);
  } else if (type === 'shell') {
    mesh(g, SPHW, toon(0xffb3c3), [0.3, 0.18, 0.25], [0, 0.1, 0]);
    mesh(g, SPHW, toon(0xffffff), [0.15, 0.12, 0.15], [0.4, 0.08, 0.2]);
  } else if (type === 'tiki') {
    mesh(g, CYL, toon(0xb07a45), [0.12, 2.2, 0.12], [-0.9, 1.1, 0]);
    mesh(g, CYL, toon(0xb07a45), [0.12, 2.2, 0.12], [0.9, 1.1, 0]);
    mesh(g, BOX, toon(0xd9a066), [2.3, 0.25, 0.35], [0, 2.25, 0]);
    mesh(g, CONE, toon(0xe8c56a), [1.6, 0.6, 0.9], [0, 2.6, 0], [0, Math.PI / 4, 0]);
  } else if (type === 'pine') {
    mesh(g, CYL, toon(0x8a5a3a), [0.15, 0.6, 0.15], [0, 0.3, 0]);
    for (let i = 0; i < 3; i++) {
      mesh(g, CONE, toon(0x3fae7a), [0.95 - i * 0.25, 0.9, 0.95 - i * 0.25], [0, 0.85 + i * 0.6, 0]);
      mesh(g, CONE, toon(0xffffff), [0.6 - i * 0.16, 0.35, 0.6 - i * 0.16], [0, 1.15 + i * 0.6, 0]);
    }
  } else if (type === 'cane') {
    for (let i = 0; i < 6; i++) mesh(g, CYL, toon(i % 2 ? 0xffffff : 0xff4f6a), [0.12, 0.3, 0.12], [0, 0.15 + i * 0.3, 0]);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.12, 8, 16, Math.PI), toon(0xff4f6a));
    hook.position.set(0.28, 1.8, 0); g.add(hook);
  } else if (type === 'snowman') {
    mesh(g, SPHW, toon(0xffffff), [0.55, 0.5, 0.55], [0, 0.5, 0]);
    mesh(g, SPHW, toon(0xffffff), [0.38, 0.36, 0.38], [0, 1.2, 0]);
    mesh(g, CONE, toon(0xff8a2a), [0.06, 0.25, 0.06], [0, 1.22, 0.45], [Math.PI / 2, 0, 0]);
    mesh(g, SPHW, toon(0x2a2030), [0.04, 0.05, 0.03], [0.12, 1.32, 0.33]);
    mesh(g, SPHW, toon(0x2a2030), [0.04, 0.05, 0.03], [-0.12, 1.32, 0.33]);
    mesh(g, TORUS, toon(0xff5a7a), [0.32, 0.32, 0.9], [0, 0.95, 0], [Math.PI / 2, 0, 0]);
  } else if (type === 'windmill') {
    mesh(g, CYL, toon(0xfff0e0), [0.5, 2.6, 0.5], [0, 1.3, 0]).geometry = new THREE.CylinderGeometry(0.6, 1, 1, 12);
    mesh(g, CONE, toon(0xff6b6b), [0.75, 0.8, 0.75], [0, 2.95, 0]);
  }
  return g;
}

// --------------------------------------------------------------- critters (jump on them!)
export function buildCritter(type) {
  setDetail(SPH_MID);
  try { return buildCritterInner(type); } finally { setDetail(null); }
}
const SPH_MID = new THREE.SphereGeometry(1, 14, 10);
function buildCritterInner(type) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  if (type === 'hedgehog') {
    part(body, 0x8a5a3c, [0.55, 0.48, 0.6], [0, 0.48, -0.05]);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 1.6 - Math.PI * 0.8; part(body, 0x5a3626, [0.13, 0.32, 0.13], [Math.sin(a) * 0.42, 0.62 + Math.cos(a) * 0.32, -0.2 - Math.abs(Math.sin(a)) * 0.05], { geo: CONE, rot: [-0.6, 0, -a * 0.7], outline: false }); }
    part(body, 0xffe0bd, [0.36, 0.32, 0.3], [0, 0.42, 0.32]);
    part(body, 0x2a1d26, [0.07, 0.06, 0.06], [0, 0.45, 0.63], { outline: false });
    eye(body, 0.14, 0.58, 0.55, 1.1); eye(body, -0.14, 0.58, 0.55, 1.1);
    for (const sx of [-1, 1]) part(body, 0xff94ad, [0.07, 0.04, 0.03], [0.24 * sx, 0.4, 0.52], { outline: false });
  } else if (type === 'slime') {
    part(body, 0xff7fc8, [0.62, 0.52, 0.62], [0, 0.5, 0], { mat: toon(0xff7fc8, { transparent: true, opacity: 0.92 }) });
    part(body, 0xffffff, [0.14, 0.09, 0.08], [0.25, 0.85, 0.32], { outline: false, mat: basic(0xffe3f4) });
    eye(body, 0.17, 0.58, 0.55, 1.2); eye(body, -0.17, 0.58, 0.55, 1.2);
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI), basic(0x40283f)); m.position.set(0, 0.43, 0.6); m.rotation.z = Math.PI; body.add(m);
  } else if (type === 'crab') {
    part(body, 0xff5a4a, [0.62, 0.34, 0.45], [0, 0.45, 0]);
    for (const sx of [-1, 1]) {
      part(body, 0xff5a4a, [0.05, 0.2, 0.05], [0.17 * sx, 0.78, 0.15], { geo: CYL });
      part(body, 0xffffff, [0.11, 0.11, 0.11], [0.17 * sx, 0.92, 0.18]);
      const e = eye(body, 0.17 * sx, 0.93, 0.27, 0.75); void e;
      part(body, 0xff6a5a, [0.2, 0.17, 0.13], [0.75 * sx, 0.55, 0.25], { rot: [0, 0, 0.4 * sx] });
      for (let k = 0; k < 3; k++) part(body, 0xe84a3a, [0.04, 0.22, 0.04], [0.45 * sx, 0.2, -0.15 + k * 0.15], { geo: CYL, rot: [0, 0, 0.6 * sx], outline: false });
    }
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 12, Math.PI), basic(0x40283f)); m.position.set(0, 0.42, 0.44); m.rotation.z = Math.PI; body.add(m);
  } else { // snowball
    part(body, 0xffffff, [0.56, 0.54, 0.56], [0, 0.54, 0]);
    part(body, 0xff5a7a, [0.45, 0.45, 0.8], [0, 0.3, 0], { geo: TORUS, rot: [Math.PI / 2, 0, 0], outline: false });
    for (const sx of [-1, 1]) part(body, 0x7ec8ff, [0.14, 0.14, 0.1], [0.52 * sx, 0.78, 0], {});
    part(body, 0x7ec8ff, [0.5, 0.12, 0.12], [0, 1.0, 0], { geo: TORUS, rot: [0, Math.PI / 2, 0], outline: false });
    part(body, 0xff8a2a, [0.06, 0.2, 0.06], [0, 0.55, 0.62], { geo: CONE, rot: [Math.PI / 2, 0, 0], outline: false });
    eye(body, 0.17, 0.68, 0.5, 1.1); eye(body, -0.17, 0.68, 0.5, 1.1);
    for (const sx of [-1, 1]) part(body, 0xff94ad, [0.07, 0.04, 0.03], [0.3 * sx, 0.5, 0.47], { outline: false });
  }
  return { group: g, body };
}

// --------------------------------------------------------------- pads (bouncy mushrooms & friends)
function padMesh(th) {
  const g = new THREE.Group(); const cap = new THREE.Group(); g.add(cap);
  if (th.pad === 'ball') {
    const cols = [0xff5a5a, 0xffffff, 0xffd23f, 0xffffff, 0x3fb8ff, 0xffffff];
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 12, (i / 6) * Math.PI * 2, Math.PI / 3), toon(cols[i])); cap.add(s); }
    const o = new THREE.Mesh(SPH, OUTLINE); o.scale.setScalar(1.03); cap.add(o);
    cap.position.y = 1.0; cap.scale.setScalar(1.0);
  } else {
    part(g, th.pad === 'jelly' ? 0xffffff : 0xfff1d6, [0.42, 1.0, 0.42], [0, 0.5, 0], { geo: CYL });
    const capCol = th.padCap;
    const c = new THREE.Mesh(HALF_SPH, th.pad === 'jelly' ? toon(capCol, { transparent: true, opacity: 0.9 }) : toon(capCol));
    c.scale.set(1.25, 0.75, 1.25); cap.add(c);
    const o = new THREE.Mesh(HALF_SPH, OUTLINE); o.scale.set(1.03, 1.04, 1.03); c.add(o);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, rr = i === 0 ? 0 : 0.78;
      const sx = i === 0 ? 0 : Math.cos(a) * rr, sz = i === 0 ? 0 : Math.sin(a) * rr;
      const yy = Math.sqrt(Math.max(0, 1 - (sx * sx + sz * sz) / (1.25 * 1.25))) * 0.75;
      part(cap, th.pad === 'snowshroom' && i === 0 ? 0xffffff : th.padSpots, [0.2, 0.08, 0.2], [sx, yy, sz], { outline: false });
    }
    cap.position.y = 1.0;
  }
  return { g, cap };
}

// --------------------------------------------------------------- the stage
export function buildStage(stage, opts = {}) {
  const th = THEMES[stage.theme], themeKey = stage.theme;
  const R = rng(stage.seed);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(th.fog, 55, 190);
  const staticRoot = new THREE.Group();
  const W = { scene, theme: th, themeKey, platforms: [], coins: [], stars: [], critters: [], pads: [], boosts: [], checkpoints: [], path: [], anims: [], time: 0 };

  // lights
  scene.add(new THREE.HemisphereLight(0xffffff, th.top === 0xffffff ? 0xa9c4ff : 0xb8d8a0, 1.55));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(30, 60, 25); scene.add(sun);
  W.sky = makeSky(th); scene.add(W.sky);
  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: th.sun, fog: false, depthWrite: false, transparent: true }));
  sunSpr.scale.set(60, 60, 1); W.sunSpr = sunSpr; scene.add(sunSpr);

  const cur = { x: 0, y: 0, z: 0, h: 0, r: 6 };
  const fwd = (d, lat = 0) => ({ x: cur.x + Math.sin(cur.h) * d + Math.cos(cur.h) * lat, z: cur.z - Math.cos(cur.h) * d + Math.sin(cur.h) * lat });

  function addCoin(x, y, z) { W.coins.push({ x, y, z, ox: x, oy: y, oz: z, taken: false, t: 0 }); }
  function coinArc(a, b, n, hgt) {
    for (let i = 1; i < n; i++) {
      const t = i / n;
      addCoin(lerp(a.x, b.x, t), lerp(a.y, b.y, t) + 1.0 + hgt * 4 * t * (1 - t), lerp(a.z, b.z, t));
    }
  }
  function decorate(x, y, z, r, count) {
    for (let i = 0; i < count; i++) {
      const a = R() * Math.PI * 2, d = r * (0.62 + R() * 0.25);
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      // keep the walking line (path heading) clear
      const lx = (px - x) * Math.cos(cur.h) + (pz - z) * Math.sin(cur.h);
      if (Math.abs(lx) < 1.3) continue;
      const type = th.decor[Math.floor(R() * th.decor.length)];
      if (type === 'windmill') { addWindmill(px, y, pz); continue; }
      const dm = decorMesh(type, th, R);
      dm.position.set(px, y, pz); dm.rotation.y = R() * 6.28; const s = 0.85 + R() * 0.35; dm.scale.setScalar(s);
      staticRoot.add(dm);
    }
  }
  function addWindmill(x, y, z) {
    const dm = decorMesh('windmill', th, R); dm.position.set(x, y, z); staticRoot.add(dm);
    const blades = new THREE.Group(); blades.position.set(x, y + 2.6, z);
    const face = Math.atan2(-(cur.x - x), -(cur.z - z));
    blades.rotation.y = face;
    const hub = new THREE.Group(); blades.add(hub); hub.position.z = 0.65;
    for (let i = 0; i < 4; i++) { const b = mesh(hub, BOX, toon(i % 2 ? 0xffffff : 0xffd23f), [0.32, 1.7, 0.05], [0, 0.9, 0]); const pv = new THREE.Group(); pv.rotation.z = i * Math.PI / 2; pv.add(b); hub.add(pv); }
    mesh(hub, SPH, toon(0xff6b6b), [0.18, 0.18, 0.18], [0, 0, 0.05]);
    scene.add(blades);
    W.anims.push((t) => { hub.rotation.z = t * 1.2; });
  }
  function island(x, y, z, r, deco = true) {
    const depth = th.water ? Math.max(1, y + 4.2) : r * 1.1 + 1.8;
    const m = islandMesh(th, themeKey, r, depth, R, !!th.water); m.position.set(x, y, z); staticRoot.add(m);
    const p = { type: 'cyl', x, y, z, r, h: depth + 0.8, solid: true, kind: 'island' };
    W.platforms.push(p);
    if (deco && r >= 2.4) decorate(x, y, z, r, Math.floor(r * 0.9));
    else if (deco && r >= 1.6 && R() < 0.6) decorate(x, y, z, r, 1);
    return p;
  }
  function block(x, y, z, hw, hd, ry, kind) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    const p = { type: 'box', x, y, z, hw, hd, ry, h: 0.7, solid: false, kind, mesh: g, bx: x, by: y, bz: z };
    if (kind === 'mover') {
      const col = th.mover;
      if (themeKey === 'beach') {
        mesh(g, BOX, toon(0xd99a5b), [hw * 2, 0.35, hd * 2], [0, -0.18, 0]);
        for (let i = -1; i <= 1; i += 2) mesh(g, CYL, toon(i > 0 ? 0xff6b6b : 0xffffff), [0.28, hw * 2.1, 0.28], [0, -0.45, hd * 0.8 * i], [0, 0, Math.PI / 2]);
        mesh(g, TORUS, toon(0xff6b6b), [0.6, 0.6, 2.5], [hw * 0.45, 0.05, 0], [Math.PI / 2, 0, 0]);
      } else {
        mesh(g, BOX, toon(col), [hw * 1.9, 0.5, hd * 1.9], [0, -0.3, 0]);
        const n = 6;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; mesh(g, SPHW, toon(themeKey === 'sky' ? [0xffd6ec, 0xd6f5ff, 0xfff3c4][i % 3] : col), [0.7, 0.55, 0.7], [Math.cos(a) * hw * 0.8, -0.35, Math.sin(a) * hd * 0.8]); }
        mesh(g, SPHW, toon(col), [hw * 0.9, 0.45, hd * 0.9], [0, -0.25, 0]);
      }
    } else if (kind === 'crumble') {
      mesh(g, BOX, toon(th.crumble), [hw * 2, 0.6, hd * 2], [0, -0.3, 0]);
      for (let i = 0; i < 6; i++) mesh(g, SPHT, toon(th.chip), [0.12, 0.06, 0.12], [(R() - 0.5) * hw * 1.6, 0.0, (R() - 0.5) * hd * 1.6]);
      mesh(g, BOX, OUTLINE, [hw * 2 + 0.08, 0.68, hd * 2 + 0.08], [0, -0.3, 0]);
    } else if (kind === 'spinner') {
      mesh(g, BOX, toon(th.block), [hw * 2, 0.45, hd * 2], [0, -0.22, 0]);
      const stripes = Math.floor(hd * 2 / 0.9);
      for (let i = 0; i < stripes; i++) mesh(g, BOX, toon(i % 2 ? 0xff6fa8 : 0xffffff), [hw * 2.02, 0.12, 0.42], [0, -0.02, -hd + 0.45 + i * 0.9]);
    } else {
      mesh(g, BOX, toon(th.block), [hw * 2, 0.5, hd * 2], [0, -0.25, 0]);
      mesh(g, BOX, toon(th.top), [hw * 2 + 0.06, 0.16, hd * 2 + 0.06], [0, -0.04, 0]);
    }
    scene.add(g);
    W.platforms.push(p);
    return p;
  }
  function pad(x, y, z) {
    const { g, cap } = padMesh(th); g.position.set(x, y, z); scene.add(g);
    const top = th.pad === 'ball' ? 1.95 : 1.7;
    const p = { type: 'cyl', x, y: y + top, z, r: 1.2, h: 0.6, solid: false, kind: 'pad', bounce: 20, cap, sq: 0 };
    W.platforms.push(p); W.pads.push(p);
    return p;
  }
  function star(x, y, z) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? 0.42 : 0.95; if (i === 0) shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2 }); geo.center();
    const g = new THREE.Group(); g.position.set(x, y, z);
    const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: 0xffd23f, emissive: 0x553300 }));
    const o = new THREE.Mesh(geo, OUTLINE); o.scale.setScalar(1.06); m.add(o);
    eye(m, 0.16, 0.08, 0.24, 0.9); eye(m, -0.16, 0.08, 0.24, 0.9);
    g.add(m);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff2a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(4.2, 4.2, 1); g.add(glow);
    scene.add(g);
    W.stars.push({ x, y, z, g, m, taken: false, idx: W.stars.length });
  }
  function critter(plat, offF, offL, range, spd) {
    const c = buildCritter(th.critter);
    const s = { type: th.critter, mesh: c.group, body: c.body, plat, ox: plat.x + Math.sin(cur.h) * offF + Math.cos(cur.h) * offL, oz: plat.z - Math.cos(cur.h) * offF + Math.sin(cur.h) * offL,
      ax: Math.cos(cur.h), az: Math.sin(cur.h), range, spd, ph: R() * 6.28, alive: true, x: 0, y: plat.y, z: 0, popT: 0 };
    s.x = s.ox; s.z = s.oz;
    c.group.position.set(s.x, s.y, s.z);
    scene.add(c.group); W.critters.push(s);
  }
  function checkpoint(x, y, z) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    part(g, 0xffffff, [0.09, 2.8, 0.09], [0, 1.4, 0], { geo: CYL });
    part(g, 0xffd23f, [0.2, 0.2, 0.2], [0, 2.85, 0]);
    const flagPivot = new THREE.Group(); flagPivot.position.set(0, 2.45, 0); g.add(flagPivot);
    const fshape = new THREE.Shape(); fshape.moveTo(0, 0); fshape.lineTo(1.3, -0.35); fshape.lineTo(0, -0.75); fshape.lineTo(0, 0);
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(fshape), new THREE.MeshToonMaterial({ color: 0xb8b8c8, side: THREE.DoubleSide }));
    flagPivot.add(flag);
    part(g, th.rim, [0.5, 0.15, 0.5], [0, 0.07, 0], { geo: CYL });
    g.rotation.y = -cur.h + Math.PI / 2;
    scene.add(g);
    const cp = { x, y, z, h: cur.h, active: false, g, flag, flagPivot };
    W.checkpoints.push(cp);
    W.anims.push((t) => { flagPivot.rotation.y = Math.sin(t * 3 + x) * 0.25; });
  }
  function boostPad(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y + 0.03, z); g.rotation.y = ry;
    mesh(g, BOX, toon(0x3fd0ff, { emissive: 0x0a3a55 }), [2.2, 0.08, 2.4], [0, 0, 0]);
    const arrows = [];
    for (let i = 0; i < 3; i++) {
      const sh = new THREE.Shape(); sh.moveTo(-0.7, 0); sh.lineTo(0, 0.55); sh.lineTo(0.7, 0); sh.lineTo(0.7, -0.25); sh.lineTo(0, 0.3); sh.lineTo(-0.7, -0.25);
      const a = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      a.rotation.x = -Math.PI / 2; a.position.set(0, 0.06, 0.7 - i * 0.7); g.add(a); arrows.push(a);
    }
    scene.add(g);
    W.boosts.push({ x, y, z, ry, hw: 1.1, hd: 1.2, dx: -Math.sin(ry), dz: -Math.cos(ry) });
    W.anims.push((t) => arrows.forEach((a, i) => { a.material.color.setHSL(((t * 1.5 + i * 0.15) % 1), 0.9, 0.75); }));
  }

  // ---- chunk recipes
  const advanceHeading = () => { cur.h = Math.max(-0.75, Math.min(0.75, cur.h + (R() - 0.5) * 0.7)); };
  const drift = () => (cur.y > 4 ? -1.2 - R() * 0.6 : cur.y < -2 ? 0.6 + R() * 0.6 : (R() - 0.4) * 1.6);
  const setCur = (p) => { cur.x = p.x; cur.y = p.y; cur.z = p.z; cur.r = p.r || Math.max(p.hw || 1, p.hd || 1); W.path.push({ x: p.x, z: p.z, y: p.y, h: cur.h }); };

  const C = {
    start() {
      const p = island(0, 0, 0, 6.5);
      W.start = { x: 0, y: 0, z: 2.5, h: 0 };
      for (let i = 0; i < 5; i++) addCoin(0, 1.0, -1 - i * 1.2);
      setCur(p);
    },
    hops(n) {
      for (let i = 0; i < n; i++) {
        advanceHeading();
        const r = 1.7 + R() * 0.9, gap = 2.0 + R() * 1.0, dy = Math.max(-1.2, Math.min(1.0, drift()));
        const q = fwd(cur.r + gap + r, (R() - 0.5) * 2.4);
        const from = { x: cur.x, y: cur.y, z: cur.z };
        const p = island(q.x, cur.y + dy, q.z, r);
        coinArc(from, p, 5, 2.0);
        addCoin(p.x, p.y + 1.0, p.z);
        setCur(p);
      }
    },
    coinpark() {
      advanceHeading();
      const q = fwd(cur.r + 2.6 + 5.5);
      const from = { x: cur.x, y: cur.y, z: cur.z };
      const p = island(q.x, cur.y + 0.3, q.z, 5.5);
      coinArc(from, p, 5, 2.2);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; addCoin(p.x + Math.cos(a) * 3, p.y + 1.0, p.z + Math.sin(a) * 3); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; addCoin(p.x + Math.cos(a) * 1.2, p.y + 2.6, p.z + Math.sin(a) * 1.2); }
      setCur(p);
      critter(p, 1.5, 0, 2.5, 0.9);
    },
    mushroom(st) {
      advanceHeading();
      const q = fwd(cur.r + 2.6 + 3.6);
      const from = { x: cur.x, y: cur.y, z: cur.z };
      const a = island(q.x, cur.y + 0.2, q.z, 3.6, false);
      coinArc(from, a, 5, 2.0);
      setCur(a);
      const pp = pad(a.x, a.y, a.z);
      for (let i = 0; i < 4; i++) addCoin(a.x, pp.y + 2.0 + i * 1.3, a.z);
      const q2 = fwd(3.6 + 2.6 + 3.4);
      const b = island(q2.x, a.y + 4.4, q2.z, 3.4);
      // sky ring of coins along the launch arc
      const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        addCoin(mid.x + Math.cos(cur.h) * Math.cos(ang) * 1.6, a.y + 6.6 + Math.sin(ang) * 1.6, mid.z + Math.sin(cur.h) * Math.cos(ang) * 1.6);
      }
      if (st) star(mid.x, a.y + 6.6, mid.z);
      setCur(b);
    },
    checkpoint() {
      advanceHeading();
      const q = fwd(cur.r + 2.4 + 3.4);
      const from = { x: cur.x, y: cur.y, z: cur.z };
      const p = island(q.x, cur.y + Math.max(-1, Math.min(0.8, drift())), q.z, 3.4, false);
      coinArc(from, p, 5, 2.0);
      setCur(p);
      checkpoint(p.x, p.y, p.z);
      decorate(p.x, p.y, p.z, 3.4, 2);
    },
    critters(n) {
      advanceHeading();
      const q = fwd(cur.r + 2.6 + 6.2);
      const from = { x: cur.x, y: cur.y, z: cur.z };
      const p = island(q.x, cur.y + 0.3, q.z, 6.2);
      coinArc(from, p, 5, 2.0);
      setCur(p);
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : -3 + (6 / (n - 1)) * i;
        critter(p, off, 0, 2.6, 0.8 + R() * 0.6);
        for (let k = 0; k < 3; k++) addCoin(p.x + Math.sin(cur.h) * off, p.y + 3.2 + k * 0.9, p.z - Math.cos(cur.h) * off);
      }
    },
    movers(n) {
      advanceHeading();
      let d = cur.r + 2.2 + 1.6;
      const from = { x: cur.x, y: cur.y, z: cur.z };
      let last = null;
      for (let i = 0; i < n; i++) {
        const q = fwd(d);
        const m = block(q.x, cur.y + 0.2, q.z, 1.6, 1.6, -cur.h, 'mover');
        const vertical = i % 2 === 1;
        m.move = { ax: vertical ? 0 : Math.cos(cur.h), az: vertical ? 0 : Math.sin(cur.h), ay: vertical ? 1 : 0, amp: vertical ? 1.3 : 2.4, spd: 1.0 + R() * 0.4, ph: R() * 6.28 };
        addCoin(q.x, cur.y + 1.4 + (vertical ? 1.3 : 0), q.z);
        addCoin(q.x, cur.y + 2.3 + (vertical ? 1.3 : 0), q.z);
        d += 1.6 + 2.2 + 1.6;
        last = m;
      }
      void from; void last;
      const q = fwd(d - 1.6 + 3.2);
      const p = island(q.x, cur.y + 0.2, q.z, 3.2);
      setCur(p);
    },
    spinner(st) {
      advanceHeading();
      const q = fwd(cur.r + 5.0 + 1.4);
      const pil = island(q.x, cur.y, q.z, 1.4, false);
      const br = block(q.x, cur.y + 0.5, q.z, 0.95, 4.6, -cur.h, 'spinner');
      br.spin = 0.75 * (R() < 0.5 ? 1 : -1);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; addCoin(q.x + Math.cos(a) * 3.2, cur.y + 1.6, q.z + Math.sin(a) * 3.2); }
      if (st) star(q.x + Math.cos(cur.h) * 3.2, cur.y + 4.1, q.z + Math.sin(cur.h) * 3.2);
      cur.x = pil.x; cur.z = pil.z; cur.r = 1.4;
      const q2 = fwd(1.4 + 5.0 + 3.2);
      const p = island(q2.x, cur.y, q2.z, 3.2);
      setCur(p);
    },
    crumble(n) {
      advanceHeading();
      let d = cur.r + 1.6 + 1.0;
      for (let i = 0; i < n; i++) {
        const q = fwd(d, (i % 2 ? 0.8 : -0.8));
        block(q.x, cur.y + (i % 2 ? 0.4 : 0), q.z, 1.0, 1.0, -cur.h, 'crumble');
        addCoin(q.x, cur.y + 1.2 + (i % 2 ? 0.4 : 0), q.z);
        d += 3.3;
      }
      const q = fwd(d - 1.0 + 1.6 + 3.2);
      const p = island(q.x, cur.y + 0.3, q.z, 3.2);
      setCur(p);
    },
    boost() {
      advanceHeading();
      const len = 7.5;
      const q = fwd(cur.r + 0.3 + len);
      const road = block(q.x, cur.y, q.z, 1.8, len, -cur.h, 'road');
      void road;
      const bp = fwd(cur.r + 2.2);
      boostPad(bp.x, cur.y, bp.z, -cur.h);
      for (let i = 0; i < 9; i++) { const c = fwd(cur.r + 3.5 + i * 1.4); addCoin(c.x, cur.y + 1.0, c.z); }
      cur.x = q.x; cur.z = q.z; cur.r = len;
      const q2 = fwd(len + 4.2 + 3.4);
      const from = fwd(len);
      const p = island(q2.x, cur.y - 0.4, q2.z, 3.4);
      coinArc({ x: from.x, y: cur.y, z: from.z }, p, 7, 3.0);
      setCur(p);
    },
    stairs(st) {
      advanceHeading();
      let d = cur.r + 2.0 + 1.2;
      let y = cur.y;
      for (let i = 0; i < 4; i++) {
        y += 1.3;
        const q = fwd(d, i % 2 ? 1.3 : -1.3);
        block(q.x, y, q.z, 1.25, 1.25, -cur.h, 'block');
        addCoin(q.x, y + 1.1, q.z);
        d += 3.4;
      }
      const q = fwd(d + 1.6);
      const p = island(q.x, y + 1.0, q.z, 3.0);
      if (st) star(p.x, p.y + 3.7, p.z);
      setCur(p);
    },
    secret(st) {
      const side = R() < 0.5 ? -1 : 1;
      const q = fwd(0, side * (cur.r + 1.9 + 4.2));
      const p = island(q.x, cur.y + 1.2, q.z, 1.9);
      coinArc({ x: cur.x, y: cur.y, z: cur.z }, p, 6, 2.4);
      if (st) star(p.x, p.y + 1.7, p.z); else for (let i = 0; i < 5; i++) addCoin(p.x, p.y + 1 + i * 0.8, p.z);
      critter(p, 0, 0, 0.5, 0.6);
    },
    goal() {
      advanceHeading();
      const q = fwd(cur.r + 2.6 + 7);
      const from = { x: cur.x, y: cur.y, z: cur.z };
      const p = island(q.x, cur.y, q.z, 7, false);
      coinArc(from, p, 5, 2.0);
      setCur(p);
      const gp = fwd(2.5);
      buildGoal(gp.x, p.y, gp.z, -cur.h);
      for (let i = 0; i < 5; i++) { const c = fwd(-3 + i * 1.1); addCoin(c.x, p.y + 1.0, c.z); }
      decorate(p.x, p.y, p.z, 7, 6);
    },
  };

  function buildGoal(x, y, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
    const cols = [0xff5a5a, 0xffa53f, 0xffe14f, 0x6ee06a, 0x4fb8ff, 0xa98bff];
    cols.forEach((c, i) => { const tg = new THREE.Mesh(new THREE.TorusGeometry(3.6 - i * 0.32, 0.17, 8, 40, Math.PI), toon(c)); g.add(tg); });
    for (const sx of [-1, 1]) part(g, 0xffffff, [0.55, 0.3, 0.55], [sx * 2.8, 0.1, 0], { });
    // chest
    const chest = new THREE.Group(); chest.position.set(0, 0, -1.6); g.add(chest);
    part(chest, 0xb5703c, [1.6, 0.9, 1.0], [0, 0.45, 0], { geo: BOX, ow: 0.04 });
    part(chest, 0xffd23f, [1.65, 0.16, 1.05], [0, 0.75, 0], { geo: BOX, outline: false });
    const lid = new THREE.Group(); lid.position.set(0, 0.9, -0.5); chest.add(lid);
    part(lid, 0xc47f45, [0.5, 0.8, 0.5], [0, 0, 0.5], { geo: new THREE.CylinderGeometry(1, 1, 2, 16, 1, false, 0, Math.PI), rot: [0, 0, Math.PI / 2] , ow: 0.04});
    part(chest, 0xffd23f, [0.18, 0.22, 0.08], [0, 0.6, 0.52], { geo: BOX, outline: false });
    for (let i = 0; i < 5; i++) part(chest, 0xffd23f, [0.22, 0.22, 0.22], [(i - 2) * 0.28, 0.95, 0.05 * (i % 2)], { outline: false, mat: toon(0xffd23f, { emissive: 0x6a4a00 }) });
    // checkered flag
    const pole = part(g, 0xffffff, [0.1, 5.2, 0.1], [3.9, 2.6, 0], { geo: CYL });
    void pole;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.4, 8, 1), new THREE.MeshBasicMaterial({ map: checkerTexture(), side: THREE.DoubleSide }));
    fl.position.set(4.95, 4.5, 0); g.add(fl);
    const base = fl.geometry.attributes.position.array.slice();
    scene.add(g);
    W.goal = { x, y, z, g, chest, lid, h: -ry };
    W.anims.push((t) => {
      const arr = fl.geometry.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) arr[i + 2] = Math.sin(t * 5 + base[i] * 2.2) * 0.18 * (base[i] + 1);
      fl.geometry.attributes.position.needsUpdate = true;
      chest.position.y = Math.abs(Math.sin(t * 3)) * 0.25;
      lid.rotation.x = -0.35 - Math.abs(Math.sin(t * 3)) * 0.25;
    });
  }

  for (const raw of stage.chunks) {
    const st = raw.endsWith('*');
    const name = raw.replace('*', '');
    const m = name.match(/^([a-z]+)(\d*)$/);
    const fn = C[m[1]];
    if (fn) fn(m[2] ? +m[2] : st);
    if (m[2] && st) { /* numbered chunks never hold stars */ }
  }

  // ---- background: far floating islands, clouds, sun
  let minY = 0;
  for (const p of W.platforms) minY = Math.min(minY, p.y);
  const bgR = rng(stage.seed * 7 + 3);
  const n = W.path.length;
  for (let i = 0; i < n; i += 1) {
    const pp = W.path[i];
    for (const side of [-1, 1]) {
      if (bgR() < 0.35) continue;
      const d = 26 + bgR() * 30, rr = 4 + bgR() * 6;
      const x = pp.x + Math.cos(pp.h) * d * side, z = pp.z + Math.sin(pp.h) * d * side, y = pp.y - 6 + bgR() * 10;
      const yy = th.water ? -1.5 + bgR() * 2 : y; const m = islandMesh(th, themeKey, rr, th.water ? yy + 4.5 : rr * 1.2 + 2, bgR, !!th.water); m.position.set(x, yy, z); staticRoot.add(m);
      for (let k = 0; k < 3; k++) { const type = th.decor[Math.floor(bgR() * th.decor.length)]; if (type === 'windmill') continue; const dm = decorMesh(type, th, bgR); const a = bgR() * 6.28; dm.position.set(x + Math.cos(a) * rr * 0.6, yy, z + Math.sin(a) * rr * 0.6); dm.scale.setScalar(1.4); staticRoot.add(dm); }
    }
    if (!th.water) for (let k = 0; k < 2; k++) {
      const cg = new THREE.Group();
      const s = 2 + bgR() * 3;
      for (let j = 0; j < 4; j++) mesh(cg, SPHC, toon(0xffffff), [s, s * 0.6, s], [j * s * 0.9, (j % 2) * s * 0.3, 0]);
      cg.position.set(pp.x + (bgR() - 0.5) * 70, minY - 9 - bgR() * 6, pp.z + (bgR() - 0.5) * 30);
      staticRoot.add(cg);
    }
  }
  bake(staticRoot, scene);

  if (th.water) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(400, 48), toon(th.water, { transparent: true, opacity: 0.92 }));
    water.rotation.x = -Math.PI / 2; water.position.y = Math.min(-3, minY - 1.2); scene.add(water);
    W.waterY = water.position.y; W.killY = W.waterY + 0.2;
    const ringG = new THREE.Group();
    for (const p of W.platforms) if (p.kind === 'island') mesh(ringG, TORUS, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }), [p.r * 1.05, p.r * 1.05, 0.6], [p.x, W.waterY + 0.05, p.z], [Math.PI / 2, 0, 0]);
    scene.add(ringG);
    ringG.children.forEach((r) => { r.userData.base = r.scale.x; });
    W.anims.push((t) => { ringG.children.forEach((r, i) => { const s = r.userData.base * (1 + Math.sin(t * 2 + i) * 0.04); r.scale.x = s; r.scale.y = s; }); });
  } else {
    W.killY = minY - 12;
  }
  if (th.aurora) {
    const ag = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.PlaneGeometry(220, 40, 30, 1);
      const cols = []; const pos = geo.attributes.position;
      const c1 = new THREE.Color([0x7dffc8, 0xb48cff, 0x7ec8ff][i]);
      for (let k = 0; k < pos.count; k++) { const top = pos.getY(k) > 0; cols.push(c1.r, c1.g, c1.b, top ? 0 : 0.5); pos.setZ(k, Math.sin(pos.getX(k) * 0.05 + i) * 12); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 4));
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      m.position.set(0, 70 + i * 12, -120 - i * 30); ag.add(m);
    }
    scene.add(ag); W.aurora = ag;
  }

  // ---- coins (one instanced mesh for all of them)
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20); coinGeo.rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshToonMaterial({ color: 0xffd23f, emissive: 0x8a5a00 });
  W.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, Math.max(1, W.coins.length));
  W.coinMesh.frustumCulled = false;
  scene.add(W.coinMesh);
  const coinRim = new THREE.InstancedMesh(new THREE.TorusGeometry(0.42, 0.06, 6, 20), toon(0xffb000), Math.max(1, W.coins.length));
  coinRim.frustumCulled = false; scene.add(coinRim); W.coinRim = coinRim;
  W.coinCount = W.coins.length;

  // ---- per frame animation of the world
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  W.update = (dt) => {
    W.time += dt; const t = W.time;
    for (const p of W.platforms) {
      p.dx = 0; p.dy = 0; p.dz = 0; p.dRy = 0;
      if (p.move) {
        const o = Math.sin(t * p.move.spd + p.move.ph) * p.move.amp;
        const nx = p.bx + p.move.ax * o, ny = p.by + p.move.ay * o, nz = p.bz + p.move.az * o;
        p.dx = nx - p.x; p.dy = ny - p.y; p.dz = nz - p.z; p.x = nx; p.y = ny; p.z = nz;
        p.mesh.position.set(nx, ny, nz);
      }
      if (p.spin) { p.dRy = p.spin * dt; p.ry += p.dRy; p.mesh.rotation.y = p.ry; }
      if (p.kind === 'crumble') {
        if (p.state === 1) { p.timer -= dt; p.mesh.position.set(p.bx + (Math.random() - 0.5) * 0.12, p.by, p.bz + (Math.random() - 0.5) * 0.12); if (p.timer <= 0) { p.state = 2; p.timer = 3.2; p.gone = true; } }
        else if (p.state === 2) { p.timer -= dt; p.fallV = (p.fallV || 0) + 25 * dt; p.mesh.position.y -= p.fallV * dt; p.mesh.rotation.x += dt * 2; if (p.timer <= 0) { p.state = 0; p.gone = false; p.fallV = 0; p.mesh.position.set(p.bx, p.by, p.bz); p.mesh.rotation.x = 0; p.mesh.scale.setScalar(0.01); } }
        else if (p.mesh.scale.x < 1) p.mesh.scale.setScalar(Math.min(1, p.mesh.scale.x + dt * 3));
      }
      if (p.kind === 'pad') { p.sq *= Math.pow(0.02, dt); const k = Math.sin(t * 30) * p.sq; p.cap.scale.set(1 + k * 0.4, 1 - k * 0.6, 1 + k * 0.4); }
    }
    for (const c of W.critters) {
      if (!c.alive) {
        if (c.popT > 0) { c.popT -= dt; const s = Math.max(0.001, c.popT / 0.25); c.mesh.scale.set(1 + (1 - s) * 0.8, s, 1 + (1 - s) * 0.8); if (c.popT <= 0) c.mesh.visible = false; }
        continue;
      }
      const o = Math.sin(t * c.spd + c.ph);
      const nx = c.ox + c.ax * o * c.range, nz = c.oz + c.az * o * c.range;
      const vx = nx - c.x, vz = nz - c.z;
      c.x = nx; c.z = nz; c.y = c.plat.y;
      c.mesh.position.set(c.x, c.y, c.z);
      if (Math.abs(vx) + Math.abs(vz) > 1e-4) {
        const want = c.type === 'crab' ? Math.atan2(c.az, -c.ax) * 0 + Math.atan2(vx, vz) - Math.PI / 2 : Math.atan2(vx, vz);
        c.mesh.rotation.y += (want - c.mesh.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? 0 : 0;
        c.mesh.rotation.y = want;
      }
      const hop = Math.abs(Math.sin(t * 8 + c.ph));
      if (c.type === 'slime') c.body.scale.set(1 + (1 - hop) * 0.15, 0.85 + hop * 0.25, 1 + (1 - hop) * 0.15);
      else c.body.position.y = hop * 0.12;
    }
    for (const s of W.stars) {
      if (s.taken) { if (s.g.visible) { s.g.scale.multiplyScalar(1 + dt * 6); s.g.position.y += dt * 6; s.fade = (s.fade || 1) - dt * 2.5; if (s.fade <= 0) s.g.visible = false; } continue; }
      s.m.rotation.y = t * 2; s.g.position.y = s.y + Math.sin(t * 2.5 + s.idx) * 0.2;
      s.m.material.color.setHSL((t * 0.3 + s.idx * 0.33) % 1, 0.9, 0.62);
    }
    // coins: spin + collected pop
    for (let i = 0; i < W.coins.length; i++) {
      const c = W.coins[i];
      let sc = 1;
      if (c.taken) { c.t += dt; sc = Math.max(0, 1 - c.t * 5); if (c.t < 0.2) V.set(c.x, c.y + c.t * 6, c.z); else sc = 0; if (sc === 0) V.set(0, -999, 0); else V.set(c.x, c.y + c.t * 6, c.z); }
      else V.set(c.x, c.y + Math.sin(t * 3 + i * 0.5) * 0.08, c.z);
      E.set(0, t * 3 + i * 0.3, 0); Q.setFromEuler(E); S.setScalar(sc);
      M.compose(V, Q, S);
      W.coinMesh.setMatrixAt(i, M); W.coinRim.setMatrixAt(i, M);
    }
    W.coinMesh.instanceMatrix.needsUpdate = true; W.coinRim.instanceMatrix.needsUpdate = true;
    for (const f of W.anims) f(t);
  };
  W.update(0);
  return W;
}

// small decorative scene for menus (title / animal shop)
export function buildShowcase(themeKey = 'meadow') {
  const th = THEMES[themeKey];
  const R = rng(5);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(th.fog, 30, 120);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8d8a0, 1.55));
  const sun = new THREE.DirectionalLight(0xffffff, 2.1); sun.position.set(10, 20, 14); scene.add(sun);
  const sky = makeSky(th); scene.add(sky);
  const root = new THREE.Group();
  const isl = islandMesh(th, themeKey, 4.2, 5, R); root.add(isl);
  const deco = [['tree', -3.0, -1.6], ['tree', 3.1, -2.0], ['flower', -2.2, 1.5], ['flower', 2.4, 1.2], ['bush', 1.5, -2.8], ['flower', -1.0, -2.6], ['bush', -3.2, 0.4]];
  for (const [type, x, z] of deco) { const m = decorMesh(type, th, R); m.position.set(x, 0, z); root.add(m); }
  for (let i = 0; i < 7; i++) {
    const a = R() * 6.28, d = 18 + R() * 25, rr = 2.5 + R() * 3;
    const m = islandMesh(th, themeKey, rr, rr + 2, R); m.position.set(Math.cos(a) * d, -3 + R() * 8, -Math.abs(Math.sin(a)) * d - 6); root.add(m);
    const t = decorMesh('tree', th, R); t.position.copy(m.position); root.add(t);
  }
  for (let k = 0; k < 8; k++) {
    const cg = new THREE.Group(); const s = 1.5 + R() * 2;
    for (let j = 0; j < 4; j++) mesh(cg, SPHC, toon(0xffffff), [s, s * 0.6, s], [j * s * 0.9, (j % 2) * s * 0.3, 0]);
    cg.position.set((R() - 0.5) * 80, 6 + R() * 14, -30 - R() * 40); root.add(cg);
  }
  bake(root, scene);
  const coins = [];
  const m = padMesh(th); m.g.position.set(-2.6, 0, 0.6); m.g.scale.setScalar(0.7); scene.add(m.g);
  return { scene, sky, update(t) { coins.forEach((c, i) => { c.rotation.y = t * 2 + i; c.position.y = c.userData.y + Math.sin(t * 2 + i) * 0.15; }); } };
}
