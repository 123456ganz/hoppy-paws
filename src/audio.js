// ============================================================================
// audio.js — every sound is synthesized with the Web Audio API (no audio files).
// Obeys YouTube: muted when ytgame says audio is disabled, suspended on pause.
// ============================================================================
export class Audio {
  constructor() {
    this.ctx = null; this.master = null; this.music = null; this.sfx = null;
    this.enabled = true; this.paused = false; this.musicOn = false; this.theme = { root: 60, tempo: 112 };
    this.nextNote = 0; this.step = 0; this.noise = null;
  }
  // AudioContext can only start after a user gesture; call from input handlers
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
      this.music = this.ctx.createGain(); this.music.gain.value = 0.32; this.music.connect(this.master);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.7; this.sfx.connect(this.master);
      const len = this.ctx.sampleRate * 0.5; const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate); const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      this.apply();
    } else this.apply();
  }
  setEnabled(on) { this.enabled = !!on; this.apply(); }
  setPaused(on) { this.paused = !!on; this.apply(); }
  apply() {
    if (!this.ctx) return;
    const live = this.enabled && !this.paused;
    this.master.gain.value = this.enabled ? 1 : 0;
    try { if (live && this.ctx.state === 'suspended') this.ctx.resume(); else if (!live && this.ctx.state === 'running') this.ctx.suspend(); } catch (e) { /* ignore */ }
  }
  get ok() { return this.ctx && this.enabled && !this.paused && this.ctx.state !== 'closed'; }

  tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, attack = 0.005, dest = null } = {}) {
    if (!this.ok) return;
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  noiseHit(dur, { vol = 0.2, freq = 2000, q = 1, delay = 0, dest = null, type = 'bandpass' } = {}) {
    if (!this.ok || !this.noise) return;
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx); s.start(t); s.stop(t + dur + 0.02);
  }
  // ---- sound effects
  coin(combo = 0) { const f = 988 * Math.pow(2, Math.min(combo, 14) / 12); this.tone(f, 0.08, { type: 'square', vol: 0.07 }); this.tone(f * 1.5, 0.22, { type: 'triangle', vol: 0.12, delay: 0.05 }); }
  jump() { this.tone(380, 0.18, { type: 'square', vol: 0.06, slide: 2.2 }); this.tone(520, 0.14, { type: 'sine', vol: 0.1, slide: 1.8 }); }
  doubleJump() { [660, 880, 1175].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.12, delay: i * 0.04 })); this.noiseHit(0.2, { vol: 0.05, freq: 6000 }); }
  boing() { this.tone(160, 0.45, { type: 'sine', vol: 0.35, slide: 4 }); this.tone(320, 0.3, { type: 'triangle', vol: 0.1, slide: 3, delay: 0.02 }); }
  dash() { this.noiseHit(0.25, { vol: 0.18, freq: 1200, q: 0.6 }); this.tone(300, 0.2, { type: 'sawtooth', vol: 0.04, slide: 2.5 }); }
  pop() { this.tone(900, 0.08, { type: 'sine', vol: 0.25, slide: 0.4 }); this.noiseHit(0.12, { vol: 0.12, freq: 3000 }); [1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.12, { type: 'triangle', vol: 0.08, delay: 0.06 + i * 0.05 })); }
  hurt() { this.tone(440, 0.3, { type: 'triangle', vol: 0.2, slide: 0.5 }); this.tone(330, 0.3, { type: 'sine', vol: 0.15, slide: 0.5, delay: 0.1 }); }
  fall() { this.tone(700, 0.6, { type: 'sine', vol: 0.18, slide: 0.25 }); }
  splash() { this.noiseHit(0.5, { vol: 0.25, freq: 800, q: 0.5, type: 'lowpass' }); }
  crumble() { this.noiseHit(0.3, { vol: 0.12, freq: 500, q: 0.8 }); }
  star() { [784, 988, 1175, 1568, 1976].forEach((f, i) => this.tone(f, 0.35, { type: 'triangle', vol: 0.14, delay: i * 0.07 })); this.noiseHit(0.6, { vol: 0.06, freq: 8000, delay: 0.1 }); }
  checkpoint() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, { type: 'square', vol: 0.06, delay: i * 0.08 })); }
  fever() { for (let i = 0; i < 8; i++) this.tone(523 * Math.pow(2, i / 7), 0.15, { type: 'triangle', vol: 0.1, delay: i * 0.04 }); }
  click() { this.tone(1200, 0.05, { type: 'sine', vol: 0.12 }); this.tone(1800, 0.06, { type: 'sine', vol: 0.06, delay: 0.03 }); }
  buy() { [659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.14, delay: i * 0.06 })); }
  fanfare() {
    const seq = [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.55], [1047, 0.7]];
    seq.forEach(([f, d]) => { this.tone(f, 0.3, { type: 'square', vol: 0.07, delay: d }); this.tone(f / 2, 0.3, { type: 'triangle', vol: 0.1, delay: d }); });
    for (let i = 0; i < 6; i++) this.noiseHit(0.3, { vol: 0.08, freq: 5000 + i * 500, delay: 0.9 + i * 0.12 });
  }

  // ---- cheerful background loop (scheduled from the game loop, so it freezes with the game)
  setMusic(on, theme) { this.musicOn = on; if (theme) this.theme = theme; if (this.ctx) this.nextNote = this.ctx.currentTime + 0.1; this.step = 0; }
  update() {
    if (!this.musicOn || !this.ok) return;
    const c = this.ctx, spb = 60 / this.theme.tempo / 2; // eighth notes
    if (this.nextNote < c.currentTime) this.nextNote = c.currentTime + 0.05;
    const mid = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const prog = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]];   // I V vi IV
    const mel = [12, 14, 16, 19, 16, 14, 12, -1, 11, 14, 19, 14, 11, 7, -1, 7, 12, 16, 21, 16, 12, 9, -1, 9, 12, 9, 5, 9, 12, 17, 16, 14];
    while (this.nextNote < c.currentTime + 0.25) {
      const s = this.step % 32, bar = Math.floor(s / 8), chord = prog[bar], r = this.theme.root;
      const t = this.nextNote - c.currentTime;
      if (s % 8 === 0) this.tone(mid(r - 24 + chord[0]), spb * 3.5, { type: 'triangle', vol: 0.22, delay: t, dest: this.music });
      if (s % 8 === 4) this.tone(mid(r - 12 + chord[0]), spb * 1.8, { type: 'triangle', vol: 0.14, delay: t, dest: this.music });
      if (s % 2 === 1) chord.forEach((n) => this.tone(mid(r + n), spb * 0.8, { type: 'sine', vol: 0.035, delay: t, dest: this.music }));
      const m = mel[s];
      if (m >= 0) { this.tone(mid(r + m), spb * 1.4, { type: 'triangle', vol: 0.1, delay: t, dest: this.music }); this.tone(mid(r + m + 12), spb * 0.5, { type: 'sine', vol: 0.03, delay: t, dest: this.music }); }
      if (s % 4 === 2) this.noiseHit(0.05, { vol: 0.04, freq: 9000, delay: t, dest: this.music });
      if (s % 8 === 0 || s % 8 === 5) this.tone(120, 0.12, { type: 'sine', vol: 0.18, slide: 0.4, delay: t, dest: this.music });
      this.nextNote += spb; this.step++;
    }
  }
}
