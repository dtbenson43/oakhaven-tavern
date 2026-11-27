# Oakhaven Multi-Biome & Exterior Design Reference (Meadow, Graveyard & Dungeon)

Distilled directly from the official **Meadow**, **Graveyard**, and **Dungeon** tileset reference scenes and verified inside Oakhaven (`game/assets.js`, `game/collision.js`, `game/mapData.js`).

---

## 1. Multi-Tileset Native Scale Law (`TILE_SIZE = 64`)

| Tileset Pack | Source Tile PNG | Prop Scale Formula | Example |
| --- | --- | --- | --- |
| **Castle** (`castle/png/`) | `256 × 256` | **`native_px / 4` (`0.25×`)** | `Table.png` (`383×406`) → `96×102` |
| **Dungeon** (`dungeon/png/`) | `256 × 256` | **`native_px / 4` (`0.25×`)** | `Pot (2).png` (`180×243`) → `45×61` |
| **Meadow** (`meadow/png/`) | `256 × 256` | **`native_px / 4` (`0.25×`)** | `Tent.png` (`420×445`) → `105×111` |
| **Graveyard `128/`** (`graveyard/png/128/`) | **`128 × 128`** | **`native_px / 2` (`0.50×`)** | `Tombstone (1).png` (`112×234`) → `56×117` |

> **Critical rule:** Never divide Graveyard `128/` objects by 4 or stretch/squish tall obelisks (`56×117`) and upright coffins (`61×105`) into square boxes (`50×66`). Preserving exact aspect ratios is what gives the graveyard its towering Gothic silhouette.

---

## 2. Meadow Exterior Biome (`meadow/png/`, 84 Tiles)

### Tile Groups (`m_tile_1`..`m_tile_84`)
- **Grass & Dirt Auto-Tile Set (`1..49, 54, 72`):** Always use `resolveDirtTile(isDirt, c, r, "m")` in `game/mapData.js`.
  - **CRITICAL GOTCHA:** **`Tile (10)` and `Tile (72)` are 100% pure solid dirt** — **`Tile (3)` is the `SW` inner grass corner notch** (along with `1`=SE, `7`=NE, `9`=NW)! Never use `m_tile_3` as solid dirt or every interior plaza tile will show a green SW grass speck.
- **Water-on-Grass Shorelines (`50..67`):** `55` (west grass bank), `59` (open water), `53` (east grass bank), `57`/`51` (N/S), `60..63` (curved diagonal bends), `64..67` (outer corners).
- **Water-on-Dirt Riverbanks (`68..84`) + Custom 3-Way Bank Corners (`m_tile_bank_nw/ne/sw/se`):** **Use whenever a dirt road or bridge meets a river!**
  - **`m_tile_73`** (west bank water-on-dirt) and **`m_tile_71`** (east bank water-on-dirt), plus `69` (S), `75` (N), `68/70/74/76` (inner corners), `77..80` (diagonal bends), `81..84` (outer corners).
  - For the 4 corners where a horizontal dirt road meets a grass riverbank, use our 4 custom pixel-composited `256×256` tiles (`BankCorner_NW/NE/SW/SE.png`, registered as **`m_tile_bank_nw`**, **`m_tile_bank_ne`**, **`m_tile_bank_sw`**, **`m_tile_bank_se`** — auto-selected by `resolveWaterTileKey()` in `game/mapData.js` and the Map Editor!).
- **2.5D Wooden Bridge Layering & Automatic Flowing Water (`m_bridge_h_1..9`):** Always keep water tiles in `ground[][]` beneath bridges and stamp back railing (`1..3`) on `overlay[row-1]` and plank deck (`4..6`) on `overlay[row]`, then render front railing (`7..9`) as non-solid foreground `layer: "prop"` pieces at `y = (row + 1.16) * TILE_SIZE` (NOT on `overlay[row+1]`, which leaves a floating water gap!). `TownRenderer` automatically renders animated flowing water strictly on blue water pixels and **underneath** all non-water tiles & `overlay[][]` bridge planks, and auto-spawns downstream wakes wherever `m_bridge_h_4..6` crosses a water ground tile.

