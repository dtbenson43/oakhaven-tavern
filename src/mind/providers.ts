/**
 * @fileoverview Cognition providers:
 * - `ApiCognitionProvider`: OpenAI-compatible structured-JSON client for OpenRouter, Fireworks,
 *   OpenAI, Anthropic (browser CORS), Gemini, and local LM Studio / Ollama servers.
 * - `HeuristicMockProvider`: tiny, scenario-agnostic offline mock for instant play and unit tests.
 */

import type {
  ActionOption,
  Belief,
  CognitionProvider,
  CognitionRequest,
  Perception,
  ProviderResult,
} from "./types";
import { buildCognitionPrompt, cognitionSystemPrompt } from "./cognition";

export interface ApiCognitionOptions {
  endpoint: string;
  apiKey: string;
  model: string;
  timeoutMilliseconds?: number;
  temperature?: number;
  maxTokens?: number;
  reasoningEffort?: string | null;
  sessionAffinity?: string;
  extraHeaders?: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanApiKey(apiKey: string): string {
  return apiKey.trim().replace(/^bearer\s+/i, "");
}

export class ApiCognitionProvider implements CognitionProvider {
  private readonly options: ApiCognitionOptions;

  constructor(options: ApiCognitionOptions) {
    this.options = { reasoningEffort: "none", ...options };
  }

  async complete(request: CognitionRequest, signal?: AbortSignal): Promise<ProviderResult> {
    const endpoint = this.normalizeEndpoint(this.options.endpoint);
    const key = cleanApiKey(this.options.apiKey);
    const sessionAffinity = request.sessionAffinity?.trim() || this.options.sessionAffinity?.trim();
    const controller = new AbortController();
    const forwardAbort = () => controller.abort(signal?.reason);
    if (signal?.aborted) {
      throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    signal?.addEventListener("abort", forwardAbort, { once: true });
    const timeout = globalThis.setTimeout(
      () => controller.abort(),
      this.options.timeoutMilliseconds ?? 90_000,
    );
    const started = performance.now();

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(key ? { Authorization: `Bearer ${key}` } : {}),
          ...(this.options.extraHeaders ?? {}),
          ...(typeof window === "undefined" && sessionAffinity
            ? { "x-session-affinity": sessionAffinity }
            : {}),
        },
        body: JSON.stringify({
          model: this.options.model,
          messages: [
            { role: "system", content: cognitionSystemPrompt },
            { role: "user", content: buildCognitionPrompt(request) },
          ],
          temperature: this.options.temperature ?? 0.4,
          max_tokens: this.options.maxTokens ?? 4096,
          response_format: this.buildResponseFormat(request),
          ...(this.options.reasoningEffort
            ? { reasoning_effort: this.options.reasoningEffort }
            : {}),
        }),
        signal: controller.signal,
      });

      const responseText = await response.text();
      if (!response.ok) {
        throw new Error(
          `Endpoint returned ${response.status} ${response.statusText}${
            responseText.trim() ? `: ${responseText.slice(0, 400)}` : ""
          }`,
        );
      }

      let payload: unknown;
      try {
        payload = JSON.parse(responseText);
      } catch {
        throw new Error("Endpoint returned invalid JSON.");
      }
      if (
        !isRecord(payload) ||
        !Array.isArray(payload.choices) ||
        !isRecord(payload.choices[0])
      ) {
        throw new Error("Endpoint response did not contain a chat completion choice.");
      }

      const choice = payload.choices[0];
      const message = isRecord(choice.message) ? choice.message : {};
      const content = this.contentText(message.content);
      if (!content.trim()) {
        const finishReason =
          typeof choice.finish_reason === "string" ? choice.finish_reason : "unknown";
        const hint =
          finishReason === "length"
            ? ` The ${this.options.maxTokens ?? 4096} token budget was exhausted before content was produced.`
            : "";
        throw new Error(`Endpoint returned no content (finish_reason '${finishReason}').${hint}`);
      }

