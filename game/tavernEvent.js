// The Golden Tankard Mystery — 4-Act Living Tavern Brawl, Aimed Combat, Extra Brawlers & Particle FX

import { TILE_SIZE, WAYPOINTS } from "./mapData.js";

export const CLUE_DEFS = [
  { id: "clue_chest",  title: "The Warded Cask",    summary: "Bram's ornate chest hums with purple arcane deflection runes." },
  { id: "clue_lever",  title: "Scorched Lever",     summary: "The cellar grate lever bears fresh scorch marks from a stray spell!" },
  { id: "clue_keg",    title: "Sticky Ale Tracks",  summary: "Green slime prints lead straight from the cellar grate to Maren's honey-ale keg." },
  { id: "clue_alden",  title: "Alden's Misfire",    summary: "Alden accidentally ricocheted his revealing bolt off the chest onto the lever." },
  { id: "clue_cedric", title: "Cedric's Warning",   summary: "Old Cedric spotted yellow lizard eyes watching from beneath the iron grate." },
  { id: "clue_krix",   title: "Krix the Trickster", summary: "A teleporting lizard snuck in through the brook drain to heist the Baron's gold!" },
];

export const ACTS = [
  {
    index: 0,
    tag: "ACT I",
    title: "The Boast & The Bet",
    duration: 20,
    ticker: "Wagers & whispers over the Baron's Gilded Cask in the Tavern!",
    desc: "Merchant Bram shows off a shimmering locked chest in The Golden Tankard while Sir Rowan, Lyra, Grimjaw the Orc, and Alden argue over strange rumbling beneath the cellar grate.",
  },
  {
    index: 1,
    tag: "ACT II",
    title: "The Arcane Spill!",
    duration: 16,
    ticker: "ZAP! Alden's spell ricochets—cellar raiders burst into the Tavern!",
    desc: "Alden's revealing bolt bounces off the warded chest straight into the cellar lever! Krix, Nix the Goblin, Gloop the Slime, Puff, and Swoop the Bat storm onto the tavern rug!",
  },
  {
    index: 2,
    tag: "ACT III",
    title: "The Grand Tavern Brawl!",
    duration: 24,
    ticker: "Swords, orc axes, arrows, sonic waves & fireballs erupt in the Tavern!",
    desc: "Grimjaw jumps in swinging his massive axe, Sir Rowan clashes blades with Nix, Lyra fires aimed arrows at Swoop & Krix, Alden hurls a blazing Fireball, and Guard Marcus charges in!",
  },
  {
    index: 3,
    tag: "ACT IV",
    title: "Victory Toast & Village Calm",
    duration: 26,
    ticker: "Golden confetti & free rounds at The Golden Tankard after the brawl!",
    desc: "The cellar crew retreats, the Baron's Cask pops open with gleaming gold, Grimjaw and the heroes raise a toast, and Garrick strolls in right after the chaos ends.",
  },
];

function cardinalDir(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "down" : "up";
}

export class TavernEventDirector {
  constructor(map, chars, sound, onEventNotify) {
    this.map = map;
    this.chars = chars;
    this.byId = new Map(chars.map((c) => [c.id, c]));
    this.sound = sound;
    this.onEventNotify = onEventNotify;

    this.actIndex = 0;
    this.actTime = 0;
    this.scriptedActsEnabled = true;
    this.firedBeats = new Set();
    this.foundClues = new Set();

    // Live transient VFX, aimed projectiles, combat particles & callouts
    this.vfxList = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.scheduledCallbacks = [];

    this.leverProp = map.props.find((p) => p.id === "cellar_lever");
    this.chestProp = map.props.find((p) => p.id === "baron_chest");
    this.doorProp = map.props.find((p) => p.id === "tavern_door");

    this.startAct(0, true);
  }

  get currentAct() {
    return ACTS[this.actIndex];
  }

  get actProgress() {
    return Math.min(1, this.actTime / this.currentAct.duration);
  }

  discoverClue(clueId) {
    if (!clueId || this.foundClues.has(clueId)) return false;
    const def = CLUE_DEFS.find((c) => c.id === clueId);
    if (!def) return false;
    this.foundClues.add(clueId);
    this.sound.playClue();
    if (this.onEventNotify) {
      this.onEventNotify({
        type: "clue",
        clue: def,
        count: this.foundClues.size,
        total: CLUE_DEFS.length,
      });
    }
    return true;
  }

  advanceToNextAct() {
    const next = (this.actIndex + 1) % ACTS.length;
    this.startAct(next, false);
  }

  toggleLeverManually() {
    if (!this.leverProp) return;
    this.sound.playLever();
    const isOpen = this.leverProp.key === "c_lever_4";
    this.leverProp.key = isOpen ? "c_lever_1" : "c_lever_4";
    this.spawnDust(this.leverProp.x, this.leverProp.y + 8);
    this.emitSparks(this.leverProp.x, this.leverProp.y - 6, 12, "#ffd078");
    if (!isOpen && this.actIndex === 0) {
      this.startAct(1, false);
    }
  }

  ringBarBell() {
    this.sound.playGlass();
    const maren = this.byId.get("maren");
    if (maren) {
      maren.say("Coming right up—fresh Golden Tankard ale!", 3.8, "icon_beer");
      this.emitAleSplash(maren.x + 28, maren.y - 14, 10);
    }
    for (const id of ["tomas", "clara", "garrick", "grimjaw"]) {
      const ch = this.byId.get(id);
      if (ch && !ch.scripted) {
        ch.moveToWaypoint(this.map, "tavern_bar_patron2", 1.0, "Answering the tavern bell!");
      }
    }
  }

