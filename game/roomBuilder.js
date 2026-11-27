// Oakhaven Room Builder & Architectural Validator
// Reusable smart helpers for crafting Castle & Dungeon cutaway interiors at native 1/4 pack scale
// with exact wall trim joins, pillar crowns/bases, stepped side alcoves, framed rugs, and QA checks.

import {
  TILE_SIZE,
  getPropCollider,
  isPointClear,
  isTerrainTileWalkable,
  circleIntersectsBox,
} from "./collision.js";

/**
 * Authoritative 1/4-scale Castle & Dungeon prop catalog (all 256px tiles -> 64px TILE_SIZE).
 * Every size matches measured native PNG dimensions divided by 4.
 */
export const PROP_CATALOG = {
  // Furniture & Seating
  c_table:       { w: 96,  h: 102, layer: "prop",  solid: true,  note: "Dining / bar table; tabletop is top 66%, legs bottom 34%" },
  c_chair:       { w: 49,  h: 48,  layer: "floor", solid: false, note: "Wooden stool; floor layer so feet & tables sort cleanly" },
  c_bookshelf_1: { w: 114, h: 162, layer: "prop",  solid: true,  sortOffset: -14, note: "Tall narrow bookshelf; place flush from top cornice to floorRow+0.46" },
  c_bookshelf_2: { w: 151, h: 134, layer: "prop",  solid: true,  sortOffset: -14, note: "Wide low bookshelf; place flush on floorRow+0.26 between pillars" },
  c_pillar:      { w: 38,  h: 151, layer: "prop",  solid: true,  note: "Freestanding marble column; pair with c_pot_3 at y + 0.36" },

  // Containers & Clutter
  c_barrel_1:    { w: 58,  h: 74,  layer: "prop",  solid: true,  note: "Closed oak barrel" },
  c_barrel_2:    { w: 58,  h: 74,  layer: "prop",  solid: true,  note: "Open empty barrel" },
  c_barrel_3:    { w: 58,  h: 74,  layer: "prop",  solid: true,  note: "Open barrel filled with liquid (ale / quench water)" },
  d_barrel_1:    { w: 58,  h: 74,  layer: "prop",  solid: true,  note: "Dark iron-banded dungeon barrel (closed)" },
  d_barrel_2:    { w: 58,  h: 74,  layer: "prop",  solid: true,  note: "Dark iron-banded dungeon barrel (open empty)" },
  d_barrel_3:    { w: 58,  h: 74,  layer: "prop",  solid: true,  note: "Dark iron-banded dungeon barrel (water/ale filled)" },
  c_crate:       { w: 66,  h: 76,  layer: "prop",  solid: true,  note: "Wooden crate; stagger pairs/triplets by 0.22–0.38 tiles" },
  d_crate:       { w: 66,  h: 76,  layer: "prop",  solid: true,  note: "Dark dungeon wooden crate" },
  c_chest_closed:{ w: 76,  h: 61,  layer: "prop",  solid: true,  note: "Closed gilded chest; sit flush on wall-to-floor seam (floorRow+0.76)" },
  c_chest_full2: { w: 76,  h: 61,  layer: "prop",  solid: true,  note: "Open treasure chest full of gold" },
  c_pot_1:       { w: 45,  h: 60,  layer: "prop",  solid: true,  note: "Cracked empty terracotta pot" },
  c_pot_2:       { w: 45,  h: 60,  layer: "prop",  solid: true,  note: "Water-filled terracotta pot" },
  c_pot_3:       { w: 45,  h: 92,  layer: "prop",  solid: true,  note: "Potted leafy plant; place at pillar bases or room corners" },
  d_pot_1:       { w: 45,  h: 61,  layer: "prop",  solid: true,  note: "Cracked dark slate/iron dungeon pot" },
  d_pot_2:       { w: 45,  h: 61,  layer: "prop",  solid: true,  note: "Water-filled dark slate quench pot" },
  d_window:      { w: 41,  h: 75,  layer: "wall",  solid: false, note: "Dark arched dungeon wall slit window" },
  d_skel_1:      { w: 57,  h: 47,  layer: "floor", solid: false, note: "Dungeon skull & crossbones floor decal" },
  d_skel_2:      { w: 54,  h: 37,  layer: "floor", solid: false, note: "Dungeon scattered bones floor decal" },

  // Lighting
  c_wtorch_1:    { w: 42,  h: 75,  layer: "wall",  solid: false, animKeys: ["c_wtorch_1","c_wtorch_2","c_wtorch_3","c_wtorch_4"], animFps: 8, glow: { radius: 180, color: "255, 168, 76", intensity: 0.48 } },
  d_wtorch_1:    { w: 42,  h: 75,  layer: "wall",  solid: false, animKeys: ["d_wtorch_1","d_wtorch_2","d_wtorch_3","d_wtorch_4"], animFps: 8, glow: { radius: 155, color: "255, 130, 50", intensity: 0.48 } },
  c_torch_1:     { w: 58,  h: 55,  layer: "wall",  solid: false, animKeys: ["c_torch_1","c_torch_2","c_torch_3","c_torch_4"], animFps: 8, glow: { radius: 150, color: "255, 174, 84", intensity: 0.44 } },
  d_torch_1:     { w: 58,  h: 55,  layer: "wall",  solid: false, animKeys: ["d_torch_1","d_torch_2","d_torch_3","d_torch_4"], animFps: 8, glow: { radius: 145, color: "255, 136, 54", intensity: 0.45 } },
  c_cand_1:      { w: 90,  h: 118, layer: "prop",  solid: true,  animKeys: ["c_cand_1","c_cand_2","c_cand_3"], animFps: 7, glow: { radius: 180, color: "255, 186, 86", intensity: 0.50 } },
  c_tcand_1:     { w: 30,  h: 29,  layer: "prop",  solid: false, animKeys: ["c_tcand_1","c_tcand_2","c_tcand_3"], animFps: 8, glow: { radius: 122, color: "255, 192, 94", intensity: 0.44 } },

  // Wall Decor & Doors
  c_window_1:    { w: 40,  h: 81,  layer: "wall",  solid: false },
  c_window_2:    { w: 40,  h: 81,  layer: "wall",  solid: false },
  c_window_3:    { w: 92,  h: 97,  layer: "wall",  solid: false, note: "Gothic window with white carved sill; rest sill at y1+2.74" },
  c_flag_1:      { w: 46,  h: 67,  layer: "wall",  solid: false, note: "Fleur-de-lis banner on gold crossbar" },
  c_flag_2:      { w: 44,  h: 97,  layer: "wall",  solid: false, note: "Tall crimson crown banner; drape from y1+0.97 down to y1+2.48" },
  d_banner_1:    { w: 46,  h: 67,  layer: "wall",  solid: false },
  d_banner_2:    { w: 44,  h: 97,  layer: "wall",  solid: false },
  c_bigdoor_1:   { w: 128, h: 169, layer: "prop",  solid: false, sortOffset: -120, note: "2-tile-wide recessed north arched double door" },
  c_door_1:      { w: 64,  h: 172, layer: "prop",  solid: false, sortOffset: -120, note: "1-tile-wide recessed single wooden door" },

  // Tabletop & Mechanisms
  c_plate_1:     { w: 22,  h: 17,  layer: "prop",  solid: false },
  c_plate_2:     { w: 22,  h: 17,  layer: "prop",  solid: false },
  c_glass_1:     { w: 17,  h: 20,  layer: "prop",  solid: false },
  c_glass_2:     { w: 17,  h: 20,  layer: "prop",  solid: false },
  c_lever_1:     { w: 72,  h: 52,  layer: "prop",  solid: true,  note: "Floor counterweight lever; place right beside a floor grate" },
  c_btn_1:       { w: 58,  h: 58,  layer: "floor", solid: false },
  c_btn_2:       { w: 58,  h: 58,  layer: "floor", solid: false },
  c_key_1:       { w: 32,  h: 34,  layer: "floor", solid: false },
  c_key_2:       { w: 32,  h: 34,  layer: "floor", solid: false },
  c_trap_1:      { w: 64,  h: 64,  layer: "floor", solid: false },
  m_fireplace:   { w: 66,  h: 44,  layer: "prop",  solid: true,  glow: { radius: 205, color: "255, 138, 56", intensity: 0.72 } },
};

