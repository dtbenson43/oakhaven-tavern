/**
 * @fileoverview Composable ActionRegistry uniting affordance generation and execution.
 */

import type { ActionKind, ActionOption, NeedLevels, WorldEvent } from "../types";
import { Npc, entities, tags } from "../models";
import { PerceptionSystem } from "../perception";
import { ScheduleSystem } from "../schedules";
import { RoutePlanner, WorldState } from "../world";
import { movementActions } from "./movement";
import { socialActions } from "./social";
import { investigationActions } from "./investigation";
import { needsAndRoutineActions } from "./needs";
import type { ActionContext, ActionHandler } from "./types";

export class ActionRegistry {
  private readonly handlers: ActionHandler[];
  private readonly byKind = new Map<ActionKind, ActionHandler>();
  private readonly context: ActionContext;

  constructor(
    readonly world: WorldState,
    readonly perception: PerceptionSystem,
    readonly routePlanner: RoutePlanner,
    readonly scheduleSystem: ScheduleSystem,
    handlers: ActionHandler[] = [
      needsAndRoutineActions,
      socialActions,
      investigationActions,
      movementActions,
    ],
  ) {
    this.handlers = handlers;
    for (const handler of handlers) {
      for (const kind of handler.kinds) {
        this.byKind.set(kind, handler);
      }
    }
    this.context = {
      world,
      perception,
      routePlanner,
      scheduleSystem,
      occupy: (npc, minutes) => this.occupy(npc, minutes),
      recordAction: (npc, actionId, description, satisfiedNeed) =>
        this.recordAction(npc, actionId, description, satisfiedNeed),
      emit: (event) => this.emit(event),
      moveToLocation: (npc, destId, label) => this.moveToLocation(npc, destId, label),
      moveToSpot: (npc, spotId, label, approachedId) =>
        this.moveToSpot(npc, spotId, label, approachedId),
    };
  }

  getAvailableActions(npc: Npc): ActionOption[] {
    const options: ActionOption[] = [];
    for (const handler of this.handlers) {
      options.push(...handler.getOptions(this.context, npc));
    }
    return options;
  }

  execute(npc: Npc, option: ActionOption, speech?: string): void {
    const handler = this.byKind.get(option.kind);
    if (!handler) throw new Error(`No handler registered for action kind '${option.kind}'.`);
    handler.execute(this.context, npc, option, speech);
  }

  emit(event: Omit<WorldEvent, "id" | "minute">): WorldEvent {
    const full: WorldEvent = {
      id: this.world.nextEventId(),
      minute: this.world.minute,
      ...event,
    };
    this.world.recordEvent(full);
    this.perception.deliver(this.world, full);
    return full;
  }

  private occupy(npc: Npc, minutes: number): void {
    npc.busyUntilMinute = Math.max(npc.busyUntilMinute, this.world.minute + minutes);
  }

  private recordAction(
    npc: Npc,
    actionId: string,
    description: string,
    satisfiedNeed?: keyof NeedLevels,
  ): void {
    const record = {
      id: this.world.nextActionId(),
      minute: this.world.minute,
      actionId,
      description,
      ...(satisfiedNeed ? { satisfiedNeed } : {}),
    };
    npc.mind.recentActions.push(record);
    npc.mind.actionArchive.push(record);
    if (npc.mind.recentActions.length > 10) {
      npc.mind.recentActions.splice(0, npc.mind.recentActions.length - 10);
    }
  }