      const usage = isRecord(payload.usage) ? payload.usage : undefined;
      const details =
        usage && isRecord(usage.prompt_tokens_details) ? usage.prompt_tokens_details : undefined;
      return {
        rawResponse: content,
        latencyMilliseconds: Math.round(performance.now() - started),
        inputTokens: this.numberValue(usage?.prompt_tokens),
        outputTokens: this.numberValue(usage?.completion_tokens),
        cachedInputTokens: this.numberValue(details?.cached_tokens),
        reasoningContent:
          typeof message.reasoning_content === "string" ? message.reasoning_content : undefined,
      };
    } finally {
      globalThis.clearTimeout(timeout);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private normalizeEndpoint(endpoint: string): string {
    const trimmed = endpoint.trim().replace(/\/+$/, "");
    return /\/chat\/completions$/i.test(trimmed) ? trimmed : `${trimmed}/chat/completions`;
  }

  private contentText(content: unknown): string {
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      return content
        .map((part) => (isRecord(part) && typeof part.text === "string" ? part.text : ""))
        .join("");
    }
    return "";
  }

  private numberValue(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
  }

  private buildResponseFormat(request: CognitionRequest): Record<string, unknown> {
    const beliefIds = request.relevantBeliefs
      .map((belief) => belief.id)
      .filter((id): id is string => Boolean(id));
    const evidenceEnum = [
      ...request.perceptions.map((perception) => perception.id),
      ...request.memories.map((memory) => memory.id),
      ...request.recentActions
        .map((action) => action.id)
        .filter((id): id is string => Boolean(id)),
    ];

    return {
      type: "json_schema",
      json_schema: {
        name: "npc_cognition",
        strict: true,
        schema: {
          type: "object",
          properties: {
            action: { type: "string", enum: request.availableActions.map((action) => action.id) },
            beliefs: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  text: { type: "string" },
                  confidence: { type: "number", minimum: 0, maximum: 1 },
                  certainty: { type: "string", enum: ["known", "inferred", "suspected"] },
                  basis: {
                    type: "array",
                    items:
                      evidenceEnum.length > 0
                        ? { type: "string", enum: evidenceEnum }
                        : { type: "string" },
                  },
                  supersedes:
                    beliefIds.length === 0
                      ? { type: ["null"] }
                      : { type: ["string", "null"], enum: [...beliefIds, null] },
                },
                required: ["text", "confidence", "certainty", "basis", "supersedes"],
                additionalProperties: false,
              },
            },
            reason: { type: "string" },
            importance: { type: "number", minimum: 0, maximum: 1 },
            speech: { type: ["string", "null"] },
          },
          required: ["action", "beliefs", "reason", "importance", "speech"],
          additionalProperties: false,
        },
      },
    };
  }
}

export type ProviderId = "openrouter" | "fireworks" | "openai" | "anthropic" | "gemini" | "custom";

export interface ProviderInfo {
  label: string;
  baseUrl: string;
  defaultModel: string;
  extraHeaders(apiKey: string): Record<string, string>;
  reasoningEffort: string | null;
  note: string;
}

export const providers: Record<ProviderId, ProviderInfo> = {
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "inception/mercury-2",
    extraHeaders: () => ({ "X-Title": "Oakhaven" }),
    reasoningEffort: "none",
    note: "Browser-friendly router for hundreds of fast models. Sends reasoning_effort: 'none' by default.",
  },
  fireworks: {
    label: "Fireworks",
    baseUrl: "https://api.fireworks.ai/inference/v1",
    defaultModel: "accounts/fireworks/models/deepseek-v4-flash-0731",
    extraHeaders: () => ({}),
    reasoningEffort: "none",
    note: "Fast serverless inference with confirmed browser CORS support.",
  },
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    extraHeaders: () => ({}),
    reasoningEffort: null,
    note: "OpenAI GPT models. API key stays in your browser only.",
  },
  anthropic: {
    label: "Anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-haiku-4-5-20251001",
    extraHeaders: (apiKey) => ({
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
      ...(apiKey.trim() ? { "x-api-key": apiKey.trim() } : {}),
    }),
    reasoningEffort: null,
    note: "Uses Anthropic's OpenAI-compatible endpoint with browser-access opt-in headers.",
  },
  gemini: {
    label: "Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    defaultModel: "gemini-2.5-flash",
    extraHeaders: () => ({}),
    reasoningEffort: null,
    note: "Uses Google AI Studio's OpenAI-compatible endpoint.",
  },
  custom: {
    label: "Custom / LM Studio",
    baseUrl: "http://localhost:1234/v1",
    defaultModel: "local-model",
    extraHeaders: () => ({}),
    reasoningEffort: null,
    note: "Any local OpenAI-compatible server (LM Studio, Ollama, vLLM). API key is optional.",
  },
};

