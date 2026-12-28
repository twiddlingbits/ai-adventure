import { check, record, fields, text, list, integer, id } from './validation.ts';
import { isId, isParameterTest, parametersFor, validInput, type Parameter, type Parameters, type ParameterValue } from './parameters.ts';
import { comparisons, propertyPath, writes, type Value, type SetValue, type BooleanAssignment, type Property, type Comparison } from './properties.ts';
import { acceptsDeposits, depositsInto, playInteractions } from './containers.ts';
import { checkBatch, checkSteps, isStepFlag, worldTransfers, type AutoEffect, type AutoMove, type Batch, type MoveAttempt, type Stage } from './steps.ts';

export const standard = ['look', 'examine', 'take', 'drop', 'move', 'wait'] as const;
const controls = new Set(['score', 'hint', 'help', 'inventory', 'inv', 'i', 'goals', 'journal', 'exits',
  'save', 'restore', 'restart', 'undo', 'cancel', 'clarify']);

interface Named {
  id: string;
  aliases: string[];
}
export interface Route extends Named {
  gmNarrationGuidance?: string;
  blockers?: Blocker[];
  visibleIf?: Conditions;
  to: string;
  label: string;
}

// Conditions refer only to existing facts. A list means all must hold.
const predicates = {
  at: 'at', notAt: 'at',
  unmoved: 'unmoved', moved: 'unmoved',
  carrying: 'carrying', notCarrying: 'carrying',
  offstage: 'offstage', notOffstage: 'offstage',
  reachable: 'reachable', notReachable: 'reachable',
  known: 'known', notKnown: 'known',
} as const;
type Predicate = keyof typeof predicates;
type ParameterTest = ParameterValue | { '==': string | number } | { '!=': ParameterValue } | { in: ParameterValue[] } | { notIn: ParameterValue[] };
export type Condition =
  | Record<`parameters.${string}`, ParameterTest>
  | { item: string; inside: string }
  | { item: string; notInside: string }
  | Record<`${string}.${string}`, Value | Comparison>
  | { [K in Predicate]: Record<K, string> }[Predicate];

export type Clause = Condition | { anyOf: Condition[] };
export type Conditions = Clause | Clause[];

// Keep the draft intact so diagnostics and author reports can use its exact paths.
export function conditionList(value: Conditions): Clause[] {
  return Array.isArray(value) ? value : [value];
}

export function alternatives(clause: Clause): Condition[] {
  return 'anyOf' in clause ? clause.anyOf : [clause];
}

// Validation, evaluation and the author's reference report share this vocabulary.
// A dotted key is a literal key in the private state map, never an expression.
export function readCondition(c: Condition) {
  const entries = Object.entries(c);
  // A validated placement has exactly two own entries, in either order.
  if (entries.length === 2) {
    const [item, relation] = entries[0][0] === 'item' ? entries : entries.reverse();
    const [field, id] = relation;
    return { kind: 'inside', field, item: item[1] as string, id: id as string, expected: field === 'inside' } as const;
  }
  const [[field, value]] = entries;
  if (field.includes('.')) return { kind: 'property', field, id: field, expected: value as Value | Comparison } as const;
  const kind = predicates[field as Predicate];
  return { kind, field, id: value as string, expected: field === kind } as const;
}

export interface Detail {
  if?: Conditions;
  text: string;
}

interface LocationDetail extends Detail {
  about?: string;
}

// Plain text keeps the default for the kind of warning.
export type Warning = string | { text: string; interrupt?: boolean };

export const timingPhases = ['onTurnStart', 'onTurnStepEnd', 'onTurnEnd'] as const;
export type TimingPhase = typeof timingPhases[number];

interface LocationTimingRule {
  if?: Conditions;
  effect: RuleEffect;
  text?: string;
  gmNarrationGuidance?: string;
}

type AutomaticTravel = { type: 'movePlayer'; to: string; overrideRequestedMove?: boolean };
type StepRule = Omit<LocationTimingRule, 'effect'> & { interrupt?: boolean };

export type WorldStepRule = StepRule & (
  | { effect: AutoEffect | AutomaticTravel; effects?: never }
  | { effect?: never; effects: AutoEffect[] }
);

interface PlaceTiming extends PropertyDeclarations {
  onTurnStart?: LocationTimingRule[];
  onTurnEnd?: LocationTimingRule[];
}

export interface World extends PlaceTiming {
  onTurnStepEnd?: WorldStepRule[];
  lists?: Record<string, string[]>;
  onStepResolved?: Stage[];
  onMoveAttempt?: MoveAttempt[];
}

export interface Location extends PlaceTiming {
  onTurnStepEnd?: (StepRule & { effect: RuleEffect | AutomaticTravel })[];
  id: string;
  name: string;
  parentLocation?: string;
  parentObjects?: 'visibleOnly';
  dropsTo?: string;
  description: string;
  dark?: string;
  gmNarrationGuidance?: string;
  details?: LocationDetail[];
  exitDescription?: string;
  afterWin?: string;
  onEnter?: { if?: Conditions; effect: RuleEffect; text: string; interrupt?: boolean }[];
  routes: Route[];
}

interface DiscoveryText {
  text: string;
  verbatim?: boolean;
}

interface PropertyDeclarations {
  properties?: Record<string, Property>;
  onPropertyChange?: {
    if: Conditions;
    text?: string;
    interrupt?: boolean;
    effect?: { type: 'set'; property: string; value: BooleanAssignment };
  }[];
}

interface PropertyOwner extends PropertyDeclarations {
  status?: Detail[];
  onTurnStart?: OwnerTimingRule[];
  onTurnStepEnd?: OwnerTimingRule[];
  onTurnEnd?: OwnerTimingRule[];
}

interface OwnerTimingRule {
  if?: Conditions;
  effect: Adjustment;
}

export interface Player extends PropertyOwner {
  description?: string;
  canSeeInDarkIf?: Conditions;
}

export interface AdventureObject extends Named, PropertyOwner {
  name: string;
  startingLocation?: string;
  initiallyHidden?: true;
  inside?: string;
  container?: {
    reveal?: 'open' | 'always';
    access?: 'open' | 'always' | 'never' | 'depositOnly';
    capacity?: number;
    accepts?: string[];
    onSuccess?: string;
  };
  portable?: boolean;
  touch?: string;
  givesLightIf?: Conditions;
  inventoryDescription?: Detail[];
  take?: { into?: string; blockers?: Blocker[] };
  drop?: { blockers: Blocker[] };
  gmNarrationGuidance?: string;
  descriptions?: Detail[];
  examination: string;
  cue?: Detail;
  discovery?: DiscoveryText[];
}

export interface Blocker {
  if: Conditions;
  text: string;
  effect?: RuleEffect;
}

interface InteractionBlocker extends Blocker {
  failureEvent?: string;
}

// Only this explicit, unconditional reach refusal can be made public away from the target.
export function isRemoteBlocker(rule: Blocker, target: string) {
  const tests = conditionList(rule.if);
  return tests.length === 1 && 'notReachable' in tests[0] && tests[0].notReachable === target;
}

type Placement = { location: string } | { inside: string };
export interface ObjectMove {
  type: 'moveObject';
  objectId: string;
  from?: { system: 'inventory' | 'reachable' | 'offstage' } | Placement;
  to: { system: 'inventory' | 'here' | 'offstage' } | Placement;
}

export type Adjustment = { type: 'increment' | 'decrement'; property: string; amount?: number | 'max' };

export type RuleEffect =
  | { type: 'set'; property: string; value: SetValue }
  | { type: 'increment' | 'decrement'; property: string; amount: number };

type Movement =
  | ObjectMove
  | { type: 'movePlayer'; to: string };

type Assignment = { type: 'set'; property: string } & (
  | { value: SetValue; valueFrom?: never }
  | { valueFrom: string; value?: never }
);

type Change =
  | Adjustment
  | Movement
  | Assignment;

export interface Interaction {
  verb: string;
  targetId?: string;
  gmActionMeaning: string;
  gmNarrationGuidance?: string;
  parameters?: Parameters;
  blockers?: InteractionBlocker[];
  effects?: Change[];
  onSuccess?: string | Detail[];
  effect?:
    | Adjustment
    | Movement
    | (Assignment & { firstUse?: { text: string; interrupt?: boolean } })
    | { type: 'discover'; text: string; verbatim?: false; gmNarrationGuidance?: string }
    | { type: 'discover'; text: string; verbatim: true; gmNarrationGuidance?: never };
}

export const caught = 'encounter:caught';

export interface Ending {
  outcome: 'win' | 'lose' | 'quit';
  after?: string;
  if?: Conditions;
  text: string;
  points?: number;
}

export type Objective = { id: string; text: string; gmSolution?: string[] } & (
  | { optional?: never; won?: string }
  | { optional: true; visibleIf?: Conditions; revealIf?: Conditions; completedIf: Conditions }
);

