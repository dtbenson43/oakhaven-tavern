// Procedural Cozy Medieval Soundscape & Sims-style UI Audio (Web Audio API)

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.ambientGain = null;
    this.ambientTimer = null;
  }

  toggle() {
    if (!this.enabled) {
      this.enable();
    } else {
      this.disable();
    }
    return this.enabled;
  }

  enable() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.16;
      this.ambientGain.connect(this.masterGain);
      this._startHearthAmbience();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    this.enabled = true;
    this.masterGain.gain.setTargetAtTime(0.28, this.ctx.currentTime, 0.08);
    this.playSelect();
  }

  disable() {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
  }

  _startHearthAmbience() {
    // Gentle filtered brown/pink noise crackle + warm tavern lute plucks occasionally
    const bufLen = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.2;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340;
    noise.connect(filter);
    filter.connect(this.ambientGain);
    noise.start();

    // Occasional gentle medieval lute/harp arpeggio notes in D Dorian
    const notes = [293.66, 329.63, 349.23, 440.0, 493.88, 523.25, 587.33];
    const playLute = () => {
      if (this.enabled && this.ctx && this.ctx.state === "running") {
        const freq = notes[Math.floor(Math.random() * notes.length)];
        this._pluck(freq, 0.07, 1.3);
        if (Math.random() < 0.45) {
          setTimeout(() => {
            if (this.enabled) {
              const f2 = notes[Math.floor(Math.random() * notes.length)];
              this._pluck(f2, 0.05, 1.1);
            }
          }, 260 + Math.random() * 180);
        }
      }
      this.ambientTimer = setTimeout(playLute, 2600 + Math.random() * 3400);
    };
    this.ambientTimer = setTimeout(playLute, 1500);
  }

  _pluck(freq, vol = 0.1, dur = 0.8) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playSelect() {
    if (!this.enabled || !this.ctx) return;
    this._pluck(587.33, 0.12, 0.22);
    setTimeout(() => this._pluck(880.0, 0.1, 0.28), 60);
  }

  playClue() {
    if (!this.enabled || !this.ctx) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      setTimeout(() => this._pluck(n, 0.11, 0.45), i * 75);
    });
  }

  playMagic() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.35);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.14, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  playFireball() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.45);
    const flt = this.ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = 600;
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  playArrow() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playLever() {
    if (!this.enabled || !this.ctx) return;
    this._pluck(165, 0.15, 0.12);
    setTimeout(() => this._pluck(120, 0.14, 0.16), 90);
  }

  playCheer() {
    if (!this.enabled || !this.ctx) return;
    [440, 554.37, 659.25, 880].forEach((n, i) => {
      setTimeout(() => this._pluck(n, 0.1, 0.55), i * 90);
    });
  }
}
