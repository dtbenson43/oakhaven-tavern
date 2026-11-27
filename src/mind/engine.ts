/**
 * @fileoverview Lean deterministic SimulationEngine orchestrating ticks, salience gating,
 * 2-attempt validation retries, async non-blocking cognition, and stale-action fallbacks.
 */

import type {
  ActionOption,
  CognitionDecision,
  CognitionProvider,
  CognitionRequest,
  CognitionTrace,
  DecisionOutcome,
  ProviderResult,
  ValidationResult,
  WorldEvent,
} from "./types";
import { Npc } from "./models";
import { RoutePlanner, WorldState } from "./world";
import { PerceptionSystem } from "./perception";
import { SalienceEvaluator } from "./salience";
import { NeedsSystem } from "./needs";
import { ScheduleSystem } from "./schedules";
import { MemoryConsolidator, applyBeliefs } from "./memory";
import {
  CognitionContextBuilder,
  CognitionResponseValidator,
  buildCognitionPrompt,
} from "./cognition";
import { ActionRegistry } from "./actions/index";

export interface SimulationEngineOptions {
  asynchronousCognition?: boolean;
  salienceThreshold?: number;
  sessionAffinity?: string;
  /**
   * Minutes of quiet before a non-sleeping NPC receives a gentle reflective initiative cue.
   * Staggered deterministically across NPCs so quiet townsfolk stay alive without call spikes.
   * Set to `0` to disable reflective triggers. Defaults to `22`.
   */
  reflectionIntervalMinutes?: number;
  /** Minimum simulated minutes between consecutive staggered reflection slots. Defaults to `3`. */
  reflectionStaggerMinutes?: number;
}

interface CognitionOutcome {
  npc: Npc;
  salience: number;
  actions: ActionOption[];
  request?: CognitionRequest;
  traces: CognitionTrace[];
  decision?: CognitionDecision;
}

interface CognitionJob {
  npc: Npc;
  startedMinute: number;
  status: "pending" | "completed" | "failed";
  outcome?: CognitionOutcome;
  failure?: unknown;
  promise?: Promise<void>;
}

let sessionSeq = 1;

function throwIfAborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
}

export class SimulationEngine {
  readonly routePlanner: RoutePlanner;
  readonly perceptionSystem: PerceptionSystem;
  readonly salienceEvaluator: SalienceEvaluator;
  readonly needsSystem: NeedsSystem;
  readonly scheduleSystem: ScheduleSystem;
  readonly memoryConsolidator: MemoryConsolidator;
  readonly actions: ActionRegistry;
  readonly contextBuilder: CognitionContextBuilder;
  readonly validator: CognitionResponseValidator;
  readonly cognitionTraces: CognitionTrace[] = [];
  readonly sessionAffinity: string;

  private cognitionProvider: CognitionProvider;
  private asynchronousCognition: boolean;
  private readonly cognitionJobs: CognitionJob[] = [];
  private readonly reflectionIntervalMinutes: number;
  private readonly nextReflectionMinute = new Map<string, number>();
  private readonly reflectionCount = new Map<string, number>();

  private static readonly reflectionTemplates = [
    (spot: string, loc: string) =>
      `A quiet stretch passes at ${spot}; you glance around ${loc} to see who is nearby and whether anything calls for your attention.`,
    (spot: string, loc: string) =>
      `You pause for a moment at ${spot} in ${loc}, taking in the room and weighing what you ought to do next.`,
    (spot: string, loc: string) =>
      `While standing at ${spot}, you look across ${loc} and consider whether to speak with someone, check on something, or stick to your routine.`,
    (spot: string, loc: string) =>
      `Things are calm at ${spot}; you take stock of ${loc}, your own goals, and whoever is within sight.`,
  ];