  _schedule(delay, fn) {
    this.scheduledCallbacks.push({ t: delay, fn });
  }

  startAct(index, isInitial = false) {
    this.actIndex = index;
    this.actTime = 0;
    this.firedBeats.clear();
    this.scheduledCallbacks.length = 0;

    // Crossfade adaptive medieval music between cozy Tavern and energetic Brawl!
    this.sound.setMusicMode(index === 1 || index === 2 ? "brawl" : "tavern");

    const act = ACTS[index];
    if (!isInitial && this.onEventNotify) {
      this.onEventNotify({ type: "act", act });
    }

    const rowan = this.byId.get("rowan");
    const lyra = this.byId.get("lyra");
    const alden = this.byId.get("alden");
    const bram = this.byId.get("bram");
    const maren = this.byId.get("maren");
    const cedric = this.byId.get("cedric");
    const marcus = this.byId.get("marcus");
    const garrick = this.byId.get("garrick");
    const grimjaw = this.byId.get("grimjaw");
    const krix = this.byId.get("krix");
    const nix = this.byId.get("nix");
    const gloop = this.byId.get("gloop");
    const puff = this.byId.get("puff");
    const swoop = this.byId.get("swoop");

    for (const c of this.chars) {
      c.scripted = false;
      c.clearAction();
      c.pendingMoveDone = null;
      c.speech = null;
      c.speechTimer = 0;
    }

    if (index === 0) {
      // ACT I — The Boast & The Bet
      if (this.leverProp) this.leverProp.key = "c_lever_1";
      if (this.chestProp) this.chestProp.key = "c_chest_closed";
      if (this.doorProp) this.doorProp.key = "c_bigdoor_1";

      for (const cr of [krix, nix, gloop, puff, swoop]) cr.visible = false;
      for (const ch of [rowan, lyra, alden, bram, maren, cedric, grimjaw]) ch.scripted = true;

      if (isInitial) {
        this._place(maren, "tavern_bar_behind", "right");
        this._place(rowan, "tavern_carpet_west", "right");
        this._place(lyra, "tavern_carpet_east", "left");
        this._place(grimjaw, "tavern_table_se", "up");
        this._place(alden, "tavern_lever_front", "right");
        this._place(bram, "tavern_chest_front", "left");
        this._place(cedric, "tavern_hearth_left", "down");
      } else {
        maren.moveToWaypoint(this.map, "tavern_bar_behind", 1.0, "Tending the tavern bar");
        rowan.moveToWaypoint(this.map, "tavern_carpet_west", 1.0, "Striding to the tavern hearth");
        lyra.moveToWaypoint(this.map, "tavern_carpet_east", 1.05, "Inspecting Bram's cask");
        grimjaw.moveToWaypoint(this.map, "tavern_table_se", 1.0, "Swigging honey-ale at his table");
        alden.moveToWaypoint(this.map, "tavern_lever_front", 1.0, "Studying strange mana readings");
        bram.moveToWaypoint(this.map, "tavern_chest_front", 1.0, "Guarding the Baron's Cask");
        cedric.moveToWaypoint(this.map, "tavern_hearth_left", 0.9, "Warming up by the hearth");
      }

      bram.playClip("grap_left");
      bram.activity = "Boasting about the Baron's Cask";
      rowan.activity = "Wagering over the locked chest";
      lyra.activity = "Eyeing the chest suspiciously";
      grimjaw.activity = "Enjoying honey-ale (itching for action)";
      alden.activity = "Sensing arcane energy nearby";
      maren.activity = "Pouring honey-ale behind the bar";
      cedric.activity = "Whispering cellar warnings";
    } else if (index === 1) {
      // ACT II — The Arcane Spill!
      for (const ch of [rowan, lyra, alden, bram, maren, cedric, grimjaw, krix, nix, gloop, puff, swoop]) {
        ch.scripted = true;
      }
      alden.moveToWaypoint(this.map, "tavern_hearth_right", 1.15, "Aiming a revealing spell at the Cask!");
      bram.moveToWaypoint(this.map, "tavern_chest_front", 1.1, "Holding onto his prized cask!");
      rowan.moveToWaypoint(this.map, "tavern_carpet_west", 1.1, "Watching Alden's spell nervously");
      lyra.moveToWaypoint(this.map, "tavern_carpet_east", 1.15, "Stepping back with bow ready");
      grimjaw.moveToWaypoint(this.map, "tavern_table_se", 1.1, "Grinning at the brewing trouble");
    } else if (index === 2) {
      // ACT III — The Grand Tavern Brawl!
      for (const ch of [rowan, lyra, alden, bram, maren, cedric, marcus, grimjaw, krix, nix, gloop, puff, swoop]) {
        ch.scripted = true;
      }
      if (this.leverProp) this.leverProp.key = "c_lever_4";

      // Ensure all cellar raiders are visibly inside the tavern even if user skipped straight to Act III!
      if (!krix.visible) { this._place(krix, "tavern_carpet_east", "left"); krix.visible = true; }
      if (!nix.visible) { this._place(nix, "tavern_carpet_center", "left"); nix.visible = true; }
      if (!gloop.visible) { this._place(gloop, "tavern_grate_south", "left"); gloop.visible = true; }
      if (!puff.visible) { this._place(puff, "tavern_hearth_right", "down"); puff.visible = true; }
      if (!swoop.visible) { this._place(swoop, "tavern_chest_front", "left"); swoop.visible = true; }

      marcus.moveToWaypoint(this.map, "tavern_door_inside", 1.48, "Sprinting into the Tavern!");
      marcus.say("Hold fast! Town Watch incoming!", 3.4, "icon_shield");
    } else if (index === 3) {
      // ACT IV — Victory Toast & Calm Interlude
      for (const ch of [rowan, lyra, alden, marcus, maren, bram, garrick, grimjaw, krix, nix, gloop, puff, swoop]) {
        ch.scripted = true;
      }
      if (this.chestProp) this.chestProp.key = "c_chest_full2";
      if (this.leverProp) this.leverProp.key = "c_lever_1";
      garrick.moveToWaypoint(this.map, "tavern_door_inside", 1.08, "Finally arriving at the Tavern");
    }
  }