/**
 * Ergonomic, declarative room builder operating on any Oakhaven map object `{ ground, overlay, walkable, terrainWalkable, props }`.
 */
export class RoomBuilder {
  constructor(map, addPropFn = null) {
    this.map = map;
    this._addPropFn = addPropFn;
    this.rooms = [];
    this.seatSlots = [];
  }

  _setGround(c, r, key, terrainWalkable) {
    if (r < 0 || r >= this.map.rows || c < 0 || c >= this.map.cols) return;
    this.map.ground[r][c] = key;
    this.map.walkable[r][c] = terrainWalkable;
    if (this.map.terrainWalkable) this.map.terrainWalkable[r][c] = terrainWalkable;
  }

  addProp(prop) {
    if (this._addPropFn) {
      this._addPropFn(prop);
    } else {
      this.map.props.push(prop);
      if (prop.solidTiles) {
        for (const [sc, sr] of prop.solidTiles) {
          if (sr >= 0 && sr < this.map.rows && sc >= 0 && sc < this.map.cols) {
            this.map.walkable[sr][sc] = false;
          }
        }
      }
    }
    return prop;
  }

  /**
   * Stamps a complete cutaway stone room shell (Castle "c" or Dungeon "d") with:
   * - Double-rimmed 1-tile outer walls (T74/75/76/77, T2, T71 for Castle; T72/73/74/75, T2, T67 for Dungeon)
   * - Left-wall brick + floor drop shadow cascade (T21 -> T22 -> T20 -> T18)
   * - Complete 4-tile north wall pillar assemblies (T3 crown -> T7 capital -> T11 shaft -> T15 rounded base)
   * - Crisp doorway end-caps (T4 left / T1 right) + shaded descending stairs (T86/T87)
   * - Optional recessed north arched double-door portal (T37/T39 + T18/T16 recess)
   * - Optional stepped side-wall buttresses / alcoves (T78/T79 T-junctions + inward T4/T1 cap + 2-row brick drop!)
   * - Optional interior vertical partition walls with recessed single doors
   */
  shell(prefix, opts) {
    const {
      id = "room",
      x1, y1, x2, y2,
      southDoors = [],
      northDoors = [],
      pillarCols = [],
      leftButtressRows = [],   // Array of top-cap row indices where a 1-tile buttress projects inward from x1!
      rightButtressRows = [],  // Array of top-cap row indices where a 1-tile buttress projects inward from x2!
      southFacade = false,     // When true, adds a 2-row exterior front brick+frieze facade at y2+1..y2+2 with recessed entry!
      facadePillarCols = [],   // Optional exterior front wall pillars (c_tile_3 on y2, tile_7 on y2+1, tile_11 on y2+2)
      facadeSteps = false,     // Use true for doorless open archways (e.g. Forge); false when front wooden doors sit flush in the portal!
    } = opts;

    const isCastle = prefix === "c";
    const nwCorner = isCastle ? "c_tile_74" : "d_tile_72";
    const neCorner = isCastle ? "c_tile_75" : "d_tile_73";
    const swCorner = isCastle ? "c_tile_76" : "d_tile_74";
    const seCorner = isCastle ? "c_tile_77" : "d_tile_75";
    const vertWall = isCastle ? "c_tile_71" : "d_tile_67";
    const minDoor = southDoors.length ? Math.min(...southDoors) : -99;
    const maxDoor = southDoors.length ? Math.max(...southDoors) : -99;
    const minNDoor = northDoors.length ? Math.min(...northDoors) : -99;
    const maxNDoor = northDoors.length ? Math.max(...northDoors) : -99;

    // 1. Base rectangular shell + north brick wall + floor shadow cascade
    for (let r = y1; r <= y2; r++) {
      for (let c = x1; c <= x2; c++) {
        // Top outer wall cap row
        if (r === y1) {
          if (northDoors.includes(c)) {
            const key = isCastle
              ? (c === minNDoor ? "c_tile_37" : "c_tile_39")
              : (c === minNDoor ? "d_tile_18" : "d_tile_16");
            this._setGround(c, r, key, false);
          } else if (c === x1) {
            this._setGround(c, r, nwCorner, false);
          } else if (c === x2) {
            this._setGround(c, r, neCorner, false);
          } else if (c === minNDoor - 1) {
            this._setGround(c, r, `${prefix}_tile_4`, false);
          } else if (c === maxNDoor + 1) {
            this._setGround(c, r, `${prefix}_tile_1`, false);
          } else if (isCastle && pillarCols.includes(c)) {
            this._setGround(c, r, "c_tile_3", false);
          } else {
            this._setGround(c, r, `${prefix}_tile_2`, false);
          }
        }
        // Left & right vertical cutaway side walls
        else if ((c === x1 || c === x2) && r < y2) {
          this._setGround(c, r, vertWall, false);
        }
        // Bottom cutaway wall + doorway opening (recessed corridor when southFacade=true, direct steps when false)
        else if (r === y2) {
          if (southDoors.includes(c)) {
            if (southFacade) {
              this._setGround(c, r, c === minDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`, true);
            } else {
              const stepKey = isCastle
                ? (c === minDoor ? "c_tile_86" : "c_tile_87")
                : (c === minDoor ? "d_tile_18" : "d_tile_16");
              this._setGround(c, r, stepKey, true);
            }
          } else if (c === x1) {
            this._setGround(c, r, swCorner, false);
          } else if (c === x2) {
            this._setGround(c, r, seCorner, false);
          } else if (c === minDoor - 1) {
            this._setGround(c, r, `${prefix}_tile_4`, false);
          } else if (c === maxDoor + 1) {
            this._setGround(c, r, `${prefix}_tile_1`, false);
          } else if (southFacade && isCastle && facadePillarCols.includes(c)) {
            this._setGround(c, r, "c_tile_3", false);
          } else {
            this._setGround(c, r, `${prefix}_tile_2`, false);
          }
        }
        // North interior brick wall (upper row y1+1)
        else if (r === y1 + 1) {
          if (northDoors.includes(c)) {
            this._setGround(c, r, c === minNDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`, false);
          } else if (pillarCols.includes(c)) {
            this._setGround(c, r, `${prefix}_tile_7`, false);
          } else if (c === x1 + 1 && isCastle) {
            this._setGround(c, r, "c_tile_21", false); // Continuous left-wall drop shadow on bricks!
          } else {
            const bricks = [5, 6, 8, 6];
            this._setGround(c, r, `${prefix}_tile_${bricks[(c - x1) % bricks.length]}`, false);
          }
        }
        // North interior frieze wall (lower row y1+2)
        else if (r === y1 + 2) {
          if (northDoors.includes(c)) {
            this._setGround(c, r, c === minNDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`, false);
          } else if (pillarCols.includes(c)) {
            this._setGround(c, r, `${prefix}_tile_11`, false);
          } else if (c === x1 + 1 && isCastle) {
            this._setGround(c, r, "c_tile_22", false); // Continuous left-wall drop shadow on frieze!
          } else {
            const friezes = [9, 10, 12, 10];
            this._setGround(c, r, `${prefix}_tile_${friezes[(c - x1) % friezes.length]}`, false);
          }
        }
        // Interior floor flagstones
        else {
          if (r === y1 + 3 && pillarCols.includes(c)) {
            this._setGround(c, r, `${prefix}_tile_15`, true);
          } else if (r === y1 + 3 && c === x1 + 1) {
            this._setGround(c, r, `${prefix}_tile_20`, true);
          } else if (r === y1 + 3) {
            this._setGround(c, r, northDoors.includes(c) ? `${prefix}_tile_16` : `${prefix}_tile_19`, true);
          } else if (c === x1 + 1) {
            this._setGround(c, r, `${prefix}_tile_18`, true);
          } else {
            const floors = [16, 17, 16, 14];
            this._setGround(c, r, `${prefix}_tile_${floors[(c * 3 + r * 7) % floors.length]}`, true);
          }
        }
      }
    }

    // 2. Stepped Side-Wall Buttresses / Alcoves (Reference Image 1 signature technique!)
    // Projects a 1-tile stone buttress inward at row `br` with a 2-row brick face below (`br+1`, `br+2`)
    // and automatic floor drop-shadow (`T19`/`T20`) on `br+3`!
    if (isCastle) {
      for (const br of leftButtressRows) {
        if (br <= y1 + 3 || br + 2 >= y2) continue;
        this._setGround(x1, br, "c_tile_78", false);      // Left T-junction!
        this._setGround(x1 + 1, br, "c_tile_4", false);   // Crisp right end-cap projecting inward!
        this._setGround(x1 + 1, br + 1, "c_tile_21", false); // Shadowed upper brick face
        this._setGround(x1 + 1, br + 2, "c_tile_22", false); // Shadowed lower frieze face
        if (br + 3 < y2) {
          this._setGround(x1 + 1, br + 3, "c_tile_20", true); // Top+left floor shadow below buttress!
        }
        // Cast soft left shadow onto the floor tile immediately east of the buttress brick face
        this._setGround(x1 + 2, br, "c_tile_18", true);
        this._setGround(x1 + 2, br + 1, "c_tile_18", true);
        this._setGround(x1 + 2, br + 2, "c_tile_18", true);
      }

      for (const br of rightButtressRows) {
        if (br <= y1 + 3 || br + 2 >= y2) continue;
        this._setGround(x2, br, "c_tile_79", false);      // Right T-junction!
        this._setGround(x2 - 1, br, "c_tile_1", false);   // Crisp left end-cap projecting inward!
        this._setGround(x2 - 1, br + 1, "c_tile_6", false);  // Upper brick face
        this._setGround(x2 - 1, br + 2, "c_tile_10", false); // Lower frieze face
        if (br + 3 < y2) {
          this._setGround(x2 - 1, br + 3, "c_tile_19", true); // Top floor shadow below buttress!
        }
      }
    }

    // 3. Exterior 2-Row South Facade (gives standalone cutaway buildings real 3D standing wall height!)
    // Stamps upper stone bricks on y2+1 and carved Greek-key frieze on y2+2, interrupted by a deep recessed entrance portal!
    if (southFacade) {
      const rBrick = y2 + 1;
      const rFrieze = y2 + 2;
      const bricks = [5, 6, 8, 6];
      const friezes = [9, 10, 12, 10];
      for (let c = x1; c <= x2; c++) {
        if (southDoors.includes(c)) {
          this._setGround(c, rBrick, c === minDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`, true);
          const bottomKey = facadeSteps && isCastle
            ? (c === minDoor ? "c_tile_86" : "c_tile_87")
            : (c === minDoor ? `${prefix}_tile_18` : `${prefix}_tile_16`);
          this._setGround(c, rFrieze, bottomKey, true);
        } else if (facadePillarCols.includes(c)) {
          this._setGround(c, rBrick, `${prefix}_tile_7`, false);
          this._setGround(c, rFrieze, `${prefix}_tile_11`, false);
        } else {
          this._setGround(c, rBrick, `${prefix}_tile_${bricks[(c - x1) % bricks.length]}`, false);
          this._setGround(c, rFrieze, `${prefix}_tile_${friezes[(c - x1) % friezes.length]}`, false);
        }
      }
    }

    const record = {
      id, prefix, x1, y1, x2, y2,
      outerY2: southFacade ? y2 + 2 : y2,
      southFacade,
      floorX1: x1 + 1, floorY1: y1 + 3, floorX2: x2 - 1, floorY2: y2 - 1,
      southDoors, northDoors, pillarCols, facadePillarCols, leftButtressRows, rightButtressRows,
    };
    this.rooms.push(record);
    return record;
  }

  /**
   * Stamps a framed crimson-and-gold rug rectangle onto map.overlay[r][c].
   */
  rug(x1, y1, x2, y2) {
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
        this.map.overlay[r][c] = `c_tile_${tid}`;
      }
    }
  }

