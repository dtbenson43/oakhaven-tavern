/**
 * @fileoverview Daily schedules with Spot placement and transition/reminder cues.
 *
 * Each routine block names a destination location and optional Spot, spreading characters
 * naturally across authored spaces (tavern bar, hearth, forge anvil, market stall).
 */

import type { ScheduleEntry, ScheduleOccurrence } from "./types";
import { Npc } from "./models";
import { RoutePlanner, WorldState } from "./world";

export class ScheduleSystem {
  constructor(
    readonly reminderMinutes = 30,
    private readonly routePlanner = new RoutePlanner(),
  ) {}

  setSchedule(world: WorldState, npc: Npc, entries: readonly ScheduleEntry[]): void {
    if (entries.length === 0) throw new Error("Schedule cannot be empty.");
    const seenIds = new Set<string>();
    const seenStarts = new Set<number>();

    for (const entry of entries) {
      if (!entry.id || seenIds.has(entry.id)) {
        throw new Error(`Invalid or duplicate schedule entry id '${entry.id}'.`);
      }
      seenIds.add(entry.id);

      if (
        !Number.isInteger(entry.startMinuteOfDay) ||
        entry.startMinuteOfDay < 0 ||
        entry.startMinuteOfDay >= WorldState.minutesPerDay
      ) {
        throw new Error(`Schedule start minute '${entry.startMinuteOfDay}' must be an integer 0..1439.`);
      }
      if (seenStarts.has(entry.startMinuteOfDay)) {
        throw new Error(`Duplicate start minute '${entry.startMinuteOfDay}' for NPC '${npc.name}'.`);
      }
      seenStarts.add(entry.startMinuteOfDay);

      if (!entry.activity?.trim()) throw new Error(`Schedule entry '${entry.id}' needs an activity.`);
      if (!entry.goal?.trim()) throw new Error(`Schedule entry '${entry.id}' needs a goal.`);

      const destination = world.getLocation(entry.destinationId);
      if (entry.spotId && !destination.spots.has(entry.spotId)) {
        throw new Error(
          `Schedule entry '${entry.id}' names unknown spot '${entry.spotId}' in '${entry.destinationId}'.`,
        );
      }
      this.routePlanner.shortestPath(world, npc.locationId, entry.destinationId);
    }

    npc.schedule.splice(
      0,
      npc.schedule.length,
      ...[...entries].sort((a, b) => a.startMinuteOfDay - b.startMinuteOfDay),
    );
    this.initialize(world, npc);
  }

  resolve(world: WorldState, npc: Npc): ScheduleOccurrence | undefined {
    if (npc.schedule.length === 0) return undefined;
    const currentMinuteOfDay = WorldState.minuteOfDay(world.minute);
    const dayIndex = WorldState.dayIndex(world.minute);

    let activeIndex = -1;
    for (let i = npc.schedule.length - 1; i >= 0; i--) {
      if (npc.schedule[i].startMinuteOfDay <= currentMinuteOfDay) {
        activeIndex = i;
        break;
      }
    }
    if (activeIndex === -1) activeIndex = npc.schedule.length - 1;

    const entry = npc.schedule[activeIndex];
    const occurrenceDay = entry.startMinuteOfDay <= currentMinuteOfDay ? dayIndex : dayIndex - 1;
    const key = `${occurrenceDay}:${entry.id}`;

    const nextIndex = (activeIndex + 1) % npc.schedule.length;
    const nextEntry = npc.schedule[nextIndex];
    const nextTransitionMinute =
      nextIndex > activeIndex
        ? occurrenceDay * WorldState.minutesPerDay + nextEntry.startMinuteOfDay
        : (occurrenceDay + 1) * WorldState.minutesPerDay + nextEntry.startMinuteOfDay;

    return { key, dayIndex: occurrenceDay, entry, nextTransitionMinute };
  }

  /** Returns the target spot for an entry (explicit spotId, or the destination's entrance spot). */
  targetSpotId(world: WorldState, entry: ScheduleEntry): string {
    return entry.spotId ?? world.getLocation(entry.destinationId).entranceSpotId;
  }

  isAtRoutineSpot(npc: Npc, entry: ScheduleEntry): boolean {
    if (npc.locationId !== entry.destinationId) return false;
    return entry.spotId ? npc.spotId === entry.spotId : true;
  }

