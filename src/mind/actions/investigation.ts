/**
 * @fileoverview Investigation actions: `inspect` physical objects (auto-approaching their spot)
 * and `search` the current location for hidden clues or hidden objects.
 */

import type { ActionOption } from "../types";
import { Npc, entities, tags } from "../models";
import type { ActionContext, ActionHandler } from "./types";

export const investigationActions: ActionHandler = {
  kinds: ["inspect", "search"],

  getOptions(ctx: ActionContext, npc: Npc): ActionOption[] {
    const options: ActionOption[] = [];
    const loc = ctx.world.getLocation(npc.locationId);

    // Inspectable objects visible in this location (hidden objects require prior discovery)
    const visibleObjects = [...ctx.world.objects.values()]
      .filter(
        (obj) =>
          obj.locationId === npc.locationId &&
          (!obj.hidden || obj.discoveredBy.has(npc.id)) &&
          ctx.world.canSeeInLocation(npc, obj.locationId, obj.spotId),
      )
      .sort((a, b) => a.id.localeCompare(b.id));

    for (const obj of visibleObjects) {
      const spot = loc.getSpot(obj.spotId);
      const spotNote = obj.spotId === npc.spotId ? "right here" : `over at ${spot.name}`;
      options.push({
        id: `inspect:${obj.id}`,
        kind: "inspect",
        targetId: obj.id,
        description: `Inspect ${obj.name} (${spotNote})`,
      });
    }

    // Generic search for hidden clues/objects in the current location
    options.push({
      id: "search",
      kind: "search",
      description: `Search ${loc.name} carefully for hidden details or clues`,
    });

    return options;
  },

  execute(ctx: ActionContext, npc: Npc, option: ActionOption): void {
    const loc = ctx.world.getLocation(npc.locationId);

    if (option.kind === "inspect") {
      if (!option.targetId) throw new Error("inspect requires a target object ID.");
      const obj = ctx.world.getObject(option.targetId);
      if (obj.locationId !== npc.locationId) {
        throw new Error(`${obj.name} is not in ${loc.name}.`);
      }
      if (obj.hidden && !obj.discoveredBy.has(npc.id)) {
        throw new Error(`${npc.name} has not discovered ${obj.name}.`);
      }
      if (!ctx.world.canSeeInLocation(npc, obj.locationId, obj.spotId)) {
        throw new Error(`${obj.name} is screened from view at another spot.`);
      }

      // Objects auto-approach: cross to the object's spot automatically if needed
      if (npc.spotId !== obj.spotId) {
        ctx.moveToSpot(npc, obj.spotId, `walking to inspect ${obj.name}`);
      }

      obj.inspectedBy.add(npc.id);
      const spot = loc.getSpot(obj.spotId);
      npc.setCurrentActivity(`inspecting ${obj.name}`, {
        locationId: loc.id,
        spotId: obj.spotId,
      });
      ctx.occupy(npc, 2);

      ctx.emit({
        locationId: loc.id,
        spotId: obj.spotId,
        actorId: npc.id,
        targetId: obj.id,
        actionKind: "inspect",
        objectiveDescription: `${npc.name} inspected ${obj.name} at ${spot.name} (${loc.name}).`,
        cues: [
          {
            modality: "inspection",
            reach: "actor_only",
            observerId: npc.id,
            text: obj.inspectionText,
            tags: tags("inspection", ...obj.tags),
            entityIds: entities(obj.id, ...obj.entityIds),
            salience: obj.salience,
          },
          {
            modality: "sight",
            reach: "same_location",
            excludeActor: true,
            text: `${npc.name} closely examined ${obj.name} at ${spot.name}.`,
            tags: tags("person", "inspection"),
            entityIds: entities(npc.id, obj.id),
            salience: { unexpectedness: 0.2, relationshipRelevance: 0.25 },
          },
        ],
      });

      ctx.recordAction(npc, option.id, `Inspected ${obj.name} at ${spot.name}.`);
      return;
    }

    if (option.kind === "search") {
      // Searching clears any unrelated conversation premise
      npc.setCurrentActivity(`searching ${loc.name}`, { locationId: loc.id });
      ctx.occupy(npc, 3);

      const foundClues = [...ctx.world.clues.values()].filter(
        (clue) =>
          clue.hidden &&
          clue.locationId === loc.id &&
          !clue.observedBy.has(npc.id) &&
          ctx.world.canSeeInLocation(npc, clue.locationId, clue.spotId),
      );
      const foundObjects = [...ctx.world.objects.values()].filter(
        (obj) =>
          obj.hidden &&
          obj.locationId === loc.id &&
          !obj.discoveredBy.has(npc.id) &&
          ctx.world.canSeeInLocation(npc, obj.locationId, obj.spotId),
      );

      const cues = [];
      for (const clue of foundClues) {
        clue.observedBy.add(npc.id);
        cues.push({
          modality: "inspection" as const,
          reach: "actor_only" as const,
          observerId: npc.id,
          text: clue.description,
          tags: tags("search", "clue", ...clue.tags),
          entityIds: entities(...clue.entityIds),
          salience: clue.salience,
        });
      }
      for (const obj of foundObjects) {
        obj.discoveredBy.add(npc.id);
        cues.push({
          modality: "inspection" as const,
          reach: "actor_only" as const,
          observerId: npc.id,
          text: `While searching ${loc.name}, you uncovered ${obj.name}: ${obj.description}`,
          tags: tags("search", "clue", ...obj.tags),
          entityIds: entities(obj.id, ...obj.entityIds),
          salience: obj.salience,
        });
      }

      const foundTotal = foundClues.length + foundObjects.length;
      if (foundTotal === 0) {
        cues.push({
          modality: "inspection" as const,
          reach: "actor_only" as const,
          observerId: npc.id,
          text: `You searched ${loc.name} carefully but found nothing new hidden here.`,
          tags: tags("search"),
          entityIds: entities(loc.id),
          salience: { unexpectedness: 0.15 },
        });
      }

      cues.push({
        modality: "sight" as const,
        reach: "same_location" as const,
        excludeActor: true,
        text: `${npc.name} searched around ${loc.name}.`,
        tags: tags("person", "search"),
        entityIds: entities(npc.id),
        salience: { unexpectedness: 0.25, relationshipRelevance: 0.25 },
      });

      ctx.emit({
        locationId: loc.id,
        spotId: npc.spotId,
        actorId: npc.id,
        actionKind: "search",
        objectiveDescription:
          foundTotal > 0
            ? `${npc.name} searched ${loc.name} and discovered ${foundTotal} hidden detail(s).`
            : `${npc.name} searched ${loc.name} and found nothing hidden.`,
        cues,
      });

      ctx.perception.observeLocation(ctx.world, npc);
      ctx.recordAction(
        npc,
        option.id,
        foundTotal > 0
          ? `Searched ${loc.name} and uncovered ${foundTotal} hidden detail(s).`
          : `Searched ${loc.name} and found nothing new.`,
      );
    }
  },
};
