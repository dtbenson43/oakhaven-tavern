// Oakhaven Live Tile & Prop Map Editor (Sims Build-Mode style)

import {
  TILE_SIZE,
  createTownMap,
  resolveDirtTile,
  resolveWaterTileKey,
  isMeadowDirtKey,
  isMeadowWaterKey,
  recomputeWalkable,
  serializeMap,
  applySerializedMap,
} from "./mapData.js";

const STORAGE_KEY = "oakhaven_custom_map_v1";

export const SMART_BRUSHES = [
  { id: "smart_grass",      label: "Meadow Grass",   preview: "m_tile_5",  layer: "ground" },
  { id: "smart_dirt",       label: "Auto Dirt Road", preview: "m_tile_10", layer: "ground" },
  { id: "smart_water",      label: "Auto River",     preview: "m_tile_59", layer: "ground" },
  { id: "smart_grave",      label: "Graveyard Turf", preview: "g_tile_5",  layer: "ground" },
  { id: "smart_stone",      label: "Tavern Floor",   preview: "c_tile_16", layer: "ground" },
  { id: "smart_dark_stone", label: "Forge Floor",    preview: "d_tile_16", layer: "ground" },
  { id: "smart_carpet",     label: "Auto Red Rug",   preview: "c_tile_92", layer: "overlay" },
];

