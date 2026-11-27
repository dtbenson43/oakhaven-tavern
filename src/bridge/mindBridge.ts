/**
 * @fileoverview Bridges the deterministic extracted Mind Engine (`src/mind`) with
 * Oakhaven's Canvas 2D visual village (`game/`).
 *
 * Concern boundary:
 * - The engine owns discrete Locations, Spots, Perceptions, Beliefs, Memories, and Actions.
 * - Oakhaven's renderer owns pixel coordinates, A* tile pathing, sprite animation, and audio.
 * - Nothing visual is ever written back into engine world truth.
 */

import {
  ApiCognitionProvider,
  HeuristicMockProvider,
  SimulationEngine,
  WorldState,
  entities,
  listModels,
  providers,
  tags,
  type CognitionTrace,
  type LogEntry,
  type Npc,
  type ProviderId,
  type WorldEvent,
} from "../mind/index";
import {
  createOakhavenWorld,
  triggerOpeningDisturbance,
  type OakhavenWorldMeta,
} from "./oakhavenWorld";

export interface VisualCharacter {
  id: string;
  name: string;
  role: string;
  icon: string;
  x: number;
  y: number;
  visible: boolean;
  scripted: boolean;
  isCreature?: boolean;
  isThinking?: boolean;
  activity: string;
  thought: string;
  speech: string | null;
  speechTimer: number;
  needs: { energy: number; hunger: number; social: number; composure: number };
  facing: string;
  path: unknown[];
  say(text: string, duration?: number, icon?: string | null): void;
  showIcon(iconKey: string, duration?: number): void;
  faceToward(tx: number, ty: number): void;
  moveToWaypoint(
    map: unknown,
    wpKey: string | { col: number; row: number },
    speedMul?: number,
    activityText?: string | null,
  ): void;
  clearAction(): void;
}

export interface VisualSound {
  playSelect(): void;
  playVoice(ch: VisualCharacter): void;
  playLever(): void;
  playGlass(): void;
  playMagic(): void;
  playClue(): void;
  setMusicMode(mode: string): void;
}

export interface VisualDirector {
  leverProp?: { key: string; x: number; y: number };
  chestProp?: { key: string; x: number; y: number };
  spawnDust(x: number, y: number): void;
  emitSparks(x: number, y: number, count?: number, color?: string): void;
  emitAleSplash(x: number, y: number, count?: number): void;
}

export interface LiveProviderSettings {
  mode: "mock" | "llm";
  providerId: ProviderId;
  apiKey: string;
  model: string;
  endpoint: string;
  rememberInBrowser: boolean;
}

export interface MindBridgeStats {
  totalCalls: number;
  liveCalls: number;
  validationFailures: number;
  avgLatencyMs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  lastError: string | null;
}

export interface MindBridgeCallbacks {
  onWorldEvent?: (event: WorldEvent) => void;
  onTrace?: (trace: CognitionTrace) => void;
  onLog?: (entry: LogEntry) => void;
  onToast?: (message: string) => void;
}

const STORAGE_KEY = "oakhaven_mind_provider_v1";
const TILE_SIZE = 64;

export class MindBridge {
  world;
  meta: OakhavenWorldMeta;
  engine: SimulationEngine;
  simMode: "minds" | "brawl" = "brawl";
  settings: LiveProviderSettings;
  stats: MindBridgeStats = {
    totalCalls: 0,
    liveCalls: 0,
    validationFailures: 0,
    avgLatencyMs: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    lastError: null,
  };

  private map: unknown;
  private charsById = new Map<string, VisualCharacter>();
  private waypoints: Record<string, { col: number; row: number }> = {};
  private sound?: VisualSound;
  private director?: VisualDirector;
  private callbacks: MindBridgeCallbacks;

  private stepAccumSec = 0;
  private stepInFlight = false;
  private openingFired = false;
  private lastVoiceMs = 0;
  private lastErrorToastMs = 0;
  private latencySumMs = 0;
  private latestHeadline = "Villagers gather inside The Golden Tankard at dusk…";
  /** Renderer-only sub-spot idle fidget timers (never mutates engine world truth). */
  private fidgetTimers = new Map<string, number>();

