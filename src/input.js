// ============================================================================
// input.js — keyboard + mouse + touch (virtual stick, JUMP & DASH buttons).
// No pointer lock, no mouse aiming. Escape is never preventDefault()-ed.
// ============================================================================
export class Input {
  constructor(canvas, onGesture) {
    this.keys = new Set(); this.jumpQ = false; this.dashQ = false; this.jumpHeld = false; this.touchJumpHeld = false;
    this.sx = 0; this.sy = 0; this.stickId = null; this.camDX = 0; this.drag = null; this.active = false; this.touchMode = false;
    this.onPause = null;
    const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    window.addEventListener('keydown', (e) => {
      onGesture();
      if (e.code === 'Escape' || e.code === 'KeyP') { if (this.onPause && !e.repeat) this.onPause(); return; } // never preventDefault on Escape
      if (this.active && GAME_KEYS.includes(e.code) && !(e.target && e.target.tagName === 'BUTTON')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ') { this.jumpQ = true; this.jumpHeld = true; }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE' || e.code === 'KeyK' || e.code === 'KeyX') this.dashQ = true;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space' || e.code === 'KeyJ' || e.code === 'KeyZ') this.jumpHeld = false;
    });
    window.addEventListener('pointerdown', () => onGesture(), { passive: true });
    window.addEventListener('touchstart', () => { onGesture(); this.setTouch(true); }, { passive: true });

    // camera drag with the mouse (optional, camera also auto-follows)
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') this.drag = { x: e.clientX }; });
    window.addEventListener('pointermove', (e) => { if (this.drag && e.pointerType === 'mouse') { this.camDX += e.clientX - this.drag.x; this.drag.x = e.clientX; } });
    window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') this.drag = null; });

    // virtual stick
    const zone = document.getElementById('stickZone'), base = document.getElementById('stickBase'), knob = document.getElementById('stickKnob');
    this.base = base; this.knob = knob;
    zone.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      this.stickId = e.pointerId; this.ox = e.clientX; this.oy = e.clientY;
      try { zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      base.style.left = (e.clientX - 60) + 'px'; base.style.top = (e.clientY - 60) + 'px'; base.classList.add('on');
      knob.style.transform = 'translate(0px,0px)';
      this.setTouch(true);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId) return;
      let dx = e.clientX - this.ox, dy = e.clientY - this.oy; const L = Math.hypot(dx, dy), M = 52;
      if (L > M) { dx *= M / L; dy *= M / L; }
      this.sx = dx / M; this.sy = -dy / M;
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    });
    const end = (e) => { if (e.pointerId !== this.stickId) return; this.stickId = null; this.sx = this.sy = 0; base.classList.remove('on'); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    const btn = (id, down, up) => {
      const b = document.getElementById(id);
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); b.classList.add('down'); down(); });
      const u = () => { b.classList.remove('down'); if (up) up(); };
      b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointerleave', u);
    };
    btn('btnJump', () => { this.jumpQ = true; this.touchJumpHeld = true; }, () => { this.touchJumpHeld = false; });
    btn('btnDash', () => { this.dashQ = true; });
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) this.setTouch(true);
  }
  setTouch(on) { if (this.touchMode === on) return; this.touchMode = on; document.body.classList.toggle('touch', on); }
  get held() { return this.jumpHeld || this.touchJumpHeld; }
  move() {
    let x = this.sx, y = this.sy;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
    return { x, y };
  }
  consume() { const j = this.jumpQ, d = this.dashQ; this.jumpQ = false; this.dashQ = false; return { jump: j, dash: d }; }
  takeCam() { const d = this.camDX; this.camDX = 0; return d; }
  reset() { this.keys.clear(); this.jumpQ = this.dashQ = this.jumpHeld = this.touchJumpHeld = false; this.sx = this.sy = 0; this.stickId = null; if (this.base) this.base.classList.remove('on'); }
}