export const TILE_PALETTES = {
  meadow: {
    layer: "ground",
    items: [
      { key: "m_tile_5",  label: "Grass" },
      { key: "m_tile_54", label: "Grass Alt" },
      { key: "m_tile_10", label: "Dirt" },
      { key: "m_tile_72", label: "Dirt Alt" },
      { key: "m_tile_59", label: "Water" },
      { key: "m_tile_55", label: "Bank W" },
      { key: "m_tile_53", label: "Bank E" },
      { key: "m_tile_73", label: "Dirt Bank W" },
      { key: "m_tile_71", label: "Dirt Bank E" },
      { key: "m_tile_bank_nw", label: "Bank NW" },
      { key: "m_tile_bank_ne", label: "Bank NE" },
      { key: "m_tile_bank_sw", label: "Bank SW" },
      { key: "m_tile_bank_se", label: "Bank SE" },
      { key: "m_tile_57", label: "Bank N" },
      { key: "m_tile_51", label: "Bank S" },
      { key: "m_tile_64", label: "Pond NW" },
      { key: "m_tile_65", label: "Pond NE" },
      { key: "m_tile_66", label: "Pond SW" },
      { key: "m_tile_67", label: "Pond SE" },
      { key: "g_tile_5",  label: "Grave Grass" },
      { key: "g_tile_54", label: "Grave Alt" },
      { key: "m_tile_15", label: "Dirt NW" },
      { key: "m_tile_16", label: "Dirt NE" },
      { key: "m_tile_17", label: "Dirt SW" },
      { key: "m_tile_18", label: "Dirt SE" },
      { key: "m_tile_44", label: "Path H" },
      { key: "m_tile_47", label: "Path V" },
    ],
  },
  castle: {
    layer: "ground",
    items: [
      { key: "c_tile_16", label: "Stone Floor" },
      { key: "c_tile_17", label: "Stone Alt" },
      { key: "c_tile_14", label: "Cracked Stone" },
      { key: "c_tile_15", label: "Pillar Floor" },
      { key: "c_tile_19", label: "Shadow Top" },
      { key: "c_tile_18", label: "Shadow Left" },
      { key: "c_tile_13", label: "Cellar Grate" },
      { key: "c_tile_86", label: "Steps L" },
      { key: "c_tile_87", label: "Steps R" },
      { key: "c_tile_83", label: "Stone Steps" },
      { key: "c_tile_5",  label: "Brick Top A" },
      { key: "c_tile_6",  label: "Brick Top B" },
      { key: "c_tile_7",  label: "Pillar Top" },
      { key: "c_tile_9",  label: "Frieze Low A" },
      { key: "c_tile_10", label: "Frieze Low B" },
      { key: "c_tile_11", label: "Pillar Base" },
      { key: "c_tile_2",  label: "Trim Wall H" },
      { key: "c_tile_3",  label: "Pillar Crown" },
      { key: "c_tile_71", label: "Trim Wall V" },
      { key: "c_tile_74", label: "Trim NW" },
      { key: "c_tile_75", label: "Trim NE" },
      { key: "c_tile_76", label: "Trim SW" },
      { key: "c_tile_77", label: "Trim SE" },
      { key: "c_tile_4",  label: "Door Cap L" },
      { key: "c_tile_1",  label: "Door Cap R" },
      { key: "c_tile_88", label: "Rug NW", layer: "overlay" },
      { key: "c_tile_89", label: "Rug Top", layer: "overlay" },
      { key: "c_tile_90", label: "Rug NE", layer: "overlay" },
      { key: "c_tile_91", label: "Rug Left", layer: "overlay" },
      { key: "c_tile_92", label: "Rug Center", layer: "overlay" },
      { key: "c_tile_93", label: "Rug Right", layer: "overlay" },
      { key: "c_tile_94", label: "Rug SW", layer: "overlay" },
      { key: "c_tile_95", label: "Rug Bottom", layer: "overlay" },
      { key: "c_tile_96", label: "Rug SE", layer: "overlay" },
    ],
  },
  dungeon: {
    layer: "ground",
    items: [
      { key: "d_tile_16", label: "Dark Floor" },
      { key: "d_tile_17", label: "Dark Alt" },
      { key: "d_tile_14", label: "Cracked Dark" },
      { key: "d_tile_13", label: "Dark Grate" },
      { key: "d_tile_19", label: "Shadow Top" },
      { key: "d_tile_5",  label: "Dark Brick" },
      { key: "d_tile_6",  label: "Dark Brick B" },
      { key: "d_tile_9",  label: "Dark Frieze" },
      { key: "d_tile_10", label: "Dark Frieze B" },
      { key: "d_tile_47", label: "D-Wall NW" },
      { key: "d_tile_48", label: "D-Wall Top" },
      { key: "d_tile_49", label: "D-Wall NE" },
      { key: "d_tile_50", label: "D-Wall Left" },
      { key: "d_tile_51", label: "D-Wall Fill" },
      { key: "d_tile_52", label: "D-Wall Right" },
      { key: "d_tile_53", label: "D-Wall SW" },
      { key: "d_tile_54", label: "D-Wall Bot" },
      { key: "d_tile_55", label: "D-Wall SE" },
    ],
  },
  overlays: {
    layer: "overlay",
    items: [
      { key: "m_bridge_h_1", label: "Bridge Rail NW" },
      { key: "m_bridge_h_2", label: "Bridge Rail N" },
      { key: "m_bridge_h_3", label: "Bridge Rail NE" },
      { key: "m_bridge_h_4", label: "Bridge Deck W" },
      { key: "m_bridge_h_5", label: "Bridge Deck" },
      { key: "m_bridge_h_6", label: "Bridge Deck E" },
      { key: "m_bridge_h_7", label: "Bridge Rail SW" },
      { key: "m_bridge_h_8", label: "Bridge Rail S" },
      { key: "m_bridge_h_9", label: "Bridge Rail SE" },
      { key: "m_fence_1", label: "Wood Fence NW" },
      { key: "m_fence_4", label: "Wood Fence H" },
      { key: "m_fence_8", label: "Wood Fence NE" },
      { key: "m_fence_2", label: "Wood Fence V" },
      { key: "m_fence_3", label: "Wood Fence SW" },
      { key: "m_fence_7", label: "Wood Fence SE" },
      { key: "g_fence_5", label: "Iron NW" },
      { key: "g_fence_6", label: "Iron H" },
      { key: "g_fence_8", label: "Iron NE" },
      { key: "g_fence_3", label: "Iron Pillar" },
      { key: "g_fence_4", label: "Iron V" },
      { key: "g_fence_1", label: "Iron SW" },
      { key: "g_fence_2", label: "Iron SE" },
    ],
  },
};

