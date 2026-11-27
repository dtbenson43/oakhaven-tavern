// Oakhaven Medieval Town — Map Geometry, Seamless Auto-Tiling, Cutaway Interiors, Props & Prop-Aware A* NavGrid
import {
  SUB_TILE,
  DEFAULT_CHAR_FOOT_RADIUS,
  getPropCollider,
  isPointClear,
  snapToClearPoint,
} from "./collision.js";
import { RoomBuilder } from "./roomBuilder.js";

export const TILE_SIZE = 64;
export const MAP_COLS = 38;
export const MAP_ROWS = 26;
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

// Camera jump landmarks
export const LANDMARKS = {
  tavern:    { label: "The Golden Tankard", x: 18.0 * TILE_SIZE, y: 7.3 * TILE_SIZE, zoom: 1.18 },
  market:    { label: "Market Square",      x: 18.0 * TILE_SIZE, y: 16.5 * TILE_SIZE, zoom: 1.15 },
  forge:     { label: "Garrick's Forge",    x: 8.5 * TILE_SIZE,  y: 8.4 * TILE_SIZE, zoom: 1.35 },
  study:     { label: "Arcane Study",       x: 29.0 * TILE_SIZE, y: 6.4 * TILE_SIZE, zoom: 1.35 },
  graveyard: { label: "Old Graveyard",      x: 34.4 * TILE_SIZE, y: 15.8 * TILE_SIZE, zoom: 1.15 },
  overview:  { label: "Village Overview",   x: 19.0 * TILE_SIZE, y: 12.6 * TILE_SIZE, zoom: 0.62 },
};

// Building rectangles (tile coordinates, inclusive; outerY2 includes 2-row exterior south facade)
export const ZONES = {
  tavern:    { x1: 11, y1: 1,  x2: 24, y2: 14, floorX1: 12, floorY1: 4, floorX2: 23, floorY2: 11 },
  forge:     { x1: 6,  y1: 4,  x2: 10, y2: 13, floorX1: 7,  floorY1: 7, floorX2: 9,  floorY2: 10 },
  study:     { x1: 26, y1: 2,  x2: 31, y2: 11, floorX1: 27, floorY1: 5, floorX2: 30, floorY2: 8  },
  graveyard: { x1: 32, y1: 11, x2: 36, y2: 21 },
};

// Named tile waypoints for autonomous Sims routines & Tavern Story choreography
export const WAYPOINTS = {
  // Tavern interior (verified against Iteration 3 pixel colliders!)
  tavern_bar_behind:    { col: 13.35, row: 6.10 },
  tavern_bar_north:     { col: 14.35, row: 4.85 },
  tavern_bar_patron1:   { col: 15.56, row: 5.45 },
  tavern_bar_patron2:   { col: 15.56, row: 6.38 },
  tavern_hearth_left:   { col: 17.35, row: 4.78 },
  tavern_hearth_right:  { col: 18.65, row: 4.78 },
  tavern_carpet_west:   { col: 16.40, row: 7.95 },
  tavern_carpet_center: { col: 18.00, row: 7.95 },
  tavern_carpet_east:   { col: 19.60, row: 7.95 },
  tavern_table_sw:      { col: 15.62, row: 10.22 },
  tavern_table_se:      { col: 20.38, row: 10.22 },
  tavern_chest_front:   { col: 23.08, row: 5.65 },
  tavern_lever_front:   { col: 20.28, row: 5.75 },
  tavern_grate:         { col: 22.50, row: 5.50 },
  tavern_grate_south:   { col: 21.60, row: 6.85 },
  tavern_door_inside:   { col: 18.00, row: 11.25 },
  tavern_door_outside:  { col: 18.00, row: 15.65 },
  tavern_window_peek:   { col: 14.85, row: 15.65 },

  // Forge
  forge_anvil:          { col: 8.62, row: 9.15 },
  forge_door_out:       { col: 8.5, row: 14.6 },

  // Arcane Study
  study_desk:           { col: 28.2, row: 7.45 },
  study_rune:           { col: 27.5, row: 6.5 },
  study_door_out:       { col: 28.5, row: 12.65 },

  // Village Square & Surroundings
  market_campfire_w:    { col: 16.6, row: 18.0 },
  market_campfire_e:    { col: 19.5, row: 18.0 },
  market_campfire_n:    { col: 18.0, row: 16.6 },
  market_stall_front:   { col: 22.8, row: 17.4 },
  market_ginkgo:        { col: 14.4, row: 17.5 },
  garden_center:        { col: 9.4,  row: 18.6 },
  bridge_east:          { col: 5.5,  row: 15.5 },
  bridge_west:          { col: 1.4,  row: 15.5 },
  west_glade:           { col: 1.1,  row: 11.4 },
  road_east:            { col: 27.2, row: 15.6 },
  graveyard_gate:       { col: 31.3, row: 15.8 },
  graveyard_inner:      { col: 33.8, row: 15.8 },
  graveyard_south:      { col: 34.0, row: 18.8 },
  patrol_nw:            { col: 10.6, row: 15.6 },
  patrol_ne:            { col: 26.5, row: 15.6 },
  patrol_s:             { col: 18.0, row: 20.8 },
};

// Verified 45-tile pixel-probed auto-tile lookup tables for Meadow (m_tile_*) and Graveyard (g_tile_*)
// Note: Tile (10) & Tile (72) are 100% pure solid dirt; Tile (3) is the SW inner grass corner notch!
// Tiles 1..22, 45, 48, 49, 54, 72 match across both packs, while 23..47 differ in ordering.
const MEADOW_DIRT_LUT = {
  SE: 1, S: 2, SW: 3, E: 4, W: 6, NE: 7, N: 8, NW: 9,
  "N+W": 15, "N+E": 16, "S+W": 17, "S+E": 18,
  "N+W+SE": 19, "N+E+SW": 20, "S+W+NE": 21, "S+E+NW": 22,
  "W+SE": 23, "E+SW": 24, "W+NE": 25, "E+NW": 26,
  "N+SE": 27, "N+SW": 28, "S+NE": 29, "S+NW": 30,
  "NW+NE+SE": 31, "NW+NE+SW": 32, "NE+SW+SE": 33, "NW+SW+SE": 34,
  "W+NE+SE": 35, "E+NW+SW": 36, "N+SW+SE": 37, "SW+SE": 38,
  "S+NW+NE": 39, "NW+NE": 40, "NE+SE": 41, "NW+SW": 42,
  "N+S+W": 43, "N+S": 44, "NW+NE+SW+SE": 45,
  "N+W+E": 46, "W+E": 47, "N+S+E": 48, "S+W+E": 49,
};

const GRAVE_DIRT_LUT = {
  SE: 1, S: 2, SW: 3, E: 4, W: 6, NE: 7, N: 8, NW: 9,
  "N+W": 15, "N+E": 16, "S+W": 17, "S+E": 18,
  "N+W+SE": 19, "N+E+SW": 20, "S+W+NE": 21, "S+E+NW": 22,
  "W+NE+SE": 23, "E+NW+SW": 24, "NE+SE": 25, "NW+SW": 26,
  "SW+SE": 27, "NW+NE": 28, "N+SW+SE": 29, "S+NW+NE": 30,
  "W+SE": 31, "E+SW": 32, "W+NE": 33, "E+NW": 34,
  "N+SE": 35, "N+SW": 36, "S+NE": 37, "S+NW": 38,
  "NW+NE+SE": 39, "NW+NE+SW": 40, "NE+SW+SE": 41, "NW+SW+SE": 42,
  "N+W+E": 43, "W+E": 44, "NW+NE+SW+SE": 45,
  "N+S": 46, "N+S+W": 47, "N+S+E": 48, "S+W+E": 49,
};

