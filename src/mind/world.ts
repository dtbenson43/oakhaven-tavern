/**
 * @fileoverview Objective deterministic WorldState container and Dijkstra RoutePlanner.
 *
 * Core invariant:
 * - WorldState is objective truth; NPC minds never directly query other NPCs' minds.
 * - Proximity policy (`inSameSpot`, `canSeeEachOther`) is centralized here so actions,
 *   perception, and affordances share one exact notion of spatial reach.
 */

import type {
  Belief,
  CognitionTrace,
  LogEntry,
  Memory,
  Perception,
  WorldEvent,
} from "./types";
import { Clue, Location, Npc, WorldObject, copyBeliefRevision, stableUnion } from "./models";

/**
 * Deterministic Dijkstra shortest-path planner over the location graph.
 */
export class RoutePlanner {
  shortestPath(world: WorldState, originId: string, destinationId: string): string[] {
    if (!world.locations.has(originId)) throw new Error(`Unknown origin location '${originId}'.`);
    if (!world.locations.has(destinationId)) {
      throw new Error(`Unknown destination location '${destinationId}'.`);
    }
    if (originId === destinationId) return [originId];

    const distances = new Map<string, number>([[originId, 0]]);
    const previous = new Map<string, string>();
    const unvisited = new Set<string>(world.locations.keys());

    while (unvisited.size > 0) {
      let current: string | undefined;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const candidate of unvisited) {
        const dist = distances.get(candidate) ?? Number.POSITIVE_INFINITY;
        if (dist < bestDistance || (dist === bestDistance && current && candidate < current)) {
          bestDistance = dist;
          current = candidate;
        }
      }
      if (!current || !Number.isFinite(bestDistance)) break;
      if (current === destinationId) break;
      unvisited.delete(current);

      const loc = world.getLocation(current);
      const neighbors = [...loc.neighbors].sort((a, b) => a.localeCompare(b));
      for (const neighbor of neighbors) {
        if (!unvisited.has(neighbor)) continue;
        const alt = bestDistance + world.travelMinutes(current, neighbor);
        const existing = distances.get(neighbor) ?? Number.POSITIVE_INFINITY;
        if (alt < existing || (alt === existing && current < (previous.get(neighbor) ?? ""))) {
          distances.set(neighbor, alt);
          previous.set(neighbor, current);
        }
      }
    }

    if (!previous.has(destinationId)) {
      throw new Error(`No route from '${originId}' to '${destinationId}'.`);
    }
    const path: string[] = [];
    let step: string | undefined = destinationId;
    while (step) {
      path.unshift(step);
      step = previous.get(step);
    }
    return path;
  }
}

export interface WorldListeners {
  onEvent?: (event: WorldEvent) => void;
  onLog?: (entry: LogEntry) => void;
  onTrace?: (trace: CognitionTrace) => void;
}

export class WorldState {
  static readonly minutesPerDay = 24 * 60;

  readonly locations = new Map<string, Location>();
  readonly npcs = new Map<string, Npc>();
  readonly objects = new Map<string, WorldObject>();
  readonly clues = new Map<string, Clue>();
  readonly events: WorldEvent[] = [];
  readonly log: LogEntry[] = [];
  listeners: WorldListeners = {};

  private eventSequence = 0;
  private actionSequence = 0;
  private perceptionSequence = 0;
  private memorySequence = 0;
  private clueSequence = 0;
  private beliefSequence = 0;

  constructor(public minute = 18 * 60) {}

  advance(minutes = 1): void {
    this.minute += minutes;
    for (const npc of this.npcs.values()) {
      npc.finishTemporaryActivity(this.minute);
    }
  }

  addLocation(location: Location): Location {
    this.locations.set(location.id, location);
    return location;
  }

  connect(firstId: string, secondId: string, minutes = 2): void {
    const first = this.getLocation(firstId);
    const second = this.getLocation(secondId);
    first.neighbors.add(secondId);
    second.neighbors.add(firstId);
    first.travelMinutes.set(secondId, minutes);
    second.travelMinutes.set(firstId, minutes);
  }

  setVisible(observerLocationId: string, targetLocationId: string, mutual = false): void {
    this.getLocation(observerLocationId).visibleLocations.add(targetLocationId);
    if (mutual) this.getLocation(targetLocationId).visibleLocations.add(observerLocationId);
  }

  addNpc(npc: Npc): Npc {
    const loc = this.getLocation(npc.locationId);
    if (!loc.spots.has(npc.spotId)) {
      npc.spotId = loc.entranceSpotId;
    }
    this.npcs.set(npc.id, npc);
    return npc;
  }

  addObject(obj: WorldObject): WorldObject {
    const loc = this.getLocation(obj.locationId);
    if (!loc.spots.has(obj.spotId)) {
      throw new Error(`Object '${obj.id}' references unknown spot '${obj.spotId}' in '${obj.locationId}'.`);
    }
    this.objects.set(obj.id, obj);
    return obj;
  }