  /**
   * Places any cataloged prop at tile coordinates (col, rowBottom) using native 1/4-scale defaults.
   */
  prop(key, col, rowBottom, overrides = {}) {
    const spec = PROP_CATALOG[key] || {};
    const p = {
      key,
      w: spec.w ?? 64,
      h: spec.h ?? 64,
      layer: spec.layer ?? "prop",
      ...(spec.animKeys ? { animKeys: [...spec.animKeys], animFps: spec.animFps ?? 8 } : {}),
      ...(spec.glow ? { glow: { ...spec.glow } } : {}),
      ...(spec.sortOffset !== undefined ? { sortOffset: spec.sortOffset } : {}),
      ...overrides,
      x: col * TILE_SIZE,
      y: rowBottom * TILE_SIZE,
    };
    return this.addProp(p);
  }

  /**
   * Places a tabletop dish, mug, or candle automatically Y-sorted cleanly at tableY + 2
   * so items ALWAYS render on top of the table while NPCs walking in front render in front of both.
   */
  tableItem(tableX, tableY, dx, dy, key, overrides = {}) {
    const spec = PROP_CATALOG[key] || {};
    const iy = tableY + dy;
    return this.addProp({
      key,
      w: spec.w ?? 22,
      h: spec.h ?? 20,
      ...(spec.animKeys ? { animKeys: [...spec.animKeys], animFps: spec.animFps ?? 8 } : {}),
      ...(spec.glow ? { glow: { ...spec.glow } } : {}),
      ...overrides,
      x: tableX + dx,
      y: iy,
      layer: "prop",
      collider: false,
      sortOffset: Math.round(tableY - iy) + 2,
    });
  }

