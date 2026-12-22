// Tiny synthesized sound: engine hum, pickups, boosts, hits and fanfares.
// Everything is generated with WebAudio, so the game ships no audio files.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // A sawtooth through a lowpass makes a passable little kart engine.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedRatio, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 62 + Math.abs(speedRatio) * 175 + (boosting ? 42 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(520 + Math.abs(speedRatio) * 1500, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.045 + Math.abs(speedRatio) * 0.05, t, 0.09);
  }

  tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  pickup() { this.tone(880, 0.12, 'triangle', 0.2); this.tone(1318, 0.18, 'triangle', 0.2, null, 0.08); }
  rouletteDone() { this.tone(1568, 0.22, 'square', 0.1); }
  boost() { this.noise(0.5, 0.26, 1400); this.tone(320, 0.45, 'sawtooth', 0.1, 980); }
  driftBoost(tier) { this.noise(0.4, 0.22, 1100 + tier * 500); this.tone(420 + tier * 160, 0.35, 'triangle', 0.16, 900 + tier * 300); }
  hit() { this.noise(0.3, 0.3, 420); this.tone(190, 0.32, 'square', 0.16, 70); }
  spinOut() { this.tone(720, 0.7, 'triangle', 0.18, 140); }
  shieldUp() { this.tone(520, 0.3, 'sine', 0.18, 1040); }
  shieldPop() { this.tone(1040, 0.25, 'sine', 0.2, 260); this.noise(0.2, 0.16, 2000); }
  launch() { this.noise(0.45, 0.2, 1800); this.tone(500, 0.4, 'sawtooth', 0.08, 1400); }
  slickDrop() { this.tone(300, 0.2, 'sine', 0.16, 120); }
  pad() { this.tone(660, 0.3, 'triangle', 0.18, 1320); }
  bump() { this.noise(0.12, 0.18, 300); }
  countBeep(final) { this.tone(final ? 1046 : 523, final ? 0.55 : 0.22, 'square', 0.16); }
  lap() { this.tone(784, 0.16, 'triangle', 0.2); this.tone(1175, 0.26, 'triangle', 0.2, null, 0.13); }
  fanfare() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.22, null, i * 0.16));
  }
  click() { this.tone(700, 0.07, 'triangle', 0.14); }
}
