# Oakhaven Room Design Guidebook

A battle-tested architectural, prop-scaling, and NPC-ergonomics guide for building authentic Castle and Dungeon cutaway interiors in **Oakhaven**. Every rule in this guide was derived and verified empirically inside the live Tavern Sandbox (`/sandbox.html`) with 6 concurrent NPCs and automated QA checks (`game/roomBuilder.js`, `game/collision.js`, `src/tests/roomCollision.test.ts`).

---

## 1. The Golden Scale Law (`native_px / 4`)

Every Castle and Dungeon ground tile PNG is **`256 × 256`**, rendered in-world at **`TILE_SIZE = 64`** (`0.25×`).  
Therefore, **every interior prop MUST be sized at `native_px / 4`** to match tile trim thickness, wall height, and character proportions.

| Prop | Asset Key | Native PNG | World Size (`/4`) | Layer | Notes |
| --- | --- | --- | --- | --- | --- |
| Dining / Bar Table | `c_table` | `383×406` | **`96×102`** | `prop` | Tabletop = top 66%, legs = bottom 34% |
| Wooden Stool | `c_chair` | `197×190` | **`49×48`** | `floor` | Floor layer avoids foot/table Z-fighting |
| Tall Bookshelf | `c_bookshelf_1` | `455×650` | **`114×162`** | `prop` | Flush from top cornice to `floorRow + 0.46` |
| Wide Bookshelf | `c_bookshelf_2` | `603×536` | **`151×134`** | `prop` | Flush between wall pillars at `floorRow + 0.34` |
| Marble Column | `c_pillar` | `150×604` | **`38×151`** | `prop` | Pair with `c_pot_3` at `y + 0.36` tiles |
| Potted Leafy Plant | `c_pot_3` | `181×370` | **`45×92`** | `prop` | Place at column bases or room corners |
| Oak Barrels (1–3) | `c_barrel_1..3` | `231×296` | **`58×74`** | `prop` | Overlap pairs diagonally (`+0.44, +0.34`) |
| Wooden Crate | `c_crate` | `264×303` | **`66×76`** | `prop` | Tight 3-crate corners use `56×64`..`62×72` |
| Gilded Chest | `c_chest_*` | `304×243` | **`76×61`** | `prop` | Flush on north wall seam (`floorRow + 0.76`) |
| Floor Candelabra | `c_cand_1..3` | `361×473` | **`90×118`** | `prop` | Width includes glow halo; collider is `0.19×w` |
| Table Candelabra | `c_tcand_1..3` | `119×116` | **`30×29`** | `prop` | Always place via `rb.tableItem()` (`tableY + 2`) |
| Plates (1–2) | `c_plate_1..2` | `86×67` | **`22×17`** | `prop` | Place via `rb.tableItem()` |
| Mugs (1–2) | `c_glass_1..2` | `67×81` | **`17×20`** | `prop` | Place via `rb.tableItem()` |
| Gothic Window w/ Sill | `c_window_3` | `368×387` | **`92×97`** | `wall` | Rest carved sill along frieze at `y1 + 2.74` |
| Tall Crown Banner | `c_flag_2` | `177×389` | **`44×97`** | `wall` | Drape from cornice down to `y1 + 2.48` |
| Fleur-de-lis Banner | `c_flag_1` | `185×266` | **`46×67`** | `wall` | Flanks arched double doors (`y1 + 2.42`) |
| Arched Flame Niche | `c_wtorch_1..4` | `166×301` | **`42×75`** | `wall` | Corner wall sconces (`y1 + 2.44`) |
| Wall Sconce Torch | `c_torch_1..4` | `238×225` | **`58×55`** | `wall` | Study/hallway wall sconces (`y1 + 2.35`) |
| Arched Double Door | `c_bigdoor_1..3` | `513×675` | **`128×169`** | `prop` | Exact 2-tile north portal (`sortOffset: -120`) |
| Single Wooden Door | `c_door_1..3` | `256×689` | **`64×172`** | `prop` | Exact 1-tile recessed north/partition door |
| Counterweight Lever | `c_lever_1..4` | `319×233` | **`72×52`** | `prop` | Place directly adjacent to a floor grate |

---

## 2. Cutaway Architecture Tile Grammar

