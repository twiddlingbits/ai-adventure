import type { Adventure } from '../format/adventure.ts';
import type { ContactRule, RoamingGroup } from '../format/roaming.ts';
import { holds, type GameState } from './game.ts';
import { room } from './locations.ts';
import { draw } from './random.ts';

interface MemberState {
  delay: number;
  next: number;
  resumeAt?: string;
  previous?: string;
  pursuing?: boolean;
  retired?: boolean;
}

export type RoamingState = Record<string, MemberState>;

export interface Contact {
  rule: ContactRule;
  present: string[];
  stationary: string[];
}

export function initializeRoaming(a: Adventure, s: GameState) {
  if (!a.world?.roaming?.length) return;
  const members: RoamingState = {};
  for (const group of a.world.roaming) {
    for (const { objectId, delay = 0 } of group.members) {
      // A starting room is private until the first eligible advance.
      const start = a.objects.find(o => o.id === objectId)!.startingLocation;
      members[objectId] = { delay, next: 0, ...(start && { resumeAt: start }) };
    }
  }
  s.roaming = members;
}

// Travel previews and attempted moves read the same starting facts.
export function blockedRetreat(a: Adventure, s: GameState, to: string): string | undefined {
  if (!s.roaming) return;
  const here = room(a, s.location);
  const destination = room(a, to);
  if (here === destination) return;
  for (const group of a.world?.roaming ?? []) {
    if (!group.blockRetreat || (group.if && !holds(a, s, group.if))) continue;
    for (const member of group.members) {
      const actor = s.roaming[member.objectId];
      const position = s.positions[member.objectId];
      if (actor.pursuing && actor.previous === destination && position.kind === 'placed' &&
          position.location === here && (!member.if || holds(a, s, member.if))) return group.blockText;
    }
  }
}

function nextRoom(s: GameState, group: RoamingGroup, actor: MemberState, from?: string) {
  if (group.itinerary) {
    if (actor.next === group.itinerary.length) return;
    return group.itinerary[actor.next++];
  }
  const options = group.neighbors[from!] ?? [];
  if (options.length < 2) return options[0] ?? from;
  const choices = options.filter(id => id !== actor.previous);
  if (choices.length === 1) return choices[0];
  return choices[draw(s, { rnd: [0, choices.length - 1] }) as number];
}

export function advanceRoaming(a: Adventure, s: GameState, verb: string): Contact[] {
  if (!s.roaming) return [];
  const here = room(a, s.location);
  const moves: GameState['positions'] = {};
  const meetings: { group: RoamingGroup; present: string[]; stationary: string[] }[] = [];
  for (const group of a.world?.roaming ?? []) {
    const advance = group.advanceOn.includes(verb) && (!group.if || holds(a, s, group.if));
    const pursuitArea = group.pursueIn?.includes(here);
    const present: string[] = [];
    const stationary: string[] = [];

    for (const member of group.members) {
      const id = member.objectId;
      const actor = s.roaming[id];
      const position = s.positions[id];
      if (actor.retired) continue;
      // Leaving the area or disabling an actor takes effect even on skipped steps.
      if (!pursuitArea) delete actor.pursuing;
      if (member.if && !holds(a, s, member.if)) {
        delete actor.pursuing;
        if (position.kind === 'placed') {
          // Only wanderers need a map origin. Patrols return at their next stop.
          if (group.neighbors) actor.resumeAt = position.location;
          moves[id] = { kind: 'initial' };
        }
        continue;
      }
      if (!advance) continue;
      if (actor.delay > 0) {
        actor.delay--;
        continue;
      }

      const from = position.kind === 'placed' ? position.location : actor.resumeAt;
      const next = nextRoom(s, group, actor, from);
      delete actor.resumeAt;
      if (from) actor.previous = from;
      else delete actor.previous;
      if (!next && !actor.pursuing) {
        actor.retired = true;
        moves[id] = { kind: 'initial' };
      } else if (actor.pursuing || from === here || next === here) {
        if (pursuitArea) actor.pursuing = true;
        moves[id] = { kind: 'placed', location: here };
        present.push(id);
        if (from === here) stationary.push(id);
      } else {
        moves[id] = { kind: 'placed', location: next! };
      }
    }
    if (present.length) meetings.push({ group, present, stationary });
  }

  // No guard can see a partial movement. Every contact sees all arrivals.
  Object.assign(s.positions, moves);
  const contacts: Contact[] = [];
  for (const { group, present, stationary } of meetings) {
    const rule = group.onContact?.find(r => present.length >= (r.minPresent ?? 1) &&
      stationary.length >= (r.minStationary ?? 0) && (!r.if || holds(a, s, r.if)));
    if (rule) contacts.push({ rule, present, stationary });
  }
  return contacts;
}

// Only called after the entire contact effect group has succeeded.
export function depart(_a: Adventure, s: GameState, contact: Contact) {
  const destination = contact.rule.depart;
  if (!destination) return;
  for (const id of contact.present) {
    const actor = s.roaming![id];
    delete actor.pursuing;
    delete actor.previous;
    if (destination === 'offstage') {
      actor.retired = true;
      s.positions[id] = { kind: 'initial' };
    } else {
      s.positions[id] = { kind: 'placed', location: destination.location };
    }
  }
}
