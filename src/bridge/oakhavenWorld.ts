/**
 * @fileoverview Authored Oakhaven scenario for the extracted Mind Engine:
 * 6 connected locations, 19 discrete spots mapped to Oakhaven's tile waypoints,
 * 12 villagers with subjective memories & daily spot schedules, inspectable objects, and clues.
 */

import {
  Clue,
  Location,
  Npc,
  SimulationEngine,
  WorldObject,
  WorldState,
  entities,
  tags,
  type ScheduleEntry,
} from "../mind/index";

export interface OakhavenWorldMeta {
  /** Maps every Spot ID to one or more Oakhaven `WAYPOINTS` keys for A* pixel placement. */
  spotWaypoints: Record<string, readonly string[]>;
  /** Maps interactive Oakhaven map prop IDs to Mind Engine WorldObject IDs. */
  propToObjectId: Record<string, string>;
}

export interface CreatedOakhavenWorld {
  world: WorldState;
  meta: OakhavenWorldMeta;
}

export function createOakhavenWorld(startMinute = 18 * 60): CreatedOakhavenWorld {
  const world = new WorldState(startMinute);

  // 1. Authored Locations & Spots (every spot maps cleanly to Oakhaven's pixel waypoints)
  const tavern = world.addLocation(
    new Location(
      "tavern",
      "The Golden Tankard Tavern",
      "A warm timber-and-stone village tavern with a glowing hearth, crimson floor rug, bar counter, tables, and an iron cellar grate in the northeast corner.",
      [
        { id: "tavern_entrance", name: "the Tavern Doorway", waypoints: ["tavern_door_inside"] },
        {
          id: "tavern_bar",
          name: "the Tavern Bar",
          waypoints: ["tavern_bar_behind", "tavern_bar_patron1", "tavern_bar_patron2", "tavern_bar_north"],
        },
        { id: "tavern_hearth", name: "the Hearth", waypoints: ["tavern_hearth_left", "tavern_hearth_right"] },
        {
          id: "tavern_floor",
          name: "the Crimson Rug",
          waypoints: ["tavern_carpet_west", "tavern_carpet_center", "tavern_carpet_east"],
        },
        { id: "tavern_tables", name: "the South Tables", waypoints: ["tavern_table_sw", "tavern_table_se"] },
        {
          id: "tavern_cask",
          name: "the Cellar Grate & Baron's Cask",
          waypoints: ["tavern_chest_front", "tavern_lever_front", "tavern_grate_south"],
        },
      ],
      "tavern_entrance",
    ),
  );

  const market = world.addLocation(
    new Location(
      "market",
      "Market Square",
      "Oakhaven's central dirt plaza with a crackling campfire, merchant stall, golden ginkgo tree, and Clara's herb garden.",
      [
        { id: "market_steps", name: "the Tavern Steps", waypoints: ["tavern_door_outside", "tavern_window_peek"] },
        {
          id: "market_campfire",
          name: "the Square Campfire",
          waypoints: ["market_campfire_w", "market_campfire_e", "market_campfire_n"],
        },
        { id: "market_stall", name: "the Market Stall", waypoints: ["market_stall_front"] },
        { id: "market_ginkgo", name: "the Golden Ginkgo Tree", waypoints: ["market_ginkgo"] },
        { id: "market_garden", name: "Clara's Herb Garden", waypoints: ["garden_center"] },
      ],
      "market_steps",
    ),
  );

  const forge = world.addLocation(
    new Location(
      "forge",
      "Garrick's Forge",
      "A soot-darkened stone smithy glowing with embers beside a heavy iron anvil.",
      [
        { id: "forge_yard", name: "the Forge Yard", waypoints: ["forge_door_out", "patrol_nw"] },
        { id: "forge_anvil", name: "the Forge Anvil", waypoints: ["forge_anvil"] },
      ],
      "forge_yard",
    ),
  );

  const study = world.addLocation(
    new Location(
      "study",
      "Alden's Arcane Study",
      "A quiet stone tower study lined with dusty tomes, bubbling flasks, and a glowing rune circle.",
      [
        { id: "study_steps", name: "Outside the Study", waypoints: ["study_door_out", "patrol_ne"] },
        { id: "study_desk", name: "the Study Desk", waypoints: ["study_desk"] },
        { id: "study_rune", name: "the Rune Circle", waypoints: ["study_rune"] },
      ],
      "study_steps",
    ),
  );

  const brook = world.addLocation(
    new Location(
      "brook",
      "Brookside Bridge",
      "A wooden bridge arching over the clear village brook toward the quiet west woodland glade.",
      [
        { id: "brook_bridge", name: "the Wooden Bridge", waypoints: ["bridge_east", "bridge_west"] },
        { id: "brook_glade", name: "the West Woodland Glade", waypoints: ["west_glade"] },
      ],
      "brook_bridge",
    ),
  );

  const graveyard = world.addLocation(
    new Location(
      "graveyard",
      "Old Graveyard",
      "A fenced hillside yard of mossy headstones and autumn pumpkins east of Market Square.",
      [
        { id: "graveyard_gate", name: "the Graveyard Gate", waypoints: ["graveyard_gate", "road_east"] },
        { id: "graveyard_yard", name: "Among the Headstones", waypoints: ["graveyard_inner", "graveyard_south"] },
      ],
      "graveyard_gate",
    ),
  );

  // Build spot -> waypoints lookup
  const spotWaypoints: Record<string, readonly string[]> = {};
  for (const loc of [tavern, market, forge, study, brook, graveyard]) {
    for (const spot of loc.spots.values()) {
      spotWaypoints[spot.id] = spot.waypoints ?? [];
    }
  }

  // 2. Connectivity & line-of-sight
  world.connect("tavern", "market", 1);
  world.connect("market", "forge", 2);
  world.connect("market", "study", 2);
  world.connect("market", "brook", 2);
  world.connect("market", "graveyard", 3);

  world.setVisible("market", "forge", true);
  world.setVisible("market", "study", true);
  world.setVisible("market", "brook", true);

  // 3. Inspectable Objects
  world.addObject(
    new WorldObject(
      "baron_cask",
      "the Baron's Warded Cask",
      "tavern",
      "tavern_cask",
      "A gilded ironbound chest humming faintly with violet runes.",
      "Up close, the Baron's Cask vibrates with faint violet wards along its clasp; stray scratches around the hinges suggest someone recently probed the lock.",
      ["clue", "anomaly", "chest", "magic"],
      ["bram", "baron_cask"],
      { unexpectedness: 0.72, economicImpact: 0.6, goalRelevance: 0.5 },
    ),
  );

  world.addObject(
    new WorldObject(
      "cellar_lever",
      "the Cellar Grate Lever",
      "tavern",
      "tavern_cask",
      "An iron wall lever bolted beside the cellar grate.",
      "Fresh black scorch marks streak the iron handle of the cellar lever, as if an arcane spark struck it recently; its latch sits loose.",
      ["clue", "anomaly", "lever", "magic"],
      ["alden", "cellar_lever"],
      { unexpectedness: 0.78, danger: 0.45, goalRelevance: 0.55 },
    ),
  );

  world.addObject(
    new WorldObject(
      "honey_ale_keg",
      "Maren's Honey-Ale Keg",
      "tavern",
      "tavern_bar",
      "A stout oak barrel of Oakhaven's prized honey-ale behind the counter.",
      "The honey-ale keg sounds nearly half-empty when tapped, and a faint smear of sticky greenish residue clings near the tap.",
      ["clue", "anomaly", "keg", "ale"],
      ["maren", "honey_ale_keg"],
      { unexpectedness: 0.7, economicImpact: 0.65, ownershipRelevance: 0.7 },
    ),
  );

  world.addObject(
    new WorldObject(
      "cellar_grate",
      "the Iron Cellar Grate",
      "tavern",
      "tavern_cask",
      "A heavy iron floor grate leading down into the tavern's damp cellar.",
      "Looking down through the iron bars, you smell damp moss and honey-ale, and faint emerald bubbles shimmer in the darkness below.",
      ["clue", "anomaly", "grate", "cellar"],
      ["cellar_grate"],
      { unexpectedness: 0.8, danger: 0.55, goalRelevance: 0.6 },
    ),
  );

  world.addObject(
    new WorldObject(
      "study_grimoire",
      "Alden's Resonance Notes",
      "study",
      "study_desk",
      "Open parchment covered in hastily sketched arcane diagrams.",
      "Alden's notes describe an unstable emerald mana spike originating beneath The Golden Tankard's cellar drain.",
      ["clue", "magic", "study"],
      ["alden", "study_grimoire"],
      { unexpectedness: 0.55, goalRelevance: 0.5 },
    ),
  );

  // 4. Plain-sight & Hidden Clues
  world.addClue(
    new Clue(
      "clue_wet_tracks",
      "tavern",
      "tavern_cask",
      "Faint wet, greenish smudges trail across the floor between the iron cellar grate and the bar.",
      ["clue", "anomaly", "tracks", "grate"],
      ["cellar_grate", "honey_ale_keg"],
      { unexpectedness: 0.75, goalRelevance: 0.55 },
      true, // Hidden: discovered via `search`
    ),
  );

  world.addClue(
    new Clue(
      "clue_brook_prints",
      "brook",
      "brook_bridge",
      "Fresh webbed three-toed tracks mark the mud beneath Brookside Bridge, leading east toward the tavern drain.",
      ["clue", "tracks", "brook"],
      ["brook"],
      { unexpectedness: 0.72, danger: 0.45 },
      true, // Hidden: discovered via `search`
    ),
  );

  // 5. The 12 Living Villagers & Tavern Guests
  const maren = world.addNpc(
    new Npc(
      "maren",
      "Maren",
      "Tavern Keeper",
      ["warm", "sharp-eyed", "protective"],
      "tavern",
      "tavern_bar",
      "pouring honey-ale behind the bar",
      "keep The Golden Tankard running smoothly and figure out what is draining her ale keg",
      4,
    ),
  );
  world.addMemory(
    maren,
    "This morning the honey-ale keg was completely full, yet lately half a keg seems to vanish overnight.",
    ["keg", "ale", "clue", "tavern"],
    ["honey_ale_keg", "tavern"],
  );

  const rowan = world.addNpc(
    new Npc(
      "rowan",
      "Sir Rowan",
      "Knight-Errant",
      ["brave", "boastful", "ale-lover"],
      "tavern",
      "tavern_floor",
      "swapping tales on the crimson rug",
      "enjoy a lively evening and test Bram's boasts about the Baron's Cask",
      3,
    ),
  );
  world.addMemory(
    rowan,
    "Bram wagered ten gold coins that nobody in Oakhaven can figure out the lock on his gilded Baron's Cask.",
    ["chest", "bram", "wager"],
    ["bram", "baron_cask"],
  );

  const lyra = world.addNpc(
    new Npc(
      "lyra",
      "Lyra",
      "Elf Ranger",
      ["keen", "agile", "skeptical"],
      "tavern",
      "tavern_floor",
      "watching the tavern room with a keen eye",
      "stay alert for whatever left strange tracks by the brook",
      3,
    ),
  );
  world.addMemory(
    lyra,
    "Earlier today near Brookside Bridge I thought I saw strange three-toed tracks heading toward the village.",
    ["tracks", "brook", "clue"],
    ["brook"],
  );

  const alden = world.addNpc(
    new Npc(
      "alden",
      "Alden",
      "Village Arcanist",
      ["curious", "clumsy", "brilliant"],
      "tavern",
      "tavern_cask",
      "sensing arcane resonance near the cask",
      "measure the magical wards on Bram's chest without causing an accident",
      3,
    ),
  );
  world.addMemory(
    alden,
    "My arcane detection charm has been humming erratically whenever I stand near Bram's gilded chest and the cellar grate.",
    ["magic", "chest", "grate", "anomaly"],
    ["baron_cask", "cellar_grate"],
  );

  const bram = world.addNpc(
    new Npc(
      "bram",
      "Bram",
      "Traveling Merchant",
      ["smooth-talker", "greedy", "dramatic"],
      "tavern",
      "tavern_cask",
      "showing off the Baron's Cask",
      "protect his prized Baron's Cask and draw admiring crowds",
      3,
    ),
  );
  world.addMemory(
    bram,
    "I bought the locked Baron's Cask from a hooded peddler three days ago, and I have felt uneasy as if someone trailed me into Oakhaven.",
    ["chest", "bram", "clue"],
    ["baron_cask"],
  );

  const grimjaw = world.addNpc(
    new Npc(
      "grimjaw",
      "Grimjaw",
      "Tavern Regular",
      ["boisterous", "fearless", "good-humored"],
      "tavern",
      "tavern_tables",
      "drinking honey-ale at the south tables",
      "enjoy a hearty evening at The Golden Tankard",
      3,
    ),
  );
  world.addMemory(
    grimjaw,
    "Maren brews the finest honey-ale in the valley, and there is always a good story in The Golden Tankard.",
    ["ale", "maren", "tavern"],
    ["maren", "tavern"],
  );

  const cedric = world.addNpc(
    new Npc(
      "cedric",
      "Old Cedric",
      "Village Elder",
      ["storyteller", "perceptive", "witty"],
      "tavern",
      "tavern_hearth",
      "warming his hands by the hearth",
      "share village lore and warn folks about the cellar noises",
      3,
    ),
  );
  world.addMemory(
    cedric,
    "Yesterday evening I swear I saw a pair of yellow eyes blinking up from beneath the tavern's cellar grate.",
    ["grate", "cellar", "clue", "anomaly"],
    ["cellar_grate", "tavern"],
  );

  const king = world.addNpc(
    new Npc(
      "king",
      "King Aldric",
      "Visiting Monarch",
      ["regal", "generous", "observant"],
      "tavern",
      "tavern_hearth",
      "sipping spiced wine from his golden goblet by the hearth",
      "enjoy Oakhaven's hospitality and quietly verify whether Bram's chest is the Baron's missing cask",
      4,
    ),
  );
  world.addMemory(
    king,
    "Word reached the court that the Baron's gilded warded cask went missing on the south road, and a peddler sold a similar chest to a traveling merchant.",
    ["chest", "bram", "clue", "baron"],
    ["baron_cask", "bram"],
  );
  world.addMemory(
    king,
    "Maren of The Golden Tankard brews the finest honey-ale in the realm.",
    ["ale", "maren", "tavern"],
    ["maren", "honey_ale_keg", "tavern"],
  );

  const garrick = world.addNpc(
    new Npc(
      "garrick",
      "Garrick",
      "Master Blacksmith",
      ["stoic", "craftsman", "dependable"],
      "forge",
      "forge_anvil",
      "quenching a fresh iron blade at the anvil",
      "finish his smithing before heading to the tavern for an evening mug",
      3,
    ),
  );
  world.addMemory(
    garrick,
    "I forged the Golden Tankard's iron cellar grate twenty years ago — only the wall lever upstairs can unlatch it.",
    ["lever", "grate", "tavern"],
    ["cellar_lever", "cellar_grate"],
  );

  const marcus = world.addNpc(
    new Npc(
      "marcus",
      "Marcus",
      "Town Watchman",
      ["dutiful", "vigilant", "proud"],
      "market",
      "market_steps",
      "keeping watch outside The Golden Tankard",
      "keep the peace across Market Square and investigate any trouble",
      3,
    ),
  );
  world.addMemory(
    marcus,
    "Merchants and travelers have been crowding The Golden Tankard tonight, so I should listen closely for commotion.",
    ["tavern", "patrol", "watch"],
    ["tavern", "market"],
  );

  const pip = world.addNpc(
    new Npc(
      "pip",
      "Pip",
      "Curious Town Kid",
      ["energetic", "nosy", "cheerful"],
      "market",
      "market_steps",
      "peeking through the tavern window",
      "catch sight of the shiny gilded chest and collect ginkgo leaves",
      3,
    ),
  );
  world.addMemory(
    pip,
    "I saw a shimmering golden chest inside the tavern and heard weird splashing noises near the drain behind the building.",
    ["chest", "grate", "clue"],
    ["baron_cask", "tavern"],
  );

  const clara = world.addNpc(
    new Npc(
      "clara",
      "Clara",
      "Village Herbalist",
      ["gentle", "observant", "kind"],
      "market",
      "market_garden",
      "tending rosemary and moon-petals in the garden",
      "finish tending the garden and join friends by the campfire or tavern",
      3,
    ),
  );
  world.addMemory(
    clara,
    "I promised to bring Maren fresh mint for evening stew at The Golden Tankard.",
    ["maren", "tavern", "garden"],
    ["maren", "tavern"],
  );

  const tomas = world.addNpc(
    new Npc(
      "tomas",
      "Tomas",
      "Woodcutter",
      ["jovial", "hardworking", "sociable"],
      "market",
      "market_campfire",
      "warming up beside the square campfire",
      "unwind after splitting oak logs and share stories over a pint",
      3,
    ),
  );
  world.addMemory(
    tomas,
    "The campfire in Market Square keeps the evening chill off before heading inside the tavern.",
    ["campfire", "market", "tavern"],
    ["market", "tavern"],
  );

  // 6. Authored Daily Schedules with Spot placement
  const schedules: Record<string, ScheduleEntry[]> = {
    maren: [
      { id: "maren_rest", startMinuteOfDay: 1 * 60, destinationId: "tavern", spotId: "tavern_hearth", activity: "resting quietly after closing", goal: "recover energy for the day", kind: "sleep" },
      { id: "maren_open", startMinuteOfDay: 7 * 60, destinationId: "tavern", spotId: "tavern_bar", activity: "preparing mugs and breakfast at the bar", goal: "open The Golden Tankard", kind: "work" },
      { id: "maren_market", startMinuteOfDay: 12 * 60, destinationId: "market", spotId: "market_stall", activity: "picking up fresh tavern supplies", goal: "restock kitchen goods", kind: "meal" },
      { id: "maren_evening", startMinuteOfDay: 17 * 60, destinationId: "tavern", spotId: "tavern_bar", activity: "pouring honey-ale behind the bar", goal: "serve evening guests and watch her kegs", kind: "work" },
    ],
    rowan: [
      { id: "rowan_rest", startMinuteOfDay: 0 * 60, destinationId: "tavern", spotId: "tavern_tables", activity: "resting at a quiet corner table", goal: "rest until morning", kind: "sleep" },
      { id: "rowan_patrol", startMinuteOfDay: 8 * 60, destinationId: "forge", spotId: "forge_yard", activity: "checking his armor and blade", goal: "keep arms ready", kind: "work" },
      { id: "rowan_square", startMinuteOfDay: 13 * 60, destinationId: "market", spotId: "market_campfire", activity: "chatting with villagers in the square", goal: "hear local rumors", kind: "social" },
      { id: "rowan_tavern", startMinuteOfDay: 17 * 60, destinationId: "tavern", spotId: "tavern_floor", activity: "swapping tales on the crimson rug", goal: "enjoy the evening and inspect Bram's wager", kind: "social" },
    ],
    lyra: [
      { id: "lyra_rest", startMinuteOfDay: 0 * 60, destinationId: "brook", spotId: "brook_glade", activity: "resting quietly under the woodland canopy", goal: "regain strength", kind: "sleep" },
      { id: "lyra_scout", startMinuteOfDay: 7 * 60, destinationId: "brook", spotId: "brook_bridge", activity: "scouting tracks along the brook", goal: "watch the western approach", kind: "patrol" },
      { id: "lyra_evening", startMinuteOfDay: 17 * 60, destinationId: "tavern", spotId: "tavern_floor", activity: "watching the tavern room with a keen eye", goal: "unwind over cider while staying alert", kind: "social" },
    ],
    alden: [
      { id: "alden_rest", startMinuteOfDay: 1 * 60, destinationId: "study", spotId: "study_desk", activity: "dozing beside his grimoires", goal: "rest his mind", kind: "sleep" },
      { id: "alden_research", startMinuteOfDay: 8 * 60, destinationId: "study", spotId: "study_rune", activity: "calibrating resonance charms in the study", goal: "study local mana currents", kind: "work" },
      { id: "alden_tavern", startMinuteOfDay: 17 * 60 + 30, destinationId: "tavern", spotId: "tavern_cask", activity: "sensing arcane resonance near the cask", goal: "examine the strange magic in the tavern", kind: "work" },
      { id: "alden_late", startMinuteOfDay: 21 * 60, destinationId: "study", spotId: "study_desk", activity: "recording tonight's findings at his desk", goal: "log arcane observations", kind: "work" },
    ],
    bram: [
      { id: "bram_rest", startMinuteOfDay: 0 * 60, destinationId: "tavern", spotId: "tavern_tables", activity: "resting near his travel packs", goal: "sleep through the night", kind: "sleep" },
      { id: "bram_stall", startMinuteOfDay: 9 * 60, destinationId: "market", spotId: "market_stall", activity: "hawking curiosities at the market stall", goal: "make profitable sales", kind: "work" },
      { id: "bram_tavern", startMinuteOfDay: 17 * 60, destinationId: "tavern", spotId: "tavern_cask", activity: "showing off the Baron's Cask", goal: "keep an eye on his chest and entertain the crowd", kind: "social" },
    ],
    grimjaw: [
      { id: "grimjaw_rest", startMinuteOfDay: 1 * 60, destinationId: "market", spotId: "market_campfire", activity: "napping beside the dying embers", goal: "rest up", kind: "sleep" },
      { id: "grimjaw_forge", startMinuteOfDay: 10 * 60, destinationId: "forge", spotId: "forge_yard", activity: "trading banter with Garrick outside the forge", goal: "have his axe edge checked", kind: "social" },
      { id: "grimjaw_tavern", startMinuteOfDay: 17 * 60, destinationId: "tavern", spotId: "tavern_tables", activity: "drinking honey-ale at the south tables", goal: "enjoy a lively night at The Golden Tankard", kind: "social" },
    ],
    cedric: [
      { id: "cedric_rest", startMinuteOfDay: 22 * 60, destinationId: "tavern", spotId: "tavern_hearth", activity: "dozing in his hearthside chair", goal: "get a warm night's rest", kind: "sleep" },
      { id: "cedric_ginkgo", startMinuteOfDay: 9 * 60, destinationId: "market", spotId: "market_ginkgo", activity: "enjoying the breeze beneath the golden ginkgo", goal: "greet passing townsfolk", kind: "rest" },
      { id: "cedric_hearth", startMinuteOfDay: 16 * 60, destinationId: "tavern", spotId: "tavern_hearth", activity: "warming his hands by the hearth", goal: "tell stories and watch the cellar grate", kind: "social" },
    ],
    king: [
      { id: "king_rest", startMinuteOfDay: 23 * 60, destinationId: "tavern", spotId: "tavern_tables", activity: "retiring quietly to the royal guest corner", goal: "rest after an eventful evening", kind: "sleep" },
      { id: "king_square", startMinuteOfDay: 9 * 60, destinationId: "market", spotId: "market_ginkgo", activity: "strolling beneath the golden ginkgo to greet townsfolk", goal: "hear how Oakhaven fares", kind: "social" },
      { id: "king_forge", startMinuteOfDay: 13 * 60, destinationId: "forge", spotId: "forge_yard", activity: "inspecting Garrick's fine steelwork at the forge", goal: "admire local craftsmanship", kind: "social" },
      { id: "king_hearth", startMinuteOfDay: 17 * 60, destinationId: "tavern", spotId: "tavern_hearth", activity: "sipping spiced wine from his golden goblet by the hearth", goal: "enjoy Oakhaven's hospitality and observe Bram's cask", kind: "social" },
    ],
    garrick: [
      { id: "garrick_rest", startMinuteOfDay: 23 * 60, destinationId: "forge", spotId: "forge_anvil", activity: "resting after banking the forge coals", goal: "sleep until dawn", kind: "sleep" },
      { id: "garrick_work", startMinuteOfDay: 7 * 60, destinationId: "forge", spotId: "forge_anvil", activity: "hammering glowing steel at the anvil", goal: "finish village tool orders", kind: "work" },
      { id: "garrick_pint", startMinuteOfDay: 19 * 60, destinationId: "tavern", spotId: "tavern_bar", activity: "sharing a hard-earned pint at the bar", goal: "relax after a long day at the forge", kind: "social" },
    ],
    marcus: [
      { id: "marcus_rest", startMinuteOfDay: 2 * 60, destinationId: "market", spotId: "market_campfire", activity: "catching brief rest off-watch", goal: "recover for morning rounds", kind: "sleep" },
      { id: "marcus_bridge", startMinuteOfDay: 8 * 60, destinationId: "brook", spotId: "brook_bridge", activity: "inspecting travelers at Brookside Bridge", goal: "keep the western bridge safe", kind: "patrol" },
      { id: "marcus_square", startMinuteOfDay: 15 * 60, destinationId: "market", spotId: "market_steps", activity: "keeping watch outside The Golden Tankard", goal: "watch the tavern entrance and market", kind: "patrol" },
      { id: "marcus_east", startMinuteOfDay: 20 * 60, destinationId: "graveyard", spotId: "graveyard_gate", activity: "checking the eastern lane by the graveyard gate", goal: "ensure the village outskirts stay calm", kind: "patrol" },
    ],
    pip: [
      { id: "pip_rest", startMinuteOfDay: 21 * 60, destinationId: "market", spotId: "market_garden", activity: "heading in for bedtime", goal: "sleep soundly", kind: "sleep" },
      { id: "pip_play", startMinuteOfDay: 9 * 60, destinationId: "market", spotId: "market_ginkgo", activity: "collecting golden ginkgo leaves", goal: "play in the square", kind: "social" },
      { id: "pip_peek", startMinuteOfDay: 17 * 60, destinationId: "market", spotId: "market_steps", activity: "peeking through the tavern window", goal: "see what the heroes are up to inside", kind: "social" },
    ],
    clara: [
      { id: "clara_rest", startMinuteOfDay: 22 * 60, destinationId: "market", spotId: "market_garden", activity: "resting for the night", goal: "wake fresh for gardening", kind: "sleep" },
      { id: "clara_garden", startMinuteOfDay: 7 * 60, destinationId: "market", spotId: "market_garden", activity: "tending rosemary and moon-petals in the garden", goal: "harvest fresh herbs", kind: "work" },
      { id: "clara_tavern", startMinuteOfDay: 18 * 60 + 30, destinationId: "tavern", spotId: "tavern_tables", activity: "enjoying warm stew at the tavern tables", goal: "deliver herbs to Maren and dine", kind: "meal" },
    ],
    tomas: [
      { id: "tomas_rest", startMinuteOfDay: 22 * 60, destinationId: "market", spotId: "market_campfire", activity: "turning in for the night", goal: "rest sore shoulders", kind: "sleep" },
      { id: "tomas_wood", startMinuteOfDay: 8 * 60, destinationId: "brook", spotId: "brook_glade", activity: "chopping fallen oak timber in the glade", goal: "gather firewood for the village", kind: "work" },
      { id: "tomas_campfire", startMinuteOfDay: 17 * 60, destinationId: "market", spotId: "market_campfire", activity: "warming up beside the square campfire", goal: "share stories by the fire", kind: "social" },
      { id: "tomas_tavern", startMinuteOfDay: 19 * 60 + 15, destinationId: "tavern", spotId: "tavern_bar", activity: "enjoying an evening mug at the bar", goal: "catch up with tavern friends", kind: "social" },
    ],
  };

  for (const [npcId, entries] of Object.entries(schedules)) {
    const npc = world.getNpc(npcId);
    npc.schedule.push(...entries);
  }

  // Seed realistic deterministic 18:00 evening needs (so supper hunger & evening tiredness vary naturally)
  for (const npc of world.npcs.values()) {
    let h = 0;
    for (let i = 0; i < npc.id.length; i++) h = (h * 31 + npc.id.charCodeAt(i)) % 97;
    npc.needs.hunger = 0.1 + (h % 26) / 100; // 0.10 .. 0.35
    npc.needBands.hunger = Math.floor(npc.needs.hunger / 0.25);
    npc.needs.fatigue = 0.08 + ((h * 7) % 22) / 100; // 0.08 .. 0.29
    npc.needBands.fatigue = Math.floor(npc.needs.fatigue / 0.25);
  }

  return {
    world,
    meta: {
      spotWaypoints,
      propToObjectId: {
        baron_chest: "baron_cask",
        cellar_lever: "cellar_lever",
        tavern_keg: "honey_ale_keg",
        cellar_grate: "cellar_grate",
      },
    },
  };
}