  /**
   * Places a tall (variant=1) or wide (variant=2) bookshelf strictly flush against a room's back wall-to-floor seam.
   */
  bookshelf(variant, centerCol, floorRow, overrides = {}) {
    const key = variant === 2 ? "c_bookshelf_2" : "c_bookshelf_1";
    const rowY = variant === 2 ? floorRow + 0.34 : floorRow + 0.46;
    return this.prop(key, centerCol, rowY, overrides);
  }

  /**
   * Places a freestanding marble column with a lush potted leafy plant nestled directly in front of its base
   * (Reference Image 1 colonnade pattern), with clean unified spacing.
   */
  columnWithPlant(col, row) {
    const pillar = this.prop("c_pillar", col, row);
    const plant = this.prop("c_pot_3", col, row + 0.36);
    return { pillar, plant };
  }

  /**
   * Places a complete Reference-Image-1-style Dining Set:
   * - Optional 3x3 (or custom) framed crimson rug
   * - True-scale wooden table (96x102)
   * - Organically offset wooden stools (`layer: "floor"`)
   * - Rich tabletop dishes, foaming mugs, and glowing table candelabra (exact tableY + 2 Y-sort!)
   * - Registers verified clear stand/seat points beside each stool so NPCs gather naturally without clipping!
   */
  diningSet({
    id = "table",
    cx,
    cy, // visual center row of the table/rug (table leg bottom sits at cy + 0.65)
    rug = null, // { x1, y1, x2, y2 }
    w = 96,
    h = 102,
    stools = [
      { dx: -1.04, dy: 0.08, face: "right" },
      { dx: 1.04, dy: -0.18, face: "left" },
    ],
    candle = { dx: 0, dy: -74 },
    dishes = [
      { key: "c_plate_2", dx: 22, dy: -66 },
      { key: "c_glass_2", dx: -24, dy: -48 },
      { key: "c_glass_1", dx: 18, dy: -44 },
    ],
  }) {
    if (rug) this.rug(rug.x1, rug.y1, rug.x2, rug.y2);

    const tableX = cx * TILE_SIZE;
    const tableY = (cy + 0.65) * TILE_SIZE;

    for (const s of stools) {
      const sx = cx + s.dx;
      const sy = cy + s.dy;
      this.prop("c_chair", sx, sy);
      // Register safe clear seat standpoint slightly outside the table collider!
      this.seatSlots.push({
        id: `${id}_seat_${this.seatSlots.length}`,
        col: sx,
        row: sy + 0.14,
        face: s.face || "down",
      });
    }

    const table = this.prop("c_table", cx, cy + 0.65, { w, h });
    if (candle) {
      this.tableItem(tableX, tableY, candle.dx, candle.dy, "c_tcand_1");
    }
    for (const d of dishes) {
      this.tableItem(tableX, tableY, d.dx, d.dy, d.key, d.overrides || {});
    }
    return { table, tableX, tableY };
  }

