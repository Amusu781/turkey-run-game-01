// audio.js — every sound in Turkey Run is synthesized with WebAudio.
// No audio files are loaded, so the game plays fully offline.
// A tiny plucked melody loops under play; each event has its own short voice.

const NOTE = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99 };

// A jaunty autumn-harvest loop: cornfield jig in C major, 8 bars of eighth notes.
const MELODY = [
  ['E4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['E4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
  ['F4', 1], ['A4', 1], ['G4', 1], ['E4', 1], ['D4', 1], ['E4', 1], ['C4', 2], ['C4', 1],
  ['E4', 1], ['G4', 1], ['C5', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['E4', 1], ['D4', 1],
  ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 2], ['G4', 1], ['C5', 1], ['C4', 2],
];

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.melodyStep = 0;
    this.musicOn = false;
  }

  // Browsers require a user gesture before audio starts; call from the
  // first key press or click, never on page load.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, when = 0, lowpass = 1200) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  // The turkey's signature: three descending gobbles.
  gobble() {
    this.tone(320, 0.09, 'square', 0.16, 0, 190);
    this.tone(300, 0.09, 'square', 0.16, 0.11, 170);
    this.tone(270, 0.13, 'square', 0.18, 0.22, 140);
  }

  flap() {
    this.noise(0.14, 0.22, 0, 900);
  }

  jump() {
    this.tone(280, 0.12, 'sine', 0.14, 0, 520);
  }

  pickupCorn() {
    this.tone(660, 0.09, 'triangle', 0.2);
    this.tone(880, 0.12, 'triangle', 0.2, 0.07);
  }

  feather() {
    this.tone(523, 0.1, 'sine', 0.18);
    this.tone(784, 0.14, 'sine', 0.18, 0.08);
    this.tone(1046, 0.18, 'sine', 0.16, 0.16);
  }

  dash() {
    this.noise(0.22, 0.25, 0, 2400);
    this.tone(220, 0.2, 'sawtooth', 0.08, 0, 660);
  }

  shield() {
    this.tone(392, 0.12, 'triangle', 0.18);
    this.tone(523, 0.2, 'triangle', 0.18, 0.1);
  }

  // Farmer spots the turkey: a sharp two-note alarm.
  spotted() {
    this.tone(466, 0.14, 'sawtooth', 0.16);
    this.tone(622, 0.2, 'sawtooth', 0.16, 0.13);
  }

  hit() {
    this.tone(180, 0.25, 'sawtooth', 0.22, 0, 60);
    this.noise(0.2, 0.25, 0, 700);
  }

  knifeWhizz() {
    this.noise(0.16, 0.14, 0, 3200);
  }

  ovenWhoosh() {
    this.noise(0.35, 0.2, 0, 500);
    this.tone(90, 0.3, 'sine', 0.14, 0, 50);
  }

  levelClear() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, i * 0.09));
  }

  caught() {
    [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, 'sawtooth', 0.16, i * 0.16));
  }

  escaped() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.2, i * 0.11));
    this.gobble();
  }

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.melodyStep = 0;
    const stepMs = 210;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const [name, beats] = MELODY[this.melodyStep % MELODY.length];
      this.tone(NOTE[name], 0.19 * beats, 'triangle', 0.07);
      this.tone(NOTE[name] / 2, 0.19 * beats, 'sine', 0.05);
      this.melodyStep += beats;
    }, stepMs);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
