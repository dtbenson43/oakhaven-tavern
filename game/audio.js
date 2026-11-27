// Oakhaven Hybrid Audio Engine — Instant Gesture Unlock (Desktop + iOS Safari), Adaptive Music & Punchy SFX

const AUDIO_MANIFEST = {
  music_tavern:   "./audio/music_tavern.mp3",
  music_brawl:    "./audio/music_brawl.mp3",
  amb_tavern:     "./audio/amb_tavern.mp3",
  sfx_sword_1:    "./audio/sfx_sword_1.mp3",
  sfx_sword_2:    "./audio/sfx_sword_2.mp3",
  sfx_axe:        "./audio/sfx_axe.mp3",
  sfx_arrow:      "./audio/sfx_arrow.mp3",
  sfx_magic:      "./audio/sfx_magic.mp3",
  sfx_ricochet:   "./audio/sfx_ricochet.mp3",
  sfx_fireball:   "./audio/sfx_fireball.mp3",
  sfx_teleport:   "./audio/sfx_teleport.mp3",
  sfx_sonic:      "./audio/sfx_sonic.mp3",
  sfx_slime:      "./audio/sfx_slime.mp3",
  sfx_spore:      "./audio/sfx_spore.mp3",
  sfx_lever:      "./audio/sfx_lever.mp3",
  sfx_glass:      "./audio/sfx_glass.mp3",
  sfx_ale_splash: "./audio/sfx_ale_splash.mp3",
  sfx_clue:       "./audio/sfx_clue.mp3",
  sfx_coin:       "./audio/sfx_coin.mp3",
  sfx_select:     "./audio/sfx_select.mp3",
  sfx_cheer:      "./audio/sfx_cheer.mp3",
  sfx_gasp:       "./audio/sfx_gasp.mp3",
  sfx_laugh:      "./audio/sfx_laugh.mp3",
  sfx_vo_male:    "./audio/sfx_vo_male.mp3",
  sfx_vo_female:  "./audio/sfx_vo_female.mp3",
  sfx_vo_creature:"./audio/sfx_vo_creature.mp3",
};

