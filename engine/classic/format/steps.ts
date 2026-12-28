import type { AdventureObject, Condition, Conditions, Location, ObjectMove, RuleEffect, World } from './adventure.ts';
import { propertyPath } from './properties.ts';
import { check, fields, integer, list, record, text } from './validation.ts';

export interface AutoMove {
  type: 'moveObject';
  objectId: string;
  from: ObjectMove['to'] | { system: 'anyRoom' };
  to: ObjectMove['to'];
}

export type Batch = {
  type: 'moveObjects';
  from: ({ system: 'inventory' | 'here' | 'anyRoom' } | { location: string })[];
  to: ObjectMove['to'];
  except?: { objectId: string; if: Conditions }[];
} & ({ objectIds: string[]; all?: never } | { all: true; objectIds?: never });

export type AutoEffect = RuleEffect | AutoMove | Batch;

export interface FixtureMove {
  type: 'moveObject';
  objectId: string;
  to: { system: 'here' | 'offstage' }
    | { location: string }
    | { sequence: string; index: string }
    | { neighbor: string; avoid?: string; routes?: Record<string, string[]> };
}

export type StepEffect = AutoEffect | FixtureMove;
type Membership<T> = { in: T } | { notIn: T };
export type StepResult = 'succeeded' | 'observed' | 'blocked';
type Position = { system: 'here' | 'offstage' | 'destination' };
const stepFlags = ['system.hasLight', 'system.canSee', 'system.destinationDark', 'system.canSeeDestination', 'system.traveled'] as const;
type StepFlag = typeof stepFlags[number];

export function isStepFlag(field: string): field is StepFlag {
  return stepFlags.some(flag => field === flag);
}

export type StepCondition = Condition
  | { [K in StepFlag]: Record<K, boolean> }[StepFlag]
  | { 'system.action': Membership<string[]> }
  | { 'system.targetId': Membership<string[]> }
  | { 'system.result': Membership<StepResult[]> }
  | { 'system.here': Membership<string> }
  | Record<`${string}.location`, Position>
  | Record<`${string}.previousLocation`, Position>
  | { count: { objects: string[]; if: StepConditions; atLeast: number } };
export type StepClause = StepCondition | { anyOf: StepCondition[] };
export type StepConditions = StepClause | StepClause[];

export type StepRule = {
  if?: StepConditions;
  text?: string;
  interrupt?: boolean;
} & ({ effect?: StepEffect; effects?: never } | { effect?: never; effects: StepEffect[] });

type StepFilter = {
  forEach?: string[];
  if?: StepConditions;
};

export type Stage = StepFilter & (
  | { firstMatch: StepRule[]; effect?: never; effects?: never; text?: never; interrupt?: never }
  | (StepRule & { firstMatch?: never })
);

// The stage filter runs once per subject before its alternatives are tested.
export function stageRules(stage: Stage): StepRule[] {
  if (stage.firstMatch !== undefined) return stage.firstMatch;
  const { forEach, if: guard, ...rule } = stage;
  return [rule];
}

export type MoveAttempt = StepFilter & (
  | { result: 'blocked'; text: string }
  | { result: 'allowed'; text?: never }
);

export function bindSelf(value: string, self?: string): string {
  return self && (value === 'self' || value.startsWith('self.')) ? self + value.slice(4) : value;
}

export function stepPosition(field: string, expected: unknown): boolean {
  return (field.endsWith('.location') || field.endsWith('.previousLocation')) &&
    !!expected && typeof expected === 'object' && Object.hasOwn(expected, 'system');
}

export function eligibleNeighbors(rooms: string[], origin: string, destinations: string[]): string[] {
  return [...new Set(destinations)].filter(id => id !== origin && rooms.includes(id));
}

type Guard = (conditions: Conditions, path: string) => void;

function distinct(entries: string[], path: string) {
  list(entries, path);
  check(entries.length, path, 'expected at least one entry');
  check(new Set(entries).size === entries.length, path, 'expected distinct entries');
}

