// Oakhaven Inhabitants — Sims-Style Character State, Needs, Speech/Thought Bubbles & Autonomous AI

import { TILE_SIZE, WAYPOINTS, findTilePath, hasWalkableLineOfSight } from "./mapData.js";
import {
  DEFAULT_CHAR_FOOT_RADIUS,
  isPointClear,
  resolveEntityCollisions,
  snapToClearPoint,
} from "./collision.js";

const CHAT_SNIPPETS = {
  maren: [
    "Fresh honey-ale on tap, folks!",
    "Keep those muddy boots off my crimson rug!",
    "Something's been rattling down in the cellar all week…",
    "Another mug? Put it on Rowan's tab!",
  ],
  rowan: [
    "Ha! Ten gold says I can crack that chest open!",
    "A true knight never backs down from a tavern wager.",
    "My blade's sharper than Garrick's wit!",
    "To Oakhaven—and to glorious adventure!",
  ],
  lyra: [
    "Easy, Rowan. That lock hums with Elven-grade wards.",
    "My bowstring's ready if anything jumps out.",
    "Strange tracks near the brook this morning…",
    "Best cider in the valley, I'll give Maren that.",
  ],
  alden: [
    "Fascinating… the arcane resonance is spiking!",
    "I'm *mostly* sure this detection charm won't misfire.",
    "Did I leave my cauldron boiling in the Study?",
    "Hm, emerald mana traces near the cellar grate…",
  ],
  bram: [
    "Step right up! Genuine Baron's relic, barely cursed!",
    "Hands off the brass clasps, friend—look with your eyes!",
    "Finest potions and curiosities south of the ridge!",
    "A little magic glow only raises the resale value!",
  ],
  garrick: [
    "Nothing beats an honest hammer and a hot hearth.",
    "Wait till I finish quenching this blade, then ale!",
    "Did somebody just yell inside the tavern again?",
    "If Rowan chips another sword, he's paying double.",
  ],
  marcus: [
    "All quiet on the Brookside Bridge… for now.",
    "Keeping a sharp eye on the Golden Tankard tonight.",
    "Town watch never sleeps—well, rarely.",
    "Move along, folks, nothing to fear while I'm on duty!",
  ],
  cedric: [
    "Mark my words—there's critters sipping Maren's kegs!",
    "Back in my day, goblins at least knocked first.",
    "Warm fire, good company, and a mystery afoot!",
    "Hehehe… watch that mage's staff, youngster!",
  ],
  pip: [
    "Ooh! Look at the shiny gold box through the window!",
    "I saw a green wiggly thing peek through the grate!",
    "The golden ginkgo leaves look like fallen stars!",
    "Can I have an adventure too when I grow up?",
  ],
  clara: [
    "The thyme and moon-petals are blooming early!",
    "Hope the rowdy heroes don't trample my garden.",
    "Maren promised me a warm stew after sunset.",
    "Lovely dusk breeze coming off the river.",
  ],
  tomas: [
    "Split ten cords of oak today—earned my pint!",
    "Campfire's crackling nice tonight.",
    "Swear I saw a walking stone golem across the bridge…",
    "Nothing livelier than Oakhaven at sundown.",
  ],
  krix: [
    "*Hiss-snicker* Shiny gold box… mine soon!",
    "*Blink… blink…* Nobody saw a lizard here.",
    "Cellar ale smells delicious—and teleporting is thirsty work!",
  ],
  gloop: [
    "*Bloop-bloop!* (Smells like honey ale!)",
    "*Squish!* Bouncy carpet!",
    "*Glub!* Shiny bubbles!",
  ],
  puff: [
    "*Puff-puff* Cozy damp cellar… bright noisy upstairs!",
    "*Wiggle* Friendly mushroom, no fireballs please!",
  ],
  grimjaw: [
    "HAR! Now THAT'S what I call a tavern evening!",
    "Keep the mugs pouring and the axes swinging!",
    "Rowan! Next round's on whoever lands the cleanest swing!",
    "Oakhaven's honey-ale beats any orc camp brew!",
  ],
  nix: [
    "*Giggle-snarl!* Shiny mugs AND a gold box?! Mine!",
    "Watch your ankles, big-boots!",
    "Cellar crew rules The Golden Tankard tonight!",
  ],
  swoop: [
    "*Scree-eek!* (Echoes off the tavern rafters!)",
    "*Flap-flap!* Too many candles down here!",
  ],
  rattles: [
    "*Clack-clack* Quiet evening in the yard…",
    "Wish they'd invite me for a pint—goes right through me though.",
    "Nice pumpkins this harvest!",
  ],
  bramble: [
    "*Rumble…* Peaceful mossy glade.",
    "*Thud…* Watching the brook flow by.",
    "Tiny village across the bridge looks lively tonight.",
  ],
  king: [
    "A fine vintage, Maren! Almost rivals the royal cellars!",
    "Pay no mind to the crown—tonight I am merely a guest.",
    "Now that gilded cask looks remarkably like the Baron's missing heirloom…",
    "Raise your cups, Oakhaven! Good hearth, good company!",
  ],
};