const FEMALE_IDS = new Set(["maren", "lyra", "pip", "clara"]);
const TAVERN_CX = 17.8 * 64;
const TAVERN_CY = 8.2 * 64;

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.userMuted = false;
    this.rawCache = new Map();
    this.buffers = new Map();
    this.decoding = new Set();

    this.masterGain = null;
    this.sfxGain = null;
    this.musicTavernGain = null;
    this.musicBrawlGain = null;
    this.ambTavernGain = null;
    this.hearthGain = null;

    this.loopNodes = {};
    this.loopsStarted = false;
    this.musicMode = "tavern"; // "tavern" | "brawl"
    this._lastPlayTime = new Map();
    this._unlockAudioEl = null;

    // Pre-fetch raw MP3 bytes immediately so audio starts instantaneously on first user tap!
    this._prefetchBytes();
  }

  async _prefetchBytes() {
    const entries = Object.entries(AUDIO_MANIFEST);
    const priority = entries.filter(([k]) => k.startsWith("music_") || k.startsWith("amb_"));
    const rest = entries.filter(([k]) => !k.startsWith("music_") && !k.startsWith("amb_"));

    const fetchOne = async ([key, url]) => {
      try {
        const res = await fetch(`${url}?v=3`);
        if (!res.ok) return;
        const arr = await res.arrayBuffer();
        this.rawCache.set(key, arr);
        if (this.ctx) this._decodeOne(key);
      } catch {}
    };

    await Promise.all(priority.map(fetchOne));
    const batch = 8;
    for (let i = 0; i < rest.length; i += batch) {
      await Promise.all(rest.slice(i, i + batch).map(fetchOne));
    }
  }

  // Call synchronously inside ANY pointerdown/click gesture to unlock iOS & Desktop audio cleanly!
  unlockFromGesture() {
    if (this.userMuted || this.enabled) return false;
    this.enable(true);
    return this.enabled;
  }

  toggle() {
    if (!this.enabled) {
      this.userMuted = false;
      this.enable(false);
    } else {
      this.userMuted = true;
      this.disable();
    }
    return this.enabled;
  }

  enable(silentChime = false) {
    // Tell iOS 17+ Safari to route Web Audio through the Media channel (works even when ringer switch is muted!)
    try {
      if ("audioSession" in navigator) {
        navigator.audioSession.type = "playback";
      }
    } catch {}

    // Play a tiny silent HTML5 audio clip synchronously to wake older iOS Safari media channel
    try {
      if (!this._unlockAudioEl) {
        const el = document.createElement("audio");
        el.setAttribute("playsinline", "");
        el.src =
          "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
        this._unlockAudioEl = el;
      }
      this._unlockAudioEl.play().catch(() => {});
    } catch {}

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 1.0;
      this.sfxGain.connect(this.masterGain);

      this.musicTavernGain = this.ctx.createGain();
      this.musicTavernGain.gain.value = this.musicMode === "tavern" ? 0.48 : 0.0001;
      this.musicTavernGain.connect(this.masterGain);

      this.musicBrawlGain = this.ctx.createGain();
      this.musicBrawlGain.gain.value = this.musicMode === "brawl" ? 0.5 : 0.0001;
      this.musicBrawlGain.connect(this.masterGain);

      this.ambTavernGain = this.ctx.createGain();
      this.ambTavernGain.gain.value = 0.22;
      this.ambTavernGain.connect(this.masterGain);

      this.hearthGain = this.ctx.createGain();
      this.hearthGain.gain.value = 0.08;
      this.hearthGain.connect(this.masterGain);

      this._startHearthCrackle();
    }

    // Synchronous silent buffer burst inside user gesture unlocks Web Audio immediately on Safari/Chrome
    try {
      const silent = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = silent;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {}

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.01, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(1.0, now + 0.25);

    // Decode all prefetched buffers & start any music/ambience loops as soon as ready
    for (const key of this.rawCache.keys()) {
      this._decodeOne(key);
    }
    this._ensureLoopsPlaying();
    this._applyMusicMix(0.4);

    if (!silentChime) this.playSelect();
  }

  disable() {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  async _decodeOne(key) {
    if (!this.ctx || this.buffers.has(key) || this.decoding.has(key)) return;
    const raw = this.rawCache.get(key);
    if (!raw) return;
    this.decoding.add(key);
    try {
      // Slice a fresh copy because decodeAudioData detaches the ArrayBuffer
      const buf = await this.ctx.decodeAudioData(raw.slice(0));
      this.buffers.set(key, buf);
      if (key.startsWith("music_") || key.startsWith("amb_")) {
        this._ensureLoopsPlaying();
      }
    } catch {
      // Ignore corrupt/cancelled decode; synth fallback remains active
    } finally {
      this.decoding.delete(key);
    }
  }

  _ensureLoopsPlaying() {
    if (!this.ctx || !this.enabled) return;
    const ensure = (key, targetGain) => {
      if (this.loopNodes[key]) return;
      const buf = this.buffers.get(key);
      if (!buf) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(targetGain);
      src.start(0);
      this.loopNodes[key] = src;
      this.loopsStarted = true;
    };
    ensure("music_tavern", this.musicTavernGain);
    ensure("music_brawl", this.musicBrawlGain);
    ensure("amb_tavern", this.ambTavernGain);
    if (this.loopsStarted) {
      this._applyMusicMix(0.6);
    }
  }

  _startHearthCrackle() {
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
    filter.frequency.value = 320;
    noise.connect(filter);
    filter.connect(this.hearthGain);
    noise.start();
  }

  setMusicMode(mode) {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this._applyMusicMix(1.0);
  }

  _applyMusicMix(timeConstant = 0.7) {
    if (!this.ctx || !this.musicTavernGain || !this.musicBrawlGain) return;
    const now = this.ctx.currentTime;
    const isBrawl = this.musicMode === "brawl";
    this.musicTavernGain.gain.setTargetAtTime(isBrawl ? 0.0001 : 0.48, now, timeConstant);
    this.musicBrawlGain.gain.setTargetAtTime(isBrawl ? 0.5 : 0.0001, now, timeConstant);
  }

  updateListener(camX, camY, camZoom) {
    if (!this.enabled || !this.ctx || !this.ambTavernGain) return;
    if (this.ctx.state === "suspended") return;
    const dist = Math.hypot(camX - TAVERN_CX, camY - TAVERN_CY);
    const distFactor = Math.max(0, Math.min(1, 1 - dist / 980));
    const zoomFactor = Math.max(0.5, Math.min(1.2, camZoom * 0.9));
    const brawlBoost = this.musicMode === "brawl" ? 1.25 : 1.0;
    const targetAmb = (0.03 + 0.22 * distFactor * zoomFactor) * brawlBoost;
    this.ambTavernGain.gain.setTargetAtTime(targetAmb, this.ctx.currentTime, 0.25);
  }

  _playSfx(key, { vol = 0.85, rateMin = 0.94, rateMax = 1.06, minIntervalMs = 50 } = {}) {
    if (!this.enabled || !this.ctx) return false;
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    const nowMs = performance.now();
    const last = this._lastPlayTime.get(key) || 0;
    if (nowMs - last < minIntervalMs) return true;
    this._lastPlayTime.set(key, nowMs);

    const buf = this.buffers.get(key);
    if (!buf) {
      if (this.rawCache.has(key)) this._decodeOne(key);
      return false;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rateMin + Math.random() * (rateMax - rateMin);
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.sfxGain);
    src.start(0);
    return true;
  }

  _pluckFallback(freq, vol = 0.22, dur = 0.35) {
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
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // --- PUBLIC SFX CUES (balanced loud & clear!) ---

  playSelect() {
    if (!this._playSfx("sfx_select", { vol: 0.72, rateMin: 0.98, rateMax: 1.04 })) {
      this._pluckFallback(587.33, 0.22, 0.22);
    }
  }

  playVoice(ch) {
    if (!ch) return;
    if (ch.isCreature) {
      this._playSfx("sfx_vo_creature", { vol: 0.72, rateMin: 0.88, rateMax: 1.18, minIntervalMs: 250 });
    } else if (FEMALE_IDS.has(ch.id)) {
      this._playSfx("sfx_vo_female", { vol: 0.62, rateMin: 0.94, rateMax: 1.08, minIntervalMs: 250 });
    } else {
      const rate = ch.id === "grimjaw" ? 0.78 : ch.id === "cedric" ? 0.88 : 1.0;
      this._playSfx("sfx_vo_male", { vol: 0.62, rateMin: rate - 0.05, rateMax: rate + 0.05, minIntervalMs: 250 });
    }
  }

  playClue() {
    if (!this._playSfx("sfx_clue", { vol: 0.92, rateMin: 0.99, rateMax: 1.02 })) {
      this._pluckFallback(784, 0.24, 0.4);
    }
  }

  playCoin() {
    if (!this._playSfx("sfx_coin", { vol: 0.78, rateMin: 0.95, rateMax: 1.06 })) {
      this._pluckFallback(988, 0.2, 0.2);
    }
  }

  playGlass() {
    if (!this._playSfx("sfx_glass", { vol: 0.76, rateMin: 0.94, rateMax: 1.08 })) {
      this._pluckFallback(1240, 0.16, 0.18);
    }
  }

  playAleSplash() {
    this._playSfx("sfx_ale_splash", { vol: 0.75, rateMin: 0.9, rateMax: 1.1 });
  }

  playLever() {
    if (!this._playSfx("sfx_lever", { vol: 0.85, rateMin: 0.9, rateMax: 1.08 })) {
      this._pluckFallback(165, 0.25, 0.14);
    }
  }

  playSword() {
    const key = Math.random() < 0.5 ? "sfx_sword_1" : "sfx_sword_2";
    if (!this._playSfx(key, { vol: 0.88, rateMin: 0.92, rateMax: 1.1 })) {
      this._pluckFallback(220, 0.24, 0.15);
    }
  }

  playAxe() {
    if (!this._playSfx("sfx_axe", { vol: 0.94, rateMin: 0.85, rateMax: 0.98 })) {
      this._pluckFallback(120, 0.28, 0.2);
    }
  }

  playArrow() {
    if (!this._playSfx("sfx_arrow", { vol: 0.84, rateMin: 0.94, rateMax: 1.08 })) {
      this._pluckFallback(620, 0.22, 0.14);
    }
  }

  playMagic() {
    if (!this._playSfx("sfx_magic", { vol: 0.86, rateMin: 0.95, rateMax: 1.06 })) {
      this._pluckFallback(520, 0.22, 0.35);
    }
  }

  playRicochet() {
    if (!this._playSfx("sfx_ricochet", { vol: 0.88, rateMin: 0.96, rateMax: 1.06 })) {
      this._pluckFallback(660, 0.22, 0.25);
    }
  }

  playFireball() {
    if (!this._playSfx("sfx_fireball", { vol: 0.96, rateMin: 0.9, rateMax: 1.04 })) {
      this._pluckFallback(140, 0.28, 0.4);
    }
  }

  playTeleport() {
    if (!this._playSfx("sfx_teleport", { vol: 0.85, rateMin: 0.95, rateMax: 1.08 })) {
      this._pluckFallback(740, 0.22, 0.3);
    }
  }

  playSonic() {
    if (!this._playSfx("sfx_sonic", { vol: 0.78, rateMin: 1.05, rateMax: 1.18 })) {
      this._pluckFallback(440, 0.2, 0.25);
    }
  }

  playSlime() {
    this._playSfx("sfx_slime", { vol: 0.82, rateMin: 0.92, rateMax: 1.12 });
  }

  playSpore() {
    this._playSfx("sfx_spore", { vol: 0.84, rateMin: 0.9, rateMax: 1.08 });
  }

  playGasp() {
    this._playSfx("sfx_gasp", { vol: 0.82, rateMin: 0.95, rateMax: 1.05 });
  }

  playCheer() {
    if (!this._playSfx("sfx_cheer", { vol: 0.9, rateMin: 0.96, rateMax: 1.05 })) {
      this._pluckFallback(880, 0.2, 0.4);
    }
  }

  playLaugh() {
    this._playSfx("sfx_laugh", { vol: 0.76, rateMin: 0.88, rateMax: 1.04 });
  }
}
