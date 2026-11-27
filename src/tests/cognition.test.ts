import { describe, expect, it, vi } from "vitest";
import {
  ActionRegistry,
  ApiCognitionProvider,
  CognitionContextBuilder,
  CognitionResponseSanitizer,
  CognitionResponseValidator,
  Location,
  Npc,
  PerceptionSystem,
  RoutePlanner,
  ScheduleSystem,
  WorldState,
  buildCognitionPrompt,
} from "../mind/index";

function makeContextFixture() {
  const world = new WorldState(18 * 60);
  world.addLocation(
    new Location(
      "tavern",
      "The Golden Tankard",
      "Tavern",
      [
        { id: "bar", name: "the Bar" },
        { id: "hearth", name: "the Hearth" },
        { id: "backroom", name: "the Back Room", screened: true },
      ],
      "bar",
    ),
  );
  const maren = world.addNpc(new Npc("maren", "Maren", "Keeper", ["warm"], "tavern", "bar", "pouring ale", "serve"));
  const rowan = world.addNpc(new Npc("rowan", "Rowan", "Knight", ["bold"], "tavern", "bar", "chatting", "drink"));
  const cedric = world.addNpc(new Npc("cedric", "Cedric", "Elder", ["wise"], "tavern", "hearth", "warming up", "rest"));
  world.addNpc(new Npc("hidden_npc", "Shade", "Rogue", ["quiet"], "tavern", "backroom", "lurking", "hide"));

  const perception = new PerceptionSystem();
  const routePlanner = new RoutePlanner();
  const scheduleSystem = new ScheduleSystem(30, routePlanner);
  const actions = new ActionRegistry(world, perception, routePlanner, scheduleSystem);

  world.recordPerception(maren, {
    id: world.nextPerceptionId(),
    minute: world.minute,
    text: "A sharp clank echoed from the cellar grate.",
    locationId: "tavern",
    spotId: "bar",
    modality: "sound",
    tags: new Set(["disturbance"]),
    entityIds: new Set(["tavern"]),
    salience: { unexpectedness: 0.8 },
    data: {},
  });
  const mem = world.addMemory(maren, "The ale keg was full this morning.", ["ale"], ["tavern"]);
  const belief = world.addBelief(maren, {
    text: "Something might be beneath the cellar grate.",
    confidence: 0.5,
    certainty: "suspected",
    basis: [mem.id],
    minute: world.minute,
  });

  const builder = new CognitionContextBuilder();
  const available = actions.getAvailableActions(maren);
  const request = builder.build(world, maren, available, 0.8);
  return { world, maren, rowan, cedric, request, mem, belief };
}

describe("Cognition Pipeline, Presence Roster & Validation", () => {
  it("builds separate inEarshot and visibleNearby rosters and excludes screened spots", () => {
    const { request } = makeContextFixture();
    expect(request.inEarshot.map((p) => p.name)).toEqual(["Rowan"]);
    expect(request.visibleNearby.map((p) => p.name)).toEqual(["Cedric"]);
    const promptJson = JSON.parse(buildCognitionPrompt(request));
    expect(promptJson.character.spot).toBe("the Bar");
    expect(promptJson.inEarshot).toHaveLength(1);
    expect(promptJson.visibleNearby).toHaveLength(1);
  });

  it("sanitizes <think> blocks and surrounding commentary cleanly", () => {
    const raw = `<think>Let me consider what Maren knows...</think>\nHere is the JSON:\n{"action":"wait","beliefs":[],"reason":"Watching.","importance":0.2,"speech":null}`;
    const cleaned = CognitionResponseSanitizer.sanitize(raw);
    expect(JSON.parse(cleaned).action).toBe("wait");
  });

  it("rejects off-menu actions, unsupplied basis IDs, invalid supersedes, and missing speech", () => {
    const { request } = makeContextFixture();
    const validator = new CognitionResponseValidator();

    const bad = validator.validate(
      JSON.stringify({
        action: "cast_fireball",
        beliefs: [
          {
            text: "Goblins stole my gold.",
            confidence: 0.9,
            certainty: "known",
            basis: ["P999"],
            supersedes: "B999",
          },
        ],
        reason: "I know it!",
        importance: 0.8,
      }),
      request,
    );

    expect(bad.isValid).toBe(false);
    expect(bad.errors.some((e) => e.includes("not supplied as an affordance"))).toBe(true);
    expect(bad.errors.some((e) => e.includes("P999"))).toBe(true);
    expect(bad.errors.some((e) => e.includes("B999"))).toBe(true);
    expect(bad.errors.some((e) => e.includes("Speech is required"))).toBe(true);
  });

  it("accepts a well-formed decision with valid P/M basis and supersedes", () => {
    const { request, belief } = makeContextFixture();
    const validator = new CognitionResponseValidator();
    const pId = request.perceptions[0].id;

    const ok = validator.validate(
      JSON.stringify({
        action: "talk_to:rowan",
        beliefs: [
          {
            text: "A metallic clank definitely came from beneath the grate.",
            confidence: 0.85,
            certainty: "inferred",
            basis: [pId],
            supersedes: belief.id,
          },
        ],
        reason: "Rowan is right beside me and may have heard the clank too.",
        importance: 0.75,
        speech: "Rowan, did you just hear that clank from the cellar?",
      }),
      request,
    );

    expect(ok.isValid).toBe(true);
    expect(ok.decision?.action).toBe("talk_to:rowan");
    expect(ok.decision?.beliefs[0].supersedes).toBe(belief.id);
  });

  it("sends strict json_schema action/basis/supersedes enums via ApiCognitionProvider", async () => {
    const { request } = makeContextFixture();
    let capturedBody: Record<string, unknown> | undefined;

    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  action: "wait",
                  beliefs: [],
                  reason: "Listening closely.",
                  importance: 0.3,
                  speech: null,
                }),
              },
            },
          ],
          usage: { prompt_tokens: 120, completion_tokens: 30 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      const provider = new ApiCognitionProvider({
        endpoint: "https://openrouter.ai/api/v1",
        apiKey: "test-key",
        model: "inception/mercury-2",
      });
      const result = await provider.complete(request);
      expect(result.inputTokens).toBe(120);
      expect(capturedBody?.reasoning_effort).toBe("none");
      const rf = capturedBody?.response_format as {
        json_schema: { schema: { properties: { action: { enum: string[] } } } };
      };
      expect(rf.json_schema.schema.properties.action.enum).toContain("talk_to:rowan");
      expect(rf.json_schema.schema.properties.action.enum).toContain("move_closer:cedric");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