All **96 Castle tiles** (`c_tile_1`..`c_tile_96`) and **83 Dungeon tiles** (`d_tile_1`..`d_tile_83`) are loaded in `game/assets.js`. Never assemble rooms with raw single-sided tiles (`T47..T55`) when building freestanding cutaway rooms — use the **double-rimmed 1-tile wall set**:

### Outer Shell & Corners
| Structural Piece | Castle Tile | Dungeon Tile | Placement Rule |
| --- | --- | --- | --- |
| NW / NE Outer Corner | `c_tile_74` / `c_tile_75` | `d_tile_72` / `d_tile_73` | `(x1, y1)` and `(x2, y1)` |
| SW / SE Outer Corner | `c_tile_76` / `c_tile_77` | `d_tile_74` / `d_tile_75` | `(x1, y2)` and `(x2, y2)` |
| Horizontal Wall | `c_tile_2` | `d_tile_2` | Top (`y1`) & Bottom (`y2`) straight segments |
| Vertical Side Wall | `c_tile_71` | `d_tile_67` | Left (`x1`) & Right (`x2`), `y1+1 .. y2-1` |
| Doorway End-Caps | `c_tile_4` (L) / `c_tile_1` (R) | `d_tile_4` (L) / `d_tile_1` (R) | Immediately left & right of every doorway gap |
| Shaded South Steps | `c_tile_86` (L) / `c_tile_87` (R) | `d_tile_18` / `d_tile_16` | Inside `southDoors` on `r === y2` |

### The 4-Tile Vertical Wall Pillar Stack
Never leave a wall pillar ending flat on plain floor tile `T19`. Every wall pillar is a **4-row assembly**:
1. **`r = y1` (Top Wall Cap):** `c_tile_3` (Castle rounded marble capital crown; `d_tile_2` for Dungeon)
2. **`r = y1 + 1` (Upper Wall):** `c_tile_7` / `d_tile_7` (Capital + upper fluted shaft)
3. **`r = y1 + 2` (Lower Wall):** `c_tile_11` / `d_tile_11` (Lower fluted shaft + base upper lip)
4. **`r = y1 + 3` (First Floor Row):** **`c_tile_15` / `d_tile_15`** (Walkable stone floor with rounded marble pillar base + curved drop shadow!)

### Continuous Left-Wall Drop Shadow Cascade
Light comes from the upper-left, so every interior room casts a crisp continuous shadow along its left & north walls:
- `(x1 + 1, y1 + 1)` → **`c_tile_21`** (Upper brick with left shadow)
- `(x1 + 1, y1 + 2)` → **`c_tile_22`** (Greek-key frieze with left shadow)
- `(x1 + 1, y1 + 3)` → **`c_tile_20`** (Stone floor with BOTH top & left shadows)
- `(x1 + 1, r > y1 + 3)` → **`c_tile_18`** (Stone floor with left shadow)
- `(c > x1 + 1, y1 + 3)` → **`c_tile_19`** (Stone floor with top shadow — except `T15` under pillars and `T16` in front of recessed north doors)

### Stepped Side-Wall Buttresses / Alcoves (Breaking the Box!)
Large rooms look dramatically richer when side walls step inward halfway down (creating distinct north/south alcoves):
- **Left wall buttress at row `br`:** `c_tile_78` (left T-junction at `x1, br`) → `c_tile_4` (inward cap at `x1+1, br`) → `c_tile_21` (`br+1`) → `c_tile_22` (`br+2`) → `c_tile_20` floor (`br+3`), with `c_tile_18` shadows along `x1+2`!
- **Right wall buttress at row `br`:** `c_tile_79` (right T-junction at `x2, br`) → `c_tile_1` (inward cap at `x2-1, br`) → `c_tile_6` (`br+1`) → `c_tile_10` (`br+2`) → `c_tile_19` floor (`br+3`)!
- **Finishing touch:** Drape a tall crimson Crown Banner (`c_flag_2`) right down the 2-row buttress face (`y = (br + 2.48) * TILE_SIZE`), and stand a tall golden Floor Candelabra (`c_cand_1`) on the stone floor **strictly above** the buttress cap (`y = (br - 0.16) * TILE_SIZE` — never on top of the white rim!).