  constructor(
    readonly world: WorldState,
    cognitionProvider: CognitionProvider,
    options: SimulationEngineOptions = {},
  ) {
    this.cognitionProvider = cognitionProvider;
    this.asynchronousCognition = options.asynchronousCognition ?? false;
    this.sessionAffinity = options.sessionAffinity?.trim() || `oakhaven-${sessionSeq++}`;
    this.reflectionIntervalMinutes = options.reflectionIntervalMinutes ?? 22;
    const stagger = Math.max(1, options.reflectionStaggerMinutes ?? 3);

    this.routePlanner = new RoutePlanner();
    this.perceptionSystem = new PerceptionSystem();
    this.salienceEvaluator = new SalienceEvaluator(options.salienceThreshold ?? 0.6);
    this.needsSystem = new NeedsSystem();
    this.scheduleSystem = new ScheduleSystem(30, this.routePlanner);
    this.memoryConsolidator = new MemoryConsolidator();
    this.actions = new ActionRegistry(
      world,
      this.perceptionSystem,
      this.routePlanner,
      this.scheduleSystem,
    );
    this.contextBuilder = new CognitionContextBuilder();
    this.validator = new CognitionResponseValidator();

    // Deterministically scatter initial reflection slots so quiet villagers wake up 1 at a time
    const npcsOrdered = [...world.npcs.values()].sort(
      (a, b) => this.stableNpcOrder(a.id) - this.stableNpcOrder(b.id) || a.id.localeCompare(b.id),
    );
    npcsOrdered.forEach((npc, index) => {
      this.scheduleSystem.initialize(world, npc);
      this.perceptionSystem.observeLocation(world, npc);
      if (this.reflectionIntervalMinutes > 0) {
        this.nextReflectionMinute.set(npc.id, world.minute + 3 + index * stagger);
        this.reflectionCount.set(npc.id, 0);
      }
    });
  }

  /** Hot-swap between offline heuristic mock and live LLM provider without resetting world state. */
  setProvider(provider: CognitionProvider, asynchronous?: boolean): void {
    this.cognitionProvider = provider;
    if (asynchronous !== undefined) this.asynchronousCognition = asynchronous;
  }

  /** Returns IDs of NPCs currently waiting on an in-flight async LLM decision. */
  getThinkingNpcIds(): string[] {
    return this.cognitionJobs.filter((j) => j.status === "pending").map((j) => j.npc.id);
  }

  /** Inject an external objective event (e.g. player pulling a tavern lever or ringing the bell). */
  emitExternalEvent(event: Omit<WorldEvent, "id" | "minute">): WorldEvent {
    return this.actions.emit(event);
  }

  /** Advances the simulation by exactly one simulated minute. */
  async step(signal?: AbortSignal): Promise<void> {
    throwIfAborted(signal);
    this.world.advance(1);
    this.applyCompletedCognitionJobs();

    for (const npc of this.world.npcs.values()) this.salienceEvaluator.pruneExpired(npc, this.world);
    for (const npc of this.world.npcs.values()) this.needsSystem.advance(this.world, npc, 1);
    for (const npc of this.world.npcs.values()) this.scheduleSystem.advance(this.world, npc);
    this.emitDueReflections();
    for (const npc of this.world.npcs.values()) this.memoryConsolidator.consolidate(this.world, npc);

    const candidates = [...this.world.npcs.values()]
      .filter(
        (npc) =>
          !this.hasPendingCognition(npc) &&
          !npc.isBusy(this.world.minute) &&
          npc.mind.perceptionBuffer.length > 0,
      )
      .map((npc) => ({ npc, salience: this.salienceEvaluator.aggregate(npc, this.world) }))
      .filter((candidate) => candidate.salience >= this.salienceEvaluator.threshold)
      .sort((a, b) => a.npc.id.localeCompare(b.npc.id));

    if (this.asynchronousCognition) {
      for (const candidate of candidates) {
        this.enqueueCognitionJob(candidate.npc, candidate.salience, signal);
      }
      return;
    }

    const outcomes = await Promise.all(
      candidates.map((candidate) => this.decide(candidate.npc, candidate.salience, signal)),
    );
    throwIfAborted(signal);
    for (const outcome of outcomes) this.apply(outcome);
    for (const npc of this.world.npcs.values()) this.memoryConsolidator.consolidate(this.world, npc);
  }

  async run(steps: number, signal?: AbortSignal): Promise<void> {
    for (let i = 0; i < steps; i += 1) await this.step(signal);
  }

  private hasPendingCognition(npc: Npc): boolean {
    return this.cognitionJobs.some((job) => job.npc === npc);
  }

