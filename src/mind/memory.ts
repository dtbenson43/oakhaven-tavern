/**
 * @fileoverview Memory consolidation and belief lifecycle management.
 *
 * - `applyBeliefs`: integrates validated LLM/mock belief proposals, handling `supersedes`,
 *   reinforcement counts, revision history, and collision merging.
 * - `MemoryConsolidator`: retires obsolete need/presence beliefs, promotes stable or
 *   high-importance beliefs to long-term memories, and caps active belief count.
 */

import type {
  Belief,
  BeliefRetirementReason,
  CognitionDecision,
  Perception,
} from "./types";
import {
  MentalState,
  Npc,
  beliefRevision,
  compareBeliefIds,
  copyBeliefRevision,
  sameBeliefText,
  stableUnion,
} from "./models";
import { WorldState } from "./world";

/**
 * Integrates validated belief proposals into an NPC's active belief list,
 * honoring explicit `supersedes` links and resolving text collisions deterministically.
 */
export function applyBeliefs(world: WorldState, npc: Npc, beliefs: readonly Belief[]): void {
  for (const belief of beliefs) {
    const targetIndex = belief.supersedes
      ? npc.mind.beliefs.findIndex((existing) => existing.id === belief.supersedes)
      : npc.mind.beliefs.findIndex((existing) => sameBeliefText(existing.text, belief.text));

    if (targetIndex < 0) {
      world.addBelief(npc, { ...belief, supersedes: null });
      continue;
    }

    const target = npc.mind.beliefs[targetIndex];
    const revised: Belief = {
      ...target,
      text: belief.text,
      confidence: belief.confidence,
      certainty: belief.certainty,
      basis: stableUnion(target.basis, belief.basis),
      minute: target.minute,
      supersedes: null,
      reinforcementCount: (target.reinforcementCount ?? 1) + 1,
      revisions: [
        ...(target.revisions ?? []).map(copyBeliefRevision),
        beliefRevision(belief, "restatement", target.id),
      ],
    };

    const collisionIndex = belief.supersedes
      ? npc.mind.beliefs.findIndex(
          (existing, index) => index !== targetIndex && sameBeliefText(existing.text, revised.text),
        )
      : -1;

    if (collisionIndex < 0) {
      npc.mind.beliefs[targetIndex] = revised;
      continue;
    }

    const colliding = npc.mind.beliefs[collisionIndex];
    const [survivor, duplicate] =
      compareBeliefIds(revised, colliding) <= 0 ? [revised, colliding] : [colliding, revised];
    const survivorIndex = survivor.id === target.id ? targetIndex : collisionIndex;
    const duplicateIndex = duplicate.id === target.id ? targetIndex : collisionIndex;
    const duplicateBeforeRevision = duplicate.id === target.id ? target : colliding;

    npc.mind.beliefs[survivorIndex] = {
      ...revised,
      id: survivor.id,
      minute: survivor.minute,
      basis: stableUnion(survivor.basis, duplicate.basis),
      reinforcementCount:
        Math.max(survivor.reinforcementCount ?? 1, duplicate.reinforcementCount ?? 1) + 1,
      revisions: [
        ...(survivor.revisions ?? []).map(copyBeliefRevision),
        ...(duplicate.revisions ?? []).map(copyBeliefRevision),
        beliefRevision(duplicateBeforeRevision, "collision_archive"),
      ],
    };
    npc.mind.beliefs.splice(duplicateIndex, 1);
  }
}

export class MemoryConsolidator {
  static readonly minimumStabilityMinutes = 15;
  static readonly minimumConfidence = 0.8;
  static readonly minimumReinforcements = 2;
  static readonly episodeImportance = 0.8;