### Native `/4` Meadow Object Dimensions
| Prop | Asset Key | World Size (`/4`) | Layer | Notes |
| --- | --- | --- | --- | --- |
| Dark Tall Pine | `m_tree_1` | `69×114` (up to `76×125`) | `prop` | Place behind lighter `m_tree_2` for depth |
| Lime Pine | `m_tree_2` | `60×98` (up to `66×108`) | `prop` | Foreground accent in pine groves |
| Lime Broad Oak | `m_tree_3` | `86×93` (up to `95×103`) | `prop` | Pair with `m_tree_4` and flowering bush |
| Dark Broad Oak | `m_tree_4` | `102×110` (up to `112×121`) | `prop` | Anchor tree of woodland groves |
| Tree Stumps | `m_tree_5` / `m_tree_6` | `36×33` / `35×28` | `prop` | Place in staggered pairs near clearings/camps |
| Flowering Bushes | `m_bush_1..4` | `40×38` / `48×46` | `prop` | Tuck right at tree grove & crate bases |
| Boulders | `m_stone_1..4` | `30×22`, `35×26`, `59×57`, `44×27` | `prop`/`floor` | Group `Stone3` + `Stone4/2` + `Stone1` into outcrops |
| Wildflowers | `m_flower_1..4` | `16×12`..`20×18` | `floor` | Scatter in tiny 2–3 bloom patches (never 38px!) |
| Road Signposts | `m_sign_1..5` | `28×30`..`36×38` | `prop` | Keep compact at road junctions |
| Canvas Tent | `m_tent` | `105×111` | `prop` | Place campfire `~0.9` tiles directly south of opening |
| Campfire | `m_fireplace` | `48×31`..`72×47` | `prop` | Add warm amber `glow` |
| Outdoor Barrels / Crate | `m_barrel_1..2`, `m_crate` | `47×60`, `46×52` | `prop` | Cluster in 2–3 stacks with a tucked bush |

### Meadow Composition Rules
1. **Cluster Trees into Contrasting Groves (Never Lonely Solo Trees):** Overlap 2–3 trees combining dark (`m_tree_1`/`m_tree_4`) behind bright lime (`m_tree_2`/`m_tree_3`) with a flowering bush (`m_bush_2`) tucked at the front base.
2. **Multi-Stone Boulder Outcrops:** Never drop a lone rock in open grass—compose 1 large boulder (`m_stone_3`) + 1 medium (`m_stone_2`/`m_stone_4`) + 1 pebble (`m_stone_1`).
3. **Tent-Behind-Campfire Camps:** Place `m_tent` directly north (`~0.9` tiles) of `m_fireplace`, flanked by a stump (`m_tree_5`) and nearby tree grove.
4. **Delicate Wildflower Patches:** Keep `m_flower_1..4` small (`13–20px`) in organic clusters of 2–3 mixed blooms on `layer: "floor"`.

---

## 3. Old Graveyard Biome (`graveyard/png/128/`, 84 Tiles + 8 Fences)

### Graveyard Auto-Tiler (`g_tile_1`..`g_tile_84`)
- **Teal Turf:** `g_tile_5` / `g_tile_54`; **Pure Dark Burial Earth:** `g_tile_10` / `g_tile_72` (`g_tile_3` is the `SW` inner teal corner notch!).
- **Pack-Specific Lookup (`resolveDirtTile(isGraveDirt, c, r, "g")`):** Tiles `1..22`, `45`, `48`, `49`, `54`, `72` match Meadow, **but tiles `23..47` use a different ordering in Graveyard** (e.g., `W+SE` is `m_tile_23` vs `g_tile_31`, `N+S+W` is `m_tile_43` vs `g_tile_47`). Always pass `"g"` as the 4th argument to `resolveDirtTile()` for Graveyard burial earth plots so every edge and multi-corner mask aligns pixel-perfectly.

### Iron Fence Grammar (`g_fence_1`..`g_fence_8` on `overlay[][]`)
| Key | Piece | Usage |
| --- | --- | --- |
| `g_fence_5` / `g_fence_8` | NW / NE Corner | North corners of enclosure |
| `g_fence_1` / `g_fence_2` | SW / SE Corner | South corners of enclosure |
| `g_fence_6` | Horizontal Iron Bar | Straight north & south fence spans |
| **`g_fence_7`** | **Horizontal Bar + Center Stone Pillar** | **Insert every 2–3 horizontal tiles for architectural rhythm!** |
| `g_fence_4` | Vertical Iron Bar | Straight east & west fence spans |
| **`g_fence_3`** | **Vertical Stone Pillar Cap** | **Frame both sides of every gate opening & rhythmize long vertical runs** |