  /**
   * Places an overlapping pair of barrels (closed/open/ale) with organic diagonal offset.
   */
  barrelPair(col, row, backKey = "c_barrel_1", frontKey = "c_barrel_3", frontOverrides = {}, dx = 0.44, dy = 0.34) {
    const back = this.prop(backKey, col, row);
    const front = this.prop(frontKey, col + dx, row + dy, frontOverrides);
    return { back, front };
  }

  /**
   * Places an organically staggered corner crate cluster (2 or 3 crates).
   */
  crateCluster(col, row, offsets = [[0, 0], [0.24, 0.78]]) {
    return offsets.map(([dx, dy]) => this.prop("c_crate", col + dx, row + dy, { w: 62, h: 72 }));
  }

  /**
   * Places a treasure chest strictly flush against a room's back wall-to-floor seam.
   */
  chestFlush(col, floorRow, key = "c_chest_closed", overrides = {}) {
    return this.prop(key, col, floorRow + 0.76, overrides);
  }

  /**
   * Places an interactive, proximity-animated wooden front entrance door flush inside a 3-row south exterior facade portal!
   * variant = "big" (2-tile arched double door, c_bigdoor_1..3) or "single" (1-tile door, c_door_1..3).
   * Automatically computes exact Y-sort baseline (y2 + 0.15) so NPCs inside render behind the closed door,
   * NPCs outside render in front, and the door smoothly swings open (closed -> ajar -> open) as NPCs pass through!
   */
  frontDoor(variant, centerCol, y2, overrides = {}) {
    const isBig = variant === "big";
    const key = isBig ? "c_bigdoor_1" : "c_door_1";
    const rowBottom = y2 + 3.22; // Door wood bottom sits flush with exterior frieze bottom (y2 + 3.0); shadow falls onto courtyard!
    const sortTargetRow = y2 + 0.15;
    const sortOffset = Math.round((sortTargetRow - rowBottom) * TILE_SIZE);
    return this.prop(key, centerCol, rowBottom, {
      sortOffset,
      autoDoor: {
        closed: isBig ? "c_bigdoor_1" : "c_door_1",
        ajar:   isBig ? "c_bigdoor_2" : "c_door_2",
        open:   isBig ? "c_bigdoor_3" : "c_door_3",
        centerX: centerCol * TILE_SIZE,
        centerY: (y2 + 1.8) * TILE_SIZE,
        openRadius: isBig ? 105 : 88,
        ajarRadius: isBig ? 150 : 124,
      },
      ...overrides,
    });
  }

