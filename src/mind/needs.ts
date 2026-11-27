/**
 * @fileoverview Biological needs system (hunger and fatigue).
 *
 * Invariants:
 * - Needs travel into cognition strictly as ordinary internal perceptions at band crossings.
 * - Top-band critical needs re-cue on a rotating timer so novelty decay never silences starvation.
 * - Per-NPC rate jitter is deterministic (zero Math.random).
 */

import type { NeedLevels } from "./types";
import { Npc } from "./models";
import { WorldState } from "./world";

export class NeedsSystem {
  static readonly hungerTexts = [
    "Your stomach is growling quietly.",
    "Your stomach is growling insistently.",
    "You feel lightheaded and your stomach aches with hunger.",
    "Starvation fogs your thoughts; you must find food soon.",
  ];
  static readonly fatigueTexts = [
    "You feel a dull tiredness settling in.",
    "You are struggling to keep your eyes open.",
    "Your limbs feel heavy and your thoughts keep drifting.",
    "Exhaustion fogs your thoughts; you must rest soon.",
  ];
  static readonly hungerCriticalTexts = [
    "Hunger gnaws at you; you still have not eaten.",
    "Your hands shake and your sight swims for want of food.",
    "You can hold no thought for long but the need to eat.",
    "Your strength is draining away unfed.",
  ];
  static readonly fatigueCriticalTexts = [
    "Exhaustion drags at you; you still have not rested.",
    "Your eyes keep closing and you catch yourself swaying.",
    "You can hold no thought for long but the need to sleep.",
    "Your strength is draining away unrested.",
  ];

  constructor(
    readonly hungerPerMinute = 1 / 240,
    readonly fatiguePerMinute = 1 / 960,
    readonly bandSize = 0.25,
    readonly criticalReminderMinutes = 45,
  ) {}

  advance(world: WorldState, npc: Npc, minutes = 1): void {
    this.grow(
      world,
      npc,
      "hunger",
      this.hungerPerMinute * this.rateJitter(npc.id, "hunger") * minutes,
      NeedsSystem.hungerTexts,
      NeedsSystem.hungerCriticalTexts,
    );
    if (npc.currentActivity !== "sleeping") {
      this.grow(
        world,
        npc,
        "fatigue",
        this.fatiguePerMinute * this.rateJitter(npc.id, "fatigue") * minutes,
        NeedsSystem.fatigueTexts,
        NeedsSystem.fatigueCriticalTexts,
      );
    }
  }

  resetNeed(npc: Npc, kind: keyof NeedLevels): void {
    npc.resetNeed(kind);
  }

  private grow(
    world: WorldState,
    npc: Npc,
    kind: keyof NeedLevels,
    delta: number,
    texts: string[],
    criticalTexts: string[],
  ): void {
    npc.needs[kind] = Math.min(1, npc.needs[kind] + delta);
    const band = Math.floor(npc.needs[kind] / this.bandSize);
    const previousBand = npc.needBands[kind];

    if (band > previousBand) {
      npc.needBands[kind] = band;
      for (let crossed = previousBand + 1; crossed <= band; crossed += 1) {
        this.emitCue(world, npc, kind, crossed, texts[Math.min(crossed, texts.length) - 1]);
      }
      return;
    }

    if (band < texts.length) return;
    const cue = npc.needCues[kind];
    if (world.minute - cue.lastMinute < this.criticalReminderMinutes) return;
    const reminder = criticalTexts[cue.reminders % criticalTexts.length];
    cue.reminders += 1;
    this.emitCue(world, npc, kind, band, reminder);
  }

  private emitCue(
    world: WorldState,
    npc: Npc,
    kind: keyof NeedLevels,
    band: number,
    text: string,
  ): void {
    npc.needCues[kind].lastMinute = world.minute;
    world.recordPerception(npc, {
      id: world.nextPerceptionId(),
      minute: world.minute,
      text,
      locationId: npc.locationId,
      spotId: npc.spotId,
      modality: "internal",
      tags: new Set(["need", kind]),
      entityIds: new Set([npc.id]),
      salience: { unexpectedness: 0.15 * band, goalRelevance: 0.25 + 0.2 * (band - 1) },
      data: { need: kind, band: band.toString() },
    });
  }

  private rateJitter(npcId: string, kind: string): number {
    let hash = 0;
    const seed = `${npcId}:${kind}`;
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) % 997;
    }
    return 0.85 + (hash / 997) * 0.3;
  }
}