// Resolve exact dirt-on-grass tile number (pack = "m" for Meadow, "g" for Graveyard)
export function resolveDirtTile(isDirt, c, r, pack = "m") {
  const N = !isDirt(c, r - 1);
  const S = !isDirt(c, r + 1);
  const W = !isDirt(c - 1, r);
  const E = !isDirt(c + 1, r);

  const NW = !N && !W && !isDirt(c - 1, r - 1);
  const NE = !N && !E && !isDirt(c + 1, r - 1);
  const SW = !S && !W && !isDirt(c - 1, r + 1);
  const SE = !S && !E && !isDirt(c + 1, r + 1);

  const parts = [];
  if (N) parts.push("N");
  if (S) parts.push("S");
  if (W) parts.push("W");
  if (E) parts.push("E");
  if (NW) parts.push("NW");
  if (NE) parts.push("NE");
  if (SW) parts.push("SW");
  if (SE) parts.push("SE");

  if (parts.length === 0) {
    return ((c * 7 + r * 13) % 5 === 0) ? 72 : 10; // Pure 100% solid dirt (Tile 10 & Tile 72)
  }

  const lut = pack === "g" ? GRAVE_DIRT_LUT : MEADOW_DIRT_LUT;
  const sig = parts.join("+");
  if (lut[sig] !== undefined) return lut[sig];

  // Fallback for rare masks not shipped in the 45-tile set (e.g. isolated 1x1 island or opposite-diagonal-only)
  if (N && S && W && E) return 45;
  if (NW && SE) return 9;
  if (NE && SW) return 3;
  return 10;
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

// Resolve Meadow water tile key (including dirt-shoreline m_tile_71/73 and 3-way grass/dirt/water bank corners!)
export function resolveWaterTileKey(isWater, isDirt, c, r) {
  const tid = resolveWaterTile(isWater, c, r);
  if (isDirt) {
    if (tid === 55 && isDirt(c - 1, r)) {
      const nGrass = !isDirt(c - 1, r - 1) && !isWater(c - 1, r - 1);
      const sGrass = !isDirt(c - 1, r + 1) && !isWater(c - 1, r + 1);
      if (nGrass && !sGrass) return "m_tile_bank_nw";
      if (sGrass && !nGrass) return "m_tile_bank_sw";
      return "m_tile_73";
    }
    if (tid === 53 && isDirt(c + 1, r)) {
      const nGrass = !isDirt(c + 1, r - 1) && !isWater(c + 1, r - 1);
      const sGrass = !isDirt(c + 1, r + 1) && !isWater(c + 1, r + 1);
      if (nGrass && !sGrass) return "m_tile_bank_ne";
      if (sGrass && !nGrass) return "m_tile_bank_se";
      return "m_tile_71";
    }
  }
  return `m_tile_${tid}`;
}

// Determine whether a ground or overlay tile blocks walking by default
const SOLID_GROUND_REGEX = /^(c_tile_(1|2|3|4|5|6|7|8|9|10|11|12|21|22|32|33|34|37|39|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81)|d_tile_(1|2|3|4|5|6|7|8|9|10|11|12|30|31|32|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79)|(m|g)_tile_(50|51|52|53|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|73|74|75|76|77|78|79|80|81|82|83|84)|m_tile_bank_(nw|ne|sw|se))$/;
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
  if (key.startsWith("m_tile_bank_")) return true;
  const n = Number(key.slice(7));
  return (n >= 50 && n <= 84 && n !== 54 && n !== 72);
}

