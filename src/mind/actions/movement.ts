/**
 * @fileoverview Movement actions: location-to-location (`go_to`), spot-to-spot (`go_to_spot`),
 * and approaching a visible person in the same location (`move_closer`).
 */

import type { ActionOption } from "../types";
import { Npc } from "../models";
import type { ActionContext, ActionHandler } from "./types";

export const movementActions: ActionHandler = {
  kinds: ["go_to", "go_to_spot", "move_closer"],

  getOptions(ctx: ActionContext, npc: Npc): ActionOption[] {
    const options: ActionOption[] = [];
    const loc = ctx.world.getLocation(npc.locationId);

    // 1. Adjacent locations
    const neighborIds = [...loc.neighbors].sort((a, b) => a.localeCompare(b));
    for (const neighborId of neighborIds) {
      const dest = ctx.world.getLocation(neighborId);
      const mins = ctx.world.travelMinutes(loc.id, neighborId);
      options.push({
        id: `go_to:${neighborId}`,
        kind: "go_to",
        targetId: neighborId,
        description: `Travel to ${dest.name} (${mins} min walk)`,
      });
    }

    // 2. Other spots inside the same location
    const otherSpots = [...loc.spots.values()]
      .filter((spot) => spot.id !== npc.spotId)
      .sort((a, b) => a.id.localeCompare(b.id));
    for (const spot of otherSpots) {
      options.push({
        id: `go_to_spot:${spot.id}`,
        kind: "go_to_spot",
        targetId: spot.id,
        description: `Walk over to ${spot.name} inside ${loc.name}`,
      });
    }

    // 3. Approach visible people who are at a different spot in the same location
    const visibleOthers = [...ctx.world.npcs.values()]
      .filter(
        (other) =>
          other.id !== npc.id &&
          ctx.world.canSeeInLocation(npc, other.locationId, other.spotId) &&
          !ctx.world.inSameSpot(npc, other),
      )
      .sort((a, b) => a.id.localeCompare(b.id));
    for (const other of visibleOthers) {
      const otherSpot = loc.getSpot(other.spotId);
      options.push({
        id: `move_closer:${other.id}`,
        kind: "move_closer",
        targetId: other.id,
        description: `Walk over to ${other.name} at ${otherSpot.name} to get within earshot`,
      });
    }

    return options;
  },

  execute(ctx: ActionContext, npc: Npc, option: ActionOption): void {
    if (option.kind === "go_to") {
      if (!option.targetId) throw new Error("go_to requires a target location ID.");
      const origin = ctx.world.getLocation(npc.locationId);
      if (!origin.neighbors.has(option.targetId)) {
        throw new Error(`${option.targetId} is not adjacent to ${origin.id}.`);
      }
      const dest = ctx.world.getLocation(option.targetId);
      ctx.moveToLocation(npc, dest.id, `visiting ${dest.name}`);
      ctx.recordAction(npc, option.id, `Walked from ${origin.name} to ${dest.name}.`);
      return;
    }

    if (option.kind === "go_to_spot") {
      if (!option.targetId) throw new Error("go_to_spot requires a target spot ID.");
      const loc = ctx.world.getLocation(npc.locationId);
      const spot = loc.getSpot(option.targetId);
      if (spot.id === npc.spotId) throw new Error(`${npc.name} is already at ${spot.name}.`);
      ctx.moveToSpot(npc, spot.id, `standing at ${spot.name}`);
      ctx.recordAction(npc, option.id, `Walked over to ${spot.name} in ${loc.name}.`);
      return;
    }

    if (option.kind === "move_closer") {
      if (!option.targetId) throw new Error("move_closer requires a target NPC ID.");
      const target = ctx.world.getNpc(option.targetId);
      if (!ctx.world.canSeeInLocation(npc, target.locationId, target.spotId)) {
        throw new Error(`${target.name} is not visible in the current location.`);
      }
      if (ctx.world.inSameSpot(npc, target)) {
        throw new Error(`${npc.name} is already within earshot of ${target.name}.`);
      }
      const loc = ctx.world.getLocation(npc.locationId);
      const spot = loc.getSpot(target.spotId);
      ctx.moveToSpot(npc, target.spotId, `approaching ${target.name}`, target.id);
      ctx.recordAction(npc, option.id, `Walked over to ${target.name} at ${spot.name}.`);
    }
  },
};