export const CHARACTER_DEFS = [
  {
    id: "maren",
    name: "Maren",
    role: "Tavern Keeper",
    sprite: "barmaid",
    traits: ["Warm", "Sharp-Eyed", "Protective"],
    home: "tavern_bar_behind",
    haunts: ["tavern_bar_behind", "tavern_bar_north", "tavern_table_sw", "tavern_hearth_left"],
    icon: "icon_beer",
    clueId: "clue_keg",
    clueText: "Maren noticed half a keg of Honey-Ale missing every midnight—and wet green tracks by the grate.",
    speed: 92,
  },
  {
    id: "rowan",
    name: "Sir Rowan",
    role: "Knight-Errant",
    sprite: "warrior",
    traits: ["Brave", "Boastful", "Ale-Lover"],
    home: "tavern_carpet_west",
    haunts: ["tavern_carpet_west", "tavern_bar_patron1", "tavern_table_se", "market_campfire_w", "forge_door_out"],
    icon: "icon_sword",
    clueId: "clue_chest",
    clueText: "Sir Rowan wagered Bram ten gold coins that the Baron's Cask was warded with magic—and he was right!",
    speed: 98,
  },
  {
    id: "lyra",
    name: "Lyra",
    role: "Elf Ranger",
    sprite: "elf_archer",
    traits: ["Keen", "Agile", "Skeptical"],
    home: "tavern_carpet_east",
    haunts: ["tavern_carpet_east", "tavern_table_se", "tavern_bar_patron2", "bridge_east", "market_ginkgo"],
    icon: "icon_shield",
    clueId: "clue_krix",
    clueText: "Lyra spotted strange webbed lizard prints leading from the brook into the tavern's cellar drain.",
    speed: 108,
  },
  {
    id: "alden",
    name: "Alden",
    role: "Village Arcanist",
    sprite: "mage",
    traits: ["Curious", "Clumsy", "Brilliant"],
    home: "tavern_lever_front",
    haunts: ["tavern_lever_front", "tavern_hearth_right", "study_desk", "study_rune", "market_campfire_n"],
    icon: "icon_magic",
    clueId: "clue_alden",
    clueText: "Alden admits his revealing spell bounced off Bram's warded chest and flipped the cellar grate lever!",
    speed: 92,
  },
  {
    id: "bram",
    name: "Bram",
    role: "Traveling Merchant",
    sprite: "merchant",
    traits: ["Smooth-Talker", "Greedy", "Dramatic"],
    home: "tavern_chest_front",
    haunts: ["tavern_chest_front", "market_stall_front", "tavern_bar_patron2", "market_campfire_e"],
    icon: "icon_coin",
    clueId: "clue_chest",
    clueText: "Bram bought the Baron's Cask off a hooded peddler—unaware Krix the Lizard had been tailing it all week!",
    speed: 88,
  },
  {
    id: "garrick",
    name: "Garrick",
    role: "Master Blacksmith",
    sprite: "blacksmith",
    traits: ["Stoic", "Craftsman", "Always Late"],
    home: "forge_anvil",
    haunts: ["forge_anvil", "forge_door_out", "tavern_bar_patron1", "market_campfire_w"],
    icon: "icon_sword",
    clueId: "clue_lever",
    clueText: "Garrick forged the tavern cellar's iron grate twenty years ago—only the lever upstairs can unlatch it.",
    speed: 84,
  },
  {
    id: "marcus",
    name: "Marcus",
    role: "Town Watchman",
    sprite: "guard",
    traits: ["Dutiful", "Vigilant", "Proud"],
    home: "patrol_nw",
    haunts: ["patrol_nw", "tavern_door_outside", "patrol_ne", "patrol_s", "bridge_east"],
    icon: "icon_shield",
    clueId: null,
    clueText: "Guard Marcus keeps his spear polished and listens closely for shouting from inside The Golden Tankard.",
    speed: 102,
  },
  {
    id: "cedric",
    name: "Old Cedric",
    role: "Village Elder",
    sprite: "oldman",
    traits: ["Storyteller", "Perceptive", "Witty"],
    home: "tavern_hearth_left",
    haunts: ["tavern_hearth_left", "tavern_table_sw", "market_campfire_w", "market_ginkgo"],
    icon: "icon_beer",
    clueId: "clue_cedric",
    clueText: "Old Cedric swore he saw yellow lizard eyes blinking beneath the cellar grate before anyone believed him!",
    speed: 68,
  },
  {
    id: "king",
    name: "King Aldric",
    role: "Visiting Monarch",
    sprite: "king",
    traits: ["Regal", "Generous", "Observant"],
    home: "tavern_hearth_right",
    haunts: ["tavern_hearth_right", "tavern_carpet_center", "tavern_bar_patron1", "tavern_table_se", "market_campfire_n"],
    icon: "icon_coin",
    clueId: null,
    clueText: "King Aldric rode into Oakhaven to sample Maren's celebrated honey-ale—and quietly see whether the Baron's missing cask really surfaced here.",
    speed: 82,
  },
  {
    id: "pip",
    name: "Pip",
    role: "Curious Town Kid",
    sprite: "town_girl",
    traits: ["Energetic", "Nosy", "Cheerful"],
    home: "tavern_window_peek",
    haunts: ["tavern_window_peek", "market_ginkgo", "market_campfire_n", "garden_center", "bridge_east"],
    icon: "icon_potion",
    clueId: null,
    clueText: "Pip loves peeking into the tavern window and collecting golden ginkgo leaves from the town square.",
    speed: 108,
  },
  {
    id: "clara",
    name: "Clara",
    role: "Village Herbalist",
    sprite: "female_villager",
    traits: ["Gentle", "Green-Thumb", "Kind"],
    home: "garden_center",
    haunts: ["garden_center", "market_stall_front", "market_campfire_e", "tavern_table_sw"],
    icon: "icon_potion",
    clueId: null,
    clueText: "Clara supplies Maren with fresh rosemary and mint, and sells healing herbs to Alden at the Study.",
    speed: 86,
  },
  {
    id: "tomas",
    name: "Tomas",
    role: "Woodcutter",
    sprite: "village_man",
    traits: ["Jovial", "Hardworking", "Sociable"],
    home: "market_campfire_e",
    haunts: ["market_campfire_e", "tavern_bar_patron2", "bridge_east", "road_east", "market_ginkgo"],
    icon: "icon_beer",
    clueId: null,
    clueText: "Tomas swears a gentle mossy golem lives across Brookside Bridge, though few villagers dare check.",
    speed: 90,
  },
  {
    id: "krix",
    name: "Krix",
    role: "Cellar Trickster",
    sprite: "lizard",
    traits: ["Clever", "Blinky", "Treasure-Fiend"],
    home: "tavern_grate",
    haunts: ["tavern_carpet_center", "tavern_chest_front", "tavern_grate_south"],
    icon: "icon_coin",
    clueId: "clue_krix",
    clueText: "Krix snuck into the cellar through the brook drain to steal the Baron's gold—and can teleport in a flash!",
    speed: 118,
    startsHidden: true,
    isCreature: true,
  },
  {
    id: "gloop",
    name: "Gloop",
    role: "Ale-Tipsy Slime",
    sprite: "slime",
    traits: ["Bouncy", "Thirsty", "Harmless-ish"],
    home: "tavern_grate",
    haunts: ["tavern_grate_south", "tavern_carpet_west", "tavern_bar_patron1"],
    icon: "icon_beer",
    clueId: null,
    clueText: "Gloop isn't even evil—it just developed a taste for Maren's honey-ale down in the tavern cellar!",
    speed: 78,
    startsHidden: true,
    isCreature: true,
  },
  {
    id: "puff",
    name: "Puff",
    role: "Cellar Sporeling",
    sprite: "mushroom",
    traits: ["Shy", "Spongy", "Curious"],
    home: "tavern_grate",
    haunts: ["tavern_grate_south", "tavern_hearth_right"],
    icon: "icon_potion",
    clueId: null,
    clueText: "Puff tagged along behind Gloop hoping for warm hearthlight—fireballs were NOT part of the plan.",
    speed: 74,
    startsHidden: true,
    isCreature: true,
  },
  {
    id: "grimjaw",
    name: "Grimjaw",
    role: "Tavern Orc Brawler",
    sprite: "orc",
    traits: ["Boisterous", "Fearless", "Brawl-Lover"],
    home: "tavern_table_se",
    haunts: ["tavern_table_se", "tavern_bar_patron1", "tavern_carpet_center", "market_campfire_w", "forge_door_out"],
    icon: "icon_sword",
    clueId: null,
    clueText: "Grimjaw's a friendly regular who came for the honey-ale—and stayed the second a proper bar brawl broke out!",
    speed: 96,
  },
  {
    id: "nix",
    name: "Nix",
    role: "Scrapper Goblin",
    sprite: "goblin",
    traits: ["Scrappy", "Nimble", "Mug-Thief"],
    home: "tavern_grate",
    haunts: ["tavern_grate_south", "tavern_carpet_west", "tavern_table_sw"],
    icon: "icon_coin",
    clueId: "clue_krix",
    clueText: "Nix teamed up with Krix in the cellar hoping to raid the tavern kitchen and swipe gold coins during the chaos!",
    speed: 112,
    startsHidden: true,
    isCreature: true,
  },
  {
    id: "swoop",
    name: "Swoop",
    role: "Cellar Sonic Bat",
    sprite: "bat",
    traits: ["Nocturnal", "Erratic", "Loud"],
    home: "tavern_grate",
    haunts: ["tavern_hearth_right", "tavern_carpet_east", "tavern_grate_south"],
    icon: "icon_magic",
    clueId: null,
    clueText: "Swoop roosted beneath the tavern floorboards until Alden's stray spell rattled the cellar grate wide open!",
    speed: 120,
    startsHidden: true,
    isCreature: true,
    isFlying: true,
  },
  {
    id: "rattles",
    name: "Rattles",
    role: "Graveyard Groundskeep",
    sprite: "skeleton",
    traits: ["Polite", "Dry Humor", "Nocturnal"],
    home: "graveyard_inner",
    haunts: ["graveyard_inner", "graveyard_south", "graveyard_gate"],
    icon: "icon_potion",
    clueId: null,
    clueText: "Rattles minds the Old Graveyard politely and never crosses past the iron gate—except to admire the pumpkins.",
    speed: 66,
    isCreature: true,
  },
  {
    id: "bramble",
    name: "Bramble",
    role: "Mossy River Golem",
    sprite: "golem",
    traits: ["Ancient", "Gentle", "Sleepy"],
    home: "west_glade",
    haunts: ["west_glade", "bridge_west"],
    icon: "icon_shield",
    clueId: null,
    clueText: "An ancient stone guardian slumbering peacefully across Brookside Bridge, watching over Oakhaven.",
    speed: 44,
    isCreature: true,
  },
];

