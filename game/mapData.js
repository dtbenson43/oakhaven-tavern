// Oakhaven Medieval Town — Map Geometry, Seamless Auto-Tiling, Cutaway Interiors, Props & A* NavGrid

export const TILE_SIZE = 64;
export const MAP_COLS = 38;
export const MAP_ROWS = 26;
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

// Camera jump landmarks
export const LANDMARKS = {
  tavern:    { label: "The Golden Tankard", x: 17.8 * TILE_SIZE, y: 8.2 * TILE_SIZE, zoom: 1.32 },
  market:    { label: "Market Square",      x: 18.0 * TILE_SIZE, y: 16.5 * TILE_SIZE, zoom: 1.15 },
  forge:     { label: "Garrick's Forge",    x: 8.2 * TILE_SIZE,  y: 9.2 * TILE_SIZE, zoom: 1.35 },
  study:     { label: "Arcane Study",       x: 28.5 * TILE_SIZE, y: 7.2 * TILE_SIZE, zoom: 1.35 },
  graveyard: { label: "Old Graveyard",      x: 34.4 * TILE_SIZE, y: 15.8 * TILE_SIZE, zoom: 1.15 },
  overview:  { label: "Village Overview",   x: 19.0 * TILE_SIZE, y: 12.6 * TILE_SIZE, zoom: 0.62 },
};

// Building rectangles (tile coordinates, inclusive)
export const ZONES = {
  tavern:    { x1: 11, y1: 2,  x2: 24, y2: 12, floorX1: 12, floorY1: 5, floorX2: 23, floorY2: 11 },
  forge:     { x1: 6,  y1: 5,  x2: 10, y2: 11, floorX1: 7,  floorY1: 8, floorX2: 9,  floorY2: 10 },
  study:     { x1: 26, y1: 3,  x2: 31, y2: 9,  floorX1: 27, floorY1: 6, floorX2: 30, floorY2: 8  },
  graveyard: { x1: 32, y1: 11, x2: 36, y2: 21 },
};

// Named tile waypoints for autonomous Sims routines & Tavern Story choreography
export const WAYPOINTS = {
  // Tavern interior
  tavern_bar_behind:    { col: 12.6, row: 7.4 },
  tavern_bar_north:     { col: 12.6, row: 5.8 },
  tavern_bar_patron1:   { col: 14.9, row: 6.7 },
  tavern_bar_patron2:   { col: 14.9, row: 8.2 },
  tavern_hearth_left:   { col: 16.4, row: 6.1 },
  tavern_hearth_right:  { col: 18.6, row: 6.1 },
  tavern_carpet_west:   { col: 16.1, row: 7.9 },
  tavern_carpet_center: { col: 17.6, row: 8.0 },
  tavern_carpet_east:   { col: 19.1, row: 7.9 },
  tavern_table_sw:      { col: 14.6, row: 10.3 },
  tavern_table_se:      { col: 20.5, row: 9.7 },
  tavern_chest_front:   { col: 22.4, row: 6.6 },
  tavern_lever_front:   { col: 20.3, row: 6.1 },
  tavern_grate:         { col: 22.3, row: 5.8 },
  tavern_grate_south:   { col: 21.6, row: 7.3 },
  tavern_door_inside:   { col: 17.8, row: 11.1 },
  tavern_door_outside:  { col: 17.8, row: 13.4 },
  tavern_window_peek:   { col: 15.2, row: 13.3 },

  // Forge
  forge_anvil:          { col: 8.2, row: 9.1 },
  forge_door_out:       { col: 8.2, row: 12.4 },

  // Arcane Study
  study_desk:           { col: 28.5, row: 7.2 },
  study_rune:           { col: 29.5, row: 7.6 },
  study_door_out:       { col: 28.5, row: 10.4 },

  // Village Square & Surroundings
  market_campfire_w:    { col: 16.6, row: 17.2 },
  market_campfire_e:    { col: 19.5, row: 17.2 },
  market_campfire_n:    { col: 18.0, row: 15.6 },
  market_stall_front:   { col: 22.8, row: 16.2 },
  market_ginkgo:        { col: 14.2, row: 16.8 },
  garden_center:        { col: 9.4,  row: 18.6 },
  bridge_east:          { col: 5.5,  row: 15.5 },
  bridge_west:          { col: 1.4,  row: 15.5 },
  west_glade:           { col: 1.1,  row: 11.4 },
  road_east:            { col: 27.2, row: 15.6 },
  graveyard_gate:       { col: 31.3, row: 15.8 },
  graveyard_inner:      { col: 33.8, row: 15.8 },
  graveyard_south:      { col: 34.0, row: 18.8 },
  patrol_nw:            { col: 11.0, row: 14.5 },
  patrol_ne:            { col: 25.0, row: 14.5 },
  patrol_s:             { col: 18.0, row: 20.5 },
};

// Resolve exact Meadow dirt-on-grass tile number (from verified contact sheet!)
export function resolveDirtTile(isDirt, c, r) {
  const N = !isDirt(c, r - 1);
  const S = !isDirt(c, r + 1);
  const W = !isDirt(c - 1, r);
  const E = !isDirt(c + 1, r);

  // Cardinal edges first
  if (N && S && W && !E) return 43;
  if (N && S && E && !W) return 48;
  if (N && S && !W && !E) return 44;
  if (W && E && N && !S) return 46;
  if (W && E && S && !N) return 49;
  if (W && E && !N && !S) return 47;

  const NW = !isDirt(c - 1, r - 1);
  const NE = !isDirt(c + 1, r - 1);
  const SW = !isDirt(c - 1, r + 1);
  const SE = !isDirt(c + 1, r + 1);

  if (N && W) return SE ? 19 : 15;
  if (N && E) return SW ? 20 : 16;
  if (S && W) return NE ? 21 : 17;
  if (S && E) return NW ? 22 : 18;

  if (N) {
    if (SW && SE) return 37;
    if (SE) return 27;
    if (SW) return 28;
    return 8;
  }
  if (S) {
    if (NW && NE) return 39;
    if (NE) return 29;
    if (NW) return 30;
    return 2;
  }
  if (W) {
    if (NE && SE) return 23;
    if (NE) return 25;
    if (SE) return 35;
    return 6;
  }
  if (E) {
    if (NW && SW) return 24;
    if (NW) return 26;
    if (SW) return 36;
    return 4;
  }

  // Interior dirt tile — check diagonal grass notches
  if (NW && NE) return 31;
  if (SW && SE) return 32;
  if (NE && SE) return 33;
  if (NW && SW) return 34;
  if (NW && SE) return 40;
  if (NE && SW) return 41;
  if (SE) return 1;
  if (NE) return 7;
  if (NW) return 9;
  if (SW) return 10;

  return ((c * 7 + r * 13) % 5 === 0) ? 72 : 3;
}

