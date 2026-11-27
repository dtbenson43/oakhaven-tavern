// Pixel-Space Prop Footprint Collisions, Sub-Tile Nav Checks & 2.5D Y-Sort Safety for Oakhaven
// Prevents NPCs from ever walking underneath tables, clipping potted plants/pillars, or cutting corners.

export const TILE_SIZE = 64;
export const SUB_TILE = 32; // Half-tile (32px) resolution for prop-aware A* routing
export const DEFAULT_CHAR_FOOT_RADIUS = 13;

/**
 * Normalized footprint collider ratios relative to (prop.x, prop.y) where:
 *   prop.x = horizontal sprite center
 *   prop.y = bottom edge of sprite
 *   collider = { x1: x - left*w, x2: x + right*w, y1: y - top*h, y2: y - bottom*h }
 *
 * Calibrated directly against the measured non-transparent artwork bounds of each pack asset
 * so foot circles stay strictly outside table legs/tabletops, barrels, crates, pillars, chests, etc.
 * Combined with Y-sorting at prop.y, this guarantees an NPC can NEVER render underneath a table.
 */
export const PROP_COLLIDER_PRESETS = {
  // Castle / Tavern / Study furnishings
  c_table:       { left: 0.46, right: 0.46, top: 0.72, bottom: 0.03 },
  c_pillar:      { left: 0.46, right: 0.46, top: 0.20, bottom: 0.02 },
  c_pot_1:       { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  c_pot_2:       { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  c_pot_3:       { left: 0.42, right: 0.42, top: 0.36, bottom: 0.03 },
  c_barrel_1:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  c_barrel_2:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  c_barrel_3:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  c_crate:       { left: 0.46, right: 0.46, top: 0.60, bottom: 0.04 },
  c_bookshelf_1: { left: 0.47, right: 0.47, top: 0.32, bottom: 0.02 },
  c_bookshelf_2: { left: 0.47, right: 0.47, top: 0.38, bottom: 0.02 },
  c_chest_closed:{ left: 0.46, right: 0.46, top: 0.62, bottom: 0.04 },
  c_chest_full1: { left: 0.46, right: 0.46, top: 0.62, bottom: 0.04 },
  c_chest_full2: { left: 0.46, right: 0.46, top: 0.62, bottom: 0.04 },
  c_chest_empty: { left: 0.46, right: 0.46, top: 0.62, bottom: 0.04 },
  c_chest_empty1:{ left: 0.46, right: 0.46, top: 0.62, bottom: 0.04 },
  // Floor candelabra sprite width (90px) includes wide light halo — collide tightly on brass stand only!
  c_cand_1:      { left: 0.19, right: 0.19, top: 0.22, bottom: 0.02 },
  c_cand_2:      { left: 0.19, right: 0.19, top: 0.22, bottom: 0.02 },
  c_cand_3:      { left: 0.19, right: 0.19, top: 0.22, bottom: 0.02 },
  c_lever_1:     { left: 0.28, right: 0.28, top: 0.36, bottom: 0.06 },
  c_lever_2:     { left: 0.28, right: 0.28, top: 0.36, bottom: 0.06 },
  c_lever_3:     { left: 0.28, right: 0.28, top: 0.36, bottom: 0.06 },
  c_lever_4:     { left: 0.28, right: 0.28, top: 0.36, bottom: 0.06 },

  // Dungeon / Forge props
  d_barrel_1:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  d_barrel_2:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  d_barrel_3:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  d_crate:       { left: 0.46, right: 0.46, top: 0.60, bottom: 0.04 },
  d_pot_1:       { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  d_pot_2:       { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },

  // Outdoor / Meadow / Village props
  m_fireplace:   { left: 0.44, right: 0.44, top: 0.70, bottom: 0.08 },
  m_barrel_1:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  m_barrel_2:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  m_crate:       { left: 0.46, right: 0.46, top: 0.60, bottom: 0.04 },
  m_tent:        { left: 0.42, right: 0.42, top: 0.52, bottom: 0.06 },
  gecko_tree:    { left: 0.18, right: 0.18, top: 0.24, bottom: 0.04 },
  m_tree_1:      { left: 0.20, right: 0.20, top: 0.22, bottom: 0.04 },
  m_tree_2:      { left: 0.20, right: 0.20, top: 0.22, bottom: 0.04 },
  m_tree_3:      { left: 0.22, right: 0.22, top: 0.24, bottom: 0.04 },
  m_tree_4:      { left: 0.22, right: 0.22, top: 0.24, bottom: 0.04 },
  m_tree_5:      { left: 0.36, right: 0.36, top: 0.44, bottom: 0.06 },
  m_tree_6:      { left: 0.36, right: 0.36, top: 0.44, bottom: 0.06 },
  m_bush_1:      { left: 0.34, right: 0.34, top: 0.38, bottom: 0.06 },
  m_bush_2:      { left: 0.34, right: 0.34, top: 0.38, bottom: 0.06 },
  m_bush_3:      { left: 0.34, right: 0.34, top: 0.38, bottom: 0.06 },
  m_bush_4:      { left: 0.34, right: 0.34, top: 0.38, bottom: 0.06 },
  m_stone_3:     { left: 0.40, right: 0.40, top: 0.44, bottom: 0.06 },

  // Graveyard biome props (128px native -> /2 scale)
  g_barrel_1:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  g_barrel_2:    { left: 0.42, right: 0.42, top: 0.52, bottom: 0.04 },
  g_crate:       { left: 0.46, right: 0.46, top: 0.60, bottom: 0.04 },
  g_bush_1:      { left: 0.34, right: 0.34, top: 0.38, bottom: 0.06 },
  g_bush_2:      { left: 0.34, right: 0.34, top: 0.38, bottom: 0.06 },
  g_stone_2:     { left: 0.40, right: 0.40, top: 0.44, bottom: 0.06 },
  g_tomb_1:      { left: 0.36, right: 0.36, top: 0.24, bottom: 0.04 },
  g_tomb_2:      { left: 0.40, right: 0.40, top: 0.32, bottom: 0.04 },
  g_tomb_3:      { left: 0.36, right: 0.36, top: 0.30, bottom: 0.04 },
  g_tomb_4:      { left: 0.36, right: 0.36, top: 0.44, bottom: 0.04 },
  g_tomb_5:      { left: 0.34, right: 0.34, top: 0.36, bottom: 0.04 },
  g_coffin:      { left: 0.40, right: 0.40, top: 0.40, bottom: 0.04 },
  g_scarecrow:   { left: 0.22, right: 0.22, top: 0.26, bottom: 0.04 },
  g_tree_1:      { left: 0.20, right: 0.20, top: 0.22, bottom: 0.04 },
  g_tree_2:      { left: 0.20, right: 0.20, top: 0.22, bottom: 0.04 },
  g_tree_3:      { left: 0.22, right: 0.22, top: 0.24, bottom: 0.04 },
  g_tree_4:      { left: 0.22, right: 0.22, top: 0.24, bottom: 0.04 },
  g_tree_5:      { left: 0.22, right: 0.22, top: 0.22, bottom: 0.04 },
  g_tree_6:      { left: 0.22, right: 0.22, top: 0.22, bottom: 0.04 },
  g_tree_7:      { left: 0.22, right: 0.22, top: 0.22, bottom: 0.04 },
  g_tree_8:      { left: 0.36, right: 0.36, top: 0.44, bottom: 0.06 },
};

/**
 * Returns the world-space pixel AABB collider `{ x1, y1, x2, y2 }` for a map prop,
 * or `null` for non-solid props (wall decor, floor decals, stools, tabletop dishes, doors).
 */
export function getPropCollider(prop) {
  if (!prop || prop.collider === false || prop.noCollide) return null;
  if (prop.collider && typeof prop.collider === "object") {
    return prop.collider;
  }
  if (prop.layer !== "prop") return null;

  const preset = PROP_COLLIDER_PRESETS[prop.key];
  if (!preset) return null;
  return {
    x1: prop.x - prop.w * preset.left,
    x2: prop.x + prop.w * preset.right,
    y1: prop.y - prop.h * preset.top,
    y2: prop.y - prop.h * preset.bottom,
  };
}

/**
 * Returns the effective Y-sort value used by TownRenderer for a prop.
 */
export function getPropSortY(prop) {
  return prop.y + (prop.sortOffset || 0);
}

/**
 * Collects all active solid prop colliders on a map (cached by prop count + mutation counter if desired,
 * or computed fast inline since rooms have ~20–120 props).
 */
export function getMapPropColliders(map) {
  const out = [];
  if (!map?.props) return out;
  for (const prop of map.props) {
    const box = getPropCollider(prop);
    if (box) out.push({ prop, box });
  }
  return out;
}

/**
 * Checks whether tile (c, r) is blocked by terrain / architecture (walls, water, fences, manual walk overrides).
 * Uses `map.terrainWalkable` when available so tile-wall checks never falsely double-block open floor next to props;
 * falls back to `map.walkable` if `terrainWalkable` was not populated.
 */
export function isTerrainTileWalkable(map, c, r) {
  if (c < 0 || c >= map.cols || r < 0 || r >= map.rows) return false;
  if (map.terrainWalkable) return Boolean(map.terrainWalkable[r]?.[c]);
  return Boolean(map.walkable[r]?.[c]);
}

/**
 * Tests circle (x, y, radius) against AABB box { x1, y1, x2, y2 }.
 */
export function circleIntersectsBox(x, y, radius, box) {
  const cx = Math.max(box.x1, Math.min(x, box.x2));
  const cy = Math.max(box.y1, Math.min(y, box.y2));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy < radius * radius;
}

/**
 * Returns true if a character foot circle (x, y, radius) is completely clear of:
 *   1. All unwalkable architectural terrain tiles (walls, water, fences)
 *   2. All solid prop pixel colliders
 */
export function isPointClear(map, x, y, radius = DEFAULT_CHAR_FOOT_RADIUS) {
  const wallPad = Math.max(4, radius * 0.72);
  const samples = [
    [x, y],
    [x - wallPad, y],
    [x + wallPad, y],
    [x, y - wallPad],
    [x, y + wallPad],
  ];
  for (const [sx, sy] of samples) {
    const tc = Math.floor(sx / TILE_SIZE);
    const tr = Math.floor(sy / TILE_SIZE);
    if (!isTerrainTileWalkable(map, tc, tr)) return false;
  }

  for (const prop of map.props || []) {
    const box = getPropCollider(prop);
    if (!box) continue;
    if (circleIntersectsBox(x, y, radius, box)) return false;
  }
  return true;
}

/**
 * Pushes a circle (x, y, radius) out of a single AABB via Minimum Translation Vector (MTV).
 */
function pushCircleOutOfBox(x, y, radius, box) {
  const cx = Math.max(box.x1, Math.min(x, box.x2));
  const cy = Math.max(box.y1, Math.min(y, box.y2));
  const dx = x - cx;
  const dy = y - cy;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) return { x, y, hit: false };

  // Circle center is strictly inside the box — push out along shallowest face
  if (distSq < 1e-6) {
    const dLeft = x - box.x1;
    const dRight = box.x2 - x;
    const dTop = y - box.y1;
    const dBottom = box.y2 - y;
    const minD = Math.min(dLeft, dRight, dTop, dBottom);
    if (minD === dLeft) return { x: box.x1 - radius - 0.5, y, hit: true };
    if (minD === dRight) return { x: box.x2 + radius + 0.5, y, hit: true };
    if (minD === dTop) return { x, y: box.y1 - radius - 0.5, hit: true };
    return { x, y: box.y2 + radius + 0.5, hit: true };
  }

  const dist = Math.sqrt(distSq);
  const push = radius - dist + 0.25;
  return {
    x: x + (dx / dist) * push,
    y: y + (dy / dist) * push,
    hit: true,
  };
}

/**
 * Smoothly resolves a character's foot position against BOTH architectural walls and pixel prop colliders.
 * Safe to call every frame after movement, knockback, or personal-space separation.
 */
export function resolveEntityCollisions(ch, map, radius = null) {
  if (!ch || !map || ch.isFlying || ch.bodyRadius === 0) return false;
  const r = radius ?? Math.min(DEFAULT_CHAR_FOOT_RADIUS, Math.max(9, (ch.bodyRadius || 16) * 0.78));
  let x = ch.x;
  let y = ch.y;
  let hitAny = false;

  for (let pass = 0; pass < 3; pass++) {
    let hitThisPass = false;

    // 1. Push out of solid prop pixel colliders
    for (const prop of map.props || []) {
      const box = getPropCollider(prop);
      if (!box) continue;
      const res = pushCircleOutOfBox(x, y, r, box);
      if (res.hit) {
        x = res.x;
        y = res.y;
        hitThisPass = true;
        hitAny = true;
      }
    }

    // 2. Push out of surrounding unwalkable terrain tiles (walls, water, fences)
    const wallR = Math.max(6, r * 0.75);
    const minC = Math.max(0, Math.floor((x - wallR) / TILE_SIZE));
    const maxC = Math.min(map.cols - 1, Math.floor((x + wallR) / TILE_SIZE));
    const minR = Math.max(0, Math.floor((y - wallR) / TILE_SIZE));
    const maxR = Math.min(map.rows - 1, Math.floor((y + wallR) / TILE_SIZE));
    for (let tr = minR; tr <= maxR; tr++) {
      for (let tc = minC; tc <= maxC; tc++) {
        if (isTerrainTileWalkable(map, tc, tr)) continue;
        const tileBox = {
          x1: tc * TILE_SIZE,
          y1: tr * TILE_SIZE,
          x2: (tc + 1) * TILE_SIZE,
          y2: (tr + 1) * TILE_SIZE,
        };
        const res = pushCircleOutOfBox(x, y, wallR, tileBox);
        if (res.hit) {
          x = res.x;
          y = res.y;
          hitThisPass = true;
          hitAny = true;
        }
      }
    }

    if (!hitThisPass) break;
  }

  // Clamp within world bounds
  x = Math.max(r, Math.min(map.cols * TILE_SIZE - r, x));
  y = Math.max(r, Math.min(map.rows * TILE_SIZE - r, y));
  ch.x = x;
  ch.y = y;
  return hitAny;
}

/**
 * Snaps an arbitrary world point (x, y) to the nearest clear point outside walls & prop colliders.
 * Useful for keeping waypoints, idle fidgets, and click-to-walk targets cleanly walkable.
 */
export function snapToClearPoint(map, x, y, radius = DEFAULT_CHAR_FOOT_RADIUS) {
  if (isPointClear(map, x, y, radius)) return { x, y };

  // First try direct MTV push-out
  const probe = { x, y, bodyRadius: radius / 0.78, isFlying: false };
  resolveEntityCollisions(probe, map, radius);
  if (isPointClear(map, probe.x, probe.y, radius)) {
    return { x: probe.x, y: probe.y };
  }

  // Expanding concentric search rings (12px increments up to 2.5 tiles)
  for (let dist = 12; dist <= TILE_SIZE * 2.5; dist += 12) {
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const nx = x + Math.cos(a) * dist;
      const ny = y + Math.sin(a) * dist;
      if (isPointClear(map, nx, ny, radius)) {
        return { x: nx, y: ny };
      }
    }
  }
  return { x, y };
}

/**
 * Audits all visible grounded characters against all solid prop colliders & flags any penetration > tolerancePx
 * (e.g., an NPC clipping inside/underneath a table). Used by the Sandbox HUD and automated QA tests!
 */
export function auditCharacterPropOverlaps(chars, map, tolerancePx = 2.5) {
  const violations = [];
  const colliders = getMapPropColliders(map);

  for (const ch of chars) {
    if (!ch.visible || ch.isFlying || ch.bodyRadius === 0) continue;
    const r = Math.min(DEFAULT_CHAR_FOOT_RADIUS, Math.max(9, (ch.bodyRadius || 16) * 0.78));
    const checkR = Math.max(1, r - tolerancePx);

    for (const { prop, box } of colliders) {
      if (circleIntersectsBox(ch.x, ch.y, checkR, box)) {
        const underProp = (ch.y + 4) < getPropSortY(prop);
        violations.push({
          charId: ch.id,
          charName: ch.name,
          propKey: prop.key,
          propId: prop.id || null,
          underProp,
          charX: Math.round(ch.x),
          charY: Math.round(ch.y),
        });
      }
    }
  }
  return violations;
}
