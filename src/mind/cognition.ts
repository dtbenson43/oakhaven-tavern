/**
 * @fileoverview Cognition pipeline: subjective context assembly (including spot-aware presence
 * roster), memory & belief retrieval, prompt formatting, sanitization, and strict validation.
 *
 * Invariant:
 * - The model NEVER mutates world state directly.
 * - Proposals are strictly validated against supplied affordances and evidence IDs (P/M/A).
 */

import type {
  ActionOption,
  Belief,
  CognitionDecision,
  CognitionRequest,
  Memory,
  Perception,
  PresenceEntry,
  ValidationResult,
} from "./types";
import { Npc, mentions } from "./models";
import { WorldState } from "./world";
import cognitionPromptDocument from "../prompts/NpcCognition.md?raw";

export class KeywordMemoryRetriever {
  retrieve(npc: Npc, perceptions: Perception[], maximum = 5): Memory[] {
    const entityIds = new Set(perceptions.flatMap((perception) => [...perception.entityIds]));
    const perceptionTags = new Set(perceptions.flatMap((perception) => [...perception.tags]));
    return npc.mind.memories
      .map((memory) => ({
        memory,
        score:
          [...memory.entityIds].filter((id) => entityIds.has(id)).length * 3 +
          [...memory.tags].filter((tag) => perceptionTags.has(tag)).length,
      }))
      .sort(
        (first, second) =>
          second.score - first.score || second.memory.minute - first.memory.minute,
      )
      .slice(0, maximum)
      .map((candidate) => candidate.memory);
  }
}

export class RelevanceBeliefRetriever {
  retrieve(world: WorldState, npc: Npc, perceptions: Perception[], maximum = 6): Belief[] {
    const evidenceIds = new Set(perceptions.map((perception) => perception.id));
    const entityNames = [...new Set(perceptions.flatMap((perception) => [...perception.entityIds]))]
      .map((id) => world.npcs.get(id)?.name)
      .filter((name): name is string => Boolean(name));
    return npc.mind.beliefs
      .map((belief) => ({
        belief,
        score:
          belief.basis.filter((id) => evidenceIds.has(id)).length * 3 +
          entityNames.filter((name) => mentions(belief.text, name)).length * 2,
      }))
      .sort(
        (first, second) =>
          second.score - first.score ||
          second.belief.minute - first.belief.minute ||
          second.belief.confidence - first.belief.confidence,
      )
      .slice(0, maximum)
      .map((candidate) => candidate.belief);
  }
}

export class CognitionContextBuilder {
  constructor(
    private readonly memoryRetriever = new KeywordMemoryRetriever(),
    private readonly beliefRetriever = new RelevanceBeliefRetriever(),
    readonly historyWindowMinutes = 30,
  ) {}

  build(
    world: WorldState,
    npc: Npc,
    actions: ActionOption[],
    salience: number,
  ): CognitionRequest {
    const triggerPerceptionIds = npc.mind.perceptionBuffer.map((perception) => perception.id);
    const triggerSet = new Set(triggerPerceptionIds);
    const recent = npc.mind.perceptionArchive
      .filter((perception) => !triggerSet.has(perception.id))
      .filter((perception) => world.minute - perception.minute < this.historyWindowMinutes)
      .filter((perception) => !this.isResolvedNeedCue(npc, perception))
      .slice(-8);
    const perceptions = [
      ...new Map(
        [...recent, ...npc.mind.perceptionBuffer].map((perception) => [perception.id, perception]),
      ).values(),
    ].sort((first, second) => first.minute - second.minute);

    const memories = this.memoryRetriever.retrieve(npc, perceptions);
    const beliefs = this.beliefRetriever.retrieve(world, npc, perceptions);

    const loc = world.getLocation(npc.locationId);
    const spot = loc.getSpot(npc.spotId);

    // Presence roster: split people into `inEarshot` (same spot) vs `visibleNearby` (other unscreened spots)
    const inEarshot: PresenceEntry[] = [];
    const visibleNearby: PresenceEntry[] = [];
    const visibleNpcIds: string[] = [];
    for (const other of [...world.npcs.values()].sort((a, b) => a.id.localeCompare(b.id))) {
      if (other.id === npc.id) continue;
      if (!world.canSeeInLocation(npc, other.locationId, other.spotId)) continue;
      visibleNpcIds.push(other.id);
      const entry: PresenceEntry = {
        id: other.id,
        name: other.name,
        spot: loc.getSpot(other.spotId).name,
        activity: other.currentActivity,
      };
      if (world.inSameSpot(npc, other)) inEarshot.push(entry);
      else visibleNearby.push(entry);
    }

    const entityIds = new Set([
      ...visibleNpcIds,
      ...perceptions.flatMap((perception) => [...perception.entityIds, perception.locationId]),
      ...memories.flatMap((memory) => [...memory.entityIds]),
      ...beliefs.flatMap((belief) =>
        [...world.npcs.values()]
          .filter((candidate) => mentions(belief.text, candidate.name))
          .map((candidate) => candidate.id),
      ),
    ]);
    const entityNames: Record<string, string> = {};
    for (const entityId of entityIds) {
      entityNames[entityId] =
        world.npcs.get(entityId)?.name ??
        world.locations.get(entityId)?.name ??
        world.objects.get(entityId)?.name ??
        entityId;
    }

    return {
      minute: world.minute,
      npc: {
        id: npc.id,
        name: npc.name,
        occupation: npc.occupation,
        traits: [...npc.traits],
        location: loc.name,
        spot: spot.name,
        currentActivity: npc.currentActivity,
        currentGoal: npc.currentGoal,
        foodRations: npc.foodRations,
        needs: { ...npc.needs },
      },
      trigger: `Perception buffer salience ${salience.toFixed(2)}`,
      triggerPerceptionIds,
      inEarshot,
      visibleNearby,
      perceptions,
      memories,
      relevantBeliefs: beliefs,
      availableActions: actions,
      recentActions: npc.mind.recentActions.slice(-5),
      entityNames,
      previousAttemptErrors: [],
    };
  }