  consolidate(world: WorldState, npc: Npc): void {
    for (const belief of [...npc.mind.beliefs]) {
      const resolvedNeed = this.isResolvedNeedBelief(npc, belief);
      if (resolvedNeed || this.isResolvedPresenceBelief(world, npc, belief)) {
        this.retire(world, npc, belief, resolvedNeed ? "resolved_need" : "resolved_presence");
      }
    }

    for (const belief of [...npc.mind.beliefs]) {
      if (!this.isStableCandidate(world, belief) || this.isSituationalBelief(npc, belief)) continue;
      this.storeBeliefMemory(world, npc, belief);
      this.retire(world, npc, belief, "consolidated");
    }

    const excess = npc.mind.beliefs.length - MentalState.activeBeliefCapacity;
    if (excess <= 0) return;
    const leastRelevant = [...npc.mind.beliefs]
      .sort(
        (first, second) =>
          first.confidence - second.confidence ||
          (first.reinforcementCount ?? 1) - (second.reinforcementCount ?? 1) ||
          first.minute - second.minute ||
          (first.id ?? "").localeCompare(second.id ?? ""),
      )
      .slice(0, excess);
    for (const belief of leastRelevant) this.retire(world, npc, belief, "active_capacity");
  }

  consolidateDecision(world: WorldState, npc: Npc, decision: CognitionDecision): void {
    if (decision.importance < MemoryConsolidator.episodeImportance) return;
    for (const proposal of decision.beliefs) {
      if (proposal.confidence < MemoryConsolidator.minimumConfidence) continue;
      const held = npc.mind.beliefs.find(
        (belief) => belief.text.toLocaleLowerCase() === proposal.text.toLocaleLowerCase(),
      );
      if (held && !this.isSituationalBelief(npc, held)) this.storeBeliefMemory(world, npc, held);
    }
  }

  private isStableCandidate(world: WorldState, belief: Belief): boolean {
    return (
      belief.confidence >= MemoryConsolidator.minimumConfidence &&
      (belief.reinforcementCount ?? 1) >= MemoryConsolidator.minimumReinforcements &&
      world.minute - belief.minute >= MemoryConsolidator.minimumStabilityMinutes
    );
  }

  private isResolvedNeedBelief(npc: Npc, belief: Belief): boolean {
    return this.sourcePerceptions(npc, belief).some((perception) => {
      const kind = perception.data.need;
      return (
        (kind === "hunger" || kind === "fatigue") &&
        npc.mind.recentActions.some(
          (action) => action.satisfiedNeed === kind && action.minute >= perception.minute,
        )
      );
    });
  }

  private isResolvedPresenceBelief(world: WorldState, npc: Npc, belief: Belief): boolean {
    return this.sourcePerceptions(npc, belief).some((perception) => {
      if (!perception.tags.has("presence")) return false;
      const observedPeople = [...perception.entityIds]
        .filter((entityId) => entityId !== npc.id)
        .map((entityId) => world.npcs.get(entityId))
        .filter((candidate): candidate is Npc => Boolean(candidate));
      return (
        observedPeople.length > 0 &&
        observedPeople.every((person) => person.locationId !== perception.locationId)
      );
    });
  }

  private sourcePerceptions(npc: Npc, belief: Belief): Perception[] {
    const basisIds = new Set(belief.basis);
    return npc.mind.perceptionArchive.filter((perception) => basisIds.has(perception.id));
  }

  private isSituationalBelief(npc: Npc, belief: Belief): boolean {
    return this.sourcePerceptions(npc, belief).some(
      (perception) => perception.tags.has("need") || perception.tags.has("presence"),
    );
  }

  private storeBeliefMemory(world: WorldState, npc: Npc, belief: Belief): void {
    if (!belief.id || npc.mind.memories.some((memory) => memory.data.consolidatedFromBeliefId === belief.id)) {
      return;
    }
    const sourcePerceptions = this.sourcePerceptions(npc, belief);
    const tags = new Set(["consolidated-belief", belief.certainty]);
    const entityIds = new Set<string>();
    for (const perception of sourcePerceptions) {
      for (const tag of perception.tags) tags.add(tag);
      for (const entityId of perception.entityIds) entityIds.add(entityId);
    }
    world.addMemory(npc, belief.text, tags, entityIds, {
      consolidatedFromBeliefId: belief.id,
      certainty: belief.certainty,
      confidence: belief.confidence.toFixed(2),
      basisIds: belief.basis.join(","),
    });
  }

  private retire(world: WorldState, npc: Npc, belief: Belief, reason: BeliefRetirementReason): void {
    const index = npc.mind.beliefs.indexOf(belief);
    if (index < 0) return;
    npc.mind.beliefs.splice(index, 1);
    npc.mind.beliefArchive.push({ ...belief, retiredMinute: world.minute, retirementReason: reason });
  }
}