### 3D Exterior South Facade (`southFacade: true` for Standalone Surface Buildings!)
A freestanding medieval building on outdoor grass/dirt looks flat if its south cutaway cap (`y2`) drops straight onto the road. Always give standalone surface buildings a **2-row exterior south facade** (`y2+1` bricks + `y2+2` carved Greek-key frieze) so the building stands up in true 2.5D perspective:
- **Row `y2` (Cutaway Wall Cap):** `c_tile_76` (SW), `c_tile_2` (wall), `c_tile_3` (above exterior facade pillars), `c_tile_4` / `c_tile_1` framing the doorway, and **`c_tile_18` / `c_tile_16` inside `southDoors`** (recessed doorway passage).
- **Row `y2 + 1` (Exterior Upper Bricks):** `c_tile_5/6/8` (or `c_tile_7` at `facadePillarCols`), with walkable **`c_tile_18` / `c_tile_16`** continuing the recessed entrance tunnel.
- **Row `y2 + 2` (Exterior Lower Frieze):** `c_tile_9/10/12` (or `c_tile_11` at `facadePillarCols`), with shaded descending steps **`c_tile_86` / `c_tile_87`** stepping onto the courtyard at `y2 + 3`.
- **Exterior Facade Dressing:** Mount windows (`c_window_3`/`c_window_2`), wall sconces (`c_wtorch_1`/`c_torch_1`), guild signs (`sign_beer`, `sign_sword`, `sign_magic` on `layer: "wall"`), banners (`c_flag_1`), and open portal doors (`c_bigdoor_3`, `sortOffset: -135`) directly onto the brick facade — and rest outdoor barrels, crates, and potted plants on the dirt apron right at the frieze base (`y2 + 3.36`).
- **Drop Shadows:** Extend each building's `ZONES` / `buildingZones` `y2` to `outerY2` (`y2 + 2`) so the ground shadow falls cleanly beneath the exterior frieze!

### Door Placement Rule: Doors Must Lead Somewhere!
- **Never place a recessed door on a dead-end exterior wall** with empty grass/map edge behind it. Reserve `northDoors` strictly for rooms that actually connect to a back room or interior hallway. On a dead-end north wall, anchor the center axis with a focal wall piece instead—such as a flush wide cabinet (`rb.bookshelf(2, centerCol, floorRow)`) flanked by Fleur-de-lis banners.
- **Place building entrance doors on the South Exterior Facade (`rb.frontDoor`):**
  - Use `rb.frontDoor("big", centerCol, y2)` (2-tile `c_bigdoor_1..3` for grand halls) or `rb.frontDoor("single", centerCol, y2)` (1-tile `c_door_1..3` for studies/shops) with `facadeSteps: false` so stone floor (`T18/T16`) runs flush beneath the door's baked shadow.
  - `rb.frontDoor()` automatically anchors the wood base flush at `y2 + 3.22`, sets `sortOffset` to `y2 + 0.15` (so NPCs inside render behind closed doors, NPCs outside render in front, and passing NPCs walk cleanly through), and registers `autoDoor` proximity animation (`updateAutoDoors(map, chars)` smoothly swings `closed → ajar → open` as NPCs approach!).

### Recessed Interior / Back-Room Arched Double Door (`northDoors`)
- Top row `y1`: seal the roofline above the arch with **`c_tile_37`** (left) and **`c_tile_39`** (right) flanked by `c_tile_4` and `c_tile_1` so grass never bleeds into the recess.
- Brick rows `y1+1`, `y1+2`: stamp stone floor `c_tile_18` (left) / `c_tile_16` (right) behind the door (`walkable = false`).
- Place `c_bigdoor_1` (`128×169`) centered at `x = (minCol + 1) * TILE_SIZE`, `y = (y1 + 3.26) * TILE_SIZE`, `sortOffset: -120` (door bottom sits flush on floor seam while its baked shadow extends onto the stone, and NPCs walking in front never clip behind it).

### Framed Crimson Rugs (`c_tile_88`..`c_tile_96` on `overlay[][]`)
- **Central Runner Rug:** 2 tiles wide (`88/90`, `91/93`, `94/96`), leaving 1 bare stone flagstone row clear before both north and south doors.
- **Dining Table Rug:** **`3 × 3` tiles** (`88,89,90` / `91,92,93` / `94,95,96`). A `2×2` rug (`~85px` visual red) is slightly narrower than a `96×102` table; a `3×3` rug (`~149px` visual red) frames the table AND lets wooden stools straddle the golden trim naturally.

---

## 3. 2.5D Depth, Y-Sorting & Eliminating Under-Table Clipping