export class Character {
  constructor(def) {
    Object.assign(this, def);
    const wp = WAYPOINTS[def.home] || { col: 18, row: 15 };
    this.x = wp.col * TILE_SIZE;
    this.y = wp.row * TILE_SIZE;
    this.facing = "down";
    this.path = [];
    this.visible = !def.startsHidden;
    this.alpha = this.visible ? 1 : 0;

    // Animation, facing stability & personal-space collision state
    this.actionAnim = null; // e.g., "attack_right", "win_right", "teleport", "grap_left"
    this.actionHold = false;
    this.animTime = Math.random() * 5;
    this.onActionDone = null;
    this.hitFlash = 0;      // White flash timer on taking a hit
    this.dazedTimer = 0;    // Circling comic stars timer
    this.knockVx = 0;       // Smooth recoil knockback velocity
    this.knockVy = 0;
    this.pendingMoveDone = null;
    this.bodyRadius = def.isFlying ? 0 : def.sprite === "golem" ? 24 : def.sprite === "orc" ? 20 : def.sprite === "slime" ? 14 : 17;
    this.bobPhase = Math.random() * Math.PI * 2;
    this.facingLockTimer = 0;
    this.smoothVx = 0;
    this.smoothVy = 0;
    this.stuckTimer = 0;
    this._repathCooldown = 0;
    this._lastProgX = this.x;
    this._lastProgY = this.y;
    this._avoidSide = 1;
    this._avoidSideLock = 0;

    // Sims Needs (0..100)
    this.needs = {
      energy: 68 + Math.random() * 24,
      hunger: 58 + Math.random() * 30,
      social: 62 + Math.random() * 28,
      composure: 78 + Math.random() * 18,
    };

    // Living state & bubbles
    this.activity = "Settling in…";
    this.thought = CHAT_SNIPPETS[def.id]?.[0] || "What a pleasant evening in Oakhaven.";
    this.speech = null;
    this.speechTimer = 0;
    this.thoughtIcon = null;
    this.thoughtIconTimer = 0;
    this.idleTimer = 1.5 + Math.random() * 3.5;
    this.scripted = false; // True when tavern drama directs this character
    this.targetSpeedMul = 1;
  }

