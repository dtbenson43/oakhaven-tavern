// Oakhaven Medieval Town — Map Geometry, Seamless Auto-Tiling, Cutaway Interiors, Props & A* NavGrid

export const TILE_SIZE = 64;
export const MAP_COLS = 38;
export const MAP_ROWS = 26;
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

// Camera jump landmarks
export const LANDMARKS = {
  tavern:    { label: "The Golden Tankard", x: 18.0 * TILE_SIZE, y: 7.8 * TILE_SIZE, zoom: 1.24 },
  market:    { label: "Market Square",      x: 18.0 * TILE_SIZE, y: 16.5 * TILE_SIZE, zoom: 1.15 },
  forge:     { label: "Garrick's Forge",    x: 8.5 * TILE_SIZE,  y: 8.4 * TILE_SIZE, zoom: 1.35 },
  study:     { label: "Arcane Study",       x: 29.0 * TILE_SIZE, y: 6.4 * TILE_SIZE, zoom: 1.35 },
  graveyard: { label: "Old Graveyard",      x: 34.4 * TILE_SIZE, y: 15.8 * TILE_SIZE, zoom: 1.15 },
  overview:  { label: "Village Overview",   x: 19.0 * TILE_SIZE, y: 12.6 * TILE_SIZE, zoom: 0.62 },
};

// Building rectangles (tile coordinates, inclusive)
export const ZONES = {
  tavern:    { x1: 11, y1: 2,  x2: 24, y2: 12, floorX1: 12, floorY1: 5, floorX2: 23, floorY2: 11 },
  forge:     { x1: 6,  y1: 4,  x2: 10, y2: 11, floorX1: 7,  floorY1: 7, floorX2: 9,  floorY2: 10 },
  study:     { x1: 26, y1: 2,  x2: 31, y2: 9,  floorX1: 27, floorY1: 5, floorX2: 30, floorY2: 8  },
  graveyard: { x1: 32, y1: 11, x2: 36, y2: 21 },
};

