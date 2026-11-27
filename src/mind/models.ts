/**
 * @fileoverview Core domain classes (Location, Npc, MentalState, Clue, WorldObject)
 * and deterministic belief-revision utilities.
 */

import type {
  ActionRecord,
  ActivityPremise,
  Belief,
  BeliefRevision,
  Memory,
  NeedCueState,
  NeedLevels,
  Perception,
  RetiredBelief,
  SalienceFactors,
  ScheduleEntry,
  ScheduleRuntimeState,
  Spot,
  TemporaryActivity,
} from "./types";

export const tags = (...values: string[]): Set<string> => new Set(values);
export const entities = (...values: string[]): Set<string> => new Set(values);

export function mentions(text: string, name: string): boolean {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

export function sameBeliefText(first: string, second: string): boolean {
  return first.trim().toLocaleLowerCase() === second.trim().toLocaleLowerCase();
}

export function stableUnion(...lists: readonly (readonly string[])[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item)) continue;
      seen.add(item);
      result.push(item);
    }
  }
  return result;
}

export function copyBeliefRevision(revision: BeliefRevision): BeliefRevision {
  return { ...revision, basis: [...revision.basis] };
}

export function beliefRevision(
  belief: Belief,
  kind: BeliefRevision["kind"],
  supersededId?: string,
): BeliefRevision {
  return {
    minute: belief.minute,
    text: belief.text,
    confidence: belief.confidence,
    certainty: belief.certainty,
    basis: [...belief.basis],
    kind,
    ...(supersededId ? { supersededId } : {}),
  };
}

export function compareBeliefIds(first: Belief, second: Belief): number {
  const firstNum = Number(first.id?.replace(/^B/i, ""));
  const secondNum = Number(second.id?.replace(/^B/i, ""));
  if (Number.isFinite(firstNum) && Number.isFinite(secondNum) && firstNum !== secondNum) {
    return firstNum - secondNum;
  }
  return (first.id ?? "").localeCompare(second.id ?? "");
}

/**
 * A discrete location in the world graph containing one or more authored Spots.
 * If no spots are provided, an implicit entrance spot is synthesized so single-node
 * test worlds work seamlessly.
 */
export class Location {
  readonly neighbors = new Set<string>();
  readonly visibleLocations = new Set<string>();
  readonly travelMinutes = new Map<string, number>();
  readonly spots = new Map<string, Spot>();
  readonly entranceSpotId: string;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly description: string,
    spots: readonly Spot[] = [],
    entranceSpotId?: string,
  ) {
    this.visibleLocations.add(id);
    if (spots.length === 0) {
      const implicit: Spot = { id: `${id}_entrance`, name: `${name} Entrance` };
      this.spots.set(implicit.id, implicit);
      this.entranceSpotId = implicit.id;
    } else {
      for (const spot of spots) {
        this.spots.set(spot.id, {
          id: spot.id,
          name: spot.name,
          screened: spot.screened,
          waypoints: spot.waypoints ? [...spot.waypoints] : undefined,
        });
      }
      this.entranceSpotId = entranceSpotId && this.spots.has(entranceSpotId)
        ? entranceSpotId
        : spots[0].id;
    }
  }

  getSpot(spotId: string): Spot {
    const spot = this.spots.get(spotId);
    if (!spot) throw new Error(`Unknown spot '${spotId}' in location '${this.id}'.`);
    return spot;
  }

  getEntranceSpot(): Spot {
    return this.getSpot(this.entranceSpotId);
  }
}

/**
 * Strictly subjective internal mind of an NPC.
 * Never directly inspects or mutates WorldState.
 */
export class MentalState {
  static readonly activeBeliefCapacity = 10;

  readonly perceptionBuffer: Perception[] = [];
  readonly perceptionArchive: Perception[] = [];
  readonly memories: Memory[] = [];
  readonly beliefs: Belief[] = [];
  readonly beliefArchive: RetiredBelief[] = [];
  readonly recentActions: ActionRecord[] = [];
  readonly actionArchive: ActionRecord[] = [];
}

/**
 * An inhabited character in the simulation.
 */