  addClue(clue: Clue): Clue {
    const loc = this.getLocation(clue.locationId);
    if (!loc.spots.has(clue.spotId)) {
      throw new Error(`Clue '${clue.id}' references unknown spot '${clue.spotId}' in '${clue.locationId}'.`);
    }
    this.clues.set(clue.id, clue);
    return clue;
  }

  getLocation(id: string): Location {
    const loc = this.locations.get(id);
    if (!loc) throw new Error(`Unknown location '${id}'.`);
    return loc;
  }

  getNpc(id: string): Npc {
    const npc = this.npcs.get(id);
    if (!npc) throw new Error(`Unknown NPC '${id}'.`);
    return npc;
  }

  getObject(id: string): WorldObject {
    const obj = this.objects.get(id);
    if (!obj) throw new Error(`Unknown world object '${id}'.`);
    return obj;
  }

  travelMinutes(fromId: string, toId: string): number {
    return this.getLocation(fromId).travelMinutes.get(toId) ?? 2;
  }

  /** Centralized proximity predicate: two NPCs share the exact same spot (conversational earshot). */
  inSameSpot(first: Npc, second: Npc): boolean {
    return first.locationId === second.locationId && first.spotId === second.spotId;
  }

  /**
   * Centralized visibility predicate within a location:
   * - Same spot is always mutually visible.
   * - Different spots in the same location are visible unless either spot is `screened`.
   */
  canSeeInLocation(observer: Npc, targetLocationId: string, targetSpotId: string): boolean {
    if (observer.locationId !== targetLocationId) return false;
    if (observer.spotId === targetSpotId) return true;
    const loc = this.getLocation(observer.locationId);
    const observerSpot = loc.getSpot(observer.spotId);
    const targetSpot = loc.getSpot(targetSpotId);
    return !observerSpot.screened && !targetSpot.screened;
  }

  nextEventId(): string { return `E${++this.eventSequence}`; }
  nextActionId(): string { return `A${++this.actionSequence}`; }
  nextPerceptionId(): string { return `P${++this.perceptionSequence}`; }
  nextMemoryId(): string { return `M${++this.memorySequence}`; }
  nextClueId(): string { return `C${++this.clueSequence}`; }
  nextBeliefId(): string { return `B${++this.beliefSequence}`; }

  addBelief(npc: Npc, belief: Belief): Belief {
    const adopted: Belief = {
      ...belief,
      basis: stableUnion(belief.basis),
      revisions: (belief.revisions ?? []).map(copyBeliefRevision),
      reinforcementCount: belief.reinforcementCount ?? 1,
      id: this.nextBeliefId(),
      supersedes: null,
    };
    npc.mind.beliefs.push(adopted);
    return adopted;
  }

  addMemory(
    npc: Npc,
    text: string,
    tagsInput: Iterable<string> = [],
    entityIdsInput: Iterable<string> = [],
    data: Record<string, string> = {},
  ): Memory {
    const memory: Memory = {
      id: this.nextMemoryId(),
      minute: this.minute,
      text,
      tags: new Set(tagsInput),
      entityIds: new Set(entityIdsInput),
      data: { ...data },
    };
    npc.mind.memories.push(memory);
    return memory;
  }

  pushLog(entry: LogEntry): void {
    this.log.push(entry);
    this.listeners.onLog?.(entry);
  }

  recordEvent(worldEvent: WorldEvent): void {
    this.events.push(worldEvent);
    this.pushLog({
      minute: worldEvent.minute,
      category: "WORLD",
      message: worldEvent.objectiveDescription,
      npcId: worldEvent.actorId,
    });
    this.listeners.onEvent?.(worldEvent);
  }

  recordPerception(npc: Npc, perception: Perception): void {
    npc.mind.perceptionBuffer.push(perception);
    npc.mind.perceptionArchive.push(perception);
    this.pushLog({
      minute: this.minute,
      category: "PERCEPTION",
      message: `${perception.id}: ${perception.text}`,
      npcId: npc.id,
    });
  }

  static minuteOfDay(absoluteMinute: number): number {
    return ((absoluteMinute % WorldState.minutesPerDay) + WorldState.minutesPerDay) % WorldState.minutesPerDay;
  }

  static dayIndex(absoluteMinute: number): number {
    return Math.floor(absoluteMinute / WorldState.minutesPerDay);
  }

  static formatTime(absoluteMinute: number): string {
    const minute = WorldState.minuteOfDay(absoluteMinute);
    const hours = Math.floor(minute / 60).toString().padStart(2, "0");
    const mins = (minute % 60).toString().padStart(2, "0");
    return `${hours}:${mins}`;
  }

  static formatDayTime(absoluteMinute: number): string {
    const day = WorldState.dayIndex(absoluteMinute) + 1;
    return `Day ${day} · ${WorldState.formatTime(absoluteMinute)}`;
  }
}