/**
 * Emits a gentle, grounding opening sensory disturbance inside The Golden Tankard
 * so tavern guests immediately perceive something concrete and begin reacting organically.
 */
export function triggerOpeningDisturbance(engine: SimulationEngine): void {
  engine.emitExternalEvent({
    locationId: "tavern",
    spotId: "tavern_cask",
    objectiveDescription:
      "A sharp metallic clank and a wet splash echo from beneath the iron cellar grate near the Baron's Cask.",
    cues: [
      {
        modality: "sound",
        reach: "same_location",
        text: "A sharp metallic clank and a wet splash echo up from beneath the iron cellar grate by the Baron's Cask!",
        tags: tags("disturbance", "sound", "grate", "anomaly"),
        // Alden & Bram are standing right beside the cask/grate, so their relationshipRelevance spikes first;
        // others across the tavern hear it in their buffer and react organically as events unfold.
        entityIds: entities("cellar_grate", "baron_cask", "alden", "bram"),
        salience: { unexpectedness: 0.56, danger: 0.25, goalRelevance: 0.35 },
      },
      {
        modality: "sound",
        reach: "adjacent",
        text: "A muffled metallic rattle sounds from inside The Golden Tankard Tavern.",
        tags: tags("disturbance", "sound", "tavern"),
        entityIds: entities("tavern"),
        salience: { unexpectedness: 0.38 },
      },
    ],
  });
}