  private moveToLocation(npc: Npc, destinationId: string, activityLabel?: string): void {
    const origin = this.world.getLocation(npc.locationId);
    const originSpotId = npc.spotId;
    const dest = this.world.getLocation(destinationId);
    const travelMins = this.world.travelMinutes(origin.id, dest.id);

    this.emit({
      locationId: origin.id,
      spotId: originSpotId,
      actorId: npc.id,
      targetId: dest.id,
      actionKind: "go_to",
      objectiveDescription: `${npc.name} left ${origin.name} heading toward ${dest.name}.`,
      cues: [
        {
          modality: "sight",
          reach: "same_location",
          excludeActor: true,
          text: `${npc.name} left ${origin.name} toward ${dest.name}.`,
          tags: tags("person", "movement", "departure"),
          entityIds: entities(npc.id, dest.id),
          salience: { unexpectedness: 0.12, relationshipRelevance: 0.25 },
        },
      ],
    });

    npc.locationId = dest.id;
    npc.spotId = dest.entranceSpotId;
    if (activityLabel) npc.setCurrentActivity(activityLabel, { locationId: dest.id });
    this.occupy(npc, travelMins);

    const entranceSpot = dest.getEntranceSpot();
    this.emit({
      locationId: dest.id,
      spotId: entranceSpot.id,
      actorId: npc.id,
      targetId: dest.id,
      actionKind: "go_to",
      objectiveDescription: `${npc.name} arrived at ${dest.name} (${entranceSpot.name}).`,
      cues: [
        {
          modality: "sight",
          reach: "same_location",
          excludeActor: true,
          text: `${npc.name} arrived at ${dest.name} by ${entranceSpot.name}.`,
          tags: tags("person", "movement", "arrival"),
          entityIds: entities(npc.id),
          salience: { unexpectedness: 0.15, relationshipRelevance: 0.3 },
        },
        {
          modality: "sight",
          reach: "actor_only",
          observerId: npc.id,
          text: `You arrived at ${dest.name} (${entranceSpot.name}).`,
          tags: tags("arrival", "movement"),
          entityIds: entities(dest.id),
          salience: { goalRelevance: 0.62 },
        },
      ],
    });

    this.perception.observeLocation(this.world, npc);
  }

  private moveToSpot(
    npc: Npc,
    spotId: string,
    activityLabel?: string,
    approachedNpcId?: string,
  ): void {
    const loc = this.world.getLocation(npc.locationId);
    const destSpot = loc.getSpot(spotId);
    npc.spotId = destSpot.id;
    if (activityLabel) {
      npc.setCurrentActivity(activityLabel, { locationId: loc.id, spotId: destSpot.id });
    }
    this.occupy(npc, 1);

    const approached = approachedNpcId ? this.world.npcs.get(approachedNpcId) : undefined;
    const cues = [
      {
        modality: "sight" as const,
        reach: "same_location" as const,
        excludeActor: true,
        text: approached
          ? `${npc.name} walked over to join ${approached.name} at ${destSpot.name}.`
          : `${npc.name} crossed ${loc.name} to ${destSpot.name}.`,
        tags: approached
          ? tags("person", "movement", "approach")
          : tags("person", "movement"),
        entityIds: approached ? entities(npc.id, approached.id) : entities(npc.id),
        salience: approached
          ? { unexpectedness: 0.25, relationshipRelevance: 0.55 }
          : { unexpectedness: 0.12 },
      },
      {
        modality: "sight" as const,
        reach: "actor_only" as const,
        observerId: npc.id,
        text: approached
          ? `You stepped over to ${destSpot.name}, now within earshot of ${approached.name}.`
          : `You moved over to ${destSpot.name} in ${loc.name}.`,
        tags: tags("arrival", "movement"),
        entityIds: approached ? entities(approached.id) : entities(loc.id),
        salience: { goalRelevance: 0.62 },
      },
    ];

    this.emit({
      locationId: loc.id,
      spotId: destSpot.id,
      actorId: npc.id,
      targetId: approached?.id ?? destSpot.id,
      actionKind: approached ? "move_closer" : "go_to_spot",
      objectiveDescription: approached
        ? `${npc.name} walked over to ${approached.name} at ${destSpot.name} (${loc.name}).`
        : `${npc.name} moved to ${destSpot.name} in ${loc.name}.`,
      cues,
    });

    this.perception.observeLocation(this.world, npc);
  }
}