// Resolve Meadow water-on-grass tile number seamlessly for rivers & ponds
export function resolveWaterTile(isWater, c, r) {
  const N = !isWater(c, r - 1);
  const S = !isWater(c, r + 1);
  const W = !isWater(c - 1, r);
  const E = !isWater(c + 1, r);

  if (N && W) return 64;
  if (N && E) return 65;
  if (S && W) return 66;
  if (S && E) return 67;
  if (N) return 57;
  if (S) return 51;
  if (W) return 55;
  if (E) return 53;

  const NW = !isWater(c - 1, r - 1);
  const NE = !isWater(c + 1, r - 1);
  const SW = !isWater(c - 1, r + 1);
  const SE = !isWater(c + 1, r + 1);
  if (SE) return 50;
  if (SW) return 52;
  if (NE) return 56;
  if (NW) return 58;
  return 59;
}

// Determine whether a ground or overlay tile blocks walking by default
const SOLID_GROUND_REGEX = /^(c_tile_(5|6|7|8|9|10|11|12|21|22|47|48|49|50|51|52|53|54|55|56|58|59|66|67|70|71|73)|d_tile_(5|6|7|8|9|10|11|12|21|22|47|48|49|50|51|52|53|54|55|56)|m_tile_(50|51|52|53|55|56|57|58|59|64|65|66|67))$/;
const SOLID_OVERLAY_REGEX = /^(m_fence_|g_fence_)/;
const BRIDGE_DECK_REGEX = /^m_bridge_h_(4|5|6)$/;

export function isTileKeySolid(groundKey, overlayKey) {
  if (overlayKey && BRIDGE_DECK_REGEX.test(overlayKey)) return false;
  if (overlayKey && SOLID_OVERLAY_REGEX.test(overlayKey)) return true;
  if (groundKey && SOLID_GROUND_REGEX.test(groundKey)) return true;
  return false;
}

export function isMeadowDirtKey(key) {
  if (!key || !key.startsWith("m_tile_")) return false;
  const n = Number(key.slice(7));
  return (n >= 1 && n <= 49 && n !== 5) || n === 72;
}

export function isMeadowWaterKey(key) {
  if (!key || !key.startsWith("m_tile_")) return false;
  const n = Number(key.slice(7));
  return (n >= 50 && n <= 67 && n !== 54);
}

// Recompute full walkability grid from ground, overlay, solid props & manual overrides
export function recomputeWalkable(map) {
  const overrides = map.walkOverrides || {};
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      map.walkable[r][c] = !isTileKeySolid(map.ground[r][c], map.overlay[r][c]);
    }
  }
  for (const prop of map.props) {
    if (prop.solidTiles) {
      for (const [sc, sr] of prop.solidTiles) {
        if (sr >= 0 && sr < map.rows && sc >= 0 && sc < map.cols) {
          map.walkable[sr][sc] = false;
        }
      }
    }
  }
  for (const [coord, val] of Object.entries(overrides)) {
    const [sc, sr] = coord.split(",").map(Number);
    if (sr >= 0 && sr < map.rows && sc >= 0 && sc < map.cols) {
      map.walkable[sr][sc] = Boolean(val);
    }
  }
}

export function serializeMap(map) {
  return {
    version: 1,
    cols: map.cols,
    rows: map.rows,
    ground: map.ground.map((row) => [...row]),
    overlay: map.overlay.map((row) => [...row]),
    walkOverrides: { ...(map.walkOverrides || {}) },
    props: map.props.map((p) => ({ ...p })),
  };
}

export function applySerializedMap(map, data) {
  if (!data || !Array.isArray(data.ground) || !Array.isArray(data.overlay)) return false;
  if (data.ground.length !== map.rows || data.ground[0]?.length !== map.cols) return false;
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      map.ground[r][c] = data.ground[r][c];
      map.overlay[r][c] = data.overlay[r][c] ?? null;
    }
  }
  map.walkOverrides = { ...(data.walkOverrides || {}) };
  if (Array.isArray(data.props)) {
    map.props.length = 0;
    for (const p of data.props) map.props.push({ ...p });
  }
  recomputeWalkable(map);
  return true;
}

