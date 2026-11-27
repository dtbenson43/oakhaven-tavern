/**
 * @fileoverview Automated architectural QA, waypoint reachability, and multi-NPC collision stress tests
 * verifying zero under-table or prop-footprint clipping across Oakhaven rooms and the Tavern Sandbox.
 */

import { describe, expect, it } from "vitest";
import { createTownMap, WAYPOINTS, findTilePath, resolveDirtTile, TILE_SIZE } from "../../game/mapData.js";
import { validateRoom } from "../../game/roomBuilder.js";
import { CHARACTER_DEFS, Character, resolveCharacterSeparation } from "../../game/characters.js";
import { auditCharacterPropOverlaps, isPointClear } from "../../game/collision.js";
import { buildPresetIter1Legacy, buildPresetIter3Final } from "../../game/sandbox.js";

interface WaypointPos {
  col: number;
  row: number;
}

function runHeadlessNpcStress(
  map: unknown,
  waypoints: Record<string, WaypointPos>,
  npcIds: string[],
  frames = 600,
  dt = 1 / 30,
) {
  const wpList: WaypointPos[] = Object.values(waypoints);
  const chars = npcIds.map((id: string, idx: number) => {
    const def = CHARACTER_DEFS.find((d: { id: string }) => d.id === id) || CHARACTER_DEFS[idx];
    const ch = new Character({ ...def, startsHidden: false });
    const startWp = wpList[idx % wpList.length];
    ch.x = startWp.col * TILE_SIZE;
    ch.y = startWp.row * TILE_SIZE;
    ch.visible = true;
    ch.scripted = true;
    return ch;
  });

  // Deterministic pseudo-random generator for reproducible tests
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const timers = chars.map((_: unknown, i: number) => 0.1 + i * 0.25);

  let propClips = 0;
  let underTableClips = 0;
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch.path.length === 0) {
        timers[i] -= dt;
        if (timers[i] <= 0) {
          const wp = wpList[Math.floor(rand() * wpList.length)];
          ch.moveToWaypoint(
            map,
            { col: wp.col + (rand() - 0.5) * 0.55, row: wp.row + (rand() - 0.5) * 0.55 },
            1.1,
          );
          timers[i] = 0.8 + rand() * 1.4;
        }
      }
      ch.update(dt, map, { clips: {} }, chars);
    }
    resolveCharacterSeparation(chars, map, dt);
    const v = auditCharacterPropOverlaps(chars, map, 2.5);
    propClips += v.length;
    underTableClips += v.filter((x) => x.underProp && x.propKey === "c_table").length;
  }
  return { propClips, underTableClips };
}