// Recompute full walkability grid (both terrainWalkable and coarse walkable) from ground, overlay, solid props & overrides
export function recomputeWalkable(map) {
  const overrides = map.walkOverrides || {};
  if (!map.terrainWalkable || map.terrainWalkable.length !== map.rows) {
    map.terrainWalkable = Array.from({ length: map.rows }, () => Array(map.cols).fill(true));
  }
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      const ok = !isTileKeySolid(map.ground[r][c], map.overlay[r][c]);
      map.terrainWalkable[r][c] = ok;
      map.walkable[r][c] = ok;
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
    const box = getPropCollider(prop);
    if (box) {
      const minC = Math.max(0, Math.floor(box.x1 / TILE_SIZE));
      const maxC = Math.min(map.cols - 1, Math.floor(box.x2 / TILE_SIZE));
      const minR = Math.max(0, Math.floor(box.y1 / TILE_SIZE));
      const maxR = Math.min(map.rows - 1, Math.floor(box.y2 / TILE_SIZE));
      for (let tr = minR; tr <= maxR; tr++) {
        for (let tc = minC; tc <= maxC; tc++) {
          const ox = Math.min((tc + 1) * TILE_SIZE, box.x2) - Math.max(tc * TILE_SIZE, box.x1);
          const oy = Math.min((tr + 1) * TILE_SIZE, box.y2) - Math.max(tr * TILE_SIZE, box.y1);
          if (ox > 0 && oy > 0 && (ox * oy) / (TILE_SIZE * TILE_SIZE) >= 0.42) {
            map.walkable[tr][tc] = false;
          }
        }
      }
    }
  }
  for (const [coord, val] of Object.entries(overrides)) {
    const [sc, sr] = coord.split(",").map(Number);
    if (sr >= 0 && sr < map.rows && sc >= 0 && sc < map.cols) {
      map.walkable[sr][sc] = Boolean(val);
      map.terrainWalkable[sr][sc] = Boolean(val);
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
  paintDirt(12, 15, 24, 20); // Central town plaza & tavern courtyard (meets 2-row facade base at row 15!)
  paintDirt(5, 14, 12, 16);  // Road west to bridge & forge
  paintDirt(7, 13, 9, 14);   // Forge spur road
  paintDirt(24, 14, 30, 16); // East road toward graveyard
  paintDirt(31, 15, 31, 16); // Funnel cleanly into the 2-tile graveyard gate (rows 15..16)
  paintDirt(27, 11, 29, 15); // Arcane Study spur road
  paintDirt(17, 19, 19, 25); // South village entrance road
  paintDirt(0, 14, 1, 16);   // Woodland path across bridge

  // Graveyard earthy burial plot mask (auto-tiled with g_tile_1..49, 72 over teal graveyard turf!)
  const graveDirtMask = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(false));
  const paintGraveDirt = (x1, y1, x2, y2) => {
    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        if (r >= 0 && r < MAP_ROWS && c >= 0 && c < MAP_COLS) {
          graveDirtMask[r][c] = true;
        }
      }
    }
  };
  paintGraveDirt(33, 13, 35, 19); // Central burial earth rectangle inset cleanly inside iron fence
  paintGraveDirt(32, 15, 32, 16); // Gate entry corridor seamlessly linking east road -> burial plot

  // Treat river edges adjacent to dirt roads and the graveyard gate as continuous dirt (zero grass seam at bridge or gate!)
  const isDirt = (c, r) => {
    if (c < 0 || c >= MAP_COLS || r < 0 || r >= MAP_ROWS) return false;
    if (c === 2 && dirtMask[r][1]) return true;
    if (c === 4 && dirtMask[r][5]) return true;
    if (c === 32 && graveDirtMask[r][c]) return true;
    return dirtMask[r][c];
  };
  const isGraveDirt = (c, r) => {
    if (c < 0 || c >= MAP_COLS || r < 0 || r >= MAP_ROWS) return false;
    if (c === 31 && (r === 15 || r === 16)) return true; // Connects seamlessly to east meadow road!
    return graveDirtMask[r][c];
  };

  // 2. Ground tile layers: ground[r][c] = asset key
  const ground = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill("m_tile_5"));
  const overlay = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(null));
  const walkable = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(true));

  // Fill outdoor meadow + dirt roads + Brookside River (with seamless M73/M71 dirt riverbanks at the bridge!)
  for (let r = 0; r < MAP_ROWS; r++) {
    for (let c = 0; c < MAP_COLS; c++) {
      // Subtle grass variation
      ground[r][c] = ((c * 3 + r * 5) % 4 === 0) ? "m_tile_54" : "m_tile_5";

      // River along cols 2..4 (seamless 3-way grass/dirt/water bank corners + M73/M71 dirt banks!)
      if (c === 2) {
        if (dirtMask[r][1]) {
          if (r > 0 && !dirtMask[r - 1][1]) ground[r][c] = "m_tile_bank_nw";
          else if (r + 1 < MAP_ROWS && !dirtMask[r + 1][1]) ground[r][c] = "m_tile_bank_sw";
          else ground[r][c] = "m_tile_73";
        } else {
          ground[r][c] = "m_tile_55";
        }
        walkable[r][c] = false;
      } else if (c === 3) {
        ground[r][c] = "m_tile_59";
        walkable[r][c] = false;
      } else if (c === 4) {
        if (dirtMask[r][5]) {
          if (r > 0 && !dirtMask[r - 1][5]) ground[r][c] = "m_tile_bank_ne";
          else if (r + 1 < MAP_ROWS && !dirtMask[r + 1][5]) ground[r][c] = "m_tile_bank_se";
          else ground[r][c] = "m_tile_71";
        } else {
          ground[r][c] = "m_tile_53";
        }
        walkable[r][c] = false;
      } else if (dirtMask[r][c]) {
        const tid = resolveDirtTile(isDirt, c, r);
        ground[r][c] = `m_tile_${tid}`;
      }
    }
  }

  // Haunted Old Graveyard biome (cols 32..37, rows 11..21): teal graveyard turf + auto-tiled burial earth plot!
  for (let r = 11; r <= 21; r++) {
    for (let c = 32; c <= 37; c++) {
      if (graveDirtMask[r][c]) {
        const gtid = resolveDirtTile(isGraveDirt, c, r, "g");
        ground[r][c] = `g_tile_${gtid}`;
      } else {
        ground[r][c] = ((c + r) % 3 === 0) ? "g_tile_54" : "g_tile_5";
      }
    }
  }

  // Horizontal wooden bridge spanning cleanly from west dirt bank (col 1) across river (cols 2..4) to east road (col 5)!
  // Back railing on row 14 + plank deck on row 15; front railing (m_bridge_h_7..9) renders as foreground Y-sorted props so villagers walk INSIDE the rails!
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
  walkable[15][1] = true;
  walkable[15][2] = true;
  walkable[15][3] = true;
  walkable[15][4] = true;
  walkable[15][5] = true;

  // --- STAMP BUILDINGS USING REUSABLE ROOMBUILDER (Sandbox-verified Iteration 3 architecture!) ---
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
  const terrainWalkable = Array.from({ length: MAP_ROWS }, () => Array(MAP_COLS).fill(true));
  const mapDraft = { cols: MAP_COLS, rows: MAP_ROWS, ground, overlay, walkable, terrainWalkable, props };
  const rb = new RoomBuilder(mapDraft, addProp);

  // 1. THE GOLDEN TANKARD TAVERN (cols 11..24, interior rows 1..12 + 2-row 3D exterior south facade on rows 13..14!)
  // Solid north back wall (no dead-end back doors!) — grand arched double doors belong in the front south entrance portal!
  rb.shell("c", {
    id: "tavern",
    x1: 11, y1: 1, x2: 24, y2: 12,
    southDoors: [17, 18],
    pillarCols: [13, 22],
    leftButtressRows: [7],
    rightButtressRows: [7],
    southFacade: true,
    facadePillarCols: [13, 22],
  });
  rb.rug(17, 5, 18, 10); // Central grand crimson runner rug from back trophy shelf to front entrance doors

  // 2. BLACKSMITH'S FORGE (cols 6..10, interior rows 4..11 + 2-row dark exterior facade on rows 12..13!)
  rb.shell("d", {
    id: "forge",
    x1: 6, y1: 4, x2: 10, y2: 11,
    southDoors: [8],
    pillarCols: [8],
    southFacade: true,
    facadeSteps: true,
  });
  ground[8][8] = "d_tile_13"; // Dark forge floor drain grate

  // 3. ARCANE STUDY (cols 26..31, interior rows 2..9 + 2-row 3D exterior facade on rows 10..11 with single front door!)
  rb.shell("c", {
    id: "study",
    x1: 26, y1: 2, x2: 31, y2: 9,
    southDoors: [28],
    pillarCols: [28],
    southFacade: true,
  });
  rb.rug(28, 6, 30, 8); // Framed 3x3 crimson study rug

  // --- GARDEN WOODEN FENCE (cols 6..11, rows 18..21) ---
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

  // --- GRAVEYARD IRON FENCE (cols 32..36, rows 11..21, stone pillar rhythm g_fence_7 & gate at col 32 rows 15..16) ---
  for (let c = 32; c <= 36; c++) {
    overlay[11][c] = c === 32 ? "g_fence_5" : c === 36 ? "g_fence_8" : c === 34 ? "g_fence_7" : "g_fence_6";
    walkable[11][c] = false;
    overlay[21][c] = c === 32 ? "g_fence_1" : c === 36 ? "g_fence_2" : c === 34 ? "g_fence_7" : "g_fence_6";
    walkable[21][c] = false;
  }
  for (let r = 12; r <= 20; r++) {
    overlay[r][36] = (r === 14 || r === 18) ? "g_fence_3" : "g_fence_4";
    walkable[r][36] = false;
    if (r === 14 || r === 17) {
      overlay[r][32] = "g_fence_3"; // Gate stone pillars flanking entry!
      walkable[r][32] = false;
    } else if (r !== 15 && r !== 16) {
      overlay[r][32] = "g_fence_4";
      walkable[r][32] = false;
    }
  }

  // === TAVERN INTERIOR (Winning Iteration 3 Layout — 0 prop/under-table clips verified!) ===
  // Solid North Back Wall (rows 1..3): corner arched flame niches, Gothic windows + Crown/Fleur banners,
  // and a grand wide Tavern Bookshelf / Spirits Display Cabinet flush at the head of the central runner rug!
  rb.prop("c_wtorch_1", 12.5, 3.44);
  rb.prop("c_wtorch_1", 23.5, 3.44);
  rb.prop("c_flag_2",   14.15, 3.48);
  rb.prop("c_window_3", 15.25, 3.74);
  rb.prop("c_flag_1",   16.40, 3.42);
  rb.bookshelf(2, 18.0, 4); // Wide shelf flush against solid back wall (replaces dead-end back doors!)
  rb.prop("c_flag_1",   19.60, 3.42);
  rb.prop("c_window_3", 20.75, 3.74);
  rb.prop("c_flag_2",   21.85, 3.48);

  // Stepped side-wall buttress Crown Banners + Golden Floor Candelabras standing cleanly ABOVE the buttress ledges
  rb.prop("c_flag_2", 12.50, 9.48);
  rb.prop("c_flag_2", 23.50, 9.48);
  rb.prop("c_cand_1", 12.54, 6.84);
  rb.prop("c_cand_1", 23.46, 6.84);

  // Grand Colonnade (4 marble columns + potted leafy plants flanking central crimson runner rug)
  rb.columnWithPlant(16.52, 6.14);
  rb.columnWithPlant(19.48, 6.14);
  rb.columnWithPlant(16.52, 10.35);
  rb.columnWithPlant(19.48, 10.35);

  // NW Bar Bay: Overlapping Reserve Ale Kegs + Richly Dressed Timber Bar Counter + Stools
  rb.barrelPair(12.48, 4.86, "c_barrel_1", "c_barrel_3", {
    id: "ale_keg",
    interactive: {
      title: "Golden Tankard Reserve Keg",
      subtitle: "Tavern Ale Cask",
      clueId: "clue_keg",
      desc: "Maren's prized honey-amber ale. Wait—there are sticky green slime prints running straight from the cellar grate right up to the tap!",
      actionLabel: "Ring Bar Bell",
      actionType: "ring_bell",
    },
  }, 0.44, 0.34);

  const barX = 14.42 * TILE_SIZE;
  const barY = 6.26 * TILE_SIZE;
  rb.prop("c_chair", 15.50, 5.46);
  rb.prop("c_chair", 15.50, 6.24);
  rb.prop("c_table", 14.42, 6.26, { w: 96, h: 102 });
  rb.tableItem(barX, barY, -16, -74, "c_tcand_1");
  rb.tableItem(barX, barY, 20, -68, "c_plate_2");
  rb.tableItem(barX, barY, -24, -48, "c_glass_2");
  rb.tableItem(barX, barY, 2, -44, "c_glass_2");
  rb.tableItem(barX, barY, 24, -48, "c_glass_1");

  // SW Alcove: 3-Crate Pyramid Stack + 3x3 Framed Crimson Dining Set
  rb.prop("c_crate", 12.44, 10.74, { w: 56, h: 64 });
  rb.prop("c_crate", 12.46, 11.58, { w: 56, h: 64 });
  rb.prop("c_crate", 12.74, 11.42, { w: 56, h: 64 });
  rb.diningSet({
    id: "tavern_sw",
    cx: 14.62, cy: 10.40,
    rug: { x1: 13, y1: 9, x2: 15, y2: 11 },
    stools: [{ dx: -1.00, dy: 0.14, face: "right" }, { dx: 1.00, dy: -0.22, face: "left" }],
    candle: { dx: -2, dy: -74 },
    dishes: [
      { key: "c_plate_2", dx: 22, dy: -66 },
      { key: "c_glass_2", dx: -24, dy: -50 },
      { key: "c_glass_1", dx: 18, dy: -44 },
    ],
  });

  // NE Cellar Bay: Flush Baron's Gilded Cask + Silver Cellar Key + Iron Cellar Grate right beside Iron Lever!
  rb.chestFlush(23.36, 4, "c_chest_closed", {
    id: "baron_chest",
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
  rb.prop("c_key_2", 22.84, 4.92);
  rb.grateWithLever({
    grateCol: 22, grateRow: 5,
    leverCol: 21.16, leverRow: 5.76,
    leverOverrides: {
      id: "cellar_lever",
      stateFrame: 1,
      interactive: {
        title: "Iron Cellar Grate Lever",
        subtitle: "Suspicious Mechanism",
        clueId: "clue_lever",
        desc: "An old iron counterweight lever controlling the cellar grate lock. Scorch marks around the handle suggest a stray magic bolt struck it!",
        actionLabel: "Toggle Lever",
        actionType: "toggle_lever",
      },
    },
  });

  // SE Alcove: 3x3 Framed Heroes Dining Set + Overlapping Corner Barrel Pair
  rb.diningSet({
    id: "tavern_se",
    cx: 21.38, cy: 10.40,
    rug: { x1: 20, y1: 9, x2: 22, y2: 11 },
    stools: [
      { dx: -1.00, dy: -0.20, face: "right" },
      { dx: 0.0, dy: -0.86, face: "down" },
      { dx: 1.00, dy: 0.12, face: "left" },
    ],
    candle: { dx: 2, dy: -52 },
    dishes: [
      { key: "c_plate_2", dx: 0, dy: -76 },
      { key: "c_plate_1", dx: -22, dy: -56 },
      { key: "c_glass_1", dx: -24, dy: -74 },
      { key: "c_glass_2", dx: 24, dy: -72 },
    ],
  });
  rb.barrelPair(23.52, 10.68, "c_barrel_1", "c_barrel_2", {}, -0.22, 0.74);

  // 3D Exterior Tavern South Facade (rows 13..14 bricks & frieze!) + Front Arched Double Doors!
  rb.prop("c_wtorch_1", 12.15, 14.44);
  rb.prop("c_wtorch_1", 23.85, 14.44);
  rb.prop("c_window_3", 14.85, 14.72);
  rb.prop("c_window_3", 21.15, 14.72);
  rb.prop("c_flag_1",   19.62, 14.40);
  addProp({
    key: "sign_beer",
    x: 16.38 * TILE_SIZE,
    y: 14.48 * TILE_SIZE,
    w: 58,
    h: 58,
    layer: "wall",
    pixel: true,
    glow: { radius: 110, color: "255, 198, 92", intensity: 0.36 },
  });
  // Grand Arched Front Double Doors flush inside the 3-row front portal — auto-swing open when villagers pass!
  rb.frontDoor("big", 18.0, 12, { id: "tavern_door" });
  // Courtyard props seated flush against the exterior frieze base: potted plants at facade pillars, barrel/crate at corners!
  rb.prop("c_barrel_1", 12.15, 15.36, { w: 54, h: 68 });
  rb.prop("c_pot_3",    13.50, 15.42, { w: 44, h: 90 });
  rb.prop("c_pot_3",    22.50, 15.42, { w: 44, h: 90 });
  rb.prop("c_crate",    23.85, 15.36, { w: 60, h: 68 });

  // === BLACKSMITH FORGE FURNISHINGS (cols 6..10, rows 4..11 + exterior facade rows 12..13) ===
  rb.prop("d_wtorch_1", 7.48, 6.44);
  rb.prop("d_wtorch_1", 9.52, 6.44);
  rb.prop("m_fireplace", 9.45, 7.85);
  const fgX = 7.72 * TILE_SIZE;
  const fgY = 9.32 * TILE_SIZE;
  rb.prop("c_chair", 7.72, 10.18, { w: 46, h: 45 });
  rb.prop("c_table", 7.72, 9.32, { w: 80, h: 86 });
  rb.tableItem(fgX, fgY, -14, -44, "item_sword", { w: 54, h: 54, pixel: true });
  rb.tableItem(fgX, fgY, 15, -40, "item_shield", { w: 52, h: 52, pixel: true });
  rb.barrelPair(9.52, 9.95, "d_barrel_1", "d_barrel_3", { w: 52, h: 66 }, -0.17, 0.70);
  // Exterior Forge Facade mounted signs, dark slate quench pot & glowing wall torches
  addProp({ key: "sign_sword",  x: 7.05 * TILE_SIZE, y: 13.42 * TILE_SIZE, w: 52, h: 52, layer: "wall", pixel: true });
  addProp({ key: "sign_shield", x: 9.95 * TILE_SIZE, y: 13.42 * TILE_SIZE, w: 52, h: 52, layer: "wall", pixel: true });
  rb.prop("d_torch_1", 6.38, 13.20);
  rb.prop("d_torch_1", 10.62, 13.20);
  rb.prop("d_pot_2",   7.18, 14.34); // Dark slate water quench pot right outside Garrick's smithy!

  // === ARCANE STUDY FURNISHINGS (cols 26..31, rows 2..9 + exterior facade rows 10..11) ===
  rb.prop("c_torch_1", 27.52, 4.35, { glow: { radius: 150, color: "140, 185, 255", intensity: 0.46 } });
  rb.chestFlush(27.58, 5, "c_chest_full2", { w: 72, h: 58, glow: { radius: 85, color: "120, 195, 255", intensity: 0.34 } });
  rb.bookshelf(1, 29.92, 5);
  rb.prop("c_btn_2", 27.52, 6.52, { glow: { radius: 110, color: "110, 195, 255", intensity: 0.38 } });
  rb.diningSet({
    id: "study_table",
    cx: 29.5, cy: 7.43,
    w: 94, h: 100,
    stools: [{ dx: -1.05, dy: 0.19, face: "right" }, { dx: 0.98, dy: -0.31, face: "left" }],
    candle: { dx: -2, dy: -72 },
    dishes: [
      { key: "c_plate_2", dx: 22, dy: -62 },
      { key: "c_glass_2", dx: -22, dy: -48 },
      { key: "c_glass_1", dx: 18, dy: -44 },
    ],
  });
  rb.prop("c_pot_3", 27.48, 8.66);
  rb.prop("c_key_1", 27.62, 7.58);
  // Exterior Arcane Study Facade: mounted guild signs, Gothic window, glowing sconce & auto-swinging front door!
  addProp({ key: "sign_magic",  x: 27.10 * TILE_SIZE, y: 11.42 * TILE_SIZE, w: 52, h: 52, layer: "wall", pixel: true });
  addProp({ key: "sign_potion", x: 29.55 * TILE_SIZE, y: 11.42 * TILE_SIZE, w: 52, h: 52, layer: "wall", pixel: true });
  rb.prop("c_window_2", 30.85, 11.45);
  rb.prop("c_torch_1", 26.42, 11.20, { glow: { radius: 130, color: "140, 185, 255", intensity: 0.42 } });
  rb.frontDoor("single", 28.5, 9, { id: "study_door" });

  // === MARKET SQUARE & VILLAGE PLAZA ===
  // Merchant Bram's Stall (True-aspect Tent + Crates + Barrel Pair + Tucked Bush, Meadow Ref style!)
  addProp({
    key: "m_tent",
    x: 23.8 * TILE_SIZE,
    y: 16.8 * TILE_SIZE,
    w: 108,
    h: 114,
    layer: "prop",
    solidTiles: [[23, 16], [24, 16]],
  });
  addProp({ key: "sign_coin", x: 22.3 * TILE_SIZE, y: 17.0 * TILE_SIZE, w: 52, h: 52, layer: "prop", pixel: true });
  addProp({ key: "m_barrel_2", x: 25.48 * TILE_SIZE, y: 16.18 * TILE_SIZE, w: 47, h: 60, layer: "prop" });
  addProp({ key: "m_barrel_1", x: 25.12 * TILE_SIZE, y: 16.48 * TILE_SIZE, w: 47, h: 60, layer: "prop" });
  addProp({ key: "m_crate",    x: 25.08 * TILE_SIZE, y: 17.28 * TILE_SIZE, w: 46, h: 52, layer: "prop", solidTiles: [[25, 16]] });
  addProp({ key: "m_bush_1",   x: 25.68 * TILE_SIZE, y: 17.34 * TILE_SIZE, w: 40, h: 38, layer: "prop" });

  // Iconic Golden Ginkgo Tree in Village Square!
  addProp({
    key: "gecko_tree",
    x: 13.2 * TILE_SIZE,
    y: 17.3 * TILE_SIZE,
    w: 156,
    h: 156,
    layer: "prop",
    pixel: true,
    solidTiles: [[13, 16]],
    glow: { radius: 120, color: "255, 214, 96", intensity: 0.24 },
  });

  // Village Campfire in Plaza Center
  addProp({
    id: "village_fire",
    key: "m_fireplace",
    x: 18.0 * TILE_SIZE,
    y: 18.2 * TILE_SIZE,
    w: 72,
    h: 47,
    layer: "prop",
    solidTiles: [[18, 17]],
    glow: { radius: 195, color: "255, 148, 56", intensity: 0.62 },
    interactive: {
      title: "Oakhaven Hearthfire",
      subtitle: "Village Square",
      desc: "Townsfolk gather here at dusk to swap stories. Tonight every whisper is about the shimmering chest Merchant Bram carried into the tavern.",
    },
  });

  // Village Signposts (calibrated near native /4 proportions!)
  addProp({
    id: "village_sign",
    key: "m_sign_1",
    x: 11.1 * TILE_SIZE,
    y: 15.8 * TILE_SIZE,
    w: 36,
    h: 38,
    layer: "prop",
    interactive: {
      title: "Oakhaven Crossroads Post",
      subtitle: "Notice Board",
      desc: "West: Garrick's Forge & Brookside Bridge · North: The Golden Tankard Tavern · East: Arcane Study & Old Graveyard.",
    },
  });
  addProp({ key: "m_sign_2", x: 26.2 * TILE_SIZE, y: 15.2 * TILE_SIZE, w: 36, h: 38, layer: "prop" });

  // Standing Plaza Torches
  for (const [tc, tr] of [[15.6, 16.2], [20.4, 16.2], [15.5, 19.7], [20.5, 19.7]]) {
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

  // === HERB & FLOWER GARDEN (cols 6..11, rows 18..21 — delicate native-scale wildflower clusters + harvest pumpkin duo!) ===
  const gardenFlowers = [
    [7.35, 19.15, "m_flower_1", 20, 16], [7.62, 19.35, "m_flower_4", 14, 13], [7.18, 19.45, "m_flower_2", 20, 18],
    [8.35, 19.55, "m_flower_2", 20, 18], [8.65, 19.72, "m_flower_1", 19, 15], [8.48, 19.32, "m_flower_3", 20, 15],
    [9.45, 19.38, "m_flower_3", 20, 15], [9.72, 19.58, "m_flower_4", 15, 13], [9.25, 19.68, "m_flower_1", 19, 15],
    [7.78, 20.32, "m_flower_3", 20, 15], [8.05, 20.48, "m_flower_2", 20, 18],
    [8.95, 20.38, "m_flower_1", 20, 16], [9.22, 20.52, "m_flower_4", 14, 13],
    [10.05, 20.08, "m_flower_2", 20, 18], [10.35, 20.22, "m_flower_3", 19, 14],
  ];
  for (const [fc, fr, fk, fw, fh] of gardenFlowers) {
    addProp({ key: fk, x: fc * TILE_SIZE, y: fr * TILE_SIZE, w: fw, h: fh, layer: "floor" });
  }
  addProp({ key: "g_pumpkin_1", x: 10.18 * TILE_SIZE, y: 19.32 * TILE_SIZE, w: 30, h: 28, layer: "prop" });
  addProp({ key: "g_pumpkin_2", x: 10.52 * TILE_SIZE, y: 19.46 * TILE_SIZE, w: 23, h: 21, layer: "prop" });
  addProp({ key: "m_bush_1", x: 7.20 * TILE_SIZE, y: 20.72 * TILE_SIZE, w: 42, h: 40, layer: "prop" });
  addProp({ key: "m_bush_2", x: 10.45 * TILE_SIZE, y: 20.72 * TILE_SIZE, w: 46, h: 44, layer: "prop" });

  // === OLD GRAVEYARD & PUMPKIN PATCH (cols 32..36, rows 11..21 — Exact /2 native Graveyard 128px scale & Reference Triad!) ===
  // 1. Focal North Monument Triad: Tall Stone Obelisk flanked symmetrically by twin RIP Cross Pedestals!
  addProp({ key: "g_tomb_1", x: 34.50 * TILE_SIZE, y: 14.08 * TILE_SIZE, w: 56, h: 117, layer: "prop" });
  addProp({ key: "g_tomb_2", x: 33.48 * TILE_SIZE, y: 14.34 * TILE_SIZE, w: 66, h: 94,  layer: "prop" });
  addProp({ key: "g_tomb_2", x: 35.52 * TILE_SIZE, y: 14.34 * TILE_SIZE, w: 66, h: 94,  layer: "prop" });

  // 2. Upright Coffin & Celtic Cross on freshly dug earth mounds + neat lower headstone & cross rows (seated cleanly inside burial earth!)
  addProp({ key: "g_coffin", x: 35.55 * TILE_SIZE, y: 17.55 * TILE_SIZE, w: 61, h: 105, layer: "prop" });
  addProp({ key: "g_dirt",   x: 35.42 * TILE_SIZE, y: 19.72 * TILE_SIZE, w: 57, h: 31,  layer: "floor" });
  addProp({ key: "g_tomb_3", x: 35.42 * TILE_SIZE, y: 19.65 * TILE_SIZE, w: 41, h: 68,  layer: "prop" });

  addProp({ key: "g_dirt",   x: 33.54 * TILE_SIZE, y: 17.75 * TILE_SIZE, w: 57, h: 31,  layer: "floor" });
  addProp({ key: "g_tomb_4", x: 33.54 * TILE_SIZE, y: 17.65 * TILE_SIZE, w: 29, h: 30,  layer: "prop" });
  addProp({ key: "g_tomb_5", x: 33.42 * TILE_SIZE, y: 18.75 * TILE_SIZE, w: 20, h: 31,  layer: "prop" });
  addProp({ key: "g_dirt",   x: 33.56 * TILE_SIZE, y: 20.14 * TILE_SIZE, w: 57, h: 31,  layer: "floor" });
  addProp({ key: "g_tomb_4", x: 33.56 * TILE_SIZE, y: 20.04 * TILE_SIZE, w: 29, h: 30,  layer: "prop" });
  addProp({ key: "g_tomb_5", x: 34.14 * TILE_SIZE, y: 20.16 * TILE_SIZE, w: 20, h: 31,  layer: "prop" });
  addProp({ key: "g_tomb_4", x: 34.72 * TILE_SIZE, y: 20.16 * TILE_SIZE, w: 29, h: 30,  layer: "prop" });

  // 3. Scattered Skulls, Ribcages & Bones (floor decals — zero collision clutter, authentic Graveyard Ref storytelling!)
  addProp({ key: "g_skel_3", x: 33.52 * TILE_SIZE, y: 15.12 * TILE_SIZE, w: 46, h: 30, layer: "floor" });
  addProp({ key: "g_skel_5", x: 34.72 * TILE_SIZE, y: 16.45 * TILE_SIZE, w: 35, h: 28, layer: "floor" });
  addProp({ key: "g_skel_6", x: 34.25 * TILE_SIZE, y: 17.55 * TILE_SIZE, w: 33, h: 23, layer: "floor" });
  addProp({ key: "g_skel_4", x: 33.48 * TILE_SIZE, y: 19.38 * TILE_SIZE, w: 20, h: 21, layer: "floor" });
  addProp({ key: "g_skel_2", x: 31.18 * TILE_SIZE, y: 17.32 * TILE_SIZE, w: 35, h: 21, layer: "floor" });
  addProp({ key: "g_stone_4", x: 34.52 * TILE_SIZE, y: 17.92 * TILE_SIZE, w: 35, h: 26, layer: "floor" });

  // 4. Inside-Fence Teal Bushes tucked cleanly into north corners + soft outer border bushes
  addProp({ key: "g_bush_1", x: 32.72 * TILE_SIZE, y: 12.35 * TILE_SIZE, w: 40, h: 38, layer: "prop" });
  addProp({ key: "g_bush_2", x: 35.58 * TILE_SIZE, y: 12.40 * TILE_SIZE, w: 47, h: 45, layer: "prop" });
  addProp({ key: "g_bush_1", x: 31.95 * TILE_SIZE, y: 12.45 * TILE_SIZE, w: 40, h: 38, layer: "prop" });
  addProp({ key: "m_bush_1", x: 31.92 * TILE_SIZE, y: 21.72 * TILE_SIZE, w: 40, h: 38, layer: "prop" });

  // 5. Gate Approach, Gravedigger Barrels, Scarecrow & Glowing Paired Pumpkins (Graveyard Ref 3 & 4!)
  addProp({ key: "g_sign_5",   x: 31.52 * TILE_SIZE, y: 14.55 * TILE_SIZE, w: 34, h: 41, layer: "prop" });
  addProp({ key: "g_barrel_2", x: 31.42 * TILE_SIZE, y: 13.42 * TILE_SIZE, w: 49, h: 61, layer: "prop" });
  addProp({ key: "g_barrel_1", x: 31.10 * TILE_SIZE, y: 13.78 * TILE_SIZE, w: 49, h: 61, layer: "prop" });
  addProp({ key: "g_scarecrow", x: 30.78 * TILE_SIZE, y: 19.72 * TILE_SIZE, w: 76, h: 78, layer: "prop" });
  addProp({ key: "g_pumpkin_1", x: 30.12 * TILE_SIZE, y: 20.38 * TILE_SIZE, w: 30, h: 28, layer: "prop", glow: { radius: 85, color: "255, 150, 40", intensity: 0.42 } });
  addProp({ key: "g_pumpkin_2", x: 30.52 * TILE_SIZE, y: 20.52 * TILE_SIZE, w: 23, h: 21, layer: "prop" });
  addProp({ key: "g_pumpkin_1", x: 31.48 * TILE_SIZE, y: 18.25 * TILE_SIZE, w: 30, h: 28, layer: "prop", glow: { radius: 80, color: "255, 150, 40", intensity: 0.38 } });
  addProp({ key: "g_pumpkin_2", x: 31.82 * TILE_SIZE, y: 18.40 * TILE_SIZE, w: 23, h: 21, layer: "prop" });

  // 6. Haunted Perimeter Groves: Teal Pines/Oaks + Gnarled Dead Trees + Teal Bushes + East Boulder Outcrop!
  addProp({ key: "g_tree_6", x: 33.10 * TILE_SIZE, y: 11.40 * TILE_SIZE, w: 107, h: 110, layer: "prop" });
  addProp({ key: "g_tree_1", x: 36.85 * TILE_SIZE, y: 12.25 * TILE_SIZE, w: 73,  h: 120, layer: "prop" });
  addProp({ key: "g_tree_2", x: 37.38 * TILE_SIZE, y: 13.40 * TILE_SIZE, w: 63,  h: 103, layer: "prop" });
  addProp({ key: "g_bush_1", x: 36.70 * TILE_SIZE, y: 12.90 * TILE_SIZE, w: 40,  h: 38,  layer: "prop" });
  addProp({ key: "g_tree_5", x: 36.92 * TILE_SIZE, y: 16.40 * TILE_SIZE, w: 50,  h: 106, layer: "prop" });
  addProp({ key: "g_bush_2", x: 36.82 * TILE_SIZE, y: 17.20 * TILE_SIZE, w: 47,  h: 45,  layer: "prop" });
  addProp({ key: "g_stone_2", x: 37.12 * TILE_SIZE, y: 18.55 * TILE_SIZE, w: 59, h: 57, layer: "prop" });
  addProp({ key: "g_stone_1", x: 36.75 * TILE_SIZE, y: 18.78 * TILE_SIZE, w: 44, h: 27, layer: "floor" });
  addProp({ key: "g_stone_3", x: 37.35 * TILE_SIZE, y: 18.88 * TILE_SIZE, w: 30, h: 22, layer: "floor" });
  addProp({ key: "g_tree_3", x: 37.08 * TILE_SIZE, y: 20.45 * TILE_SIZE, w: 91,  h: 98,  layer: "prop" });
  addProp({ key: "g_tree_7", x: 35.15 * TILE_SIZE, y: 22.88 * TILE_SIZE, w: 60,  h: 81,  layer: "prop" });
  addProp({ key: "g_tree_8", x: 36.25 * TILE_SIZE, y: 22.72 * TILE_SIZE, w: 36,  h: 33,  layer: "prop" });
  addProp({ key: "g_tree_7", x: 32.45 * TILE_SIZE, y: 22.88 * TILE_SIZE, w: 60,  h: 81,  layer: "prop" });
  addProp({ key: "g_bush_2", x: 33.15 * TILE_SIZE, y: 22.58 * TILE_SIZE, w: 47,  h: 45,  layer: "prop" });

  // Brookside Bridge foreground lower rope railing (flush along bottom edge of plank deck, Y-sorted in front of crossing NPCs!)
  for (const [bc, bk] of [[1.5, "m_bridge_h_7"], [2.5, "m_bridge_h_8"], [3.5, "m_bridge_h_8"], [4.5, "m_bridge_h_8"], [5.5, "m_bridge_h_9"]]) {
    addProp({ key: bk, x: bc * TILE_SIZE, y: 16.16 * TILE_SIZE, w: 64, h: 64, layer: "prop", collider: false });
  }

  // === SURROUNDING MEADOW GROVES, WOODLAND CAMP, BOULDER OUTCROPS & WILDFLOWERS ===
  // West Woodland Camp across Brookside Bridge (Tent + Campfire directly in front + paired stumps — Meadow Ref 1!)
  addProp({ key: "m_tent", x: 1.12 * TILE_SIZE, y: 18.88 * TILE_SIZE, w: 105, h: 111, layer: "prop", solidTiles: [[1, 18]] });
  addProp({
    key: "m_fireplace",
    x: 1.12 * TILE_SIZE,
    y: 19.75 * TILE_SIZE,
    w: 52,
    h: 34,
    layer: "prop",
    glow: { radius: 135, color: "255, 148, 56", intensity: 0.50 },
  });
  addProp({ key: "m_tree_5", x: 0.42 * TILE_SIZE, y: 19.45 * TILE_SIZE, w: 36, h: 33, layer: "prop" });
  addProp({ key: "m_tree_5", x: 0.78 * TILE_SIZE, y: 13.15 * TILE_SIZE, w: 36, h: 33, layer: "prop" });
  addProp({ key: "m_tree_6", x: 1.38 * TILE_SIZE, y: 13.48 * TILE_SIZE, w: 35, h: 28, layer: "prop" });

  // Contrasting 2-3 Tree Woodland Groves (True native aspect ratios, paired dark+lime silhouettes!)
  const TREE_SIZES = {
    m_tree_1: [76, 125],  // Dark tall pine (native 69x114)
    m_tree_2: [66, 108],  // Lime pine (native 60x98)
    m_tree_3: [95, 103],  // Lime broad oak (native 86x93)
    m_tree_4: [112, 121], // Dark broad oak (native 102x110)
  };
  const treePlacements = [
    // NW riverbank groves (west of Brookside River)
    [0.68, 3.10, "m_tree_1"], [1.40, 3.35, "m_tree_1"], [1.04, 4.10, "m_tree_2"],
    [0.82, 7.65, "m_tree_3"], [1.44, 8.30, "m_tree_1"],
    // SW riverbank grove (south of camp)
    [0.84, 22.35, "m_tree_4"], [1.46, 23.05, "m_tree_2"], [0.76, 24.55, "m_tree_1"],
    // North meadow groves (above Forge, Tavern & Study)
    [6.15, 2.30, "m_tree_1"], [7.22, 2.88, "m_tree_3"], [9.18, 2.45, "m_tree_4"], [10.02, 3.12, "m_tree_2"],
    [25.45, 2.25, "m_tree_2"],
    [33.35, 3.10, "m_tree_4"], [34.55, 3.65, "m_tree_3"], [35.85, 5.20, "m_tree_1"], [35.12, 5.95, "m_tree_2"],
    [33.65, 7.65, "m_tree_4"], [34.82, 8.20, "m_tree_3"],
    // South village border groves (framing South Road cols 17..19)
    [6.30, 23.85, "m_tree_3"], [7.32, 24.45, "m_tree_1"],
    [10.05, 24.00, "m_tree_4"], [11.02, 24.58, "m_tree_2"],
    [13.35, 23.55, "m_tree_4"], [14.52, 24.05, "m_tree_1"], [15.42, 24.52, "m_tree_2"],
    [21.45, 23.75, "m_tree_3"], [22.52, 24.35, "m_tree_1"],
    [25.05, 23.65, "m_tree_4"], [26.05, 24.28, "m_tree_2"], [27.55, 23.55, "m_tree_3"],
    [30.15, 24.10, "m_tree_1"], [31.15, 24.58, "m_tree_2"],
    // Plaza SE contrasting oak pair + riverbank pine behind Forge west wall
    [26.20, 19.12, "m_tree_4"], [27.32, 19.72, "m_tree_3"], [5.48, 12.60, "m_tree_2"],
  ];
  for (const [tc, tr, tk] of treePlacements) {
    const [tw, th] = TREE_SIZES[tk];
    addProp({
      key: tk,
      x: tc * TILE_SIZE,
      y: tr * TILE_SIZE,
      w: tw,
      h: th,
      layer: "prop",
      solidTiles: [[Math.floor(tc), Math.floor(tr) - 1]],
    });
  }

  // Flowering bushes tucked at grove bases, multi-stone boulder outcrops & clustered wildflowers
  const scatter = [
    // Tucked flowering bushes (native ~40x38 / 48x46)
    [0.58, 4.25, "m_bush_2", 42, 40, "prop"], [0.65, 8.55, "m_bush_1", 40, 38, "prop"],
    [1.52, 23.68, "m_bush_2", 42, 40, "prop"], [8.25, 3.05, "m_bush_2", 44, 42, "prop"],
    [25.45, 2.98, "m_bush_1", 40, 38, "prop"], [32.62, 7.25, "m_bush_4", 48, 46, "prop"],
    [35.62, 6.58, "m_bush_2", 44, 42, "prop"], [6.00, 24.48, "m_bush_2", 44, 42, "prop"],
    [12.60, 24.08, "m_bush_1", 40, 38, "prop"], [21.02, 24.38, "m_bush_2", 44, 42, "prop"],
    [28.32, 24.08, "m_bush_3", 48, 46, "prop"], [25.75, 19.85, "m_bush_2", 44, 42, "prop"],
    [5.55, 17.05, "m_bush_1", 42, 40, "prop"], [12.35, 21.30, "m_bush_2", 44, 42, "prop"],
    [23.85, 20.68, "m_bush_3", 48, 46, "prop"], [26.42, 12.65, "m_bush_1", 40, 38, "prop"],
    [10.58, 14.18, "m_bush_2", 42, 40, "prop"],
    // Multi-stone boulder outcrops (large Stone3 + medium Stone4/2 + small Stone1 — Meadow Ref style!)
    [5.58, 6.72, "m_stone_3", 56, 54, "floor"], [5.22, 6.95, "m_stone_1", 28, 21, "floor"], [5.48, 7.18, "m_stone_2", 34, 25, "floor"],
    [1.22, 9.68, "m_stone_4", 44, 27, "floor"], [0.85, 9.88, "m_stone_1", 28, 21, "floor"],
    [32.85, 4.65, "m_stone_3", 59, 57, "prop"], [32.35, 4.88, "m_stone_4", 44, 27, "floor"], [33.25, 4.92, "m_stone_1", 30, 22, "floor"],
    [25.45, 21.52, "m_stone_3", 56, 54, "prop"], [25.95, 21.75, "m_stone_2", 35, 26, "floor"], [25.12, 21.82, "m_stone_1", 28, 21, "floor"],
    // Wood stump near Study east yard
    [30.82, 12.15, "m_tree_6", 36, 29, "prop"],
    // Delicate native-scale wildflower clusters (2-3 blooms per patch!)
    [14.75, 21.18, "m_flower_2", 18, 16, "floor"], [15.05, 21.35, "m_flower_4", 13, 12, "floor"],
    [15.95, 21.98, "m_flower_3", 18, 13, "floor"], [16.22, 22.15, "m_flower_1", 18, 14, "floor"],
    [21.25, 20.62, "m_flower_1", 18, 14, "floor"], [21.52, 20.80, "m_flower_4", 13, 12, "floor"],
    [22.38, 21.42, "m_flower_2", 18, 16, "floor"], [22.66, 21.55, "m_flower_3", 18, 13, "floor"],
    [26.62, 17.42, "m_flower_2", 18, 16, "floor"], [26.88, 17.60, "m_flower_1", 18, 14, "floor"],
    [5.58, 19.62, "m_flower_3", 18, 13, "floor"], [5.85, 19.80, "m_flower_4", 13, 12, "floor"],
    [1.32, 12.38, "m_flower_1", 18, 14, "floor"], [1.55, 12.55, "m_flower_2", 18, 16, "floor"],
    [29.45, 12.42, "m_flower_4", 14, 12, "floor"], [29.72, 12.58, "m_flower_3", 18, 13, "floor"],
  ];
  for (const [sc, sr, sk, sw, sh, sl] of scatter) {
    addProp({
      key: sk,
      x: sc * TILE_SIZE,
      y: sr * TILE_SIZE,
      w: sw,
      h: sh,
      layer: sl,
    });
  }

  const map = {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    tileSize: TILE_SIZE,
    ground,
    overlay,
    walkable,
    terrainWalkable,
    walkOverrides: {},
    props,
    rooms: rb.rooms,
    gratePos: { col: 22.5, row: 5.5 },
    ambientCenter: { x: 18.0 * TILE_SIZE, y: 7.5 * TILE_SIZE, r: 360 },
  };
  recomputeWalkable(map);
  return map;
}

// Prop-aware line-of-sight check so smoothed A* diagonals never slice through tables, pillars, or corners!
// Uses radius >= DEFAULT_CHAR_FOOT_RADIUS + 1.0 (14px) so planned lines strictly clear resolveEntityCollisions (13px).
export function hasWalkableLineOfSight(map, c0, r0, c1, r1) {
  const dist = Math.hypot(c1 - c0, r1 - r0);
  const steps = Math.max(2, Math.ceil(dist * 8));
  const useLegacy = Boolean(map.disablePropCollisions);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const c = c0 + (c1 - c0) * t;
    const r = r0 + (r1 - r0) * t;
    if (useLegacy) {
      const pad = 0.2;
      for (const [oc, or] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) {
        const tc = Math.floor(c + oc);
        const tr = Math.floor(r + or);
        if (tc < 0 || tc >= map.cols || tr < 0 || tr >= map.rows || !map.walkable[tr][tc]) {
          return false;
        }
      }
    } else {
      if (!isPointClear(map, c * TILE_SIZE, r * TILE_SIZE, DEFAULT_CHAR_FOOT_RADIUS + 1.0)) {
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

// Fast half-tile (32px) prop-aware A* pathfinder with pixel-collider clearance & line-of-sight smoothing!
export function findTilePath(map, startCol, startRow, goalCol, goalRow) {
  const useLegacy = Boolean(map.disablePropCollisions);
  const scale = useLegacy ? 1 : 2; // 2 = 32px half-tile sub-grid for crisp furniture routing!
  const cellPx = TILE_SIZE / scale;
  const sCols = map.cols * scale;
  const sRows = map.rows * scale;

  const isCellClear = (sc, sr) => {
    if (sc < 0 || sc >= sCols || sr < 0 || sr >= sRows) return false;
    if (useLegacy) return Boolean(map.walkable[sr]?.[sc]);
    const wx = (sc + 0.5) * cellPx;
    const wy = (sr + 0.5) * cellPx;
    return isPointClear(map, wx, wy, DEFAULT_CHAR_FOOT_RADIUS + 0.5);
  };

  // Snap goal cleanly outside any solid prop collider first
  let effGoalCol = goalCol;
  let effGoalRow = goalRow;
  if (!useLegacy) {
    const snapped = snapToClearPoint(map, goalCol * TILE_SIZE, goalRow * TILE_SIZE, DEFAULT_CHAR_FOOT_RADIUS);
    effGoalCol = snapped.x / TILE_SIZE;
    effGoalRow = snapped.y / TILE_SIZE;
  }

  let sc = Math.max(0, Math.min(sCols - 1, Math.floor(startCol * scale)));
  let sr = Math.max(0, Math.min(sRows - 1, Math.floor(startRow * scale)));
  let gc = Math.max(0, Math.min(sCols - 1, Math.floor(effGoalCol * scale)));
  let gr = Math.max(0, Math.min(sRows - 1, Math.floor(effGoalRow * scale)));

  const snapSubCell = (c0, r0) => {
    if (isCellClear(c0, r0)) return [c0, r0];
    for (let rad = 1; rad <= 5; rad++) {
      let best = null;
      let bestD = Infinity;
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (isCellClear(nc, nr)) {
            const d = dc * dc + dr * dr;
            if (d < bestD) {
              bestD = d;
              best = [nc, nr];
            }
          }
        }
      }
      if (best) return best;
    }
    return null;
  };

  const snappedStart = snapSubCell(sc, sr);
  const snappedGoal = snapSubCell(gc, gr);
  if (!snappedStart || !snappedGoal) return [];
  [sc, sr] = snappedStart;
  [gc, gr] = snappedGoal;

  if (sc === gc && sr === gr) return [{ col: (gc + 0.5) / scale, row: (gr + 0.5) / scale }];

  // Fast direct-line shortcut when clear!
  if (hasWalkableLineOfSight(map, startCol, startRow, effGoalCol, effGoalRow)) {
    return [{ col: effGoalCol, row: effGoalRow }];
  }

  const key = (c, r) => r * sCols + c;
  const open = [key(sc, sr)];
  const inOpen = new Set(open);
  const cameFrom = new Map();
  const gScore = new Map([[key(sc, sr), 0]]);
  const fScore = new Map([[key(sc, sr), Math.hypot(gc - sc, gr - sr)]]);

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  // Cache sub-cell walkability during this search
  const cellCache = new Map();
  const checkCached = (c, r) => {
    const k = key(c, r);
    let v = cellCache.get(k);
    if (v === undefined) {
      v = isCellClear(c, r);
      cellCache.set(k, v);
    }
    return v;
  };

  let iter = 0;
  const maxIter = useLegacy ? 1200 : 3200;
  while (open.length > 0 && iter++ < maxIter) {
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

    const cc = curr % sCols;
    const cr = Math.floor(curr / sCols);
    if (cc === gc && cr === gr) {
      const path = [];
      let k = curr;
      while (cameFrom.has(k)) {
        const pc = k % sCols;
        const pr = Math.floor(k / sCols);
        path.push({ col: (pc + 0.5) / scale, row: (pr + 0.5) / scale });
        k = cameFrom.get(k);
      }
      path.reverse();
      return smoothTilePath(map, startCol, startRow, path);
    }

    const cg = gScore.get(curr) ?? 0;
    for (const [dc, dr] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= sCols || nr < 0 || nr >= sRows) continue;
      if (!checkCached(nc, nr)) continue;
      if (dc !== 0 && dr !== 0) {
        if (!checkCached(nc, cr) || !checkCached(cc, nr)) continue;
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