  constructor(callbacks: MindBridgeCallbacks = {}) {
    this.callbacks = callbacks;
    this.settings = this.loadSettings();

    const created = createOakhavenWorld(18 * 60);
    this.world = created.world;
    this.meta = created.meta;
    this.engine = new SimulationEngine(this.world, new HeuristicMockProvider(), {
      asynchronousCognition: false,
    });
    this.bindWorldListeners();
    this.applySettings(this.settings, false);
  }

  get headline(): string {
    return this.latestHeadline;
  }

  get minute(): number {
    return this.world.minute;
  }

  get isLiveLlm(): boolean {
    return this.settings.mode === "llm";
  }

  /** Attach Oakhaven's visual map, characters, waypoints, audio & VFX handles. */
  attach(
    map: unknown,
    chars: VisualCharacter[],
    waypoints: Record<string, { col: number; row: number }>,
    sound: VisualSound,
    director: VisualDirector,
  ): void {
    this.map = map;
    this.waypoints = waypoints;
    this.sound = sound;
    this.director = director;
    this.charsById = new Map(chars.map((c) => [c.id, c]));

    if (this.simMode === "minds") {
      this.enterMindsMode(true);
    }
    this.devLogStart("attach");
  }

  /** Switch between Living Minds mode and the scripted 4-act Tavern Brawl show. */
  setSimMode(mode: "minds" | "brawl"): void {
    if (this.simMode === mode) return;
    this.simMode = mode;
    if (mode === "minds") {
      this.enterMindsMode(false);
    }
  }

  enterMindsMode(isInitial: boolean): void {
    this.sound?.setMusicMode("tavern");
    // Hide cellar raid creatures so the peaceful village + mystery unfolds naturally
    for (const creatureId of ["krix", "gloop", "puff", "swoop", "nix"]) {
      const ch = this.charsById.get(creatureId);
      if (ch) {
        ch.visible = false;
        ch.scripted = true;
        ch.speech = null;
      }
    }

    // Place every engine-managed villager onto their exact current Spot waypoint
    let staggerIdx = 0;
    for (const npc of this.world.npcs.values()) {
      const ch = this.charsById.get(npc.id);
      if (!ch) continue;
      ch.visible = true;
      ch.scripted = true;
      ch.clearAction();
      ch.activity = npc.currentActivity;
      this.fidgetTimers.set(npc.id, 3.5 + (staggerIdx++ % 6) * 1.4);
      const wpKey = this.pickWaypointForSpot(npc.spotId, npc.id);
      const wp = wpKey ? this.waypoints[wpKey] : undefined;
      if (wp) {
        if (isInitial) {
          ch.x = wp.col * TILE_SIZE;
          ch.y = wp.row * TILE_SIZE;
          ch.path = [];
        } else {
          ch.moveToWaypoint(this.map, wpKey!, 1.05, npc.currentActivity);
        }
      }
    }

    if (!this.openingFired) {
      this.openingFired = true;
      // Trigger a grounding sensory event shortly after load so the tavern comes alive organically
      setTimeout(() => {
        if (this.simMode === "minds") {
          triggerOpeningDisturbance(this.engine);
          this.sound?.playLever();
          if (this.director?.chestProp) {
            this.director.emitSparks(this.director.chestProp.x, this.director.chestProp.y - 10, 14, "#7df2b8");
          }
        }
      }, 1800);
    }
  }

  /** Advance visual sync & deterministic tick pacing from Oakhaven's render loop. */
  update(simDt: number): void {
    if (this.simMode !== "minds") return;

    const thinkingSet = new Set(this.engine.getThinkingNpcIds());
    for (const npc of this.world.npcs.values()) {
      const ch = this.charsById.get(npc.id);
      if (!ch) continue;
      ch.isThinking = thinkingSet.has(npc.id);
      ch.activity = npc.currentActivity;
      // Map engine needs (0=sated/rested, 1=starving/exhausted) -> Oakhaven Sims bars (100=full)
      ch.needs.hunger = Math.max(4, Math.min(100, Math.round((1 - npc.needs.hunger) * 100)));
      ch.needs.energy = Math.max(4, Math.min(100, Math.round((1 - npc.needs.fatigue) * 100)));

      // Renderer-only subtle sub-spot liveliness between Mind Engine decisions (never leaves current Spot!)
      if (simDt > 0 && ch.path.length === 0 && !ch.isThinking && !ch.speech && npc.currentActivity !== "sleeping") {
        const remaining = (this.fidgetTimers.get(npc.id) ?? 6) - simDt;
        if (remaining <= 0) {
          this.fidgetTimers.set(npc.id, 6.5 + Math.random() * 6.5);
          this.performSubSpotIdleFidget(npc, ch);
        } else {
          this.fidgetTimers.set(npc.id, remaining);
        }
      }
    }

    if (simDt <= 0) return;
    // Pace simulated minutes comfortably: ~1.5s/min in mock, ~2.6s/min in live LLM mode
    const tickIntervalSec = this.isLiveLlm ? 2.6 : 1.45;
    this.stepAccumSec += simDt;
    if (this.stepAccumSec >= tickIntervalSec && !this.stepInFlight) {
      this.stepAccumSec = 0;
      void this.stepOnce();
    }
  }