export const PROP_TEMPLATES = [
  // Tavern & Interior (native 1/4 scale matching Castle tileset!)
  { id: "p_table",     label: "Tavern Table",  key: "c_table",       w: 96, h: 102, layer: "prop", solid: true },
  { id: "p_chair",     label: "Wood Stool",    key: "c_chair",       w: 49, h: 48, layer: "floor", solid: false },
  { id: "p_pillar",    label: "Marble Column", key: "c_pillar",      w: 38, h: 151, layer: "prop", solid: true },
  { id: "p_barrel1",   label: "Ale Barrel",    key: "c_barrel_1",    w: 58, h: 74, layer: "prop", solid: true },
  { id: "p_barrel3",   label: "Open Keg",      key: "c_barrel_3",    w: 58, h: 74, layer: "prop", solid: true },
  { id: "p_crate",     label: "Crate",         key: "c_crate",       w: 66, h: 76, layer: "prop", solid: true },
  { id: "p_book1",     label: "Tall Shelf",    key: "c_bookshelf_1", w: 114, h: 162, layer: "prop", solid: true },
  { id: "p_book2",     label: "Wide Shelf",    key: "c_bookshelf_2", w: 151, h: 134, layer: "prop", solid: true },
  { id: "p_chest",     label: "Gold Chest",    key: "c_chest_full2", w: 76, h: 61, layer: "prop", solid: true, glow: { radius: 95, color: "255, 222, 105", intensity: 0.35 } },
  { id: "p_cand",      label: "Chandelier",    key: "c_cand_1",      animKeys: ["c_cand_1", "c_cand_2", "c_cand_3"], animFps: 7, w: 90, h: 118, layer: "prop", solid: false, glow: { radius: 165, color: "255, 186, 86", intensity: 0.48 } },
  { id: "p_tcand",     label: "Candle",        key: "c_tcand_1",     animKeys: ["c_tcand_1", "c_tcand_2", "c_tcand_3"], animFps: 8, w: 30, h: 29, layer: "prop", solid: false, sortOffset: 64, glow: { radius: 115, color: "255, 190, 92", intensity: 0.42 } },
  { id: "p_torch",     label: "Wall Sconce",   key: "c_torch_1",     animKeys: ["c_torch_1", "c_torch_2", "c_torch_3", "c_torch_4"], animFps: 9, w: 58, h: 55, layer: "wall", solid: false, glow: { radius: 135, color: "255, 165, 72", intensity: 0.45 } },
  { id: "p_wtorch",    label: "Flame Niche",   key: "c_wtorch_1",    animKeys: ["c_wtorch_1", "c_wtorch_2", "c_wtorch_3", "c_wtorch_4"], animFps: 8, w: 42, h: 75, layer: "wall", solid: false, glow: { radius: 165, color: "255, 168, 76", intensity: 0.48 } },
  { id: "p_mug",       label: "Ale Mug",       key: "c_glass_2",     w: 17, h: 20, layer: "prop", solid: false, sortOffset: 64 },
  { id: "p_plate",     label: "Plate",         key: "c_plate_1",     w: 22, h: 17, layer: "prop", solid: false, sortOffset: 64 },
  { id: "p_pot3",      label: "Potted Plant",  key: "c_pot_3",       w: 45, h: 92, layer: "prop", solid: false },
  { id: "p_flag1",     label: "Fleur Banner",  key: "c_flag_1",      w: 46, h: 67, layer: "wall", solid: false },
  { id: "p_flag2",     label: "Crown Banner",  key: "c_flag_2",      w: 44, h: 97, layer: "wall", solid: false },
  { id: "p_window3",   label: "Gothic Window", key: "c_window_3",    w: 92, h: 97, layer: "wall", solid: false },
  // Village & Outdoors
  { id: "p_fire",      label: "Campfire",      key: "m_fireplace",   w: 74, h: 48, layer: "prop", solid: true, glow: { radius: 190, color: "255, 148, 56", intensity: 0.6 } },
  { id: "p_tent",      label: "Market Tent",   key: "m_tent",        w: 112, h: 116, layer: "prop", solid: true },
  { id: "p_tree3",     label: "Oak Tree",      key: "m_tree_3",      w: 114, h: 128, layer: "prop", solid: true },
  { id: "p_tree1",     label: "Pine Tree",     key: "m_tree_1",      w: 92, h: 138, layer: "prop", solid: true },
  { id: "p_ginkgo",    label: "Ginkgo Tree",   key: "gecko_tree",    w: 148, h: 148, layer: "prop", pixel: true, solid: true, glow: { radius: 110, color: "255, 214, 96", intensity: 0.24 } },
  { id: "p_bush1",     label: "Flower Bush",   key: "m_bush_1",      w: 52, h: 50, layer: "prop", solid: false },
  { id: "p_flower1",   label: "Wildflowers",   key: "m_flower_1",    w: 36, h: 34, layer: "floor", solid: false },
  { id: "p_stone3",    label: "Rocks",         key: "m_stone_3",     w: 52, h: 46, layer: "floor", solid: false },
  { id: "p_sign_beer", label: "Tavern Sign",   key: "sign_beer",     w: 54, h: 54, layer: "prop", pixel: true, solid: false },
  { id: "p_sign_coin", label: "Shop Sign",     key: "sign_coin",     w: 54, h: 54, layer: "prop", pixel: true, solid: false },
  { id: "p_sign_swd",  label: "Forge Sign",    key: "sign_sword",    w: 54, h: 54, layer: "prop", pixel: true, solid: false },
  { id: "p_sign_mag",  label: "Magic Sign",    key: "sign_magic",    w: 54, h: 54, layer: "prop", pixel: true, solid: false },
  { id: "p_pumpkin",   label: "Jack-o-Lantern",key: "g_pumpkin_1",   w: 34, h: 32, layer: "prop", solid: false, glow: { radius: 85, color: "255, 150, 40", intensity: 0.42 } },
  { id: "p_scarecrow", label: "Scarecrow",     key: "g_scarecrow",   w: 68, h: 76, layer: "prop", solid: true },
  { id: "p_tomb",      label: "Tombstone",     key: "g_tomb_2",      w: 48, h: 64, layer: "prop", solid: true },
  { id: "p_deadtree",  label: "Dead Tree",     key: "g_tree_6",      w: 94, h: 106, layer: "prop", solid: true },
];