  /**
   * Stamps a floor iron grate + places its iron counterweight lever right beside it.
   */
  grateWithLever({ prefix = "c", grateCol, grateRow, leverCol, leverRow, leverOverrides = {} }) {
    this._setGround(grateCol, grateRow, `${prefix}_tile_13`, true);
    const lever = this.prop("c_lever_1", leverCol, leverRow, leverOverrides);
    return { lever };
  }
}

/**
 * Smoothly swings any `autoDoor` prop open (`closed -> ajar -> open`) when visible characters approach
 * or walk through its front facade portal, and closes it gently once the doorway clears.
 */
export function updateAutoDoors(map, chars) {
  if (!map?.props || !chars) return;
  for (const prop of map.props) {
    const ad = prop.autoDoor;
    if (!ad || prop.doorLockedOpen) continue;

    let minDist = Infinity;
    for (const ch of chars) {
      if (!ch.visible) continue;
      const d = Math.hypot(ch.x - ad.centerX, ch.y - ad.centerY);
      if (d < minDist) minDist = d;
    }

    if (minDist <= ad.openRadius) {
      prop.key = ad.open;
    } else if (minDist <= ad.ajarRadius) {
      prop.key = ad.ajar;
    } else {
      prop.key = ad.closed;
    }
  }
}

