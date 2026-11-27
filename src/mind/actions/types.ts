/**
 * @fileoverview Shared contract for modular action handlers.
 * Each action module owns BOTH its affordance eligibility and its execution so they stay in sync.
 */

import type { ActionKind, ActionOption, NeedLevels, WorldEvent } from "../types";
import { Npc } from "../models";
import { PerceptionSystem } from "../perception";
import { ScheduleSystem } from "../schedules";
import { RoutePlanner, WorldState } from "../world";

export interface ActionContext {
  readonly world: WorldState;
  readonly perception: PerceptionSystem;
  readonly routePlanner: RoutePlanner;
  readonly scheduleSystem: ScheduleSystem;
  occupy(npc: Npc, minutes: number): void;
  recordAction(
    npc: Npc,
    actionId: string,
    description: string,
    satisfiedNeed?: keyof NeedLevels,
  ): void;
  emit(event: Omit<WorldEvent, "id" | "minute">): WorldEvent;
  moveToLocation(npc: Npc, destinationId: string, activityLabel?: string): void;
  moveToSpot(npc: Npc, spotId: string, activityLabel?: string, approachedNpcId?: string): void;
}

export interface ActionHandler {
  readonly kinds: readonly ActionKind[];
  getOptions(ctx: ActionContext, npc: Npc): ActionOption[];
  execute(ctx: ActionContext, npc: Npc, option: ActionOption, speech?: string): void;
}

/**
 * Checks whether an NPC's standing activity is still mechanically valid to continue.
 * - Transient activities (eating, sleeping, waiting) cannot be continued.
 * - Conversations stop being valid when the other person leaves your spot.
 */
export function isCurrentActivityValid(world: WorldState, npc: Npc): boolean {
  if (npc.isTemporaryActivityInProgress(world.minute)) return false;
  if (!npc.currentActivity.trim()) return false;
  const premise = npc.currentActivityPremise;
  if (!premise) return true;
  if (premise.locationId && npc.locationId !== premise.locationId) return false;
  if (premise.spotId && npc.spotId !== premise.spotId) return false;
  if (premise.targetNpcId) {
    const target = world.npcs.get(premise.targetNpcId);
    if (!target || !world.inSameSpot(npc, target)) return false;
  }
  return true;
}