  _place(ch, wpKey, facing = "down") {
    const wp = WAYPOINTS[wpKey];
    if (!ch || !wp) return;
    ch.x = wp.col * TILE_SIZE;
    ch.y = wp.row * TILE_SIZE;
    ch.path = [];
    ch.facing = facing;
  }

  _once(beatId, triggerTime, fn) {
    if (this.actTime >= triggerTime && !this.firedBeats.has(beatId)) {
      this.firedBeats.add(beatId);
      fn();
    }
  }

  // =========================================================================
  // ACCURATELY AIMED MELEE & RANGED COMBAT HELPERS
  // =========================================================================

  _engageMelee(attacker, target, opts = {}) {
    if (!attacker || !target || !attacker.visible || !target.visible) return;
    const {
      reach = 50,
      speedMul = 1.35,
      sparkColor = "#ffe28a",
      ringColor = "255, 224, 130",
      hitDelay = 0.28,
      speech = null,
      speechIcon = null,
      callout = null,
      calloutColor = "#ffe28a",
      aleSplash = false,
      spores = false,
      daze = 0,
      impulse = 135,
    } = opts;

    const side = attacker.x <= target.x ? -1 : 1;
    const destCol = Math.max(12.6, Math.min(22.6, (target.x + side * reach) / TILE_SIZE));
    const destRow = Math.max(5.5, Math.min(10.8, target.y / TILE_SIZE));

    const executeSwing = () => {
      if (!attacker.visible || !target.visible) return;
      const dx = target.x - attacker.x;
      const dy = target.y - attacker.y;
      const dir = cardinalDir(dx, dy);
      attacker.facing = dir;
      attacker.playClip(`attack_${dir}`);
      if (speech) attacker.say(speech, 3.0, speechIcon);

      // Slight dust under attacker's feet on lunge
      this.spawnDust(attacker.x, attacker.y + 4);

      this._schedule(hitDelay, () => {
        if (!target.visible) return;
        const midX = (attacker.x + target.x) * 0.5;
        const midY = (attacker.y + target.y) * 0.5 - 22;

        // Impact hit feedback on target
        target.takeHit(attacker.x, attacker.y, impulse, daze);
        const hitDir = cardinalDir(attacker.x - target.x, attacker.y - target.y);
        const targetClip =
          target.sprite === "warrior"
            ? "hit"
            : hitDir === "left" || hitDir === "right"
            ? `hit_${hitDir}`
            : "hit_down";
        target.playClip(targetClip);

        // Rich impact particles right between attacker & target!
        this.emitSparks(midX, midY, 16, sparkColor);
        this.emitRing(midX, midY, 54, ringColor, 0.36);
        if (aleSplash) {
          this.emitAleSplash(target.x, target.y - 18, 14);
          this.sound.playAleSplash();
        }
        if (spores) {
          this.emitSporeCloud(attacker.x, attacker.y - 16, 20);
          this.sound.playSpore();
        } else if (attacker.sprite === "orc") {
          this.sound.playAxe();
        } else {
          this.sound.playSword();
        }
        if (callout) this.addFloatingText(callout, target.x, target.y - 44, calloutColor);
      });
    };

    const currDist = Math.hypot(target.x - attacker.x, target.y - attacker.y);
    if (currDist <= reach + 24) {
      executeSwing();
    } else {
      attacker.moveToWaypoint(this.map, { col: destCol, row: destRow }, speedMul, `Closing in on ${target.name}!`, executeSwing);
    }
  }