export function checkBatch(batch: Batch, path: string, guard: Guard, objects: AdventureObject[],
  checkLocation: (room: string, path: string) => void) {
  fields(batch, path, 'type objectIds all from to except');
  check(Object.hasOwn(batch, 'all') !== Object.hasOwn(batch, 'objectIds'), path, 'choose objectIds or all: true');
  if (Object.hasOwn(batch, 'all')) check(batch.all === true, path + '.all', 'expected true');
  const ids = batch.all ? objects.filter(o => o.portable).map(o => o.id) : batch.objectIds;
  distinct(ids, path + (batch.all ? '.all' : '.objectIds'));
  const sources = list(batch.from, path + '.from').map((source, i) => {
    const here = path + '.from[' + i + ']';
    fields(source, here, 'system location');
    check(Object.keys(source).length === 1, here, 'expected one system or location');
    if ('location' in source) {
      checkLocation(source.location, here + '.location');
      return 'location:' + source.location;
    }
    check(['inventory', 'here', 'anyRoom'].includes(source.system), here + '.system', 'expected inventory, here or anyRoom');
    return source.system;
  });
  distinct(sources, path + '.from');
  if (batch.except === undefined) return ids;
  const exclusions = list(batch.except, path + '.except');
  check(exclusions.length, path + '.except', 'expected at least one exclusion');
  const excluded = new Set<string>();
  exclusions.forEach((entry, i) => {
    const here = path + '.except[' + i + ']';
    fields(entry, here, 'objectId if');
    check(ids.includes(entry.objectId), here + '.objectId', 'expected a candidate from the selection');
    check(!excluded.has(entry.objectId), here + '.objectId', 'duplicate exclusion');
    excluded.add(entry.objectId);
    guard(entry.if, here + '.if');
  });
  return ids;
}

// Only loose placements can overlap a named room, here or anyRoom.
function overlaps(a: AutoMove['from'], b: AutoMove['from']) {
  if ('inside' in a || 'inside' in b) return 'inside' in a && 'inside' in b && a.inside === b.inside;
  if ('location' in a && 'location' in b) return a.location === b.location;
  const room = (s: AutoMove['from']) => 'location' in s || ('system' in s && (s.system === 'here' || s.system === 'anyRoom'));
  return (room(a) && room(b)) || ('system' in a && 'system' in b && a.system === b.system);
}

export function worldTransfers() {
  const sources = new Map<string, AutoMove['from'][]>();
  return (item: string, from: AutoMove['from'] | Batch['from'], path: string) => {
    const prior = sources.get(item) ?? [];
    const incoming = Array.isArray(from) ? from : [from];
    for (const source of incoming) {
      check(!prior.some(other => overlaps(other, source)), path, 'duplicate step move for ' + item);
    }
    sources.set(item, prior.concat(incoming));
  };
}

interface StepChecks {
  verbs: Set<string>;
  object: (id: string, path: string) => void;
  checkLocation: (room: string, path: string) => void;
  fixture: (id: string, path: string, moving?: boolean) => void;
  condition: (test: Condition, path: string) => void;
  integerProperty: (key: string, path: string) => void;
  effect: (effect: RuleEffect, path: string) => void;
  transfer: (move: AutoMove | Batch, path: string, write: (key: string, path: string) => void) => void;
}

// Map keys are author data. Never accept an inherited list or a getter as a row.
function roomLists(map: Record<string, string[]>, path: string, checks: StepChecks, routes = false) {
  const proto = Object.getPrototypeOf(record(map, path));
  check(proto === Object.prototype || proto === null, path, 'expected an own map of room lists');
  const keys = Object.getOwnPropertyNames(map);
  check(keys.length, path, 'expected at least one room list');
  for (const key of keys) {
    const here = path + '.' + key;
    if (routes) checks.checkLocation(key, here);
    else check(/^[a-z][a-zA-Z0-9_-]{0,63}$/.test(key) && key !== 'constructor', here, 'invalid room list name');
    const row = Object.getOwnPropertyDescriptor(map, key);
    check(row?.enumerable, here, 'expected an enumerable room list');
    const rooms: string[] = list(row.value, here);
    check(routes || rooms.length, here, 'expected at least one room');
    rooms.forEach((room, i) => checks.checkLocation(room, here + '[' + i + ']'));
  }
}