export interface Adventure {
  formatVersion: 27;
  id: string;
  contentVersion: number;
  title: string;
  theme?: 'lantern' | 'railway';
  premise: string;
  gmVoice: string;
  gameMasterName?: string;
  mode: 'Classic';
  startingLocation: string;
  startingInventory?: string[];
  inventoryTakesStep?: boolean;
  verbatim?: boolean;
  player?: Player;
  world?: World;
  locations: Location[];
  objects: AdventureObject[];
  interactions: Interaction[];
  scoring?: { property: string; ranks?: { min: number; title: string }[] };
  endings?: Ending[];
  encounter?: {
    objectId: string;
    noisy: Conditions;
    arrival: Warning;
    alert: string;
    noise: Warning;
    wait: string;
  };
  objectives: Objective[];
}

// Object discoveries use the object ID. A colon cannot occur in either kind of ID.
// Event and state references name authored rules only. A generated lid
// operation on another object cannot change an existing rule's identity.
export function interactionKey(action: Interaction) {
  return action.targetId === undefined ? action.verb : action.verb + '@' + action.targetId;
}

export function interactionRef(a: Adventure, action: Interaction) {
  return a.interactions.some(i => i.verb === action.verb && i.targetId !== action.targetId)
    ? interactionKey(action) : action.verb;
}

export function discoveryKey(actionId: string) {
  return 'action:' + actionId;
}

function validateNarrationGuidance(entry: { gmNarrationGuidance?: string }, path: string) {
  if (entry.gmNarrationGuidance !== undefined) text(entry.gmNarrationGuidance, path + '.gmNarrationGuidance', 220);
}

function discoveryText(entry: DiscoveryText, path: string) {
  text(entry.text, path + '.text');
  if (entry.verbatim !== undefined)
    check(typeof entry.verbatim === 'boolean', path + '.verbatim', 'expected true or false without quotes');
}

function validateWarning(value: Warning, path: string) {
  if (typeof value === 'string') return text(value, path);
  fields(value, path, 'text interrupt');
  text(value.text, path + '.text');
  if (value.interrupt !== undefined)
    check(typeof value.interrupt === 'boolean', path + '.interrupt', 'expected boolean');
}

function propertyName(value: string, path: string) {
  check(typeof value === 'string' && /^[a-z][a-zA-Z0-9_-]{0,63}$/.test(value) && value !== 'constructor',
    path, 'invalid ID for a property');
}

function bounded(value: unknown, path: string, property: Property) {
  integer(value, path);
  if (typeof property === 'object') {
    check(value >= (property.min ?? 0), path, 'below the minimum');
    check(property.max === undefined || value <= property.max, path, 'above the maximum');
  }
}

// Include misspelled IDs in local author errors without echoing arbitrary draft text.
function reference(value: unknown) {
  return typeof value === 'string' && /^(action:)?[a-z][a-z0-9_-]{0,63}(@[a-z][a-z0-9_-]{0,63})?$/.test(value) ? ' "' + value + '"' : '';
}

function index<K extends string, T extends Record<K, string>>(values: T[], path: string, key: K) {
  const result = new Map<string, T>();
  list(values, path).forEach((entry, i) => {
    const field = `${path}[${i}].${key}`;
    const value = entry?.[key];
    id(value, field);
    check(!result.has(value), field, 'duplicate ID ' + value);
    result.set(value, entry);
  });
  return result;
}

function aliases(entry: Named, path: string) {
  list(entry.aliases, path + '.aliases').forEach((alias) => text(alias, path + '.aliases', 80));
}

function checkChoices(value: string[], path: string) {
  const choices = list(value, path);
  check(choices.length >= 1 && choices.length <= 16, path, 'expected 1–16 choices');
  choices.forEach((entry, i) => text(entry, path + '[' + i + ']', 80));
  check(new Set(choices).size === choices.length, path, 'expected unique choices');
}

function checkParameter(p: Parameter, path: string) {
  record(p, path);
  const common = 'type gmInputGuidance required default missing';
  switch (p.type) {
    case 'object':
      fields(p, path, common + ' inferFromInventory');
      check(p.required === true, path + '.required', 'object parameters require required:true');
      break;
    case 'integer':
      fields(p, path, common + ' min max');
      if (p.min !== undefined) integer(p.min, path + '.min');
      if (p.max !== undefined) {
        integer(p.max, path + '.max');
        check(p.max >= (p.min ?? 0), path + '.max', 'below the minimum');
      }
      break;
    case 'string':
      fields(p, path, common + ' enum source match');
      if (p.source !== undefined) {
        check(p.source === 'player', path + '.source', 'expected player');
        check(p.enum === undefined, path + '.enum', 'a copied answer cannot have public choices');
        check(p.default === undefined, path + '.default', 'a copied answer must come from the player');
      }
      if (p.match !== undefined) {
        check(p.source === 'player', path + '.match', 'requires source player');
        check(p.match === 'exact' || p.match === 'concept', path + '.match', 'expected exact or concept');
      }
      if (p.enum !== undefined) checkChoices(p.enum, path + '.enum');
      break;
    case 'array':
      fields(p, path, common + ' items');
      fields(p.items, path + '.items', 'type enum');
      check(p.items?.type === 'string', path + '.items.type', 'expected string');
      checkChoices(p.items.enum, path + '.items.enum');
      break;
    case 'boolean':
      fields(p, path, common);
      break;
    default:
      check(false, path + '.type', 'expected string, integer, boolean, array or object');
  }
  if (p.gmInputGuidance !== undefined) text(p.gmInputGuidance, path + '.gmInputGuidance', 220);
  if (p.required !== undefined) {
    check(p.required === true, path + '.required', 'use true or omit required and supply a default');
    check(p.default === undefined, path + '.default', 'cannot give a required parameter a default');
    if (p.missing !== undefined) text(p.missing, path + '.missing');
  } else {
    check(p.missing === undefined, path + '.missing', 'requires required:true');
    check(validInput(p, p.default), path + '.default', 'supply a valid default or use required:true');
  }
}

function checkParameters(
  action: Interaction,
  path: string,
  types: Map<string, Parameter['type']>,
  portableIds: (ids: string[], path: string) => void,
) {
  if (action.parameters !== undefined) {
    check(Object.hasOwn(action, 'parameters'), path, 'expected own parameter declarations');
    const declarations = record(action.parameters, path);
    const prototype = Object.getPrototypeOf(declarations);
    check(prototype === Object.prototype || prototype === null, path, 'expected own parameter declarations');
    const keys = Object.getOwnPropertyNames(declarations);
    for (const key of keys) check(Object.getOwnPropertyDescriptor(declarations, key)?.enumerable,
      path + '.' + key, 'expected an enumerable parameter');
    check(keys.length >= 1 && keys.length <= 8, path, 'expected 1–8 parameters');
    if (action.effect?.type === 'increment' && action.effect.amount === undefined)
      check(!Object.hasOwn(declarations, 'count'), path + '.count', 'a counted increment already declares count');
  }
  for (const [key, p] of Object.entries(parametersFor(action) ?? {})) {
    const here = path + '.' + key;
    propertyName(key, here);
    checkParameter(p, here);
    if (p.inferFromInventory !== undefined) {
      const field = here + '.inferFromInventory';
      portableIds(p.inferFromInventory, field);
      check(p.inferFromInventory.length <= 3, field, 'expected at most three portable object IDs');
    }
    check(!types.has(key) || types.get(key) === p.type, here + '.type', 'use the same type for this parameter across verbs');
    types.set(key, p.type);
  }
}

function parameterAt(action: Interaction, key: string, path: string): Parameter {
  const parameters = parametersFor(action);
  const name = key.slice('parameters.'.length);
  check(key.startsWith('parameters.') && parameters && Object.hasOwn(parameters, name), path,
    'expected a reference such as parameters.hour declared on this interaction');
  return parameters[name];
}

function checkParameterTest(p: Parameter, expected: unknown, path: string, objects: Map<string, AdventureObject>) {
  function operand(value: unknown, here: string) {
    check(validInput(p, value), here, 'expected a value allowed by this parameter');
    if (p.type === 'object')
      check(typeof value === 'string' && objects.has(value), here, 'unknown object ID' + reference(value));
  }
  if (typeof expected !== 'object' || Array.isArray(expected)) {
    return operand(expected, path);
  }
  const tests = Object.entries(record(expected, path));
  check(tests.length === 1, path, 'expected one parameter comparison');
  const [[op, value]] = tests;
  const here = path + '.' + op;
  if (op === 'in' || op === 'notIn') {
    check(p.type !== 'array' && Array.isArray(value) && value.length >= 1 && value.length <= 16, here,
      'expected 1–16 alternatives for a scalar parameter');
    value.forEach((v, i) => operand(v, here + '[' + i + ']'));
  } else if (op === '!=' || (op === '==' && (p.type === 'integer' || p.type === 'object'))) {
    operand(value, here);
  } else {
    check(p.type === 'integer' && ['>', '>=', '<', '<='].includes(op), here, 'invalid parameter comparison');
    integer(value, here);
  }
}

