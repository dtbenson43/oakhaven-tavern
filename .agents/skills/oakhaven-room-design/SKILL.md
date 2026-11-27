---
name: oakhaven-room-design
description: >-
  Design, build, validate, and visually verify cutaway Castle or Dungeon rooms and exterior biomes
  (Meadow, Riverbanks, Old Graveyard) in Oakhaven. Use when creating or redesigning interiors
  (tavern, study, forge, cellar, hall), upgrading outdoor village biomes, placing tiles/furniture/lighting,
  fixing NPC-prop clipping or 2.5D wall-occlusion Z-sorting bugs, or running the Tavern Sandbox harness.
---

# Oakhaven Room & Biome Design Skill

Use this workflow whenever designing or modifying cutaway stone interiors OR outdoor biomes in Oakhaven so scenes match each pack's native visual grammar and pass strict zero-clip NPC collision checks.

## Prerequisites & Core Modules

- **Room Builder & QA Validator**: `game/roomBuilder.js` (`RoomBuilder`, `PROP_CATALOG`, `validateRoom`, `updateAutoDoors`)
- **Pixel Collision & 2.5D Y-Sort Engine**: `game/collision.js` (`PROP_COLLIDER_PRESETS`, `isPointClear`, `resolveEntityCollisions`, `auditCharacterPropOverlaps`)
- **Live Sandbox Lab**: `sandbox.html` + `game/sandbox.js` (served at `http://127.0.0.1:8088/sandbox.html`)
- **Reference Catalogs**:
  - [tile-and-prop-catalog.md](./references/tile-and-prop-catalog.md) — Castle & Dungeon cutaway tile IDs, `/4` dimensions, and collider ratios
  - [biomes-and-exteriors.md](./references/biomes-and-exteriors.md) — **Meadow**, **Graveyard (`128px → /2`)**, and **Dungeon Extras** visual grammars, `M68..M84` dirt-riverbank transitions, `g_tile_1..84` auto-tiler parity, and fence/grove composition rules
  - [docs/ROOM_DESIGN_GUIDE.md](../../../docs/ROOM_DESIGN_GUIDE.md) — Complete architectural & multi-biome guidebook

## Step-by-Step Room Design Procedure

1. **Plan Room Footprint & Zones First**
   - Reserve `3` north wall rows (`y1` top cap, `y1+1` upper brick, `y1+2` frieze) + at least `4` interior floor rows (`y1+3 .. y2-1`) + `1` south wall row (`y2`).
   - For grand halls (`>= 7` floor rows deep), add symmetric stepped side-wall buttresses (`leftButtressRows`, `rightButtressRows`) to break up flat side walls and define north/south alcoves.
   - Keep `>= 50%` of interior floor clear (`65%–75%` ideal) and leave `>= 1.5` tile main aisles between furniture clusters.

2. **Stamp Architecture with `RoomBuilder.shell()`**
   - Always use `RoomBuilder.shell(prefix, opts)` (`"c"` for Castle, `"d"` for Dungeon) instead of hand-placing raw `T47..T55` wall tiles.
   - It automatically applies:
     - Double-rimmed cutaway walls (`T74/75/76/77`, `T2`, `T71` Castle; `T72/73/74/75`, `T2`, `T67` Dungeon)
     - Complete 4-tile wall pillar stacks (`T3` crown → `T7` capital → `T11` shaft → `T15` rounded floor base)
     - Continuous left-wall shadow cascade (`T21 → T22 → T20 → T18`)
     - Clean doorway end-caps (`T4` left / `T1` right) with shaded steps (`T86/T87`) and sealed north archways (`T37/T39`)
     - Stepped side-wall buttress T-junctions (`T78/T79 + T4/T1`) with automatic brick drops and floor shadows
     - **3D Exterior South Facade (`southFacade: true`, `facadePillarCols: [...]`)** — for standalone surface buildings on grass/dirt, automatically stamps a 2-row exterior brick (`y2+1`) + Greek-key frieze (`y2+2`) facade with a 3-row recessed doorway tunnel (`T18/T16`). Use `rb.frontDoor("big" | "single", centerCol, y2)` to seat proximity-animated wooden entrance doors (`c_bigdoor_1..3` or `c_door_1..3`) flush inside the front portal. **Never place a door on a dead-end back wall with no room behind it**—reserve `northDoors` for genuine adjoining rooms and dress dead-end back walls with a focal flush `rb.bookshelf(2, ...)` or wall art instead.

