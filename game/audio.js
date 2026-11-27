// Oakhaven Hybrid Audio Engine — Adaptive Crossfade Fantasy Music, Spatial Tavern Ambience & Crisp SFX
// Uses compressed MP3 clips in ./audio/ decoded via Web Audio API, with gentle procedural fallback.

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
    this.buffers = new Map();
    this.loadingStarted = false;

    this.masterGain = null;
    this.sfxGain = null;
    this.musicTavernGain = null;
    this.musicBrawlGain = null;
    this.ambTavernGain = null;
    this.hearthGain = null;

    this.loopsStarted = false;
    this.musicMode = "tavern"; // "tavern" | "brawl"
    this.tavernProximity = 0.85;
    this._lastPlayTime = new Map();
  }

  toggle() {
    if (!this.enabled) this.enable();
    else this.disable();
    return this.enabled;
  }

  enable() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.72;
      this.sfxGain.connect(this.masterGain);

      this.musicTavernGain = this.ctx.createGain();
      this.musicTavernGain.gain.value = 0.0001;
      this.musicTavernGain.connect(this.masterGain);

      this.musicBrawlGain = this.ctx.createGain();
      this.musicBrawlGain.gain.value = 0.0001;
      this.musicBrawlGain.connect(this.masterGain);

      this.ambTavernGain = this.ctx.createGain();
      this.ambTavernGain.gain.value = 0.0001;
      this.ambTavernGain.connect(this.masterGain);

      this.hearthGain = this.ctx.createGain();
      this.hearthGain.gain.value = 0.09;
      this.hearthGain.connect(this.masterGain);

      this._startHearthCrackle();
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.75, now, 0.14);

    if (!this.loadingStarted) {
      this.loadingStarted = true;
      this._preloadAll();
    } else if (!this.loopsStarted) {
      this._tryStartLoops();
    }
    this._applyMusicMix(0.6);
    this.playSelect();
  }

  disable() {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  async _preloadAll() {
    const entries = Object.entries(AUDIO_MANIFEST);
    // Load music & ambience first so music begins playing within a fraction of a second!
    const priority = entries.filter(([k]) => k.startsWith("music_") || k.startsWith("amb_"));
    const rest = entries.filter(([k]) => !k.startsWith("music_") && !k.startsWith("amb_"));

    await Promise.all(priority.map(([k, url]) => this._loadBuffer(k, url)));
    this._tryStartLoops();

    // Load SFX in small parallel batches
    const batch = 8;
    for (let i = 0; i < rest.length; i += batch) {
      await Promise.all(rest.slice(i, i + batch).map(([k, url]) => this._loadBuffer(k, url)));
    }
  }

  async _loadBuffer(key, url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.buffers.set(key, buf);
    } catch (e) {
      // Graceful fallback to synth if offline or decode fails
    }
  }

  _tryStartLoops() {
    if (this.loopsStarted || !this.ctx) return;
    const startLoop = (key, targetGain) => {
      const buf = this.buffers.get(key);
      if (!buf) return false;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(targetGain);
      src.start(0);
      return true;
    };
    const startedAny =
      startLoop("music_tavern", this.musicTavernGain) |
      startLoop("music_brawl", this.musicBrawlGain) |
      startLoop("amb_tavern", this.ambTavernGain);
    if (startedAny) {
      this.loopsStarted = true;
      this._applyMusicMix(0.9);
    }
  }

  _startHearthCrackle() {
    // Subtle cozy fireplace rumble layered quietly beneath the real tavern crowd & music
    const bufLen = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.0;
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
    this._applyMusicMix(1.2);
  }

  _applyMusicMix(timeConstant = 0.8) {
    if (!this.ctx || !this.musicTavernGain || !this.musicBrawlGain) return;
    const now = this.ctx.currentTime;
    const isBrawl = this.musicMode === "brawl";
    this.musicTavernGain.gain.setTargetAtTime(isBrawl ? 0.0001 : 0.32, now, timeConstant);
    this.musicBrawlGain.gain.setTargetAtTime(isBrawl ? 0.34 : 0.0001, now, timeConstant);
  }

  // Dynamically swell tavern crowd murmur when zoomed near The Golden Tankard!
  updateListener(camX, camY, camZoom) {
    if (!this.enabled || !this.ctx || !this.ambTavernGain) return;
    const dist = Math.hypot(camX - TAVERN_CX, camY - TAVERN_CY);
    const distFactor = Math.max(0, Math.min(1, 1 - dist / 950));
    const zoomFactor = Math.max(0.45, Math.min(1.15, camZoom * 0.85));
    const brawlBoost = this.musicMode === "brawl" ? 1.25 : 1.0;
    const targetAmb = (0.03 + 0.21 * distFactor * zoomFactor) * brawlBoost;
    this.ambTavernGain.gain.setTargetAtTime(targetAmb, this.ctx.currentTime, 0.25);
  }

  _playSfx(key, { vol = 0.55, rateMin = 0.94, rateMax = 1.06, minIntervalMs = 55 } = {}) {
    if (!this.enabled || !this.ctx) return false;
    const nowMs = performance.now();
    const last = this._lastPlayTime.get(key) || 0;
    if (nowMs - last < minIntervalMs) return true;
    this._lastPlayTime.set(key, nowMs);

    const buf = this.buffers.get(key);
    if (!buf) return false;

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

  _pluckFallback(freq, vol = 0.1, dur = 0.35) {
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

  // --- PUBLIC SFX CUES ---

  playSelect() {
    if (!this._playSfx("sfx_select", { vol: 0.42, rateMin: 0.98, rateMax: 1.04 })) {
      this._pluckFallback(587.33, 0.12, 0.22);
    }
  }

  playVoice(ch) {
    if (!ch) return;
    if (ch.isCreature) {
      this._playSfx("sfx_vo_creature", { vol: 0.42, rateMin: 0.88, rateMax: 1.18, minIntervalMs: 250 });
    } else if (FEMALE_IDS.has(ch.id)) {
      this._playSfx("sfx_vo_female", { vol: 0.34, rateMin: 0.94, rateMax: 1.08, minIntervalMs: 250 });
    } else {
      const rate = ch.id === "grimjaw" ? 0.78 : ch.id === "cedric" ? 0.88 : 1.0;
      this._playSfx("sfx_vo_male", { vol: 0.34, rateMin: rate - 0.05, rateMax: rate + 0.05, minIntervalMs: 250 });
    }
  }

  playClue() {
    if (!this._playSfx("sfx_clue", { vol: 0.62, rateMin: 0.99, rateMax: 1.02 })) {
      this._pluckFallback(784, 0.12, 0.4);
    }
  }

  playCoin() {
    if (!this._playSfx("sfx_coin", { vol: 0.5, rateMin: 0.95, rateMax: 1.06 })) {
      this._pluckFallback(988, 0.1, 0.2);
    }
  }

  playGlass() {
    if (!this._playSfx("sfx_glass", { vol: 0.48, rateMin: 0.94, rateMax: 1.08 })) {
      this._pluckFallback(1240, 0.08, 0.18);
    }
  }

  playAleSplash() {
    this._playSfx("sfx_ale_splash", { vol: 0.45, rateMin: 0.9, rateMax: 1.1 });
  }

  playLever() {
    if (!this._playSfx("sfx_lever", { vol: 0.55, rateMin: 0.9, rateMax: 1.08 })) {
      this._pluckFallback(165, 0.15, 0.14);
    }
  }

  playSword() {
    const key = Math.random() < 0.5 ? "sfx_sword_1" : "sfx_sword_2";
    if (!this._playSfx(key, { vol: 0.56, rateMin: 0.92, rateMax: 1.1 })) {
      this._pluckFallback(220, 0.14, 0.15);
    }
  }

  playAxe() {
    if (!this._playSfx("sfx_axe", { vol: 0.62, rateMin: 0.85, rateMax: 0.98 })) {
      this._pluckFallback(120, 0.18, 0.2);
    }
  }

  playArrow() {
    if (!this._playSfx("sfx_arrow", { vol: 0.52, rateMin: 0.94, rateMax: 1.08 })) {
      this._pluckFallback(620, 0.12, 0.14);
    }
  }

  playMagic() {
    if (!this._playSfx("sfx_magic", { vol: 0.55, rateMin: 0.95, rateMax: 1.06 })) {
      this._pluckFallback(520, 0.12, 0.35);
    }
  }

  playRicochet() {
    if (!this._playSfx("sfx_ricochet", { vol: 0.58, rateMin: 0.96, rateMax: 1.06 })) {
      this._pluckFallback(660, 0.12, 0.25);
    }
  }

  playFireball() {
    if (!this._playSfx("sfx_fireball", { vol: 0.65, rateMin: 0.9, rateMax: 1.04 })) {
      this._pluckFallback(140, 0.16, 0.4);
    }
  }

  playTeleport() {
    if (!this._playSfx("sfx_teleport", { vol: 0.56, rateMin: 0.95, rateMax: 1.08 })) {
      this._pluckFallback(740, 0.12, 0.3);
    }
  }

  playSonic() {
    if (!this._playSfx("sfx_sonic", { vol: 0.48, rateMin: 1.05, rateMax: 1.18 })) {
      this._pluckFallback(440, 0.1, 0.25);
    }
  }

  playSlime() {
    this._playSfx("sfx_slime", { vol: 0.52, rateMin: 0.92, rateMax: 1.12 });
  }

  playSpore() {
    this._playSfx("sfx_spore", { vol: 0.54, rateMin: 0.9, rateMax: 1.08 });
  }

  playGasp() {
    this._playSfx("sfx_gasp", { vol: 0.52, rateMin: 0.95, rateMax: 1.05 });
  }

  playCheer() {
    if (!this._playSfx("sfx_cheer", { vol: 0.6, rateMin: 0.96, rateMax: 1.05 })) {
      this._pluckFallback(880, 0.1, 0.4);
    }
  }

  playLaugh() {
    this._playSfx("sfx_laugh", { vol: 0.46, rateMin: 0.88, rateMax: 1.04 });
  }
}