export function validateAdventure(a: Adventure) {
  let usesRandom = false;
  record(a, 'story');
  check(a.formatVersion === 27, 'formatVersion', 'expected format 27');
  fields(
    a,
    'story',
    'formatVersion id contentVersion title theme premise gmVoice gameMasterName mode startingLocation startingInventory inventoryTakesStep verbatim player world locations objects interactions scoring endings objectives encounter',
  );
  check(
    Number.isSafeInteger(a.contentVersion) && a.contentVersion > 0,
    'contentVersion',
    'expected a positive integer',
  );
  id(a.id, 'id');
  check(a.mode === 'Classic', 'mode', 'expected Classic');
  for (const key of ['inventoryTakesStep', 'verbatim'] as const)
    if (a[key] !== undefined) check(typeof a[key] === 'boolean', key, 'expected boolean');
  for (const key of ['title', 'gmVoice', 'premise'] as const) text(a[key], key);
  if (a.theme !== undefined)
    check(a.theme === 'lantern' || a.theme === 'railway', 'theme', 'expected lantern or railway');
  if (a.gameMasterName !== undefined) {
    text(a.gameMasterName, 'gameMasterName', 64);
    check(a.gameMasterName === a.gameMasterName.trim() && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(a.gameMasterName),
      'gameMasterName', 'use a single line without surrounding whitespace');
  }
  const locations = index(a.locations, 'locations', 'id');
  const objects = index(a.objects, 'objects', 'id');
  check(!objects.has('parameters'), 'objects.parameters.id', 'reserved for action parameters');
  check(!a.world || !objects.has('world'), 'objects.world.id', 'reserved for world properties');
  check(!objects.has('player'), 'objects.player.id', 'reserved for player properties');
  const actions = new Map<string, Interaction>();
  list(a.interactions, 'interactions').forEach((entry, i) => {
    id(entry?.verb, 'interactions[' + i + '].verb');
    if (entry.targetId !== undefined) id(entry.targetId, 'interactions.' + entry.verb + '.targetId');
  });
  a.interactions.forEach((entry, i) => {
    const key = interactionRef(a, entry);
    check(!actions.has(key), 'interactions[' + i + '].verb', 'duplicate verb and target ' + key);
    actions.set(key, entry);
  });
  for (const location of locations.values()) {
    if (location.parentLocation === undefined) continue;
    const path = 'locations.' + location.id;
    const parent = locations.get(location.parentLocation);
    check(parent, path + '.parentLocation', 'unknown parent location' + reference(location.parentLocation));
    check(parent !== location, path + '.parentLocation', 'a location cannot be its own parent');
    check(parent.parentLocation === undefined, path + '.parentLocation', 'expected a top-level parent location');
    check(location.dark === undefined, path + '.dark', 'darkness is defined by the parent location');
  }
  function roomOf(place: string | undefined) {
    return place === undefined ? undefined : locations.get(place)?.parentLocation ?? place;
  }
  function objectAt(id: string, path: string) {
    const object = objects.get(id);
    check(object, path, 'unknown object ID' + reference(id) + '. Use an ID from objects');
    return object;
  }
  function freeStandingFixture(id: string, path: string) {
    const object = objectAt(id, path);
    check(
      !object.portable && !object.container && object.inside === undefined &&
        object.startingLocation !== undefined && locations.has(object.startingLocation) &&
        roomOf(object.startingLocation) === object.startingLocation,
      path,
      'expected a nonportable fixture in a top-level location without storage',
    );
    return object;
  }
  function portableItem(id: string, path: string) {
    const object = objectAt(id, path);
    check(
      object.portable,
      'objects.' + id + '.portable',
      path + ' requires a portable item. Set "portable" to true or change the rule',
    );
    return object;
  }
  function portableIds(ids: string[], path: string) {
    list(ids, path);
    check(ids.length > 0 && new Set(ids).size === ids.length, path, 'expected distinct portable object IDs');
    ids.forEach((id, i) => portableItem(id, path + '[' + i + ']'));
  }
  function declaredProperty(owner: PropertyDeclarations | undefined, ownerPath: string, key: string, path: string) {
    check(owner?.properties && Object.hasOwn(owner.properties, key), path,
      'declare "' + key + '" in ' + ownerPath + '.properties');
    return owner.properties[key];
  }
  function booleanProperty(owner: PropertyDeclarations, ownerPath: string, key: string, path: string) {
    check(typeof declaredProperty(owner, ownerPath, key, path) === 'boolean', path, 'expected a boolean property');
  }
  function propertyAt(key: string, path: string) {
    check(key !== 'player.carriedCount', path, 'player.carriedCount is a read-only condition');
    const parts = key.split('.');
    check(parts.length === 2 && isId(parts[0]), path, 'expected a property reference such as gate.open');
    propertyName(parts[1], path);
    const [owner, name] = parts;
    if (owner === 'world' && a.world) return declaredProperty(a.world, 'world', name, path);
    if (owner === 'player') return declaredProperty(a.player, 'player', name, path);
    const object = objects.get(owner);
    if (object) return declaredProperty(object, 'objects.' + owner, name, path);
    const location = locations.get(owner);
    if (location) return declaredProperty(location, 'locations.' + owner, name, path);
    check(false, path, 'unknown property owner' + reference(owner));
  }
  function checkPropertyDeclarations(owner: PropertyDeclarations & { id?: string }, path: string) {
    if (!('properties' in owner)) return;
    const here = path + '.properties';
    check(Object.hasOwn(owner, 'properties'), here, 'expected own property declarations');
    const properties = record(owner.properties, here);
    const prototype = Object.getPrototypeOf(properties);
    check(prototype === Object.prototype || prototype === null, here, 'expected own property declarations');
    for (const key of Object.getOwnPropertyNames(properties)) {
      propertyName(key, here + '.' + key);
      check(path !== 'player' || key !== 'carriedCount', here + '.' + key, 'reserved for the direct inventory count');
      check(owner.id !== 'system' || !isStepFlag('system.' + key), here + '.' + key, 'reserved for a read-only step condition');
      const declaration = Object.getOwnPropertyDescriptor(properties, key);
      check(declaration?.enumerable, here + '.' + key, 'expected an enumerable property');
      const value = declaration.value;
      const field = here + '.' + key;
      if (typeof value === 'number') integer(value, field);
      else if (value && typeof value === 'object') {
        fields(value, field, 'initial min max threshold label');
        if (value.min !== undefined) integer(value.min, field + '.min');
        if (value.max !== undefined) {
          integer(value.max, field + '.max');
          check(value.max > (value.min ?? 0), field + '.max', 'expected a maximum greater than the minimum');
        }
        bounded(value.initial, field + '.initial', value);
        if (value.threshold !== undefined) {
          bounded(value.threshold, field + '.threshold', value);
          check(value.threshold > 0, field + '.threshold', 'expected a positive threshold');
        }
        if (value.label !== undefined) {
          text(value.label, field + '.label', 40);
          check(value.max !== undefined, field + '.max', 'a public gauge needs a maximum');
        }
      } else check(typeof value === 'boolean', field, 'expected a boolean such as false or a nonnegative integer such as 0, without quotes');
    }
  }
  if (a.world !== undefined) {
    fields(a.world, 'world', 'properties onTurnStart onTurnStepEnd onTurnEnd onPropertyChange lists onStepResolved onMoveAttempt');
    checkPropertyDeclarations(a.world, 'world');
  }
  if (a.player !== undefined) {
    fields(a.player, 'player', 'description properties status canSeeInDarkIf onTurnStart onTurnStepEnd onTurnEnd onPropertyChange');
    if (a.player.description !== undefined) text(a.player.description, 'player.description');
    checkPropertyDeclarations(a.player, 'player');
  }
  for (const location of locations.values()) {
    if (!('properties' in location)) continue;
    const path = 'locations.' + location.id;
    check(location.id !== 'player' && (!a.world || location.id !== 'world') && location.id !== 'parameters', path + '.id', 'reserved property owner ID');
    check(!objects.has(location.id), path + '.id', 'location properties require an ID distinct from every object');
    checkPropertyDeclarations(location, path);
  }
  // Check object declarations before scenery or other rules rely on these facts.
  for (const obj of objects.values()) {
    const path = 'objects.' + obj.id;
    check(!('initialDescription' in obj), path + '.initialDescription', 'use descriptions with an if condition and text');
    for (const old of ['clue', 'fact'])
      check(!(old in obj), path + '.' + old, 'use discovery with text' + (old === 'clue' ? ' and verbatim: true' : ''));
    check(!('switch' in obj), path + '.switch', 'use properties with a named Boolean, such as {"open":false}');
    fields(
      obj,
      path,
      'id name aliases startingLocation initiallyHidden inside container portable properties onTurnStart onTurnStepEnd onTurnEnd onPropertyChange givesLightIf touch inventoryDescription take drop descriptions examination status cue discovery gmNarrationGuidance',
    );
    if (obj.discovery !== undefined) {
      const here = path + '.discovery';
      const entries = list(obj.discovery, here);
      check(entries.length > 0, here, 'expected at least one discovery');
      let quoted = false;
      entries.forEach((entry, i) => {
        const key = `${here}[${i}]`;
        fields(entry, key, 'text verbatim');
        discoveryText(entry, key);
        if (entry.verbatim) {
          check(!quoted, key + '.verbatim', 'combine exact wording into one quotation per object');
          quoted = true;
        }
      });
    }
    check(!['here', 'unknown'].includes(obj.id), path + '.id', 'reserved destination');
    checkPropertyDeclarations(obj, path);
    check(obj.portable === undefined || typeof obj.portable === 'boolean', path + '.portable', 'expected boolean');
    if (obj.initiallyHidden !== undefined) {
      check(obj.initiallyHidden === true, path + '.initiallyHidden', 'use true or omit initiallyHidden');
      freeStandingFixture(obj.id, path + '.initiallyHidden');
    }
    if (obj.take !== undefined) portableItem(obj.id, path + '.take');
  }
  const movedObjects = new Set<string>();
  const scenery: { id: string; path: string }[] = [];
  // Only an explicit offstage source or a resolved fixture move can supply a missing placement.
  const offstageItems = new Set<string>();
  const resolvedFixtures = new Set<string>();
  const automaticDeposits = new Set<string>();
  const discoveries = new Set([
    ...a.objects.filter((o) => o.discovery).map((o) => o.id),
    ...a.interactions.filter((i) => i.effect?.type === 'discover').map((i) => discoveryKey(interactionRef(a, i))),
  ]);
  check(locations.has(a.startingLocation), 'startingLocation', 'unknown location' + reference(a.startingLocation));
  if (a.startingInventory !== undefined) portableIds(a.startingInventory, 'startingInventory');
  const held = new Set(a.startingInventory);
  function canContain(item: string, container: string) {
    const target = objects.get(container);
    if (!target?.container || (target.container.accepts && !target.container.accepts.includes(item))) return false;
    const object = objects.get(item);
    if (object?.container) return false;
    return object?.inside === container || object?.take?.into === container ||
      automaticDeposits.has(item + ':' + container) || acceptsDeposits(a, target) ||
      a.interactions.some(i => depositsInto(i, container, item));
  }
  const clueChecks: { clue: string; path: string }[] = [];
  const initialChecks: { item: AdventureObject; path: string }[] = [];
  const placements: { item: string; container: string; path: string }[] = [];
  type ConditionScope = { writer?: Interaction | string; action?: Interaction; visibility?: boolean };
  function condition(c: Condition, path: string, { writer, action, visibility }: ConditionScope) {
    const entry = record(c, path);
    const keys = Object.keys(entry);
    const direct = 'write a property check such as {"gate.open":false}';
    for (const old of ['switched', 'is']) check(!Object.hasOwn(entry, old), path + '.' + old, direct);
    check(!Object.hasOwn(entry, 'held'), path + '.held', 'use carrying with a portable object ID');
    for (const old of ['lost', 'notLost'])
      check(!Object.hasOwn(entry, old), path + '.' + old, 'use offstage or notOffstage with a portable object ID');
    check(!Object.hasOwn(entry, 'not'), path + '.not', 'use a negative test such as notCarrying or ' + direct);
    const one = 'expected one test. Put multiple tests in separate list entries such as [{"carrying":"key"},{"gate.open":true}]';
    if (keys.includes('item')) {
      fields(c, path, 'item inside notInside');
      check(keys.length === 2, path, one + '. Pair item with either inside or notInside');
    } else {
      check(keys.length === 1, path, one);
      const [key] = keys;
      check(!['partial', 'notPartial', 'complete', 'notComplete', 'justCompleted'].includes(key), path + '.' + key,
        'use an integer comparison such as {"bell.ringCount":{">=":2}}');
      check(key.includes('.') || Object.hasOwn(predicates, key), path + '.' + key, 'unknown field');
    }
    if (isParameterTest(c)) {
      const [[key, value]] = Object.entries(c);
      const here = path + '.' + key;
      check(action, here, 'parameters are only available in interaction blockers and onSuccess');
      return checkParameterTest(parameterAt(action, key, here), value, here, objects);
    }
    const test = readCondition(c);
    const here = path + '.' + test.field;
    const { id } = test;
    switch (test.kind) {
      case 'property': {
        const property = id === 'player.carriedCount' ? 0 : propertyAt(id, here);
        const value = test.expected;
        if (value && typeof value === 'object' && Object.hasOwn(value, 'becomes') && 'becomes' in value) {
          fields(value, here, 'becomes');
          const field = here + '.becomes';
          check(id !== 'player.carriedCount', field, 'use a direct comparison for the current inventory count');
          if (typeof writer === 'string') check(id.startsWith(writer + '.'), field, 'watch a property on ' + writer);
          else check(writer && writes(writer, id), field, 'becomes requires a local onPropertyChange or a property written by this action in onSuccess');
          if (typeof property === 'boolean') check(typeof value.becomes === 'boolean', field, 'expected a boolean');
          else bounded(value.becomes, field, property);
        } else if (typeof property === 'boolean') {
          check(typeof value === 'boolean', here, 'expected a boolean such as false without quotes');
        } else if (typeof value === 'number') integer(value, here);
        else {
          fields(value, here, comparisons.join(' '));
          const entries: [string, unknown][] = Object.entries(value);
          check(entries.length === 1, here, 'expected exactly one numeric comparison');
          const [[op, operand]] = entries;
          if (op === 'crosses') check(writer && typeof writer !== 'string' && writes(writer, id), here + '.crosses',
            'crosses requires an integer written by this action and is only valid in onSuccess');
          if (operand === 'threshold' || operand === 'max')
            check(typeof property === 'object' && property[operand] !== undefined, here + '.' + op,
              'declare a ' + operand + ' on ' + id);
          else integer(operand, here + '.' + op);
        }
        break;
      }
      case 'inside':
        portableItem(test.item, path + '.item');
        objectAt(id, here);
        check(id !== test.item, here, 'cannot be inside itself');
        placements.push({ item: test.item, container: id, path });
        break;
      case 'offstage':
      case 'carrying': portableItem(id, here); break;
      case 'unmoved':
        initialChecks.push({ item: portableItem(id, here), path: here });
        break;
      case 'at': check(locations.has(id), here, 'unknown location' + reference(id)); break;
      case 'reachable':
        check(!visibility, here, 'light and sight must not depend on visibility through reachable or notReachable');
        objectAt(id, here);
        break;
      case 'known': clueChecks.push({ clue: id, path: here }); break;
    }
  }
  function conditions(entries: Conditions, path: string, scope: ConditionScope = {}) {
    const checks = conditionList(entries);
    checks.forEach((clause, i) => {
      const here = Array.isArray(entries) ? `${path}[${i}]` : path;
      record(clause, here);
      if (!('anyOf' in clause)) return condition(clause, here, scope);
      fields(clause, here, 'anyOf');
      const field = here + '.anyOf';
      const arms = list(clause.anyOf, field);
      check(arms.length >= 2, field, 'expected at least two alternative tests');
      arms.forEach((arm, j) => condition(arm, `${field}[${j}]`, scope));
    });
    return checks;
  }
  function blockers(entries: InteractionBlocker[], path: string, action?: Interaction) {
    const target = action?.targetId;
    list(entries, path).forEach((rule, i) => {
      const here = `${path}[${i}]`;
      fields(rule, here, action ? 'if text effect failureEvent' : 'if text effect');
      if (rule.failureEvent !== undefined) text(rule.failureEvent, here + '.failureEvent');
      check(conditions(rule.if, here + '.if', { action }).length > 0, here + '.if', 'expected at least one condition');
      text(rule.text, here + '.text');
      if (target && isRemoteBlocker(rule, target)) {
        check(i === 0, here, 'put the unreachable target refusal first');
        check(rule.failureEvent === undefined, here + '.failureEvent', 'a remote refusal cannot cause an event');
        check(rule.effect === undefined, here + '.effect', 'a remote refusal cannot change a property');
      }
      if (rule.effect !== undefined) checkRuleEffect(rule.effect, here + '.effect');
    });
  }
  function detail(entry: LocationDetail, path: string, location?: string) {
    fields(entry, path, location ? 'if text about' : 'if text');
    if (entry.about !== undefined) {
      const object = objectAt(entry.about, path + '.about');
      const parent = location ? locations.get(location)?.parentLocation : undefined;
      scenery.push({ id: object.id, path: path + '.about' });
      check(
        !object.portable && object.startingLocation !== undefined &&
          (object.startingLocation === location || object.startingLocation === parent),
        path + '.about',
        'expected a fixed object in this location or its parent',
      );
    }
    text(entry.text, path + '.text');
    if (entry.if !== undefined) conditions(entry.if, path + '.if');
  }
  function details(entries: LocationDetail[], path: string, location?: string) {
    list(entries, path).forEach((entry, i) => detail(entry, `${path}[${i}]`, location));
  }
  if (a.encounter !== undefined) {
    const e = a.encounter;
    fields(e, 'encounter', 'objectId noisy arrival alert noise wait');
    const threat = freeStandingFixture(e.objectId, 'encounter.objectId');
    check(threat.startingLocation !== roomOf(a.startingLocation), 'encounter.objectId',
      'expected an encounter object beyond the starting room');
    const noise = conditions(e.noisy, 'encounter.noisy');
    check(
      noise.some(clause => alternatives(clause).every(c => Object.hasOwn(c, 'carrying'))),
      'encounter.noisy',
      'expected a carried item',
    );
    for (const key of ['arrival', 'noise'] as const) validateWarning(e[key], 'encounter.' + key);
    for (const key of ['alert', 'wait'] as const) text(e[key], 'encounter.' + key);
  }
  if (a.scoring !== undefined) {
    fields(a.scoring, 'scoring', 'property ranks');
    const { property, ranks } = a.scoring;
    text(property, 'scoring.property');
    const source = propertyAt(property, 'scoring.property');
    check(typeof source !== 'boolean', 'scoring.property', 'expected an integer property');
    check(!a.interactions.some(action => action.verb === 'score'), 'scoring', 'SCORE is a game control in a scored adventure');
    if (ranks !== undefined) {
      check(list(ranks, 'scoring.ranks').length, 'scoring.ranks', 'expected at least one rank');
      ranks.forEach((rank, i) => {
        const path = 'scoring.ranks[' + i + ']';
        fields(rank, path, 'min title');
        bounded(rank.min, path + '.min', source);
        check(!i || rank.min > ranks[i - 1].min, path + '.min', 'expected strictly increasing minimum scores');
        text(rank.title, path + '.title', 80);
      });
    }
  }
  // Only a guaranteed ending can take the place of an interaction's effect.
  const finalActions = new Set<string>();
  if (a.endings !== undefined) {
    list(a.endings, 'endings').forEach((ending, i) => {
      const path = 'endings[' + i + ']';
      fields(ending, path, 'outcome if after text points');
      check(['win', 'lose', 'quit'].includes(ending.outcome), path + '.outcome', 'expected win, lose or quit');
      text(ending.text, path + '.text');
      if (ending.points !== undefined) {
        check(!a.scoring, path + '.points', 'use either scoring or fixed ending points');
        check(ending.outcome === 'win' && Number.isSafeInteger(ending.points) && ending.points > 0,
          path + '.points', 'expected positive points on a win');
      }
      check(ending.if !== undefined || ending.after !== undefined, path, 'expected if or after');
      if (ending.if !== undefined)
        check(conditions(ending.if, path + '.if').length, path + '.if', 'expected at least one condition');
      if (ending.after === undefined) return;
      if (ending.after === caught) {
        check(a.encounter, path + '.after', 'capture requires an encounter');
        check(ending.outcome === 'lose' && ending.if === undefined, path, 'capture requires an unconditional loss');
      } else {
        check(actions.has(ending.after), path + '.after', 'unknown interaction' + reference(ending.after));
      }
      check(!finalActions.has(ending.after), path + '.after', 'an earlier unconditional ending already matches this event');
      if (ending.if === undefined) finalActions.add(ending.after);
    });
  }
  if (a.encounter) check(finalActions.has(caught), 'endings', 'expected a loss after encounter:caught');
  function guard(value: Conditions, path: string) {
    check(conditions(value, path).length, path, 'expected at least one condition');
  }
  index(a.objectives, 'objectives', 'id');
  check(a.objectives.length <= 9, 'objectives', 'expected one main objective and up to eight optional ones');
  let main = 0;
  a.objectives.forEach((goal, i) => {
    const path = 'objectives[' + i + ']';
    if (goal.gmSolution !== undefined) {
      const key = path + '.gmSolution';
      const steps = list(goal.gmSolution, key);
      check(steps.length > 0 && steps.length <= 16, key, 'expected 1 to 16 solution steps');
      steps.forEach((step, j) => text(step, key + '[' + j + ']', 300));
    }
    if (goal.optional === true) {
      fields(goal, path, 'id text gmSolution optional visibleIf revealIf completedIf');
      text(goal.text, path + '.text', 200);
      check(goal.visibleIf === undefined || goal.revealIf === undefined, path, 'choose either visibleIf or revealIf');
      if (goal.visibleIf !== undefined) guard(goal.visibleIf, path + '.visibleIf');
      if (goal.revealIf !== undefined) guard(goal.revealIf, path + '.revealIf');
      guard(goal.completedIf, path + '.completedIf');
    } else {
      main++;
      fields(goal, path, 'id text gmSolution won');
      text(goal.text, path + '.text');
      if (goal.won !== undefined) text(goal.won, path + '.won');
    }
  });
  check(main === 1, 'objectives', 'expected exactly one main objective without optional');
  const phaseWriters = {
    onTurnStart: new Map<string, string>(),
    onTurnStepEnd: new Map<string, string>(),
    onTurnEnd: new Map<string, string>(),
  };
  function registerWriter(phase: keyof typeof phaseWriters, key: string, owner: string, path: string, firstMatch = false) {
    const writers = phaseWriters[phase];
    const prior = writers.get(key);
    const timing = { onTurnStepEnd: 'step', onTurnStart: 'turn start', onTurnEnd: 'turn end' }[phase];
    check(prior === undefined || (firstMatch && prior === owner), path,
      'duplicate ' + timing + ' writer for ' + key + ' in ' + prior);
    writers.set(key, owner);
  }

  const registerTransfer = worldTransfers();
  function checkTransfer(move: AutoMove | Batch, path: string, write: (key: string, path: string) => void) {
    if (move.type === 'moveObject') fields(move, path, 'type objectId from to');
    const ids = move.type === 'moveObjects' ? checkBatch(move, path, guard, a.objects, checkLocation) : [move.objectId];
    ids.forEach((item, i) => {
      const here = path + (move.type === 'moveObject' ? '.objectId' : move.all ? '.all' : '.objectIds[' + i + ']');
      portableItem(item, here);
      checkItemMove(move, path, item);
      if ('inside' in move.to) automaticDeposits.add(item + ':' + move.to.inside);
      write(item, here);
    });
  }

  function checkAutomatic(rule: WorldStepRule, path: string) {
    const written = new Set<string>();
    function write(key: string, field: string, move?: AutoMove | Batch) {
      check(!written.has(key), field, 'duplicate write in one rule for ' + key);
      written.add(key);
      if (move) registerTransfer(key, move.from, field);
      else registerWriter('onTurnStepEnd', key, 'world', field);
    }
    check(rule.effect === undefined || rule.effects === undefined, path, 'choose effect or effects');
    check(rule.effect?.type !== 'movePlayer', path + '.effect.type', 'use movePlayer as a single effect');
    const changes = rule.effects !== undefined ? list(rule.effects, path + '.effects')
      : rule.effect === undefined ? [] : [rule.effect];
    if (rule.effects !== undefined) check(changes.length, path + '.effects', 'expected at least one effect');
    check(changes.length, path, 'expected effect or effects');
    changes.forEach((change, i) => {
      const here = path + (rule.effects === undefined ? '.effect' : '.effects[' + i + ']');
      record(change, here);
      if (change.type === 'moveObject' || change.type === 'moveObjects')
        checkTransfer(change, here, (key, field) => write(key, field, change));
      else {
        checkRuleEffect(change, here, { ...a.world, id: 'world' });
        write(propertyPath('world', change.property), here + '.property');
      }
    });
  }

  function checkTiming(location: World & { id: string }, path: string) {
    for (const phase of timingPhases) {
      const entries: WorldStepRule[] | undefined = location[phase];
      if (entries === undefined) continue;
      const field = path + '.' + phase;
      const rules = list(entries, field);
      check(rules.length > 0, field, 'expected at least one rule');
      rules.forEach((rule, i) => {
        const here = field + '[' + i + ']';
        const worldStep = phase === 'onTurnStepEnd' && !('routes' in location);
        fields(rule, here, 'if effect text gmNarrationGuidance' +
          (phase === 'onTurnStepEnd' ? ' interrupt' : '') + (worldStep ? ' effects' : ''));
        validateNarrationGuidance(rule, here);
        if (rule.if !== undefined) guard(rule.if, here + '.if');
        if (rule.effect?.type === 'movePlayer') {
          check(rule.effects === undefined, here, 'use movePlayer as a single effect');
          check(phase === 'onTurnStepEnd', here + '.effect.type', 'movement requires onTurnStepEnd');
          checkPlayerMove(rule.effect, here + '.effect', true);
          check(!('routes' in location) || rule.effect.to !== location.id, here + '.effect.to', 'expected a different destination');
        } else if (worldStep) checkAutomatic(rule, here);
        else {
          record(rule.effect, here + '.effect');
          check(rule.effect && rule.effect.type !== 'moveObject' && rule.effect.type !== 'moveObjects', here + '.effect.type',
            'automatic transfers require world.onTurnStepEnd or world.onStepResolved');
          checkRuleEffect(rule.effect, here + '.effect', location);
          registerWriter(phase, propertyPath(location.id, rule.effect.property), path, here + '.effect.property', 'routes' in location);
        }
        if (rule.effect?.type === 'movePlayer' || rule.text !== undefined ||
            rule.interrupt !== undefined || rule.gmNarrationGuidance !== undefined)
          validateWarning({ text: rule.text!, interrupt: rule.interrupt }, here);
      });
    }
  }

  if (a.world) {
    checkTiming({ ...a.world, id: 'world' }, 'world');
    checkPropertyChanges(a.world, 'world', 'world');
  }
  for (const location of locations.values()) {
    const path = 'locations.' + location.id;
    fields(location, path, 'id name parentLocation parentObjects dropsTo description dark details exitDescription afterWin properties onPropertyChange onEnter onTurnStart onTurnStepEnd onTurnEnd routes gmNarrationGuidance');
    if (location.parentObjects !== undefined)
      check(location.parentLocation && location.parentObjects === 'visibleOnly', path + '.parentObjects', 'expected visibleOnly on a sublocation');
    if (location.dropsTo !== undefined)
      check(location.parentLocation && location.dropsTo === location.parentLocation, path + '.dropsTo', 'expected the parent location ID');
    validateNarrationGuidance(location, path);
    if (location.dark !== undefined) text(location.dark, path + '.dark');
    text(location.name, path + '.name');
    text(location.description, path + '.description');
    for (const key of ['exitDescription', 'afterWin'] as const)
      if (location[key] !== undefined) text(location[key], path + '.' + key);
    if (location.details !== undefined) details(location.details, path + '.details', location.id);
    checkTiming(location, path);
    if (location.onEnter !== undefined) {
      const field = path + '.onEnter';
      const rules = list(location.onEnter, field);
      check(rules.length > 0, field, 'expected at least one rule');
      rules.forEach((rule, i) => {
        const here = field + '[' + i + ']';
        fields(rule, here, 'if effect text interrupt');
        if (rule.if !== undefined)
          check(conditions(rule.if, here + '.if').length, here + '.if', 'expected at least one condition');
        checkRuleEffect(rule.effect, here + '.effect');
        validateWarning({ text: rule.text, interrupt: rule.interrupt }, here);
      });
    }
    if (location.onPropertyChange !== undefined) {
      check(location.properties, path + '.onPropertyChange', 'declare the watched properties in ' + path + '.properties');
      checkPropertyChanges(location, location.id, path);
    }
    for (const exit of index(location.routes, path + '.routes', 'id').values()) {
      const here = path + '.routes.' + exit.id;
      check(!('if' in exit), here + '.if', 'use visibleIf for route visibility or blockers for a blocked route');
      fields(exit, here, 'id to label aliases visibleIf blockers gmNarrationGuidance');
      validateNarrationGuidance(exit, here);
      if (exit.blockers !== undefined) blockers(exit.blockers, here + '.blockers');
      if (exit.visibleIf !== undefined) conditions(exit.visibleIf, here + '.visibleIf');
      check(locations.has(exit.to), here + '.to', 'unknown destination' + reference(exit.to));
      aliases(exit, here);
      text(exit.label, here + '.label');
    }
  }
  for (const location of locations.values()) {
    if (location.parentLocation === undefined) continue;
    const parent = locations.get(location.parentLocation)!;
    const inherited = new Set(parent.routes.filter(exit => exit.to !== location.id).map(exit => exit.id));
    for (const exit of location.routes)
      check(!inherited.has(exit.id), 'locations.' + location.id + '.routes.' + exit.id + '.id',
        'duplicate inherited route ID from ' + parent.id);
  }
  function checkOwnerTiming(owner: PropertyOwner, ownerId: string, path: string) {
    for (const phase of timingPhases) {
      const entries = owner[phase];
      if (entries === undefined) continue;
      const field = path + '.' + phase;
      const rules = list(entries, field);
      check(rules.length, field, 'expected at least one rule');
      rules.forEach((rule, i) => {
        const here = field + '[' + i + ']';
        fields(rule, here, 'if effect');
        if (rule.if !== undefined)
          check(conditions(rule.if, here + '.if').length, here + '.if', 'expected at least one condition');
        checkAdjustment(ownerId, rule.effect, here + '.effect', 'step');
        registerWriter(phase, propertyPath(ownerId, rule.effect.property), path, here + '.effect.property');
      });
    }
  }
  function checkPropertyChanges(owner: PropertyDeclarations, ownerId: string, path: string) {
    if (owner.onPropertyChange !== undefined) {
      const triggers = new Set<string>();
      const writers = new Map<string, Map<string, Value>[]>();
      const rules = list(owner.onPropertyChange, path + '.onPropertyChange');
      check(rules.length, path + '.onPropertyChange', 'expected at least one change rule');
      rules.forEach((rule, i) => {
        const here = path + '.onPropertyChange[' + i + ']';
        fields(rule, here, 'if text interrupt effect');
        const tests = conditions(rule.if, here + '.if', { writer: ownerId })
          .map(clause => alternatives(clause).map(readCondition));
        check(tests.some(arms => arms.every(test => test.kind === 'property' &&
          typeof test.expected === 'object' && 'becomes' in test.expected)),
          here + '.if', 'require a change such as {"gate.open":{"becomes":true}}');
        const watched = new Set<string>();
        const exact = new Map<string, Value>();
        for (const arms of tests) {
          for (const test of arms) {
            if (test.kind !== 'property') continue;
            const { id, expected } = test;
            if (typeof expected !== 'object') {
              if (arms.length === 1) exact.set(id, expected);
            } else if ('becomes' in expected) {
              watched.add(id);
              if (arms.length === 1) exact.set(id, expected.becomes);
            }
          }
        }
        const clauses = tests.map(arms => JSON.stringify([...new Set(arms.map(t => JSON.stringify(t)))].sort()));
        const trigger = JSON.stringify([...new Set(clauses)].sort());
        check(!triggers.has(trigger), here + '.if', 'duplicate change trigger');
        triggers.add(trigger);
        if (rule.text !== undefined) text(rule.text, here + '.text');
        if (rule.interrupt !== undefined)
          check(typeof rule.interrupt === 'boolean' && rule.text !== undefined, here + '.interrupt',
            'expected a boolean and a message in text');
        const effect = rule.effect;
        check(rule.text !== undefined || effect !== undefined, here, 'expected text or a Boolean set effect');
        if (effect !== undefined) {
          const base = here + '.effect';
          fields(effect, base, 'type property value');
          check(effect.type === 'set', base + '.type', 'expected set');
          propertyName(effect.property, base + '.property');
          booleanProperty(owner, path, effect.property, base + '.property');
          check(!watched.has(ownerId + '.' + effect.property), base + '.property', 'cannot set the watched property');
          checkLiteralValue(effect.value, false, base + '.value');
          // Only conflicting exact requirements prove two writers cannot run together.
          const others = writers.get(effect.property) ?? [];
          for (const other of others) {
            check([...exact].some(([k, v]) => other.has(k) && other.get(k) !== v), base + '.property',
              'another rule can set this Boolean in the same step');
          }
          others.push(exact);
          writers.set(effect.property, others);
        }
      });
    }
  }
  if (a.player !== undefined) {
    checkOwnerTiming(a.player, 'player', 'player');
    checkPropertyChanges(a.player, 'player', 'player');
    if (a.player.canSeeInDarkIf !== undefined)
      conditions(a.player.canSeeInDarkIf, 'player.canSeeInDarkIf', { visibility: true });
    if (a.player.status !== undefined) details(a.player.status, 'player.status');
  }
  for (const obj of objects.values()) {
    const path = 'objects.' + obj.id;
    validateNarrationGuidance(obj, path);
    checkOwnerTiming(obj, obj.id, path);
    checkPropertyChanges(obj, obj.id, path);
    if (obj.givesLightIf !== undefined) conditions(obj.givesLightIf, path + '.givesLightIf', { visibility: true });
    if (obj.take !== undefined) {
      fields(obj.take, path + '.take', 'into blockers');
      check(obj.take.into !== undefined || obj.take.blockers !== undefined, path + '.take', 'expected into or blockers');
      if (obj.take.blockers !== undefined) blockers(obj.take.blockers, path + '.take.blockers');
      if (obj.take.into !== undefined) {
        const key = path + '.take.into';
        const holder = objectAt(obj.take.into, key);
        check(!obj.container, key, 'containers cannot be nested');
        check(holder.portable && holder.container && holder.container.access !== 'never' &&
          holder.container.access !== 'depositOnly', key, 'expected a portable container that allows retrieval');
        const accepts = holder.container.accepts;
        if (Array.isArray(accepts)) check(accepts.includes(obj.id), key, 'item not accepted by ' + holder.id);
      }
    }
    if (obj.drop !== undefined) {
      fields(obj.drop, path + '.drop', 'blockers');
      check(obj.portable && !obj.take?.into, path + '.drop', 'expected a directly portable object');
      blockers(obj.drop.blockers, path + '.drop.blockers');
      check(obj.drop.blockers.length, path + '.drop.blockers', 'expected at least one blocker');
    }
    if (held.has(obj.id))
      check(obj.startingLocation === undefined && obj.inside === undefined && !obj.take?.into,
        path, 'startingInventory requires a directly held object without another placement or required carrier');
    if (obj.startingLocation !== undefined)
      check(locations.has(obj.startingLocation), path + '.startingLocation',
        'unknown initial placement' + reference(obj.startingLocation));
    if (obj.inside !== undefined) {
      const parent = objects.get(obj.inside);
      check(
        parent?.container && (parent.startingLocation !== undefined || held.has(parent.id)) && parent.inside === undefined,
        path + '.inside',
        'expected a container at a location or in startingInventory' + reference(obj.inside),
      );
      portableItem(obj.id, path + '.inside');
    }
    if (obj.container !== undefined) {
      const here = path + '.container';
      fields(obj.container, here, 'reveal access capacity accepts onSuccess');
      const { access, reveal, capacity, accepts, onSuccess } = obj.container;
      check(obj.inside === undefined, here, 'containers cannot be nested');
      if (access === 'depositOnly' || access === 'always') {
        check(obj.properties?.open === undefined, path + '.properties.open', access + ' containers have no lid');
        check(reveal === undefined, here + '.reveal', 'omit reveal for ' + access + ' containers');
      } else {
        check(access === undefined || access === 'open' || access === 'never', here + '.access',
          'expected open, always, never or depositOnly');
        booleanProperty(obj, path, 'open', path + '.properties.open');
        check(reveal === undefined || reveal === 'open' || reveal === 'always', here + '.reveal', 'expected open or always');
      }
      if (onSuccess !== undefined) text(onSuccess, here + '.onSuccess');
      if (accepts !== undefined) {
        portableIds(accepts, here + '.accepts');
        accepts.forEach((id, index) =>
          check(!objects.get(id)?.container, here + '.accepts[' + index + ']', 'containers cannot be nested'));
      }
      const initial = a.objects.filter(item => item.inside === obj.id);
      if (capacity !== undefined) {
        check(Number.isSafeInteger(capacity) && capacity > 0, here + '.capacity', 'expected a positive safe integer');
        check(initial.length <= capacity, here + '.capacity', 'initial contents exceed capacity');
      }
      for (const item of initial)
        check(!accepts || accepts.includes(item.id), 'objects.' + item.id + '.inside', 'item not accepted by ' + obj.id);
    }
    aliases(obj, path);
    text(obj.name, path + '.name');
    text(obj.examination, path + '.examination');
    if (obj.touch !== undefined) text(obj.touch, path + '.touch');
    if (obj.descriptions !== undefined) {
      const here = path + '.descriptions';
      details(obj.descriptions, here);
      check(obj.descriptions.length, here, 'expected at least one description');
      obj.descriptions.slice(0, -1).forEach((line, i) =>
        check(line.if && conditionList(line.if).length, here + '[' + i + ']', 'put the unconditional description last'));
    }
    for (const key of ['status', 'inventoryDescription'] as const)
      if (obj[key] !== undefined) details(obj[key], path + '.' + key);
    if (obj.cue !== undefined) detail(obj.cue, path + '.cue');
  }
  function checkWrite(action: Interaction, target: AdventureObject | undefined, change: Assignment, path: string) {
    const field = path + '.property';
    const name = change.property;
    const owner = typeof name === 'string' && name.includes('.') ? name.split('.')[0] : undefined;
    let property: Property;
    if (owner !== undefined && (owner === 'player' || (owner === 'world' && a.world) || (locations.has(owner) && !objects.has(owner))))
      property = propertyAt(name, field);
    else {
      propertyName(name, field);
      check(target, 'interactions.' + action.verb + '.targetId', 'required object ID for a local property. Otherwise qualify the property, e.g. player.ready');
      property = declaredProperty(target, 'objects.' + target.id, name, field);
    }
    if (change.valueFrom !== undefined) {
      const here = path + '.valueFrom';
      check(change.value === undefined, here, 'use exactly one of value and valueFrom');
      text(change.valueFrom, here);
      const p = parameterAt(action, change.valueFrom, here);
      check(p.type === (typeof property === 'boolean' ? 'boolean' : 'integer'), here, 'parameter type does not match this property');
      if (typeof property === 'object') {
        bounded(p.min ?? 0, here, property);
        bounded(p.max ?? Number.MAX_SAFE_INTEGER, here, property);
      }
      return;
    }
    checkLiteralValue(change.value, property, path + '.value');
  }

  function checkLiteralValue(value: unknown, property: Property, path: string) {
    if (value && typeof value === 'object') {
      fields(value, path, 'rnd brnd');
      check(Object.keys(value).length === 1, path, 'expected one random assignment');
      if ('brnd' in value) {
        check(typeof property === 'boolean', path, 'brnd requires a Boolean property');
        integer(value.brnd, path + '.brnd');
        check(value.brnd <= 100, path + '.brnd', 'expected a percentage from 0 to 100');
      } else {
        check(typeof property !== 'boolean', path, 'rnd requires an integer property');
        const field = path + '.rnd';
        check('rnd' in value && Array.isArray(value.rnd) && value.rnd.length === 2, field, 'expected [minimum, maximum]');
        bounded(value.rnd[0], field + '[0]', property);
        bounded(value.rnd[1], field + '[1]', property);
        check(value.rnd[0] <= value.rnd[1], field, 'minimum exceeds maximum');
      }
      usesRandom = true;
      return;
    }
    if (typeof property === 'boolean') check(typeof value === 'boolean', path, 'expected boolean');
    else bounded(value, path, property);
  }

  function checkAdjustment(
    ownerId: string | undefined,
    effect: Adjustment,
    path: string,
    use: 'single' | 'group' | 'step' | 'rule',
  ) {
    fields(effect, path, 'type property amount');
    const { type, amount } = effect;
    check(type === 'increment' || type === 'decrement', path + '.type', 'expected increment or decrement');
    const field = path + '.property';
    if (use === 'step') propertyName(effect.property, field);
    else text(effect.property, field);
    const property = propertyAt(ownerId === undefined ? effect.property : propertyPath(ownerId, effect.property), field);
    check(typeof property !== 'boolean', field, type + ' requires an integer property');
    if (use === 'rule') check(typeof amount === 'number', path + '.amount', 'expected an explicit numeric amount');
    if (type === 'increment') {
      if (amount === undefined) {
        check(use === 'single', path + '.amount', 'expected a fixed increment amount');
        return;
      }
      check(typeof property === 'object' && property.max !== undefined, field,
        'declare a maximum for a fixed increment');
      if (amount === 'max') return;
    }
    if (amount !== undefined)
      check(typeof amount === 'number' && Number.isSafeInteger(amount) && amount > 0, path + '.amount',
        'expected a positive safe integer');
  }

  function checkRuleEffect(effect: RuleEffect, path: string, location?: World & { id: string }) {
    record(effect, path);
    const field = path + '.property';
    if (location && typeof effect.property === 'string' && !effect.property.includes('.')) {
      propertyName(effect.property, field);
      declaredProperty(location, 'routes' in location ? 'locations.' + location.id : 'world', effect.property, field);
    }
    if (effect.type === 'set') {
      fields(effect, path, 'type property value');
      text(effect.property, field);
      const property = propertyAt(location ? propertyPath(location.id, effect.property) : effect.property, field);
      checkLiteralValue(effect.value, property, path + '.value');
    } else {
      check(effect.type === 'increment' || effect.type === 'decrement', path + '.type',
        'expected set, increment or decrement');
      checkAdjustment(location?.id, effect, path, 'rule');
    }
  }

  function checkLocation(place: string, path: string) {
    check(locations.has(place), path, 'unknown destination' + reference(place));
    check(roomOf(place) === place, path, 'expected a top-level destination');
  }

  function checkPlayerMove(effect: Extract<Movement, { type: 'movePlayer' }> & { overrideRequestedMove?: boolean }, path: string, automatic = false) {
    fields(effect, path, automatic ? 'type to overrideRequestedMove' : 'type to');
    if (effect.overrideRequestedMove !== undefined)
      check(typeof effect.overrideRequestedMove === 'boolean', path + '.overrideRequestedMove', 'expected a boolean');
    checkLocation(effect.to, path + '.to');
    return 'player';
  }

  function checkItemMove(move: ObjectMove | AutoMove | Batch, path: string, item?: string, action?: Interaction) {
    // Batch sources are checked as a set. Only interactions may omit a source.
    const from = move.type === 'moveObject' && (!action || move.from !== undefined)
      ? checkPlacement(move.from, path + '.from', 'from', item, action) : undefined;
    const to = checkPlacement(move.to, path + '.to', 'to', item, action);
    if (from === 'offstage') {
      check(item, path + '.objectId', 'an offstage source requires a fixed portable object ID');
      check(to !== 'offstage', path + '.to.system', 'an offstage item must enter play');
      offstageItems.add(item);
    }
  }

  function checkPlacement(place: ObjectMove['from'] | AutoMove['from'], here: string, side: 'from' | 'to',
    item?: string, action?: Interaction) {
    check(place && typeof place === 'object', here, 'use an object with system, location or inside, such as {"system":"inventory"}');
    fields(place, here, 'system location inside');
    check(Object.keys(place).length === 1, here, 'expected exactly one of system, location or inside');
    if ('system' in place) {
      const allowed = side === 'to' ? ['inventory', 'here', 'offstage'] :
        action ? ['inventory', 'reachable', 'offstage'] : ['inventory', 'here', 'offstage', 'anyRoom'];
      check(allowed.includes(place.system), here + '.system', 'expected one of ' + allowed.join(', '));
      if (place.system === 'reachable')
        check(!item, here + '.system', 'direct handling requires an explicit object parameter');
      if (side === 'to' && place.system === 'inventory' && item)
        check(!objects.get(item)?.take?.into, here, 'move the item into its required carrier');
      return place.system;
    }
    if ('location' in place) return checkLocation(place.location, here + '.location');
    const key = here + '.inside';
    const container = objectAt(place.inside, key).container;
    check(container && (!action || container.access !== 'never'), key, 'expected an accessible container');
    if (item) check(!objects.get(item)?.container, key, 'containers cannot be nested');
    if (item && Array.isArray(container.accepts))
      check(container.accepts.includes(item), key, 'item not accepted by ' + place.inside);
    if (side === 'from') {
      if (action && container.access === 'depositOnly')
        check(item && action.targetId === place.inside, key, 'depositOnly recovery requires a fixed item and matching target');
      if (item) placements.push({ item, container: place.inside, path: key });
    }
  }

  function checkMovement(effect: Movement, path: string, action: Interaction): string {
    if (effect.type === 'movePlayer') return checkPlayerMove(effect, path);
    fields(effect, path, 'type objectId from to');
    const { objectId, from, to } = effect;
    const field = path + '.objectId';
    check(typeof objectId === 'string', field, 'expected an object ID or object parameter');
    const parameter = objectId.startsWith('parameters.');
    if (parameter) {
      check(parameterAt(action, objectId, field).type === 'object', field, 'expected an object parameter');
    } else if (!objectAt(objectId, field).portable) {
      freeStandingFixture(objectId, field);
      movedObjects.add(objectId);
      check(from === undefined, path + '.from', 'a fixed fixture moves from its current location');
      fields(to, path + '.to', 'location');
      check('location' in to, path + '.to', 'a fixture requires a location');
      checkLocation(to.location, path + '.to.location');
      return objectId;
    }

    checkItemMove(effect, path, parameter ? undefined : objectId, action);
    return objectId;
  }

  function checkResult(action: Interaction, path: string) {
    const { effect, onSuccess } = action;
    if (effect?.type === 'discover' || (!effect && !action.effects)) {
      check(onSuccess === undefined, path, 'discoveries and ending-only actions supply their own text');
      return;
    }
    if (!Array.isArray(onSuccess)) {
      text(onSuccess, path);
      return;
    }
    check(onSuccess.length > 0, path, 'expected at least one result');
    onSuccess.forEach((branch, i) => {
      const here = path + '[' + i + ']';
      fields(branch, here, 'if text');
      text(branch.text, here + '.text');
      if (i === onSuccess.length - 1) {
        check(branch.if === undefined, here + '.if', 'end with an unconditional text entry');
      } else {
        check(branch.if !== undefined, here + '.if', 'only the last entry can omit if');
        const checks = conditions(branch.if, here + '.if', { writer: action, action });
        check(checks.length > 0, here + '.if', 'expected at least one condition');
      }
    });
  }

  function checkGroup(action: Interaction, target: AdventureObject | undefined, path: string) {
    const changes = list(action.effects!, path + '.effects');
    check(changes.length, path + '.effects', 'expected at least one effect');
    const writes = new Set<string>();
    const moved = new Set<string>();
    changes.forEach((change, i) => {
      const here = path + '.effects[' + i + ']';
      record(change, here);
      if (change.type === 'moveObject' || change.type === 'movePlayer') {
        const subject = checkMovement(change, here, action);
        const field = change.type === 'moveObject' ? '.objectId' : '.type';
        check(!moved.has(subject), here + field, 'duplicate move subject');
        moved.add(subject);
      } else {
        if (change.type === 'set') {
          fields(change, here, 'type property value valueFrom');
          checkWrite(action, target, change, here);
        } else checkAdjustment(action.targetId, change, here, 'group');
        const key = propertyPath(action.targetId, change.property);
        check(!writes.has(key), here + '.property', 'duplicate property write');
        writes.add(key);
      }
    });
  }

  const parameterTypes = new Map<string, Parameter['type']>();
  for (const [ref, action] of actions) checkInteraction(ref, action);
  function checkInteraction(ref: string, action: Interaction) {
    const path = 'interactions.' + ref;
    const common = 'verb targetId gmActionMeaning blockers gmNarrationGuidance onSuccess parameters';
    fields(action, path, common + (action.effects !== undefined ? ' effects' : ' effect'));
    const effect = action.effect;
    const here = path + '.effect';
    if (effect !== undefined) {
      record(effect, here);
      check(effect.type !== undefined, here + '.type', 'required effect type such as "set"');
      check(typeof effect.type === 'string' && effect.type.trim(), here + '.type', 'expected an effect type such as "set"');
      check((effect.type as string) !== 'switch', here + '.type', 'use set with a property declared on the target');
    } else if (action.effects === undefined) {
      check(finalActions.has(ref), here, 'required effect object or an unconditional ending after this interaction');
    }
    const target = action.targetId === undefined ? undefined : objectAt(action.targetId, path + '.targetId');
    validateNarrationGuidance(action, path);
    check(!standard.some((verb) => verb === action.verb) && (target !== undefined || !controls.has(action.verb)), path, 'reserved verb');
    check(!a.inventoryTakesStep || action.verb !== 'inventory', path, 'inventory is reserved for the timed observation');
    text(action.gmActionMeaning, path + '.gmActionMeaning');
    checkParameters(action, path + '.parameters', parameterTypes, portableIds);
    if (action.blockers !== undefined) blockers(action.blockers, path + '.blockers', action);
    if (action.effects !== undefined) checkGroup(action, target, path);
    if (effect === undefined) {
      checkResult(action, path + '.onSuccess');
      return;
    }
    switch (effect.type) {
      case 'moveObject':
      case 'movePlayer':
        checkMovement(effect, here, action);
        break;
      case 'increment':
      case 'decrement':
        checkAdjustment(action.targetId, effect, here, 'single');
        break;
      case 'set': {
        fields(effect, here, 'type property value valueFrom firstUse');
        checkWrite(action, target, effect, here);
        if (effect.firstUse !== undefined) {
          const path = here + '.firstUse';
          fields(effect.firstUse, path, 'text interrupt');
          validateWarning(effect.firstUse, path);
        }
        break;
      }
      case 'discover':
        fields(effect, here, 'type text verbatim gmNarrationGuidance');
        discoveryText(effect, here);
        if (effect.verbatim)
          check(effect.gmNarrationGuidance === undefined, here + '.gmNarrationGuidance', 'only paraphrasable text can have gmNarrationGuidance');
        else validateNarrationGuidance(effect, here);
        break;
      default:
        check(false, here + '.type', 'unsupported effect type');
    }
    checkResult(action, path + '.onSuccess');
  }
  // Include generated container actions when validating the resolved verb.
  const playable = playInteractions(a);
  if (a.world) {
    const checked = checkSteps(a.world, a.locations, {
      verbs: new Set([...standard, ...playable.map(i => i.verb), ...(a.inventoryTakesStep ? ['inventory'] : [])]),
      object: objectAt,
      checkLocation,
      fixture(id, path, moving) {
        const obj = objectAt(id, path);
        check(!obj.portable && !obj.container && obj.inside === undefined, path, 'expected a nonportable fixture without storage');
        if (obj.startingLocation !== undefined) checkLocation(obj.startingLocation, 'objects.' + id + '.startingLocation');
        if (moving) {
          check(a.encounter?.objectId !== id, path, 'cannot move the encounter object');
          resolvedFixtures.add(id);
        }
      },
      condition: (test, path) => condition(test, path, {}),
      integerProperty(key, path) {
        check(typeof propertyAt(key, path) !== 'boolean', path, 'expected an integer property');
      },
      effect: (effect, path) => checkRuleEffect(effect, path, { ...a.world, id: 'world' }),
      transfer: checkTransfer,
    });
    usesRandom ||= checked.usesRandom;
  }
  for (const { id, path } of scenery)
    check(!movedObjects.has(id) && !resolvedFixtures.has(id), path, 'a movable object cannot be tied to a location detail');
  for (const obj of objects.values()) {
    if (obj.initiallyHidden)
      check(resolvedFixtures.has(obj.id), 'objects.' + obj.id + '.initiallyHidden', 'expected a fixture moved by onStepResolved');
    const placed = obj.startingLocation !== undefined;
    const stored = obj.inside !== undefined;
    check(
      placed || stored ? placed !== stored : held.has(obj.id) || (obj.portable ? offstageItems : resolvedFixtures).has(obj.id),
      'objects.' + obj.id,
      'expected one initial placement using startingLocation or inside' +
        (obj.portable ? ', or a moveObject from {"system":"offstage"}' : ', or a fixture move in world.onStepResolved'),
    );
  }
  // A verb without an object must not shadow an omitted recipient.
  const targeted = new Set(playable.filter(i => i.targetId !== undefined).map(i => i.verb));
  for (const action of actions.values())
    check(action.targetId !== undefined || !targeted.has(action.verb), 'interactions.' + action.verb + '.verb',
      'cannot use the same verb with and without a target');
  // Report malformed effect declarations before checking rules that reference them.
  for (const { clue, path } of clueChecks) {
    if (discoveries.has(clue)) continue;
    if (objects.has(clue))
      check(false, 'objects.' + clue + '.discovery', path + ' refers to "' + clue + '" but the object has no discovery');
    check(false, path, 'unknown discovery' + reference(clue) + '. Use an object with a discovery or a discover interaction');
  }
  for (const object of a.objects) {
    if (object.take?.into) check(acceptsDeposits(a, objects.get(object.take.into)!),
      'objects.' + object.id + '.take.into', 'cannot bypass a custom deposit rule');
  }
  if (parameterTypes.has('item') && a.objects.some(target => acceptsDeposits(a, target)))
    check(parameterTypes.get('item') === 'object', 'interactions.parameters.item', 'generated put requires an object parameter');
  for (const { item, path } of initialChecks)
    check(item.startingLocation, path, 'expected a portable object with a startingLocation');
  for (const { item, container, path } of placements)
    check(
      canContain(item, container),
      path,
      `missing matching storage operation for ${item} in ${container} (or matching initial placement)`,
    );
  return { usesRandom };
}