export function createTownMap() {
  // 1. Dirt road mask (true = dirt road / plaza)
  const dirtMask = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false));
  const paintDirt = (x1, y1, x2, y2) => {
    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) {
          dirtMask[r][c] = true;
        }
      }
    }
  };

  // Main village crossroad & market plaza
  paintDirt(12, 13, 24, 19); // Central town plaza & tavern courtyard
  paintDirt(5, 14, 12, 16);  // Road west to bridge & forge
  paintDirt(7, 11, 9, 14);   // Forge spur road
  paintDirt(24, 14, 31, 16); // East road toward graveyard
  paintDirt(27, 9, 29, 15);  // Arcane Study spur road
  paintDirt(17, 19, 19, 25); // South village entrance road
  paintDirt(0, 14, 1, 16);   // Woodland path across bridge
  paintDirt(32, 15, 35, 17); // Graveyard entry path

  const isDirt = (c, r) => {
    if (c < 0 || c >= MAP_COLS || r < 0 || r >= MAP_ROWS) return false;
    return dirtMask[r][c];
  };

  // 2. Ground tile layers: ground[r][c] = asset key
  const ground = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill("m_tile_5"));
  const overlay = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(null));
  const walkable = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(true));

  // Fill outdoor meadow + dirt roads + Brookside River
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      // Subtle grass variation
      ground[r][c] = ((c * 3 + r * 5) % 4 === 0) ? "m_tile_54" : "m_tile_5";

      // River along cols 2..4
      if (c === 2) {
        ground[r][c] = "m_tile_55";
        walkable[r][c] = false;
      } else if (c === 3) {
        ground[r][c] = "m_tile_59";
        walkable[r][c] = false;
      } else if (c === 4) {
        ground[r][c] = "m_tile_53";
        walkable[r][c] = false;
      } else if (dirtMask[r][c]) {
        const tid = resolveDirtTile(isDirt, c, r);
        ground[r][c] = `m_tile_${tid}`;
      }
    }
  }

  // Graveyard earthy tint inside fence (cols 32..36, rows 12..20)
  for (let r = 12; r <= 20; r++) {
    for (let c = 32; c <= 36; c++) {
      if (!dirtMask[r][c]) {
        ground[r][c] = ((c + r) % 3 === 0) ? "g_tile_54" : "g_tile_5";
      }
    }
  }

  // Horizontal wooden bridge spanning cleanly from west grass bank (col 1) across river (cols 2..4) to east road (col 5)!
  overlay[14][1] = "m_bridge_h_1";
  overlay[14][2] = "m_bridge_h_2";
  overlay[14][3] = "m_bridge_h_2";
  overlay[14][4] = "m_bridge_h_2";
  overlay[14][5] = "m_bridge_h_3";
  overlay[15][1] = "m_bridge_h_4";
  overlay[15][2] = "m_bridge_h_5";
  overlay[15][3] = "m_bridge_h_5";
  overlay[15][4] = "m_bridge_h_5";
  overlay[15][5] = "m_bridge_h_6";
  overlay[16][1] = "m_bridge_h_7";
  overlay[16][2] = "m_bridge_h_8";
  overlay[16][3] = "m_bridge_h_8";
  overlay[16][4] = "m_bridge_h_8";
  overlay[16][5] = "m_bridge_h_9";
  walkable[15][1] = true;
  walkable[15][2] = true;
  walkable[15][3] = true;
  walkable[15][4] = true;
  walkable[15][5] = true;

  // Helper to stamp a cutaway stone building (castle or dungeon tileset)
  const buildRoom = (prefix, x1, y1, x2, y2, doorCols, pillarCols = []) => {
    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        // Top wall cap row
        if (r === y1) {
          ground[r][c] = c === x1 ? `${prefix}_tile_47` : c === x2 ? `${prefix}_tile_49` : `${prefix}_tile_48`;
          walkable[r][c] = false;
        }
        // Left & right side walls
        else if (c === x1 && r < y2) {
          ground[r][c] = `${prefix}_tile_50`;
          walkable[r][c] = false;
        } else if (c === x2 && r < y2) {
          ground[r][c] = `${prefix}_tile_52`;
          walkable[r][c] = false;
        }
        // Bottom cutaway wall with doorway opening
        else if (r === y2) {
          if (doorCols.includes(c)) {
            ground[r][c] = prefix === "c" ? "c_tile_83" : `${prefix}_tile_16`;
            walkable[r][c] = true;
          } else if (c === x1) {
            ground[r][c] = `${prefix}_tile_53`;
            walkable[r][c] = false;
          } else if (c === x2) {
            ground[r][c] = `${prefix}_tile_55`;
            walkable[r][c] = false;
          } else {
            ground[r][c] = `${prefix}_tile_54`;
            walkable[r][c] = false;
          }
        }
        // North interior brick wall (2 rows tall: y1+1 and y1+2)
        else if (r === y1 + 1) {
          if (pillarCols.includes(c)) {
            ground[r][c] = `${prefix}_tile_7`;
          } else {
            const bricks = [5, 6, 8, 6];
            ground[r][c] = `${prefix}_tile_${bricks[(c - x1) % bricks.length]}`;
          }
          walkable[r][c] = false;
        } else if (r === y1 + 2) {
          if (pillarCols.includes(c)) {
            ground[r][c] = `${prefix}_tile_11`;
          } else {
            const friezes = [9, 10, 12, 10];
            ground[r][c] = `${prefix}_tile_${friezes[(c - x1) % friezes.length]}`;
          }
          walkable[r][c] = false;
        }
        // Interior stone floor
        else {
          if (r === y1 + 3 && c === x1 + 1) ground[r][c] = `${prefix}_tile_20`;
          else if (r === y1 + 3) ground[r][c] = `${prefix}_tile_19`;
          else if (c === x1 + 1) ground[r][c] = `${prefix}_tile_18`;
          else {
            const floors = [16, 17, 16, 14];
            ground[r][c] = `${prefix}_tile_${floors[(c * 3 + r * 7) % floors.length]}`;
          }
          walkable[r][c] = true;
        }
      }
    }
  };

  // --- STAMP BUILDINGS ---
  // 1. THE GOLDEN TANKARD TAVERN (cols 11..24, rows 2..12, double door at cols 17..18)
  buildRoom("c", 11, 2, 24, 12, [17, 18], [15, 20]);

  // Grand Crimson & Gold Tavern Hearth Carpet (cols 15..20, rows 6..9)
  for (let r = 6; r <= 9; r++) {
    for (let c = 15; c <= 20; c++) {
      let tid = 92;
      if (r === 6 && c === 15) tid = 88;
      else if (r === 6 && c === 20) tid = 90;
      else if (r === 6) tid = 89;
      else if (r === 9 && c === 15) tid = 94;
      else if (r === 9 && c === 20) tid = 96;
      else if (r === 9) tid = 95;
      else if (c === 15) tid = 91;
      else if (c === 20) tid = 93;
      overlay[r][c] = `c_tile_${tid}`;
    }
  }

  // Mysterious Tavern Cellar Grate (cols 22, rows 5..6)
  ground[5][22] = "c_tile_13";
  ground[6][22] = "c_tile_13";

  // 2. BLACKSMITH'S FORGE (cols 6..10, rows 5..11, door at col 8)
  buildRoom("d", 6, 5, 10, 11, [8], []);

  // 3. ARCANE STUDY (cols 26..31, rows 3..9, door at col 28)
  buildRoom("c", 26, 3, 31, 9, [28], []);

  // --- GARDEN WOODEN FENCE (cols 6..11, rows 18..21) ---
  // Draw as props or overlay; mark solid border tiles
  const gardenFence = [
    [6, 18, "m_fence_1"], [7, 18, "m_fence_4"], [8, 18, "m_fence_4"], [10, 18, "m_fence_4"], [11, 18, "m_fence_8"],
    [6, 19, "m_fence_2"], [11, 19, "m_fence_2"],
    [6, 20, "m_fence_2"], [11, 20, "m_fence_2"],
    [6, 21, "m_fence_3"], [7, 21, "m_fence_4"], [8, 21, "m_fence_4"], [9, 21, "m_fence_4"], [10, 21, "m_fence_4"], [11, 21, "m_fence_7"],
  ];
  for (const [c, r, key] of gardenFence) {
    overlay[r][c] = key;
    walkable[r][c] = false;
  }

  // --- GRAVEYARD IRON FENCE (cols 32..36, rows 11..21, gate opening at col 32 rows 15..16) ---
  for (let c = 32; c <= 36; c++) {
    overlay[11][c] = c === 32 ? "g_fence_5" : c === 36 ? "g_fence_8" : "g_fence_6";
    walkable[11][c] = false;
    overlay[21][c] = c === 32 ? "g_fence_1" : c === 36 ? "g_fence_2" : "g_fence_6";
    walkable[21][c] = false;
  }
  for (let r = 12; r <= 20; r++) {
    overlay[r][36] = r === 16 ? "g_fence_3" : "g_fence_4";
    walkable[r][36] = false;
    if (r === 14 || r === 17) {
      overlay[r][32] = "g_fence_3"; // Gate stone pillars flanking entry!
      walkable[r][32] = false;
    } else if (r !== 15 && r !== 16) {
      overlay[r][32] = "g_fence_4";
      walkable[r][32] = false;
    }
  }

  // 3. PROPS & INTERACTIVE OBJECTS (y-sorted or wall-mounted!)
  // Each prop: { id?, key, animKeys?, animFps?, x, y, w, h, layer ('wall'|'floor'|'prop'), solidTiles?, pixel?, glow?, interactive? }
  const props = [];
  const addProp = (p) => {
    props.push(p);
    if (p.solidTiles) {
      for (const [sc, sr] of p.solidTiles) {
        if (sr >= 0 && sr < MAP_ROWS && sc >= 0 && sc < MAP_COLS) {
          walkable[sr][sc] = false;
        }
      }
    }
  };

  // === TAVERN WALL DECOR (row 3..4 north wall) ===
  addProp({ key: "c_window_2", x: 13.5 * TILE_SIZE, y: 4.15 * TILE_SIZE, w: 46, h: 86, layer: "wall" });
  addProp({ key: "c_window_3", x: 17.8 * TILE_SIZE, y: 4.25 * TILE_SIZE, w: 88, h: 84, layer: "wall" });
  addProp({ key: "c_window_2", x: 22.0 * TILE_SIZE, y: 4.15 * TILE_SIZE, w: 46, h: 86, layer: "wall" });

  addProp({ key: "c_flag_1", x: 16.0 * TILE_SIZE, y: 4.35 * TILE_SIZE, w: 44, h: 64, layer: "wall" });
  addProp({ key: "c_flag_2", x: 19.6 * TILE_SIZE, y: 4.45 * TILE_SIZE, w: 40, h: 80, layer: "wall" });

  // Animated Wall Torches along Tavern North Wall
  for (const tc of [14.6, 16.7, 18.9, 21.0]) {
    addProp({
      key: "c_wtorch_1",
      animKeys: ["c_wtorch_1", "c_wtorch_2", "c_wtorch_3", "c_wtorch_4"],
      animFps: 8,
      x: tc * TILE_SIZE,
      y: 4.3 * TILE_SIZE,
      w: 38,
      h: 66,
      layer: "wall",
      glow: { radius: 170, color: "255, 168, 76", intensity: 0.48 },
    });
  }

  // Tavern Bookshelf behind north wall
  addProp({
    key: "c_bookshelf_2",
    x: 17.8 * TILE_SIZE,
    y: 5.1 * TILE_SIZE,
    w: 110,
    h: 96,
    layer: "prop",
    solidTiles: [[17, 5], [18, 5]],
  });

  // === TAVERN BAR COUNTER & ALE KEGS (West wing) ===
  addProp({
    key: "c_bookshelf_1",
    x: 12.4 * TILE_SIZE,
    y: 5.1 * TILE_SIZE,
    w: 62,
    h: 88,
    layer: "prop",
    solidTiles: [[12, 5]],
  });
  addProp({
    id: "ale_keg",
    key: "c_barrel_3",
    x: 12.45 * TILE_SIZE,
    y: 6.45 * TILE_SIZE,
    w: 48,
    h: 60,
    layer: "prop",
    solidTiles: [[12, 6]],
    interactive: {
      title: "Golden Tankard Reserve Keg",
      subtitle: "Tavern Ale Cask",
      clueId: "clue_keg",
      desc: "Maren's prized honey-amber ale. Wait—there are sticky green slime prints running straight from the cellar grate right up to the tap!",
      actionLabel: "Ring Bar Bell",
      actionType: "ring_bell",
    },
  });
  addProp({ key: "c_barrel_1", x: 12.45 * TILE_SIZE, y: 8.6 * TILE_SIZE, w: 46, h: 58, layer: "prop", solidTiles: [[12, 8]] });
  addProp({ key: "c_barrel_2", x: 12.45 * TILE_SIZE, y: 9.6 * TILE_SIZE, w: 46, h: 58, layer: "prop", solidTiles: [[12, 9]] });

  // Bar Counter Tables (col 13.7, rows 6.6 & 8.1)
  addProp({ key: "c_table", x: 13.75 * TILE_SIZE, y: 6.9 * TILE_SIZE, w: 72, h: 74, layer: "prop", solidTiles: [[13, 6]] });
  addProp({ key: "c_table", x: 13.75 * TILE_SIZE, y: 8.2 * TILE_SIZE, w: 72, h: 74, layer: "prop", solidTiles: [[13, 7], [13, 8]] });
  // Bar tabletop items (drawn slightly elevated with higher sortY)
  addProp({ key: "c_glass_2", x: 13.6 * TILE_SIZE, y: 6.5 * TILE_SIZE, w: 18, h: 21, layer: "prop", sortOffset: 38 });
  addProp({ key: "c_glass_2", x: 13.9 * TILE_SIZE, y: 7.7 * TILE_SIZE, w: 18, h: 21, layer: "prop", sortOffset: 38 });
  addProp({ key: "c_plate_2", x: 13.65 * TILE_SIZE, y: 8.1 * TILE_SIZE, w: 22, h: 17, layer: "prop", sortOffset: 38 });
  addProp({
    key: "c_tcand_1",
    animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"],
    animFps: 7,
    x: 13.75 * TILE_SIZE,
    y: 6.1 * TILE_SIZE,
    w: 28,
    h: 28,
    layer: "prop",
    sortOffset: 44,
    glow: { radius: 115, color: "255, 194, 98", intensity: 0.42 },
  });

  // Bar stools
  addProp({ key: "c_chair", x: 14.65 * TILE_SIZE, y: 6.7 * TILE_SIZE, w: 28, h: 27, layer: "floor" });
  addProp({ key: "c_chair", x: 14.65 * TILE_SIZE, y: 8.0 * TILE_SIZE, w: 28, h: 27, layer: "floor" });

  // === TAVERN DINING TABLES & STOOLS ===
  // South-West Table
  addProp({ key: "c_chair", x: 13.8 * TILE_SIZE, y: 10.6 * TILE_SIZE, w: 28, h: 27, layer: "floor" });
  addProp({ key: "c_chair", x: 15.5 * TILE_SIZE, y: 10.6 * TILE_SIZE, w: 28, h: 27, layer: "floor" });
  addProp({ key: "c_table", x: 14.65 * TILE_SIZE, y: 10.85 * TILE_SIZE, w: 78, h: 78, layer: "prop", solidTiles: [[14, 10]] });
  addProp({ key: "c_glass_2", x: 14.4 * TILE_SIZE, y: 10.45 * TILE_SIZE, w: 18, h: 21, layer: "prop", sortOffset: 36 });
  addProp({ key: "c_plate_1", x: 14.88 * TILE_SIZE, y: 10.55 * TILE_SIZE, w: 22, h: 17, layer: "prop", sortOffset: 36 });

  // South-East Heroes Table
  addProp({ key: "c_chair", x: 20.6 * TILE_SIZE, y: 10.3 * TILE_SIZE, w: 28, h: 27, layer: "floor" });
  addProp({ key: "c_chair", x: 22.3 * TILE_SIZE, y: 10.3 * TILE_SIZE, w: 28, h: 27, layer: "floor" });
  addProp({ key: "c_table", x: 21.45 * TILE_SIZE, y: 10.6 * TILE_SIZE, w: 80, h: 80, layer: "prop", solidTiles: [[21, 10]] });
  addProp({ key: "c_glass_2", x: 21.15 * TILE_SIZE, y: 10.15 * TILE_SIZE, w: 18, h: 21, layer: "prop", sortOffset: 36 });
  addProp({ key: "c_glass_1", x: 21.72 * TILE_SIZE, y: 10.3 * TILE_SIZE, w: 17, h: 20, layer: "prop", sortOffset: 36 });
  addProp({
    key: "c_tcand_1",
    animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"],
    animFps: 8,
    x: 21.45 * TILE_SIZE,
    y: 10.1 * TILE_SIZE,
    w: 28,
    h: 28,
    layer: "prop",
    sortOffset: 42,
    glow: { radius: 120, color: "255, 190, 92", intensity: 0.42 },
  });

  // Standing Chandeliers flanking tavern entrance
  for (const cc of [16.15, 19.85]) {
    addProp({
      key: "c_cand_1",
      animKeys: ["c_cand_1", "c_cand_2", "c_cand_3"],
      animFps: 7,
      x: cc * TILE_SIZE,
      y: 11.45 * TILE_SIZE,
      w: 58,
      h: 76,
      layer: "prop",
      glow: { radius: 155, color: "255, 186, 86", intensity: 0.45 },
    });
  }

  // === MYSTERIOUS CELLAR AREA (East Wing of Tavern) ===
  // Cellar ladder/stairs beside grate
  addProp({ key: "d_ladder_1", x: 23.45 * TILE_SIZE, y: 6.7 * TILE_SIZE, w: 54, h: 42, layer: "floor" });

  // Interactive Cellar Lever!
  addProp({
    id: "cellar_lever",
    key: "c_lever_1",
    x: 20.55 * TILE_SIZE,
    y: 5.5 * TILE_SIZE,
    w: 44,
    h: 34,
    layer: "prop",
    stateFrame: 1, // 1 = locked, 4 = pulled open
    interactive: {
      title: "Iron Cellar Grate Lever",
      subtitle: "Suspicious Mechanism",
      clueId: "clue_lever",
      desc: "An old iron counterweight lever controlling the cellar grate lock. Scorch marks around the handle suggest a stray magic bolt struck it!",
      actionLabel: "Toggle Lever",
      actionType: "toggle_lever",
    },
  });

  // Interactive Baron's Gilded Chest!
  addProp({
    id: "baron_chest",
    key: "c_chest_closed",
    x: 23.15 * TILE_SIZE,
    y: 5.75 * TILE_SIZE,
    w: 62,
    h: 50,
    layer: "prop",
    solidTiles: [[23, 5]],
    glow: { radius: 95, color: "255, 222, 105", intensity: 0.35 },
    interactive: {
      title: "The Baron's Gilded Cask",
      subtitle: "Locked Treasure Chest",
      clueId: "clue_chest",
      desc: "Merchant Bram hauled this ornate chest into Oakhaven swearing it held ancient Baron's gold—yet faint purple arcane sparks hum beneath the lid.",
      actionLabel: "Inspect Lock",
      actionType: "inspect_chest",
    },
  });

  // Tavern Front Double Door (swings open when people pass or during drama!)
  addProp({
    id: "tavern_door",
    key: "c_bigdoor_2",
    x: 18.0 * TILE_SIZE,
    y: 12.65 * TILE_SIZE,
    w: 126,
    h: 112,
    layer: "prop",
    sortOffset: -18,
  });

  // Hanging Beer Shop Sign outside Tavern!
  addProp({
    key: "sign_beer",
    x: 16.0 * TILE_SIZE,
    y: 13.0 * TILE_SIZE,
    w: 58,
    h: 58,
    layer: "prop",
    pixel: true,
    glow: { radius: 95, color: "255, 198, 92", intensity: 0.32 },
  });
  addProp({ key: "c_barrel_1", x: 15.1 * TILE_SIZE, y: 13.0 * TILE_SIZE, w: 42, h: 52, layer: "prop" });
  addProp({ key: "c_crate", x: 20.6 * TILE_SIZE, y: 13.0 * TILE_SIZE, w: 46, h: 52, layer: "prop" });
  addProp({ key: "c_pot_3", x: 19.7 * TILE_SIZE, y: 13.05 * TILE_SIZE, w: 36, h: 64, layer: "prop" });

  // === BLACKSMITH FORGE FURNISHINGS (cols 6..10, rows 5..11) ===
  addProp({
    key: "d_wtorch_1",
    animKeys: ["d_wtorch_1", "d_wtorch_2", "d_wtorch_3", "d_wtorch_4"],
    animFps: 8,
    x: 7.5 * TILE_SIZE,
    y: 7.25 * TILE_SIZE,
    w: 36,
    h: 62,
    layer: "wall",
    glow: { radius: 130, color: "255, 130, 50", intensity: 0.45 },
  });
  addProp({
    key: "d_wtorch_1",
    animKeys: ["d_wtorch_1", "d_wtorch_2", "d_wtorch_3", "d_wtorch_4"],
    animFps: 7,
    x: 9.5 * TILE_SIZE,
    y: 7.25 * TILE_SIZE,
    w: 36,
    h: 62,
    layer: "wall",
    glow: { radius: 130, color: "255, 130, 50", intensity: 0.45 },
  });
  addProp({
    key: "m_fireplace",
    x: 9.4 * TILE_SIZE,
    y: 8.6 * TILE_SIZE,
    w: 58,
    h: 38,
    layer: "prop",
    solidTiles: [[9, 8]],
    glow: { radius: 195, color: "255, 138, 56", intensity: 0.72 },
  });
  addProp({ key: "c_table", x: 7.45 * TILE_SIZE, y: 9.8 * TILE_SIZE, w: 58, h: 60, layer: "prop", solidTiles: [[7, 9]] });
  addProp({ key: "item_sword", x: 7.32 * TILE_SIZE, y: 9.4 * TILE_SIZE, w: 56, h: 56, layer: "prop", pixel: true, sortOffset: 38 });
  addProp({ key: "item_shield", x: 7.62 * TILE_SIZE, y: 9.5 * TILE_SIZE, w: 56, h: 56, layer: "prop", pixel: true, sortOffset: 38 });
  addProp({ key: "c_barrel_3", x: 9.5 * TILE_SIZE, y: 10.3 * TILE_SIZE, w: 42, h: 52, layer: "prop", solidTiles: [[9, 10]] });
  addProp({ key: "sign_sword", x: 7.2 * TILE_SIZE, y: 11.9 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });
  addProp({ key: "sign_shield", x: 9.8 * TILE_SIZE, y: 11.9 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });

  // === ARCANE STUDY FURNISHINGS (cols 26..31, rows 3..9) ===
  addProp({ key: "c_window_1", x: 28.5 * TILE_SIZE, y: 5.1 * TILE_SIZE, w: 44, h: 80, layer: "wall" });
  addProp({
    key: "c_wtorch_1",
    animKeys: ["c_wtorch_1", "c_wtorch_2", "c_wtorch_3", "c_wtorch_4"],
    animFps: 8,
    x: 27.4 * TILE_SIZE,
    y: 5.25 * TILE_SIZE,
    w: 36,
    h: 62,
    layer: "wall",
    glow: { radius: 130, color: "130, 175, 255", intensity: 0.42 },
  });
  addProp({
    key: "c_wtorch_1",
    animKeys: ["c_wtorch_1", "c_wtorch_2", "c_wtorch_3", "c_wtorch_4"],
    animFps: 7,
    x: 29.8 * TILE_SIZE,
    y: 5.25 * TILE_SIZE,
    w: 36,
    h: 62,
    layer: "wall",
    glow: { radius: 130, color: "130, 175, 255", intensity: 0.42 },
  });
  addProp({ key: "c_bookshelf_1", x: 27.5 * TILE_SIZE, y: 6.2 * TILE_SIZE, w: 62, h: 88, layer: "prop", solidTiles: [[27, 6]] });
  addProp({ key: "c_bookshelf_2", x: 30.1 * TILE_SIZE, y: 6.2 * TILE_SIZE, w: 80, h: 74, layer: "prop", solidTiles: [[30, 6]] });
  addProp({
    key: "c_btn_2",
    x: 29.5 * TILE_SIZE,
    y: 7.8 * TILE_SIZE,
    w: 48,
    h: 48,
    layer: "floor",
    glow: { radius: 100, color: "110, 195, 255", intensity: 0.35 },
  });
  addProp({ key: "c_pot_2", x: 27.4 * TILE_SIZE, y: 8.25 * TILE_SIZE, w: 38, h: 48, layer: "prop", solidTiles: [[27, 8]] });
  addProp({ key: "c_pot_3", x: 30.4 * TILE_SIZE, y: 8.25 * TILE_SIZE, w: 38, h: 66, layer: "prop", solidTiles: [[30, 8]] });
  addProp({ key: "sign_magic", x: 27.4 * TILE_SIZE, y: 9.85 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });
  addProp({ key: "sign_potion", x: 29.9 * TILE_SIZE, y: 9.85 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });

  // === MARKET SQUARE & VILLAGE PLAZA ===
  // Merchant Bram's Stall (Tent + Crates + Sign)
  addProp({
    key: "m_tent",
    x: 23.6 * TILE_SIZE,
    y: 15.1 * TILE_SIZE,
    w: 118,
    h: 122,
    layer: "prop",
    solidTiles: [[23, 14], [24, 14]],
  });
  addProp({ key: "sign_coin", x: 22.1 * TILE_SIZE, y: 15.3 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });
  addProp({ key: "m_crate", x: 25.0 * TILE_SIZE, y: 15.3 * TILE_SIZE, w: 46, h: 52, layer: "prop", solidTiles: [[25, 14]] });
  addProp({ key: "m_barrel_1", x: 25.4 * TILE_SIZE, y: 14.5 * TILE_SIZE, w: 42, h: 52, layer: "prop" });

  // Iconic Golden Ginkgo Tree in Village Square!
  addProp({
    key: "gecko_tree",
    x: 13.6 * TILE_SIZE,
    y: 16.4 * TILE_SIZE,
    w: 156,
    h: 156,
    layer: "prop",
    pixel: true,
    solidTiles: [[13, 15]],
    glow: { radius: 120, color: "255, 214, 96", intensity: 0.24 },
  });

  // Village Campfire in Plaza Center
  addProp({
    id: "village_fire",
    key: "m_fireplace",
    x: 18.0 * TILE_SIZE,
    y: 17.4 * TILE_SIZE,
    w: 76,
    h: 50,
    layer: "prop",
    solidTiles: [[18, 17]],
    glow: { radius: 195, color: "255, 148, 56", intensity: 0.62 },
    interactive: {
      title: "Oakhaven Hearthfire",
      subtitle: "Village Square",
      desc: "Townsfolk gather here at dusk to swap stories. Tonight every whisper is about the shimmering chest Merchant Bram carried into the tavern.",
    },
  });

  // Village Signposts
  addProp({
    id: "village_sign",
    key: "m_sign_1",
    x: 11.4 * TILE_SIZE,
    y: 14.3 * TILE_SIZE,
    w: 50,
    h: 52,
    layer: "prop",
    interactive: {
      title: "Oakhaven Crossroads Post",
      subtitle: "Notice Board",
      desc: "West: Garrick's Forge & Brookside Bridge · North: The Golden Tankard Tavern · East: Arcane Study & Old Graveyard.",
    },
  });
  addProp({ key: "m_sign_2", x: 25.9 * TILE_SIZE, y: 14.3 * TILE_SIZE, w: 50, h: 52, layer: "prop" });

  // Standing Plaza Torches
  for (const [tc, tr] of [[15.6, 14.4], [20.4, 14.4], [15.5, 19.3], [20.5, 19.3]]) {
    addProp({
      key: "c_torch_1",
      animKeys: ["c_torch_1", "c_torch_2", "c_torch_3", "c_torch_4"],
      animFps: 9,
      x: tc * TILE_SIZE,
      y: tr * TILE_SIZE,
      w: 54,
      h: 54,
      layer: "prop",
      glow: { radius: 135, color: "255, 165, 72", intensity: 0.45 },
    });
  }

  // === HERB & FLOWER GARDEN (cols 6..11, rows 18..21) ===
  const gardenFlowers = [
    [7.4, 19.3, "m_flower_1"], [8.4, 19.6, "m_flower_2"], [9.5, 19.4, "m_flower_3"],
    [10.2, 20.1, "m_flower_4"], [7.7, 20.3, "m_flower_3"], [8.9, 20.4, "m_flower_1"],
    [10.3, 19.2, "g_pumpkin_2"],
  ];
  for (const [fc, fr, fk] of gardenFlowers) {
    addProp({ key: fk, x: fc * TILE_SIZE, y: fr * TILE_SIZE, w: 38, h: 36, layer: "floor" });
  }
  addProp({ key: "m_bush_1", x: 7.2 * TILE_SIZE, y: 20.7 * TILE_SIZE, w: 54, h: 52, layer: "prop" });
  addProp({ key: "m_bush_2", x: 10.4 * TILE_SIZE, y: 20.7 * TILE_SIZE, w: 54, h: 52, layer: "prop" });

  // === OLD GRAVEYARD & PUMPKIN PATCH (cols 32..36, rows 11..21) ===
  addProp({ key: "g_sign_5", x: 31.4 * TILE_SIZE, y: 14.5 * TILE_SIZE, w: 48, h: 52, layer: "prop" });
  addProp({ key: "g_tomb_2", x: 33.4 * TILE_SIZE, y: 13.3 * TILE_SIZE, w: 50, h: 66, layer: "prop", solidTiles: [[33, 13]] });
  addProp({ key: "g_tomb_3", x: 35.1 * TILE_SIZE, y: 13.5 * TILE_SIZE, w: 50, h: 68, layer: "prop", solidTiles: [[35, 13]] });
  addProp({ key: "g_tomb_1", x: 35.2 * TILE_SIZE, y: 17.5 * TILE_SIZE, w: 46, h: 66, layer: "prop", solidTiles: [[35, 17]] });
  addProp({ key: "g_tomb_4", x: 33.4 * TILE_SIZE, y: 19.6 * TILE_SIZE, w: 42, h: 52, layer: "prop", solidTiles: [[33, 19]] });
  addProp({ key: "g_coffin", x: 35.1 * TILE_SIZE, y: 19.6 * TILE_SIZE, w: 52, h: 64, layer: "prop", solidTiles: [[35, 19]] });
  addProp({ key: "g_scarecrow", x: 30.8 * TILE_SIZE, y: 19.8 * TILE_SIZE, w: 70, h: 78, layer: "prop", solidTiles: [[30, 19]] });
  addProp({ key: "g_pumpkin_1", x: 30.2 * TILE_SIZE, y: 20.5 * TILE_SIZE, w: 34, h: 32, layer: "prop", glow: { radius: 85, color: "255, 150, 40", intensity: 0.4 } });
  addProp({ key: "g_pumpkin_1", x: 31.5 * TILE_SIZE, y: 20.6 * TILE_SIZE, w: 32, h: 30, layer: "prop", glow: { radius: 85, color: "255, 150, 40", intensity: 0.4 } });
  addProp({ key: "g_tree_6", x: 34.8 * TILE_SIZE, y: 12.6 * TILE_SIZE, w: 96, h: 108, layer: "prop" });
  addProp({ key: "g_tree_7", x: 33.2 * TILE_SIZE, y: 20.8 * TILE_SIZE, w: 92, h: 104, layer: "prop" });

  // === SURROUNDING TREES, WOODLAND CAMP, ROCKS & FLOWERS ===
  // West woodland tent across the bridge
  addProp({ key: "m_tent", x: 1.15 * TILE_SIZE, y: 18.8 * TILE_SIZE, w: 100, h: 106, layer: "prop", solidTiles: [[1, 18]] });
  addProp({ key: "m_tree_5", x: 1.4 * TILE_SIZE, y: 13.5 * TILE_SIZE, w: 52, h: 48, layer: "prop" });

  const treePlacements = [
    // West riverbank woodland
    [0.9, 3.0, "m_tree_1"], [1.4, 5.5, "m_tree_3"], [0.8, 8.2, "m_tree_2"],
    [1.0, 21.8, "m_tree_4"], [1.3, 24.4, "m_tree_1"],
    // North meadow framing
    [6.2, 2.8, "m_tree_3"], [8.4, 2.4, "m_tree_1"], [9.9, 3.5, "m_tree_4"],
    [25.6, 2.2, "m_tree_2"], [33.5, 3.2, "m_tree_3"], [35.6, 5.4, "m_tree_1"], [34.2, 8.0, "m_tree_4"],
    // South village border woods
    [6.4, 24.1, "m_tree_3"], [9.5, 24.4, "m_tree_1"], [12.8, 23.6, "m_tree_4"],
    [15.2, 24.2, "m_tree_2"], [21.6, 23.9, "m_tree_3"], [24.8, 24.3, "m_tree_1"],
    [27.8, 23.5, "m_tree_4"], [31.0, 24.0, "m_tree_2"], [35.4, 24.4, "m_tree_3"],
    // Accent trees near plazas
    [26.0, 19.2, "m_tree_4"], [28.4, 20.5, "m_tree_3"], [5.8, 12.6, "m_tree_2"],
  ];
  for (const [tc, tr, tk] of treePlacements) {
    const isBroad = tk === "m_tree_3" || tk === "m_tree_4";
    addProp({
      key: tk,
      x: tc * TILE_SIZE,
      y: tr * TILE_SIZE,
      w: isBroad ? 114 : 92,
      h: isBroad ? 128 : 138,
      layer: "prop",
      solidTiles: [[Math.floor(tc), Math.floor(tr) - 1]],
    });
  }

  // Bushes, flowers & stones scattered organically
  const scatter = [
    [5.6, 17.0, "m_bush_1", 52, 50], [12.3, 21.3, "m_bush_2", 52, 50],
    [23.8, 20.6, "m_bush_3", 54, 50], [26.8, 11.4, "m_bush_1", 48, 46],
    [32.4, 7.0, "m_bush_4", 54, 50], [10.4, 12.4, "m_bush_2", 46, 44],
    [5.8, 6.8, "m_stone_3", 54, 48], [1.2, 9.6, "m_stone_4", 46, 38],
    [25.6, 21.5, "m_stone_2", 42, 34], [14.8, 21.2, "m_flower_2", 34, 32],
    [16.0, 22.0, "m_flower_3", 32, 30], [21.3, 20.6, "m_flower_1", 34, 32],
    [22.4, 21.4, "m_flower_4", 30, 28], [26.6, 17.4, "m_flower_2", 32, 30],
    [5.6, 19.6, "m_flower_3", 32, 30], [1.3, 12.4, "m_flower_1", 32, 30],
    [29.5, 12.4, "m_flower_4", 30, 28], [30.8, 12.1, "m_tree_6", 46, 42],
  ];
  for (const [sc, sr, sk, sw, sh] of scatter) {
    addProp({
      key: sk,
      x: sc * TILE_SIZE,
      y: sr * TILE_SIZE,
      w: sw,
      h: sh,
      layer: sk.includes("flower") || sk.includes("stone") ? "floor" : "prop",
    });
  }

  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tileSize: TILE_SIZE,
    ground,
    overlay,
    walkable,
    walkOverrides: {},
    props,
  };
}

