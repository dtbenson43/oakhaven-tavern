/**
 * @fileoverview Core domain types for Oakhaven's deterministic mind simulation.
 *
 * Spatial model:
 * - World consists of authored Locations connected by edges.
 * - Each Location contains discrete authored Spots (e.g., tavern bar, hearth, table).
 * - Sight is room-wide (except `screened` spots); conversational earshot is spot-local.
 * - Continuous pixel coordinates, A* pathing, and animations belong strictly to the renderer.
 */

export type SensoryModality = "sight" | "sound" | "speech" | "internal" | "inspection";

/**
 * Spatial propagation scope for a sensory cue:
 * - `actor_only`: private to `observerId` (internal needs, inspections, personal observations)
 * - `same_spot`: only characters sharing the exact spot (quiet conversation, close gestures)
 * - `same_location`: characters in the same location (sight unless screened, room-wide shouts)
 * - `adjacent`: same location + adjacent locations (loud bangs, or sight across visible locations)
 */
export type SensoryReach = "actor_only" | "same_spot" | "same_location" | "adjacent";

export type BeliefCertainty = "known" | "inferred" | "suspected";

export type ActionKind =
  | "go_to"
  | "go_to_spot"
  | "move_closer"
  | "talk_to"
  | "inspect"
  | "search"
  | "eat"
  | "sleep"
  | "wait"
  | "continue_current_activity"
  | "follow_schedule";

export type ScheduleKind = "work" | "meal" | "social" | "sleep" | "patrol" | "rest";
export type ScheduleStatus = "uninitialized" | "pending" | "travelling" | "active";

export interface Spot {
  readonly id: string;
  readonly name: string;
  /** If true, characters outside this spot cannot see into it (e.g. a curtained alcove). */
  readonly screened?: boolean;
  /** Optional renderer waypoint key(s) — metadata only, never read by cognition. */
  readonly waypoints?: readonly string[];
}

export interface SalienceFactors {
  unexpectedness?: number;
  danger?: number;
  economicImpact?: number;
  goalRelevance?: number;
  ownershipRelevance?: number;
  relationshipRelevance?: number;
}

export interface SensoryCue {
  modality: SensoryModality;
  reach: SensoryReach;
  text: string;
  tags: Set<string>;
  entityIds: Set<string>;
  salience: SalienceFactors;
  observerId?: string;
  excludeActor?: boolean;
  /** Optional NPC IDs to skip (e.g. skip the direct listener on a bystander-overheard cue). */
  excludeNpcIds?: Set<string>;
  data?: Record<string, string>;
}

export interface WorldEvent {
  id: string;
  minute: number;
  locationId: string;
  spotId: string;
  actorId?: string;
  targetId?: string;
  actionKind?: ActionKind;
  speech?: string;
  objectiveDescription: string;
  cues: SensoryCue[];
}

export interface Perception {
  id: string;
  sourceEventId?: string;
  minute: number;
  text: string;
  locationId: string;
  spotId: string;
  modality: SensoryModality;
  tags: Set<string>;
  entityIds: Set<string>;
  salience: SalienceFactors;
  data: Record<string, string>;
}

export interface Memory {
  id: string;
  minute: number;
  text: string;
  tags: Set<string>;
  entityIds: Set<string>;
  data: Record<string, string>;
}

export interface BeliefRevision {
  minute: number;
  text: string;
  confidence: number;
  certainty: BeliefCertainty;
  basis: string[];
  kind: "restatement" | "collision_archive";
  supersededId?: string;
}

export interface Belief {
  id?: string;
  text: string;
  confidence: number;
  certainty: BeliefCertainty;
  basis: string[];
  minute: number;
  supersedes?: string | null;
  reinforcementCount?: number;
  revisions?: BeliefRevision[];
}

export type BeliefRetirementReason =
  | "consolidated"
  | "resolved_need"
  | "resolved_presence"
  | "active_capacity";