3. **Furnish at Exact Native `1/4` Scale (`native_px / 4`)**
   - Use `RoomBuilder` helpers so proportions, Y-sorting, and pixel colliders stay calibrated:
     - `rb.rug(x1, y1, x2, y2)` — use `3×3` framed rugs under `96×102` dining tables and `2`-wide central runners.
     - `rb.diningSet({ id, cx, cy, rug, stools, candle, dishes })` — auto-sorts every plate, mug, and candle at `tableY + 2` so items draw over the tabletop while NPCs in front draw cleanly over both.
     - `rb.bookshelf(1 | 2, col, floorRow)` & `rb.chestFlush(col, floorRow)` — aligns furniture strictly flush against the wall-to-floor seam.
     - `rb.columnWithPlant(col, row)` — nests `c_pot_3` at `row + 0.36` in front of freestanding `c_pillar`.
     - `rb.barrelPair(...)`, `rb.crateCluster(...)`, `rb.grateWithLever(...)` — authentic pack groupings.
   - Never place `c_cand_1` feet on top of a stepped buttress stone cap (`y` must stay `<= buttressRow - 0.14`).
   - Keep wooden stools (`c_chair`) on `layer: "floor"` and never assign solid colliders to stools, rugs, floor keys, or tabletop items.
   - **2.5D Wall Occlusion & Z-Index**: `TownRenderer` automatically Y-sorts elevated cutaway wall tiles (frieze `r+1`, brick `r+2`, wall cap `r+3`) alongside props & NPCs, bakes `layer: "floor"` decals underneath walls, and mounts `layer: "wall"` props onto their own wall face (`+1px`). For special overrides on any prop, use `zLayer: "behindWall" | "world" | "aboveWall"`, numeric `zIndex` (tie-breaker), or `sortOffset` (`sortY` shift).
   - Always call `recomputeWalkable(map)` after placing all tiles and props.

4. **Verify With Automated QA & Multi-NPC Stress Test**
   - Run `validateRoom(map, room, waypoints, findTilePath)` — fix **every** error and warning (missing `T15` pillar base, wall bleed, overlapping colliders, blocked/unreachable waypoints, low walkable %).
   - If introducing any new prop type to `game/assets.js`, add its measured pixel footprint ratio to `PROP_COLLIDER_PRESETS` in `game/collision.js` and its `1/4` dimensions to `PROP_CATALOG` in `game/roomBuilder.js`.
   - Run the test suite and build:
     ```bash
     npm test && npm run build
     ```
     Confirm `src/tests/roomCollision.test.ts` reports **0 errors, 0 warnings, 0 prop clips, and 0 under-table clips**.

5. **Apply Exterior Biome Grammar (Meadow, Graveyard & Dungeon Accents)**
   - **Scale Law:** Use `native_px / 4` for Castle, Dungeon, and Meadow (`256px` tiles), and **`native_px / 2`** for Graveyard `128/` objects (`g_tomb_1` `56×117`, `g_tomb_2` `66×94`, `g_coffin` `61×105`, `g_dirt` `57×31`).
   - **Seamless Riverbanks:** Use Meadow dirt-shoreline tiles **`m_tile_73`** (W) and **`m_tile_71`** (E) wherever dirt roads meet rivers/bridges so zero green grass seam cuts under bridges.
   - **Meadow Composition:** Group trees into overlapping 2–3 tree contrasting groves + tucked flowering bushes (`m_bush_1..4`), form multi-stone boulder outcrops (`m_stone_3` + `m_stone_2/4` + `m_stone_1`), put woodland tents `~0.9` tiles behind campfires, and scatter delicate native wildflowers (`14–20px`) in 2–3 bloom patches.
   - **Graveyard Composition:** Auto-tile burial earth plots with `g_tile_${resolveDirtTile}` (1:1 ID parity with Meadow!), insert `g_fence_7` stone-pillar posts every 2–3 horizontal fence spans, anchor the north plot with a **Monument Triad** (`g_tomb_1` flanked by twin `g_tomb_2`), seat headstones/crosses on `layer: "floor"` `g_dirt` mounds, scatter `g_skel_1..6` floor bones, pair glowing `g_pumpkin_1 + g_pumpkin_2` duos, and frame edges with teal pines (`g_tree_1..4`) + gnarled dead trees (`g_tree_5..7`). See [biomes-and-exteriors.md](./references/biomes-and-exteriors.md).

6. **Visually Inspect in Headless Chrome (Mandatory)**
   - Inspect the room/village live in `/sandbox.html` and `index.html` under **Daylight + Debug Overlays** (`?light=day&sort=1&walk=1`), **Golden Dusk**, and **Candlelit Night**.
   - Check every screenshot directly for:
     - Seamless wall corners, buttress T-junctions, pillar `T15` floor bases, 3D south facades, and 2.5D wall occlusion
     - Zero green grass seams under bridge approaches or graveyard gates
     - Zero prop bleed over cutaway wall trim or candelabra feet overlapping wall caps
     - Clean separation between corner clusters, tombstones, groves, and NPC patrol waypoints
     - Crisp warm lighting pools without hiding small props inside glow halos