  /** Advance the Mind Engine by one simulated minute (works even when paused!). */
  async stepOnce(): Promise<void> {
    if (this.stepInFlight) return;
    this.stepInFlight = true;
    try {
      await this.engine.step();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.stats.lastError = msg;
      this.callbacks.onToast?.(`Mind step warning: ${msg}`);
    } finally {
      this.stepInFlight = false;
    }
  }

  /** Reset Oakhaven's Mind Engine back to 18:00 fresh state. */
  resetWorld(): void {
    const created = createOakhavenWorld(18 * 60);
    this.world = created.world;
    this.meta = created.meta;
    this.engine = new SimulationEngine(this.world, new HeuristicMockProvider(), {
      asynchronousCognition: false,
    });
    this.bindWorldListeners();
    this.applySettings(this.settings, false);
    this.openingFired = false;
    this.stats = {
      totalCalls: 0,
      liveCalls: 0,
      validationFailures: 0,
      avgLatencyMs: 0,
      totalInputTokens: 0,
      totalOutputTokens: 0,
      lastError: null,
    };
    this.latencySumMs = 0;
    this.latestHeadline = "Reset Oakhaven to 18:00 — Dusk settles over The Golden Tankard…";
    if (this.simMode === "minds") this.enterMindsMode(true);
    this.devLogStart("reset");
  }

  /** Apply provider configuration (Mock or Live LLM via OpenRouter/Fireworks/OpenAI/Anthropic/Gemini/Local). */
  applySettings(next: LiveProviderSettings, persist = true): void {
    const normalizedEndpoint = next.providerId === "custom" ? next.endpoint.trim() : "";
    this.settings = { ...next, endpoint: normalizedEndpoint };
    if (persist) this.saveSettings();

    const info = providers[this.settings.providerId];
    const resolvedEndpoint =
      this.settings.providerId === "custom" && normalizedEndpoint
        ? normalizedEndpoint
        : info.baseUrl;

    if (this.settings.mode === "llm") {
      const model = this.settings.model.trim() || info.defaultModel;
      const provider = new ApiCognitionProvider({
        endpoint: resolvedEndpoint,
        apiKey: this.settings.apiKey,
        model,
        reasoningEffort: info.reasoningEffort,
        extraHeaders: info.extraHeaders(this.settings.apiKey),
      });
      this.engine.setProvider(provider, true);
    } else {
      this.engine.setProvider(new HeuristicMockProvider(), false);
    }

    if (persist) {
      this.devLogAppend({
        type: "provider_change",
        isoTime: new Date().toISOString(),
        minute: this.world.minute,
        time: WorldState.formatTime(this.world.minute),
        mode: this.settings.mode,
        provider: this.settings.mode === "llm" ? this.settings.providerId : "mock",
        endpoint: this.settings.mode === "llm" ? resolvedEndpoint : null,
        model: this.settings.mode === "llm" ? this.settings.model : "HeuristicMockProvider",
      });
    }
  }

  async fetchModels(providerId: ProviderId, apiKey: string, endpointOverride = ""): Promise<string[]> {
    return listModels(
      providerId,
      apiKey,
      providerId === "custom" ? endpointOverride : "",
    );
  }

  /** Returns the engine Npc object corresponding to an Oakhaven visual character, if managed. */
  getNpc(id: string): Npc | undefined {
    return this.world.npcs.get(id);
  }