// Named tile waypoints for autonomous Sims routines & Tavern Story choreography
export const WAYPOINTS = {
  // Tavern interior
  tavern_bar_behind:    { col: 12.55, row: 7.4 },
  tavern_bar_north:     { col: 13.5, row: 5.85 },
  tavern_bar_patron1:   { col: 15.1, row: 6.85 },
  tavern_bar_patron2:   { col: 15.1, row: 7.85 },
  tavern_hearth_left:   { col: 17.35, row: 5.85 },
  tavern_hearth_right:  { col: 18.65, row: 5.85 },
  tavern_carpet_west:   { col: 16.4, row: 8.35 },
  tavern_carpet_center: { col: 18.0, row: 8.35 },
  tavern_carpet_east:   { col: 19.6, row: 8.35 },
  tavern_table_sw:      { col: 15.45, row: 10.6 },
  tavern_table_se:      { col: 20.45, row: 10.6 },
  tavern_chest_front:   { col: 23.2, row: 6.55 },
  tavern_lever_front:   { col: 20.6, row: 6.55 },
  tavern_grate:         { col: 22.5, row: 6.5 },
  tavern_grate_south:   { col: 21.6, row: 7.65 },
  tavern_door_inside:   { col: 18.0, row: 11.1 },
  tavern_door_outside:  { col: 18.0, row: 13.4 },
  tavern_window_peek:   { col: 15.2, row: 13.3 },

  // Forge
  forge_anvil:          { col: 8.45, row: 9.2 },
  forge_door_out:       { col: 8.5, row: 12.4 },

  // Arcane Study
  study_desk:           { col: 28.2, row: 7.45 },
  study_rune:           { col: 27.5, row: 6.5 },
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
const SOLID_GROUND_REGEX = /^(c_tile_(1|2|3|4|5|6|7|8|9|10|11|12|21|22|47|48|49|50|51|52|53|54|55|56|58|59|66|67|70|71|73|74|75|76|77)|d_tile_(1|2|3|4|5|6|7|8|9|10|11|12|21|22|47|48|49|50|51|52|53|54|55|56|66|67|68|69|72|73|74|75)|m_tile_(50|51|52|53|55|56|57|58|59|64|65|66|67))$/;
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
  // Uses true double-rimmed cutaway walls, pillar crowns + floor bases (T3/T7/T11/T15),
  // cleanly capped doorway openings (T4/T1), shaded stone steps (T86/T87), and optional recessed north archways.
  const buildRoom = (prefix, x1, y1, x2, y2, doorCols, pillarCols = [], northDoorCols = []) => {
    const isCastle = prefix === "c";
    const nwCorner = isCastle ? "c_tile_74" : "d_tile_72";
    const neCorner = isCastle ? "c_tile_75" : "d_tile_73";
    const swCorner = isCastle ? "c_tile_76" : "d_tile_74";
    const seCorner = isCastle ? "c_tile_77" : "d_tile_75";
    const vertWall = isCastle ? "c_tile_71" : "d_tile_67";
    const minDoor = doorCols.length ? Math.min(...doorCols) : -99;
    const maxDoor = doorCols.length ? Math.max(...doorCols) : -99;
    const minNDoor = northDoorCols.length ? Math.min(...northDoorCols) : -99;
    const maxNDoor = northDoorCols.length ? Math.max(...northDoorCols) : -99;

    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        // Top cutaway wall cap row
        if (r === y1) {
          if (northDoorCols.includes(c)) {
            ground[r][c] = isCastle
              ? (c === minNDoor ? "c_tile_37" : "c_tile_39")
              : (c === minNDoor ? "d_tile_18" : "d_tile_16");
          } else if (c === x1) {
            ground[r][c] = nwCorner;
          } else if (c === x2) {
            ground[r][c] = neCorner;
          } else if (c === minNDoor - 1) {
            ground[r][c] = `${prefix}_tile_4`;
          } else if (c === maxNDoor + 1) {
            ground[r][c] = `${prefix}_tile_1`;
          } else if (isCastle && pillarCols.includes(c)) {
            ground[r][c] = "c_tile_3"; // Marble pillar crown inset in top wall trim!
          } else {
            ground[r][c] = `${prefix}_tile_2`;
          }
          walkable[r][c] = false;
        }
        // Left & right vertical cutaway side walls (double-rimmed!)
        else if ((c === x1 || c === x2) && r < y2) {
          ground[r][c] = vertWall;
          walkable[r][c] = false;
        }
        // Bottom cutaway wall with cleanly end-capped doorway steps
        else if (r === y2) {
          if (doorCols.includes(c)) {
            if (isCastle) {
              ground[r][c] = c === minDoor ? "c_tile_86" : "c_tile_87";
            } else {
              ground[r][c] = c === minDoor ? "d_tile_18" : "d_tile_16";
            }
            walkable[r][c] = true;
          } else if (c === x1) {
            ground[r][c] = swCorner;
            walkable[r][c] = false;
          } else if (c === x2) {
            ground[r][c] = seCorner;
            walkable[r][c] = false;
          } else if (c === minDoor - 1) {
            ground[r][c] = `${prefix}_tile_4`; // Crisp right end-cap flanking doorway
            walkable[r][c] = false;
          } else if (c === maxDoor + 1) {
            ground[r][c] = `${prefix}_tile_1`; // Crisp left end-cap flanking doorway
            walkable[r][c] = false;
          } else {
            ground[r][c] = `${prefix}_tile_2`;
            walkable[r][c] = false;
          }
        }
        // North interior brick wall (2 rows tall: y1+1 and y1+2)
        else if (r === y1 + 1) {
          if (northDoorCols.includes(c)) {
            ground[r][c] = c === minNDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`;
          } else if (pillarCols.includes(c)) {
            ground[r][c] = `${prefix}_tile_7`;
          } else {
            const bricks = [5, 6, 8, 6];
            ground[r][c] = `${prefix}_tile_${bricks[(c - x1) % bricks.length]}`;
          }
          walkable[r][c] = false;
        } else if (r === y1 + 2) {
          if (northDoorCols.includes(c)) {
            ground[r][c] = c === minNDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`;
          } else if (pillarCols.includes(c)) {
            ground[r][c] = `${prefix}_tile_11`;
          } else {
            const friezes = [9, 10, 12, 10];
            ground[r][c] = `${prefix}_tile_${friezes[(c - x1) % friezes.length]}`;
          }
          walkable[r][c] = false;
        }
        // Interior stone floor (with rounded pillar floor bases T15 under every wall pillar!)
        else {
          if (r === y1 + 3 && pillarCols.includes(c)) {
            ground[r][c] = `${prefix}_tile_15`;
          } else if (r === y1 + 3 && c === x1 + 1) {
            ground[r][c] = `${prefix}_tile_20`;
          } else if (r === y1 + 3) {
            ground[r][c] = northDoorCols.includes(c) ? `${prefix}_tile_16` : `${prefix}_tile_19`;
          } else if (c === x1 + 1) {
            ground[r][c] = `${prefix}_tile_18`;
          } else {
            const floors = [16, 17, 16, 14];
            ground[r][c] = `${prefix}_tile_${floors[(c * 3 + r * 7) % floors.length]}`;
          }
          walkable[r][c] = true;
        }
      }
    }
  };

  // Helper to stamp a framed crimson-and-gold rug rectangle onto overlay[][]
  const stampRug = (x1, y1, x2, y2) => {
    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        let tid = 92;
        if (r === y1 && c === x1) tid = 88;
        else if (r === y1 && c === x2) tid = 90;
        else if (r === y1) tid = 89;
        else if (r === y2 && c === x1) tid = 94;
        else if (r === y2 && c === x2) tid = 96;
        else if (r === y2) tid = 95;
        else if (c === x1) tid = 91;
        else if (c === x2) tid = 93;
        overlay[r][c] = `c_tile_${tid}`;
      }
    }
  };

  // --- STAMP BUILDINGS ---
  // 1. THE GOLDEN TANKARD TAVERN (cols 11..24, rows 2..12)
  // Symmetric north wall: corner niches, pillars at [13, 22], gothic windows + banners, recessed Big Door at [17, 18]
  buildRoom("c", 11, 2, 24, 12, [17, 18], [13, 22], [17, 18]);

  // Central Grand Crimson Runner Rug leading from North Double Doors to South Stone Steps (cols 17..18, rows 6..10)
  stampRug(17, 6, 18, 10);
  // Framed 3x3 Crimson Rugs beneath the SW and SE Dining Tables!
  stampRug(13, 9, 15, 11);
  stampRug(20, 9, 22, 11);

  // Mysterious Tavern Cellar Grate (single crisp iron grate directly in front of NE wall pillar base, beside the lever!)
  ground[6][22] = "c_tile_13";

  // 2. BLACKSMITH'S FORGE (cols 6..10, rows 4..11, door at col 8, central dark pillar at col 8)
  buildRoom("d", 6, 4, 10, 11, [8], [8]);
  ground[8][8] = "d_tile_13"; // Dark forge floor drain grate

  // 3. ARCANE STUDY (cols 26..31, rows 2..9, door at col 28, marble wall pillar at col 28)
  buildRoom("c", 26, 2, 31, 9, [28], [28]);
  // Framed 3x3 Crimson Rug beneath Alden's Study Table (exact Ref Image 2 library proportion!)
  stampRug(28, 6, 30, 8);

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

  // Helper to place tabletop dishes/mugs/candles cleanly sorted JUST above their parent table (tableY + 2)
  // so tabletop items never clip behind the table AND characters standing in front of the table always draw in front!
  const addTableItem = (tableX, tableY, dx, dy, spec) => {
    const iy = tableY + dy;
    addProp({
      ...spec,
      x: tableX + dx,
      y: iy,
      layer: "prop",
      sortOffset: Math.round(tableY - iy) + 2,
    });
  };

  // === TAVERN NORTH WALL DECOR (rows 2..4, native 1/4 pack scale!) ===
  // Corner Arched Flame Niches (cols 12 & 23)
  for (const tc of [12.5, 23.5]) {
    addProp({
      key: "c_wtorch_1",
      animKeys: ["c_wtorch_1", "c_wtorch_2", "c_wtorch_3", "c_wtorch_4"],
      animFps: 8,
      x: tc * TILE_SIZE,
      y: 4.44 * TILE_SIZE,
      w: 42,
      h: 75,
      layer: "wall",
      glow: { radius: 180, color: "255, 168, 76", intensity: 0.48 },
    });
  }

  // Symmetric Gothic Windows w/ Carved Stone Sills flanked by Tall Crown & Fleur-de-lis Banners
  addProp({ key: "c_flag_2",   x: 14.22 * TILE_SIZE, y: 4.48 * TILE_SIZE, w: 44, h: 97, layer: "wall" });
  addProp({ key: "c_window_3", x: 15.30 * TILE_SIZE, y: 4.74 * TILE_SIZE, w: 92, h: 97, layer: "wall" });
  addProp({ key: "c_flag_1",   x: 16.52 * TILE_SIZE, y: 4.42 * TILE_SIZE, w: 46, h: 67, layer: "wall" });

  addProp({ key: "c_flag_1",   x: 19.48 * TILE_SIZE, y: 4.42 * TILE_SIZE, w: 46, h: 67, layer: "wall" });
  addProp({ key: "c_window_3", x: 20.70 * TILE_SIZE, y: 4.74 * TILE_SIZE, w: 92, h: 97, layer: "wall" });
  addProp({ key: "c_flag_2",   x: 21.78 * TILE_SIZE, y: 4.48 * TILE_SIZE, w: 44, h: 97, layer: "wall" });

  // Grand Recessed North Arched Double Door (exact 2-tile portal at cols 17..18!)
  addProp({
    id: "tavern_door",
    key: "c_bigdoor_1",
    x: 18.0 * TILE_SIZE,
    y: 5.26 * TILE_SIZE,
    w: 128,
    h: 169,
    layer: "prop",
    sortOffset: -120,
  });

  // === GRAND COLONNADE: Freestanding Marble Columns + Potted Leafy Plants flanking Central Runner Rug ===
  for (const [pc, pr, st] of [
    [16.58, 6.95, [16, 6]],
    [19.42, 6.95, [19, 6]],
    [16.58, 10.65, [16, 10]],
    [19.42, 10.65, [19, 10]],
  ]) {
    addProp({
      key: "c_pillar",
      x: pc * TILE_SIZE,
      y: pr * TILE_SIZE,
      w: 38,
      h: 151,
      layer: "prop",
      solidTiles: [st],
    });
    addProp({
      key: "c_pot_3",
      x: pc * TILE_SIZE,
      y: (pr + 0.36) * TILE_SIZE,
      w: 45,
      h: 92,
      layer: "prop",
    });
  }

  // === TAVERN WEST WING: Corner Ale Barrels, Bar Counter, Floor Candelabra & SW Dining Table ===
  // Overlapping NW Corner Barrel Pair (flush beneath west flame niche)
  addProp({
    key: "c_barrel_1",
    x: 12.46 * TILE_SIZE,
    y: 5.95 * TILE_SIZE,
    w: 58,
    h: 74,
    layer: "prop",
    solidTiles: [[12, 5]],
  });
  addProp({
    id: "ale_keg",
    key: "c_barrel_3",
    x: 12.92 * TILE_SIZE,
    y: 6.28 * TILE_SIZE,
    w: 58,
    h: 74,
    layer: "prop",
    interactive: {
      title: "Golden Tankard Reserve Keg",
      subtitle: "Tavern Ale Cask",
      clueId: "clue_keg",
      desc: "Maren's prized honey-amber ale. Wait—there are sticky green slime prints running straight from the cellar grate right up to the tap!",
      actionLabel: "Ring Bar Bell",
      actionType: "ring_bell",
    },
  });

  // Bar Counter Table + Rich Tabletop Drinks + Full-Sized Stools
  const barX = 13.85 * TILE_SIZE;
  const barY = 7.72 * TILE_SIZE;
  addProp({ key: "c_chair", x: 14.92 * TILE_SIZE, y: 6.92 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_chair", x: 14.92 * TILE_SIZE, y: 7.72 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_table", x: barX, y: barY, w: 96, h: 102, layer: "prop", solidTiles: [[13, 7]] });
  addTableItem(barX, barY, -18, -74, {
    key: "c_tcand_1",
    animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"],
    animFps: 7,
    w: 30,
    h: 29,
    glow: { radius: 125, color: "255, 194, 98", intensity: 0.44 },
  });
  addTableItem(barX, barY, 18, -68, { key: "c_plate_2", w: 22, h: 17 });
  addTableItem(barX, barY, -22, -46, { key: "c_glass_2", w: 17, h: 20 });
  addTableItem(barX, barY, 16, -44, { key: "c_glass_2", w: 17, h: 20 });

  // Tall Golden Floor Candelabras lighting West & East Aisles
  for (const [cc, cr] of [[12.58, 9.28], [23.42, 8.85]]) {
    addProp({
      key: "c_cand_1",
      animKeys: ["c_cand_1", "c_cand_2", "c_cand_3"],
      animFps: 7,
      x: cc * TILE_SIZE,
      y: cr * TILE_SIZE,
      w: 90,
      h: 118,
      layer: "prop",
      glow: { radius: 175, color: "255, 186, 86", intensity: 0.48 },
    });
  }

  // SW Corner Stacked Crate Cluster (2 organically staggered corner crates)
  addProp({ key: "c_crate", x: 12.44 * TILE_SIZE, y: 10.94 * TILE_SIZE, w: 62, h: 72, layer: "prop", solidTiles: [[12, 10]] });
  addProp({ key: "c_crate", x: 12.68 * TILE_SIZE, y: 11.72 * TILE_SIZE, w: 62, h: 72, layer: "prop", solidTiles: [[12, 11]] });

  // South-West Dining Table centered on 3x3 Framed Crimson Rug (cols 13..15, rows 9..11)
  const swX = 14.5 * TILE_SIZE;
  const swY = 11.15 * TILE_SIZE;
  addProp({ key: "c_chair", x: 13.45 * TILE_SIZE, y: 10.55 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_chair", x: 15.55 * TILE_SIZE, y: 10.22 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_table", x: swX, y: swY, w: 96, h: 102, layer: "prop", solidTiles: [[14, 10]] });
  addTableItem(swX, swY, -2, -74, {
    key: "c_tcand_1",
    animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"],
    animFps: 8,
    w: 30,
    h: 29,
    glow: { radius: 120, color: "255, 190, 92", intensity: 0.42 },
  });
  addTableItem(swX, swY, 22, -68, { key: "c_plate_2", w: 22, h: 17 });
  addTableItem(swX, swY, -24, -50, { key: "c_glass_2", w: 17, h: 20 });
  addTableItem(swX, swY, 18, -44, { key: "c_glass_1", w: 17, h: 20 });

  // === TAVERN EAST WING: Cellar Grate + Adjacent Lever + Flush Wall Chest + SE Heroes Table ===
  // Interactive Cellar Lever sitting RIGHT BESIDE the iron cellar grate (col 21 beside grate at col 22!)
  addProp({
    id: "cellar_lever",
    key: "c_lever_1",
    x: 21.45 * TILE_SIZE,
    y: 6.72 * TILE_SIZE,
    w: 72,
    h: 52,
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

  // Interactive Baron's Gilded Chest sitting FLUSH against the NE wall-to-floor seam!
  addProp({
    id: "baron_chest",
    key: "c_chest_closed",
    x: 23.36 * TILE_SIZE,
    y: 5.76 * TILE_SIZE,
    w: 76,
    h: 61,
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

  // South-East Heroes Table centered on 3x3 Framed Crimson Rug (cols 20..22, rows 9..11)
  const seX = 21.5 * TILE_SIZE;
  const seY = 11.15 * TILE_SIZE;
  addProp({ key: "c_chair", x: 20.45 * TILE_SIZE, y: 10.22 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_chair", x: 21.52 * TILE_SIZE, y: 9.65 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_chair", x: 22.55 * TILE_SIZE, y: 10.55 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_table", x: seX, y: seY, w: 96, h: 102, layer: "prop", solidTiles: [[21, 10]] });
  addTableItem(seX, seY, 2, -52, {
    key: "c_tcand_1",
    animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"],
    animFps: 8,
    w: 30,
    h: 29,
    glow: { radius: 125, color: "255, 190, 92", intensity: 0.44 },
  });
  addTableItem(seX, seY, 0, -76, { key: "c_plate_2", w: 22, h: 17 });
  addTableItem(seX, seY, -22, -56, { key: "c_plate_1", w: 22, h: 17 });
  addTableItem(seX, seY, -24, -74, { key: "c_glass_1", w: 17, h: 20 });
  addTableItem(seX, seY, 24, -72, { key: "c_glass_2", w: 17, h: 20 });

  // SE Corner Overlapping Barrel Pair (mirroring Ref Image 1 SE corner!)
  addProp({ key: "c_barrel_1", x: 23.52 * TILE_SIZE, y: 10.88 * TILE_SIZE, w: 58, h: 74, layer: "prop" });
  addProp({ key: "c_barrel_2", x: 23.32 * TILE_SIZE, y: 11.62 * TILE_SIZE, w: 58, h: 74, layer: "prop", solidTiles: [[23, 11]] });

  // Exterior Tavern Entrance Accents (flanking recessed south stone steps!)
  addProp({
    key: "sign_beer",
    x: 16.05 * TILE_SIZE,
    y: 13.02 * TILE_SIZE,
    w: 58,
    h: 58,
    layer: "prop",
    pixel: true,
    glow: { radius: 95, color: "255, 198, 92", intensity: 0.32 },
  });
  addProp({ key: "c_barrel_1", x: 15.05 * TILE_SIZE, y: 13.08 * TILE_SIZE, w: 52, h: 66, layer: "prop" });
  addProp({ key: "c_crate", x: 20.85 * TILE_SIZE, y: 13.08 * TILE_SIZE, w: 58, h: 66, layer: "prop" });
  addProp({ key: "c_pot_3", x: 19.85 * TILE_SIZE, y: 13.10 * TILE_SIZE, w: 42, h: 86, layer: "prop" });

  // === BLACKSMITH FORGE FURNISHINGS (cols 6..10, rows 4..11) ===
  // Dark Dungeon Wall Flame Niches flanking central dungeon pillar (col 8)
  for (const fc of [7.48, 9.52]) {
    addProp({
      key: "d_wtorch_1",
      animKeys: ["d_wtorch_1", "d_wtorch_2", "d_wtorch_3", "d_wtorch_4"],
      animFps: 8,
      x: fc * TILE_SIZE,
      y: 6.44 * TILE_SIZE,
      w: 42,
      h: 75,
      layer: "wall",
      glow: { radius: 145, color: "255, 130, 50", intensity: 0.46 },
    });
  }
  // Glowing Forge Hearthfire (NE corner)
  addProp({
    key: "m_fireplace",
    x: 9.45 * TILE_SIZE,
    y: 7.85 * TILE_SIZE,
    w: 66,
    h: 44,
    layer: "prop",
    solidTiles: [[9, 7]],
    glow: { radius: 205, color: "255, 138, 56", intensity: 0.74 },
  });
  // Blacksmith Workbench Table + Sword & Shield + Stool (tucked cleanly inside west stone rim)
  const fgX = 7.72 * TILE_SIZE;
  const fgY = 9.32 * TILE_SIZE;
  addProp({ key: "c_chair", x: 7.72 * TILE_SIZE, y: 10.18 * TILE_SIZE, w: 46, h: 45, layer: "floor" });
  addProp({ key: "c_table", x: fgX, y: fgY, w: 80, h: 86, layer: "prop", solidTiles: [[7, 8]] });
  addTableItem(fgX, fgY, -14, -44, { key: "item_sword", w: 54, h: 54, pixel: true });
  addTableItem(fgX, fgY, 15, -40, { key: "item_shield", w: 52, h: 52, pixel: true });
  // Overlapping Quench Water Barrel Pair (SE corner)
  addProp({ key: "c_barrel_1", x: 9.52 * TILE_SIZE, y: 9.95 * TILE_SIZE, w: 52, h: 66, layer: "prop" });
  addProp({ key: "c_barrel_3", x: 9.35 * TILE_SIZE, y: 10.65 * TILE_SIZE, w: 52, h: 66, layer: "prop", solidTiles: [[9, 10]] });
  addProp({ key: "sign_sword", x: 7.2 * TILE_SIZE, y: 11.9 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });
  addProp({ key: "sign_shield", x: 9.8 * TILE_SIZE, y: 11.9 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });

  // === ARCANE STUDY FURNISHINGS (cols 26..31, rows 2..9 — Reference Image 2 Library!) ===
  // Wall Sconce Torch (col 27) & Tall Bookshelf flush against wall-to-floor seam (cols 29..30, beside col 28 pillar!)
  addProp({
    key: "c_torch_1",
    animKeys: ["c_torch_1", "c_torch_2", "c_torch_3", "c_torch_4"],
    animFps: 8,
    x: 27.52 * TILE_SIZE,
    y: 4.35 * TILE_SIZE,
    w: 58,
    h: 55,
    layer: "wall",
    glow: { radius: 150, color: "140, 185, 255", intensity: 0.46 },
  });
  // Arcane Treasure Chest sitting flush against NW wall-to-floor seam (col 27)
  addProp({
    key: "c_chest_full2",
    x: 27.52 * TILE_SIZE,
    y: 5.56 * TILE_SIZE,
    w: 72,
    h: 58,
    layer: "prop",
    solidTiles: [[27, 5]],
    glow: { radius: 85, color: "120, 195, 255", intensity: 0.34 },
  });
  // Tall Narrow Bookshelf flush from top wall cornice down onto floor seam (exact Ref Image 2 technique!)
  addProp({
    key: "c_bookshelf_1",
    x: 29.92 * TILE_SIZE,
    y: 5.46 * TILE_SIZE,
    w: 114,
    h: 162,
    layer: "prop",
    sortOffset: -16,
    solidTiles: [[29, 5], [30, 5]],
  });
  // Glowing Square Arcane Floor Button tucked against left wall (Ref Image 2 style!)
  addProp({
    key: "c_btn_2",
    x: 27.52 * TILE_SIZE,
    y: 6.52 * TILE_SIZE,
    w: 58,
    h: 58,
    layer: "floor",
    glow: { radius: 110, color: "110, 195, 255", intensity: 0.38 },
  });
  // Study Table centered on 3x3 Framed Crimson Rug (cols 28..30, rows 6..8) with Stools, Candle, Plate & Mugs!
  const stX = 29.5 * TILE_SIZE;
  const stY = 8.08 * TILE_SIZE;
  addProp({ key: "c_chair", x: 28.45 * TILE_SIZE, y: 7.62 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_chair", x: 30.48 * TILE_SIZE, y: 7.12 * TILE_SIZE, w: 49, h: 48, layer: "floor" });
  addProp({ key: "c_table", x: stX, y: stY, w: 94, h: 100, layer: "prop", solidTiles: [[29, 7]] });
  addTableItem(stX, stY, -2, -72, {
    key: "c_tcand_1",
    animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"],
    animFps: 8,
    w: 30,
    h: 29,
    glow: { radius: 120, color: "255, 200, 110", intensity: 0.44 },
  });
  addTableItem(stX, stY, 22, -62, { key: "c_plate_2", w: 22, h: 17 });
  addTableItem(stX, stY, -22, -48, { key: "c_glass_2", w: 17, h: 20 });
  addTableItem(stX, stY, 18, -44, { key: "c_glass_1", w: 17, h: 20 });
  // Potted Leafy Plant in SW corner + Glinting Golden Key on stone floor!
  addProp({ key: "c_pot_3", x: 27.48 * TILE_SIZE, y: 8.66 * TILE_SIZE, w: 45, h: 92, layer: "prop", solidTiles: [[27, 8]] });
  addProp({ key: "c_key_1", x: 27.62 * TILE_SIZE, y: 7.58 * TILE_SIZE, w: 32, h: 34, layer: "floor" });
  addProp({ key: "sign_magic", x: 27.35 * TILE_SIZE, y: 9.85 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });
  addProp({ key: "sign_potion", x: 29.85 * TILE_SIZE, y: 9.85 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });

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
    [6.2, 2.5, "m_tree_3"], [8.4, 2.2, "m_tree_1"], [10.0, 2.8, "m_tree_4"],
    [25.5, 1.9, "m_tree_2"], [33.5, 3.2, "m_tree_3"], [35.6, 5.4, "m_tree_1"], [34.2, 8.0, "m_tree_4"],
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
