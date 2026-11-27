import { describe, expect, it } from "vitest";
import {
  HeuristicMockProvider,
  SimulationEngine,
  type CognitionProvider,
} from "../mind/index";
import { createOakhavenWorld, triggerOpeningDisturbance } from "../bridge/oakhavenWorld";

describe("Oakhaven World & SimulationEngine Integration", () => {
  it("runs a 90-tick deterministic Oakhaven soak with perceptions, inspections, speech, and beliefs", async () => {
    const { world } = createOakhavenWorld(18 * 60);
    const engine = new SimulationEngine(world, new HeuristicMockProvider());

    triggerOpeningDisturbance(engine);
    await engine.run(90);

    expect(world.minute).toBe(18 * 60 + 90);
    expect(engine.cognitionTraces.length).toBeGreaterThan(5);
    // Zero schema validation errors in deterministic mock mode
    const invalidTraces = engine.cognitionTraces.filter((t) => t.validationErrors.length > 0);
    expect(invalidTraces).toHaveLength(0);

    // At least one inspection, one speech event, and one formed belief across the town
    const inspected = world.events.some((e) => e.actionKind === "inspect");
    const talked = world.events.some((e) => e.actionKind === "talk_to");
    const totalBeliefsOrMemories = [...world.npcs.values()].reduce(
      (sum, npc) => sum + npc.mind.beliefs.length + npc.mind.beliefArchive.length,
      0,
    );
    expect(inspected).toBe(true);
    expect(talked).toBe(true);
    expect(totalBeliefsOrMemories).toBeGreaterThan(0);
  });

  it("auto-approaches inspectable objects and lets search uncover hidden clues while clearing conversation premise", () => {
    const { world } = createOakhavenWorld(18 * 60);
    const engine = new SimulationEngine(world, new HeuristicMockProvider());
    const rowan = world.getNpc("rowan");
    const lyra = world.getNpc("lyra");

    // Rowan starts on tavern_floor with Lyra
    expect(rowan.spotId).toBe("tavern_floor");
    const talk = engine.actions.getAvailableActions(rowan).find((a) => a.id === `talk_to:${lyra.id}`)!;
    engine.actions.execute(rowan, talk, "Look at that cask.");
    expect(rowan.currentActivityPremise?.targetNpcId).toBe(lyra.id);

    // Inspecting baron_cask auto-approaches tavern_cask
    const inspect = engine.actions.getAvailableActions(rowan).find((a) => a.id === "inspect:baron_cask")!;
    engine.actions.execute(rowan, inspect);
    expect(rowan.spotId).toBe("tavern_cask");
    expect(rowan.mind.perceptionBuffer.some((p) => p.modality === "inspection")).toBe(true);

    // Search clears any conversation premise and discovers hidden wet green tracks
    const search = engine.actions.getAvailableActions(rowan).find((a) => a.id === "search")!;
    engine.actions.execute(rowan, search);
    expect(rowan.currentActivityPremise?.targetNpcId).toBeUndefined();
    expect(
      rowan.mind.perceptionArchive.some((p) => p.text.includes("greenish smudges")),
    ).toBe(true);
  });

  it("runs non-blocking asynchronous cognition and falls back cleanly on invalid provider output", async () => {
    const { world } = createOakhavenWorld(18 * 60);
    let resolveCall!: () => void;
    const deferred = new Promise<void>((r) => {
      resolveCall = r;
    });

    const slowInvalidProvider: CognitionProvider = {
      async complete() {
        await deferred;
        return { rawResponse: "not valid json at all", latencyMilliseconds: 5 };
      },
    };

    const engine = new SimulationEngine(world, slowInvalidProvider, {
      asynchronousCognition: true,
    });
    triggerOpeningDisturbance(engine);

    // Tick 1 dispatches jobs without blocking
    await engine.step();
    expect(engine.getThinkingNpcIds().length).toBeGreaterThan(0);

    // Resolve the slow provider and advance a tick to settle & apply safe fallbacks
    resolveCall();
    await new Promise((r) => setTimeout(r, 10));
    await engine.step();
    expect(engine.getThinkingNpcIds()).toHaveLength(0);
    expect(world.log.some((l) => l.category === "VALIDATION")).toBe(true);
    expect(world.log.some((l) => l.category === "DECISION")).toBe(true);
  });

  it("wakes quiet villagers gradually via staggered reflective initiative without simultaneous spikes", async () => {
    const { world } = createOakhavenWorld(18 * 60);
    const engine = new SimulationEngine(world, new HeuristicMockProvider(), {
      reflectionIntervalMinutes: 22,
      reflectionStaggerMinutes: 3,
    });

    // No external disturbance at all — run 25 ticks and verify multiple distinct quiet NPCs wake up staggered
    await engine.run(25);
    const reflectedNpcs = new Set(
      engine.cognitionTraces.map((t) => t.npcId),
    );
    expect(reflectedNpcs.size).toBeGreaterThanOrEqual(5);

    // At most 1 reflection cue fires per tick
    const reflectionMinutes = [...world.npcs.values()]
      .flatMap((npc) => npc.mind.perceptionArchive)
      .filter((p) => p.tags.has("reflection"))
      .map((p) => p.minute);
    const uniqueMinutes = new Set(reflectionMinutes);
    expect(uniqueMinutes.size).toBe(reflectionMinutes.length);
  });
});