  /** Returns current spot + location + inEarshot + visibleNearby summary for the inspector. */
  getPresenceSummary(npcId: string): {
    locationName: string;
    spotName: string;
    inEarshot: string[];
    visibleNearby: string[];
    salience: number;
  } | null {
    const npc = this.world.npcs.get(npcId);
    if (!npc) return null;
    const loc = this.world.getLocation(npc.locationId);
    const spot = loc.getSpot(npc.spotId);
    const inEarshot: string[] = [];
    const visibleNearby: string[] = [];
    for (const other of this.world.npcs.values()) {
      if (other.id === npc.id) continue;
      if (!this.world.canSeeInLocation(npc, other.locationId, other.spotId)) continue;
      if (this.world.inSameSpot(npc, other)) inEarshot.push(other.name);
      else visibleNearby.push(`${other.name} (${loc.getSpot(other.spotId).name})`);
    }
    return {
      locationName: loc.name,
      spotName: spot.name,
      inEarshot,
      visibleNearby,
      salience: this.engine.salienceEvaluator.aggregate(npc, this.world),
    };
  }

  /** Returns most recent cognition traces for a specific character (newest first). */
  getTracesForNpc(npcId: string, limit = 10): CognitionTrace[] {
    return this.engine.cognitionTraces
      .filter((t) => t.npcId === npcId)
      .slice(-limit)
      .reverse();
  }

  /** Emit a real objective WorldEvent when the player interacts with a world prop! */
  emitPropInteraction(actionType: string): void {
    if (this.simMode !== "minds") return;
    if (actionType === "toggle_lever") {
      this.sound?.playLever();
      if (this.director?.leverProp) {
        const isOpen = this.director.leverProp.key === "c_lever_4";
        this.director.leverProp.key = isOpen ? "c_lever_1" : "c_lever_4";
        this.director.emitSparks(this.director.leverProp.x, this.director.leverProp.y - 6, 14, "#ffd078");
      }
      this.engine.emitExternalEvent({
        locationId: "tavern",
        spotId: "tavern_cask",
        objectiveDescription:
          "The cellar grate lever clanked violently and the iron floor grate rattled loose!",
        cues: [
          {
            modality: "sound",
            reach: "same_location",
            text: "The wall lever clanked loudly and the iron cellar grate rattled, sending up a chill draft of damp cellar air!",
            tags: tags("disturbance", "lever", "grate", "clue"),
            entityIds: entities("cellar_lever", "cellar_grate"),
            salience: { unexpectedness: 0.85, danger: 0.5, goalRelevance: 0.6 },
          },
          {
            modality: "sound",
            reach: "adjacent",
            text: "A loud metallic clank rang out from inside The Golden Tankard Tavern.",
            tags: tags("disturbance", "sound", "tavern"),
            entityIds: entities("tavern"),
            salience: { unexpectedness: 0.62 },
          },
        ],
      });
    } else if (actionType === "ring_bell") {
      this.sound?.playGlass();
      this.engine.emitExternalEvent({
        locationId: "tavern",
        spotId: "tavern_bar",
        objectiveDescription: "The brass tavern bar bell rang out across The Golden Tankard.",
        cues: [
          {
            modality: "sound",
            reach: "same_location",
            text: "The brass bell behind the tavern bar rang out brightly, calling attention to the counter.",
            tags: tags("disturbance", "bell", "tavern"),
            entityIds: entities("maren", "honey_ale_keg"),
            salience: { unexpectedness: 0.65, relationshipRelevance: 0.5 },
          },
          {
            modality: "sound",
            reach: "adjacent",
            text: "The brass bell inside The Golden Tankard rang clearly across Market Square.",
            tags: tags("bell", "tavern"),
            entityIds: entities("tavern"),
            salience: { unexpectedness: 0.48 },
          },
        ],
      });
    } else if (actionType === "inspect_chest") {
      this.sound?.playMagic();
      if (this.director?.chestProp) {
        this.director.emitSparks(this.director.chestProp.x, this.director.chestProp.y - 8, 16, "#b87cff");
      }
      this.engine.emitExternalEvent({
        locationId: "tavern",
        spotId: "tavern_cask",
        objectiveDescription: "Violet arcane sparks flared briefly along the clasp of the Baron's Cask!",
        cues: [
          {
            modality: "sight",
            reach: "same_location",
            text: "Violet arcane sparks suddenly flared and crackled across the iron lock of Bram's Baron's Cask!",
            tags: tags("disturbance", "magic", "chest", "anomaly"),
            entityIds: entities("baron_cask", "bram"),
            salience: { unexpectedness: 0.85, danger: 0.45, economicImpact: 0.5 },
          },
        ],
      });
    }
  }

