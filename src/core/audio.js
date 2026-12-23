// ============================================================================
// Audio SFX prosedural (Web Audio API) — tanpa file audio eksternal.
// ============================================================================

export class AudioManager {
  constructor(settings) {
    this.ctx = null;
    this.master = null;
    this.volume = (settings?.volume ?? 70) / 100;
    this.muted = !!settings?.muted;
    this.noiseBuffer = null;
    this.hurtCooldown = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.ctx.destination);
        this._buildNoise();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  _buildNoise() {
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  apply(settings) {
    this.volume = (settings.volume ?? 70) / 100;
    this.muted = !!settings.muted;
    if (this.master) {
      this.master.gain.value = this.muted ? 0 : this.volume;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : this.volume;
  }

  _ready() {
    if (this.muted || !this.ctx || !this.master) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  }

  tone(freq, endFreq, dur, type = 'square', vol = 0.06, delay = 0, attack = 0.005) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  noise(dur, vol = 0.1, cutoff = 2200, delay = 0) {
    if (!this._ready() || !this.noiseBuffer) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + dur);
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  ui() { this.tone(520, 660, 0.06, 'triangle', 0.035); }
  countdown() { this.tone(420, 420, 0.12, 'square', 0.055); }
  go() {
    this.tone(660, 660, 0.1, 'square', 0.06);
    this.tone(990, 990, 0.16, 'square', 0.06, 0.08);
  }
  shoot() {
    this.noise(0.075, 0.13, 2400);
    this.tone(190, 62, 0.085, 'sawtooth', 0.065);
  }
  empty() { this.tone(900, 600, 0.03, 'square', 0.03); }
  reload() {
    this.tone(180, 240, 0.07, 'square', 0.045);
    this.tone(260, 340, 0.07, 'square', 0.045, 0.14);
    this.tone(360, 520, 0.08, 'triangle', 0.05, 0.32);
  }
  hit(headshot) {
    this.tone(headshot ? 1050 : 720, headshot ? 1480 : 960, 0.055, 'square', 0.05);
    if (headshot) this.tone(1500, 1950, 0.065, 'triangle', 0.045, 0.045);
  }
  kill() {
    [523, 784, 1046].forEach((f, i) => this.tone(f, f, 0.085, 'square', 0.05, i * 0.055));
  }
  hurt() {
    this.noise(0.16, 0.16, 900);
    this.tone(170, 58, 0.2, 'sawtooth', 0.075);
  }
  pickup() {
    [523, 659, 880].forEach((f, i) => this.tone(f, f, 0.075, 'triangle', 0.05, i * 0.05));
  }
  jump() { this.tone(220, 430, 0.09, 'square', 0.04); }
  dash() {
    this.noise(0.15, 0.11, 3400);
    this.tone(320, 980, 0.14, 'sawtooth', 0.045);
  }
  overdrive() {
    [440, 660, 880, 1320].forEach((f, i) => this.tone(f, f * 1.18, 0.09, 'square', 0.05, i * 0.055));
  }
  shieldUp() {
    [330, 494, 660, 988].forEach((f, i) => this.tone(f, f, 0.12, 'triangle', 0.055, i * 0.06));
  }
  combo(level) {
    const base = 500 + Math.min(level, 8) * 70;
    this.tone(base, base * 1.45, 0.09, 'square', 0.055);
    this.tone(base * 1.5, base * 2.1, 0.1, 'triangle', 0.045, 0.06);
  }
  newBest() {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, f, 0.12, 'square', 0.055, i * 0.09));
  }
  death() {
    this.tone(330, 80, 0.45, 'sawtooth', 0.08);
    this.noise(0.35, 0.1, 700, 0.05);
  }
  victory() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, f, 0.14, 'square', 0.055, i * 0.11));
  }
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, f, 0.2, 'sawtooth', 0.05, i * 0.14));
  }
}