function normalizeProviderBaseUrl(endpoint: string): string {
  return endpoint.trim().replace(/\/+$/, "").replace(/\/chat\/completions$/i, "");
}

export async function listModels(
  provider: ProviderId,
  apiKey: string,
  endpointOverride = "",
  signal?: AbortSignal,
): Promise<string[]> {
  const info = providers[provider];
  const key = cleanApiKey(apiKey);
  const base = normalizeProviderBaseUrl(
    provider === "custom" && endpointOverride.trim() ? endpointOverride.trim() : info.baseUrl,
  );
  const response = await fetch(`${base}/models`, {
    headers: {
      ...(key ? { Authorization: `Bearer ${key}` } : {}),
      ...info.extraHeaders(key),
    },
    signal,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `Model list request returned ${response.status} ${response.statusText}${
        text.trim() ? `: ${text.slice(0, 300)}` : ""
      }`,
    );
  }
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error("Model list response was not valid JSON.");
  }
  const records =
    isRecord(payload) && Array.isArray(payload.data)
      ? payload.data
      : isRecord(payload) && Array.isArray(payload.models)
      ? payload.models
      : [];
  const ids = records
    .map((record) =>
      isRecord(record) && typeof record.id === "string" ? record.id.replace(/^models\//, "") : "",
    )
    .filter(Boolean);
  return [...new Set(ids)].sort((first, second) => first.localeCompare(second));
}

/**
 * Lean, scenario-agnostic offline mock cognition provider.
 * Drives realistic local behavior (responding to speech, investigating disturbances,
 * satisfying needs, following schedules, and forming evidence-cited beliefs) with zero API calls.
 */
export class HeuristicMockProvider implements CognitionProvider {
  async complete(request: CognitionRequest): Promise<ProviderResult> {
    const started = performance.now();
    const triggers = request.perceptions.filter((p) => request.triggerPerceptionIds.includes(p.id));
    const action = this.pickAction(request, triggers);
    const beliefs = this.formBeliefs(request, triggers);
    const speech = action.kind === "talk_to" ? this.composeSpeech(request, action, triggers) : null;

    const rawResponse = JSON.stringify({
      action: action.id,
      beliefs: beliefs.map((b) => ({
        text: b.text,
        confidence: b.confidence,
        certainty: b.certainty,
        basis: b.basis,
        supersedes: b.supersedes ?? null,
      })),
      reason: this.explain(action, triggers),
      importance: Math.min(1, Math.max(0.25, ...triggers.map((p) => this.maxSalience(p)))),
      speech,
    });
    return { rawResponse, latencyMilliseconds: Math.max(1, Math.round(performance.now() - started)) };
  }

