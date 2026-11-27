import { describe, expect, it } from "vitest";
import {
  ActionRegistry,
  Location,
  MemoryConsolidator,
  MentalState,
  NeedsSystem,
  Npc,
  PerceptionSystem,
  RoutePlanner,
  ScheduleSystem,
  WorldState,
  applyBeliefs,
} from "../mind/index";

describe("Belief Lifecycle, Consolidation, and Biological Needs", () => {
  it("supersedes held beliefs with revision history and consolidates stable beliefs into memory", () => {
    const world = new WorldState(18 * 60);
    world.addLocation(new Location("tavern", "Tavern", "Hall"));
    const maren = world.addNpc(new Npc("maren", "Maren", "Keeper", ["sharp"], "tavern", "tavern_entrance", "working", "serve"));

    const p1 = {
      id: world.nextPerceptionId(),
      minute: world.minute,
      text: "The ale keg feels oddly light.",
      locationId: "tavern",
      spotId: "tavern_entrance",
      modality: "inspection" as const,
      tags: new Set(["keg", "clue"]),
      entityIds: new Set(["honey_ale_keg"]),
      salience: { unexpectedness: 0.7 },
      data: {},
    };
    world.recordPerception(maren, p1);

    applyBeliefs(world, maren, [
      {
        text: "Someone may be tapping the honey-ale keg.",
        confidence: 0.6,
        certainty: "suspected",
        basis: [p1.id],
        minute: world.minute,
        supersedes: null,
      },
    ]);
    expect(maren.mind.beliefs).toHaveLength(1);
    const bId = maren.mind.beliefs[0].id!;

    // Advance 20 minutes and reinforce via supersedes
    world.advance(20);
    applyBeliefs(world, maren, [
      {
        text: "Someone is definitely draining the honey-ale keg.",
        confidence: 0.9,
        certainty: "inferred",
        basis: [p1.id],
        minute: world.minute,
        supersedes: bId,
      },
    ]);

    expect(maren.mind.beliefs).toHaveLength(1);
    expect(maren.mind.beliefs[0].id).toBe(bId);
    expect(maren.mind.beliefs[0].reinforcementCount).toBe(2);
    expect(maren.mind.beliefs[0].revisions).toHaveLength(1);

    const consolidator = new MemoryConsolidator();
    consolidator.consolidate(world, maren);

    // Promoted into long-term memory and retired from active beliefs
    expect(maren.mind.memories.some((m) => m.data.consolidatedFromBeliefId === bId)).toBe(true);
    expect(maren.mind.beliefs).toHaveLength(0);
    expect(maren.mind.beliefArchive[0].retirementReason).toBe("consolidated");
  });

  it("enforces active belief capacity cap so prompt size stays bounded", () => {
    const world = new WorldState(18 * 60);
    world.addLocation(new Location("tavern", "Tavern", "Hall"));
    const npc = world.addNpc(new Npc("rowan", "Rowan", "Knight", ["bold"], "tavern", "tavern_entrance", "drinking", "chat"));

    for (let i = 0; i < MentalState.activeBeliefCapacity + 4; i++) {
      world.addBelief(npc, {
        text: `Belief number ${i}`,
        confidence: 0.3 + i * 0.03,
        certainty: "suspected",
        basis: [],
        minute: world.minute,
      });
    }

    new MemoryConsolidator().consolidate(world, npc);
    expect(npc.mind.beliefs).toHaveLength(MentalState.activeBeliefCapacity);
    expect(npc.mind.beliefArchive).toHaveLength(4);
  });

  it("emits band-crossing need perceptions and restores standing activity after eating ends", () => {
    const world = new WorldState(18 * 60);
    world.addLocation(new Location("tavern", "Tavern", "Hall"));
    const npc = world.addNpc(new Npc("tomas", "Tomas", "Woodcutter", ["jovial"], "tavern", "tavern_entrance", "carving wood", "work", 2));
    const needs = new NeedsSystem();

    // Advance enough minutes to cross at least hunger band 1
    for (let i = 0; i < 80; i++) {
      world.advance(1);
      needs.advance(world, npc, 1);
    }
    expect(npc.needBands.hunger).toBeGreaterThanOrEqual(1);
    expect(npc.mind.perceptionBuffer.some((p) => p.tags.has("hunger"))).toBe(true);

    const perception = new PerceptionSystem();
    const routePlanner = new RoutePlanner();
    const scheduleSystem = new ScheduleSystem(30, routePlanner);
    const actions = new ActionRegistry(world, perception, routePlanner, scheduleSystem);

    const eat = actions.getAvailableActions(npc).find((a) => a.id === "eat")!;
    expect(eat).toBeDefined();
    actions.execute(npc, eat);

    // Eating displaces standing activity and blocks continue_current_activity
    expect(npc.currentActivity).toBe("eating");
    expect(npc.needs.hunger).toBe(0);
    expect(npc.foodRations).toBe(1);
    expect(actions.getAvailableActions(npc).some((a) => a.id === "continue_current_activity")).toBe(false);

    // After 4 minutes, standing activity is automatically restored!
    world.advance(4);
    expect(npc.currentActivity).toBe("carving wood");
    expect(actions.getAvailableActions(npc).some((a) => a.id === "continue_current_activity")).toBe(true);
  });
});