  private stableNpcOrder(npcId: string): number {
    let h = 2166136261;
    for (let i = 0; i < npcId.length; i++) {
      h ^= npcId.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  /**
   * Emits at most one staggered internal reflection cue per tick for a quiet, awake NPC
   * whose timer has elapsed, preventing silent townsfolk from standing frozen indefinitely.
   */
  private emitDueReflections(): void {
    if (this.reflectionIntervalMinutes <= 0) return;

    const due = [...this.world.npcs.values()]
      .filter((npc) => {
        if (this.hasPendingCognition(npc) || npc.isBusy(this.world.minute)) return false;
        if (npc.currentActivity === "sleeping") return false;
        const nextMin = this.nextReflectionMinute.get(npc.id);
        return nextMin !== undefined && this.world.minute >= nextMin;
      })
      .sort(
        (a, b) =>
          (this.nextReflectionMinute.get(a.id) ?? 0) - (this.nextReflectionMinute.get(b.id) ?? 0) ||
          a.id.localeCompare(b.id),
      );

    // Wake at most 1 quiet NPC per tick to keep LLM calls smooth and affordable
    const npc = due[0];
    if (!npc) return;

    const loc = this.world.getLocation(npc.locationId);
    const spot = loc.getSpot(npc.spotId);
    const count = this.reflectionCount.get(npc.id) ?? 0;
    const template =
      SimulationEngine.reflectionTemplates[count % SimulationEngine.reflectionTemplates.length];
    this.reflectionCount.set(npc.id, count + 1);
    this.nextReflectionMinute.set(npc.id, this.world.minute + this.reflectionIntervalMinutes);

    this.world.recordPerception(npc, {
      id: this.world.nextPerceptionId(),
      minute: this.world.minute,
      text: template(spot.name, loc.name),
      locationId: npc.locationId,
      spotId: npc.spotId,
      modality: "internal",
      tags: new Set(["reflection", "initiative"]),
      entityIds: new Set([npc.id, npc.locationId]),
      salience: { unexpectedness: 0.35, goalRelevance: 0.72 },
      data: { reflectionIndex: String(count) },
    });
  }

  private enqueueCognitionJob(npc: Npc, salience: number, signal?: AbortSignal): void {
    const job: CognitionJob = { npc, startedMinute: this.world.minute, status: "pending" };
    job.promise = this.decide(npc, salience, signal).then(
      (outcome) => {
        job.outcome = outcome;
        job.status = "completed";
      },
      (failure: unknown) => {
        job.failure = failure;
        job.status = "failed";
      },
    );
    this.cognitionJobs.push(job);
  }

  private applyCompletedCognitionJobs(): void {
    const settled = this.cognitionJobs
      .filter((job) => job.status !== "pending")
      .sort((a, b) => a.startedMinute - b.startedMinute || a.npc.id.localeCompare(b.npc.id));
    if (settled.length === 0) return;

    const settledSet = new Set(settled);
    this.cognitionJobs.splice(
      0,
      this.cognitionJobs.length,
      ...this.cognitionJobs.filter((job) => !settledSet.has(job)),
    );

    for (const job of settled) {
      if (job.status === "completed" && job.outcome) {
        this.apply(job.outcome);
      } else {
        this.world.pushLog({
          minute: this.world.minute,
          category: "COGNITION",
          message: `Async cognition failed: ${
            job.failure instanceof Error ? job.failure.message : String(job.failure)
          }`,
          npcId: job.npc.id,
        });
      }
    }
  }

  private async decide(
    npc: Npc,
    salience: number,
    signal?: AbortSignal,
  ): Promise<CognitionOutcome> {
    const actions = this.actions.getAvailableActions(npc);
    if (actions.length === 0) return { npc, salience, actions, traces: [] };

    const baseRequest: CognitionRequest = {
      ...this.contextBuilder.build(this.world, npc, actions, salience),
      sessionAffinity: this.sessionAffinity,
    };
    const traces: CognitionTrace[] = [];
    let decision: CognitionDecision | undefined;
    let attemptRequest = baseRequest;

    for (let attempt = 1; attempt <= 2 && !decision; attempt += 1) {
      let providerResult: ProviderResult | undefined;
      let validation: ValidationResult;
      try {
        providerResult = await this.cognitionProvider.complete(attemptRequest, signal);
        validation = this.validator.validate(providerResult.rawResponse, attemptRequest);
      } catch (error) {
        if (signal?.aborted) throw error;
        validation = {
          isValid: false,
          errors: [`Provider failure: ${error instanceof Error ? error.message : String(error)}`],
        };
      }

      const trace: CognitionTrace = {
        npcId: npc.id,
        minute: attemptRequest.minute,
        trigger: attemptRequest.trigger,
        perceptionIds: attemptRequest.perceptions.map((p) => p.id),
        memoryIds: attemptRequest.memories.map((m) => m.id),
        availableActionIds: actions.map((a) => a.id),
        prompt: buildCognitionPrompt(attemptRequest),
        rawResponse: providerResult?.rawResponse,
        parsedDecision: validation.decision,
        latencyMilliseconds: providerResult?.latencyMilliseconds ?? 0,
        inputTokens: providerResult?.inputTokens,
        outputTokens: providerResult?.outputTokens,
        validationErrors: validation.errors,
        attempt,
      };
      traces.push(trace);

      if (validation.isValid) decision = validation.decision;
      else attemptRequest = { ...baseRequest, previousAttemptErrors: validation.errors };
    }

    return { npc, salience, actions, request: baseRequest, traces, decision };
  }

  private apply(outcome: CognitionOutcome): void {
    const { npc, actions, request } = outcome;
    if (!request) return;

    // Any real thought resets this NPC's quiet reflection timer
    if (this.reflectionIntervalMinutes > 0) {
      this.nextReflectionMinute.set(
        npc.id,
        Math.max(
          this.nextReflectionMinute.get(npc.id) ?? 0,
          this.world.minute + this.reflectionIntervalMinutes,
        ),
      );
    }

    this.world.pushLog({
      minute: this.world.minute,
      category: "COGNITION",
      message: `Triggered (salience ${outcome.salience.toFixed(2)}).`,
      npcId: npc.id,
    });

    for (const trace of outcome.traces) {
      this.cognitionTraces.push(trace);
      if (trace.validationErrors.length > 0) {
        this.world.pushLog({
          minute: this.world.minute,
          category: "VALIDATION",
          message: `Attempt ${trace.attempt} failed: ${trace.validationErrors.join("; ")}`,
          npcId: npc.id,
        });
      }
    }

    // Drain only the perceptions that triggered this decision
    const triggerIds = new Set(request.triggerPerceptionIds);
    npc.mind.perceptionBuffer.splice(
      0,
      npc.mind.perceptionBuffer.length,
      ...npc.mind.perceptionBuffer.filter((p) => !triggerIds.has(p.id)),
    );

    const fallback = this.safeFallback(actions);
    const decision =
      outcome.decision ??
      (fallback
        ? {
            action: fallback.id,
            beliefs: [],
            reason: "Cognition failed validation; using safe fallback.",
            importance: 0,
            speech: null,
          }
        : undefined);
    if (!decision) return;

    applyBeliefs(this.world, npc, decision.beliefs);
    this.memoryConsolidator.consolidateDecision(this.world, npc, decision);

    // Re-check affordances right before execution in case world state moved while waiting on LLM
    const freshActions = this.actions.getAvailableActions(npc);
    let selectedAction = freshActions.find((a) => a.id === decision.action);
    let speech = decision.speech ?? undefined;

    if (!selectedAction) {
      const freshFallback = this.safeFallback(freshActions);
      this.world.pushLog({
        minute: this.world.minute,
        category: "ACTION_STALE",
        message: `${decision.action} was no longer available; using ${freshFallback?.id ?? "none"}.`,
        npcId: npc.id,
      });
      selectedAction = freshFallback;
      speech = undefined;
    }
    if (!selectedAction) return;

    this.world.pushLog({
      minute: this.world.minute,
      category: "DECISION",
      message: `${selectedAction.id} — ${decision.reason}`,
      npcId: npc.id,
    });

    const eventsBefore = this.world.events.length;
    let applied = false;
    let failureMessage: string | undefined;
    let fallbackActionId: string | undefined;

    try {
      this.actions.execute(npc, selectedAction, speech);
      applied = true;
    } catch (error) {
      failureMessage = error instanceof Error ? error.message : String(error);
      this.world.pushLog({
        minute: this.world.minute,
        category: "ACTION_FAILED",
        message: `${selectedAction.id} failed: ${failureMessage}`,
        npcId: npc.id,
      });
      const freshFallback = this.safeFallback(freshActions);
      if (freshFallback && freshFallback.id !== selectedAction.id) {
        fallbackActionId = freshFallback.id;
        try {
          this.actions.execute(npc, freshFallback);
        } catch {
          /* best effort */
        }
      }
    }

    const decisionOutcome: DecisionOutcome = {
      selectedActionId: selectedAction.id,
      applied,
      resultingEventIds: this.world.events.slice(eventsBefore).map((e) => e.id),
      ...(failureMessage ? { failureMessage } : {}),
      ...(fallbackActionId ? { fallbackActionId } : {}),
    };
    const finalTrace = outcome.traces[outcome.traces.length - 1];
    if (finalTrace) {
      finalTrace.outcome = decisionOutcome;
      this.world.listeners.onTrace?.(finalTrace);
    }
  }

  private safeFallback(actions: readonly ActionOption[]): ActionOption | undefined {
    return (
      actions.find((a) => a.kind === "continue_current_activity") ??
      actions.find((a) => a.kind === "wait")
    );
  }
}