  /** Inject a custom sensory event at a character's current location/spot so minds react! */
  injectCustomEvent(text: string, targetNpcId?: string): void {
    const clean = text.trim();
    if (!clean) return;
    const anchor = targetNpcId ? this.world.npcs.get(targetNpcId) : undefined;
    const locationId = anchor?.locationId ?? "tavern";
    const spotId = anchor?.spotId ?? "tavern_floor";
    const loc = this.world.getLocation(locationId);

    this.engine.emitExternalEvent({
      locationId,
      spotId,
      objectiveDescription: `[World Cue @ ${loc.name}] ${clean}`,
      cues: [
        {
          modality: "sound",
          reach: targetNpcId ? "same_spot" : "same_location",
          text: clean,
          tags: tags("disturbance", "custom"),
          entityIds: entities(locationId, ...(targetNpcId ? [targetNpcId] : [])),
          salience: { unexpectedness: 0.82, goalRelevance: 0.65 },
        },
      ],
    });
    this.callbacks.onToast?.(`Injected event in ${loc.name}`);
  }

  /** Player-friendly nudge converted cleanly into a gentle private perception (respects mind invariants!). */
  nudgeNpc(npcId: string, kind: "tavern" | "social" | "wander"): void {
    const npc = this.world.npcs.get(npcId);
    if (!npc) return;
    const loc = this.world.getLocation(npc.locationId);
    let text = "You feel a sudden curiosity to look around Oakhaven.";
    let cueTags = tags("disturbance", "clue");
    let entIds = entities(npc.id);

    if (kind === "tavern") {
      text =
        npc.locationId === "tavern"
          ? "You notice a strange draft near the Baron's Cask and the cellar grate."
          : "Loud voices and clinking mugs drift invitingly from The Golden Tankard Tavern.";
      entIds = entities("tavern", "baron_cask");
    } else if (kind === "social") {
      const others = [...this.world.npcs.values()].filter(
        (o) => o.id !== npc.id && o.locationId === npc.locationId,
      );
      const other = others[0];
      text = other
        ? `${other.name} catches your eye nearby in ${loc.name} — they look like they have something on their mind.`
        : `It feels quiet here in ${loc.name}; you wonder what folks in the tavern or square are talking about.`;
      if (other) entIds = entities(other.id);
      cueTags = tags("person", "approach", "disturbance");
    } else {
      text = `Something odd catches your attention somewhere in ${loc.name} — worth searching or checking out.`;
      entIds = entities(loc.id);
    }

    this.world.recordPerception(npc, {
      id: this.world.nextPerceptionId(),
      minute: this.world.minute,
      text,
      locationId: npc.locationId,
      spotId: npc.spotId,
      modality: "internal",
      tags: cueTags,
      entityIds: entIds,
      salience: { unexpectedness: 0.78, goalRelevance: 0.7 },
      data: { nudge: kind },
    });
    this.callbacks.onToast?.(`Sent subtle cue to ${npc.name}'s mind`);
  }

  private bindWorldListeners(): void {
    this.world.listeners = {
      onEvent: (event) => this.handleWorldEvent(event),
      onLog: (entry) => this.callbacks.onLog?.(entry),
      onTrace: (trace) => this.handleTrace(trace),
    };
  }

