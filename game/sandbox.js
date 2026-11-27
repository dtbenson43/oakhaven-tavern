// Oakhaven Tavern Room Design Sandbox — Live Trial-and-Error Harness with 6 Stress-Testing NPCs
// Compare architectural iterations, inspect pixel colliders & Y-sort lines, and verify 0 prop/under-table clips!

import { AssetStore } from "./assets.js";
import { TILE_SIZE, recomputeWalkable, findTilePath } from "./mapData.js";
import { TownRenderer } from "./renderer.js";
import { CHARACTER_DEFS, Character, resolveCharacterSeparation } from "./characters.js";
import { RoomBuilder, validateRoom, updateAutoDoors } from "./roomBuilder.js";
import { auditCharacterPropOverlaps } from "./collision.js";

const SB_COLS = 18;
const SB_ROWS = 18;

function createBlankSandboxMap(disablePropCollisions = false, hasSouthFacade = false) {
  const ground = Array.from({ length: SB_ROWS }, (_, r) =>
    Array.from({ length: SB_COLS }, (_, c) => ((c * 3 + r * 5) % 4 === 0 ? "m_tile_54" : "m_tile_5"))
  );
  const overlay = Array.from({ length: SB_ROWS }, () => Array(SB_COLS).fill(null));
  const walkable = Array.from({ length: SB_ROWS }, () => Array(SB_COLS).fill(true));
  const terrainWalkable = Array.from({ length: SB_ROWS }, () => Array(SB_COLS).fill(true));

  // Dirt courtyard approach outside south tavern facade
  const yardStart = hasSouthFacade ? 15 : 13;
  for (let r = yardStart; r < SB_ROWS; r++) {
    for (let c = 2; c <= 15; c++) {
      ground[r][c] = ((c * 7 + r * 13) % 5 === 0) ? "m_tile_72" : "m_tile_3";
    }
  }

  return {
    cols: SB_COLS,
    rows: SB_ROWS,
    tileSize: TILE_SIZE,
    ground,
    overlay,
    walkable,
    terrainWalkable,
    walkOverrides: {},
    props: [],
    isSandbox: true,
    disablePropCollisions,
    buildingZones: [{ x1: 2, y1: 1, x2: 15, y2: hasSouthFacade ? 14 : 12 }],
    ambientCenter: { x: 9.0 * TILE_SIZE, y: 7.5 * TILE_SIZE, r: 360 },
    gratePos: { col: 13.5, row: 5.5 },
  };
}

/**
 * ITERATION 1 — BASELINE (Legacy Tile-Only Collision)
 * Reproduces our initial tavern room WITHOUT pixel prop colliders so we can observe & count
 * exact table-clipping, plant walk-throughs, and flat side-wall issues live!
 */