### Why NPCs Previously Walked Under Tables
In a top-down 2.5D canvas renderer, props draw anchored at their bottom edge `prop.y` and Y-sort against characters (`ch.y + 4`). Previously:
1. A `96×102` table only marked a single `64×64` tile as solid — leaving `16px` of wooden overhang on left/right and `10px` at the front legs completely walkable.
2. Characters pushed by personal-space separation (`resolveCharacterSeparation`) or smoothed A* diagonals stepped into those overhangs where `ch.y + 4 < table.y`, literally rendering **underneath the tabletop**.

### The Mathematical Fix (`game/collision.js` + Half-Tile `32px` A*)
1. **Calibrated Pixel Footprints (`PROP_COLLIDER_PRESETS`):** Every physical prop gets a tight world-space AABB `{ x1, y1, x2, y2 }` covering its base/tabletop footprint (e.g., `c_table`: `±0.46w`, `top 0.72h` to `bottom 0.03h`; `c_cand_1`: `±0.19w` so NPCs collide only with the brass tripod, not its light halo!).
2. **Continuous MTV Push-Out (`resolveEntityCollisions`):** Runs after every movement step, knockback, and personal-space separation pass against BOTH prop pixel AABBs and architectural tile walls (`terrainWalkable`).
3. **Half-Tile (`32px`) Prop-Aware A\* & LOS Smoothing:** `findTilePath()` routes on a `32px` sub-grid testing `isPointClear(map, x, y, 11.5)` so NPCs weave smoothly between a `96px` table and its adjacent stool without corner-clipping.
4. **Exact Tabletop Layering (`rb.tableItem`):** Every dish, mug, and candle sets `sortOffset = Math.round(tableY - itemY) + 2` so its `sortY` is ALWAYS `tableY + 2` — strictly above the table, yet strictly behind any character walking in front of the table (`ch.y >= tableY + 10`)!
5. **Floor-Layer Stools (`layer: "floor"`):** Stools bake into the static floor layer beneath both tables and NPCs so characters can stand cleanly right beside a table at any stool seat.
6. **Automatic 2.5D Wall Occlusion + Explicit `zLayer` / `zIndex` (`game/renderer.js`):**
   - Elevated cutaway wall tiles (caps, upper bricks, and lower friezes) are **not** flattened behind props—they participate directly in the unified Y-sort queue at their true ground base (`frieze = r+1`, `brick = r+2`, `cutaway cap = r+3`), while `layer: "floor"` decals (rocks, flowers, stools) bake underneath them and `layer: "wall"` decor sorts immediately on top of its own wall face (`wallBaseY + 1`, `zIndex: +2`).
   - Result: rocks, trees, bushes, and NPCs behind or tucked against an elevated wall are **automatically occluded** by the stone wall, while courtyard props & NPCs south of the facade draw cleanly in front of it!
   - Designers can also explicitly control any prop via `zLayer: "behindWall" | "world" | "aboveWall"` and numeric `zIndex` tie-breaker (`sortOffset` shifts `sortY` directly).

### Empirical Sandbox Benchmark (1,800 Simulated Frames · 6 Active NPCs)
| Mode | Total Prop Clips | Under-Table Clips | QA Validator |
| --- | --- | --- | --- |
| **Iter 1 — Legacy Tile-Only** | **1,009 – 1,426** | **109 – 819** | Missing pixel bounds |
| **Iter 3 — Pixel Colliders + 32px A\*** | **0** | **0** | **PASS (0 errors, 0 warnings, 74% clear floor)** |

---

## 4. Composition & Spatial Ergonomics Checklist

- **Aisle Widths:** Maintain at least **1.5–2.0 clear tiles** along primary cross-aisles and central runners so 6+ NPCs pass smoothly with personal-space separation (`bodyRadius = 17px`).
- **Open Floor Ratio:** Keep interior clear walkable area **`>= 50%`** (sweet spot: `65%–75%`; `validateRoom()` warns below `45%`).
- **Organic Stool Placement:** Offset stools slightly asymmetrically around tables (e.g., left stool slightly lower, right stool slightly higher, optional 3rd stool centered north) rather than robotic mirror symmetry.
- **Corner Storytelling Clusters:**
  - **Barrels:** Overlap pairs diagonally (`+0.44, +0.34` or `-0.22, +0.74`), mixing closed (`c_barrel_1`), open empty (`c_barrel_2`), and liquid-filled (`c_barrel_3`).
  - **Crates:** Stack 2–3 slightly smaller crates (`56×64`) tucked cleanly inside corners with `>= 14px` clear floor before the nearest stool.
  - **Mechanical Pairing:** Always place floor levers (`c_lever_1`) directly beside the iron floor grate (`c_tile_13`) they control so the relationship reads instantly.
  - **Flush Wall Props:** Place bookshelves (`rb.bookshelf`) and chests (`rb.chestFlush`) directly on the wall-to-floor seam — never floating 1 tile away from the wall.
