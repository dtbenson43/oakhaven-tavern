/**
 * @fileoverview Salience evaluation and attention gating system.
 *
 * Computes probabilistic aggregate salience in [0, 1] over an NPC's active perception buffer.
 * Includes novelty dampening and conversation exchange fatigue so cognition stays selective.
 */

import type { Perception } from "./types";
import { Npc, mentions } from "./models";
import { WorldState } from "./world";

export class SalienceEvaluator {
  constructor(
    readonly threshold = 0.6,
    readonly minimumContribution = 0.25,
    readonly bufferWindowMinutes = 30,
    readonly noveltyWindowMinutes = 120,
    readonly exchangeTolerance = 8,
  ) {}

  score(npc: Npc, perception: Perception, world: WorldState): number {
    const factors = perception.salience;
    let relationshipRelevance = factors.relationshipRelevance ?? 0;
    if (perception.entityIds.has(npc.id)) relationshipRelevance = 1;
    for (const entityId of perception.entityIds) {
      const involved = world.npcs.get(entityId);
      if (involved && npc.mind.beliefs.some((belief) => mentions(belief.text, involved.name))) {
        relationshipRelevance = 1;
      }
    }
    const values = [
      factors.unexpectedness ?? 0,
      factors.danger ?? 0,
      factors.economicImpact ?? 0,
      factors.goalRelevance ?? 0,
      factors.ownershipRelevance ?? 0,
      relationshipRelevance,
    ];
    const intensity =
      Math.max(...values) * 0.65 +
      (values.reduce((sum, value) => sum + value, 0) / values.length) * 0.35;
    return Math.min(
      1,
      Math.max(
        0,
        intensity * this.novelty(npc, perception) * this.exchangeFatigue(npc, perception),
      ),
    );
  }

  pruneExpired(npc: Npc, world: WorldState): void {
    npc.mind.perceptionBuffer.splice(
      0,
      npc.mind.perceptionBuffer.length,
      ...npc.mind.perceptionBuffer.filter(
        (perception) => world.minute - perception.minute < this.bufferWindowMinutes,
      ),
    );
  }

  aggregate(npc: Npc, world: WorldState): number {
    let remainingProbability = 1;
    for (const perception of npc.mind.perceptionBuffer) {
      const s = this.score(npc, perception, world);
      if (s >= this.minimumContribution) remainingProbability *= 1 - s;
    }
    return 1 - remainingProbability;
  }

  private novelty(npc: Npc, perception: Perception): number {
    const repeats = npc.mind.perceptionArchive.filter(
      (other) =>
        other.id !== perception.id &&
        other.minute <= perception.minute &&
        perception.minute - other.minute < this.noveltyWindowMinutes &&
        other.text.toLocaleLowerCase() === perception.text.toLocaleLowerCase(),
    ).length;
    return 1 / (1 + repeats);
  }

  private exchangeFatigue(npc: Npc, perception: Perception): number {
    if (perception.modality !== "speech") return 1;
    const speakerIds = new Set([...perception.entityIds].filter((id) => id !== npc.id));
    if (speakerIds.size === 0) return 1;
    const exchanges = npc.mind.perceptionArchive.filter(
      (other) =>
        other.id !== perception.id &&
        other.modality === "speech" &&
        other.minute <= perception.minute &&
        perception.minute - other.minute < this.bufferWindowMinutes &&
        [...other.entityIds].some((id) => speakerIds.has(id)),
    ).length;
    return this.exchangeTolerance / (this.exchangeTolerance + exchanges);
  }
}