/**
 * Automated Architectural & Ergonomic Room Validator.
 * Run against any room after building it to catch missing pillar bases, overlapping solid colliders,
 * out-of-bounds props, blocked waypoints, or narrow NPC pinch points before even opening the browser!
 * @param {any} map
 * @param {any} room
 * @param {Record<string, { col: number, row: number }>} [waypoints]
 * @param {((map: any, sc: number, sr: number, gc: number, gr: number) => any[]) | null} [findPathFn]
 */
export function validateRoom(map, room, waypoints = {}, findPathFn = null) {
  const errors = [];
  const warnings = [];
  const { prefix, x1, y1, x2, y2, floorX1, floorY1, floorX2, floorY2, pillarCols = [], southDoors = [] } = room;

  // 1. Verify every wall pillar has its complete vertical stack (crown T3 on Castle, T7, T11, and rounded floor base T15!)
  for (const pc of pillarCols) {
    if (prefix === "c" && map.ground[y1][pc] !== "c_tile_3") {
      warnings.push(`Pillar at col ${pc} missing Castle top crown c_tile_3 on row ${y1} (found ${map.ground[y1][pc]})`);
    }
    if (map.ground[y1 + 1][pc] !== `${prefix}_tile_7`) {
      errors.push(`Pillar at col ${pc} missing upper shaft ${prefix}_tile_7 on row ${y1 + 1}`);
    }
    if (map.ground[y1 + 2][pc] !== `${prefix}_tile_11`) {
      errors.push(`Pillar at col ${pc} missing lower shaft ${prefix}_tile_11 on row ${y1 + 2}`);
    }
    if (map.ground[y1 + 3][pc] !== `${prefix}_tile_15`) {
      errors.push(`Pillar at col ${pc} missing rounded floor base ${prefix}_tile_15 on row ${y1 + 3} (found ${map.ground[y1 + 3][pc]})`);
    }
  }

  // 2. Collect all solid props inside this room & check wall bounds + prop-vs-prop collider overlaps
  const roomMinX = floorX1 * TILE_SIZE;
  const roomMaxX = (floorX2 + 1) * TILE_SIZE;
  const roomMinY = (y1 + 2.4) * TILE_SIZE; // allow flush back-wall furniture
  const roomMaxY = (floorY2 + 1) * TILE_SIZE;

  const solidProps = [];
  for (const p of map.props) {
    if (p.x < x1 * TILE_SIZE || p.x > (x2 + 1) * TILE_SIZE || p.y < y1 * TILE_SIZE || p.y > (y2 + 1) * TILE_SIZE) {
      continue;
    }
    const box = getPropCollider(p);
    if (!box) continue;
    solidProps.push({ prop: p, box });

    // Check side/south wall bleed (> 8px over wall trim)
    if (box.x1 < roomMinX - 8 || box.x2 > roomMaxX + 8 || box.y2 > roomMaxY + 8 || box.y1 < roomMinY - 12) {
      warnings.push(`Prop ${p.key}${p.id ? ` (${p.id})` : ""} at (${(p.x / TILE_SIZE).toFixed(2)}, ${(p.y / TILE_SIZE).toFixed(2)}) bleeds into room wall`);
    }
  }

  // Check pairwise solid collider overlap (ignore intentional clusters: barrel+barrel, crate+crate, pillar+plant)
  const isAllowedPair = (a, b) => {
    const pair = [a.key, b.key].sort().join("+");
    if ((a.key.startsWith("c_barrel") || a.key.startsWith("d_barrel")) && (b.key.startsWith("c_barrel") || b.key.startsWith("d_barrel"))) return true;
    if ((a.key === "c_crate" || a.key === "d_crate") && (b.key === "c_crate" || b.key === "d_crate")) return true;
    if (pair === "c_pillar+c_pot_3") return true;
    return false;
  };
  for (let i = 0; i < solidProps.length; i++) {
    for (let j = i + 1; j < solidProps.length; j++) {
      const A = solidProps[i];
      const B = solidProps[j];
      if (isAllowedPair(A.prop, B.prop)) continue;
      const overlapX = Math.min(A.box.x2, B.box.x2) - Math.max(A.box.x1, B.box.x1);
      const overlapY = Math.min(A.box.y2, B.box.y2) - Math.max(A.box.y1, B.box.y1);
      if (overlapX > 4 && overlapY > 4) {
        errors.push(
          `Solid collider overlap (${Math.round(overlapX)}x${Math.round(overlapY)}px): ` +
          `${A.prop.key} @ (${(A.prop.x / 64).toFixed(1)},${(A.prop.y / 64).toFixed(1)}) vs ` +
          `${B.prop.key} @ (${(B.prop.x / 64).toFixed(1)},${(B.prop.y / 64).toFixed(1)})`
        );
      }
    }
  }

  // 3. Check every provided waypoint inside this room is clear of colliders & A*-reachable from doorway
  const doorCol = southDoors.length ? (southDoors[0] + southDoors[southDoors.length - 1] + 1) / 2 : (x1 + x2 + 1) / 2;
  const doorRow = (room.outerY2 ?? y2) + 0.5;
  let checkedWaypoints = 0;

  for (const [wpName, wp] of Object.entries(waypoints)) {
    if (wp.col < floorX1 || wp.col > floorX2 + 1 || wp.row < floorY1 || wp.row > floorY2 + 1) continue;
    checkedWaypoints++;
    const wx = wp.col * TILE_SIZE;
    const wy = wp.row * TILE_SIZE;
    if (!isPointClear(map, wx, wy, 12)) {
      errors.push(`Waypoint "${wpName}" (${wp.col}, ${wp.row}) is blocked by a wall or prop collider!`);
    }
    if (findPathFn) {
      const path = findPathFn(map, doorCol, doorRow, wp.col, wp.row);
      if (!path || path.length === 0) {
        errors.push(`Waypoint "${wpName}" (${wp.col}, ${wp.row}) is UNREACHABLE from room doorway (${doorCol}, ${doorRow})!`);
      }
    }
  }

  // 4. Compute open floor ratio so rooms stay spacious and easy for NPCs to navigate
  let totalSubCells = 0;
  let clearSubCells = 0;
  for (let sr = floorY1 * 2; sr <= (floorY2 + 1) * 2 - 1; sr++) {
    for (let sc = floorX1 * 2; sc <= (floorX2 + 1) * 2 - 1; sc++) {
      const wx = (sc + 0.5) * 32;
      const wy = (sr + 0.5) * 32;
      if (!isTerrainTileWalkable(map, Math.floor(wx / 64), Math.floor(wy / 64))) continue;
      totalSubCells++;
      if (isPointClear(map, wx, wy, 12)) clearSubCells++;
    }
  }
  const walkableRatio = totalSubCells > 0 ? clearSubCells / totalSubCells : 0;
  if (walkableRatio < 0.45) {
    warnings.push(`Room floor is crowded: only ${Math.round(walkableRatio * 100)}% clear walkable space (recommend >= 50%)`);
  }

  // Check if any solid prop sits directly inside the doorway threshold clearance zone
  for (const dc of southDoors) {
    const cx = (dc + 0.5) * TILE_SIZE;
    const cy = (y2 - 0.5) * TILE_SIZE;
    for (const { prop, box } of solidProps) {
      if (circleIntersectsBox(cx, cy, 22, box)) {
        errors.push(`Prop ${prop.key} blocks interior doorway entry clearance at (${dc}, ${y2 - 1})!`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      solidPropCount: solidProps.length,
      checkedWaypoints,
      walkablePercent: Math.round(walkableRatio * 100),
    },
  };
}