export class MapEditor {
  constructor(map, renderer, director, onChange) {
    this.map = map;
    this.renderer = renderer;
    this.director = director;
    this.onChange = onChange;

    this.active = false;
    this.showGrid = true;
    this.showWalkable = false;

    this.tool = "paint";          // 'paint' | 'fill' | 'eyedropper' | 'erase'
    this.layer = "ground";        // 'ground' | 'overlay' | 'prop' | 'walkable'
    this.brushSize = 1;           // 1 or 2
    this.activeTab = "smart";     // 'smart' | 'meadow' | 'castle' | 'dungeon' | 'overlays' | 'props'
    this.selectedSmart = "smart_dirt";
    this.selectedTile = "m_tile_5";
    this.selectedProp = PROP_TEMPLATES[0];
    this.walkBrushValue = false;  // false = block tile, true = allow walking

    this.hoverCol = -1;
    this.hoverRow = -1;
    this.hoverWorldX = 0;
    this.hoverWorldY = 0;

    // Undo / Redo snapshot history
    this.undoStack = [];
    this.redoStack = [];
    this._strokeSnapshot = null;
    this._strokeDirty = false;
  }

  hasSavedCustomMap() {
    try {
      return Boolean(localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  }

  loadSavedMapIfPresent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (applySerializedMap(this.map, parsed)) {
        this._refreshWorld();
        return true;
      }
    } catch (e) {
      console.warn("Could not load saved map:", e);
    }
    return false;
  }

  saveToLocalStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeMap(this.map)));
      return true;
    } catch (e) {
      console.warn("Failed to save map:", e);
      return false;
    }
  }

  beginStroke() {
    this._strokeSnapshot = serializeMap(this.map);
    this._strokeDirty = false;
  }

  endStroke() {
    if (this._strokeDirty && this._strokeSnapshot) {
      this.undoStack.push(this._strokeSnapshot);
      if (this.undoStack.length > 40) this.undoStack.shift();
      this.redoStack.length = 0;
      this.saveToLocalStorage();
      if (this.onChange) this.onChange("stroke");
    }
    this._strokeSnapshot = null;
    this._strokeDirty = false;
  }

  undo() {
    if (this.undoStack.length === 0) return false;
    this.redoStack.push(serializeMap(this.map));
    const prev = this.undoStack.pop();
    applySerializedMap(this.map, prev);
    this._refreshWorld();
    this.saveToLocalStorage();
    if (this.onChange) this.onChange("undo");
    return true;
  }

  redo() {
    if (this.redoStack.length === 0) return false;
    this.undoStack.push(serializeMap(this.map));
    const next = this.redoStack.pop();
    applySerializedMap(this.map, next);
    this._refreshWorld();
    this.saveToLocalStorage();
    if (this.onChange) this.onChange("redo");
    return true;
  }

  resetToDefault() {
    this.undoStack.push(serializeMap(this.map));
    this.redoStack.length = 0;
    const fresh = createTownMap();
    applySerializedMap(this.map, serializeMap(fresh));
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    this._refreshWorld();
    if (this.onChange) this.onChange("reset");
  }

  exportJsonString() {
    return JSON.stringify(serializeMap(this.map), null, 2);
  }

  importJsonString(text) {
    const parsed = JSON.parse(text);
    const snap = serializeMap(this.map);
    if (!applySerializedMap(this.map, parsed)) {
      throw new Error("Invalid Oakhaven map JSON dimensions or format.");
    }
    this.undoStack.push(snap);
    this.redoStack.length = 0;
    this._refreshWorld();
    this.saveToLocalStorage();
    if (this.onChange) this.onChange("import");
  }

  setHover(worldX, worldY) {
    this.hoverWorldX = worldX;
    this.hoverWorldY = worldY;
    this.hoverCol = Math.floor(worldX / TILE_SIZE);
    this.hoverRow = Math.floor(worldY / TILE_SIZE);
  }

  inBounds(c, r) {
    return c >= 0 && c < this.map.cols && r >= 0 && r < this.map.rows;
  }

  applyAt(worldX, worldY, isDrag = false) {
    const c = Math.floor(worldX / TILE_SIZE);
    const r = Math.floor(worldY / TILE_SIZE);
    if (!this.inBounds(c, r)) return false;

    if (this.tool === "eyedropper") {
      if (isDrag) return false;
      return this._pickTileAt(c, r);
    }

    if (this.tool === "fill") {
      if (isDrag) return false;
      return this._floodFill(c, r);
    }

    if (this.layer === "prop") {
      if (isDrag) return false; // Stamp or erase one prop per click so you don't stack 50 trees!
      if (this.tool === "erase") {
        return this._erasePropAt(worldX, worldY);
      }
      return this._stampPropAt(worldX, worldY, c, r);
    }

    if (this.layer === "walkable") {
      return this._paintWalkable(c, r);
    }

    // Paint or Erase ground/overlay with brushSize (1 or 2)
    let changed = false;
    const size = this.brushSize;
    const touched = [];
    for (let dr = 0; dr < size; dr++) {
      for (let dc = 0; dc < size; dc++) {
        const tc = c + dc;
        const tr = r + dr;
        if (!this.inBounds(tc, tr)) continue;
        touched.push([tc, tr]);
        if (this.tool === "erase") {
          if (this.layer === "overlay") {
            if (this.map.overlay[tr][tc] !== null) {
              this.map.overlay[tr][tc] = null;
              changed = true;
            }
          } else {
            const defGrass = ((tc * 3 + tr * 5) % 4 === 0) ? "m_tile_54" : "m_tile_5";
            if (this.map.ground[tr][tc] !== defGrass) {
              this.map.ground[tr][tc] = defGrass;
              changed = true;
            }
          }
        } else if (this.activeTab === "smart") {
          changed = this._applySmartCell(tc, tr) || changed;
        } else if (this.layer === "overlay") {
          if (this.map.overlay[tr][tc] !== this.selectedTile) {
            this.map.overlay[tr][tc] = this.selectedTile;
            changed = true;
          }
        } else {
          if (this.map.ground[tr][tc] !== this.selectedTile) {
            this.map.ground[tr][tc] = this.selectedTile;
            changed = true;
          }
        }
      }
    }

    if (changed) {
      // Auto-stitch neighbors for meadow dirt, water, or royal carpet!
      if (this.activeTab === "smart" || this.tool === "erase") {
        this._autoStitchRegion(c - 2, r - 2, c + size + 1, r + size + 1);
      }
      this._strokeDirty = true;
      this._refreshWorld();
    }
    return changed;
  }

  _applySmartCell(c, r) {
    const b = this.selectedSmart;
    if (b === "smart_grass") {
      const k = ((c * 3 + r * 5) % 4 === 0) ? "m_tile_54" : "m_tile_5";
      if (this.map.ground[r][c] === k) return false;
      this.map.ground[r][c] = k;
      return true;
    }
    if (b === "smart_dirt") {
      if (isMeadowDirtKey(this.map.ground[r][c])) return false;
      this.map.ground[r][c] = "m_tile_10";
      return true;
    }
    if (b === "smart_water") {
      if (isMeadowWaterKey(this.map.ground[r][c])) return false;
      this.map.ground[r][c] = "m_tile_59";
      return true;
    }
    if (b === "smart_grave") {
      const k = ((c + r) % 3 === 0) ? "g_tile_54" : "g_tile_5";
      if (this.map.ground[r][c] === k) return false;
      this.map.ground[r][c] = k;
      return true;
    }
    if (b === "smart_stone") {
      const floors = ["c_tile_16", "c_tile_17", "c_tile_16", "c_tile_14"];
      const k = floors[(c * 3 + r * 7) % floors.length];
      if (this.map.ground[r][c] === k) return false;
      this.map.ground[r][c] = k;
      return true;
    }
    if (b === "smart_dark_stone") {
      const floors = ["d_tile_16", "d_tile_17", "d_tile_16", "d_tile_14"];
      const k = floors[(c * 3 + r * 7) % floors.length];
      if (this.map.ground[r][c] === k) return false;
      this.map.ground[r][c] = k;
      return true;
    }
    if (b === "smart_carpet") {
      if (this._isCarpetKey(this.map.overlay[r][c])) return false;
      this.map.overlay[r][c] = "c_tile_92";
      return true;
    }
    return false;
  }

  _isCarpetKey(k) {
    if (!k || !k.startsWith("c_tile_")) return false;
    const n = Number(k.slice(7));
    return n >= 88 && n <= 96;
  }

  _autoStitchRegion(x1, y1, x2, y2) {
    const cMin = Math.max(0, x1);
    const rMin = Math.max(0, y1);
    const cMax = Math.min(this.map.cols - 1, x2);
    const rMax = Math.min(this.map.rows - 1, y2);

    const isDirt = (c, r) => this.inBounds(c, r) && isMeadowDirtKey(this.map.ground[r][c]);
    const isWater = (c, r) => this.inBounds(c, r) && isMeadowWaterKey(this.map.ground[r][c]);
    const isDirtOrBank = (c, r) => {
      if (isDirt(c, r)) return true;
      if (isWater(c, r) && (isDirt(c - 1, r) || isDirt(c + 1, r))) return true;
      return false;
    };
    const isCarpet = (c, r) => this.inBounds(c, r) && this._isCarpetKey(this.map.overlay[r][c]);

    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        if (isDirt(c, r)) {
          this.map.ground[r][c] = `m_tile_${resolveDirtTile(isDirtOrBank, c, r, "m")}`;
        } else if (isWater(c, r)) {
          this.map.ground[r][c] = resolveWaterTileKey(isWater, isDirt, c, r);
        }
        if (isCarpet(c, r)) {
          const N = !isCarpet(c, r - 1);
          const S = !isCarpet(c, r + 1);
          const W = !isCarpet(c - 1, r);
          const E = !isCarpet(c + 1, r);
          let tid = 92;
          if (N && W) tid = 88;
          else if (N && E) tid = 90;
          else if (N) tid = 89;
          else if (S && W) tid = 94;
          else if (S && E) tid = 96;
          else if (S) tid = 95;
          else if (W) tid = 91;
          else if (E) tid = 93;
          this.map.overlay[r][c] = `c_tile_${tid}`;
        }
      }
    }
  }

  _floodFill(sc, sr) {
    const isOverlay = this.layer === "overlay";
    const grid = isOverlay ? this.map.overlay : this.map.ground;
    const orig = grid[sr][sc];

    const matchSame = (val) => {
      if (this.activeTab === "smart") {
        if (isMeadowDirtKey(orig)) return isMeadowDirtKey(val);
        if (isMeadowWaterKey(orig)) return isMeadowWaterKey(val);
        if (orig === "m_tile_5" || orig === "m_tile_54") return val === "m_tile_5" || val === "m_tile_54";
      }
      return val === orig;
    };

    const targetKey = this.activeTab === "smart" ? null : this.selectedTile;
    if (targetKey && orig === targetKey) return false;

    const visited = new Set();
    const queue = [[sc, sr]];
    let changed = false;
    let minC = sc, maxC = sc, minR = sr, maxR = sr;

    while (queue.length > 0 && visited.size < 450) {
      const [c, r] = queue.shift();
      const k = r * this.map.cols + c;
      if (visited.has(k) || !this.inBounds(c, r)) continue;
      if (!matchSame(grid[r][c])) continue;
      visited.add(k);

      minC = Math.min(minC, c); maxC = Math.max(maxC, c);
      minR = Math.min(minR, r); maxR = Math.max(maxR, r);

      if (this.activeTab === "smart") {
        changed = this._applySmartCell(c, r) || changed;
      } else {
        grid[r][c] = targetKey;
        changed = true;
      }

      queue.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }

    if (changed) {
      if (this.activeTab === "smart") {
        this._autoStitchRegion(minC - 2, minR - 2, maxC + 2, maxR + 2);
      }
      this._strokeDirty = true;
      this._refreshWorld();
    }
    return changed;
  }

  _pickTileAt(c, r) {
    const ov = this.map.overlay[r][c];
    const gr = this.map.ground[r][c];
    if (this.layer === "overlay" && ov) {
      this.selectedTile = ov;
      this.activeTab = this._guessTabForTile(ov);
    } else if (gr) {
      this.selectedTile = gr;
      this.layer = "ground";
      this.activeTab = this._guessTabForTile(gr);
    }
    this.tool = "paint";
    if (this.onChange) this.onChange("pick");
    return true;
  }

  _guessTabForTile(key) {
    if (key.startsWith("c_tile_")) return "castle";
    if (key.startsWith("d_tile_")) return "dungeon";
    if (key.startsWith("m_bridge_") || key.startsWith("m_fence_") || key.startsWith("g_fence_")) return "overlays";
    return "meadow";
  }

  _stampPropAt(worldX, worldY, c, r) {
    const tpl = this.selectedProp;
    if (!tpl) return false;
    // Snap cleanly to half-tile grid for crisp placement
    const snapX = Math.round(worldX / (TILE_SIZE / 2)) * (TILE_SIZE / 2);
    const snapY = Math.round(worldY / (TILE_SIZE / 2)) * (TILE_SIZE / 2);

    const prop = {
      key: tpl.key,
      x: snapX,
      y: snapY,
      w: tpl.w,
      h: tpl.h,
      layer: tpl.layer,
      custom: true,
    };
    if (tpl.animKeys) {
      prop.animKeys = [...tpl.animKeys];
      prop.animFps = tpl.animFps || 8;
    }
    if (tpl.pixel) prop.pixel = true;
    if (tpl.sortOffset) prop.sortOffset = tpl.sortOffset;
    if (tpl.glow) prop.glow = { ...tpl.glow };
    if (tpl.solid) prop.solidTiles = [[c, r]];

    this.map.props.push(prop);
    this._strokeDirty = true;
    this._refreshWorld();
    return true;
  }

  _erasePropAt(worldX, worldY) {
    // Pick nearest prop under cursor (prefer topmost / newest)
    for (let i = this.map.props.length - 1; i >= 0; i--) {
      const p = this.map.props[i];
      // Protect core story props? Allow removing anything except keep core IDs safe via Undo!
      const hw = Math.max(24, p.w * 0.5);
      const top = p.layer === "floor" ? p.y - p.h / 2 : p.y - p.h;
      const bot = p.layer === "floor" ? p.y + p.h / 2 : p.y + 8;
      if (worldX >= p.x - hw && worldX <= p.x + hw && worldY >= top && worldY <= bot) {
        this.map.props.splice(i, 1);
        this._strokeDirty = true;
        this._refreshWorld();
        return true;
      }
    }
    return false;
  }

  _paintWalkable(c, r) {
    let changed = false;
    const size = this.brushSize;
    for (let dr = 0; dr < size; dr++) {
      for (let dc = 0; dc < size; dc++) {
        const tc = c + dc;
        const tr = r + dr;
        if (!this.inBounds(tc, tr)) continue;
        const key = `${tc},${tr}`;
        const want = this.tool === "erase" ? undefined : this.walkBrushValue;
        if (want === undefined) {
          if (key in this.map.walkOverrides) {
            delete this.map.walkOverrides[key];
            changed = true;
          }
        } else if (this.map.walkOverrides[key] !== want) {
          this.map.walkOverrides[key] = want;
          changed = true;
        }
      }
    }
    if (changed) {
      this._strokeDirty = true;
      recomputeWalkable(this.map);
    }
    return changed;
  }

  _refreshWorld() {
    recomputeWalkable(this.map);
    this.renderer.rebakeStaticMap();
    // Keep director's prop handles in sync after map reset/import
    if (this.director) {
      this.director.leverProp = this.map.props.find((p) => p.id === "cellar_lever") || null;
      this.director.chestProp = this.map.props.find((p) => p.id === "baron_chest") || null;
      this.director.doorProp = this.map.props.find((p) => p.id === "tavern_door") || null;
    }
  }
}
