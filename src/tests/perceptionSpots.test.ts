import { describe, expect, it } from "vitest";
import {
  ActionRegistry,
  Location,
  Npc,
  PerceptionSystem,
  RoutePlanner,
  ScheduleSystem,
  WorldState,
  entities,
  tags,
} from "../mind/index";

function makeTavernTestWorld() {
  const world = new WorldState(18 * 60);
  world.addLocation(
    new Location(
      "tavern",
      "Tavern",
      "A lively hall",
      [
        { id: "bar", name: "the Bar" },
        { id: "hearth", name: "the Hearth" },
        { id: "alcove", name: "the Curtained Alcove", screened: true },
      ],
      "bar",
    ),
  );
  world.addLocation(new Location("square", "Market Square", "Outside plaza"));
  world.connect("tavern", "square", 1);

  const maren = world.addNpc(new Npc("maren", "Maren", "Keeper", ["sharp"], "tavern", "bar", "tending bar", "serve"));
  const rowan = world.addNpc(new Npc("rowan", "Rowan", "Knight", ["bold"], "tavern", "bar", "drinking", "chat"));
  const cedric = world.addNpc(new Npc("cedric", "Cedric", "Elder", ["witty"], "tavern", "hearth", "warming up", "rest"));
  const spy = world.addNpc(new Npc("spy", "Vex", "Stranger", ["quiet"], "tavern", "alcove", "hiding", "listen"));
  const marcus = world.addNpc(new Npc("marcus", "Marcus", "Guard", ["dutiful"], "square", "square_entrance", "patrolling", "watch"));

  const perception = new PerceptionSystem();
  const routePlanner = new RoutePlanner();
  const scheduleSystem = new ScheduleSystem(30, routePlanner);
  const actions = new ActionRegistry(world, perception, routePlanner, scheduleSystem);

  return { world, perception, actions, maren, rowan, cedric, spy, marcus };
}

describe("Spots, Earshot, and Perception Reach", () => {
  it("keeps same_spot speech strictly in earshot and never leaks across the room", () => {
    const { actions, maren, rowan, cedric, marcus } = makeTavernTestWorld();
    const talk = actions.getAvailableActions(maren).find((a) => a.id === "talk_to:rowan");
    expect(talk).toBeDefined();
    // Cedric is across the tavern at the hearth, so talk_to:cedric must NOT be offered
    expect(actions.getAvailableActions(maren).some((a) => a.id === "talk_to:cedric")).toBe(false);
    // Instead move_closer:cedric IS offered
    expect(actions.getAvailableActions(maren).some((a) => a.id === "move_closer:cedric")).toBe(true);

    actions.execute(maren, talk!, "Did you hear the cellar rattle?");

    expect(rowan.mind.perceptionBuffer.some((p) => p.modality === "speech" && p.tags.has("addressed") && p.text.includes("cellar rattle"))).toBe(true);
    expect(cedric.mind.perceptionBuffer.some((p) => p.modality === "speech")).toBe(false);
    expect(marcus.mind.perceptionBuffer.some((p) => p.modality === "speech")).toBe(false);
  });

  it("delivers lower-salience overheard speech to same-spot bystanders without duplicating the direct listener", () => {
    const { world, actions, maren, rowan } = makeTavernTestWorld();
    const bystander = world.addNpc(new Npc("bram", "Bram", "Merchant", ["nosy"], "tavern", "bar", "sipping", "sell"));

    const talk = actions.getAvailableActions(maren).find((a) => a.id === "talk_to:rowan")!;
    actions.execute(maren, talk, "Keep an eye on the grate.");

    const rowanSpeech = rowan.mind.perceptionBuffer.filter((p) => p.modality === "speech");
    const bramSpeech = bystander.mind.perceptionBuffer.filter((p) => p.modality === "speech");
    expect(rowanSpeech).toHaveLength(1);
    expect(rowanSpeech[0].tags.has("addressed")).toBe(true);
    expect(bramSpeech).toHaveLength(1);
    expect(bramSpeech[0].tags.has("overheard")).toBe(true);
    expect((bramSpeech[0].salience.relationshipRelevance ?? 0)).toBeLessThan(0.5);
  });

  it("honors reach before modality: same_location sight does not leak to visible neighbor rooms", () => {
    const { world, actions, maren, cedric, spy, marcus } = makeTavernTestWorld();
    world.setVisible("square", "tavern", true);

    actions.emit({
      locationId: "tavern",
      spotId: "bar",
      actorId: maren.id,
      objectiveDescription: "Maren dropped a pewter mug.",
      cues: [
        {
          modality: "sight",
          reach: "same_location",
          excludeActor: true,
          text: "Maren dropped a mug behind the bar.",
          tags: tags("clatter"),
          entityIds: entities(maren.id),
          salience: { unexpectedness: 0.5 },
        },
      ],
    });

    // Cedric at the unscreened hearth sees it
    expect(cedric.mind.perceptionBuffer.some((p) => p.text.includes("dropped a mug"))).toBe(true);
    // Spy inside the screened alcove does NOT see it
    expect(spy.mind.perceptionBuffer.some((p) => p.text.includes("dropped a mug"))).toBe(false);
    // Marcus in an adjacent (even visible!) location does NOT see a same_location cue
    expect(marcus.mind.perceptionBuffer.some((p) => p.text.includes("dropped a mug"))).toBe(false);
  });

  it("allows move_closer to cross spots and unlocks talk_to, while invalidating departed conversations", () => {
    const { actions, maren, rowan } = makeTavernTestWorld();
    const talkRowan = actions.getAvailableActions(maren).find((a) => a.id === "talk_to:rowan")!;
    actions.execute(maren, talkRowan, "Stay right there.");
    expect(actions.getAvailableActions(maren).some((a) => a.id === "continue_current_activity")).toBe(true);

    // Rowan walks over to the hearth -> Maren's conversation premise becomes invalid!
    const moveRowan = actions.getAvailableActions(rowan).find((a) => a.id === "move_closer:cedric")!;
    actions.execute(rowan, moveRowan);
    expect(rowan.spotId).toBe("hearth");
    expect(actions.getAvailableActions(rowan).some((a) => a.id === "talk_to:cedric")).toBe(true);
    expect(actions.getAvailableActions(maren).some((a) => a.id === "continue_current_activity")).toBe(false);
  });

  it("hides characters inside screened spots from cross-spot observation and move_closer", () => {
    const { actions, maren, spy } = makeTavernTestWorld();
    const opts = actions.getAvailableActions(maren);
    expect(opts.some((a) => a.targetId === spy.id)).toBe(false);
    // Still allows walking directly to the alcove spot itself
    expect(opts.some((a) => a.id === "go_to_spot:alcove")).toBe(true);
  });
});