  private pickAction(request: CognitionRequest, triggers: Perception[]): ActionOption {
    const recentIds = new Set(request.recentActions.map((a) => a.actionId));
    const recentInspectCount = request.recentActions.filter((a) => a.actionId.startsWith("inspect:")).length;
    const recentTalkTargets = new Set(
      request.recentActions
        .slice(-2)
        .filter((a) => a.actionId.startsWith("talk_to:"))
        .map((a) => a.actionId.slice("talk_to:".length)),
    );

    // 1. Reply directly when someone at our spot explicitly addressed us (not just overheard chatter)
    const addressedSpeech = triggers.find((p) => p.modality === "speech" && p.tags.has("addressed"));
    if (addressedSpeech) {
      const speakerId = addressedSpeech.data.speakerId;
      if (speakerId && !recentTalkTargets.has(speakerId)) {
        const reply = request.availableActions.find(
          (a) => a.kind === "talk_to" && a.targetId === speakerId,
        );
        if (reply) return reply;
      }
    }

    // 2. Urgent biological needs
    const hunger = request.npc.needs.hunger;
    if (hunger >= 0.5 && request.npc.foodRations > 0) {
      const eat = request.availableActions.find((a) => a.kind === "eat");
      if (eat) return eat;
    }
    if (request.npc.needs.fatigue >= 0.75) {
      const sleep = request.availableActions.find((a) => a.kind === "sleep");
      if (sleep) return sleep;
    }

    // 3. Investigate notable disturbances or clues relevant to this character (at most 1-2 inspections, not every object in the room!)
    const notable = triggers.find(
      (p) =>
        p.tags.has("disturbance") ||
        p.tags.has("clue") ||
        p.tags.has("anomaly") ||
        (p.salience.unexpectedness ?? 0) >= 0.65,
    );
    if (notable) {
      if (recentInspectCount < 2) {
        const relevantEntityIds = new Set([
          ...notable.entityIds,
          ...request.memories.flatMap((m) => [...m.entityIds]),
        ]);
        const inspectCandidates = request.availableActions.filter(
          (a) => a.kind === "inspect" && !recentIds.has(a.id),
        );
        // Prefer objects matching this character's memories or the trigger, rotated by NPC ID so not everyone picks the same prop
        const matched = inspectCandidates.filter(
          (a) => a.targetId && relevantEntityIds.has(a.targetId),
        );
        const pool = matched.length > 0 ? matched : inspectCandidates;
        if (pool.length > 0) {
          return pool[this.npcHash(request.npc.id, request.minute) % pool.length];
        }
      }

      if (!recentIds.has("search") && this.npcHash(request.npc.id, 7) % 2 === 0) {
        const search = request.availableActions.find((a) => a.kind === "search");
        if (search) return search;
      }

      // Share what we noticed with someone in earshot we haven't just spoken to
      const talks = request.availableActions.filter(
        (a) => a.kind === "talk_to" && (!a.targetId || !recentTalkTargets.has(a.targetId)),
      );
      if (talks.length > 0) {
        return talks[this.npcHash(request.npc.id, request.minute) % talks.length];
      }

      // Or step closer to a visible person at another spot
      const approaches = request.availableActions.filter((a) => a.kind === "move_closer");
      if (approaches.length > 0 && !request.recentActions.slice(-1)[0]?.actionId.startsWith("move_closer:")) {
        return approaches[this.npcHash(request.npc.id, request.minute) % approaches.length];
      }
    }

    // 4. After an inspection, either share the finding with someone in earshot or return to routine
    if (triggers.some((p) => p.modality === "inspection")) {
      const talks = request.availableActions.filter(
        (a) => a.kind === "talk_to" && (!a.targetId || !recentTalkTargets.has(a.targetId)),
      );
      if (talks.length > 0) {
        return talks[this.npcHash(request.npc.id, request.minute) % talks.length];
      }
      const approaches = request.availableActions.filter((a) => a.kind === "move_closer");
      if (approaches.length > 0 && this.npcHash(request.npc.id, 13) % 2 === 0) {
        return approaches[this.npcHash(request.npc.id, request.minute) % approaches.length];
      }
    }

    // 5. Follow authored schedule
    const followSchedule = request.availableActions.find((a) => a.kind === "follow_schedule");
    if (
      followSchedule &&
      triggers.some((p) => p.tags.has("schedule") || p.tags.has("arrival"))
    ) {
      return followSchedule;
    }

    // 6. Greet someone who just walked over to our spot (only once)
    const approachCue = triggers.find((p) => p.tags.has("approach"));
    if (approachCue) {
      const talk = request.availableActions.find(
        (a) => a.kind === "talk_to" && (!a.targetId || !recentTalkTargets.has(a.targetId)),
      );
      if (talk) return talk;
    }

    // 7. On a quiet reflection pulse, socialize, cross to a spot/person, or follow routine
    if (triggers.some((p) => p.tags.has("reflection"))) {
      const roll = this.npcHash(request.npc.id, request.minute) % 4;
      const talks = request.availableActions.filter(
        (a) => a.kind === "talk_to" && (!a.targetId || !recentTalkTargets.has(a.targetId)),
      );
      if (talks.length > 0 && roll <= 1) {
        return talks[this.npcHash(request.npc.id, request.minute + 3) % talks.length];
      }
      const approaches = request.availableActions.filter((a) => a.kind === "move_closer");
      if (approaches.length > 0 && roll === 2) {
        return approaches[this.npcHash(request.npc.id, request.minute + 5) % approaches.length];
      }
      const spots = request.availableActions.filter((a) => a.kind === "go_to_spot");
      if (spots.length > 0 && roll === 3) {
        return spots[this.npcHash(request.npc.id, request.minute + 7) % spots.length];
      }
    }

    return (
      request.availableActions.find((a) => a.kind === "continue_current_activity") ??
      request.availableActions.find((a) => a.kind === "wait")!
    );
  }