export function buildPresetIter1Legacy() {
  const map = createBlankSandboxMap(true); // Legacy coarse 64px tile collision only!
  const rb = new RoomBuilder(map);

  // Plain rectangular shell (14x12 total: cols 2..15, rows 1..12; interior cols 3..14, rows 4..11)
  const room = rb.shell("c", {
    id: "tavern_iter1",
    x1: 2, y1: 1, x2: 15, y2: 12,
    southDoors: [8, 9],
    northDoors: [8, 9],
    pillarCols: [4, 13],
  });

  rb.rug(8, 5, 9, 10);
  rb.rug(4, 9, 6, 11);
  rb.rug(11, 9, 13, 11);

  // North wall decor
  rb.prop("c_wtorch_1", 3.5, 3.44);
  rb.prop("c_wtorch_1", 14.5, 3.44);
  rb.prop("c_flag_2", 5.22, 3.48);
  rb.prop("c_window_3", 6.30, 3.74);
  rb.prop("c_flag_1", 7.52, 3.42);
  rb.prop("c_flag_1", 10.48, 3.42);
  rb.prop("c_window_3", 11.70, 3.74);
  rb.prop("c_flag_2", 12.78, 3.48);
  rb.prop("c_bigdoor_1", 9.0, 4.26, { id: "tavern_door" });

  // Colonnade
  rb.columnWithPlant(7.58, 6.2);
  rb.columnWithPlant(10.42, 6.2);
  rb.columnWithPlant(7.58, 10.3);
  rb.columnWithPlant(10.42, 10.3);

  // West bar + barrels (notice legacy solidTiles only blocked single coarse tiles!)
  rb.barrelPair(3.46, 4.95, "c_barrel_1", "c_barrel_3", { id: "ale_keg" });
  rb.diningSet({
    id: "bar",
    cx: 4.85, cy: 6.1,
    stools: [{ dx: 1.07, dy: -0.15, face: "left" }, { dx: 1.07, dy: 0.65, face: "left" }],
    candle: { dx: -18, dy: -74 },
    dishes: [
      { key: "c_plate_2", dx: 18, dy: -68 },
      { key: "c_glass_2", dx: -22, dy: -46 },
      { key: "c_glass_2", dx: 16, dy: -44 },
    ],
  });
  rb.prop("c_cand_1", 3.58, 8.6);
  rb.crateCluster(3.44, 10.5, [[0, 0], [0.24, 0.78]]);

  // SW & SE Dining tables
  rb.diningSet({ id: "sw", cx: 5.5, cy: 10.5, stools: [{ dx: -1.05, dy: 0.05 }, { dx: 1.05, dy: -0.25 }] });
  rb.diningSet({
    id: "se", cx: 12.5, cy: 10.5,
    stools: [{ dx: -1.05, dy: -0.25 }, { dx: 0.02, dy: -0.82 }, { dx: 1.05, dy: 0.05 }],
  });

  // East cellar corner
  rb.grateWithLever({ grateCol: 13, grateRow: 5, leverCol: 12.45, leverRow: 5.72, leverOverrides: { id: "cellar_lever" } });
  rb.chestFlush(14.36, 4, "c_chest_closed", { id: "baron_chest" });
  rb.prop("c_cand_1", 14.42, 8.2);
  rb.barrelPair(14.52, 10.4, "c_barrel_1", "c_barrel_2", {}, -0.20, 0.74);

  recomputeWalkable(map);
  const waypoints = {
    bar_behind: { col: 3.55, row: 6.4 },
    bar_patron1: { col: 6.15, row: 5.9 },
    bar_patron2: { col: 6.15, row: 6.9 },
    north_door: { col: 9.0, row: 4.8 },
    rug_center: { col: 9.0, row: 7.8 },
    sw_left: { col: 4.3, row: 10.5 },
    sw_right: { col: 6.65, row: 10.2 },
    se_left: { col: 11.35, row: 10.2 },
    se_north: { col: 12.5, row: 9.5 },
    cellar_lever: { col: 11.55, row: 5.6 },
    cellar_chest: { col: 14.2, row: 5.65 },
    door_inside: { col: 9.0, row: 11.15 },
    door_outside: { col: 9.0, row: 13.4 },
  };
  return { map, room, waypoints, label: "Iter 1 · Legacy (Tile-Only Collisions)" };
}

/**
 * ITERATION 2 — ARCHITECTURAL UPGRADE (Stepped Side-Wall Alcoves + Pixel Colliders + Back-Bar Shelf)
 * Applies Reference Image 1's stepped side-wall buttresses (T78/T79 + T4/T1 + draped Crown Banners!)
 * AND Reference Image 2's wide flush bookshelf behind the bar, PLUS pixel-space prop colliders & 32px A*!
 */