- **Lighting Hierarchy:** Anchor rooms with warm corner flame niches (`c_wtorch_1`), mid-hall standing candelabras (`c_cand_1`), and intimate glowing table candles (`c_tcand_1`), verified under **Daylight, Golden Dusk, AND Candlelit Night**.

---

## 5. Trial-and-Error Lessons From Redesigning The Golden Tankard

1. **Iter 1 (Baseline):** Plain rectangular walls felt boxy; legacy 64px tile blocking allowed **819 under-table clip frames** and constant walk-throughs across potted plants and floor candelabras.
2. **Iter 2 (Stepped Alcoves + Pixel Colliders):** Introducing `T78/T79 + T4/T1` side buttresses with draped Crown Banners, `T21/T22` shadow bricks, and pixel colliders immediately dropped clip counts to **0**. However, visual screenshot inspection caught three subtle polish bugs:
   - Both floor candelabras (`row 7.12`) had their brass feet overlapping the white stone buttress cap (`row 7.0`) → pulled up to `row 6.84`.
   - The 3rd crate in the SW corner pinched the left dining stool → tightened to a clean 3-crate pyramid (`56×64`) and nudged the SW dining table `0.07` tiles east.
   - An extra terracotta crock behind the west candelabra hid awkwardly behind its flame glow, and the silver key in the NE sat inside the east candelabra halo → removed the redundant crock and moved the silver key onto bare flagstones beside the chest.
3. **Iter 3 (Final + Village Port):** Passed `validateRoom()` across all 3 buildings (**Tavern, Arcane Study, Forge** — catching and fixing a `forge_anvil` collider graze in the Forge too!) with **21/21 Vitest tests**, **0 errors, 0 warnings**, and **0/1,800 clips**.

---

## 6. Multi-Biome Exteriors & Dungeon Extras (Meadow, Graveyard & Dungeon)

Analyzing all four tilesets' official reference scenes revealed critical scale and composition laws that apply outside the Tavern walls (see full lookup tables in [.agents/skills/oakhaven-room-design/references/biomes-and-exteriors.md](../.agents/skills/oakhaven-room-design/references/biomes-and-exteriors.md)):

### Multi-Tileset Scale Law (`TILE_SIZE = 64`)
- **Castle, Dungeon, Meadow (`256×256` tiles):** Scale every object at **`native_px / 4`**.
- **Graveyard `128/` (`128×128` tiles):** Scale every object at **`native_px / 2`**! Never compress towering Graveyard silhouettes (`g_tomb_1` Obelisk `56×117`, `g_tomb_2` RIP Pedestal `66×94`, `g_coffin` `61×105`) into square tiles, and never over-scale Meadow wildflowers (`14–20px`) or road signposts (`28–38px`).

### Meadow & Brookside Riverbanks (`m_tile_1`..`m_tile_84`)
- **Seamless Dirt-to-Water Bridge Landings (`m_tile_68`..`m_tile_84`):** In addition to water-on-grass edges (`m_tile_50..67`), Meadow ships a full set of **water-on-dirt shoreline tiles** (`m_tile_73` west dirt bank, `m_tile_71` east dirt bank, `m_tile_77..80` diagonal dirt bends). Stamp `m_tile_73` / `m_tile_71` wherever dirt roads meet a river and treat those river-edge cells as dirt in `isDirt()` so dirt roads transition cleanly beneath wooden bridges with **zero green grass seam**.
- **Woodland Groves, Not Isolated Trees:** Group trees in overlapping 2–3 tree groves mixing dark pines/oaks (`m_tree_1`, `m_tree_4`) behind bright lime trees (`m_tree_2`, `m_tree_3`), with a flowering bush (`m_bush_1..4`) tucked at the front base.
- **Boulder Outcrops & Campsites:** Always compose rocky outcrops from 1 large boulder (`m_stone_3`) + medium/small stones (`m_stone_4`/`m_stone_2` + `m_stone_1`). Place woodland tents (`m_tent`) `~0.9` tiles directly north of their campfire (`m_fireplace`), accented by paired tree stumps (`m_tree_5` + `m_tree_6`). Scatter delicate wildflowers (`m_flower_1..4`, `14–20px`) in organic 2–3 bloom patches on `layer: "floor"`.

