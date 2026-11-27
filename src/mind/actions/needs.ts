/**
 * @fileoverview Self-care, routine, and baseline actions:
 * `eat`, `sleep`, `wait`, `continue_current_activity`, and `follow_schedule`.
 */

import type { ActionOption } from "../types";
import { Npc, entities, tags } from "../models";
import { isCurrentActivityValid, type ActionContext, type ActionHandler } from "./types";

export const needsAndRoutineActions: ActionHandler = {
  kinds: ["eat", "sleep", "wait", "continue_current_activity", "follow_schedule"],

  getOptions(ctx: ActionContext, npc: Npc): ActionOption[] {
    const options: ActionOption[] = [];

    // 1. Continue standing activity (only if not in a transient action and premise still holds)
    if (isCurrentActivityValid(ctx.world, npc)) {
      options.push({
        id: "continue_current_activity",
        kind: "continue_current_activity",
        description: `Continue ${npc.currentActivity}`,
      });
    }

    // 2. Follow active daily schedule block
    const occurrence = ctx.scheduleSystem.resolve(ctx.world, npc);
    if (occurrence) {
      const entry = occurrence.entry;
      const dest = ctx.world.getLocation(entry.destinationId);
      const targetSpotId = ctx.scheduleSystem.targetSpotId(ctx.world, entry);
      const targetSpot = dest.getSpot(targetSpotId);

      if (npc.locationId !== entry.destinationId) {
        const path = ctx.routePlanner.shortestPath(ctx.world, npc.locationId, entry.destinationId);
        const nextHop = ctx.world.getLocation(path[1]);
        options.push({
          id: `follow_schedule:${entry.id}:step`,
          kind: "follow_schedule",
          targetId: nextHop.id,
          scheduleEntryId: entry.id,
          description: `Follow routine: head toward ${dest.name} via ${nextHop.name} for ${entry.activity}`,
        });
      } else if (entry.spotId && npc.spotId !== entry.spotId) {
        options.push({
          id: `follow_schedule:${entry.id}:spot`,
          kind: "follow_schedule",
          targetId: entry.spotId,
          scheduleEntryId: entry.id,
          description: `Follow routine: walk to ${targetSpot.name} to begin ${entry.activity}`,
        });
      } else if (npc.scheduleRuntime.status !== "active") {
        options.push({
          id: `follow_schedule:${entry.id}:begin`,
          kind: "follow_schedule",
          targetId: entry.destinationId,
          scheduleEntryId: entry.id,
          description: `Follow routine: begin ${entry.activity} here at ${targetSpot.name}`,
        });
      }
    }

    // 3. Eat (requires food rations)
    if (npc.foodRations > 0 && npc.needs.hunger >= 0.2) {
      options.push({
        id: "eat",
        kind: "eat",
        description: `Eat a ration (${npc.foodRations} remaining) to ease hunger`,
      });
    }

    // 4. Sleep (when noticeably tired or scheduled for sleep)
    if (npc.needs.fatigue >= 0.35 || occurrence?.entry.kind === "sleep") {
      options.push({
        id: "sleep",
        kind: "sleep",
        description: "Rest and sleep to recover energy",
      });
    }

    // 5. Wait (always available safe fallback)
    options.push({
      id: "wait",
      kind: "wait",
      description: "Pause and observe what happens nearby",
    });

    return options;
  },

  execute(ctx: ActionContext, npc: Npc, option: ActionOption): void {
    const loc = ctx.world.getLocation(npc.locationId);

    if (option.kind === "continue_current_activity") {
      if (!isCurrentActivityValid(ctx.world, npc)) {
        throw new Error(`Current activity '${npc.currentActivity}' is no longer valid to continue.`);
      }
      ctx.occupy(npc, 5);
      ctx.recordAction(npc, option.id, `Continued ${npc.currentActivity}.`);
      return;
    }

    if (option.kind === "wait") {
      npc.beginTemporaryActivity("waiting", ctx.world.minute + 5);
      ctx.occupy(npc, 5);
      ctx.recordAction(npc, option.id, `Paused briefly at ${loc.getSpot(npc.spotId).name}.`);
      return;
    }

    if (option.kind === "eat") {
      if (npc.foodRations <= 0) throw new Error(`${npc.name} has no food rations to eat.`);
      npc.foodRations -= 1;
      npc.resetNeed("hunger");
      npc.beginTemporaryActivity("eating", ctx.world.minute + 4);
      ctx.occupy(npc, 4);
      ctx.emit({
        locationId: npc.locationId,
        spotId: npc.spotId,
        actorId: npc.id,
        actionKind: "eat",
        objectiveDescription: `${npc.name} ate a meal at ${loc.getSpot(npc.spotId).name} (${loc.name}).`,
        cues: [
          {
            modality: "sight",
            reach: "same_location",
            excludeActor: true,
            text: `${npc.name} paused to eat at ${loc.getSpot(npc.spotId).name}.`,
            tags: tags("person", "eat"),
            entityIds: entities(npc.id),
            salience: { unexpectedness: 0.08 },
          },
        ],
      });
      ctx.recordAction(npc, option.id, `Ate a ration at ${loc.name}.`, "hunger");
      return;
    }

    if (option.kind === "sleep") {
      npc.resetNeed("fatigue");
      npc.beginTemporaryActivity("sleeping", ctx.world.minute + 45);
      ctx.occupy(npc, 45);
      ctx.emit({
        locationId: npc.locationId,
        spotId: npc.spotId,
        actorId: npc.id,
        actionKind: "sleep",
        objectiveDescription: `${npc.name} rested at ${loc.getSpot(npc.spotId).name} (${loc.name}).`,
        cues: [],
      });
      ctx.recordAction(npc, option.id, `Rested at ${loc.name}.`, "fatigue");
      return;
    }

    if (option.kind === "follow_schedule") {
      const occurrence = ctx.scheduleSystem.resolve(ctx.world, npc);
      if (!occurrence || occurrence.entry.id !== option.scheduleEntryId) {
        throw new Error(`Schedule entry '${option.scheduleEntryId}' is no longer active.`);
      }
      const entry = occurrence.entry;
      const dest = ctx.world.getLocation(entry.destinationId);

      if (option.id.endsWith(":step")) {
        const path = ctx.routePlanner.shortestPath(ctx.world, npc.locationId, entry.destinationId);
        if (path.length < 2) throw new Error(`Already at ${dest.name}.`);
        npc.scheduleRuntime.status = "travelling";
        ctx.moveToLocation(npc, path[1], `heading to ${dest.name} for ${entry.activity}`);
        ctx.recordAction(
          npc,
          option.id,
          `Headed toward ${dest.name} via ${ctx.world.getLocation(path[1]).name} for ${entry.activity}.`,
        );
        return;
      }

      if (option.id.endsWith(":spot")) {
        if (!entry.spotId || npc.locationId !== entry.destinationId) {
          throw new Error(`Cannot move to routine spot outside ${dest.name}.`);
        }
        npc.scheduleRuntime.status = "travelling";
        ctx.moveToSpot(npc, entry.spotId, `heading to ${dest.getSpot(entry.spotId).name}`);
        // Immediately activate routine once arriving at the spot
        npc.scheduleRuntime.status = "active";
        npc.setCurrentActivity(entry.activity, {
          locationId: entry.destinationId,
          spotId: entry.spotId,
        });
        npc.currentGoal = entry.goal;
        ctx.recordAction(
          npc,
          option.id,
          `Moved to ${dest.getSpot(entry.spotId).name} and began ${entry.activity}.`,
        );
        return;
      }

      // :begin
      if (!ctx.scheduleSystem.isAtRoutineSpot(npc, entry)) {
        throw new Error(`${npc.name} is not at the routine location/spot yet.`);
      }
      npc.scheduleRuntime.status = "active";
      npc.currentGoal = entry.goal;
      if (entry.kind === "sleep") {
        npc.resetNeed("fatigue");
        npc.beginTemporaryActivity("sleeping", ctx.world.minute + 45);
        ctx.occupy(npc, 45);
        ctx.recordAction(npc, option.id, `Began scheduled sleep: ${entry.activity}.`, "fatigue");
      } else {
        npc.setCurrentActivity(entry.activity, {
          locationId: entry.destinationId,
          spotId: entry.spotId,
        });
        ctx.occupy(npc, 5);
        ctx.recordAction(npc, option.id, `Began routine: ${entry.activity} at ${dest.name}.`);
      }
    }
  },
};