export function buildPresetIter2Alcoves() {
  const map = createBlankSandboxMap(false);
  const rb = new RoomBuilder(map);

  // Room cols 2..15, rows 1..12 (interior cols 3..14 = 12 wide, rows 4..11 = 8 deep!)
  // Stepped side-wall buttresses at row 7 on BOTH left & right walls (just like Reference Image 1!)
  const room = rb.shell("c", {
    id: "tavern_iter2",
    x1: 2, y1: 1, x2: 15, y2: 12,
    southDoors: [8, 9],
    northDoors: [8, 9],
    pillarCols: [4, 13],
    leftButtressRows: [7],
    rightButtressRows: [7],
  });
  map.gratePos = { col: 13.5, row: 5.5 };

  // Central crimson runner rug from North Big Door to South Stone Steps
  rb.rug(8, 5, 9, 10);

  // North Wall: corner arched flame niches, pillars [4, 13], Gothic windows + banners, recessed Big Door
  rb.prop("c_wtorch_1", 3.5, 3.44);
  rb.prop("c_wtorch_1", 14.5, 3.44);
  rb.prop("c_flag_2", 5.22, 3.48);
  rb.prop("c_window_3", 6.30, 3.74);
  rb.prop("c_flag_1", 7.52, 3.42);
  rb.prop("c_flag_1", 10.48, 3.42);
  rb.prop("c_window_3", 11.70, 3.74);
  rb.prop("c_flag_2", 12.78, 3.48);
  rb.prop("c_bigdoor_1", 9.0, 4.26, { id: "tavern_door" });

  // Signature Reference Image 1 Side-Wall Buttress Crown Banners (draped right down the row 8..9 brick buttresses!)
  rb.prop("c_flag_2", 3.50, 9.48);
  rb.prop("c_flag_2", 14.50, 9.48);

  // Tall Golden Floor Candelabras standing directly ABOVE the side-wall buttresses (EXACT Ref Image 1 rhythm!)
  rb.prop("c_cand_1", 3.52, 7.12);
  rb.prop("c_cand_1", 14.48, 7.12);

  // Grand Colonnade (4 marble columns + potted leafy plants flanking central runner rug)
  rb.columnWithPlant(7.55, 6.25);
  rb.columnWithPlant(10.45, 6.25);
  rb.columnWithPlant(7.55, 10.35);
  rb.columnWithPlant(10.45, 10.35);

  // NW Corner: Overlapping ale barrels + tavern bar counter tucked cleanly in the upper-west bay (rows 4..6)
  rb.barrelPair(3.48, 4.88, "c_barrel_1", "c_barrel_3", { id: "ale_keg" }, 0.42, 0.34);
  const barX = 5.45 * TILE_SIZE;
  const barY = 6.25 * TILE_SIZE;
  rb.prop("c_chair", 6.52, 5.52);
  rb.prop("c_chair", 6.52, 6.25);
  rb.prop("c_table", 5.45, 6.25, { w: 96, h: 102 });
  rb.tableItem(barX, barY, -16, -74, "c_tcand_1");
  rb.tableItem(barX, barY, 20, -68, "c_plate_2");
  rb.tableItem(barX, barY, -22, -48, "c_glass_2");
  rb.tableItem(barX, barY, 18, -44, "c_glass_2");

  // SW Bay (below left buttress): Staggered 3-Crate Cluster + Framed 3x3 Dining Table!
  rb.crateCluster(3.46, 10.75, [[0, 0], [0.02, 0.78], [0.46, 0.76]]);
  rb.diningSet({
    id: "sw",
    cx: 5.55, cy: 10.42,
    rug: { x1: 4, y1: 9, x2: 6, y2: 11 },
    stools: [{ dx: -1.02, dy: 0.12, face: "right" }, { dx: 1.02, dy: -0.20, face: "left" }],
    candle: { dx: -2, dy: -74 },
    dishes: [
      { key: "c_plate_2", dx: 22, dy: -66 },
      { key: "c_glass_2", dx: -24, dy: -50 },
      { key: "c_glass_1", dx: 18, dy: -44 },
    ],
  });

  // NE Bay (above right buttress): Flush Baron's Chest + Cellar Grate & Lever
  rb.chestFlush(14.36, 4, "c_chest_closed", { id: "baron_chest" });
  rb.grateWithLever({
    grateCol: 13, grateRow: 5,
    leverCol: 12.22, leverRow: 5.74,
    leverOverrides: { id: "cellar_lever" },
  });

  // SE Bay (below right buttress): Framed 3x3 Heroes Table + Overlapping Corner Barrels
  rb.diningSet({
    id: "se",
    cx: 12.45, cy: 10.42,
    rug: { x1: 11, y1: 9, x2: 13, y2: 11 },
    stools: [
      { dx: -1.02, dy: -0.18, face: "right" },
      { dx: 0.0, dy: -0.84, face: "down" },
      { dx: 1.02, dy: 0.10, face: "left" },
    ],
    candle: { dx: 2, dy: -52 },
    dishes: [
      { key: "c_plate_2", dx: 0, dy: -76 },
      { key: "c_plate_1", dx: -22, dy: -56 },
      { key: "c_glass_1", dx: -24, dy: -74 },
      { key: "c_glass_2", dx: 24, dy: -72 },
    ],
  });
  rb.barrelPair(14.52, 10.65, "c_barrel_1", "c_barrel_2", {}, -0.22, 0.74);

  recomputeWalkable(map);
  const waypoints = {
    bar_behind: { col: 4.35, row: 6.15 },
    bar_patron1: { col: 6.58, row: 5.45 },
    bar_patron2: { col: 6.58, row: 6.42 },
    north_door: { col: 9.0, row: 4.72 },
    rug_center: { col: 9.0, row: 7.9 },
    aisle_west: { col: 6.2, row: 8.1 },
    aisle_east: { col: 11.8, row: 8.1 },
    sw_left: { col: 4.45, row: 10.52 },
    sw_right: { col: 6.62, row: 10.22 },
    se_left: { col: 11.38, row: 10.22 },
    se_north: { col: 12.45, row: 9.48 },
    cellar_lever: { col: 11.35, row: 5.75 },
    cellar_chest: { col: 14.15, row: 5.55 },
    door_inside: { col: 9.0, row: 11.25 },
    door_outside: { col: 9.0, row: 13.4 },
  };
  return { map, room, waypoints, label: "Iter 2 · Stepped Alcoves + Pixel Colliders" };
}

