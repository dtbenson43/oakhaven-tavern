/**
 * @fileoverview Social actions: spot-local conversation (`talk_to`).
 *
 * Invariant:
 * - Conversation requires sharing the exact same Spot (`world.inSameSpot`).
 * - Spoken dialogue propagates with `reach: "same_spot"`, so characters across the room
 *   do not automatically eavesdrop on a quiet conversation.
 */

import type { ActionOption } from "../types";
import { Npc, entities, tags } from "../models";
import type { ActionContext, ActionHandler } from "./types";

export const socialActions: ActionHandler = {
  kinds: ["talk_to"],

  getOptions(ctx: ActionContext, npc: Npc): ActionOption[] {
    const loc = ctx.world.getLocation(npc.locationId);
    const spot = loc.getSpot(npc.spotId);
    return [...ctx.world.npcs.values()]
      .filter((other) => other.id !== npc.id && ctx.world.inSameSpot(npc, other))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((other) => ({
        id: `talk_to:${other.id}`,
        kind: "talk_to" as const,
        targetId: other.id,
        description: `Speak with ${other.name} right here at ${spot.name}`,
      }));
  },

  execute(ctx: ActionContext, npc: Npc, option: ActionOption, speech?: string): void {
    if (!option.targetId) throw new Error("talk_to requires a target NPC ID.");
    const target = ctx.world.getNpc(option.targetId);
    if (!ctx.world.inSameSpot(npc, target)) {
      throw new Error(`${target.name} is not at the same spot as ${npc.name}.`);
    }

    const loc = ctx.world.getLocation(npc.locationId);
    const spot = loc.getSpot(npc.spotId);
    const line = speech?.trim() || `Good evening, ${target.name}.`;

    npc.setCurrentActivity(`talking with ${target.name}`, {
      targetNpcId: target.id,
      locationId: npc.locationId,
      spotId: npc.spotId,
    });
    ctx.occupy(npc, 2);

    ctx.emit({
      locationId: npc.locationId,
      spotId: npc.spotId,
      actorId: npc.id,
      targetId: target.id,
      actionKind: "talk_to",
      speech: line,
      objectiveDescription: `${npc.name} spoke to ${target.name} at ${spot.name} (${loc.name}): "${line}"`,
      cues: [
        {
          modality: "speech",
          reach: "actor_only",
          observerId: target.id,
          text: `${npc.name} said to you: "${line}"`,
          tags: tags("speech", "conversation", "addressed"),
          entityIds: entities(npc.id, target.id),
          salience: {
            unexpectedness: 0.45,
            relationshipRelevance: 0.85,
            goalRelevance: 0.45,
          },
          data: { speakerId: npc.id, listenerId: target.id },
        },
        {
          modality: "speech",
          reach: "same_spot",
          excludeActor: true,
          excludeNpcIds: entities(target.id),
          text: `Overheard ${npc.name} say to ${target.name}: "${line}"`,
          tags: tags("speech", "conversation", "overheard"),
          entityIds: entities(npc.id, target.id),
          salience: {
            unexpectedness: 0.2,
            relationshipRelevance: 0.2,
          },
          data: { speakerId: npc.id, listenerId: target.id },
        },
      ],
    });

    ctx.recordAction(npc, option.id, `Spoke to ${target.name} at ${spot.name}: "${line}"`);
  },
};