export function checkSteps(world: World, locations: Location[], checks: StepChecks) {
  if (world.lists !== undefined) roomLists(world.lists, 'world.lists', checks);
  let usesRandom = false;

  function namedList(name: string, path: string) {
    check(typeof name === 'string' && world.lists && Object.hasOwn(world.lists, name), path, 'expected a name from world.lists');
    return world.lists[name];
  }
  function subjects(ids: string[], path: string) {
    distinct(ids, path);
    ids.forEach((id, i) => checks.fixture(id, path + '[' + i + ']'));
    return ids;
  }
  function resolve(value: string, path: string, self?: string) {
    check(typeof value === 'string', path, 'expected a reference');
    check(self || (value !== 'self' && !value.startsWith('self.')), path, 'self requires forEach or count');
    return bindSelf(value, self);
  }

  function guard(value: StepConditions, path: string, travel: boolean, self?: string) {
    function test(c: StepCondition, here: string) {
      const entries = Object.entries(record(c, here));
      const [field, expected] = entries[0] ?? [];
      const key = here + '.' + field;
      if (entries.length === 1 && field === 'count') {
        check(!self, key, 'count cannot be nested or used inside forEach');
        const count = expected;
        record(count, key);
        check(!('min' in count), key + '.min', 'rename count.min to count.atLeast');
        fields(count, key, 'objects if atLeast');
        const ids = subjects(count.objects, key + '.objects');
        integer(count.atLeast, key + '.atLeast');
        check(count.atLeast > 0 && count.atLeast <= ids.length, key + '.atLeast', 'expected a positive count up to the number of objects');
        for (const id of ids) guard(count.if, key + '.if', travel, id);
        return;
      }
      if (entries.length === 1 && isStepFlag(field)) {
        if (field === 'system.traveled') check(!travel, key, 'requires onStepResolved');
        if (field === 'system.destinationDark' || field === 'system.canSeeDestination')
          check(travel, key, 'requires onMoveAttempt');
        check(typeof expected === 'boolean', key, 'expected boolean');
        return;
      }
      const resolved = (field === 'system.targetId' || field === 'system.result') &&
        expected && typeof expected === 'object' && ('in' in expected || 'notIn' in expected);
      if (entries.length === 1 && (field === 'system.action' || field === 'system.here' || resolved)) {
        fields(expected, key, 'in notIn');
        const tests = Object.entries(expected);
        check(tests.length === 1, key, 'expected either in or notIn');
        const [[op, arg]] = tests;
        const operand = key + '.' + op;
        if (field === 'system.here') {
          check(typeof arg === 'string', operand, 'expected a room list name');
          namedList(arg, operand);
        }
        else {
          check(!travel, key, 'the current action requires onStepResolved');
          check(Array.isArray(arg), operand, field === 'system.action' ? 'expected a list of playable verbs' : 'expected a list');
          distinct(arg, operand);
          arg.forEach((value, i) => {
            const item = operand + '[' + i + ']';
            if (field === 'system.targetId') checks.object(resolve(value, item, self), item);
            else if (field === 'system.result')
              check(['succeeded', 'observed', 'blocked'].includes(value), item, 'expected succeeded, observed or blocked');
            else check(checks.verbs.has(value), item, 'expected a playable verb');
          });
        }
        return;
      }
      if (entries.length === 1 && stepPosition(field, expected)) {
        const owner = field.slice(0, field.lastIndexOf('.'));
        checks.fixture(resolve(owner, key, self), key);
        fields(expected, key, 'system');
        const { system } = expected;
        check(system === 'here' || system === 'offstage' || (travel && system === 'destination'),
          key + '.system', travel ? 'expected here, offstage or destination' : 'expected here or offstage');
        return;
      }
      // Preserve the existing predicate, comparison and property checks for ordinary facts.
      check(entries.length === 1 || Object.hasOwn(c, 'item'), here, 'expected one test');
      checks.condition(Object.fromEntries(entries.map(([name, v]) => [
        resolve(name, here, self), typeof v === 'string' ? resolve(v, here + '.' + name, self) : v,
      ])) as Condition, here);
    }
    const clauses = Array.isArray(value) ? value : [value];
    check(clauses.length, path, 'expected at least one condition');
    clauses.forEach((clause, i) => {
      const here = Array.isArray(value) ? path + '[' + i + ']' : path;
      record(clause, here);
      if (!('anyOf' in clause)) return test(clause, here);
      fields(clause, here, 'anyOf');
      const field = here + '.anyOf';
      check(list(clause.anyOf, field).length >= 2, field, 'expected at least two alternative tests');
      clause.anyOf.forEach((arm, j) => test(arm, field + '[' + j + ']'));
    });
  }

  function destination(to: FixtureMove['to'], path: string, self?: string) {
    record(to, path);
    if ('system' in to) {
      fields(to, path, 'system');
      check(to.system === 'here' || to.system === 'offstage', path + '.system', 'expected here or offstage');
    } else if ('location' in to) {
      fields(to, path, 'location');
      checks.checkLocation(to.location, path + '.location');
    } else if ('sequence' in to) {
      fields(to, path, 'sequence index');
      namedList(to.sequence, path + '.sequence');
      checks.integerProperty(resolve(to.index, path + '.index', self), path + '.index');
    } else {
      fields(to, path, 'neighbor avoid routes');
      const rooms = namedList(to.neighbor, path + '.neighbor');
      if (to.avoid !== undefined) {
        const key = path + '.avoid';
        const avoid = resolve(to.avoid, key, self);
        check(avoid.endsWith('.previousLocation'), key, 'expected a previousLocation reference');
        checks.fixture(avoid.slice(0, -'.previousLocation'.length), key);
      }
      if (to.routes !== undefined) roomLists(to.routes, path + '.routes', checks, true);
      usesRandom ||= locations.some(({ id, parentLocation, routes }) => {
        if (parentLocation) return false;
        const choices = to.routes && Object.hasOwn(to.routes, id) ? to.routes[id] : routes.map(route => route.to);
        return eligibleNeighbors(rooms, id, choices).length > 1;
      });
    }
  }

  function rule(entry: StepRule, path: string, self?: string) {
    fields(entry, path, 'if effect effects text interrupt');
    if (entry.if !== undefined) guard(entry.if, path + '.if', false, self);
    if (entry.text !== undefined || entry.interrupt !== undefined) text(entry.text, path + '.text');
    if (entry.interrupt !== undefined) check(typeof entry.interrupt === 'boolean', path + '.interrupt', 'expected boolean');
    check(entry.effect === undefined || entry.effects === undefined, path, 'choose effect or effects');
    const effects = entry.effects !== undefined ? list(entry.effects, path + '.effects')
      : entry.effect === undefined ? [] : [entry.effect];
    if (entry.effects !== undefined) check(effects.length, path + '.effects', 'expected at least one effect');
    check(effects.length || entry.text, path, 'expected text or an effect');
    const written = new Set<string>();
    function write(key: string, field: string) {
      check(!written.has(key), field, 'duplicate write in one rule for ' + key);
      written.add(key);
    }
    let neighbor = false;
    let transfer = false;
    effects.forEach((effect, i) => {
      const here = path + (entry.effects === undefined ? '.effect' : '.effects[' + i + ']');
      record(effect, here);
      if (effect.type === 'moveObject' && !('from' in effect)) {
        fields(effect, here, 'type objectId to');
        const field = here + '.objectId';
        check(!self || effect.objectId === 'self', field, 'forEach can move only self');
        const id = resolve(effect.objectId, field, self);
        checks.fixture(id, field, true);
        write(id, field);
        destination(effect.to, here + '.to', self);
        neighbor ||= 'neighbor' in effect.to;
      } else if (effect.type === 'moveObjects' || effect.type === 'moveObject') {
        check(!self, here, 'forEach cannot transfer items');
        checks.transfer(effect, here, write);
        transfer = true;
      } else {
        const field = here + '.property';
        check(effect.type === 'set' || effect.type === 'increment' || effect.type === 'decrement', here + '.type',
          'expected set, increment, decrement, moveObject or moveObjects');
        const property = resolve(effect.property, field, self);
        check(!self || effect.property.startsWith('self.'), field, 'forEach can write only self properties');
        checks.effect({ ...effect, property }, here);
        write(propertyPath('world', property), field);
      }
    });
    check(!neighbor || !transfer, path, 'put neighbor moves and portable transfers in separate stages');
  }

  if (world.onMoveAttempt !== undefined) {
    const entries = list(world.onMoveAttempt, 'world.onMoveAttempt');
    check(entries.length, 'world.onMoveAttempt', 'expected at least one move rule');
    entries.forEach((entry, i) => {
      const here = 'world.onMoveAttempt[' + i + ']';
      fields(entry, here, 'forEach if result text');
      check(entry.result === 'blocked' || entry.result === 'allowed', here + '.result', 'expected blocked or allowed');
      if (entry.result === 'blocked') text(entry.text, here + '.text');
      else check(!('text' in entry), here + '.text', 'only a blocked move can have text');
      const ids = entry.forEach === undefined ? [undefined] : subjects(entry.forEach, here + '.forEach');
      if (entry.if !== undefined) for (const self of ids) guard(entry.if, here + '.if', true, self);
    });
  }
  if (world.onStepResolved !== undefined) {
    const stages = list(world.onStepResolved, 'world.onStepResolved');
    check(stages.length, 'world.onStepResolved', 'expected at least one stage');
    stages.forEach((stage, i) => {
      const here = 'world.onStepResolved[' + i + ']';
      record(stage, here);
      check(!('rules' in stage), here + '.rules', 'rename rules to firstMatch');
      const explicit = stage.firstMatch !== undefined;
      fields(stage, here, explicit ? 'forEach if firstMatch' : 'forEach if effect effects text interrupt');
      const ids = stage.forEach === undefined ? [undefined] : subjects(stage.forEach, here + '.forEach');
      const rules = stageRules(stage);
      if (explicit) check(list(rules, here + '.firstMatch').length, here + '.firstMatch', 'expected at least one rule');
      for (const self of ids) {
        if (stage.if !== undefined) guard(stage.if, here + '.if', false, self);
        rules.forEach((entry, j) => rule(entry, explicit ? here + '.firstMatch[' + j + ']' : here, self));
      }
    });
  }
  return { usesRandom };
}