describe("Oakhaven Room Architecture & Prop Collision Physics", () => {
  it("validates all three Oakhaven building interiors with 0 errors and 0 warnings", () => {
    const map = createTownMap();
    expect(map.rooms.length).toBe(3);

    for (const room of map.rooms) {
      const report = validateRoom(map, room, WAYPOINTS, findTilePath);
      expect(report.errors, `Room "${room.id}" errors`).toEqual([]);
      expect(report.warnings, `Room "${room.id}" warnings`).toEqual([]);
      expect(report.stats.walkablePercent).toBeGreaterThanOrEqual(45);
    }
  });

  it("keeps every Oakhaven waypoint clear of prop colliders and A*-reachable from Market Square", () => {
    const map = createTownMap();
    const origin = WAYPOINTS.tavern_door_outside;

    for (const [name, wp] of Object.entries(WAYPOINTS)) {
      const clear = isPointClear(map, wp.col * TILE_SIZE, wp.row * TILE_SIZE, 11);
      expect(clear, `Waypoint "${name}" (${wp.col}, ${wp.row}) should be clear`).toBe(true);

      const path = findTilePath(map, origin.col, origin.row, wp.col, wp.row);
      expect(path.length, `Waypoint "${name}" should be A*-reachable`).toBeGreaterThan(0);
    }
  });

  it("reproduces under-table clipping in Legacy mode and eliminates it (0 clips) in Iteration 3", () => {
    const npcIds = ["maren", "king", "rowan", "lyra", "bram", "alden"];

    // Legacy coarse tile-only mode demonstrably suffers prop & under-table clips
    const legacy = buildPresetIter1Legacy();
    const legacyRes = runHeadlessNpcStress(legacy.map, legacy.waypoints, npcIds, 600);
    expect(legacyRes.propClips).toBeGreaterThan(20);

    // Final Iteration 3 with pixel colliders + half-tile A* achieves 0 clips across 600 dense frames!
    const finalPreset = buildPresetIter3Final();
    const qa = validateRoom(finalPreset.map, finalPreset.room, finalPreset.waypoints, findTilePath);
    expect(qa.errors).toEqual([]);
    expect(qa.warnings).toEqual([]);

    const finalRes = runHeadlessNpcStress(finalPreset.map, finalPreset.waypoints, npcIds, 600);
    expect(finalRes.propClips).toBe(0);
    expect(finalRes.underTableClips).toBe(0);
  });

  it("achieves 0 prop/under-table clips inside the real Oakhaven Golden Tankard Tavern", () => {
    const map = createTownMap();
    const tavernWaypoints = Object.fromEntries(
      Object.entries(WAYPOINTS).filter(([k]) => k.startsWith("tavern_") && k !== "tavern_window_peek"),
    );
    const res = runHeadlessNpcStress(map, tavernWaypoints, ["maren", "king", "rowan", "lyra", "bram", "alden"], 600);
    expect(res.propClips).toBe(0);
    expect(res.underTableClips).toBe(0);
  });

  it("auto-tiles pure solid dirt (10/72) and inner grass corners (SW=3, SE=1, NE=7, NW=9) accurately for Meadow and Graveyard", () => {
    const allDirt = () => true;
    expect([10, 72]).toContain(resolveDirtTile(allDirt, 5, 5, "m"));
    expect([10, 72]).toContain(resolveDirtTile(allDirt, 5, 5, "g"));

    // Single diagonal inner grass corners (like (12,16) next to grass at (11,17))
    const missSW = (c: number, r: number) => !(c === 4 && r === 6);
    expect(resolveDirtTile(missSW, 5, 5, "m")).toBe(3);
    expect(resolveDirtTile(missSW, 5, 5, "g")).toBe(3);

    const missSE = (c: number, r: number) => !(c === 6 && r === 6);
    expect(resolveDirtTile(missSE, 5, 5, "m")).toBe(1);

    // Verify pack-specific differences on 23..47 (e.g., W+SE = 23 in Meadow, 31 in Graveyard)
    const westAndSE = (c: number, r: number) => !(c === 4 && r === 5) && !(c === 6 && r === 6);
    expect(resolveDirtTile(westAndSE, 5, 5, "m")).toBe(23);
    expect(resolveDirtTile(westAndSE, 5, 5, "g")).toBe(31);

    // Check actual Oakhaven Market corner (12, 16) beside grass (11, 17) & pure plaza interior (18, 17)
    const map = createTownMap();
    expect(map.ground[16][12]).toBe("m_tile_3");
    expect(["m_tile_10", "m_tile_72"]).toContain(map.ground[17][18]);

    // Check 3-way grass/dirt/water bridge bank corner tiles are stamped and properly solid off-deck
    expect(map.ground[14][2]).toBe("m_tile_bank_nw");
    expect(map.ground[14][4]).toBe("m_tile_bank_ne");
    expect(map.ground[16][2]).toBe("m_tile_bank_sw");
    expect(map.ground[16][4]).toBe("m_tile_bank_se");
    expect(map.terrainWalkable[14][2]).toBe(false);
    expect(map.terrainWalkable[16][4]).toBe(false);
    expect(map.terrainWalkable[15][2]).toBe(true);
  });

  it("smoothly resolves exact head-on opposite-direction NPC encounters (horizontal, vertical, 1-tile bridge & stationary blocker)", () => {
    const map = createTownMap();
    const mk = (id: string, col: number, row: number) => {
      const def = CHARACTER_DEFS.find((d: { id: string }) => d.id === id) || CHARACTER_DEFS[0];
      const ch = new Character({ ...def, startsHidden: false });
      ch.x = col * TILE_SIZE;
      ch.y = row * TILE_SIZE;
      ch.visible = true;
      ch.scripted = true;
      return ch;
    };

    const runPair = (
      aStart: [number, number],
      aGoal: [number, number],
      bStart: [number, number],
      bGoal: [number, number] | null,
      maxSteps = 320,
    ) => {
      const a = mk("maren", aStart[0], aStart[1]);
      const b = mk("tomas", bStart[0], bStart[1]);
      const pair = [a, b];
      a.moveToWaypoint(map, { col: aGoal[0], row: aGoal[1] }, 1.0);
      if (bGoal) b.moveToWaypoint(map, { col: bGoal[0], row: bGoal[1] }, 1.0);
      const dt = 1 / 30;
      let clips = 0;
      for (let f = 0; f < maxSteps; f++) {
        a.update(dt, map, { clips: {} }, pair);
        b.update(dt, map, { clips: {} }, pair);
        resolveCharacterSeparation(pair, map, dt);
        clips += auditCharacterPropOverlaps(pair, map, 2.5).length;
        if (a.path.length === 0 && (!bGoal || b.path.length === 0)) break;
      }
      return {
        aDist: Math.hypot(a.x - aGoal[0] * TILE_SIZE, a.y - aGoal[1] * TILE_SIZE),
        bDist: bGoal ? Math.hypot(b.x - bGoal[0] * TILE_SIZE, b.y - bGoal[1] * TILE_SIZE) : 0,
        aDone: a.path.length === 0,
        bDone: !bGoal || b.path.length === 0,
        clips,
      };
    };

    // 1. Exact collinear horizontal head-on on Market Road (dy === 0)
    const horiz = runPair([14.0, 15.6], [20.0, 15.6], [20.0, 15.6], [14.0, 15.6]);
    expect(horiz.aDone).toBe(true);
    expect(horiz.bDone).toBe(true);
    expect(horiz.aDist).toBeLessThan(20);
    expect(horiz.bDist).toBeLessThan(20);
    expect(horiz.clips).toBe(0);

    // 2. Exact collinear vertical head-on on Tavern Central Runner (dx === 0)
    const vert = runPair([18.0, 10.5], [18.0, 5.5], [18.0, 5.5], [18.0, 10.5]);
    expect(vert.aDone).toBe(true);
    expect(vert.bDone).toBe(true);
    expect(vert.aDist).toBeLessThan(20);
    expect(vert.bDist).toBeLessThan(20);
    expect(vert.clips).toBe(0);

    // 3. Narrow 1-tile Brookside Bridge exact head-on crossing (dy === 0)
    const bridge = runPair([1.3, 15.5], [5.5, 15.5], [5.5, 15.5], [1.3, 15.5]);
    expect(bridge.aDone).toBe(true);
    expect(bridge.bDone).toBe(true);
    expect(bridge.aDist).toBeLessThan(20);
    expect(bridge.bDist).toBeLessThan(20);
    expect(bridge.clips).toBe(0);

    // 4. Walking straight past a stationary NPC blocking the road
    const stationary = runPair([14.5, 15.6], [19.5, 15.6], [17.0, 15.6], null);
    expect(stationary.aDone).toBe(true);
    expect(stationary.aDist).toBeLessThan(20);
    expect(stationary.clips).toBe(0);
  });

  it("routes Guard Marcus cleanly into the Tavern from patrol_ne, road_east, and the Market Stall pocket without getting stuck", () => {
    const map = createTownMap();
    const def = CHARACTER_DEFS.find((d: { id: string }) => d.id === "marcus")!;
    const starts: [string, { col: number; row: number }][] = [
      ["patrol_ne", WAYPOINTS.patrol_ne],
      ["road_east", WAYPOINTS.road_east],
      ["stall_pocket", { col: 25.6, row: 16.9 }],
    ];
    for (const [label, start] of starts) {
      const marcus = new Character({ ...def, startsHidden: false });
      marcus.x = start.col * TILE_SIZE;
      marcus.y = start.row * TILE_SIZE;
      marcus.visible = true;
      marcus.scripted = true;
      marcus.moveToWaypoint(map, "tavern_door_inside", 1.48);
      for (let f = 0; f < 360 && marcus.path.length > 0; f++) {
        marcus.update(1 / 30, map, { clips: {} }, [marcus]);
      }
      expect(marcus.path.length, `Marcus from ${label} should reach tavern_door_inside`).toBe(0);
      const dist = Math.hypot(
        marcus.x - WAYPOINTS.tavern_door_inside.col * TILE_SIZE,
        marcus.y - WAYPOINTS.tavern_door_inside.row * TILE_SIZE,
      );
      expect(dist, `Marcus from ${label} distance to doorway`).toBeLessThan(20);
    }
  });
});