/**
 * ITERATION 3 — FINAL POLISHED TAVERN (Refined after visual + stress-test critique of Iter 2!)
 */
export function buildPresetIter3Final() {
  // Refined version with 2-row 3D Exterior South Facade + Recessed Entry Portal + Stepped Alcoves!
  const map = createBlankSandboxMap(false, true);
  const rb = new RoomBuilder(map);

  const room = rb.shell("c", {
    id: "tavern_iter3",
    x1: 2, y1: 1, x2: 15, y2: 12,
    southDoors: [8, 9],
    pillarCols: [4, 13],
    leftButtressRows: [7],
    rightButtressRows: [7],
    southFacade: true,
    facadePillarCols: [4, 13],
  });
  map.gratePos = { col: 13.5, row: 5.5 };

  // Central grand runner rug
  rb.rug(8, 5, 9, 10);

  // Solid North Back Wall: corner flame niches, wall pillars [4, 13], Gothic windows + banners, flush Wide Bookshelf!
  rb.prop("c_wtorch_1", 3.5, 3.44);
  rb.prop("c_wtorch_1", 14.5, 3.44);
  rb.prop("c_flag_2", 5.15, 3.48);
  rb.prop("c_window_3", 6.25, 3.74);
  rb.prop("c_flag_1", 7.40, 3.42);
  rb.bookshelf(2, 9.0, 4);
  rb.prop("c_flag_1", 10.60, 3.42);
  rb.prop("c_window_3", 11.75, 3.74);
  rb.prop("c_flag_2", 12.85, 3.48);

  // Stepped side-wall buttress Crown Banners + Golden Floor Candelabras resting cleanly ABOVE the buttress cap!
  rb.prop("c_flag_2", 3.50, 9.48);
  rb.prop("c_flag_2", 14.50, 9.48);
  rb.prop("c_cand_1", 3.54, 6.84);
  rb.prop("c_cand_1", 14.46, 6.84);

  // Grand Colonnade (4 marble columns + potted leafy plants flanking central runner rug, wide east-west cross aisle!)
  rb.columnWithPlant(7.52, 6.14);
  rb.columnWithPlant(10.48, 6.14);
  rb.columnWithPlant(7.52, 10.35);
  rb.columnWithPlant(10.48, 10.35);

  // NW Bar Bay: Overlapping reserve kegs + richly dressed Bar Counter!
  rb.barrelPair(3.48, 4.86, "c_barrel_1", "c_barrel_3", { id: "ale_keg" }, 0.44, 0.34);
  const barX = 5.42 * TILE_SIZE;
  const barY = 6.26 * TILE_SIZE;
  rb.prop("c_chair", 6.50, 5.46);
  rb.prop("c_chair", 6.50, 6.24);
  rb.prop("c_table", 5.42, 6.26, { w: 96, h: 102 });
  rb.tableItem(barX, barY, -16, -74, "c_tcand_1");
  rb.tableItem(barX, barY, 20, -68, "c_plate_2");
  rb.tableItem(barX, barY, -24, -48, "c_glass_2");
  rb.tableItem(barX, barY, 2, -44, "c_glass_2");
  rb.tableItem(barX, barY, 24, -48, "c_glass_1");

  // SW Alcove: 3-Crate Pyramid Stack (clean 16px breathing room to SW stool!) + 3x3 Framed Dining Set
  rb.prop("c_crate", 3.44, 10.74, { w: 56, h: 64 });
  rb.prop("c_crate", 3.46, 11.58, { w: 56, h: 64 });
  rb.prop("c_crate", 3.74, 11.42, { w: 56, h: 64 });
  rb.diningSet({
    id: "sw",
    cx: 5.62, cy: 10.40,
    rug: { x1: 4, y1: 9, x2: 6, y2: 11 },
    stools: [{ dx: -1.00, dy: 0.14, face: "right" }, { dx: 1.00, dy: -0.22, face: "left" }],
    candle: { dx: -2, dy: -74 },
    dishes: [
      { key: "c_plate_2", dx: 22, dy: -66 },
      { key: "c_glass_2", dx: -24, dy: -50 },
      { key: "c_glass_1", dx: 18, dy: -44 },
    ],
  });

  // NE Cellar Bay: Flush Baron's Cask + Single Iron Grate right beside Iron Lever + glinting silver cellar key
  rb.chestFlush(14.36, 4, "c_chest_closed", { id: "baron_chest" });
  rb.prop("c_key_2", 13.84, 4.92);
  rb.grateWithLever({
    grateCol: 13, grateRow: 5,
    leverCol: 12.16, leverRow: 5.76,
    leverOverrides: { id: "cellar_lever" },
  });

  // SE Alcove: 3x3 Framed Heroes Dining Set + Overlapping Corner Barrels
  rb.diningSet({
    id: "se",
    cx: 12.38, cy: 10.40,
    rug: { x1: 11, y1: 9, x2: 13, y2: 11 },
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
  rb.barrelPair(14.52, 10.68, "c_barrel_1", "c_barrel_2", {}, -0.22, 0.74);

  // 3D Exterior South Facade Decor (rows 13..14 bricks & frieze!) + Front Arched Double Doors!
  rb.prop("c_wtorch_1", 3.15, 14.44);
  rb.prop("c_wtorch_1", 14.85, 14.44);
  rb.prop("c_window_3", 5.85, 14.72);
  rb.prop("c_window_3", 12.15, 14.72);
  rb.prop("c_flag_1", 7.38, 14.40);
  rb.prop("c_flag_1", 10.62, 14.40);
  rb.frontDoor("big", 9.0, 12, { id: "tavern_door" });
  // Courtyard base props: potted plants nestled directly at exterior facade pillars, barrel & crate at corners!
  rb.prop("c_barrel_1", 3.15, 15.36, { w: 54, h: 68 });
  rb.prop("c_pot_3", 4.50, 15.42, { w: 44, h: 90 });
  rb.prop("c_pot_3", 13.50, 15.42, { w: 44, h: 90 });
  rb.prop("c_crate", 14.85, 15.36, { w: 60, h: 68 });

  recomputeWalkable(map);
  const waypoints = {
    bar_behind: { col: 4.35, row: 6.10 },
    bar_patron1: { col: 6.56, row: 5.45 },
    bar_patron2: { col: 6.56, row: 6.38 },
    north_door: { col: 9.0, row: 4.72 },
    rug_center: { col: 9.0, row: 7.95 },
    aisle_west: { col: 5.95, row: 8.15 },
    aisle_east: { col: 12.05, row: 8.15 },
    sw_left: { col: 4.56, row: 10.55 },
    sw_right: { col: 6.62, row: 10.22 },
    se_left: { col: 11.38, row: 10.22 },
    se_north: { col: 12.38, row: 9.48 },
    cellar_lever: { col: 11.28, row: 5.75 },
    cellar_chest: { col: 14.08, row: 5.65 },
    door_inside: { col: 9.0, row: 11.25 },
    door_outside: { col: 9.0, row: 15.7 },
  };
  return { map, room, waypoints, label: "Iter 3 · Final Polished Tavern" };
}

const PRESETS = {
  iter1_legacy: buildPresetIter1Legacy,
  iter2_alcoves: buildPresetIter2Alcoves,
  iter3_final: buildPresetIter3Final,
};

const SANDBOX_NPC_IDS = ["maren", "king", "rowan", "lyra", "bram", "alden"];
const LIGHTING_PRESETS = {
  day:   { r: 24, g: 22, b: 36, alpha: 0.04, nightness: 0.12 },
  dusk:  { r: 48, g: 28, b: 56, alpha: 0.24, nightness: 0.42 },
  night: { r: 12, g: 16, b: 40, alpha: 0.56, nightness: 0.88 },
};

class TavernSandboxApp {
  constructor() {
    this.canvas = document.getElementById("sandboxCanvas");
    this.assets = new AssetStore();
    this.simSpeed = 1;
    this.lightingMode = "day";
    this.presetId = "iter2_alcoves";
    this.selectedChar = null;
    this.camera = { x: 9 * TILE_SIZE, y: 7.2 * TILE_SIZE, zoom: 1.05, targetX: 9 * TILE_SIZE, targetY: 7.2 * TILE_SIZE, targetZoom: 1.05 };
    this.debug = { grid: false, walkable: false, colliders: true, sortLines: false, chars: true, waypoints: false };
    this.metrics = { frames: 0, propClips: 0, underTableClips: 0 };
    this.keys = new Set();
    this.panning = false;
    this.panLast = { x: 0, y: 0 };
    this.chars = [];
  }

  async init() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("preset") && PRESETS[params.get("preset")]) this.presetId = params.get("preset");
    if (params.get("light") && LIGHTING_PRESETS[params.get("light")]) this.lightingMode = params.get("light");
    if (params.get("speed") !== null) this.simSpeed = Number(params.get("speed"));
    if (params.get("debug") === "0") {
      this.debug.colliders = false;
      this.debug.chars = false;
    }
    if (params.get("walk") === "1") this.debug.walkable = true;
    if (params.get("sort") === "1") this.debug.sortLines = true;
    if (params.get("grid") === "1") this.debug.grid = true;
    if (params.get("ui") === "0") document.getElementById("sbPanel")?.classList.add("collapsed");

    await this.assets.loadAll();
    this._loadPreset(this.presetId);
    this._bindUI();
    this._resize();
    window.addEventListener("resize", () => this._resize());
    this._lastFrame = performance.now();
    window.__sandbox = this;
    requestAnimationFrame((t) => this._loop(t));
  }

  _loadPreset(id) {
    this.presetId = id;
    const built = PRESETS[id]();
    this.map = built.map;
    this.room = built.room;
    this.waypoints = built.waypoints;

    if (!this.renderer) {
      this.renderer = new TownRenderer(this.canvas, this.map, this.assets);
    } else {
      this.renderer.setMap(this.map);
    }

    // Spawn 6 lively Tavern NPCs cleanly at distinct starting waypoints
    const startKeys = ["bar_behind", "north_door", "rug_center", "sw_right", "cellar_chest", "cellar_lever"];
    this.chars = SANDBOX_NPC_IDS.map((cid, idx) => {
      const def = CHARACTER_DEFS.find((d) => d.id === cid) || CHARACTER_DEFS[idx];
      const ch = new Character({ ...def, startsHidden: false });
      const wp = this.waypoints[startKeys[idx]] || this.waypoints.rug_center;
      ch.x = wp.col * TILE_SIZE;
      ch.y = wp.row * TILE_SIZE;
      ch.scripted = true; // Driven by our active sandbox stress-test walker!
      ch.visible = true;
      ch._sbTimer = 0.4 + idx * 0.35;
      return ch;
    });
    this.selectedChar = this.chars[1]; // King Aldric selected by default!

    this._resetMetrics();
    this._runValidator();
    this._syncUI();
  }

  _resetMetrics() {
    this.metrics = { frames: 0, propClips: 0, underTableClips: 0 };
  }

  _runValidator() {
    this.qaReport = validateRoom(this.map, this.room, this.waypoints, findTilePath);
    const el = document.getElementById("qaList");
    const walkEl = document.getElementById("mWalkPct");
    if (walkEl) {
      walkEl.textContent = `${this.qaReport.stats.walkablePercent}%`;
      walkEl.className = `metric-val ${this.qaReport.stats.walkablePercent >= 50 ? "ok" : "warn"}`;
    }
    if (!el) return;
    const lines = [];
    if (this.qaReport.ok && this.qaReport.warnings.length === 0) {
      lines.push(`<div class="qa-ok">✓ PASS · ${this.qaReport.stats.checkedWaypoints} waypoints OK · ${this.qaReport.stats.solidPropCount} colliders</div>`);
    }
    for (const e of this.qaReport.errors) lines.push(`<div class="qa-err">✗ ${e}</div>`);
    for (const w of this.qaReport.warnings) lines.push(`<div class="qa-warn">⚠ ${w}</div>`);
    el.innerHTML = lines.join("");
  }

  _bindUI() {
    document.getElementById("collapseBtn")?.addEventListener("click", (e) => {
      const p = document.getElementById("sbPanel");
      p.classList.toggle("collapsed");
      e.target.textContent = p.classList.contains("collapsed") ? "Show" : "Hide";
    });

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => this._loadPreset(btn.dataset.preset));
    });

    document.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.simSpeed = Number(btn.dataset.speed);
        this._syncUI();
      });
    });

    document.querySelectorAll("[data-light]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.lightingMode = btn.dataset.light;
        this._syncUI();
      });
    });

    document.getElementById("togglePhysicsBtn")?.addEventListener("click", () => {
      this.map.disablePropCollisions = !this.map.disablePropCollisions;
      this._resetMetrics();
      this._runValidator();
      this._syncUI();
    });

    document.getElementById("resetMetricsBtn")?.addEventListener("click", () => this._resetMetrics());

    const bindChk = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.checked = Boolean(this.debug[key]);
      el.addEventListener("change", () => { this.debug[key] = el.checked; });
    };
    bindChk("chkColliders", "colliders");
    bindChk("chkChars", "chars");
    bindChk("chkSort", "sortLines");
    bindChk("chkWalk", "walkable");
    bindChk("chkGrid", "grid");
    bindChk("chkWps", "waypoints");

    // Canvas interaction: left-click walks selected NPC to exact world pixel; right-drag pans; scroll zooms
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    this.canvas.addEventListener("mousedown", (e) => {
      if (e.button === 2 || e.button === 1) {
        this.panning = true;
        this.panLast = { x: e.clientX, y: e.clientY };
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const wx = this.camera.x + (e.clientX - rect.left - rect.width / 2) / this.camera.zoom;
      const wy = this.camera.y + (e.clientY - rect.top - rect.height / 2) / this.camera.zoom;
      // Check if clicking an NPC first
      const hitChar = this.chars.find((c) => Math.hypot(c.x - wx, c.y - 24 - wy) < 28);
      if (hitChar) {
        this.selectedChar = hitChar;
        this._syncUI();
        return;
      }
      if (this.selectedChar) {
        this.selectedChar.moveToWaypoint(this.map, { col: wx / TILE_SIZE, row: wy / TILE_SIZE }, 1.15, "Walking to test point");
        this.selectedChar._sbTimer = 5.5;
      }
    });
    window.addEventListener("mousemove", (e) => {
      if (!this.panning) return;
      this.camera.targetX -= (e.clientX - this.panLast.x) / this.camera.zoom;
      this.camera.targetY -= (e.clientY - this.panLast.y) / this.camera.zoom;
      this.panLast = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener("mouseup", () => { this.panning = false; });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      this.camera.targetZoom = Math.max(0.55, Math.min(2.4, this.camera.targetZoom * factor));
    }, { passive: false });

    window.addEventListener("keydown", (e) => this.keys.add(e.key.toLowerCase()));
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
  }

  _syncUI() {
    document.querySelectorAll("[data-preset]").forEach((b) => b.classList.toggle("active", b.dataset.preset === this.presetId));
    document.querySelectorAll("[data-speed]").forEach((b) => b.classList.toggle("active", Number(b.dataset.speed) === this.simSpeed));
    document.querySelectorAll("[data-light]").forEach((b) => b.classList.toggle("active", b.dataset.light === this.lightingMode));

    const physBtn = document.getElementById("togglePhysicsBtn");
    if (physBtn) {
      const on = !this.map.disablePropCollisions;
      physBtn.textContent = `Pixel Colliders: ${on ? "ON" : "OFF (Legacy)"}`;
      physBtn.classList.toggle("active", on);
    }

    const npcRow = document.getElementById("npcBtns");
    if (npcRow) {
      npcRow.innerHTML = "";
      for (const ch of this.chars) {
        const btn = document.createElement("button");
        btn.className = `sb-btn${this.selectedChar === ch ? " active" : ""}`;
        btn.textContent = ch.name.split(" ")[0];
        btn.addEventListener("click", () => {
          this.selectedChar = ch;
          this._syncUI();
        });
        npcRow.appendChild(btn);
      }
    }
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    const fitZoom = Math.min((window.innerWidth - 40) / (SB_COLS * TILE_SIZE), (window.innerHeight - 40) / (SB_ROWS * TILE_SIZE));
    this.camera.targetZoom = Math.max(0.85, Math.min(1.18, fitZoom * 1.12));
    this.camera.zoom = this.camera.targetZoom;
  }

  _tickSandboxTraffic(dt) {
    const wpList = Object.values(this.waypoints);
    for (const ch of this.chars) {
      if (ch.path.length > 0) continue;
      ch._sbTimer -= dt;
      if (ch._sbTimer <= 0) {
        // Deliberately pick cross-room destinations & seats so NPCs stress-test tables, columns, stools, and bar!
        const nextWp = wpList[Math.floor(Math.random() * wpList.length)];
        // Add subtle organic jitter (exactly like live gameplay & Mind Engine fidgets!)
        const jitterCol = nextWp.col + (Math.random() - 0.5) * 0.55;
        const jitterRow = nextWp.row + (Math.random() - 0.5) * 0.55;
        ch.moveToWaypoint(this.map, { col: jitterCol, row: jitterRow }, 1.05, "Stress-testing room layout");
        ch._sbTimer = 1.0 + Math.random() * 1.8;
      }
    }
  }

  /** Programmatic headless stress test (runs N frames synchronously and returns exact clip counts!). */
  runStressTest(steps = 900, dt = 1 / 30) {
    this._resetMetrics();
    for (let i = 0; i < steps; i++) {
      this._tickSandboxTraffic(dt);
      for (const ch of this.chars) ch.update(dt, this.map, this.assets, this.chars);
      resolveCharacterSeparation(this.chars, this.map, dt);
      const v = auditCharacterPropOverlaps(this.chars, this.map, 2.5);
      this.metrics.frames++;
      this.metrics.propClips += v.length;
      this.metrics.underTableClips += v.filter((x) => x.underProp && x.propKey === "c_table").length;
    }
    this._updateMetricDom();
    return { ...this.metrics, qa: this.qaReport };
  }

  _updateMetricDom() {
    const fEl = document.getElementById("mFrames");
    const cEl = document.getElementById("mClips");
    const uEl = document.getElementById("mUnder");
    if (fEl) fEl.textContent = String(this.metrics.frames);
    if (cEl) {
      cEl.textContent = String(this.metrics.propClips);
      cEl.className = `metric-val ${this.metrics.propClips === 0 ? "ok" : "bad"}`;
    }
    if (uEl) {
      uEl.textContent = String(this.metrics.underTableClips);
      uEl.className = `metric-val ${this.metrics.underTableClips === 0 ? "ok" : "bad"}`;
    }
  }

  _loop(now) {
    const rawDt = Math.min(0.05, (now - this._lastFrame) / 1000);
    this._lastFrame = now;
    const simDt = rawDt * this.simSpeed;

    const panSpeed = (420 / this.camera.zoom) * rawDt;
    if (this.keys.has("w") || this.keys.has("arrowup")) this.camera.targetY -= panSpeed;
    if (this.keys.has("s") || this.keys.has("arrowdown")) this.camera.targetY += panSpeed;
    if (this.keys.has("a") || this.keys.has("arrowleft")) this.camera.targetX -= panSpeed;
    if (this.keys.has("d") || this.keys.has("arrowright")) this.camera.targetX += panSpeed;

    const lerp = 1 - Math.exp(-9.5 * rawDt);
    this.camera.x += (this.camera.targetX - this.camera.x) * lerp;
    this.camera.y += (this.camera.targetY - this.camera.y) * lerp;
    this.camera.zoom += (this.camera.targetZoom - this.camera.zoom) * lerp;

    if (simDt > 0) {
      this._tickSandboxTraffic(simDt);
      for (const ch of this.chars) {
        ch.update(simDt, this.map, this.assets, this.chars);
      }
      resolveCharacterSeparation(this.chars, this.map, simDt);
      updateAutoDoors(this.map, this.chars);
      this.renderer.updateAmbient(simDt);

      const violations = auditCharacterPropOverlaps(this.chars, this.map, 2.5);
      this.metrics.frames++;
      this.metrics.propClips += violations.length;
      this.metrics.underTableClips += violations.filter((x) => x.underProp && x.propKey === "c_table").length;
      if (this.metrics.frames % 8 === 0) this._updateMetricDom();
    }

    this.renderer.render(this.camera, {
      chars: this.chars,
      director: { actIndex: 0, vfxList: [], projectiles: [], particles: [], floatingTexts: [] },
      selectedChar: this.selectedChar,
      lighting: LIGHTING_PRESETS[this.lightingMode],
      debug: this.debug,
      waypoints: this.waypoints,
    });

    requestAnimationFrame((t) => this._loop(t));
  }
}

if (typeof document !== "undefined") {
  new TavernSandboxApp().init();
}
