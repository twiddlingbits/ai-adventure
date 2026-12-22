import type { AdventureObject, Conditions, ObjectMove, RuleEffect } from './adventure.ts';
import type { SetValue } from './properties.ts';
import { check, fields, id, integer, list, record, text } from './validation.ts';

type Placement = Extract<ObjectMove['to'], object>;

export interface AutoMove {
  type: 'moveObject';
  objectId: string;
  from: 'inventory' | 'here' | 'offstage' | Placement;
  to: ObjectMove['to'];
}

export interface Batch {
  type: 'moveObjects';
  objectIds: string[];
  from: ('inventory' | 'here')[];
  to: ObjectMove['to'];
  except?: { objectId: string; if: Conditions }[];
}

export type AutoEffect = RuleEffect | AutoMove | Batch;

export type ContactRule = {
  if?: Conditions;
  minPresent?: number;
  minStationary?: number;
  eachStationary?: { property: string; value: SetValue };
  depart?: { location: string } | 'offstage';
  text?: string;
  interrupt?: boolean;
} & ({ effect?: AutoEffect; effects?: never } | { effect?: never; effects: AutoEffect[] });

export interface RoamingMember {
  objectId: string;
  delay?: number;
  if?: Conditions;
}

export type RoamingGroup = {
  id: string;
  members: RoamingMember[];
  advanceOn: string[];
  if?: Conditions;
  pursueIn?: string[];
  blockRetreat?: boolean;
  blockText?: string;
  onContact?: ContactRule[];
} & (
  | { itinerary: string[]; neighbors?: never }
  | { itinerary?: never; neighbors: Record<string, string[]> }
);

type Guard = (conditions: Conditions, path: string) => void;

function distinct(entries: string[], path: string, empty = false) {
  list(entries, path);
  check(empty || entries.length, path, 'expected at least one entry');
  check(new Set(entries).size === entries.length, path, 'expected distinct entries');
}

export function checkBatch(batch: Batch, path: string, guard: Guard) {
  fields(batch, path, 'type objectIds from to except');
  distinct(batch.objectIds, path + '.objectIds');
  distinct(batch.from, path + '.from');
  for (const source of batch.from)
    check(source === 'inventory' || source === 'here', path + '.from', 'expected inventory or here');
  if (batch.except === undefined) return;
  const exclusions = list(batch.except, path + '.except');
  check(exclusions.length, path + '.except', 'expected at least one exclusion');
  const excluded = new Set<string>();
  exclusions.forEach((entry, i) => {
    const here = path + '.except[' + i + ']';
    fields(entry, here, 'objectId if');
    check(batch.objectIds.includes(entry.objectId), here + '.objectId', 'expected a candidate from objectIds');
    check(!excluded.has(entry.objectId), here + '.objectId', 'duplicate exclusion');
    excluded.add(entry.objectId);
    guard(entry.if, here + '.if');
  });
}

// A room named explicitly can also be "here". Every other source describes
// one distinct placement, independent of which guards happen to match.
function overlaps(a: AutoMove['from'], b: AutoMove['from']) {
  if (typeof a === 'string' && typeof b === 'string') return a === b;
  if (typeof a === 'object' && typeof b === 'object')
    return 'inside' in a ? 'inside' in b && a.inside === b.inside : 'location' in b && a.location === b.location;
  return (a === 'here' && typeof b === 'object' && 'location' in b) ||
    (b === 'here' && typeof a === 'object' && 'location' in a);
}

export function worldTransfers() {
  const sources = new Map<string, AutoMove['from'][]>();
  return (item: string, from: AutoMove['from'] | Batch['from'], path: string) => {
    const prior = sources.get(item) ?? [];
    for (const source of Array.isArray(from) ? from : [from]) {
      check(!prior.some(other => overlaps(other, source)), path, 'duplicate step move for ' + item);
      prior.push(source);
    }
    sources.set(item, prior);
  };
}

interface RoamingChecks {
  verbs: Set<string>;
  checkLocation: (room: string, path: string) => void;
  guard: Guard;
  member: (id: string, path: string) => AdventureObject;
  contact: (rule: ContactRule, path: string, group: RoamingGroup) => void;
}