export interface RetiredBelief extends Belief {
  retiredMinute: number;
  retirementReason: BeliefRetirementReason;
}

export interface NeedLevels {
  /** 0 = sated, 1 = starving */
  hunger: number;
  /** 0 = rested, 1 = exhausted */
  fatigue: number;
}

export interface NeedCueState {
  lastMinute: number;
  reminders: number;
}

export interface ActivityPremise {
  targetNpcId?: string;
  locationId?: string;
  spotId?: string;
}

export interface TemporaryActivity {
  activity: string;
  previousActivity: string;
  previousPremise?: ActivityPremise;
  untilMinute: number;
}

export interface ScheduleEntry {
  readonly id: string;
  readonly startMinuteOfDay: number;
  readonly destinationId: string;
  readonly spotId?: string;
  readonly activity: string;
  readonly goal: string;
  readonly kind: ScheduleKind;
}

export interface ScheduleRuntimeState {
  status: ScheduleStatus;
  occurrenceKey?: string;
  activeEntryId?: string;
  cuesEmitted: number;
  nextReminderMinute?: number;
}

export interface ScheduleOccurrence {
  readonly key: string;
  readonly dayIndex: number;
  readonly entry: ScheduleEntry;
  readonly nextTransitionMinute: number;
}

export interface ActionOption {
  id: string;
  kind: ActionKind;
  description: string;
  targetId?: string;
  scheduleEntryId?: string;
}

export interface ActionRecord {
  id: string;
  minute: number;
  actionId: string;
  description: string;
  satisfiedNeed?: keyof NeedLevels;
}

export interface PresenceEntry {
  id: string;
  name: string;
  spot: string;
  activity: string;
}

export interface NpcProfile {
  id: string;
  name: string;
  occupation: string;
  traits: string[];
  location: string;
  spot: string;
  currentActivity: string;
  currentGoal: string;
  foodRations: number;
  needs: NeedLevels;
}

export interface CognitionRequest {
  minute: number;
  npc: NpcProfile;
  trigger: string;
  triggerPerceptionIds: string[];
  inEarshot: PresenceEntry[];
  visibleNearby: PresenceEntry[];
  perceptions: Perception[];
  memories: Memory[];
  relevantBeliefs: Belief[];
  availableActions: ActionOption[];
  recentActions: ActionRecord[];
  entityNames: Record<string, string>;
  previousAttemptErrors: string[];
  sessionAffinity?: string;
}

export interface CognitionDecision {
  action: string;
  beliefs: Belief[];
  reason: string;
  importance: number;
  speech?: string | null;
}

export interface ValidationResult {
  isValid: boolean;
  decision?: CognitionDecision;
  errors: string[];
}

export interface ProviderResult {
  rawResponse: string;
  latencyMilliseconds: number;
  inputTokens?: number;
  outputTokens?: number;
  cachedInputTokens?: number;
  reasoningContent?: string;
}

export interface CognitionProvider {
  complete(request: CognitionRequest, signal?: AbortSignal): Promise<ProviderResult>;
}

export interface DecisionOutcome {
  selectedActionId: string;
  applied: boolean;
  resultingEventIds: string[];
  failureMessage?: string;
  fallbackActionId?: string;
}

export interface CognitionTrace {
  npcId: string;
  minute: number;
  trigger: string;
  perceptionIds: string[];
  memoryIds: string[];
  availableActionIds: string[];
  prompt: string;
  rawResponse?: string;
  parsedDecision?: CognitionDecision;
  latencyMilliseconds: number;
  inputTokens?: number;
  outputTokens?: number;
  validationErrors: string[];
  attempt: number;
  outcome?: DecisionOutcome;
}

export type LogCategory =
  | "WORLD"
  | "PERCEPTION"
  | "COGNITION"
  | "DECISION"
  | "VALIDATION"
  | "ACTION_STALE"
  | "ACTION_FAILED";

export interface LogEntry {
  minute: number;
  category: LogCategory;
  message: string;
  npcId?: string;
}