  get mood() {
    if (this.needs.composure < 40) return { label: "Alarmed", color: "#e45d5d" };
    const avg = (this.needs.energy + this.needs.hunger + this.needs.social + this.needs.composure) / 4;
    if (avg >= 72) return { label: "Delighted", color: "#4bd18c" };
    if (avg >= 52) return { label: "Intrigued", color: "#eab85c" };
    return { label: "Restless", color: "#f08a38" };
  }

  say(text, duration = 4.2, icon = null) {
    this.speech = text;
    this.speechTimer = duration;
    this.thought = text;
    if (icon) {
      this.thoughtIcon = icon;
      this.thoughtIconTimer = duration;
    }
  }

  showIcon(iconKey, duration = 3.5) {
    this.thoughtIcon = iconKey;
    this.thoughtIconTimer = duration;
  }

  playClip(clipName, { onDone = null, hold = false } = {}) {
    this.actionAnim = clipName;
    this.actionHold = hold;
    this.animTime = 0;
    this.onActionDone = onDone;
  }

  clearAction() {
    this.actionAnim = null;
    this.actionHold = false;
    this.onActionDone = null;
  }

  faceToward(tx, ty) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    if (Math.abs(dx) >= Math.abs(dy)) {
      this.facing = dx >= 0 ? "right" : "left";
    } else {
      this.facing = dy >= 0 ? "down" : "up";
    }
    this.facingLockTimer = 0.15;
  }

  // Hysteresis + velocity-smoothed facing so diagonal walks NEVER flicker between two directions!
  _updateWalkFacing(vx, vy, dt) {
    const alpha = 1 - Math.exp(-12 * dt);
    this.smoothVx += (vx - this.smoothVx) * alpha;
    this.smoothVy += (vy - this.smoothVy) * alpha;

    if (this.facingLockTimer > 0) {
      this.facingLockTimer = Math.max(0, this.facingLockTimer - dt);
    }

    const ax = Math.abs(this.smoothVx);
    const ay = Math.abs(this.smoothVy);
    if (ax < 6 && ay < 6) return;

    const currentlyHoriz = this.facing === "left" || this.facing === "right";
    let desired = this.facing;

    // 1.45x axis hysteresis prevents 45-degree diagonal thrashing
    if (currentlyHoriz) {
      if (ay > ax * 1.45) {
        desired = this.smoothVy >= 0 ? "down" : "up";
      } else if (ax > 10) {
        desired = this.smoothVx >= 0 ? "right" : "left";
      }
    } else {
      if (ax > ay * 1.45) {
        desired = this.smoothVx >= 0 ? "right" : "left";
      } else if (ay > 10) {
        desired = this.smoothVy >= 0 ? "down" : "up";
      }
    }

    if (desired !== this.facing) {
      // Allow instant 180-degree reversal, otherwise respect short cooldown
      const isOpposite =
        (this.facing === "left" && desired === "right") ||
        (this.facing === "right" && desired === "left") ||
        (this.facing === "up" && desired === "down") ||
        (this.facing === "down" && desired === "up");
      if (isOpposite || this.facingLockTimer <= 0) {
        this.facing = desired;
        this.facingLockTimer = 0.24;
      }
    }
  }

  moveToWaypoint(map, wpKey, speedMul = 1, activityText = null, onArrive = null) {
    const wp = typeof wpKey === "string" ? WAYPOINTS[wpKey] : wpKey;
    if (!wp) return;
    let destCol = wp.col;
    let destRow = wp.row;
    if (!map.disablePropCollisions && !this.isFlying) {
      const snapped = snapToClearPoint(map, wp.col * TILE_SIZE, wp.row * TILE_SIZE, DEFAULT_CHAR_FOOT_RADIUS);
      destCol = snapped.x / TILE_SIZE;
      destRow = snapped.y / TILE_SIZE;
    }
    const path = findTilePath(map, this.x / TILE_SIZE, this.y / TILE_SIZE, destCol, destRow);
    // Append exact clear fractional destination at end
    if (path.length > 0) {
      path[path.length - 1] = { col: destCol, row: destRow };
    } else if (map.disablePropCollisions || isPointClear(map, destCol * TILE_SIZE, destRow * TILE_SIZE, DEFAULT_CHAR_FOOT_RADIUS)) {
      path.push({ col: destCol, row: destRow });
    }
    this.path = path;
    this.targetSpeedMul = speedMul;
    this.pendingMoveDone = onArrive;
    this.clearAction();
    // Seed initial walk direction cleanly from first segment to avoid 1-frame snap
    if (path.length > 0) {
      const dx0 = path[0].col * TILE_SIZE - this.x;
      const dy0 = path[0].row * TILE_SIZE - this.y;
      if (Math.hypot(dx0, dy0) > 6) {
        this.smoothVx = dx0;
        this.smoothVy = dy0;
        this.facing = Math.abs(dx0) >= Math.abs(dy0) * 0.9 ? (dx0 >= 0 ? "right" : "left") : (dy0 >= 0 ? "down" : "up");
        this.facingLockTimer = 0.24;
      }
    }
    if (activityText) this.activity = activityText;
  }

  takeHit(fromX, fromY, impulse = 135, dazeSec = 0) {
    this.hitFlash = 0.24;
    if (dazeSec > 0) this.dazedTimer = Math.max(this.dazedTimer, dazeSec);
    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const dist = Math.hypot(dx, dy) || 1;
    this.knockVx = (dx / dist) * impulse;
    this.knockVy = (dy / dist) * impulse;
  }

  getActiveClip(assets) {
    const bank = assets.clips[this.sprite];
    if (!bank) return null;
    if (this.actionAnim && bank[this.actionAnim]) {
      return bank[this.actionAnim];
    }
    const moving = this.path.length > 0;
    const key = `${moving ? "walk" : "idle"}_${this.facing}`;
    return bank[key] || bank[`${moving ? "walk" : "idle"}_down`] || bank.idle_down;
  }

  // Compute smooth predictive right-hand passing velocity when another character is ahead in our lane,
  // so two NPCs walking in opposite directions gracefully step around each other instead of deadlocking!
  _computeAvoidanceSteer(dirX, dirY, moveSpeed, map, allChars, dt) {
    if (!allChars || this.bodyRadius <= 0 || this.isFlying) return { sx: 0, sy: 0, blocked: false };
    if (this._avoidSideLock > 0) this._avoidSideLock = Math.max(0, this._avoidSideLock - dt);

    // Right-hand perpendicular to travel direction (in screen coords +Y down):
    // East (1,0) -> South (0,1); West (-1,0) -> North (0,-1) => oncoming NPCs always pass on opposite sides!
    const rightX = -dirY;
    const rightY = dirX;
    let sx = 0;
    let sy = 0;
    let blocked = false;

    const isClearOffset = (ox, oy) => {
      const nx = this.x + ox;
      const ny = this.y + oy;
      if (map.disablePropCollisions) {
        const tc = Math.floor(nx / TILE_SIZE);
        const tr = Math.floor(ny / TILE_SIZE);
        return tc >= 0 && tc < map.cols && tr >= 0 && tr < map.rows && Boolean(map.walkable[tr][tc]);
      }
      return isPointClear(map, nx, ny, 12);
    };

    for (const o of allChars) {
      if (o === this || !o.visible || o.bodyRadius <= 0) continue;
      const rx = o.x - this.x;
      const ry = o.y - this.y;
      const minDist = this.bodyRadius + o.bodyRadius;
      const lookAhead = minDist * 2.55;
      const dist = Math.hypot(rx, ry);
      if (dist > lookAhead || dist < 0.01) continue;

      const fwd = rx * dirX + ry * dirY;
      if (fwd < -6) continue; // Already behind us!

      // Signed lateral position of `o` relative to our right-hand axis
      const lat = rx * rightX + ry * rightY;
      const laneHalf = minDist + 10;
      if (Math.abs(lat) > laneHalf) continue;

      // Determine whether the other character is heading in the opposite direction
      let headOn = false;
      if (o.path && o.path.length > 0 && !o.actionAnim) {
        const odx = o.path[0].col * TILE_SIZE - o.x;
        const ody = o.path[0].row * TILE_SIZE - o.y;
        const od = Math.hypot(odx, ody);
        if (od > 2) {
          const dot = (odx / od) * dirX + (ody / od) * dirY;
          if (dot < -0.3) headOn = true;
        }
      }

      // Preferred passing side:
      // - Head-on oncoming: STRICT Right-Hand Rule (+1, never flip!) so oncoming NPCs never oscillate or swap lanes!
      // - Stationary or same-direction blocker: pass on the side with more clearance, flipping if blocked by a wall/prop!
      let side = 1;
      if (!headOn) {
        if (Math.abs(lat) > 5) {
          side = lat > 0 ? -1 : 1;
        } else if (this._avoidSideLock > 0) {
          side = this._avoidSide;
        }
        const probeDist = 18;
        const sideOk = isClearOffset(rightX * side * probeDist, rightY * side * probeDist);
        const altOk = isClearOffset(rightX * -side * probeDist, rightY * -side * probeDist);
        if (!sideOk && altOk) {
          side = -side;
        }
      }

      if (dist < minDist + 16) {
        this._avoidSide = side;
        this._avoidSideLock = 0.55;
        blocked = true;
      }

      const proximity = Math.max(0, Math.min(1, 1 - (dist - minDist * 0.85) / (lookAhead - minDist * 0.85)));
      const laneWeight = Math.max(0.25, 1 - Math.abs(lat) / (laneHalf + 4));
      const gain = (headOn ? 1.32 : 1.05) * proximity * laneWeight;

      sx += rightX * side * moveSpeed * gain;
      sy += rightY * side * moveSpeed * gain;
    }

    return { sx, sy, blocked };
  }

  update(dt, map, assets, allChars) {
    if (!this.visible) return;

    this.animTime += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.dazedTimer > 0) this.dazedTimer = Math.max(0, this.dazedTimer - dt);

    // Smooth knockback recoil clamped inside walkable area & outside solid prop colliders
    if (Math.hypot(this.knockVx, this.knockVy) > 4) {
      const nx = this.x + this.knockVx * dt;
      const ny = this.y + this.knockVy * dt;
      const nc = Math.floor(nx / TILE_SIZE);
      const nr = Math.floor(ny / TILE_SIZE);
      if (nr >= 0 && nr < map.rows && nc >= 0 && nc < map.cols && map.walkable[nr][nc]) {
        this.x = nx;
        this.y = ny;
        if (!map.disablePropCollisions) resolveEntityCollisions(this, map);
      }
      const damp = Math.exp(-9 * dt);
      this.knockVx *= damp;
      this.knockVy *= damp;
    } else {
      this.knockVx = 0;
      this.knockVy = 0;
    }

    // Speech & thought bubble timers
    if (this.speechTimer > 0) {
      this.speechTimer -= dt;
      if (this.speechTimer <= 0) this.speech = null;
    }
    if (this.thoughtIconTimer > 0) {
      this.thoughtIconTimer -= dt;
      if (this.thoughtIconTimer <= 0) this.thoughtIcon = null;
    }

    // Gentle needs drift
    const inTavern = this.x > 11 * TILE_SIZE && this.x < 24 * TILE_SIZE && this.y > 4 * TILE_SIZE && this.y < 12 * TILE_SIZE;
    this.needs.energy = Math.max(20, Math.min(100, this.needs.energy - dt * 0.35 + (inTavern ? dt * 0.25 : 0)));
    this.needs.hunger = Math.max(25, Math.min(100, this.needs.hunger + (inTavern ? dt * 0.65 : -dt * 0.3)));
    this.needs.social = Math.max(25, Math.min(100, this.needs.social - dt * 0.22));
    this.needs.composure = Math.max(15, Math.min(100, this.needs.composure + dt * 0.6));

    // Check one-shot action animation completion
    if (this.actionAnim) {
      const clip = this.getActiveClip(assets);
      if (clip && !clip.loop) {
        const dur = clip.frames / clip.fps;
        if (this.animTime >= dur) {
          const cb = this.onActionDone;
          if (!this.actionHold) {
            this.actionAnim = null;
            this.onActionDone = null;
            this.animTime = 0;
          } else {
            this.animTime = dur - 0.001;
          }
          if (cb) cb();
        }
      }
      return; // Pause movement while executing an expressive action clip
    }

    // Follow smoothed A* path cleanly
    if (this.path.length > 0) {
      const next = this.path[0];
      const tx = next.col * TILE_SIZE;
      const ty = next.row * TILE_SIZE;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      const moveSpeed = this.speed * this.targetSpeedMul;
      const step = moveSpeed * dt;

      // If final destination is occupied by another grounded character, stop politely right beside them!
      if (this.path.length === 1 && this.bodyRadius > 0 && dist < 44 && allChars) {
        const blocker = allChars.find(
          (o) =>
            o !== this &&
            o.visible &&
            o.bodyRadius > 0 &&
            o.path.length === 0 &&
            Math.hypot(o.x - tx, o.y - ty) < this.bodyRadius + o.bodyRadius - 4 &&
            Math.hypot(o.x - this.x, o.y - this.y) <= this.bodyRadius + o.bodyRadius + 10
        );
        if (blocker) {
          this.path.length = 0;
          this.targetSpeedMul = 1;
          this.smoothVx = 0;
          this.smoothVy = 0;
          this.idleTimer = 3.0 + Math.random() * 4.0;
          this.faceToward(blocker.x, blocker.y);
          if (this.pendingMoveDone) {
            const cb = this.pendingMoveDone;
            this.pendingMoveDone = null;
            cb();
          }
          return;
        }
      }

      // Skip intermediate sub-tile waypoint ONLY when we actually have clear obstacle-free LOS to the next waypoint!
      if (this.path.length > 1 && dist < 34) {
        const next2 = this.path[1];
        if (hasWalkableLineOfSight(map, this.x / TILE_SIZE, this.y / TILE_SIZE, next2.col, next2.row)) {
          this.path.shift();
          return;
        }
      }

      if (dist <= step || dist < 2.0) {
        this.x = tx;
        this.y = ty;
        if (!map.disablePropCollisions) resolveEntityCollisions(this, map);
        this.path.shift();
        this.stuckTimer = 0;
        this._lastProgX = this.x;
        this._lastProgY = this.y;
        if (this.path.length === 0) {
          this.targetSpeedMul = 1;
          this.smoothVx = 0;
          this.smoothVy = 0;
          this.idleTimer = 3.2 + Math.random() * 4.5;
          if (this.pendingMoveDone) {
            const cb = this.pendingMoveDone;
            this.pendingMoveDone = null;
            cb();
          }
        }
      } else {
        const dirX = dx / dist;
        const dirY = dy / dist;
        const avoid = this._computeAvoidanceSteer(dirX, dirY, moveSpeed, map, allChars, dt);

        // Combine goal-seeking velocity with lateral passing avoidance (clamped near moveSpeed so passing feels smooth)
        let vx = dirX * moveSpeed + avoid.sx;
        let vy = dirY * moveSpeed + avoid.sy;
        const vMag = Math.hypot(vx, vy);
        if (vMag > moveSpeed * 1.12) {
          const cap = (moveSpeed * 1.12) / vMag;
          vx *= cap;
          vy *= cap;
        }

        if (this._repathCooldown > 0) this._repathCooldown = Math.max(0, this._repathCooldown - dt);

        // Track net progress along path; if snagged on a prop/wall corner or knocked off-path, auto-repath cleanly!
        const moved = Math.hypot(this.x - this._lastProgX, this.y - this._lastProgY);
        if (moved > 10) {
          this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2.5);
          this._lastProgX = this.x;
          this._lastProgY = this.y;
        } else {
          this.stuckTimer += dt;
          if (!avoid.blocked && this.stuckTimer > 0.65 && this._repathCooldown <= 0) {
            const goal = this.path[this.path.length - 1];
            const fresh = findTilePath(map, this.x / TILE_SIZE, this.y / TILE_SIZE, goal.col, goal.row);
            if (fresh.length > 0) {
              fresh[fresh.length - 1] = goal;
              this.path = fresh;
            }
            this.stuckTimer = 0;
            this._repathCooldown = 0.9;
            this._lastProgX = this.x;
            this._lastProgY = this.y;
          }
        }

        this.x += vx * dt;
        this.y += vy * dt;
        if (!map.disablePropCollisions) resolveEntityCollisions(this, map);
        this._updateWalkFacing(vx, vy, dt);
      }
      return;
    }

    // Autonomous Sims AI when not under Tavern Event choreography
    if (!this.scripted) {
      this.idleTimer -= dt;
      if (this.idleTimer <= 0) {
        this._pickAutonomousAction(map, allChars);
      }
    }
  }

  _pickAutonomousAction(map, allChars) {
    // Chance to chat with someone close by
    const nearby = allChars.find(
      (o) =>
        o !== this &&
        o.visible &&
        !o.isCreature &&
        !this.isCreature &&
        Math.hypot(o.x - this.x, o.y - this.y) < TILE_SIZE * 2.4
    );

    if (nearby && Math.random() < 0.42) {
      this.faceToward(nearby.x, nearby.y);
      const lines = CHAT_SNIPPETS[this.id] || ["Fine evening!"];
      const line = lines[Math.floor(Math.random() * lines.length)];
      this.say(line, 4.0, this.icon);
      this.activity = `Chatting with ${nearby.name}`;
      this.needs.social = Math.min(100, this.needs.social + 14);
      this.idleTimer = 4.5 + Math.random() * 3.5;
      return;
    }

    // Otherwise stroll to one of our favorite haunts
    if (this.haunts && this.haunts.length > 0) {
      const wpKey = this.haunts[Math.floor(Math.random() * this.haunts.length)];
      const labelMap = {
        tavern: "Heading to The Golden Tankard",
        market: "Strolling through Market Square",
        forge: "Working at Garrick's Forge",
        study: "Studying at the Arcane Study",
        garden: "Tending the herb garden",
        bridge: "Taking in the river breeze",
        graveyard: "Tending the Old Graveyard",
        west: "Resting in the mossy glade",
        patrol: "Patrolling Oakhaven streets",
        road: "Walking the east road",
      };
      const prefix = wpKey.split("_")[0];
      // De-conflict waypoint if another character already occupies that exact spot
      const baseWp = WAYPOINTS[wpKey];
      let targetWp = baseWp;
      if (baseWp && allChars) {
        const bx = baseWp.col * TILE_SIZE;
        const by = baseWp.row * TILE_SIZE;
        const crowded = allChars.some(
          (o) => o !== this && o.visible && o.bodyRadius > 0 && Math.hypot(o.x - bx, o.y - by) < 34
        );
        if (crowded) {
          const offsets = [[0.62, 0], [-0.62, 0], [0, 0.58], [0, -0.58], [0.55, 0.55], [-0.55, 0.55]];
          for (const [oc, or] of offsets) {
            const nc = baseWp.col + oc;
            const nr = baseWp.row + or;
            const tc = Math.floor(nc);
            const tr = Math.floor(nr);
            const clear = map.disablePropCollisions
              ? (tc >= 0 && tc < map.cols && tr >= 0 && tr < map.rows && map.walkable[tr][tc])
              : isPointClear(map, nc * TILE_SIZE, nr * TILE_SIZE, DEFAULT_CHAR_FOOT_RADIUS);
            if (clear) {
              const nx = nc * TILE_SIZE;
              const ny = nr * TILE_SIZE;
              if (!allChars.some((o) => o !== this && o.visible && Math.hypot(o.x - nx, o.y - ny) < 32)) {
                targetWp = { col: nc, row: nr };
                break;
              }
            }
          }
        }
      }
      this.moveToWaypoint(map, targetWp || wpKey, 0.92, labelMap[prefix] || "Wandering Oakhaven");
      if (Math.random() < 0.35) {
        this.showIcon(this.icon, 3.0);
      }
      if (Math.random() < 0.28) {
        const lines = CHAT_SNIPPETS[this.id];
        if (lines) this.say(lines[Math.floor(Math.random() * lines.length)], 3.6);
      }
    } else {
      this.idleTimer = 4;
    }
  }

  // Optional player Sims-style gentle nudge!
  applyNudge(nudgeType, map, allChars) {
    this.scripted = false;
    if (nudgeType === "tavern") {
      const spots = ["tavern_bar_patron1", "tavern_bar_patron2", "tavern_carpet_center", "tavern_table_sw", "tavern_table_se"];
      const spot = spots[Math.floor(Math.random() * spots.length)];
      this.moveToWaypoint(map, spot, 1.12, "Heading to the Tavern for a pint");
      this.say("A warm mug at The Golden Tankard sounds lovely!", 3.8, "icon_beer");
      this.needs.hunger = Math.min(100, this.needs.hunger + 12);
    } else if (nudgeType === "social") {
      const others = allChars.filter((o) => o !== this && o.visible && !o.isCreature);
      others.sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y));
      const target = others[0];
      if (target) {
        const col = Math.max(1, Math.min(map.cols - 2, (target.x + (Math.random() < 0.5 ? -44 : 44)) / TILE_SIZE));
        const row = Math.max(1, Math.min(map.rows - 2, target.y / TILE_SIZE));
        this.moveToWaypoint(map, { col, row }, 1.05, `Going to chat with ${target.name}`);
        this.say(`Hey ${target.name}, heard the latest tavern news?`, 3.8, this.icon);
        this.needs.social = Math.min(100, this.needs.social + 16);
      }
    } else {
      const spots = ["market_campfire_w", "market_ginkgo", "bridge_east", "market_stall_front", "garden_center", "road_east"];
      const spot = spots[Math.floor(Math.random() * spots.length)];
      this.moveToWaypoint(map, spot, 1.0, "Taking a scenic stroll");
      this.say("Time to stretch my legs around Oakhaven.", 3.4);
    }
  }
}