  private npcHash(npcId: string, salt: number): number {
    let h = salt;
    for (let i = 0; i < npcId.length; i++) h = (h * 31 + npcId.charCodeAt(i)) >>> 0;
    return h;
  }

  private formBeliefs(request: CognitionRequest, triggers: Perception[]): Belief[] {
    const significant = triggers.find(
      (p) =>
        p.modality === "inspection" ||
        p.tags.has("disturbance") ||
        p.tags.has("clue") ||
        p.tags.has("anomaly"),
    );
    if (!significant) return [];

    const text =
      significant.modality === "inspection"
        ? significant.text
        : `Something unusual happened: ${significant.text}`;
    const existing = request.relevantBeliefs.find(
      (b) => b.text.toLocaleLowerCase() === text.toLocaleLowerCase(),
    );
    if (existing) return [];

    return [
      {
        text,
        confidence: significant.modality === "inspection" ? 0.9 : 0.72,
        certainty: significant.modality === "inspection" ? "known" : "suspected",
        basis: [significant.id],
        minute: request.minute,
        supersedes: null,
      },
    ];
  }

  private composeSpeech(
    request: CognitionRequest,
    action: ActionOption,
    triggers: Perception[],
  ): string {
    const targetName = action.targetId ? request.entityNames[action.targetId] ?? action.targetId : "friend";
    const latestBelief = request.relevantBeliefs[0];
    const heard = triggers.find((p) => p.modality === "speech" && p.tags.has("addressed"));
    const variant = this.npcHash(request.npc.id, request.minute) % 3;

    if (heard) {
      if (variant === 0) {
        return `That doesn't sit right with me either, ${targetName}. I'm keeping an eye on ${request.npc.spot}.`;
      }
      if (variant === 1 && latestBelief) {
        return `${targetName}, I noticed something myself — ${latestBelief.text}`;
      }
      return `Good catch, ${targetName}. Let's see if anyone else around ${request.npc.location} noticed anything.`;
    }

    if (latestBelief) {
      if (variant === 0) return `${targetName}, take a look — ${latestBelief.text}`;
      if (variant === 1) return `Hate to interrupt, ${targetName}, but ${latestBelief.text}`;
      return `${targetName}, have you noticed this? ${latestBelief.text}`;
    }

    const disturbance = triggers.find((p) => p.tags.has("disturbance") || p.tags.has("clue"));
    if (disturbance) {
      return variant === 0
        ? `${targetName}, did you hear that rattle just now?`
        : `Something odd is going on here in ${request.npc.location}, ${targetName}.`;
    }
    return `Quiet enough over at ${request.npc.spot}, ${targetName}?`;
  }

  private explain(action: ActionOption, triggers: Perception[]): string {
    switch (action.kind) {
      case "talk_to":
        return "Someone within earshot is worth speaking with about recent events.";
      case "move_closer":
        return "Stepping within earshot to speak directly.";
      case "go_to_spot":
        return "Moving across the room to get a closer look.";
      case "go_to":
        return triggers.some((p) => p.tags.has("disturbance"))
          ? "Investigating the disturbance from the neighboring area."
          : "Heading to the next location.";
      case "inspect":
        return "Inspecting the object closely to verify what is going on.";
      case "search":
        return "Searching the area carefully for overlooked clues.";
      case "eat":
        return "Eating a ration to stave off growing hunger.";
      case "sleep":
        return "Resting to recover from exhaustion.";
      case "follow_schedule":
        return "Following the daily routine now that nothing more urgent interferes.";
      case "continue_current_activity":
        return "Continuing the current activity.";
      case "wait":
        return "Pausing to observe what unfolds.";
    }
  }

  private maxSalience(perception: Perception): number {
    return Math.max(
      perception.salience.unexpectedness ?? 0,
      perception.salience.danger ?? 0,
      perception.salience.economicImpact ?? 0,
      perception.salience.goalRelevance ?? 0,
      perception.salience.ownershipRelevance ?? 0,
      perception.salience.relationshipRelevance ?? 0,
    );
  }
}