export class Npc {
  readonly mind = new MentalState();
  readonly traits: string[];
  readonly needs: NeedLevels = { hunger: 0, fatigue: 0 };
  readonly needBands: NeedLevels = { hunger: 0, fatigue: 0 };
  readonly needCues: Record<keyof NeedLevels, NeedCueState> = {
    hunger: { lastMinute: 0, reminders: 0 },
    fatigue: { lastMinute: 0, reminders: 0 },
  };
  readonly schedule: ScheduleEntry[] = [];
  readonly scheduleRuntime: ScheduleRuntimeState = {
    status: "uninitialized",
    cuesEmitted: 0,
  };
  busyUntilMinute = 0;
  currentActivityPremise?: ActivityPremise;
  temporaryActivity?: TemporaryActivity;

  constructor(
    readonly id: string,
    readonly name: string,
    readonly occupation: string,
    traits: Iterable<string>,
    public locationId: string,
    public spotId: string,
    public currentActivity: string,
    public currentGoal: string,
    public foodRations = 3,
  ) {
    this.traits = [...traits];
  }

  isBusy(minute: number): boolean {
    return minute < this.busyUntilMinute;
  }

  setCurrentActivity(activity: string, premise?: ActivityPremise): void {
    this.temporaryActivity = undefined;
    this.currentActivity = activity;
    this.currentActivityPremise = premise ? { ...premise } : undefined;
  }

  /**
   * Eating, sleeping, and waiting displace the standing activity rather than overwriting it,
   * so once the transient ends, the previous standing activity cleanly resumes.
   */
  beginTemporaryActivity(activity: string, untilMinute: number): void {
    const displaced = this.temporaryActivity;
    this.temporaryActivity = {
      activity,
      previousActivity: displaced?.previousActivity ?? this.currentActivity,
      previousPremise: displaced
        ? displaced.previousPremise
        : this.currentActivityPremise
        ? { ...this.currentActivityPremise }
        : undefined,
      untilMinute,
    };
    this.currentActivity = activity;
    this.currentActivityPremise = undefined;
  }

  finishTemporaryActivity(minute: number): void {
    const temporary = this.temporaryActivity;
    if (!temporary || minute < temporary.untilMinute) return;
    this.temporaryActivity = undefined;
    this.currentActivity = temporary.previousActivity;
    this.currentActivityPremise = temporary.previousPremise;
  }

  isTemporaryActivityInProgress(minute: number): boolean {
    return this.temporaryActivity !== undefined && minute < this.temporaryActivity.untilMinute;
  }

  resetNeed(kind: keyof NeedLevels): void {
    this.needs[kind] = 0;
    this.needBands[kind] = 0;
    this.needCues[kind] = { lastMinute: 0, reminders: 0 };
  }
}

/**
 * An inspectable physical object situated at a spot in a location (e.g., Baron's Cask, Cellar Lever).
 */
export class WorldObject {
  readonly tags: Set<string>;
  readonly entityIds: Set<string>;
  readonly discoveredBy = new Set<string>();
  readonly inspectedBy = new Set<string>();

  constructor(
    readonly id: string,
    readonly name: string,
    readonly locationId: string,
    readonly spotId: string,
    public description: string,
    public inspectionText: string,
    tagsInput: Iterable<string> = [],
    entityIdsInput: Iterable<string> = [],
    readonly salience: SalienceFactors = { unexpectedness: 0.45, goalRelevance: 0.4 },
    readonly hidden = false,
  ) {
    this.tags = new Set(tagsInput);
    this.entityIds = new Set(entityIdsInput);
  }
}

/**
 * Environmental evidence at a location/spot.
 * Non-hidden clues are perceived on arrival; hidden clues require `search`.
 */
export class Clue {
  readonly observedBy = new Set<string>();
  readonly tags: Set<string>;
  readonly entityIds: Set<string>;

  constructor(
    readonly id: string,
    readonly locationId: string,
    readonly spotId: string,
    readonly description: string,
    tagsInput: Iterable<string>,
    entityIdsInput: Iterable<string>,
    readonly salience: SalienceFactors,
    readonly hidden = false,
  ) {
    this.tags = new Set(tagsInput);
    this.entityIds = new Set(entityIdsInput);
  }
}