  private handleWorldEvent(event: WorldEvent): void {
    this.latestHeadline = event.objectiveDescription;
    this.callbacks.onWorldEvent?.(event);

    const loc = this.world.locations.get(event.locationId);
    const spot = loc?.spots.get(event.spotId);
    const actorNpc = event.actorId ? this.world.npcs.get(event.actorId) : undefined;
    this.devLogAppend({
      type: "world_event",
      minute: event.minute,
      time: WorldState.formatTime(event.minute),
      eventId: event.id,
      actionKind: event.actionKind ?? "external",
      actorId: event.actorId ?? null,
      actorName: actorNpc?.name ?? null,
      locationId: event.locationId,
      location: loc?.name ?? event.locationId,
      spotId: event.spotId,
      spot: spot?.name ?? event.spotId,
      targetId: event.targetId ?? null,
      speech: event.speech ?? null,
      description: event.objectiveDescription,
      npcPositions: this.snapshotNpcPositions(),
    });

    if (this.simMode !== "minds") return;
    const actor = event.actorId ? this.charsById.get(event.actorId) : undefined;
    const target = event.targetId ? this.charsById.get(event.targetId) : undefined;

    if (actor && (event.actionKind === "go_to" || event.actionKind === "go_to_spot" || event.actionKind === "move_closer")) {
      this.fidgetTimers.set(actor.id, 8.0);
      const npc = this.world.npcs.get(actor.id);
      const activity = npc?.currentActivity ?? actor.activity;
      if (event.actionKind === "move_closer" && target) {
        // Walk politely right beside the target character
        const offsetCol = target.x > actor.x ? -0.68 : 0.68;
        const col = Math.max(1, Math.min(36, target.x / TILE_SIZE + offsetCol));
        const row = Math.max(1, Math.min(24, target.y / TILE_SIZE));
        actor.moveToWaypoint(this.map, { col, row }, 1.0, activity);
      } else {
        const wpKey = this.pickWaypointForSpot(event.spotId, actor.id);
        if (wpKey) actor.moveToWaypoint(this.map, wpKey, 1.0, activity);
      }
    }

    if (actor && event.actionKind === "talk_to" && event.speech) {
      if (target) {
        actor.faceToward(target.x, target.y);
        target.faceToward(actor.x, actor.y);
      }
      actor.say(event.speech, 5.4, actor.icon);
      const now = performance.now();
      if (now - this.lastVoiceMs > 900) {
        this.lastVoiceMs = now;
        this.sound?.playVoice(actor);
      }
    }

    if (actor && (event.actionKind === "inspect" || event.actionKind === "search")) {
      const wpKey = this.pickWaypointForSpot(event.spotId, actor.id);
      if (wpKey) actor.moveToWaypoint(this.map, wpKey, 1.0, actor.activity);
      actor.showIcon("icon_magic", 3.2);
      this.director?.emitSparks(actor.x, actor.y - 26, 8, "#f5d896");
    }

    if (actor && event.actionKind === "eat") {
      actor.showIcon("icon_beer", 3.5);
      if (actor.id === "king" && "playClip" in actor && typeof (actor as { playClip?: (c: string) => void }).playClip === "function") {
        (actor as { playClip: (c: string) => void }).playClip("toast_down");
      }
    }
  }

  private handleTrace(trace: CognitionTrace): void {
    this.stats.totalCalls += 1;
    if (this.isLiveLlm) this.stats.liveCalls += 1;
    if (trace.validationErrors.length > 0) {
      this.stats.validationFailures += 1;
      this.stats.lastError = trace.validationErrors[0];
      const now = performance.now();
      if (this.isLiveLlm && now - this.lastErrorToastMs > 8000) {
        this.lastErrorToastMs = now;
        this.callbacks.onToast?.(`LLM error: ${trace.validationErrors[0].slice(0, 95)}`);
      }
    } else {
      this.stats.lastError = null;
    }
    this.latencySumMs += trace.latencyMilliseconds;
    this.stats.avgLatencyMs = Math.round(this.latencySumMs / this.stats.totalCalls);
    this.stats.totalInputTokens += trace.inputTokens ?? 0;
    this.stats.totalOutputTokens += trace.outputTokens ?? 0;

    const ch = this.charsById.get(trace.npcId);
    if (ch && trace.parsedDecision?.reason) {
      ch.thought = trace.parsedDecision.reason;
    }

    const npc = this.world.npcs.get(trace.npcId);
    const presence = this.getPresenceSummary(trace.npcId);
    this.devLogAppend({
      type: "trace",
      minute: trace.minute,
      time: WorldState.formatTime(trace.minute),
      npcId: trace.npcId,
      npcName: npc?.name ?? trace.npcId,
      locationId: npc?.locationId ?? null,
      location: presence?.locationName ?? null,
      spotId: npc?.spotId ?? null,
      spot: presence?.spotName ?? null,
      inEarshot: presence?.inEarshot ?? [],
      visibleNearby: presence?.visibleNearby ?? [],
      activity: npc?.currentActivity ?? null,
      trigger: trace.trigger,
      attempt: trace.attempt,
      action: trace.parsedDecision?.action ?? null,
      reason: trace.parsedDecision?.reason ?? null,
      speech: trace.parsedDecision?.speech ?? null,
      importance: trace.parsedDecision?.importance ?? null,
      beliefsProposed: trace.parsedDecision?.beliefs ?? [],
      activeBeliefs: npc?.mind.beliefs.map((b) => ({
        id: b.id,
        text: b.text,
        confidence: b.confidence,
        certainty: b.certainty,
        basis: b.basis,
      })) ?? [],
      memoriesCount: npc?.mind.memories.length ?? 0,
      validationErrors: trace.validationErrors,
      outcome: trace.outcome ?? null,
      latencyMs: trace.latencyMilliseconds,
      inputTokens: trace.inputTokens ?? null,
      outputTokens: trace.outputTokens ?? null,
      rawResponse: trace.rawResponse ?? null,
    });

    this.callbacks.onTrace?.(trace);
  }