export function checkRoaming(groups: RoamingGroup[], checks: RoamingChecks) {
  const names = new Set<string>();
  let usesRandom = false;
  check(list(groups, 'world.roaming').length, 'world.roaming', 'expected at least one group');
  groups.forEach((group, i) => {
    const path = 'world.roaming[' + i + ']';
    fields(group, path, 'id members advanceOn if itinerary neighbors pursueIn blockRetreat blockText onContact');
    id(group.id, path + '.id');
    check(!names.has(group.id), path + '.id', 'duplicate roaming group ID');
    names.add(group.id);
    if (group.if !== undefined) checks.guard(group.if, path + '.if');
    distinct(group.advanceOn, path + '.advanceOn');
    group.advanceOn.forEach((verb, j) =>
      check(checks.verbs.has(verb), path + '.advanceOn[' + j + ']', 'expected a standard or authored verb'));
    check((group.itinerary !== undefined) !== (group.neighbors !== undefined), path, 'supply either itinerary or neighbors');
    if (group.itinerary !== undefined) {
      const field = path + '.itinerary';
      check(list(group.itinerary, field).length, field, 'expected at least one room');
      group.itinerary.forEach((room, j) => checks.checkLocation(room, field + '[' + j + ']'));
    } else {
      const field = path + '.neighbors';
      const map = record(group.neighbors, field);
      const prototype = Object.getPrototypeOf(map);
      check(prototype === Object.prototype || prototype === null, field, 'expected an own map of rooms');
      for (const room of Object.getOwnPropertyNames(map)) {
        const here = field + '.' + room;
        checks.checkLocation(room, here);
        const entry = Object.getOwnPropertyDescriptor(map, room);
        check(entry?.enumerable, here, 'expected an enumerable list of rooms');
        const destinations: string[] = entry.value;
        distinct(destinations, here, true);
        destinations.forEach((to, j) => checks.checkLocation(to, here + '[' + j + ']'));
        if (destinations.length > 1) usesRandom = true;
      }
    }
    if (group.pursueIn !== undefined) {
      distinct(group.pursueIn, path + '.pursueIn');
      group.pursueIn.forEach((room, j) => checks.checkLocation(room, path + '.pursueIn[' + j + ']'));
    }
    if (group.blockRetreat !== undefined)
      check(typeof group.blockRetreat === 'boolean', path + '.blockRetreat', 'expected boolean');
    if (group.blockRetreat) {
      check(group.pursueIn, path + '.pursueIn', 'a retreat block requires a pursuit area');
      text(group.blockText, path + '.blockText');
    } else check(group.blockText === undefined, path + '.blockText', 'requires blockRetreat');
    check(list(group.members, path + '.members').length, path + '.members', 'expected at least one member');
    group.members.forEach((member, j) => {
      const here = path + '.members[' + j + ']';
      fields(member, here, 'objectId delay if');
      const actor = checks.member(member.objectId, here + '.objectId');
      const start = 'objects.' + actor.id + '.startingLocation';
      if (group.neighbors !== undefined)
        check(actor.startingLocation !== undefined && Object.hasOwn(group.neighbors, actor.startingLocation),
          start, 'start a wanderer in a room listed in neighbors');
      else check(actor.startingLocation === undefined, start, 'an itinerary starts offstage');
      if (member.delay !== undefined) integer(member.delay, here + '.delay');
      if (member.if !== undefined) checks.guard(member.if, here + '.if');
    });
    if (group.onContact !== undefined) {
      const rules = list(group.onContact, path + '.onContact');
      check(rules.length, path + '.onContact', 'expected at least one contact rule');
      rules.forEach((rule, j) => {
        const here = path + '.onContact[' + j + ']';
        fields(rule, here, 'if minPresent minStationary effect effects eachStationary depart text interrupt');
        if (rule.if !== undefined) checks.guard(rule.if, here + '.if');
        for (const key of ['minPresent', 'minStationary'] as const) {
          const count = rule[key];
          if (count === undefined) continue;
          integer(count, here + '.' + key);
          check(count > 0 && count <= group.members.length, here + '.' + key, 'expected a positive count up to the group size');
        }
        if (rule.depart !== undefined && rule.depart !== 'offstage') {
          fields(rule.depart, here + '.depart', 'location');
          checks.checkLocation(rule.depart.location, here + '.depart.location');
        }
        if (rule.text !== undefined || rule.interrupt !== undefined) text(rule.text, here + '.text');
        if (rule.interrupt !== undefined) check(typeof rule.interrupt === 'boolean', here + '.interrupt', 'expected boolean');
        check(rule.text !== undefined || rule.effect !== undefined || rule.effects !== undefined ||
          rule.eachStationary !== undefined || rule.depart !== undefined, here, 'expected text, an effect or a departure');
        checks.contact(rule, here, group);
      });
    }
  });
  return { usesRandom };
}