### Old Graveyard Biome (`g_tile_1`..`g_tile_84` & `g_fence_1`..`g_fence_8`)
- **Verified Auto-Tiler (`resolveDirtTile(..., "m" | "g")`):** In BOTH packs, **`Tile (10)` & `Tile (72)` are 100% pure solid dirt**, while **`Tile (3)` is the `SW` inner grass corner notch** (along with `1`=SE, `7`=NE, `9`=NW). Tiles `23..47` differ in ordering between Meadow and Graveyard, so always pass `"g"` to `resolveDirtTile(isGraveDirt, c, r, "g")` when auto-tiling Graveyard burial earth plots over teal turf (`g_tile_5`/`g_tile_54`).
- **Iron Fence Stone-Pillar Rhythm:** Insert **`g_fence_7`** (horizontal iron bar with built-in stone pillar) every 2–3 horizontal fence tiles (`g_fence_6`), and frame gate openings + long vertical runs with **`g_fence_3`** pillars.
- **Monument Triad & Fresh Burial Mounds:** Anchor the graveyard with a focal **Monument Triad** (tall `g_tomb_1` Obelisk flanked symmetrically by twin `g_tomb_2` RIP Pedestals), upright `g_coffin` (`61×105`), and neat rows of `g_tomb_4`/`g_tomb_5` headstones & crosses seated on fresh brown **`g_dirt`** (`57×31`, `layer: "floor"`) burial mounds.
- **Storytelling Accents:** Scatter `g_skel_1..6` (`Sekeleton (1..6).png`, `layer: "floor"`) skulls and bones across clear aisles, pair glowing **`g_pumpkin_1 + g_pumpkin_2`** duos beside `g_scarecrow`, dress the gate approach with `g_sign_5` and a `g_barrel_1 + g_barrel_2` pair, and frame the outer perimeter with haunted teal pines/oaks (`g_tree_1..4`), gnarled dead trees (`g_tree_5..7`), teal bushes (`g_bush_1..2`), and stone outcrops (`g_stone_1..4`).

### Dungeon Interior Extras (`d_barrel_*`, `d_pot_*`, `d_window`, `d_skel_*`)
- Pair dark iron-banded Dungeon barrels (`d_barrel_1..3`), dark slate water quench pots (`d_pot_2`, `45×61`), arched wall slits (`d_window`, `41×75`), crimson banners (`d_banner_1..2`), and floor bones (`d_skel_1..2`) seamlessly with Castle doors, chests, levers, and grates in blacksmith forges, cellars, and crypts.

---

## 7. Developer Workflow (`RoomBuilder`, `validateRoom`, `/sandbox.html`)

```js
import { RoomBuilder, validateRoom } from "./game/roomBuilder.js";
import { recomputeWalkable, findTilePath } from "./game/mapData.js";

const rb = new RoomBuilder(map);
const room = rb.shell("c", {
  id: "my_hall",
  x1: 2, y1: 1, x2: 15, y2: 12,
  southDoors: [8, 9],
  northDoors: [8, 9],
  pillarCols: [4, 13],
  leftButtressRows: [7],
  rightButtressRows: [7],
});
rb.rug(8, 5, 9, 10);
rb.columnWithPlant(7.52, 6.14);
rb.diningSet({ id: "sw", cx: 5.62, cy: 10.4, rug: { x1: 4, y1: 9, x2: 6, y2: 11 } });
recomputeWalkable(map);

const qa = validateRoom(map, room, waypoints, findTilePath);
```

- **Live Visual & Physics Testing:** Open `http://127.0.0.1:8088/sandbox.html` (supports `?preset=iter3_final&light=dusk&sort=1&walk=1`), toggle **Prop Colliders / Y-Sort Lines / NavGrid (32px)**, click any floor spot to test edge walks, and run `2.5× Stress` to confirm `0 Prop Clips` and `0 Under-Table Clips`.
- **Automated Regression Suite:** Run `npm test && npm run build` (`src/tests/roomCollision.test.ts`).