// Fast grid line-of-sight check (with body padding) to smooth A* staircases into clean straight diagonals
function hasWalkableLineOfSight(map, c0, r0, c1, r1) {
  const dist = Math.hypot(c1 - c0, r1 - r0);
  const steps = Math.max(2, Math.ceil(dist * 5));
  const pad = 0.2;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const c = c0 + (c1 - c0) * t;
    const r = r0 + (r1 - r0) * t;
    for (const [oc, or] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) {
      const tc = Math.floor(c + oc);
      const tr = Math.floor(r + or);
      if (tc < 0 || tc >= map.cols || tr < 0 || tr >= map.rows || !map.walkable[tr][tc]) {
        return false;
      }
    }
  }
  return true;
}

function smoothTilePath(map, startCol, startRow, rawPath) {
  if (rawPath.length <= 2) return rawPath;
  const smoothed = [];
  let anchorC = startCol;
  let anchorR = startRow;
  let idx = 0;
  while (idx < rawPath.length) {
    let farthest = idx;
    for (let j = rawPath.length - 1; j > idx; j--) {
      if (hasWalkableLineOfSight(map, anchorC, anchorR, rawPath[j].col, rawPath[j].row)) {
        farthest = j;
        break;
      }
    }
    smoothed.push(rawPath[farthest]);
    anchorC = rawPath[farthest].col;
    anchorR = rawPath[farthest].row;
    idx = farthest + 1;
  }
  return smoothed;
}