  _fireAimedProjectile(attacker, targetOrPoint, kind, opts = {}) {
    if (!attacker || !attacker.visible) return;
    const isChar = Boolean(targetOrPoint && "sprite" in targetOrPoint);
    const getGoal = () =>
      isChar
        ? { x: targetOrPoint.x, y: targetOrPoint.y - 22 }
        : { x: targetOrPoint.x, y: targetOrPoint.y };

    const goal = getGoal();
    const dx = goal.x - attacker.x;
    const dy = goal.y - (attacker.y - 22);
    const dir = cardinalDir(dx, dy);
    attacker.facing = dir;

    if (kind === "arrow") {
      attacker.playClip(`attack_${dir}`);
    } else if (kind === "magic") {
      attacker.playClip(`attack_magic_${dir}`);
    } else if (kind === "fireball") {
      attacker.playClip(`attack_fireball_${dir}`);
    } else if (kind === "sonic") {
      attacker.playClip(`attack_${dir}`);
    }

    if (opts.speech) attacker.say(opts.speech, 3.2, opts.speechIcon || null);

    const launchDelay = opts.launchDelay ?? (kind === "arrow" ? 0.25 : 0.32);
    this._schedule(launchDelay, () => {
      if (!attacker.visible) return;
      const g2 = getGoal();
      const sx = attacker.x + (dir === "right" ? 18 : dir === "left" ? -18 : 0);
      const sy = attacker.y - 24 + (dir === "down" ? 10 : dir === "up" ? -10 : 0);

      if (kind === "arrow") this.sound.playArrow();
      else if (kind === "fireball") this.sound.playFireball();
      else if (kind === "sonic") this.sound.playSonic();
      else this.sound.playMagic();

      this.projectiles.push({
        kind,
        x: sx,
        y: sy,
        targetChar: isChar ? targetOrPoint : null,
        tx: g2.x,
        ty: g2.y,
        speed: opts.speed || (kind === "arrow" ? 460 : kind === "fireball" ? 310 : 340),
        angle: Math.atan2(g2.y - sy, g2.x - sx),
        age: 0,
        maxAge: 2.2,
        onImpact: opts.onImpact || null,
      });
    });
  }

  // =========================================================================
  // PARTICLE & VFX EMITTERS
  // =========================================================================

  spawnAtlasVfx(clipKey, x, y, vx = 0, vy = 0, scale = 1.9, glow = null) {
    this.vfxList.push({ type: "atlas", clipKey, x, y, vx, vy, time: 0, scale, glow });
  }

  spawnFrameVfx(prefix, count, x, y, fps = 16, scale = 1.9, glow = null) {
    this.vfxList.push({ type: "frames", prefix, count, x, y, vx: 0, vy: 0, time: 0, fps, scale, glow });
  }

  spawnDust(x, y) {
    this.spawnFrameVfx("fx_dust_f_", 10, x, y, 16, 1.7);
  }

  spawnTeleportFx(x, y) {
    this.spawnFrameVfx("fx_tele_floor_", 14, x, y, 18, 2.0, { radius: 95, color: "120, 235, 195", intensity: 0.6 });
    this.spawnFrameVfx("fx_tele_body_", 14, x, y, 18, 2.0);
    this.emitMagicStars(x, y - 18, 18, "#6ef2c4");
    this.emitRing(x, y - 6, 62, "110, 245, 195", 0.48);
  }

