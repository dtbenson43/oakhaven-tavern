// Asset Loader & Verified Sprite Atlas Registry for Oakhaven
// Uses existing PNG packs in ./castle, ./meadow, ./dungeon, ./graveyard, ./character

export class AssetStore {
  constructor() {
    this.images = new Map();
    this.clips = {};
  }

  async loadAll(onProgress) {
    const manifest = this._buildManifest();
    const total = manifest.length;
    let loaded = 0;

    const loadOne = ([key, src]) =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          loaded++;
          if (onProgress) onProgress(loaded / total, key);
          resolve();
        };
        img.onerror = () => {
          console.warn("Failed to load asset:", key, src);
          loaded++;
          if (onProgress) onProgress(loaded / total, key);
          resolve();
        };
        img.src = encodeURI(src);
      });

    // Load in batches of 24 to keep browser snappy
    const batchSize = 24;
    for (let i = 0; i < manifest.length; i += batchSize) {
      await Promise.all(manifest.slice(i, i + batchSize).map(loadOne));
    }

    this._buildClips();
  }

  get(key) {
    return this.images.get(key) || null;
  }

  _buildManifest() {
    const list = [];
    const add = (key, path) => list.push([key, path]);

    // Meadow tiles (ALL 84 tiles loaded + 4 custom composited 3-way grass/dirt/water bank corner tiles!)
    for (let n = 1; n <= 84; n++) {
      add(`m_tile_${n}`, `./meadow/png/tiles/Tile (${n}).png`);
    }
    for (const [k, f] of [
      ["m_tile_bank_nw", "BankCorner_NW.png"],
      ["m_tile_bank_ne", "BankCorner_NE.png"],
      ["m_tile_bank_sw", "BankCorner_SW.png"],
      ["m_tile_bank_se", "BankCorner_SE.png"],
    ]) {
      add(k, `./meadow/png/tiles/${f}`);
    }

    // Castle tiles (ALL 96 tiles loaded so rooms can use alcoves, T-junctions, shadow bricks, water cisterns, steps & rugs!)
    for (let n = 1; n <= 96; n++) {
      add(`c_tile_${n}`, `./castle/png/tiles/Tile (${n}).png`);
    }

    // Dungeon tiles (ALL 83 tiles loaded for dark stone cutaways, pillars, alcoves & grates!)
    for (let n = 1; n <= 83; n++) {
      add(`d_tile_${n}`, `./dungeon/png/tiles/Tile (${n}).png`);
    }

    // Graveyard fences & ALL 84 tiles (1:1 auto-tile ID parity with Meadow resolveDirtTile!)
    for (let n = 1; n <= 8; n++) {
      add(`g_fence_${n}`, `./graveyard/png/128/Tile/Fence (${n}).png`);
    }
    for (let n = 1; n <= 84; n++) {
      add(`g_tile_${n}`, `./graveyard/png/128/Tile/Tile (${n}).png`);
    }

    // Meadow objects & Bridge
    const meadowObjs = [
      ["m_barrel_1", "Barrel (1).png"],
      ["m_barrel_2", "Barrel (2).png"],
      ["m_bush_1", "Bush (1).png"],
      ["m_bush_2", "Bush (2).png"],
      ["m_bush_3", "Bush (3).png"],
      ["m_bush_4", "Bush (4).png"],
      ["m_crate", "Crate.png"],
      ["m_fireplace", "Fireplace.png"],
      ["m_flower_1", "Flower1.png"],
      ["m_flower_2", "Flower2.png"],
      ["m_flower_3", "Flower3.png"],
      ["m_flower_4", "Flower4.png"],
      ["m_sign_1", "Sign (1).png"],
      ["m_sign_2", "Sign (2).png"],
      ["m_sign_3", "Sign (3).png"],
      ["m_sign_5", "Sign (5).png"],
      ["m_stone_1", "Stone1.png"],
      ["m_stone_2", "Stone2.png"],
      ["m_stone_3", "Stone3.png"],
      ["m_stone_4", "Stone4.png"],
      ["m_tent", "Tent.png"],
      ["m_tree_1", "Tree (1).png"],
      ["m_tree_2", "Tree (2).png"],
      ["m_tree_3", "Tree (3).png"],
      ["m_tree_4", "Tree (4).png"],
      ["m_tree_5", "Tree (5).png"],
      ["m_tree_6", "Tree (6).png"],
    ];
    for (const [k, f] of meadowObjs) add(k, `./meadow/png/objects/${f}`);
    for (let i = 1; i <= 9; i++) {
      add(`m_bridge_h_${i}`, `./meadow/png/objects/Bridge/Horizontal/${i}.png`);
    }
    for (let i = 1; i <= 8; i++) {
      add(`m_fence_${i}`, `./meadow/png/objects/Bridge/Fence/${i}.png`);
    }

    // Castle objects (Tavern & Study furnishings!)
    const castleObjs = [
      ["c_barrel_1", "Barrel (1).png"],
      ["c_barrel_2", "Barrel (2).png"],
      ["c_barrel_3", "Barrel (3).png"],
      ["c_bookshelf_1", "Bookshelf (1).png"],
      ["c_bookshelf_2", "Bookshelf (2).png"],
      ["c_crate", "Crate.png"],
      ["c_chair", "chair.png"],
      ["c_table", "Table.png"],
      ["c_flag_1", "Flag (1).png"],
      ["c_flag_2", "Flag (2).png"],
      ["c_glass_1", "Glass (1).png"],
      ["c_glass_2", "Glass (2).png"],
      ["c_plate_1", "Plate (1).png"],
      ["c_plate_2", "Plate (2).png"],
      ["c_pot_1", "Pot (1).png"],
      ["c_pot_2", "Pot (2).png"],
      ["c_pot_3", "Pot (3).png"],
      ["c_pillar", "Pillar.png"],
      ["c_key_1", "Key (1).png"],
      ["c_key_2", "Key (2).png"],
      ["c_window_1", "Window (1).png"],
      ["c_window_2", "Window (2).png"],
      ["c_window_3", "Window (3).png"],
      ["c_bigdoor_1", "Big Door/1.png"],
      ["c_bigdoor_2", "Big Door/2.png"],
      ["c_bigdoor_3", "Big Door/3.png"],
      ["c_door_1", "Door/1.png"],
      ["c_door_2", "Door/2.png"],
      ["c_door_3", "Door/3.png"],
      ["c_chest_closed", "Chest/Closed.png"],
      ["c_chest_full1", "Chest/Full1.png"],
      ["c_chest_full2", "Chest/Full2.png"],
      ["c_chest_empty1", "Chest/Empty1.png"],
      ["c_chest_empty", "Chest/Empty2.png"],
      ["c_trap_1", "Trap/1.png"],
      ["c_trap_2", "Trap/2.png"],
      ["c_lever_1", "Lever/1.png"],
      ["c_lever_2", "Lever/2.png"],
      ["c_lever_3", "Lever/3.png"],
      ["c_lever_4", "Lever/4.png"],
      ["c_btn_1", "Floor Button/1.png"],
      ["c_btn_2", "Floor Button/2.png"],
      ["c_cand_1", "Candelier/Candelier (1).png"],
      ["c_cand_2", "Candelier/Candelier (2).png"],
      ["c_cand_3", "Candelier/Candelier (3).png"],
      ["c_tcand_1", "Table Candelier/Table Candelier (1).png"],
      ["c_tcand_2", "Table Candelier/Table Candelier (2).png"],
      ["c_tcand_3", "Table Candelier/Table Candelier (3).png"],
      ["c_wtorch_1", "Wall Torch/Torch (1).png"],
      ["c_wtorch_2", "Wall Torch/Torch (2).png"],
      ["c_wtorch_3", "Wall Torch/Torch (3).png"],
      ["c_wtorch_4", "Wall Torch/Torch (4).png"],
      ["c_wtorch_off", "Wall Torch/TorchNone.png"],
      ["c_torch_1", "Torch/1.png"],
      ["c_torch_2", "Torch/2.png"],
      ["c_torch_3", "Torch/3.png"],
      ["c_torch_4", "Torch/4.png"],
      ["c_torch_off", "Torch/Off.png"],
    ];
    for (const [k, f] of castleObjs) add(k, `./castle/png/objects/${f}`);

    // Dungeon objects (Cellar stairs, forge torches, banners, iron-banded barrels, quench pots, windows, bones)
    const dungeonObjs = [
      ["d_ladder_1", "Ladder (1).png"],
      ["d_ladder_2", "Ladder (2).png"],
      ["d_banner_1", "Banner (1).png"],
      ["d_banner_2", "Banner (2).png"],
      ["d_barrel_1", "Barrel (1).png"],
      ["d_barrel_2", "Barrel (2).png"],
      ["d_barrel_3", "Barrel (3).png"],
      ["d_crate",    "Crate.png"],
      ["d_pot_1",    "Pot (1).png"],
      ["d_pot_2",    "Pot (2).png"],
      ["d_window",   "Window.png"],
      ["d_skel_1",   "Skeleton1.png"],
      ["d_skel_2",   "Skeleton2.png"],
      ["d_wtorch_1", "torch2/Torch (1).png"],
      ["d_wtorch_2", "torch2/Torch (2).png"],
      ["d_wtorch_3", "torch2/Torch (3).png"],
      ["d_wtorch_4", "torch2/Torch (4).png"],
      ["d_torch_1", "torch/1.png"],
      ["d_torch_2", "torch/2.png"],
      ["d_torch_3", "torch/3.png"],
      ["d_torch_4", "torch/4.png"],
    ];
    for (const [k, f] of dungeonObjs) add(k, `./dungeon/png/objects/${f}`);

    // Graveyard objects (ALL 38 128px objects — render at native_px / 2!)
    const graveObjs = [
      ["g_barrel_1",  "Barrel (1).png"],
      ["g_barrel_2",  "Barrel (2).png"],
      ["g_bush_1",    "Bush (1).png"],
      ["g_bush_2",    "Bush (2).png"],
      ["g_coffin",    "Coffin.png"],
      ["g_crate",     "Crate.png"],
      ["g_dirt",      "Dirt.png"],
      ["g_pumpkin_1", "Pumpkin (1).png"],
      ["g_pumpkin_2", "Pumpkin (2).png"],
      ["g_scarecrow", "Scarecrow.png"],
      ["g_skel_1",    "Sekeleton (1).png"],
      ["g_skel_2",    "Sekeleton (2).png"],
      ["g_skel_3",    "Sekeleton (3).png"],
      ["g_skel_4",    "Sekeleton (4).png"],
      ["g_skel_5",    "Sekeleton (5).png"],
      ["g_skel_6",    "Sekeleton (6).png"],
      ["g_sign_1",    "Sign (1).png"],
      ["g_sign_2",    "Sign (2).png"],
      ["g_sign_3",    "Sign (3).png"],
      ["g_sign_4",    "Sign (4).png"],
      ["g_sign_5",    "Sign (5).png"],
      ["g_stone_1",   "Stone (1).png"],
      ["g_stone_2",   "Stone (2).png"],
      ["g_stone_3",   "Stone (3).png"],
      ["g_stone_4",   "Stone (4).png"],
      ["g_tomb_1",    "Tombstone (1).png"],
      ["g_tomb_2",    "Tombstone (2).png"],
      ["g_tomb_3",    "Tombstone (3).png"],
      ["g_tomb_4",    "Tombstone (4).png"],
      ["g_tomb_5",    "Tombstone (5).png"],
      ["g_tree_1",    "Tree (1).png"],
      ["g_tree_2",    "Tree (2).png"],
      ["g_tree_3",    "Tree (3).png"],
      ["g_tree_4",    "Tree (4).png"],
      ["g_tree_5",    "Tree (5).png"],
      ["g_tree_6",    "Tree (6).png"],
      ["g_tree_7",    "Tree (7).png"],
      ["g_tree_8",    "Tree (8).png"],
    ];
    for (const [k, f] of graveObjs) add(k, `./graveyard/png/128/Objects/${f}`);

    // Bonus props, signs, icons, ginkgo tree, weapons, arrows
    for (const name of ["beer", "coin", "magic", "potion", "shield", "sword"]) {
      add(`sign_${name}`, `./character/npc_pack/bonus/signs/sign_${name}.png`);
      add(`icon_${name}`, `./character/npc_pack/bonus/icons/icon_${name}.png`);
    }
    add("gecko_tree", `./character/monster_second_pack/extras/gecko_tree.png`);
    add("item_sword", `./character/warrior_free/bodyonly/items/sword1.png`);
    add("item_shield", `./character/warrior_free/bodyonly/items/shield1.png`);
    for (const dir of ["up", "down", "left", "right"]) {
      add(`arrow_${dir}`, `./character/elf_archer/extras/arrow_${dir}.png`);
    }

    // Extras VFX frame sequences (dust & lizard teleport)
    for (let i = 1; i <= 10; i++) {
      add(`fx_dust_f_${i}`, `./character/monster_second_pack/extras/dust_front/dust_front${i}.png`);
    }
    for (let i = 1; i <= 14; i++) {
      add(`fx_tele_floor_${i}`, `./character/monster_second_pack/extras/lizard_teleport_fx_floor/lizard_teleport_fx_floor${i}.png`);
      add(`fx_tele_body_${i}`, `./character/monster_second_pack/extras/lizard_teleport_fx_body/lizard_teleport_fx_body${i}.png`);
    }

    // --- CHARACTER ATLASES ---
    // 8 NPCs
    const npcs = [
      "barmaid", "blacksmith", "female_villager", "guard",
      "merchant", "oldman", "town_girl", "village_man",
    ];
    for (const npc of npcs) {
      for (const clip of [
        "idle_down", "idle_up", "idle_left", "idle_right",
        "walk_down", "walk_up", "walk_left", "walk_right",
      ]) {
        add(`ch_${npc}_${clip}`, `./character/npc_pack/png/atlas/${npc}_${clip}.png`);
      }
    }
    add("ch_guard_win_right", `./character/npc_pack/png/atlas/guard_win_right.png`);
    add("ch_guard_win_left", `./character/npc_pack/png/atlas/guard_win_left.png`);
    add("ch_merchant_grap_right", `./character/npc_pack/png/atlas/merchant_idle_right_grap.png`);
    add("ch_merchant_grap_left", `./character/npc_pack/png/atlas/merchant_idle_left_grap.png`);

    // King Aldric (custom pixel-crafted royal sprite set!)
    for (const clip of [
      "idle_down", "idle_up", "idle_left", "idle_right",
      "walk_down", "walk_up", "walk_left", "walk_right",
      "toast_down",
    ]) {
      add(`ch_king_${clip}`, `./character/king/png/atlas/king_${clip}.png`);
    }

    // Warrior
    for (const clip of [
      "idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right",
      "attack_right_stay", "attack_left_stay", "attack_down_stay", "attack_up_stay",
      "win_right", "win_left", "hit",
    ]) {
      add(`ch_warrior_${clip}`, `./character/warrior_free/full/png/atlas/${clip}.png`);
    }

    // Mage + Spell VFX
    for (const clip of [
      "idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right",
      "attack_magic_right", "attack_magic_left", "attack_magic_down", "attack_magic_up",
      "attack_fireball_right", "attack_fireball_left", "attack_fireball_down", "attack_fireball_up",
      "win_right", "win_left", "turn360",
      "effect_base_magic_right", "effect_base_magic_left", "effect_base_magic_down", "effect_base_magic_up",
      "effect_fireball_right", "effect_fireball_left", "effect_fireball_down", "effect_fireball_up",
    ]) {
      add(`ch_mage_${clip}`, `./character/mage/png/atlas/${clip}.png`);
    }

    // Elf Archer (smooth)
    for (const clip of [
      "idle_down", "idle_up", "idle_left", "idle_right", "idle_down_left", "idle_down_right",
      "walk_down", "walk_up", "walk_left", "walk_right",
      "rolling_left", "rolling_right", "rolling_down", "rolling_up",
      "attack_right", "attack_left", "attack_down", "attack_up", "attack_fast",
      "win_right", "win_left",
    ]) {
      add(`ch_elf_${clip}`, `./character/elf_archer/smooth/png/atlas/${clip}.png`);
    }

    // Monsters: Slime, Goblin, Skeleton, Bat (starter) + Lizard, Mushroom, Orc, Golem (second smooth)
    for (const clip of ["idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right", "attack_down", "attack_left", "attack_right", "hit_down", "die_b"]) {
      add(`ch_slime_${clip}`, `./character/monster_starter_pack/png/atlas/slime_${clip}.png`);
    }
    for (const clip of ["idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right", "attack_left", "attack_right", "attack_down", "attack_up", "hit_down", "hit_left", "hit_right"]) {
      add(`ch_goblin_${clip}`, `./character/monster_starter_pack/png/atlas/goblin_${clip}.png`);
    }
    for (const clip of ["idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right", "attack_left", "attack_right"]) {
      add(`ch_skeleton_${clip}`, `./character/monster_starter_pack/png/atlas/skeleton_${clip}.png`);
    }
    for (const clip of ["idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right", "attack_down", "attack_up", "attack_left", "attack_right", "effect_right", "hit_down"]) {
      add(`ch_bat_${clip}`, `./character/monster_starter_pack/png/atlas/bat_${clip}.png`);
    }
    for (const clip of [
      "idle_down", "idle_up", "idle_left", "idle_right", "idle_right_eye_blink", "idle_left_eye_blink",
      "walk_down", "walk_up", "walk_left", "walk_right",
      "attack_left", "attack_right", "attack_down", "attack_up", "hit_left", "hit_right", "teleport",
    ]) {
      add(`ch_lizard_${clip}`, `./character/monster_second_pack/smooth/png/atlas/lizard_${clip}.png`);
    }
    for (const clip of [
      "idle_down", "idle_up", "idle_left", "idle_right",
      "walk_down", "walk_up", "walk_left", "walk_right",
      "attack_down", "attack_up", "attack_left", "attack_right", "hit_down",
    ]) {
      add(`ch_mushroom_${clip}`, `./character/monster_second_pack/smooth/png/atlas/mushroom_${clip}.png`);
    }
    for (const clip of [
      "idle_down", "idle_up", "walk_down", "walk_up", "walk_left", "walk_right",
      "attack_down", "attack_up", "attack_left", "attack_right", "hit_down", "hit_left", "hit_right",
    ]) {
      add(`ch_orc_${clip}`, `./character/monster_second_pack/smooth/png/atlas/orc_${clip}.png`);
    }
    for (const clip of ["idle_down", "idle_up", "idle_left", "idle_right", "walk_down", "walk_up", "walk_left", "walk_right"]) {
      add(`ch_golem_${clip}`, `./character/monster_second_pack/smooth/png/atlas/golem_${clip}.png`);
    }

    return list;
  }

  // Measure exact bottom feet pixel & horizontal feet center from frame 0 so shadows NEVER disconnect!
  _measureFeetPivot(img, fw, fh, fallbackPx, fallbackPy) {
    if (!img || typeof document === "undefined") return { px: fallbackPx, py: fallbackPy };
    if (!this._measureCanvas) {
      this._measureCanvas = document.createElement("canvas");
      this._measureCtx = this._measureCanvas.getContext("2d", { willReadFrequently: true });
    }
    const c = this._measureCanvas;
    const ctx = this._measureCtx;
    if (c.width < fw || c.height < fh) {
      c.width = Math.max(c.width, fw);
      c.height = Math.max(c.height, fh);
    }
    ctx.clearRect(0, 0, fw, fh);
    ctx.drawImage(img, 0, 0, fw, fh, 0, 0, fw, fh);
    const data = ctx.getImageData(0, 0, fw, fh).data;

    let maxY = -1;
    for (let y = fh - 1; y >= 0 && maxY < 0; y--) {
      for (let x = 0; x < fw; x++) {
        if (data[(y * fw + x) * 4 + 3] > 28) {
          maxY = y + 1;
          break;
        }
      }
    }
    if (maxY < 0) return { px: fallbackPx, py: fallbackPy };

    // Average horizontal center over bottom 5 pixel rows (character boots/feet, ignoring spears/ponytails!)
    let minX = fw;
    let maxX = 0;
    const bandTop = Math.max(0, maxY - 5);
    for (let y = bandTop; y < maxY; y++) {
      for (let x = 0; x < fw; x++) {
        if (data[(y * fw + x) * 4 + 3] > 28) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
    const px = minX <= maxX ? (minX + maxX + 1) / 2 : fallbackPx;
    return { px, py: maxY };
  }

  _buildClips() {
    const def = (key, fw, fh, frames, fps, px, py, loop = true, cols = null) => ({
      img: this.get(key),
      fw,
      fh,
      frames,
      cols: cols || frames,
      fps,
      px,
      py,
      loop,
    });

    // Helper for standard single-row horizontal atlases; measureFeet=true auto-pins feet directly onto ground shadow!
    const autoRow = (key, fw = 64, fh = 64, fps = 7, px = 32, py = 48, loop = true, measureFeet = false) => {
      const img = this.get(key);
      const frames = img ? Math.max(1, Math.round(img.width / fw)) : 1;
      const piv = measureFeet ? this._measureFeetPivot(img, fw, fh, px, py) : { px, py };
      return { img, fw, fh, frames, cols: frames, fps, px: piv.px, py: piv.py, loop };
    };

    const npcs = [
      "barmaid", "blacksmith", "female_villager", "guard",
      "merchant", "oldman", "town_girl", "village_man",
    ];
    for (const npc of npcs) {
      this.clips[npc] = {
        idle_down: autoRow(`ch_${npc}_idle_down`, 64, 64, 6.5, 32, 48, true, true),
        idle_up: autoRow(`ch_${npc}_idle_up`, 64, 64, 6.5, 32, 48, true, true),
        idle_left: autoRow(`ch_${npc}_idle_left`, 64, 64, 11, 32, 48, true, true),
        idle_right: autoRow(`ch_${npc}_idle_right`, 64, 64, 11, 32, 48, true, true),
        walk_down: autoRow(`ch_${npc}_walk_down`, 64, 64, 8, 32, 48, true, true),
        walk_up: autoRow(`ch_${npc}_walk_up`, 64, 64, 8, 32, 48, true, true),
        walk_left: autoRow(`ch_${npc}_walk_left`, 64, 64, 8.5, 32, 48, true, true),
        walk_right: autoRow(`ch_${npc}_walk_right`, 64, 64, 8.5, 32, 48, true, true),
      };
    }
    this.clips.guard.win_right = autoRow("ch_guard_win_right", 64, 64, 8.5, 32, 48, false, true);
    this.clips.guard.win_left = autoRow("ch_guard_win_left", 64, 64, 8.5, 32, 48, false, true);
    this.clips.merchant.grap_right = autoRow("ch_merchant_grap_right", 64, 64, 10, 32, 48, true, true);
    this.clips.merchant.grap_left = autoRow("ch_merchant_grap_left", 64, 64, 10, 32, 48, true, true);

    this.clips.king = {
      idle_down: autoRow("ch_king_idle_down", 64, 64, 6, 32, 48, true, true),
      idle_up: autoRow("ch_king_idle_up", 64, 64, 6, 32, 48, true, true),
      idle_left: autoRow("ch_king_idle_left", 64, 64, 6, 32, 48, true, true),
      idle_right: autoRow("ch_king_idle_right", 64, 64, 6, 32, 48, true, true),
      walk_down: autoRow("ch_king_walk_down", 64, 64, 9, 32, 48, true, true),
      walk_up: autoRow("ch_king_walk_up", 64, 64, 9, 32, 48, true, true),
      walk_left: autoRow("ch_king_walk_left", 64, 64, 9, 32, 48, true, true),
      walk_right: autoRow("ch_king_walk_right", 64, 64, 9, 32, 48, true, true),
      toast_down: autoRow("ch_king_toast_down", 64, 64, 8, 32, 48, false, true),
    };

    // Warrior: NOTE verified from sprite sheet — walk_left/right and attack_left/right filenames are swapped in pack!
    this.clips.warrior = {
      idle_down: autoRow("ch_warrior_idle_down", 64, 49, 6.5, 32, 38, true, true),
      idle_up: autoRow("ch_warrior_idle_up", 64, 49, 6.5, 32, 38, true, true),
      idle_left: autoRow("ch_warrior_idle_down", 64, 49, 6.5, 32, 38, true, true),
      idle_right: autoRow("ch_warrior_idle_down", 64, 49, 6.5, 32, 38, true, true),
      walk_down: autoRow("ch_warrior_walk_down", 64, 49, 8, 32, 38, true, true),
      walk_up: autoRow("ch_warrior_walk_up", 64, 49, 8, 32, 38, true, true),
      walk_left: autoRow("ch_warrior_walk_right", 64, 49, 8, 32, 38, true, true),   // swapped in pack!
      walk_right: autoRow("ch_warrior_walk_left", 64, 49, 8, 32, 38, true, true),   // swapped in pack!
      attack_right: def("ch_warrior_attack_left_stay", 128, 128, 18, 14, 64, 77, false, 16), // swings right!
      attack_left: def("ch_warrior_attack_right_stay", 128, 128, 18, 14, 64, 77, false, 16), // swings left!
      attack_down: def("ch_warrior_attack_down_stay", 128, 128, 20, 14, 64, 77, false, 16),
      attack_up: def("ch_warrior_attack_up_stay", 128, 128, 20, 14, 64, 77, false, 16),
      win_right: autoRow("ch_warrior_win_right", 64, 64, 8, 32, 53, false, true),
      win_left: autoRow("ch_warrior_win_left", 64, 64, 8, 32, 53, false, true),
      hit: autoRow("ch_warrior_hit", 64, 49, 8, 32, 38, false, true),
    };

    // Mage: NOTE verified from sprite sheet — walk_left and walk_right filenames are swapped in pack!
    this.clips.mage = {
      idle_down: autoRow("ch_mage_idle_down", 64, 64, 6.5, 32, 48, true, true),
      idle_up: autoRow("ch_mage_idle_up", 64, 64, 6.5, 32, 48, true, true),
      idle_left: autoRow("ch_mage_idle_down", 64, 64, 6.5, 32, 48, true, true),
      idle_right: autoRow("ch_mage_idle_down", 64, 64, 6.5, 32, 48, true, true),
      walk_down: autoRow("ch_mage_walk_down", 64, 64, 8, 32, 48, true, true),
      walk_up: autoRow("ch_mage_walk_up", 64, 64, 8, 32, 48, true, true),
      walk_left: autoRow("ch_mage_walk_right", 64, 64, 8, 32, 48, true, true),  // swapped in pack!
      walk_right: autoRow("ch_mage_walk_left", 64, 64, 8, 32, 48, true, true),  // swapped in pack!
      attack_magic_right: autoRow("ch_mage_attack_magic_right", 128, 81, 11, 64, 54, false),
      attack_magic_left: autoRow("ch_mage_attack_magic_left", 128, 81, 11, 64, 54, false),
      attack_magic_down: autoRow("ch_mage_attack_magic_down", 128, 128, 11, 64, 78, false),
      attack_magic_up: autoRow("ch_mage_attack_magic_up", 128, 128, 11, 64, 78, false),
      attack_fireball_right: autoRow("ch_mage_attack_fireball_right", 128, 128, 11, 64, 78, false),
      attack_fireball_left: autoRow("ch_mage_attack_fireball_left", 128, 128, 11, 64, 78, false),
      attack_fireball_down: autoRow("ch_mage_attack_fireball_down", 69, 129, 11, 32, 63, false),
      attack_fireball_up: autoRow("ch_mage_attack_fireball_up", 128, 128, 11, 64, 78, false),
      win_right: autoRow("ch_mage_win_right", 64, 64, 8, 32, 48, false, true),
      win_left: autoRow("ch_mage_win_left", 64, 64, 8, 32, 48, false, true),
      turn360: autoRow("ch_mage_turn360", 64, 64, 10, 32, 48, false, true),
    };

    // Elf Archer (all directions verified; feet auto-measured on idle/walk/win!)
    this.clips.elf_archer = {
      idle_down: autoRow("ch_elf_idle_down", 80, 80, 10, 40, 64, true, true),
      idle_up: autoRow("ch_elf_idle_up", 80, 80, 10, 40, 48, true, true),
      idle_left: autoRow("ch_elf_idle_left", 80, 80, 10, 40, 48, true, true),
      idle_right: autoRow("ch_elf_idle_right", 80, 80, 10, 40, 48, true, true),
      walk_down: autoRow("ch_elf_walk_down", 80, 80, 12, 40, 48, true, true),
      walk_up: autoRow("ch_elf_walk_up", 80, 80, 12, 40, 48, true, true),
      walk_left: autoRow("ch_elf_walk_left", 80, 80, 12, 40, 48, true, true),
      walk_right: autoRow("ch_elf_walk_right", 80, 80, 12, 40, 48, true, true),
      rolling_right: autoRow("ch_elf_rolling_right", 64, 64, 14, 32, 39, false, true),
      rolling_left: autoRow("ch_elf_rolling_left", 64, 64, 14, 32, 39, false, true),
      rolling_down: autoRow("ch_elf_rolling_down", 64, 64, 14, 32, 39, false, true),
      rolling_up: autoRow("ch_elf_rolling_up", 64, 64, 14, 32, 39, false, true),
      attack_right: autoRow("ch_elf_attack_right", 64, 64, 22, 32, 48, false, true),
      attack_left: autoRow("ch_elf_attack_left", 64, 64, 22, 32, 48, false, true),
      attack_down: autoRow("ch_elf_attack_down", 64, 64, 18, 32, 48, false, true),
      attack_up: autoRow("ch_elf_attack_up", 64, 64, 18, 32, 48, false, true),
      attack_fast: autoRow("ch_elf_attack_fast", 64, 64, 16, 32, 48, false, true),
      win_right: autoRow("ch_elf_win_right", 80, 80, 12, 40, 47, false, true),
      win_left: autoRow("ch_elf_win_left", 80, 80, 12, 40, 47, false, true),
    };

    // Monsters
    this.clips.slime = {
      idle_down: autoRow("ch_slime_idle_down", 64, 64, 7, 32, 48, true, true),
      idle_up: autoRow("ch_slime_idle_up", 64, 64, 7, 32, 48, true, true),
      idle_left: autoRow("ch_slime_idle_down", 64, 64, 7, 32, 48, true, true),
      idle_right: autoRow("ch_slime_idle_down", 64, 64, 7, 32, 48, true, true),
      walk_down: autoRow("ch_slime_walk_down", 64, 64, 9, 32, 48, true, true),
      walk_up: autoRow("ch_slime_walk_up", 64, 64, 9, 32, 48, true, true),
      walk_left: autoRow("ch_slime_walk_left", 64, 64, 9, 32, 48, true, true),
      walk_right: autoRow("ch_slime_walk_right", 64, 64, 9, 32, 48, true, true),
      attack_down: autoRow("ch_slime_attack_down", 64, 64, 11, 32, 48, false),
      attack_left: autoRow("ch_slime_attack_left", 64, 64, 11, 32, 48, false),
      attack_right: autoRow("ch_slime_attack_right", 64, 64, 11, 32, 48, false),
      hit_down: autoRow("ch_slime_hit_down", 64, 64, 9, 32, 48, false),
      die_b: autoRow("ch_slime_die_b", 64, 64, 9, 32, 48, false),
    };

    this.clips.goblin = {
      idle_down: autoRow("ch_goblin_idle_down", 64, 64, 6.5, 32, 48, true, true),
      idle_up: autoRow("ch_goblin_idle_up", 64, 64, 6.5, 32, 48, true, true),
      idle_left: autoRow("ch_goblin_idle_down", 64, 64, 6.5, 32, 48, true, true),
      idle_right: autoRow("ch_goblin_idle_down", 64, 64, 6.5, 32, 48, true, true),
      walk_down: autoRow("ch_goblin_walk_down", 64, 64, 9, 32, 48, true, true),
      walk_up: autoRow("ch_goblin_walk_up", 64, 64, 9, 32, 48, true, true),
      walk_left: autoRow("ch_goblin_walk_left", 64, 64, 9, 32, 48, true, true),
      walk_right: autoRow("ch_goblin_walk_right", 64, 64, 9, 32, 48, true, true),
      attack_left: autoRow("ch_goblin_attack_left", 64, 64, 12, 32, 48, false),
      attack_right: autoRow("ch_goblin_attack_right", 64, 64, 12, 32, 48, false),
      attack_down: autoRow("ch_goblin_attack_down", 64, 64, 12, 32, 48, false),
      attack_up: autoRow("ch_goblin_attack_up", 64, 64, 12, 32, 48, false),
      hit_down: autoRow("ch_goblin_hit_down", 64, 64, 9, 32, 48, false),
      hit_left: autoRow("ch_goblin_hit_left", 64, 64, 9, 32, 48, false),
      hit_right: autoRow("ch_goblin_hit_right", 64, 64, 9, 32, 48, false),
    };

    this.clips.bat = {
      idle_down: autoRow("ch_bat_idle_down", 64, 64, 10, 32, 52),
      idle_up: autoRow("ch_bat_idle_up", 64, 64, 10, 32, 52),
      idle_left: autoRow("ch_bat_walk_left", 64, 64, 10, 32, 52),
      idle_right: autoRow("ch_bat_walk_right", 64, 64, 10, 32, 52),
      walk_down: autoRow("ch_bat_walk_down", 64, 64, 11, 32, 52),
      walk_up: autoRow("ch_bat_walk_up", 64, 64, 11, 32, 52),
      walk_left: autoRow("ch_bat_walk_left", 64, 64, 11, 32, 52),
      walk_right: autoRow("ch_bat_walk_right", 64, 64, 11, 32, 52),
      attack_left: autoRow("ch_bat_attack_left", 128, 128, 14, 64, 84, false),
      attack_right: autoRow("ch_bat_attack_right", 128, 128, 14, 64, 84, false),
      attack_down: autoRow("ch_bat_attack_down", 64, 137, 14, 32, 64, false),
      attack_up: autoRow("ch_bat_attack_up", 64, 145, 14, 32, 100, false),
      hit_down: autoRow("ch_bat_hit_down", 64, 64, 10, 32, 52, false),
    };

    this.clips.skeleton = {
      idle_down: autoRow("ch_skeleton_idle_down", 64, 64, 7, 32, 48, true, true),
      idle_up: autoRow("ch_skeleton_idle_up", 64, 64, 7, 32, 48, true, true),
      idle_left: autoRow("ch_skeleton_idle_down", 64, 64, 7, 32, 48, true, true),
      idle_right: autoRow("ch_skeleton_idle_down", 64, 64, 7, 32, 48, true, true),
      walk_down: autoRow("ch_skeleton_walk_down", 64, 64, 7, 32, 48, true, true),
      walk_up: autoRow("ch_skeleton_walk_up", 64, 64, 7, 32, 48, true, true),
      walk_left: autoRow("ch_skeleton_walk_left", 64, 64, 7, 32, 48, true, true),
      walk_right: autoRow("ch_skeleton_walk_right", 64, 64, 7, 32, 48, true, true),
    };

    this.clips.lizard = {
      idle_down: autoRow("ch_lizard_idle_down", 64, 64, 12, 32, 48, true, true),
      idle_up: autoRow("ch_lizard_idle_up", 64, 64, 10, 32, 48, true, true),
      idle_left: autoRow("ch_lizard_idle_left_eye_blink", 64, 64, 12, 32, 48, true, true),
      idle_right: autoRow("ch_lizard_idle_right_eye_blink", 64, 64, 12, 32, 48, true, true),
      walk_down: autoRow("ch_lizard_walk_down", 64, 64, 14, 32, 48, true, true),
      walk_up: autoRow("ch_lizard_walk_up", 64, 64, 12, 32, 48, true, true),
      walk_left: autoRow("ch_lizard_walk_left", 64, 64, 12, 32, 48, true, true),
      walk_right: autoRow("ch_lizard_walk_right", 64, 64, 12, 32, 48, true, true),
      attack_left: autoRow("ch_lizard_attack_left", 128, 80, 14, 64, 52, false),
      attack_right: autoRow("ch_lizard_attack_right", 128, 80, 14, 64, 52, false),
      attack_down: autoRow("ch_lizard_attack_down", 128, 128, 14, 64, 80, false),
      attack_up: autoRow("ch_lizard_attack_up", 128, 128, 14, 64, 80, false),
      hit_left: autoRow("ch_lizard_hit_left", 64, 64, 10, 32, 48, false),
      hit_right: autoRow("ch_lizard_hit_right", 64, 64, 10, 32, 48, false),
      teleport: autoRow("ch_lizard_teleport", 128, 64, 18, 64, 48, false),
    };

    this.clips.mushroom = {
      idle_down: autoRow("ch_mushroom_idle_down", 64, 64, 11, 32, 48, true, true),
      idle_up: autoRow("ch_mushroom_idle_up", 64, 64, 10, 32, 48, true, true),
      idle_left: autoRow("ch_mushroom_idle_left", 64, 64, 10, 32, 48, true, true),
      idle_right: autoRow("ch_mushroom_idle_right", 64, 64, 10, 32, 48, true, true),
      walk_down: autoRow("ch_mushroom_walk_down", 64, 64, 11, 32, 48, true, true),
      walk_up: autoRow("ch_mushroom_walk_up", 64, 64, 11, 32, 48, true, true),
      walk_left: autoRow("ch_mushroom_walk_left", 64, 64, 11, 32, 48, true, true),
      walk_right: autoRow("ch_mushroom_walk_right", 64, 64, 11, 32, 48, true, true),
      attack_down: autoRow("ch_mushroom_attack_down", 128, 128, 14, 64, 80, false),
      attack_up: autoRow("ch_mushroom_attack_up", 128, 128, 14, 64, 80, false),
      attack_left: autoRow("ch_mushroom_attack_left", 128, 128, 14, 64, 80, false),
      attack_right: autoRow("ch_mushroom_attack_right", 128, 128, 14, 64, 80, false),
      hit_down: autoRow("ch_mushroom_hit_down", 64, 64, 10, 32, 48, false),
    };

    this.clips.orc = {
      idle_down: autoRow("ch_orc_idle_down", 64, 64, 8, 32, 48, true, true),
      idle_up: autoRow("ch_orc_idle_up", 64, 64, 8, 32, 48, true, true),
      idle_left: autoRow("ch_orc_idle_down", 64, 64, 8, 32, 48, true, true),
      idle_right: autoRow("ch_orc_idle_down", 64, 64, 8, 32, 48, true, true),
      walk_down: autoRow("ch_orc_walk_down", 64, 64, 10, 32, 48, true, true),
      walk_up: autoRow("ch_orc_walk_up", 64, 64, 10, 32, 48, true, true),
      walk_left: autoRow("ch_orc_walk_left", 64, 64, 10, 32, 48, true, true),
      walk_right: autoRow("ch_orc_walk_right", 64, 64, 10, 32, 48, true, true),
      attack_down: autoRow("ch_orc_attack_down", 128, 128, 14, 64, 80, false),
      attack_up: autoRow("ch_orc_attack_up", 128, 128, 14, 64, 80, false),
      attack_left: autoRow("ch_orc_attack_left", 128, 128, 14, 64, 80, false),
      attack_right: autoRow("ch_orc_attack_right", 128, 128, 14, 64, 80, false),
      hit_down: autoRow("ch_orc_hit_down", 64, 64, 9, 32, 48, false),
      hit_left: autoRow("ch_orc_hit_left", 64, 64, 9, 32, 48, false),
      hit_right: autoRow("ch_orc_hit_right", 64, 64, 9, 32, 48, false),
    };

    this.clips.golem = {
      idle_down: autoRow("ch_golem_idle_down", 64, 64, 8, 32, 48, true, true),
      idle_up: autoRow("ch_golem_idle_up", 64, 64, 8, 32, 48, true, true),
      idle_left: autoRow("ch_golem_idle_left", 64, 64, 8, 32, 48, true, true),
      idle_right: autoRow("ch_golem_idle_right", 64, 64, 8, 32, 48, true, true),
      walk_down: autoRow("ch_golem_walk_down", 64, 64, 11, 32, 48, true, true),
      walk_up: autoRow("ch_golem_walk_up", 64, 64, 11, 32, 48, true, true),
      walk_left: autoRow("ch_golem_walk_left", 64, 64, 11, 32, 48, true, true),
      walk_right: autoRow("ch_golem_walk_right", 64, 64, 11, 32, 48, true, true),
    };

    // Standalone Spell VFX Atlases
    this.clips.vfx = {
      magic_right: autoRow("ch_mage_effect_base_magic_right", 128, 128, 16, 64, 64, false),
      magic_left: autoRow("ch_mage_effect_base_magic_left", 128, 128, 16, 64, 64, false),
      magic_down: autoRow("ch_mage_effect_base_magic_down", 128, 128, 16, 64, 64, false),
      magic_up: autoRow("ch_mage_effect_base_magic_up", 128, 128, 16, 64, 64, false),
      fireball_right: autoRow("ch_mage_effect_fireball_right", 128, 128, 16, 64, 64, false),
      fireball_left: autoRow("ch_mage_effect_fireball_left", 128, 128, 16, 64, 64, false),
      fireball_down: autoRow("ch_mage_effect_fireball_down", 128, 128, 16, 64, 64, false),
      fireball_up: autoRow("ch_mage_effect_fireball_up", 128, 128, 16, 64, 64, false),
      bat_sonic: autoRow("ch_bat_effect_right", 64, 64, 14, 32, 32, true),
    };
  }
}