// Fast 4-dir + diagonal-safe A* pathfinder on tile grid with line-of-sight smoothing
export function findTilePath(map, startCol, startRow, goalCol, goalRow) {
  const sc = Math.max(0, Math.min(map.cols - 1, Math.floor(startCol)));
  const sr = Math.max(0, Math.min(map.rows - 1, Math.floor(startRow)));
  let gc = Math.max(0, Math.min(map.cols - 1, Math.floor(goalCol)));
  let gr = Math.max(0, Math.min(map.rows - 1, Math.floor(goalRow)));

  // If goal tile isn't walkable, snap to nearest walkable neighbor
  if (!map.walkable[gr][gc]) {
    let found = false;
    for (let rad = 1; rad <= 3 && !found; rad++) {
      for (let dr = -rad; dr <= rad && !found; dr++) {
        for (let dc = -rad; dc <= rad && !found; dc++) {
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc >= 0 && nc < map.cols && nr >= 0 && nr < map.rows && map.walkable[nr][nc]) {
            gc = nc;
            gr = nr;
            found = true;
          }
        }
      }
    }
    if (!found) return [];
  }

  if (sc === gc && sr === gr) return [{ col: gc + 0.5, row: gr + 0.5 }];

  const key = (c, r) => r * map.cols + c;
  const open = [key(sc, sr)];
  const inOpen = new Set(open);
  const cameFrom = new Map();
  const gScore = new Map([[key(sc, sr), 0]]);
  const fScore = new Map([[key(sc, sr), Math.abs(gc - sc) + Math.abs(gr - sr)]]);

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  let iter = 0;
  while (open.length > 0 && iter++ < 1200) {
    // Pick lowest fScore
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }
    const curr = open.splice(bestIdx, 1)[0];
    inOpen.delete(curr);

    const cc = curr % map.cols;
    const cr = Math.floor(curr / map.cols);
    if (cc === gc && cr === gr) {
      const path = [];
      let k = curr;
      while (cameFrom.has(k)) {
        const pc = k % map.cols;
        const pr = Math.floor(k / map.cols);
        path.push({ col: pc + 0.5, row: pr + 0.5 });
        k = cameFrom.get(k);
      }
      path.reverse();
      return smoothTilePath(map, startCol, startRow, path);
    }

    const cg = gScore.get(curr) ?? 0;
    for (const [dc, dr] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= map.cols || nr < 0 || nr >= map.rows) continue;
      if (!map.walkable[nr][nc]) continue;
      // Prevent corner clipping on diagonals
      if (dc !== 0 && dr !== 0) {
        if (!map.walkable[cr][nc] || !map.walkable[nr][cc]) continue;
      }
      const nk = key(nc, nr);
      const stepCost = dc !== 0 && dr !== 0 ? 1.414 : 1;
      const tentative = cg + stepCost;
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, curr);
        gScore.set(nk, tentative);
        fScore.set(nk, tentative + Math.hypot(gc - nc, gr - nr));
        if (!inOpen.has(nk)) {
          open.push(nk);
          inOpen.add(nk);
        }
      }
    }
  }
  return [];
}
