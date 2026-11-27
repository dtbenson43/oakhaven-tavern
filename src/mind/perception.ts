/**
 * @fileoverview Perception delivery and environmental observation with Spots & proximity.
 *
 * Invariants:
 * - Reach is ALWAYS honored before modality (`actor_only` -> `same_spot` -> `same_location` -> `adjacent`).
 * - Sight within a location respects `screened` spots (curtained alcoves, back rooms).
 * - Conversational speech (`same_spot`) stays in earshot; room-wide sounds/sight respect location boundaries.
 */

import type { SensoryCue, WorldEvent } from "./types";
import { Npc, entities, tags } from "./models";
import { WorldState } from "./world";

export class PerceptionSystem {
  constructor(readonly presenceRecallMinutes = 60) {}

  /** Delivers sensory cues from a world event to all NPCs within spatial reach. */
  deliver(world: WorldState, worldEvent: WorldEvent): void {
    for (const npc of world.npcs.values()) {
      for (const cue of worldEvent.cues) {
        if (this.canPerceive(world, npc, worldEvent, cue)) {
          this.addPerception(world, npc, worldEvent.id, worldEvent.locationId, worldEvent.spotId, cue);
        }
      }
    }
  }

  /**
   * Generates sensory perceptions for an NPC entering or observing their current location/spot:
   * - Plain-sight clues visible from their spot (respecting `screened`).
   * - Visible co-located characters (with their current spot noted).
   */
  observeLocation(world: WorldState, observer: Npc): void {
    const loc = world.getLocation(observer.locationId);

    for (const clue of world.clues.values()) {
      if (
        clue.hidden ||
        clue.observedBy.has(observer.id) ||
        !world.canSeeInLocation(observer, clue.locationId, clue.spotId)
      ) {
        continue;
      }
      clue.observedBy.add(observer.id);
      this.addPerception(world, observer, undefined, clue.locationId, clue.spotId, {
        modality: "sight",
        reach: "actor_only",
        text: clue.description,
        tags: clue.tags,
        entityIds: clue.entityIds,
        salience: clue.salience,
        observerId: observer.id,
      });
    }

    for (const other of world.npcs.values()) {
      if (
        other.id === observer.id ||
        !world.canSeeInLocation(observer, other.locationId, other.spotId) ||
        this.recentlyNoticed(world, observer, other)
      ) {
        continue;
      }
      const otherSpot = loc.getSpot(other.spotId);
      const proximityText =
        other.spotId === observer.spotId
          ? `Saw ${other.name} right beside you at ${otherSpot.name} in ${loc.name}.`
          : `Saw ${other.name} over at ${otherSpot.name} in ${loc.name}.`;
      this.addPerception(world, observer, undefined, observer.locationId, other.spotId, {
        modality: "sight",
        reach: "actor_only",
        text: proximityText,
        tags: tags("person", "presence"),
        entityIds: entities(other.id),
        salience: { unexpectedness: 0.2, relationshipRelevance: 0.2 },
        observerId: observer.id,
      });
    }
  }

  private recentlyNoticed(world: WorldState, observer: Npc, other: Npc): boolean {
    return observer.mind.perceptionArchive.some(
      (perception) =>
        perception.tags.has("presence") &&
        perception.entityIds.has(other.id) &&
        perception.locationId === observer.locationId &&
        perception.spotId === other.spotId &&
        world.minute - perception.minute < this.presenceRecallMinutes,
    );
  }

  /**
   * Single perception chokepoint — reach resolves strictly before modality so a narrow cue
   * (`same_spot` or `same_location`) is never silently widened.
   */
  canPerceive(world: WorldState, npc: Npc, worldEvent: WorldEvent, cue: SensoryCue): boolean {
    if (cue.reach === "actor_only") return cue.observerId === npc.id;
    if (cue.excludeActor && npc.id === worldEvent.actorId) return false;
    if (cue.excludeNpcIds?.has(npc.id)) return false;

    if (cue.reach === "same_spot") {
      return npc.locationId === worldEvent.locationId && npc.spotId === worldEvent.spotId;
    }

    if (cue.reach === "same_location") {
      if (npc.locationId !== worldEvent.locationId) return false;
      if (cue.modality === "sight") {
        return world.canSeeInLocation(npc, worldEvent.locationId, worldEvent.spotId);
      }
      return true;
    }

    // reach === "adjacent"
    const observerLocation = world.getLocation(npc.locationId);
    if (npc.locationId === worldEvent.locationId) {
      return cue.modality === "sight"
        ? world.canSeeInLocation(npc, worldEvent.locationId, worldEvent.spotId)
        : true;
    }
    const isNeighbor = observerLocation.neighbors.has(worldEvent.locationId);
    if (!isNeighbor) return false;
    if (cue.modality === "sight") {
      const eventLoc = world.getLocation(worldEvent.locationId);
      const eventSpot = eventLoc.getSpot(worldEvent.spotId);
      return !eventSpot.screened && observerLocation.visibleLocations.has(worldEvent.locationId);
    }
    return true;
  }

  private addPerception(
    world: WorldState,
    npc: Npc,
    sourceEventId: string | undefined,
    locationId: string,
    spotId: string,
    cue: SensoryCue,
  ): void {
    world.recordPerception(npc, {
      id: world.nextPerceptionId(),
      sourceEventId,
      minute: world.minute,
      text: cue.text,
      locationId,
      spotId,
      modality: cue.modality,
      tags: new Set(cue.tags),
      entityIds: new Set(cue.entityIds),
      salience: { ...cue.salience },
      data: { ...(cue.data ?? {}) },
    });
  }
}