  /** Export full structured JSON snapshot of the current run (for manual download anytime). */
  exportRunJson(): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        minute: this.world.minute,
        time: WorldState.formatDayTime(this.world.minute),
        mode: this.settings.mode,
        provider: this.settings.mode === "llm" ? this.settings.providerId : "mock",
        model: this.settings.mode === "llm" ? this.settings.model : "HeuristicMockProvider",
        stats: this.stats,
        npcs: [...this.world.npcs.values()].map((npc) => {
          const loc = this.world.getLocation(npc.locationId);
          return {
            id: npc.id,
            name: npc.name,
            locationId: npc.locationId,
            location: loc.name,
            spotId: npc.spotId,
            spot: loc.getSpot(npc.spotId).name,
            activity: npc.currentActivity,
            goal: npc.currentGoal,
            needs: { ...npc.needs },
            foodRations: npc.foodRations,
            beliefs: npc.mind.beliefs,
            memories: npc.mind.memories.map((m) => ({ id: m.id, minute: m.minute, text: m.text })),
            recentActions: npc.mind.recentActions,
          };
        }),
        log: this.world.log.filter((e) => e.category !== "PERCEPTION"),
        traces: this.engine.cognitionTraces.map(({ prompt: _prompt, ...rest }) => rest),
      },
      null,
      2,
    );
  }

  private snapshotNpcPositions(): Record<string, { locationId: string; location: string; spotId: string; spot: string }> {
    const out: Record<string, { locationId: string; location: string; spotId: string; spot: string }> = {};
    for (const npc of this.world.npcs.values()) {
      const loc = this.world.getLocation(npc.locationId);
      out[npc.id] = {
        locationId: npc.locationId,
        location: loc.name,
        spotId: npc.spotId,
        spot: loc.getSpot(npc.spotId).name,
      };
    }
    return out;
  }

  private devLogStart(reason: string): void {
    if (!import.meta.env.DEV || typeof fetch === "undefined") return;
    const payload = {
      type: "session_start",
      reason,
      isoTime: new Date().toISOString(),
      minute: this.world.minute,
      time: WorldState.formatDayTime(this.world.minute),
      mode: this.settings.mode,
      provider: this.settings.mode === "llm" ? this.settings.providerId : "mock",
      endpoint:
        this.settings.mode === "llm"
          ? this.settings.providerId === "custom" && this.settings.endpoint
            ? this.settings.endpoint
            : providers[this.settings.providerId].baseUrl
          : null,
      model: this.settings.mode === "llm" ? this.settings.model : "HeuristicMockProvider",
      npcs: [...this.world.npcs.values()].map((npc) => {
        const loc = this.world.getLocation(npc.locationId);
        return {
          id: npc.id,
          name: npc.name,
          locationId: npc.locationId,
          location: loc.name,
          spotId: npc.spotId,
          spot: loc.getSpot(npc.spotId).name,
          activity: npc.currentActivity,
        };
      }),
    };
    void fetch("/__mind-log/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => {});
  }

  private devLogAppend(record: Record<string, unknown>): void {
    if (!import.meta.env.DEV || typeof fetch === "undefined") return;
    void fetch("/__mind-log/append", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    }).catch(() => {});
  }

  /**
   * Purely visual micro-movement inside the NPC's current engine Spot so townsfolk look
   * naturally alive (shifting along the bar, glancing at neighbors, pacing steps) without
   * mutating engine world truth or spending LLM calls.
   */
  private performSubSpotIdleFidget(npc: Npc, ch: VisualCharacter): void {
    const candidates = this.meta.spotWaypoints[npc.spotId] ?? [];

    // 1. If the spot has multiple waypoints (e.g. tavern_bar, tavern_floor, market_campfire), stroll to another one
    if (candidates.length > 1) {
      const farEnough = candidates.filter((key) => {
        const wp = this.waypoints[key];
        return wp && Math.hypot(wp.col * TILE_SIZE - ch.x, wp.row * TILE_SIZE - ch.y) > 26;
      });
      if (farEnough.length > 0 && Math.random() < 0.72) {
        const chosen = farEnough[Math.floor(Math.random() * farEnough.length)];
        ch.moveToWaypoint(this.map, chosen, 0.62, npc.currentActivity);
        return;
      }
    }

    // 2. Otherwise glance toward a nearby visible villager in the same location, or shift half a step
    const sameLocOthers = [...this.world.npcs.values()]
      .filter((o) => o.id !== npc.id && o.locationId === npc.locationId)
      .map((o) => this.charsById.get(o.id))
      .filter((o): o is VisualCharacter => Boolean(o && o.visible));
    if (sameLocOthers.length > 0 && Math.random() < 0.65) {
      const peer = sameLocOthers[Math.floor(Math.random() * sameLocOthers.length)];
      ch.faceToward(peer.x, peer.y);
      return;
    }

    // Gentle small weight-shift within ~0.4 tiles of the spot's anchor waypoint
    const anchorKey = candidates[0];
    const anchor = anchorKey ? this.waypoints[anchorKey] : undefined;
    const mapObj = this.map as { cols?: number; rows?: number; walkable?: boolean[][] } | undefined;
    if (anchor && mapObj?.walkable && mapObj.cols && mapObj.rows) {
      const col = anchor.col + (Math.random() - 0.5) * 0.75;
      const row = anchor.row + (Math.random() - 0.5) * 0.65;
      const tc = Math.floor(col);
      const tr = Math.floor(row);
      if (tc >= 1 && tc < mapObj.cols - 1 && tr >= 1 && tr < mapObj.rows - 1 && mapObj.walkable[tr][tc]) {
        ch.moveToWaypoint(this.map, { col, row }, 0.55, npc.currentActivity);
      }
    }
  }

  private pickWaypointForSpot(spotId: string, actorId: string): string | undefined {
    const candidates = this.meta.spotWaypoints[spotId];
    if (!candidates || candidates.length === 0) return undefined;
    if (candidates.length === 1) return candidates[0];

    // Pick least crowded waypoint at this spot, deterministic tie-break by actorId hash
    let best = candidates[0];
    let bestScore = Number.POSITIVE_INFINITY;
    let hash = 0;
    for (let i = 0; i < actorId.length; i++) hash = (hash * 31 + actorId.charCodeAt(i)) % 97;

    for (let i = 0; i < candidates.length; i++) {
      const key = candidates[(i + hash) % candidates.length];
      const wp = this.waypoints[key];
      if (!wp) continue;
      const wx = wp.col * TILE_SIZE;
      const wy = wp.row * TILE_SIZE;
      let crowd = 0;
      for (const other of this.charsById.values()) {
        if (other.id === actorId || !other.visible) continue;
        const d = Math.hypot(other.x - wx, other.y - wy);
        if (d < 46) crowd += 46 - d;
      }
      if (crowd < bestScore) {
        bestScore = crowd;
        best = key;
      }
    }
    return best;
  }

  private loadSettings(): LiveProviderSettings {
    const defaults: LiveProviderSettings = {
      mode: "mock",
      providerId: "openrouter",
      apiKey: "",
      model: providers.openrouter.defaultModel,
      endpoint: "",
      rememberInBrowser: false,
    };
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) ?? window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<LiveProviderSettings>;
      const providerId: ProviderId =
        parsed.providerId && parsed.providerId in providers ? parsed.providerId : "openrouter";
      return {
        mode: parsed.mode === "llm" ? "llm" : "mock",
        providerId,
        apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
        model: typeof parsed.model === "string" && parsed.model.trim()
          ? parsed.model
          : providers[providerId].defaultModel,
        endpoint: providerId === "custom" && typeof parsed.endpoint === "string" ? parsed.endpoint : "",
        rememberInBrowser: Boolean(parsed.rememberInBrowser),
      };
    } catch {
      return defaults;
    }
  }

  private saveSettings(): void {
    try {
      const payload = JSON.stringify(this.settings);
      if (this.settings.rememberInBrowser) {
        window.localStorage.setItem(STORAGE_KEY, payload);
        window.sessionStorage.removeItem(STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(STORAGE_KEY, payload);
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      /* ignore private-mode storage restrictions */
    }
  }
}