  emitSparks(x, y, count = 14, color = "#ffe28a") {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 190;
      this.particles.push({
        kind: "spark",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 30,
        gravity: 260,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.28,
        size: 2.2 + Math.random() * 2.2,
        color,
      });
    }
  }

  emitRing(x, y, maxRadius = 60, rgb = "255, 220, 120", maxLife = 0.42) {
    this.particles.push({
      kind: "ring",
      x,
      y,
      radius: 8,
      maxRadius,
      life: 0,
      maxLife,
      rgb,
    });
  }

  emitFireBurst(x, y) {
    this.emitRing(x, y, 86, "255, 130, 42", 0.48);
    this.emitSparks(x, y, 26, "#ffae42");
    this.emitSparks(x, y, 12, "#fff2a8");
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 75;
      this.particles.push({
        kind: "smoke",
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        size: 7 + Math.random() * 9,
        rgb: i % 3 === 0 ? "255, 145, 50" : "92, 82, 74",
      });
    }
  }

  emitMagicStars(x, y, count = 14, color = "#88d8ff") {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 35 + Math.random() * 110;
      this.particles.push({
        kind: "star",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        size: 3 + Math.random() * 3.5,
        rot: Math.random() * Math.PI,
        color,
      });
    }
  }

  emitAleSplash(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      const spd = 65 + Math.random() * 130;
      this.particles.push({
        kind: "droplet",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        gravity: 340,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        size: 2.8 + Math.random() * 2.4,
        color: i % 3 === 0 ? "#fff6d6" : "#f0a92e",
      });
    }
  }

  emitSporeCloud(x, y, count = 18) {
    this.emitRing(x, y, 72, "185, 118, 255", 0.45);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * 90;
      this.particles.push({
        kind: "smoke",
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
        size: 6 + Math.random() * 8,
        rgb: i % 2 === 0 ? "188, 120, 255" : "116, 238, 165",
      });
    }
  }

  emitConfetti(x, y, count = 34) {
    const colors = ["#f7d26a", "#ff8a5b", "#6be5a4", "#7ac8ff", "#ff6b9d"];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        kind: "confetti",
        x: x + (Math.random() - 0.5) * 260,
        y: y - 40 - Math.random() * 110,
        vx: (Math.random() - 0.5) * 65,
        vy: 30 + Math.random() * 55,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.4,
        size: 3.5 + Math.random() * 3,
        color: colors[i % colors.length],
      });
    }
  }

  addFloatingText(text, x, y, color = "#f5d896") {
    this.floatingTexts.push({ text, x, y, vy: -28, life: 0, maxLife: 2.0, color });
  }

  // =========================================================================
  // MAIN UPDATE LOOP
  // =========================================================================

  update(dt, assets) {
    if (this.scriptedActsEnabled) {
      this.actTime += dt;

      // Run delayed combat impact callbacks
      for (let i = this.scheduledCallbacks.length - 1; i >= 0; i--) {
        const sc = this.scheduledCallbacks[i];
        sc.t -= dt;
        if (sc.t <= 0) {
          this.scheduledCallbacks.splice(i, 1);
          sc.fn();
        }
      }

      if (this.actIndex === 0) this._updateAct1();
      else if (this.actIndex === 1) this._updateAct2();
      else if (this.actIndex === 2) this._updateAct3();
      else if (this.actIndex === 3) this._updateAct4();
    }

    // Update aimed projectiles with continuous trails!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.targetChar && p.targetChar.visible) {
        p.tx = p.targetChar.x;
        p.ty = p.targetChar.y - 22;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      p.angle = Math.atan2(dy, dx);
      const step = p.speed * dt;

      // Live flight trail particles
      if (p.kind === "fireball") {
        this.particles.push({
          kind: "smoke",
          x: p.x + (Math.random() - 0.5) * 6,
          y: p.y + (Math.random() - 0.5) * 6,
          vx: -Math.cos(p.angle) * 28,
          vy: -Math.sin(p.angle) * 28 - 14,
          life: 0,
          maxLife: 0.32,
          size: 7 + Math.random() * 4,
          rgb: Math.random() < 0.65 ? "255, 138, 42" : "255, 224, 110",
        });
      } else if (p.kind === "magic") {
        this.particles.push({
          kind: "star",
          x: p.x + (Math.random() - 0.5) * 8,
          y: p.y + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 24,
          vy: (Math.random() - 0.5) * 24,
          life: 0,
          maxLife: 0.34,
          size: 3.5,
          rot: p.age * 6,
          color: "#8ce2ff",
        });
      } else if (p.kind === "arrow") {
        this.particles.push({
          kind: "spark",
          x: p.x,
          y: p.y,
          vx: -Math.cos(p.angle) * 40,
          vy: -Math.sin(p.angle) * 40,
          gravity: 0,
          life: 0,
          maxLife: 0.14,
          size: 1.8,
          color: "rgba(255, 250, 225, 0.85)",
        });
      } else if (p.kind === "sonic") {
        if (Math.random() < 0.45) {
          this.emitRing(p.x, p.y, 24, "196, 128, 255", 0.22);
        }
      }

      if (dist <= step + 10 || p.age >= p.maxAge) {
        p.x = p.tx;
        p.y = p.ty;
        if (p.onImpact) p.onImpact(p.x, p.y);
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }

    // Update transient atlas/frame VFX
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const fx = this.vfxList[i];
      fx.time += dt;
      fx.x += fx.vx * dt;
      fx.y += fx.vy * dt;
      if (fx.type === "atlas") {
        const clip = assets.clips.vfx?.[fx.clipKey];
        if (!clip || fx.time >= clip.frames / clip.fps) this.vfxList.splice(i, 1);
      } else if (fx.type === "frames") {
        if (fx.time >= fx.count / fx.fps) this.vfxList.splice(i, 1);
      }
    }

    // Update combat particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.kind === "ring") {
        pt.radius = 8 + (pt.maxRadius - 8) * (1 - Math.pow(1 - pt.life / pt.maxLife, 2));
      } else {
        pt.x += (pt.vx || 0) * dt;
        pt.y += (pt.vy || 0) * dt;
        if (pt.gravity) pt.vy += pt.gravity * dt;
        if (pt.vrot) pt.rot += pt.vrot * dt;
      }
    }

    // Update floating callouts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.y += ft.vy * dt;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }

    if (this.scriptedActsEnabled && this.actTime >= this.currentAct.duration) {
      this.advanceToNextAct();
    }
  }

  // =========================================================================
  // 4-ACT TAVERN CHOREOGRAPHY
  // =========================================================================

  _updateAct1() {
    const rowan = this.byId.get("rowan");
    const lyra = this.byId.get("lyra");
    const alden = this.byId.get("alden");
    const bram = this.byId.get("bram");
    const maren = this.byId.get("maren");
    const cedric = this.byId.get("cedric");
    const grimjaw = this.byId.get("grimjaw");

    this._once("a1_1", 0.9, () => {
      bram.facing = "left";
      bram.playClip("grap_left");
      bram.say("Behold! The Baron's Gilded Cask—priceless gold inside!", 4.2, "icon_coin");
      this.sound.playCoin();
    });

    this._once("a1_2", 4.5, () => {
      rowan.faceToward(bram.x, bram.y);
      rowan.say("Priceless? Ten crowns says it's booby-trapped, Bram!", 4.0, "icon_sword");
    });

    this._once("a1_3", 8.0, () => {
      grimjaw.faceToward(rowan.x, rowan.y);
      grimjaw.say("HAR! Count me in if anything jumps outta that box!", 3.8, "icon_beer");
      this.sound.playLaugh();
    });

    this._once("a1_4", 11.4, () => {
      lyra.faceToward(22.5 * TILE_SIZE, 5.9 * TILE_SIZE);
      lyra.say("Shh—do you hear rattling under the iron grate?", 3.6, "icon_shield");
      cedric.say("Told ya! Yellow eyes peeked up at the ale kegs!", 3.8, "icon_beer");
      this.sound.playGlass();
    });

    this._once("a1_5", 15.2, () => {
      maren.say("Not my honey-ale again! Alden, inspect that lock!", 3.6, "icon_beer");
      alden.faceToward(bram.x, bram.y);
      alden.say("Stand back! A tiny, *completely safe* detection spell…", 4.0, "icon_magic");
      alden.activity = "Charging an arcane detection spell";
    });
  }

  _updateAct2() {
    const rowan = this.byId.get("rowan");
    const lyra = this.byId.get("lyra");
    const alden = this.byId.get("alden");
    const bram = this.byId.get("bram");
    const maren = this.byId.get("maren");
    const cedric = this.byId.get("cedric");
    const grimjaw = this.byId.get("grimjaw");
    const krix = this.byId.get("krix");
    const nix = this.byId.get("nix");
    const gloop = this.byId.get("gloop");
    const puff = this.byId.get("puff");
    const swoop = this.byId.get("swoop");

    this._once("a2_cast", 1.3, () => {
      // Aimed magic bolt from Alden's staff straight to Baron's Chest, then ricochet straight into Cellar Lever!
      const chestPt = this.chestProp
        ? { x: this.chestProp.x, y: this.chestProp.y - 20 }
        : { x: 23.1 * TILE_SIZE, y: 5.5 * TILE_SIZE };
      const leverPt = this.leverProp
        ? { x: this.leverProp.x, y: this.leverProp.y - 12 }
        : { x: 20.5 * TILE_SIZE, y: 5.3 * TILE_SIZE };

      this._fireAimedProjectile(alden, chestPt, "magic", {
        speech: "Revelio Arcanum!",
        speechIcon: "icon_magic",
        speed: 350,
        onImpact: (ix, iy) => {
          this.emitMagicStars(ix, iy, 20, "#d49cff");
          this.emitRing(ix, iy, 58, "200, 130, 255", 0.4);
          this.addFloatingText("✦ DEFLECTED! ✦", ix, iy - 26, "#d7a8ff");
          this.sound.playRicochet();

          // Leg 2: Ricochet straight from Chest into Cellar Lever!
          this.projectiles.push({
            kind: "magic",
            x: ix,
            y: iy,
            targetChar: null,
            tx: leverPt.x,
            ty: leverPt.y,
            speed: 380,
            angle: Math.atan2(leverPt.y - iy, leverPt.x - ix),
            age: 0,
            maxAge: 1.5,
            onImpact: (lx, ly) => {
              if (this.leverProp) this.leverProp.key = "c_lever_4";
              this.spawnDust(lx, ly + 12);
              this.emitSparks(lx, ly, 20, "#ffcb6b");
              this.emitRing(lx, ly, 62, "255, 195, 95", 0.42);
              this.addFloatingText("CLANG! GRATE UNLOCKED!", lx, ly - 24, "#ffbe6b");
              this.sound.playLever();
              alden.say("Oops!! It bounced right off the warded chest!", 3.6, "icon_magic");
              for (const ch of [maren, bram, alden]) ch.needs.composure = 32;
            },
          });
        },
      });
    });

    this._once("a2_emerge1", 4.6, () => {
      // Gloop, Puff & Nix pour out of the unlocked cellar grate!
      this.sound.playGasp();
      this.sound.playSlime();
      this._place(gloop, "tavern_grate", "down");
      gloop.visible = true;
      this.spawnDust(gloop.x, gloop.y);
      this.emitAleSplash(gloop.x, gloop.y - 10, 12);
      gloop.moveToWaypoint(this.map, "tavern_grate_south", 1.15, "Bouncing out for honey-ale!");
      gloop.say("*BLOOP!* Honey-ale!!", 3.4, "icon_beer");

      this._place(nix, "tavern_grate", "left");
      nix.visible = true;
      nix.moveToWaypoint(this.map, "tavern_carpet_center", 1.25, "Dashing into the brawl!");
      nix.say("Shiny mugs AND gold?! MINE!", 3.6, "icon_coin");

      this._place(puff, "tavern_grate", "left");
      puff.visible = true;
      puff.moveToWaypoint(this.map, "tavern_hearth_right", 1.05, "Scuttling onto the carpet");
    });

    this._once("a2_krix_bat", 7.8, () => {
      // Krix warps dramatically onto the crimson rug + Swoop flutters out!
      const dest = WAYPOINTS.tavern_carpet_east;
      krix.x = dest.col * TILE_SIZE;
      krix.y = dest.row * TILE_SIZE;
      krix.visible = true;
      krix.facing = "left";
      this.sound.playTeleport();
      this.spawnTeleportFx(krix.x, krix.y);
      krix.playClip("teleport");
      krix.activity = "Warping in to heist the Cask!";
      krix.say("*Hiss-hehe!* Thanks for unlocking the grate, mage!", 3.8, "icon_coin");
      this.addFloatingText("⚡ WARP!", krix.x, krix.y - 46, "#6ef2c4");

      this._place(swoop, "tavern_grate", "left");
      swoop.visible = true;
      this.emitRing(swoop.x, swoop.y - 20, 48, "195, 130, 255", 0.35);
      swoop.moveToWaypoint(this.map, { col: 21.6, row: 6.4 }, 1.15, "Swooping from the cellar!");
    });

    this._once("a2_react", 11.2, () => {
      bram.moveToWaypoint(this.map, "tavern_bar_patron2", 1.35, "Scrambling behind the bar!");
      maren.say("GUARD!! A whole cellar gang is in my tavern!", 3.8, "icon_beer");
      cedric.say("AHA!! I TOLD YOU ALL!!", 3.2);
      rowan.say("Steel yourself, fiends! Sir Rowan has this!", 3.4, "icon_sword");
      grimjaw.say("BRAWL TIME!! Stand aside, little knight!", 3.6, "icon_sword");
      lyra.moveToWaypoint(this.map, "tavern_table_sw", 1.25, "Taking high-angle archery cover!");
    });
  }

  _updateAct3() {
    const rowan = this.byId.get("rowan");
    const lyra = this.byId.get("lyra");
    const alden = this.byId.get("alden");
    const maren = this.byId.get("maren");
    const marcus = this.byId.get("marcus");
    const grimjaw = this.byId.get("grimjaw");
    const krix = this.byId.get("krix");
    const nix = this.byId.get("nix");
    const gloop = this.byId.get("gloop");
    const puff = this.byId.get("puff");
    const swoop = this.byId.get("swoop");

    // 1. Sir Rowan closes in & swings aimed broadsword right into Nix the Goblin!
    this._once("a3_rowan_vs_nix", 0.8, () => {
      this._engageMelee(rowan, nix, {
        reach: 52,
        sparkColor: "#fff0a8",
        ringColor: "255, 224, 130",
        speech: "HYAAH! Drop that ale mug, goblin!",
        speechIcon: "icon_sword",
        callout: "CLANG!",
        calloutColor: "#ffe494",
        aleSplash: true,
        daze: 1.4,
      });
    });

    // 2. Grimjaw the Orc charges straight into Krix & cleaves with massive axe + shockwave!
    this._once("a3_grimjaw_vs_krix", 3.0, () => {
      this._engageMelee(grimjaw, krix, {
        reach: 58,
        speedMul: 1.4,
        sparkColor: "#ffae5c",
        ringColor: "255, 162, 72",
        hitDelay: 0.34,
        speech: "RAAAH! Taste Grimjaw's cleaver!",
        speechIcon: "icon_sword",
        callout: "WHAM!!",
        calloutColor: "#ffb86c",
        impulse: 180,
        daze: 1.6,
      });
    });

    // 3. Nix counter-slashes Sir Rowan!
    this._once("a3_nix_counter", 5.2, () => {
      this._engageMelee(nix, rowan, {
        reach: 46,
        sparkColor: "#9ef0a5",
        ringColor: "145, 240, 155",
        speech: "Watch the shins, tin-can!",
        callout: "ZING!",
        calloutColor: "#b8f7c0",
        impulse: 95,
      });
    });

    // 4. Swoop the Bat fires an aimed purple Sonic Wave right at Lyra -> Lyra dodge-rolls & fires aimed arrow back!
    this._once("a3_swoop_vs_lyra", 7.4, () => {
      this._fireAimedProjectile(swoop, lyra, "sonic", {
        speech: "*SCREE-EEK!*",
        speed: 310,
        onImpact: (ix, iy) => {
          this.emitRing(ix, iy, 56, "196, 128, 255", 0.38);
          this.emitMagicStars(ix, iy, 12, "#d8a8ff");
          // Lyra dodge-rolls smoothly and fires dead-on arrow back at Swoop!
          const rollDir = lyra.x < 17 * TILE_SIZE ? "right" : "left";
          lyra.facing = rollDir;
          lyra.playClip(`rolling_${rollDir}`, {
            onDone: () => {
              this._fireAimedProjectile(lyra, swoop, "arrow", {
                speech: "Bullseye—right out of the rafters!",
                speechIcon: "icon_shield",
                speed: 480,
                onImpact: (bx, by) => {
                  swoop.takeHit(lyra.x, lyra.y, 150, 1.5);
                  swoop.playClip("hit_down");
                  this.emitSparks(bx, by, 16, "#ffe69c");
                  this.emitRing(bx, by, 48, "255, 232, 150", 0.32);
                  this.addFloatingText("THWACK!", bx, by - 26, "#ffe69c");
                  swoop.moveToWaypoint(this.map, "tavern_grate", 1.4, "Retreating downstairs!");
                },
              });
            },
          });
        },
      });
    });

    // 5. Puff unleashes a dramatic 128x128 Spore Slam near Alden & Grimjaw!
    this._once("a3_puff_slam", 10.6, () => {
      this._engageMelee(puff, grimjaw, {
        reach: 52,
        sparkColor: "#d69eff",
        ringColor: "185, 118, 255",
        speech: "*POOF!* Spore cloud!",
        callout: "POOF!",
        calloutColor: "#dda8ff",
        spores: true,
        impulse: 90,
      });
    });

    // 6. Krix lunges with his spear at Rowan, then Lyra pins Krix with an aimed arrow!
    this._once("a3_krix_vs_lyra", 12.6, () => {
      this._engageMelee(krix, rowan, {
        reach: 56,
        sparkColor: "#78f5c8",
        ringColor: "110, 245, 195",
        speech: "Outta my way, shiny knight!",
        callout: "JAB!",
        calloutColor: "#8ef7d2",
        impulse: 110,
      });
      this._schedule(1.2, () => {
        this._fireAimedProjectile(lyra, krix, "arrow", {
          speech: "Pinned your cape, lizard!",
          speechIcon: "icon_shield",
          speed: 490,
          onImpact: (kx, ky) => {
            krix.takeHit(lyra.x, lyra.y, 130, 1.8);
            krix.playClip("hit_left");
            this.emitSparks(kx, ky, 16, "#fff2a8");
            this.addFloatingText("PINNED!", kx, ky - 28, "#f5d896");
          },
        });
      });
    });

    // 7. Alden hurls an aimed FIREBALL straight into Gloop the Slime!
    this._once("a3_alden_fireball", 15.2, () => {
      alden.activity = "Hurling an aimed Fireball!";
      this._fireAimedProjectile(alden, gloop, "fireball", {
        speech: "Stand back—Aimed Tavern Fireball!",
        speechIcon: "icon_magic",
        speed: 330,
        onImpact: (fx, fy) => {
          this.emitFireBurst(fx, fy);
          this.spawnAtlasVfx("fireball_right", fx, fy, 0, 0, 1.85, {
            radius: 190,
            color: "255, 128, 42",
            intensity: 0.85,
          });
          this.emitAleSplash(fx, fy, 22);
          this.sound.playSlime();
          this.sound.playAleSplash();
          maren.say("ALDEN! NOT ON MY CARPET!!", 3.6, "icon_beer");
          gloop.playClip("die_b", {
            onDone: () => { gloop.visible = false; },
          });
          this.addFloatingText("BOOM! (Fizzy Ale Splash!)", fx, fy - 34, "#ffae5c");
          // Raiders scatter toward the grate!
          puff.moveToWaypoint(this.map, "tavern_grate", 1.35, "Scuttling back downstairs!");
          puff.say("Too spicy!! Going home!", 2.8);
          nix.moveToWaypoint(this.map, "tavern_grate", 1.4, "Fleeing the Fireball!");
          nix.say("Yikes—hot mage! Retreat!", 2.8);
        },
      });
    });

    // 8. Guard Marcus storms through the wide-open double doors & raiders dive down the grate!
    this._once("a3_marcus_finish", 18.6, () => {
      if (this.doorProp) this.doorProp.key = "c_bigdoor_3";
      marcus.moveToWaypoint(this.map, "tavern_carpet_center", 1.35, "Restoring order!");
      marcus.say("Halt in the name of Oakhaven!", 3.4, "icon_shield");
    });

    this._once("a3_raiders_hide", 21.0, () => {
      const gx = WAYPOINTS.tavern_grate.col * TILE_SIZE;
      const gy = WAYPOINTS.tavern_grate.row * TILE_SIZE;
      for (const cr of [puff, nix, swoop]) {
        if (cr.visible) {
          cr.visible = false;
          this.spawnDust(gx, gy);
        }
      }
    });
  }

  _updateAct4() {
    const rowan = this.byId.get("rowan");
    const lyra = this.byId.get("lyra");
    const alden = this.byId.get("alden");
    const bram = this.byId.get("bram");
    const maren = this.byId.get("maren");
    const marcus = this.byId.get("marcus");
    const garrick = this.byId.get("garrick");
    const grimjaw = this.byId.get("grimjaw");
    const krix = this.byId.get("krix");
    const nix = this.byId.get("nix");
    const gloop = this.byId.get("gloop");
    const puff = this.byId.get("puff");
    const swoop = this.byId.get("swoop");

    for (const cr of [nix, gloop, puff, swoop]) cr.visible = false;

    this._once("a4_krix_warp", 1.0, () => {
      if (krix.visible) {
        krix.facing = "left";
        krix.say("*Blink…* Fine, keep your shiny box! Catch ya next brew!", 3.4, "icon_coin");
        this.sound.playTeleport();
        this.spawnTeleportFx(krix.x, krix.y);
        krix.playClip("teleport", {
          onDone: () => { krix.visible = false; },
        });
      }
      if (this.doorProp) this.doorProp.key = "c_bigdoor_1";
    });

    this._once("a4_celebrate", 3.4, () => {
      this.sound.playCheer();
      this.sound.playCoin();
      this.sound.playGlass();
      rowan.playClip("win_right");
      lyra.playClip("win_left");
      alden.playClip("win_right");
      marcus.playClip("win_right");
      this.emitConfetti(18 * TILE_SIZE, 8 * TILE_SIZE, 42);
      this.emitMagicStars(23.1 * TILE_SIZE, 5.4 * TILE_SIZE, 22, "#ffe278");
      this.addFloatingText("✨ CHEST SAVED! FREE ROUNDS! ✨", 18 * TILE_SIZE, 7.0 * TILE_SIZE, "#f5d896");

      rowan.say("Victory! Now THAT calls for honey-ale!", 3.8, "icon_beer");
      grimjaw.say("HAR! Best tavern night all year—next round's on me!", 4.2, "icon_beer");
      maren.say("Drinks on the house—and somebody latch that grate!", 4.2, "icon_beer");

      for (const ch of this.chars) {
        ch.needs.composure = Math.min(100, ch.needs.composure + 35);
        ch.needs.social = Math.min(100, ch.needs.social + 22);
      }
    });

    this._once("a4_bram_chest", 7.6, () => {
      bram.moveToWaypoint(this.map, "tavern_chest_front", 1.05, "Counting his sparkling gold!");
      bram.say("My gold is intact! Bless you all—first round's on Bram!", 4.2, "icon_coin");
    });

    this._once("a4_garrick_late", 10.6, () => {
      garrick.say("Just finished hammering that sword… did I miss something?", 4.4, "icon_beer");
      garrick.activity = "Arriving just after the excitement";
    });

    this._once("a4_release", 13.5, () => {
      for (const ch of this.chars) {
        if (!ch.isCreature) {
          ch.scripted = false;
          ch.idleTimer = 1.0 + Math.random() * 2.8;
        }
      }
    });
  }
}
