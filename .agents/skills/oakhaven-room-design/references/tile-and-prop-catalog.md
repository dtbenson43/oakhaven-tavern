# Oakhaven Tile & Prop Quick Reference Catalog

All tiles are `256×256` rendered at `TILE_SIZE = 64` (`0.25×`). All props MUST use `native_px / 4`.

## Castle Tile Grammar (`c_tile_1`..`c_tile_96`)

| Group | Tile IDs | Exact Usage |
| --- | --- | --- |
| Double-rim horizontal wall | `2`, `3` (pillar crown), `1` (right-side cap), `4` (left-side cap) | `y1` and `y2` cutaway walls; `4` left of doorways, `1` right of doorways |
| Double-rim vertical wall | `71` | Left (`x1`) and right (`x2`) cutaway side walls |
| Double-rim outer corners | `74` (NW), `75` (NE), `76` (SW), `77` (SE) | 4 corners of any 1-tile-thick cutaway room |
| Wall T-junctions | `78` (left wall → right), `79` (right wall → left), `80` (top → down), `81` (bottom → up) | Stepped side-wall buttresses and interior room partitions |
| North wall bricks (upper) | `5`, `6`, `8`, `21` (left shadow), `7` (pillar capital) | Row `y1 + 1`; always use `21` at `x1 + 1` |
| North wall frieze (lower) | `9`, `10`, `12`, `22` (left shadow), `11` (pillar shaft/lip) | Row `y1 + 2`; always use `22` at `x1 + 1` |
| Floor flagstones | `14`, `16`, `17`, `18` (left shadow), `19` (top shadow), `20` (top+left shadow) | Interior floor; `20` at `(x1+1, y1+3)` |
| Pillar floor base | `15` | Row `y1 + 3` directly beneath every wall pillar (`7` → `11` → `15`) |
| Iron floor grates | `13` (plain), `25` (left shadow), `28` (top shadow), `38` (top wall trim) | Cellar grates & drains (walkable) |
| Recessed north archway cap | `37` (left), `39` (right) | Row `y1` above recessed `c_bigdoor_1` so roofline stays sealed |
| Stone stairs | `82`, `83`, `84` (bright ascending), `86` (shaded L), `87` (shaded R) | Use `86` + `87` on `y2` south entrance steps |
| Water cisterns | `32..34`, `41`, `45..46` (wall-to-water), `42..44` (deep water) | Underground cellar cisterns (solid) |
| Framed crimson rugs | `88` (NW), `89` (N), `90` (NE), `91` (W), `92` (C), `93` (E), `94` (SW), `95` (S), `96` (SE) | Stamped on `overlay[][]` (`3×3` under dining tables, `2`-wide runners) |

## Dungeon Tile Grammar (`d_tile_1`..`d_tile_83`)

| Group | Tile IDs | Exact Usage |
| --- | --- | --- |
| Double-rim walls & corners | `72` (NW), `73` (NE), `74` (SW), `75` (SE), `2` (H), `67` (V), `4`/`1` (door caps) | Dark stone cutaway rooms (Forge, Cellar, Crypt) |
| Wall bricks & pillars | `5/6/8` (upper), `9/10/12` (frieze), `7` → `11` → `15` (pillar stack) | Pillar floor base `d_tile_15` is walkable |
| Floor & grate | `14`, `16`, `17`, `18` (L shadow), `19` (T shadow), `20` (TL shadow), `13` (grate) | Use `18` / `16` for doorway threshold |

## Prop Scale & Pixel Collider Calibration (`game/collision.js`)

Collider box from `(prop.x, prop.y)` (center-bottom anchor):
`x1 = x - left*w`, `x2 = x + right*w`, `y1 = y - top*h`, `y2 = y - bottom*h`

| Asset Key | `w × h` | Layer | Collider (`L, R, T, B`) | Placement / Sort Rule |
| --- | --- | --- | --- | --- |
| `c_table` | `96×102` | `prop` | `0.46, 0.46, 0.72, 0.03` | Tabletop items MUST use `sortOffset = (tableY - itemY) + 2` |
| `c_chair` | `49×48` | `floor` | none | Bake into static floor so NPCs stand beside tables cleanly |
| `c_pillar` | `38×151` | `prop` | `0.46, 0.46, 0.20, 0.02` | Pair with `c_pot_3` at `row + 0.36` |
| `c_pot_3` | `45×92` | `prop` | `0.42, 0.42, 0.36, 0.03` | Tight pot base; leaves overhang naturally |
| `c_bookshelf_1` | `114×162` | `prop` | `0.47, 0.47, 0.32, 0.02` | `y = floorRow + 0.46`, `sortOffset: -14` |
| `c_bookshelf_2` | `151×134` | `prop` | `0.47, 0.47, 0.38, 0.02` | `y = floorRow + 0.34`, `sortOffset: -14` |
| `c_barrel_1..3` | `58×74` | `prop` | `0.42, 0.42, 0.52, 0.04` | Overlap pairs diagonally (`+0.44, +0.34`) |
| `c_crate` | `66×76` | `prop` | `0.46, 0.46, 0.60, 0.04` | Use `56×64` for tight 3-crate corner pyramids |
| `c_chest_*` | `76×61` | `prop` | `0.46, 0.46, 0.62, 0.04` | Flush against back wall at `floorRow + 0.76` |
| `c_cand_1..3` | `90×118` | `prop` | `0.19, 0.19, 0.22, 0.02` | Collides only on brass tripod, NOT glow halo |
| `c_lever_1..4` | `72×52` | `prop` | `0.28, 0.28, 0.36, 0.06` | Place adjacent to floor grate (`c_tile_13`) |
| `c_bigdoor_1..3` | `128×169` | `prop` | none | `y = y1 + 3.26`, `sortOffset: -120` |
| `c_door_1..3` | `64×172` | `prop` | none | `y = y1 + 3.26`, `sortOffset: -120` |
| `c_window_3` | `92×97` | `wall` | none | `y = y1 + 2.74` (sill rests on frieze) |
| `c_flag_1` / `c_flag_2` | `46×67` / `44×97` | `wall` | none | `y = y1 + 2.42` / `y = y1 + 2.48` |
| `c_wtorch_1..4` | `42×75` | `wall` | none | `y = y1 + 2.44` |
| `c_torch_1..4` | `58×55` | `wall` | none | `y = y1 + 2.35` |
| `c_tcand_1..3` | `30×29` | `prop` | none | Tabletop only (`rb.tableItem`) |
| `c_plate_1..2` / `c_glass_1..2` | `22×17` / `17×20` | `prop` | none | Tabletop only (`rb.tableItem`) |
| `c_btn_1..2` / `c_key_1..2` | `58×58` / `32×34` | `floor` | none | Floor decals |