  initialize(world: WorldState, npc: Npc): void {
    const occurrence = this.resolve(world, npc);
    if (!occurrence) {
      npc.scheduleRuntime.status = "uninitialized";
      npc.scheduleRuntime.occurrenceKey = undefined;
      npc.scheduleRuntime.activeEntryId = undefined;
      npc.scheduleRuntime.cuesEmitted = 0;
      npc.scheduleRuntime.nextReminderMinute = undefined;
      return;
    }

    npc.scheduleRuntime.occurrenceKey = occurrence.key;
    npc.scheduleRuntime.activeEntryId = occurrence.entry.id;
    npc.scheduleRuntime.cuesEmitted = 0;
    npc.scheduleRuntime.nextReminderMinute = undefined;

    if (this.isAtRoutineSpot(npc, occurrence.entry)) {
      npc.scheduleRuntime.status = "active";
      npc.setCurrentActivity(occurrence.entry.activity, {
        locationId: occurrence.entry.destinationId,
        spotId: occurrence.entry.spotId,
      });
      npc.currentGoal = occurrence.entry.goal;
    } else {
      npc.scheduleRuntime.status = "pending";
    }
  }

  advance(world: WorldState, npc: Npc): void {
    const occurrence = this.resolve(world, npc);
    if (!occurrence) return;

    if (npc.scheduleRuntime.occurrenceKey !== occurrence.key) {
      npc.scheduleRuntime.occurrenceKey = occurrence.key;
      npc.scheduleRuntime.activeEntryId = occurrence.entry.id;
      npc.scheduleRuntime.status = "pending";
      npc.scheduleRuntime.cuesEmitted = 0;
      npc.scheduleRuntime.nextReminderMinute = undefined;
    }

    if (npc.isBusy(world.minute)) return;
    const runtime = npc.scheduleRuntime;

    if (runtime.status === "active" && !this.isAtRoutineSpot(npc, occurrence.entry)) {
      runtime.status = "pending";
    }

    if ((runtime.status === "pending" || runtime.status === "travelling") && runtime.cuesEmitted === 0) {
      this.emitCue(world, npc, occurrence, "transition");
      runtime.cuesEmitted = 1;
      runtime.nextReminderMinute = world.minute + this.reminderMinutes;
      return;
    }

    if (
      (runtime.status === "pending" || runtime.status === "travelling") &&
      runtime.cuesEmitted === 1 &&
      runtime.nextReminderMinute !== undefined &&
      world.minute >= runtime.nextReminderMinute
    ) {
      this.emitCue(world, npc, occurrence, "reminder");
      runtime.cuesEmitted = 2;
      return;
    }

    if (
      runtime.status === "active" &&
      this.isAtRoutineSpot(npc, occurrence.entry) &&
      npc.mind.perceptionBuffer.length === 0 &&
      !npc.isTemporaryActivityInProgress(world.minute)
    ) {
      if (npc.currentActivity !== occurrence.entry.activity) {
        npc.setCurrentActivity(occurrence.entry.activity, {
          locationId: occurrence.entry.destinationId,
          spotId: occurrence.entry.spotId,
        });
      }
      if (npc.currentGoal !== occurrence.entry.goal) {
        npc.currentGoal = occurrence.entry.goal;
      }
    }
  }

  private emitCue(
    world: WorldState,
    npc: Npc,
    occurrence: ScheduleOccurrence,
    cueKind: "transition" | "reminder",
  ): void {
    const destination = world.getLocation(occurrence.entry.destinationId);
    const spotSuffix = occurrence.entry.spotId
      ? ` (${destination.getSpot(occurrence.entry.spotId).name})`
      : "";
    const text =
      cueKind === "transition"
        ? `Your normal routine now calls for ${occurrence.entry.activity} at ${destination.name}${spotSuffix}.`
        : `You have not yet begun ${occurrence.entry.activity} at ${destination.name}${spotSuffix}; the rest of this routine block is passing.`;

    world.recordPerception(npc, {
      id: world.nextPerceptionId(),
      minute: world.minute,
      text,
      locationId: npc.locationId,
      spotId: npc.spotId,
      modality: "internal",
      tags: new Set(["schedule", "routine", occurrence.entry.kind]),
      entityIds: new Set([npc.id, occurrence.entry.destinationId]),
      salience: { unexpectedness: 0.1, goalRelevance: 0.65 },
      data: {
        scheduleEntryId: occurrence.entry.id,
        destinationId: occurrence.entry.destinationId,
        occurrenceDay: occurrence.dayIndex.toString(),
        cueKind,
      },
    });
  }
}