  private isResolvedNeedCue(npc: Npc, perception: Perception): boolean {
    const resolutionActionId = perception.tags.has("hunger")
      ? "eat"
      : perception.tags.has("fatigue")
      ? "sleep"
      : undefined;
    if (!perception.tags.has("need") || !resolutionActionId) return false;
    return npc.mind.recentActions.some(
      (action) =>
        action.minute > perception.minute &&
        (action.actionId === resolutionActionId ||
          (resolutionActionId === "sleep" &&
            action.description.startsWith("Began scheduled sleep:"))),
    );
  }
}

export const cognitionSystemPrompt = cognitionPromptDocument;

export function buildCognitionPrompt(request: CognitionRequest): string {
  const triggerIds = new Set(request.triggerPerceptionIds);
  const describe = (perceptions: Perception[]) =>
    perceptions.map((perception) => ({
      id: perception.id,
      text: perception.text,
      modality: perception.modality,
      time: WorldState.formatTime(perception.minute),
      location: request.entityNames[perception.locationId] ?? perception.locationId,
    }));

  return JSON.stringify(
    {
      character: request.npc,
      time: WorldState.formatTime(request.minute),
      trigger: request.trigger,
      inEarshot: request.inEarshot.map((p) => ({
        name: p.name,
        activity: p.activity,
      })),
      visibleNearby: request.visibleNearby.map((p) => ({
        name: p.name,
        spot: p.spot,
        activity: p.activity,
      })),
      ...(request.recentActions.length > 0
        ? {
            recentlyDid: request.recentActions.map((action) => ({
              id: action.id,
              time: WorldState.formatTime(action.minute),
              actionId: action.actionId,
              description: action.description,
            })),
          }
        : {}),
      justHappened: describe(
        request.perceptions.filter((perception) => triggerIds.has(perception.id)),
      ),
      earlierPerceptions: describe(
        request.perceptions.filter((perception) => !triggerIds.has(perception.id)),
      ),
      relevantMemories: request.memories.map((memory) => ({
        id: memory.id,
        text: memory.text,
      })),
      relevantBeliefs: request.relevantBeliefs.map((belief) => ({
        id: belief.id,
        text: belief.text,
        confidence: belief.confidence,
        certainty: belief.certainty,
        basis: belief.basis,
      })),
      knownCharactersAndPlaces: request.entityNames,
      availableActions: request.availableActions.map((action) => ({
        id: action.id,
        description: action.description,
      })),
      ...(request.previousAttemptErrors.length > 0
        ? { previousAttemptErrors: request.previousAttemptErrors }
        : {}),
    },
    null,
    2,
  );
}

export class CognitionResponseSanitizer {
  static sanitize(raw: string | undefined): string {
    if (!raw?.trim()) return "";
    let text = raw;
    const thinkingEnd = text.toLocaleLowerCase().lastIndexOf("</think>");
    if (thinkingEnd >= 0) text = text.slice(thinkingEnd + "</think>".length);
    return this.extractJsonObject(text) ?? text.trim();
  }