### Native `/2` Graveyard Object Dimensions (`graveyard/png/128/Objects/`)
| Prop | Asset Key | Source Filename | World Size (`/2`) | Layer |
| --- | --- | --- | --- | --- |
| Tall Stone Obelisk | `g_tomb_1` | `Tombstone (1).png` | **`56×117`** | `prop` |
| RIP Cross Pedestal | `g_tomb_2` | `Tombstone (2).png` | **`66×94`** | `prop` |
| Celtic Cross Monument | `g_tomb_3` | `Tombstone (3).png` | **`41×68`** | `prop` |
| Small Rounded Headstone | `g_tomb_4` | `Tombstone (4).png` | **`29×30`** | `prop` |
| Small Stone Cross | `g_tomb_5` | `Tombstone (5).png` | **`20×31`** | `prop` |
| Tall Upright Coffin | `g_coffin` | `Coffin.png` | **`61×105`** | `prop` |
| Fresh Grave Dirt Mound | `g_dirt` | `Dirt.png` | **`57×31`** | `floor` |
| Glowing Pumpkins | `g_pumpkin_1` / `g_pumpkin_2` | `Pumpkin (1..2).png` | **`30×28`** / **`23×21`** | `prop` |
| Scarecrow | `g_scarecrow` | `Scarecrow.png` | **`76×78`** | `prop` |
| Bones & Skulls *(pack spelling!)* | `g_skel_1..6` | `Sekeleton (1..6).png` | `32×25`, `35×21`, `46×30`, `20×21`, `35×28`, `33×23` | `floor` |
| Teal Pines & Oaks | `g_tree_1..4` | `Tree (1..4).png` | `73×120`, `63×103`, `91×98`, `107×116` | `prop` |
| Gnarled Dead Trees & Stump | `g_tree_5..8` | `Tree (5..8).png` | `50×106`, `107×110`, `60×81`, `36×33` | `prop` |
| Teal Bushes & Stones | `g_bush_1..2`, `g_stone_1..4` | `Bush/Stone` | `40×38`, `47×45`, `44×27`, `59×57`, `30×22`, `35×26` | `prop`/`floor` |
| Gravedigger Barrels, Crate, Signs | `g_barrel_1..2`, `g_crate`, `g_sign_1..5` | `Barrel/Crate/Sign` | `49×61`, `47×54`, `27×33`..`34×41` | `prop` |

### Graveyard Composition Rules
1. **Central Monument Triad:** Anchor the north burial plot with 1 tall Obelisk (`g_tomb_1`) flanked symmetrically by twin RIP Cross Pedestals (`g_tomb_2`).
2. **Fresh Grave Mounds (`g_dirt`):** Seat selected headstones (`g_tomb_4`), crosses (`g_tomb_5`), and Celtic crosses (`g_tomb_3`) directly on `layer: "floor"` `g_dirt` mounds (`row + 0.08` below the stone's bottom anchor).
3. **Floor-Layer Storytelling Bones (`g_skel_1..6`):** Place ribcages, horned skulls, and crossbones on `layer: "floor"` so NPCs/skeletons patrol cleanly across aisles with zero collision clutter.
4. **Gate & Perimeter Framing:** Pair `g_pumpkin_1 + g_pumpkin_2` as glowing duos beside `g_scarecrow`; flank the gate approach with `g_sign_5` (skull sign) and `g_barrel_1 + g_barrel_2`; frame outer corners with contrasting teal pines (`g_tree_1..4`), gnarled dead trees (`g_tree_5..7`), teal bushes (`g_bush_1..2`), and graveyard boulder piles.

---

## 4. Dungeon Interior Extras (`dungeon/png/objects/`, `/4` Scale)

In addition to Dungeon cutaway architecture (`d_tile_1..83` via `rb.shell("d", ...)`), load and pair dark Dungeon furnishings with Castle doors, chests, levers, and grates:
- **Iron-Banded Barrels & Crates:** `d_barrel_1..3` (`58×74`), `d_crate` (`66×76`) — darker iron hoops fit blacksmith forges and cellars far better than warm tavern oak barrels.
- **Dark Slate Quench Pots:** `d_pot_1` (cracked) & `d_pot_2` (water-filled) (`45×61`) — ideal beside smithy doors or dungeon niches.
- **Wall & Floor Accents:** `d_window` (`41×75` arched slit), `d_banner_1..2` (`46×67`, `44×97`), `d_skel_1..2` (`57×47`, `54×37` floor bones), `d_ladder_1..2` (`128×64`), and underground water cisterns (`d_tile_30..32, 41..46`).