export function createCharacters() {
  return CHARACTER_DEFS.map((def) => new Character(def));
}

function tryNudgeWalkable(ch, dx, dy, map) {
  const tryPos = (nx, ny) => {
    if (map.disablePropCollisions) {
      const tc = Math.floor(nx / TILE_SIZE);
      const tr = Math.floor(ny / TILE_SIZE);
      if (tc >= 0 && tc < map.cols && tr >= 0 && tr < map.rows && map.walkable[tr][tc]) {
        ch.x = nx;
        ch.y = ny;
        return true;
      }
      return false;
    }
    if (isPointClear(map, nx, ny, 12)) {
      ch.x = nx;
      ch.y = ny;
      return true;
    }
    return false;
  };
  if (tryPos(ch.x + dx, ch.y + dy)) return;
  if (Math.abs(dx) > 0.01 && tryPos(ch.x + dx, ch.y)) return;
  if (Math.abs(dy) > 0.01) tryPos(ch.x, ch.y + dy);
}

// Soft personal-space separation + tangential head-on symmetry breaker + guaranteed prop/wall collision clamp!
export function resolveCharacterSeparation(chars, map, dt) {
  if (dt <= 0) return;
  const maxStep = Math.min(18, 155 * dt);

  const getDesiredDir = (ch) => {
    if (!ch.path || ch.path.length === 0 || ch.actionAnim) return null;
    const dx = ch.path[0].col * TILE_SIZE - ch.x;
    const dy = ch.path[0].row * TILE_SIZE - ch.y;
    const d = Math.hypot(dx, dy);
    return d > 2 ? { x: dx / d, y: dy / d } : null;
  };

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < chars.length; i++) {
      const a = chars[i];
      if (!a.visible || a.bodyRadius <= 0) continue;
      const dirA = getDesiredDir(a);
      for (let j = i + 1; j < chars.length; j++) {
        const b = chars[j];
        if (!b.visible || b.bodyRadius <= 0) continue;
        const dirB = getDesiredDir(b);

        let dx = b.x - a.x;
        let dy = b.y - a.y;
        // Gently soften personal-space radius if two moving NPCs are squeezing past in a 1-tile bottleneck
        const bothMoving = Boolean(dirA && dirB);
        const headOn = bothMoving && (dirA.x * dirB.x + dirA.y * dirB.y < -0.25);
        const squeezing = headOn && ((a.stuckTimer || 0) > 0.4 || (b.stuckTimer || 0) > 0.4);
        const squeezeMul = squeezing ? 0.68 : headOn ? 0.88 : 1.0;
        const minDist = (a.bodyRadius + b.bodyRadius) * squeezeMul;
        let dist = Math.hypot(dx, dy);
        if (dist >= minDist) continue;

        if (dist < 0.05) {
          // Deterministic tie-breaker so overlapping spawns glide smoothly apart
          const seed = ((i * 37 + j * 17) % 12) * (Math.PI / 6);
          dx = Math.cos(seed);
          dy = Math.sin(seed);
          dist = 1;
        }

        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const push = Math.min(overlap, maxStep);

        // Moving character yields slightly more around stationary/acting characters
        const aFixed = !dirA;
        const bFixed = !dirB;
        const weightA = aFixed && !bFixed ? 0.25 : !aFixed && bFixed ? 0.75 : 0.5;
        const weightB = 1 - weightA;

        // Break head-on collinear symmetry with a perpendicular right-hand slip impulse
        let slipAX = 0, slipAY = 0, slipBX = 0, slipBY = 0;
        if (headOn) {
          // Each slides to their own right (-dirY, dirX), instantly resolving dead-center collisions!
          const slip = Math.min(maxStep * 0.95, Math.max(overlap * 0.95, 75 * dt));
          const sideA = a._avoidSide || 1;
          const sideB = b._avoidSide || 1;
          slipAX = -dirA.y * sideA * slip;
          slipAY =  dirA.x * sideA * slip;
          slipBX = -dirB.y * sideB * slip;
          slipBY =  dirB.x * sideB * slip;
        } else if (!aFixed && bFixed) {
          // Moving character slips tangentially around stationary character
          const slip = Math.min(maxStep * 0.85, Math.max(overlap * 0.8, 60 * dt));
          const sideA = a._avoidSide || 1;
          slipAX = -dirA.y * sideA * slip;
          slipAY =  dirA.x * sideA * slip;
        } else if (aFixed && !bFixed) {
          const slip = Math.min(maxStep * 0.85, Math.max(overlap * 0.8, 60 * dt));
          const sideB = b._avoidSide || 1;
          slipBX = -dirB.y * sideB * slip;
          slipBY =  dirB.x * sideB * slip;
        }

        tryNudgeWalkable(a, -nx * push * weightA + slipAX, -ny * push * weightA + slipAY, map);
        tryNudgeWalkable(b,  nx * push * weightB + slipBX,  ny * push * weightB + slipBY, map);
      }
    }
  }

  if (!map.disablePropCollisions) {
    for (const ch of chars) {
      if (ch.visible && ch.bodyRadius > 0) {
        resolveEntityCollisions(ch, map);
      }
    }
  }
}