  private static extractJsonObject(text: string): string | undefined {
    const start = text.indexOf("{");
    if (start < 0) return undefined;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < text.length; index += 1) {
      const character = text[index];
      if (escaped) {
        escaped = false;
        continue;
      }
      if (inString && character === "\\") {
        escaped = true;
        continue;
      }
      if (character === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (character === "{") depth += 1;
      if (character === "}") {
        depth -= 1;
        if (depth === 0) return text.slice(start, index + 1);
      }
    }
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class CognitionResponseValidator {
  validate(rawResponse: string, request: CognitionRequest): ValidationResult {
    let response: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(CognitionResponseSanitizer.sanitize(rawResponse));
      if (!isRecord(parsed)) {
        return { isValid: false, errors: ["Response was empty or not an object."] };
      }
      response = parsed;
    } catch (error) {
      return {
        isValid: false,
        errors: [`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`],
      };
    }

    const errors: string[] = [];
    const action = typeof response.action === "string" ? response.action : "";
    if (!request.availableActions.some((candidate) => candidate.id === action)) {
      errors.push(`Action '${action}' was not supplied as an affordance.`);
    }
    const importance = response.importance;
    if (typeof importance !== "number") errors.push("Importance is required.");
    else if (importance < 0 || importance > 1) errors.push("Importance must be between 0 and 1.");
    if (typeof response.reason !== "string" || !response.reason.trim()) {
      errors.push("Reason cannot be empty.");
    }

    const suppliedEvidence = new Set([
      ...request.perceptions.map((perception) => perception.id),
      ...request.memories.map((memory) => memory.id),
      ...request.recentActions
        .map((act) => act.id)
        .filter((id): id is string => Boolean(id)),
    ]);
    const suppliedBeliefs = new Set(
      request.relevantBeliefs.map((belief) => belief.id).filter((id): id is string => Boolean(id)),
    );
    const rawBeliefs = response.beliefs;
    const beliefs: Belief[] = [];
    if (!Array.isArray(rawBeliefs)) {
      errors.push("Beliefs must be an array.");
    } else {
      for (const rawBelief of rawBeliefs) {
        if (!isRecord(rawBelief)) {
          errors.push("Each belief must be an object.");
          continue;
        }
        const text = typeof rawBelief.text === "string" ? rawBelief.text : "";
        const confidence = rawBelief.confidence;
        const certainty = rawBelief.certainty;
        const basis = Array.isArray(rawBelief.basis)
          ? rawBelief.basis.filter((id): id is string => typeof id === "string")
          : [];
        const supersedes =
          rawBelief.supersedes === null || rawBelief.supersedes === undefined
            ? null
            : rawBelief.supersedes;

        if (!text.trim()) errors.push("Belief text cannot be empty.");
        if (typeof confidence !== "number") {
          errors.push(`Belief confidence for '${text}' is required.`);
        } else if (confidence < 0 || confidence > 1) {
          errors.push(`Belief confidence for '${text}' must be between 0 and 1.`);
        }
        if (certainty !== "known" && certainty !== "inferred" && certainty !== "suspected") {
          errors.push(`Belief certainty '${String(certainty)}' is invalid.`);
        }
        if (!Array.isArray(rawBelief.basis) || rawBelief.basis.some((id) => typeof id !== "string")) {
          errors.push(`Belief basis for '${text}' must be an array of evidence IDs.`);
        }
        for (const basisId of basis) {
          if (!suppliedEvidence.has(basisId)) {
            errors.push(`Belief basis '${basisId}' was not supplied in the cognition context.`);
          }
        }
        if (
          supersedes !== null &&
          (typeof supersedes !== "string" || !suppliedBeliefs.has(supersedes))
        ) {
          errors.push(
            `Belief supersedes '${String(supersedes)}' was not supplied in the cognition context.`,
          );
        }
        beliefs.push({
          text,
          confidence: typeof confidence === "number" ? confidence : 0,
          certainty:
            certainty === "known" || certainty === "inferred" || certainty === "suspected"
              ? certainty
              : "suspected",
          basis,
          minute: request.minute,
          supersedes: typeof supersedes === "string" ? supersedes : null,
        });
      }
    }

    const speech =
      response.speech === null ||
      response.speech === undefined ||
      typeof response.speech === "string"
        ? (response.speech as string | null | undefined)
        : null;
    if (response.speech === undefined) {
      errors.push("Speech is required; use null when there is nothing to say.");
    } else if (response.speech !== null && typeof response.speech !== "string") {
      errors.push("Speech must be a string or null.");
    }

    const decision: CognitionDecision = {
      action,
      beliefs,
      reason: typeof response.reason === "string" ? response.reason : "",
      importance: typeof importance === "number" ? importance : 0,
      speech,
    };
    return errors.length === 0 ? { isValid: true, decision, errors } : { isValid: false, errors };
  }
}
